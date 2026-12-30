import "./source-loader.mjs";
// The free PDF in a real browser: free in the ATSHack look with nothing asked of the payment service, $1 for Word and the other
// looks, one press to switch looks without losing a word, and no price on a resume that is already paid for.
import { readFile } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const { sampleResume } = await import("../src/sample-resume.ts");

const server = await serveBuilder(), browser = await launchBrowser();
let bad = 0;
const say = (step, ok, note = "") => (ok || bad++, console.log(JSON.stringify({ step, ok: Boolean(ok), ...(ok ? {} : { note }) })));
const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" };

async function open(width, { look = "atshack", verify = "locked", paidBefore = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, acceptDownloads: true });
  const calls = [];
  let release;
  const gate = new Promise((r) => (release = r));
  await context.route("**/*", (r) => (/^(127\.0\.0\.1|localhost)$/.test(new URL(r.request().url()).hostname) || r.request().url().startsWith("blob:") ? r.continue() : r.abort()));
  await context.route("**/webhook/builder-pay-v2", async (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const { action } = JSON.parse(route.request().postData() || "{}");
    calls.push(action);
    if (verify === "held" && action === "verify_session") await gate;
    if (verify === "down") return route.fulfill({ status: 500, headers, body: "{}" });
    const json = action === "create_session"
      ? { ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_mock", session_id: "cs_test_mock" }
      : { ok: true, unlocked: verify === "paid", via: verify === "paid" ? "paid" : null };
    return route.fulfill({ status: 200, headers: { ...headers, "content-type": "application/json" }, body: JSON.stringify(json) });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(server.base + "/builder/");
  const id = crypto.randomUUID();
  const data = sampleResume();
  data.metadata.template = look;
  await page.evaluate(({ id, data }) => localStorage.setItem("atshack.builder." + id, JSON.stringify({ id, name: "Sample resume", data, hasSavedChanges: true, updatedAt: new Date().toISOString() })), { id, data });
  if (paidBefore) await page.evaluate((id) => localStorage.setItem("atshack.open." + id, "1"), id);
  await page.goto(`${server.base}/builder/?t#/r/${id}`);
  const saved = () => page.evaluate((id) => JSON.parse(localStorage.getItem("atshack.builder." + id)).data, id);
  const shot = (name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}.png` }) : undefined);
  const dialog = page.getByRole("dialog");
  const press = async () => {
    await page.getByRole("button", { name: "Download", exact: true }).first().click();
    await dialog.waitFor();
  };
  return { context, page, id, calls, release, saved, shot, dialog, press };
}
/** Every place two saved resumes differ. Key order and empty values do not count. */
const different = (a, b, at = "") => {
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return (a ?? "") === (b ?? "") ? "" : `${at}: ${a} > ${b}; `;
  // `dates` is worked out from the typed period on the first save
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => k !== "dates").map((k) => different(a[k], b[k], `${at}.${k}`)).join("");
};
const isPdf = async (download) => (await readFile(await download.path())).subarray(0, 4).toString() === "%PDF";
const button = (where, name) => where.getByRole("button", { name, exact: true });

for (const width of [1440, 390]) {
  const at = (s) => `${s} @${width}`;
  {
    const t = await open(width, { verify: "held" });
    await t.press();
    const [file] = await Promise.all([t.page.waitForEvent("download"), button(t.dialog, "Download PDF, free").click()]);
    say(at("the free PDF downloads while the payment service has not answered"), await isPdf(file));
    await t.dialog.getByText("Your PDF is downloaded.").waitFor();
    say(at("nothing was charged and no checkout was made"), !t.calls.some((c) => c !== "verify_session"), t.calls.join());
    t.release();
    await button(t.dialog, "Word, $1").and(t.page.locator(":enabled")).waitFor();
    await t.shot("free-done");
    say(at("one calm line offers the Tailor"), await t.dialog.getByText("Applying to a certain job?").isVisible() && await button(t.dialog, "Tailor it for $1").isVisible());
    await Promise.all([t.page.waitForURL(/\/tailor\//), button(t.dialog, "Tailor it for $1").click()]);
    say(at("the Tailor opens"), true);
    await t.context.close();
  }
  {
    const t = await open(width);
    await t.press();
    await button(t.dialog, "Word, $1").and(t.page.locator(":enabled")).waitFor();
    await t.shot("free-open");
    const tight = await t.dialog.evaluate((d) => [d, ...d.querySelectorAll(".payment-actions button, .tailor-card button")].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.className));
    say(at("every button's words fit"), !tight.length, tight.join());
    await Promise.all([t.page.waitForRequest(/checkout\.stripe\.com/), button(t.dialog, "Word, $1").click()]);
    say(at("Word goes to the $1 checkout"), t.calls.includes("create_session"));
    await t.context.close();
  }
  {
    const t = await open(width, { verify: "down" });
    await t.press();
    await button(t.dialog, "Try Word again").waitFor();
    const [file] = await Promise.all([t.page.waitForEvent("download"), button(t.dialog, "Download PDF, free").click()]);
    say(at("the free PDF works while payments are down, with no alarm"), await isPdf(file) && (await t.dialog.getByRole("alert").count()) === 0);
    await t.context.close();
  }
  {
    const t = await open(width, { look: "modern" });
    const before = await t.saved();
    await t.press();
    await t.dialog.getByText("$1 · PDF + Word").waitFor();
    await t.shot("other-look");
    say(at("another look says $1 and offers the free one"), await button(t.dialog, "Pay $1 and download").isVisible() && (await button(t.dialog, "Download PDF, free").count()) === 0);
    await button(t.dialog, "Switch to the ATSHack look, PDF free").click();
    await button(t.dialog, "Download PDF, free").waitFor();
    await t.page.waitForTimeout(700);
    const after = await t.saved();
    const changed = after.metadata.template;
    after.metadata.template = before.metadata.template;
    say(at("one press changes the look and nothing else"), changed === "atshack" && different(before, after) === "", different(before, after));
    const [file] = await Promise.all([t.page.waitForEvent("download"), button(t.dialog, "Download PDF, free").click()]);
    say(at("then the PDF is free"), await isPdf(file));
    await t.context.close();
  }
  for (const look of ["modern", "atshack"]) {
    const t = await open(width, { look, verify: "down", paidBefore: true });
    await t.press();
    await button(t.dialog, "Try again").waitFor();
    const words = (await t.dialog.innerText()).replace(/Tailor it for \$1/, "");
    say(at(`paid before, payments down, ${look} look: no price, a plain message`), !/\$1|PDF free|, free/.test(words) && (await t.dialog.getByRole("alert").count()) === 1, words);
    if (look === "atshack") {
      const [file] = await Promise.all([t.page.waitForEvent("download"), button(t.dialog, "Download PDF").click()]);
      say(at("and the ATSHack PDF still downloads"), await isPdf(file));
      await t.shot("paid-down");
    } else say(at("and the other look waits for the answer"), (await button(t.dialog, "Download PDF").count()) === 0);
    await t.context.close();
  }
  for (const look of ["modern", "atshack"]) {
    const t = await open(width, { look, verify: "paid" });
    await t.press();
    await button(t.dialog, "Download Word").waitFor();
    const words = (await t.dialog.innerText()).replace(/Tailor it for \$1/, "");
    say(at(`a paid resume in the ${look} look shows no price`), !/\$1|\bfree look\b|PDF free/.test(words), words);
    const [file] = await Promise.all([t.page.waitForEvent("download"), button(t.dialog, "Download Word").click()]);
    say(at(`a paid resume in the ${look} look still gives the Word file`), /\.docx$/.test(file.suggestedFilename()));
    if (look === "modern") {
      await t.page.getByRole("tab", { name: "Design" }).or(button(t.page, "Design")).first().click();
      await t.page.locator(".look-facts").first().waitFor();
      say(at("a paid resume's looks name no price"), (await t.page.locator(".look-price").count()) === 0);
    }
    await t.context.close();
  }
  {
    // the walk of a warehouse supervisor who skips work history
    const t = await open(width), p = t.page;
    const next = () => button(p, "Next").click();
    const step = async (n) => p.getByText(`Step ${n} of 8`, { exact: true }).waitFor();
    await p.goto(server.base + "/builder/#/start");
    await step(1);
    await button(p, "Experienced professional").click();
    await next(); await step(2);
    await p.locator(".template-card .look-price").first().waitFor();
    const prices = await p.locator(".template-card .look-price").allInnerTexts();
    say(at("the look step names every price"), prices.filter((x) => x === "PDF free, Word $1").length === 1 && prices.filter((x) => x === "$1 for PDF and Word").length === 3, prices.join("|"));
    await t.shot("looks");
    await next(); await step(3);
    await p.getByLabel("Full name", { exact: true }).fill("Jordan Lee");
    await p.getByLabel("Job title you want (optional)", { exact: true }).fill("Warehouse Supervisor");
    await p.getByLabel("Email", { exact: true }).fill("jordan@example.com");
    await next(); await step(4);
    say(at("the first job is 'Add a job'"), await button(p, "Add a job").isVisible() && (await button(p, "Add another job").count()) === 0);
    await button(p, "Skip this step").click(); await step(5);
    await p.getByLabel("School", { exact: true }).or(p.getByLabel("School or program", { exact: true })).first().fill("State College");
    await next(); await step(6);
    say(at("real skills for the title"), await button(p, "OSHA 10").isVisible() && await button(p, "Cycle counts").isVisible());
    say(at("no empty 'From your resume' block"), (await p.getByText("From your resume").count()) === 0 && (await p.getByText("No matches yet").count()) === 0);
    await t.shot("skills");
    await button(p, "OSHA 10").click();
    await next(); await step(7);
    await p.getByLabel("Professional summary", { exact: true }).fill("Warehouse supervisor.");
    await next(); await step(8);
    await p.getByText("No work history yet").waitFor();
    say(at("prices stand on the review step's buttons"), await button(p, "Download PDF, free").isVisible() && await button(p, "Word, $1").isVisible());
    await t.shot("review");
    const asked = t.calls.length;
    const [file] = await Promise.all([p.waitForEvent("download"), button(p, "Download PDF, free").click()]);
    const tailorLine = button(p, "Tailor it for $1").and(p.locator(":visible"));
    await tailorLine.waitFor();
    say(at("one Tailor line, inside the window"), await tailorLine.count() === 1 && (width === 1440 || await tailorLine.evaluate((n) => { const b = n.getBoundingClientRect(); return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === n; })));
    say(at("the review step's free PDF downloads in one press, no pop-up"), await isPdf(file) && (await t.dialog.count()) === 0 && t.calls.length === asked);
    await t.shot("review-done");
    say(at("no sideways scroll"), await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await button(p, "Word, $1").click();
    await button(t.dialog, "Word, $1").and(p.locator(":enabled")).waitFor();
    await t.shot("review-word");
    await p.keyboard.press("Escape");
    await p.getByRole("button", { name: "Edit: No work history yet" }).click();
    await step(4);
    say(at("Edit leads back to the jobs step"), true);
    await t.context.close();
  }
}
await browser.close();
await server.close?.();
console.log(bad ? `FAIL ${bad}` : "OK free PDF");
process.exit(bad ? 1 : 0);
