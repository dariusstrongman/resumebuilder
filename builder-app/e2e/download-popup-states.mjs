import "./source-loader.mjs";
// Capture each Download dialog state and verify the shared layout and browser-only Tailor handoff.
// Env: OUT (default out), WIDTHS (default "1440,390,350"), CAPTURE_PORT.
import { mkdir } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const OUT = process.env.OUT || "out";
await mkdir(OUT, { recursive: true });
process.env.CAPTURE_PORT = process.env.CAPTURE_PORT || "8123";
const server = await serveBuilder();
const browser = await launchBrowser();
let failed = 0;
const step = (name, ok, note = "") => {
  if (!ok) failed++;
  console.log(JSON.stringify({ step: name, ok: !!ok, note }));
};
const { sampleResume } = await import("../src/sample-resume.ts");
const USER = "11111111-1111-4111-8111-111111111111";
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
const PAID_ACCESS = { ok: true, unlocked: true, via: "paid" };
const STATES = {
  checking: { hold: "verify_session" },
  locked: {},
  credits: { signedIn: true, credits: 2 },
  paid: { verify: PAID_ACCESS, unlockOnOpen: true, lead: "Paid.", detail: "PDF and Word are unlocked for this resume." },
  pro: { verify: { ok: true, unlocked: true, via: "pro" }, lead: "Included with Pro.", detail: "PDF and Word are covered." },
  restored: { verify: PAID_ACCESS, lead: "Payment found.", detail: "PDF and Word are unlocked for this resume." },
  "pack-paid": {
    verify: { ...PAID_ACCESS, source: "pack" },
    lead: "Pack credit used.",
    detail: "PDF and Word are unlocked for this resume.",
  },
  redirecting: { hold: "create_session", clickPay: true },
  error: { fail: true },
};
const CHECKOUT_TRUST = "Secure checkout by Stripe · Free fix or refund if it breaks";
const UNLOCKED_TRUST = "Free fix or refund if it breaks";
const SUPPORT_TRUST = "Questions? contact@atshack.com";
/** A look whose PDF is not free: the states below are about paying. The free states are in free-pdf.mjs. */
const otherLook = () => {
  const data = sampleResume();
  data.metadata.template = "modern";
  return data;
};
async function openState(width, cfg) {
  const context = await browser.newContext({
    viewport: { width, height: width <= 600 ? 740 : 900 },
    deviceScaleFactor: 1,
  });
  let release;
  let verifyCount = 0;
  const gate = new Promise((r) => (release = r));
  await context.route("**/webhook/builder-pay-v2", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const b = JSON.parse(req.postData() || "{}");
    if (b.action === "verify_session") verifyCount++;
    if (cfg.hold === b.action) await gate;
    if (cfg.fail && b.action === "verify_session")
      return route.fulfill({ status: 500, headers: cors, body: "{}" });
    let json = { ok: true, unlocked: false, via: null };
    if (b.action === "verify_session" && cfg.verify && (!cfg.unlockOnOpen || verifyCount > 1))
      json = cfg.verify;
    if (b.action === "pack_status")
      json = { ok: true, signed_in: !!b.access_token, credits: b.access_token ? (cfg.credits ?? 0) : 0 };
    if (b.action === "create_session")
      json = { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_mock", session_id: "cs_test_mock" };
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(json) });
  });
  if (cfg.signedIn) {
    await context.route("**/auth-config.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.SUPABASE_URL=${JSON.stringify(server.base)};window.SUPABASE_PUBLISHABLE_KEY='local-test-placeholder';`,
      }),
    );
    await context.route("**/rest/v1/resumes**", (route) =>
      route.request().method() === "GET" ? route.fulfill({ json: [] }) : route.fulfill({ status: 201, json: { id: crypto.randomUUID() } }),
    );
  }
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(server.base + "/builder/", { waitUntil: "domcontentloaded" });
  const id = crypto.randomUUID();
  await page.evaluate(
    ({ id, data, user, signedIn }) => {
      localStorage.setItem(
        "atshack.builder." + id,
        JSON.stringify({ id, name: "Sample resume", data, hasSavedChanges: true, updatedAt: new Date().toISOString() }),
      );
      if (signedIn)
        localStorage.setItem(
          "sb-127-auth-token",
          JSON.stringify({
            access_token: "test-token", refresh_token: "test-refresh", token_type: "bearer",
            expires_at: Math.floor(Date.now() / 1000) + 86400, expires_in: 86400,
            user: { id: user, aud: "authenticated", role: "authenticated", email: "member@example.test" },
          }),
        );
    },
    { id, data: otherLook(), user: USER, signedIn: !!cfg.signedIn },
  );
  // Use a fresh document so the first verification belongs to the editor's startup check.
  await page.goto(server.base + "/builder/?popup-test#/r/" + id);
  if (cfg.format === "DOCX") {
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page.getByLabel("Mobile download format", { exact: true }).selectOption("DOCX");
    await page.keyboard.press("Escape");
  }
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  return { context, page, dialog, release, verifications: () => verifyCount };
}
const geo = async (dialog) =>
  dialog.evaluate((d) => {
    const rect = (el) => el?.getBoundingClientRect();
    const r = (selector) => rect(d.querySelector(selector));
    const top = rect(d);
    const heading = r("h2");
    const close = d.querySelector('button[aria-label="Cancel"]');
    const closeBox = rect(close);
    const closeInset = getComputedStyle(close, "::after").inset;
    const perks = [...d.querySelectorAll(".dl-perks li")].map(rect);
    const perksRow = r(".dl-perks");
    const perksStyle = getComputedStyle(d.querySelector(".dl-perks"));
    const summary = r(".payment-summary");
    const alert = r(".payment-alert");
    const card = r(".tailor-card");
    const primary = r(".payment-actions .primary");
    const downloads = [...d.querySelectorAll(".payment-downloads button")];
    const linkSlot = d.querySelector(".payment-link-slot");
    const links = [...linkSlot.querySelectorAll(".payment-links .link-button")];
    const linkBoxes = links.map(rect);
    const linksRow = rect(linkSlot);
    const support = linkSlot.querySelector("a");
    const trust = d.querySelector("[data-trust-line]");
    const trustParts = [...trust.querySelectorAll("span")];
    const status = d.querySelector(".payment-status > span");
    const price = d.querySelector(".price-line");
    const line = status || price;
    const centered = (box) =>
      Math.abs((box.left + box.right) / 2 - (linksRow.left + linksRow.right) / 2) < 1;
    const tailor = d.querySelector("[data-paywall=tailor]");
    return {
      h: top.height,
      summaryTop: rect(line)?.top ?? alert?.top ?? summary.top,
      actionTop: primary?.top,
      trustTop: rect(trust).top,
      linksTop: linksRow.top,
      cardTop: card.top,
      scrollH: d.scrollHeight,
      clientH: d.clientHeight,
      scrollW: d.scrollWidth,
      clientW: d.clientWidth,
      perksTop: perksRow.top - top.top,
      perksCount: perks.length,
      perksInRow: perks.every((p) => p.height === perks[0].height && p.top === perks[0].top),
      perksSpacing: perksStyle.justifyContent === "space-between" &&
        perksStyle.paddingBlock === "12px" && perksStyle.borderBottomWidth === "1px" &&
        perksStyle.borderBottomColor === getComputedStyle(d.querySelector("dl > div")).borderBottomColor &&
        perks[0].left === perksRow.left && perks.at(-1).right === perksRow.right &&
        summary.top - perksRow.bottom === 16,
      cardH: card.height,
      bothVisible: !!primary && primary.top >= top.top && card.bottom <= Math.min(top.bottom, innerHeight),
      closeInCorner: close?.type === "button" && closeBox?.width === 32 && closeBox.height === 32 &&
        Math.abs(closeBox.top - top.top - d.clientTop - 12) < 1 &&
        Math.abs(top.right - closeBox.right - d.clientLeft - 12) < 1 &&
        heading.right - parseFloat(getComputedStyle(d.querySelector("h2")).paddingRight) <= closeBox.left,
      closeInset,
      twoFormats: downloads.length === 2 &&
        downloads[0].textContent === "Download PDF" && downloads[1].textContent === "Download Word" &&
        downloads.every((button) => rect(button).height === 48 && rect(button).top === primary.top) &&
        rect(downloads[0]).right < rect(downloads[1]).left,
      formatHooks: downloads.map((button) => [button.dataset.paywall, button.classList.contains("primary")]),
      focusedFormat: downloads.find((button) => button === document.activeElement)?.dataset.paywall,
      linksOpacity: getComputedStyle(linkSlot).opacity,
      linksInRow: linkBoxes.length === 2 && linkBoxes[0].top === linkBoxes[1].top,
      linksPadded: links.every((link) => getComputedStyle(link).paddingBlock === "6px"),
      linkGap: linkBoxes.length === 2 ? linkBoxes[1].top - linkBoxes[0].bottom : null,
      restoreCentered: links.length === 1 && links[0].dataset.paywall === "restore" && centered(linkBoxes[0]),
      supportLink: support && links.length === 1 && centered(rect(support)) &&
        support.getAttribute("href") === "mailto:contact@atshack.com" &&
        support.textContent.trim() === "Questions? contact@atshack.com",
      linkStyle: links[0] && ["fontSize", "fontWeight", "color", "textDecorationLine", "textDecorationColor"]
        .map((property) => getComputedStyle(links[0])[property]).join(","),
      linksGapAbove: linksRow.top - r(".payment-trust").bottom,
      linksGapBelow: card.top - linksRow.bottom,
      trustText: trust.innerText.replace(/\s+/g, " ").trim(),
      trustHeight: rect(trust).height,
      trustParts: trustParts.map((span) => ({
        wrap: getComputedStyle(span).textWrapMode,
        lines: new Set([...span.getClientRects()].map((box) => box.top)).size,
        fits: rect(span).left >= rect(trust).left && rect(span).right <= rect(trust).right,
      })),
      trustOpacity: getComputedStyle(trust).opacity,
      trustGap: rect(trust).top - r(".payment-actions").bottom,
      lineSize: line && getComputedStyle(line).fontSize,
      statusLead: status?.querySelector("strong")?.textContent,
      statusBold: status && Number(getComputedStyle(status.querySelector("strong")).fontWeight) >= 700,
      statusBalanced: status && getComputedStyle(status).textWrapStyle === "balance",
      statusCheck: status && getComputedStyle(d.querySelector(".payment-status svg")).color,
      successColor: (() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--ok)";
        d.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      })(),
      alertGaps: alert ? [alert.top - summary.top, primary.top - alert.bottom] : [],
      tailorDisabled: tailor.disabled,
      tailorOpacity: getComputedStyle(tailor).opacity,
      tailorText: tailor.textContent.trim(),
    };
  });
