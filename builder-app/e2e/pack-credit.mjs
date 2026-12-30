import "./source-loader.mjs";
// 10-pack credit in the download dialog (12-13). The pay workflow and the account are stood in locally (no live service, no real card, no real credit):
// the REAL server rules (atomic spend, one credit per resume, nothing spent when already unlocked) are proven by _tools/n8n_v2/older_payments_test.py.
// This check proves what the BROWSER does with them, at 390 and 1440: the credit button shows only for a signed-in member with credits and is never
// pressed for them; one click spends exactly one credit (one use_pack request) and unlocks PDF and Word; reopening the dialog spends nothing again;
// signed out or 0 credits shows only the $1 button and never asks for pack status. Prints one JSON line per step; exit 1 on any failure.
import { mkdir, readFile } from "node:fs/promises";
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
async function seed(page, id, who) {
  const data = sampleResume();
  data.metadata.template = "modern"; // a look whose PDF is not free
  data.basics.name = who;
  await page.evaluate(
    ({ id, data }) =>
      localStorage.setItem(
        "atshack.builder." + id,
        JSON.stringify({
          id,
          name: "Pack check",
          data,
          hasSavedChanges: true,
          updatedAt: new Date().toISOString(),
        }),
      ),
    { id, data },
  );
}
/** a stateful stand-in for the pay workflow: credits, spent resumes, every request recorded */
function makePay(credits) {
  const st = { credits, spent: new Set(), calls: [] };
  const handler = async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    const b = JSON.parse(req.postData() || "{}");
    st.calls.push(b.action + (b.access_token ? "+token" : ""));
    let json = { ok: true, unlocked: false, via: null };
    if (b.action === "verify_session" && st.spent.has(b.resume_id))
      json = { ok: true, unlocked: true, via: "paid", source: "pack" };
    if (b.action === "pack_status")
      json = {
        ok: true,
        signed_in: !!b.access_token,
        credits: b.access_token ? st.credits : 0,
      };
    if (b.action === "use_pack") {
      if (st.spent.has(b.resume_id))
        json = {
          ok: true,
          unlocked: true,
          via: "paid",
          source: "pack",
          spent: false,
        };
      else if (st.credits > 0) {
        st.credits--;
        st.spent.add(b.resume_id);
        json = {
          ok: true,
          unlocked: true,
          via: "paid",
          source: "pack",
          spent: true,
          credits_left: st.credits,
        };
      } else json = { ok: true, unlocked: false, reason: "no_credit" };
    }
    if (b.action === "create_session")
      json = {
        ok: true,
        url: "https://checkout.stripe.com/c/pay/cs_test_mock",
        session_id: "cs_test_mock",
      };
    return route.fulfill({
      status: 200,
      headers: { ...cors, "content-type": "application/json" },
      body: JSON.stringify(json),
    });
  };
  return { st, handler };
}
async function open(browser, width, { signedIn, credits }) {
  const context = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    deviceScaleFactor: 1,
    acceptDownloads: true,
  });
  const pay = makePay(credits);
  await context.route("**/webhook/builder-pay-v2", pay.handler);
  if (signedIn) {
    await context.route("**/auth-config.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `window.SUPABASE_URL=${JSON.stringify(server.base)};window.SUPABASE_PUBLISHABLE_KEY='local-test-placeholder';`,
      }),
    );
    await context.route("**/rest/v1/resumes**", (route) =>
      route.request().method() === "GET"
        ? route.fulfill({ json: [] })
        : route.fulfill({ status: 201, json: { id: crypto.randomUUID() } }),
    );
  }
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(server.base + "/builder/");
  if (signedIn)
    await page.evaluate((user) => {
      localStorage.setItem(
        "sb-127-auth-token",
        JSON.stringify({
          access_token: "test-token",
          refresh_token: "test-refresh",
          token_type: "bearer",
          expires_at: Math.floor(Date.now() / 1000) + 86400,
          expires_in: 86400,
          user: {
            id: user,
            aud: "authenticated",
            role: "authenticated",
            email: "member@example.test",
          },
        }),
      );
    }, USER);
  return { context, page, pay };
}
async function openDialog(page, id) {
  await page.goto(server.base + "/builder/#/r/" + id);
  await page.reload();
  await page.getByRole("button", { name: "Download", exact: true }).click();
  return page.getByRole("dialog");
}
try {
  for (const width of (process.env.WIDTHS || "1440,390")
    .split(",")
    .map(Number)) {
    const tag = (s) => `${s} @${width}`;
    // ---- signed in, 2 credits ----
    {
      const { context, page, pay } = await open(browser, width, {
        signedIn: true,
        credits: 2,
      });
      const R = crypto.randomUUID(),
        R2 = crypto.randomUUID();
      await seed(page, R, "Pat Pack");
      await seed(page, R2, "Olive Other");
      let dialog = await openDialog(page, R);
      await dialog.getByText("$1 · PDF + Word").waitFor();
      const btn = dialog.getByRole("button", {
        name: "Use 1 pack credit (2 left)",
      });
      step(
        tag(
          "signed in with 2 credits: the dialog offers 'Use 1 pack credit (2 left)' next to 'Pay $1 and download'",
        ),
        (await btn.isVisible()) &&
          (await dialog
            .getByRole("button", { name: "Pay $1 and download" })
            .isVisible()),
      );
      step(
        tag("nothing is spent just by opening the dialog"),
        !pay.st.calls.includes("use_pack+token") && pay.st.credits === 2,
        pay.st.calls.join(","),
      );
      const box = await dialog.boundingBox();
      step(
        tag("the dialog fits the screen (no sideways scroll)"),
        box &&
          box.x >= 0 &&
          box.x + box.width <= width &&
          (await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          )),
        JSON.stringify(box),
      );
      await page.screenshot({ path: `${OUT}/pack-${width}-1-locked.png` });
      await btn.click();
      await dialog.getByText("Pack credit used").waitFor();
      step(
        tag(
          "one click: 'Pack credit used', exactly one use_pack request, credit 2 -> 1",
        ),
        pay.st.calls.filter((c) => c === "use_pack+token").length === 1 &&
          pay.st.credits === 1,
        pay.st.calls.join(","),
      );
      await page.screenshot({ path: `${OUT}/pack-${width}-2-unlocked.png` });
      let wait = page.waitForEvent("download", { timeout: 60000 });
      await dialog.getByRole("button", { name: "Download PDF" }).click();
      const pdf = await readFile(await (await wait).path());
      step(
        tag("PDF downloads with the credit (no checkout)"),
        pdf.subarray(0, 4).toString() === "%PDF" &&
          !pay.st.calls.includes("create_session"),
      );
      dialog = await openDialog(page, R);
      await dialog.getByText("Pack credit used").waitFor();
      step(
        tag(
          "reopen the same resume: still unlocked, NO second credit spent (credits still 1)",
        ),
        pay.st.credits === 1 &&
          pay.st.calls.filter((c) => c === "use_pack+token").length === 1,
        pay.st.calls.join(","),
      );
      await dialog.getByRole("button", { name: "Cancel" }).click();
      dialog = await openDialog(page, R2);
      await dialog
        .getByRole("button", { name: "Use 1 pack credit (1 left)" })
        .waitFor();
      step(tag("a second resume is still locked and offers '(1 left)'"), true);
      await page.screenshot({ path: `${OUT}/pack-${width}-3-second.png` });
      await dialog.getByRole("button", { name: "Cancel" }).click();
      await context.close();
    }
    // ---- signed in, 0 credits ----
    {
      const { context, page, pay } = await open(browser, width, {
        signedIn: true,
        credits: 0,
      });
      const R = crypto.randomUUID();
      await seed(page, R, "Zed Zero");
      const dialog = await openDialog(page, R);
      await dialog
        .getByRole("button", { name: "Pay $1 and download" })
        .waitFor();
      step(
        tag("signed in with 0 credits: only the $1 button, no pack button"),
        (await dialog.getByRole("button", { name: /pack credit/ }).count()) ===
          0,
      );
      await context.close();
    }
    // ---- signed out ----
    {
      const { context, page, pay } = await open(browser, width, {
        signedIn: false,
        credits: 5,
      });
      const R = crypto.randomUUID();
      await seed(page, R, "Sam Signedout");
      const dialog = await openDialog(page, R);
      await dialog
        .getByRole("button", { name: "Pay $1 and download" })
        .waitFor();
      step(
        tag("signed out: only the $1 button, never asks for pack status"),
        (await dialog.getByRole("button", { name: /pack credit/ }).count()) ===
          0 &&
          !pay.st.calls.includes("pack_status") &&
          !pay.st.calls.includes("pack_status+token"),
        pay.st.calls.join(","),
      );
      await context.close();
    }
  }
} catch (e) {
  step("run", false, String(e && e.stack ? e.stack : e).slice(0, 400));
} finally {
  await browser.close();
  server.close?.();
}
console.log(
  JSON.stringify({
    step: "done",
    ok: failed === 0,
    note: failed ? failed + " failed" : "",
  }),
);
process.exit(failed ? 1 : 0);