try {
  for (const width of (process.env.WIDTHS || "1440,390,350").split(",").map(Number)) {
    const g = {};
    for (const [name, cfg] of Object.entries(STATES)) {
      const unlocked = Boolean(cfg.lead);
      const format = name === "pro" ? "DOCX" : "PDF";
      const { context, page, dialog, release, verifications } = await openState(width, { ...cfg, format });
      if (name === "checking") {
        await dialog.getByRole("status").filter({ hasText: "Checking your download..." }).waitFor();
      } else if (cfg.clickPay) {
        await dialog.getByRole("button", { name: "Pay $1 and download" }).click();
        await dialog.getByRole("button", { name: /Opening secure checkout/ }).waitFor();
      } else if (name === "error") {
        await dialog.locator("[role=alert]").waitFor();
      } else if (name === "credits") {
        await dialog.getByRole("button", { name: /Use 1 pack credit/ }).waitFor();
      } else if (unlocked) {
        await dialog.getByText(`${cfg.lead} ${cfg.detail}`, { exact: true }).waitFor();
      } else {
        await dialog.getByRole("button", { name: "Pay $1 and download" }).waitFor();
      }
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.fonts.ready);
      g[name] = await geo(dialog);
      await dialog.screenshot({ path: `${OUT}/popup-${name}-${width}.png` });
      const tag = (s) => `${s} @${width} [${name}]`;
      const layout = g[name];
      step(tag("3 perks fill a single ruled row with consistent spacing"), layout.perksCount === 3 &&
        layout.perksInRow && layout.perksSpacing);
      step(tag("Tailor card shows with a 'Tailor it for $1' button"), layout.tailorText === "Tailor it for $1", layout.tailorText);
      step(tag("dialog does not overflow sideways"), layout.scrollW <= layout.clientW + 1, `${layout.scrollW}/${layout.clientW}`);
      step(tag("Tailor button disabled only while redirecting"), layout.tailorDisabled === (name === "redirecting"));
      step(tag("32px Cancel button has a 44px hit area and clears the title"), layout.closeInCorner && layout.closeInset === "-6px");
      step(tag("primary and Tailor card are visible without scrolling"), layout.bothVisible);
      const expectedTrust = unlocked ? UNLOCKED_TRUST : CHECKOUT_TRUST;
      step(tag("state-specific trust caption has intact phrases and sits 8px under the buttons"),
        layout.trustText === expectedTrust && layout.trustGap === 8 &&
          layout.trustParts.every((part) => part.wrap === "nowrap" && part.lines === 1 && part.fits),
        JSON.stringify({ text: layout.trustText, parts: layout.trustParts, gap: layout.trustGap }));
      if (name === "error") {
        step(tag("alert fits the summary slot with clearance before Try again"),
          layout.alertGaps[0] === 0 && layout.alertGaps[1] >= (width <= 500 ? 4 : 8), String(layout.alertGaps));
      }
      if (!unlocked) {
        step(tag("checkout caption uses at most two lines"), [18, 36].includes(layout.trustHeight) &&
          (width !== 1440 || layout.trustHeight === 18), String(layout.trustHeight));
      }
      if (cfg.hold) {
        step(tag("links and trust caption stay visible at half opacity"),
          layout.linksOpacity === "0.5" && layout.trustOpacity === "0.5");
      }
      if (name === "redirecting")
        step(tag("Tailor button dims with the links"), layout.tailorOpacity === layout.linksOpacity);
      if (name === "credits")
        step(tag("Restore is the only link and sits in the center"), layout.restoreCentered);
      step(tag("links have 16px above and 24px below"),
        layout.linksGapAbove === 16 && layout.linksGapBelow === 24,
        `${layout.linksGapAbove} / ${layout.linksGapBelow}`);
      if (unlocked || name === "error") step(tag("support is a centered mailto link"), layout.supportLink);
      if (width > 460 && !unlocked && name !== "credits" && name !== "error")
        step(tag("Restore and code links share one row"), layout.linksInRow);
      if (width <= 460) {
        step(tag("mobile links have 6px vertical padding"), layout.linksPadded);
        if (!unlocked && name !== "credits" && name !== "error")
          step(tag("mobile links have a 4px row gap"), layout.linkGap === 4);
      }
      if (unlocked) {
        const other = dialog.getByRole("button", {
          name: format === "PDF" ? "Download Word" : "Download PDF", exact: true,
        });
        const expectedHooks = format === "PDF"
          ? [["download", true], ["download-other", false]]
          : [["download-other", true], ["download", false]];
        step(tag("48px Download buttons put amber PDF first and outlined Word second"),
          layout.twoFormats && JSON.stringify(layout.formatHooks) === JSON.stringify(expectedHooks));
        step(tag("the selected format has focus"), layout.focusedFormat === "download");
        step(tag("the 15px status has a bold lead, balanced text and a green check"),
          layout.lineSize === "15px" && layout.statusLead === cfg.lead && layout.statusBold &&
          layout.statusBalanced && layout.statusCheck === layout.successColor);
        if (width === 1440 && (name === "paid" || name === "pro")) {
          const before = verifications();
          const [download] = await Promise.all([page.waitForEvent("download"), other.click()]);
          const extension = format === "PDF" ? ".docx" : ".pdf";
          step(tag("alternate format re-verifies access and downloads"), verifications() === before + 1 &&
            download.suggestedFilename().endsWith(extension), download.suggestedFilename());
        }
      }
      if (name === "locked") {
        const close = dialog.getByRole("button", { name: "Cancel", exact: true });
        await page.mouse.move(0, 0);
        const atRest = await close.evaluate((el) => {
          const css = getComputedStyle(el);
          return css.backgroundColor === "rgba(0, 0, 0, 0)" && css.borderWidth === "0px" &&
            css.outlineStyle === "none" && css.boxShadow === "none";
        });
        await close.hover();
        const hasTint = () => {
          const css = getComputedStyle(document.querySelector(".payment-close"));
          const canvas = document.createElement("canvas").getContext("2d");
          canvas.fillStyle = css.getPropertyValue("--tint").trim();
          const tint = canvas.fillStyle;
          canvas.fillStyle = css.backgroundColor;
          return canvas.fillStyle === tint;
        };
        await page.waitForFunction(hasTint);
        await page.mouse.move(0, 0);
        await page.keyboard.press("Tab");
        await close.focus();
        await page.waitForFunction(hasTint);
        const closeFocused = await close.evaluate((el) => {
          const css = getComputedStyle(el);
          return el.matches(":focus-visible") && css.outlineStyle === "solid" && css.outlineWidth === "3px";
        });
        step(tag("Cancel shows a fill on hover and a ring on keyboard focus"), atRest && closeFocused);
        const bounds = await close.boundingBox();
        await page.mouse.click(bounds.x - 5, bounds.y + bounds.height / 2);
        await dialog.waitFor({ state: "hidden" });
        await page.getByRole("button", { name: "Download", exact: true }).click();
        await dialog.waitFor();
        await page.keyboard.press("Escape");
        await dialog.waitFor({ state: "hidden" });
        step(tag("Cancel and Escape both dismiss the dialog"), true);
      }
      const gap = await page.evaluate(() => {
        const [ask, mail] = [".support-ask", ".support-mail"].map((q) => document.querySelector(q)?.getBoundingClientRect());
        return ask && mail ? (mail.top >= ask.bottom - 1 ? "stacked" : mail.left - ask.right) : null;
      });
      if (gap !== null) step(`Questions? and the email do not touch @${width} [${name}]`, gap === "stacked" || gap >= 3, String(gap));
      release();
      await context.close();
    }
    const same = (a, b, k) => Math.abs(g[a][k] - g[b][k]) <= 1;
    step(`perks row sits at the same height in every state @${width}`, Object.values(g).every((x) => Math.abs(x.perksTop - g.locked.perksTop) <= 1), JSON.stringify(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.perksTop]))));
    step(`dialog height unchanged checking -> locked -> redirecting @${width}`, same("checking", "locked", "h") && same("locked", "redirecting", "h"), `${g.checking.h} / ${g.locked.h} / ${g.redirecting.h}`);
    const aligned = ["summaryTop", "actionTop", "trustTop", "linksTop", "cardTop", "h"];
    for (const state of ["paid", "pro", "restored", "pack-paid", "error"]) {
      // A look that costs $1 also offers the free one, one button taller; the paid states keep one shape among themselves.
      const like = state === "error" ? "locked" : "paid";
      const off = (state === "error" ? ["summaryTop", "h"] : aligned).filter((key) => Math.abs(g[like][key] - g[state][key]) > (state === "error" ? 45 : 1));
      step(`summary, actions, trust, links, Tailor and height align with ${like} @${width} [${state}]`,
        off.length === 0, off.map((key) => `${key}: ${g[like][key]} / ${g[state][key]}`).join(", "));
      step(`support matches the locked link style @${width} [${state}]`,
        g[state].linkStyle === g.locked.linkStyle);
    }
    const creditGrowth = g.credits.h - g.locked.h;
    step(`credits stays taller with an extra button and only one link @${width}`, creditGrowth > 0 && creditGrowth <= 56, String(creditGrowth));
    step(`locked dialog within height limit @${width}`, g.locked.h <= (width >= 390 && width <= 600 ? 625 : width < 390 ? 665 : 580), String(g.locked.h));
    step(`Tailor card height unchanged in every state @${width}`, Object.values(g).every((x) => Math.abs(x.cardH - g.locked.cardH) <= 1), JSON.stringify(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.cardH]))));
    step(`dialog fits the viewport height @${width}`, Object.values(g).every((x) => x.scrollH <= x.clientH + 1), JSON.stringify(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.h]))));
  }
  // Tailor handoff: "Tailor it" stores THIS resume in the browser-only handoff store and opens the real /tailor/ page with it already loaded.
  {
    const { sampleResume: s } = await import("../src/sample-resume.ts");
    const name = s().basics.name;
    const { context, page, dialog } = await openState(1440, STATES.locked);
    await dialog.getByRole("button", { name: "Pay $1 and download" }).waitFor();
    let leaked = 0;
    page.on("request", (r) => {
      if (r.method() === "POST" && (r.postData() || "").includes(name)) leaked++;
    });
    await Promise.all([page.waitForURL(/\/tailor\//), dialog.getByRole("button", { name: "Tailor it for $1" }).click()]);
    const paper = page.locator("[data-resume-paper]");
    let shown = "";
    try {
      await page.waitForFunction((n) => document.querySelector("[data-resume-paper]")?.textContent?.includes(n), name, { timeout: 15000 });
      shown = (await paper.textContent()) || "";
    } catch {}
    step("Tailor it: /tailor/ opens with this resume already loaded", shown.includes(name) && !/<[a-z][^>]*>/i.test(shown), `${shown.length} chars shown`);
    await page.screenshot({ path: `${OUT}/tailor-after-handoff-1440.png` });
    const left = await page.evaluate(
      () =>
        new Promise((res) => {
          const r = indexedDB.open("atshack-handoff", 1);
          r.onsuccess = () => {
            const g = r.result.transaction("h").objectStore("h").get("latest");
            g.onsuccess = () => res(g.result || null);
            g.onerror = () => res(null);
          };
          r.onerror = () => res(null);
        }),
    );
    step("Tailor it: the handoff is taken once (nothing left in the store)", left === null, String(left));
    step("Tailor it: this resume's text is posted nowhere", leaked === 0, String(leaked));
    await context.close();
  }
} finally {
  await browser.close();
  server.close?.();
}
if (failed) {
  console.log(JSON.stringify({ failed }));
  process.exit(1);
}
console.log(JSON.stringify({ ok: true }));
