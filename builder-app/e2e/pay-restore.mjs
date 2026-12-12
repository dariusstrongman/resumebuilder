import "./source-loader.mjs";
// RESTORE after a failed return from Stripe, against the TEST copy of the pay workflow and Stripe TEST mode (never live).
//   pay in test mode -> block the success redirect (tab closed / redirect blocked) -> reopen /builder in the same browser
//   expects: the resume unlocks by the server's lookup of a paid session bound to this resume id; PDF and Word both download;
//   a second checkout cannot start; a different resume stays locked; the "Already paid? Restore my download" button works.
// Driven by _tools/atshack_builder_pay_check.py (PART not used). Prints one JSON line per step.
import { mkdir, readFile } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const OUT = process.env.OUT;
const TEST_HOOK = "https://n8n.stromation.com/webhook/builder-pay-v2-test";
await mkdir(OUT, { recursive: true });
process.env.CAPTURE_PORT = process.env.CAPTURE_PORT || "8123";
const server = await serveBuilder();
const browser = await launchBrowser();
const step = (name, ok, note = "") => console.log(JSON.stringify({ step: name, ok, note }));
const { sampleResume } = await import("../src/sample-resume.ts");
async function seed(page, id, name, who) {
  const data = sampleResume();
  data.basics.name = who;
  await page.evaluate(
    ({ id, name, data }) =>
      localStorage.setItem("atshack.builder." + id, JSON.stringify({ id, name, data, hasSavedChanges: true, updatedAt: new Date().toISOString() })),
    { id, name, data },
  );
}
async function hook(body) {
  const r = await fetch(TEST_HOOK, { method: "POST", headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:8123" }, body: JSON.stringify(body) });
  return r.json();
}
async function stripePay(page) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60000 });
  // The hosted page draws its form inside a Stripe frame.
  let f;
  for (let i = 0; i < 60 && !f; i++) {
    f = page.frames().find((fr) => fr.url().includes("elements-inner"));
    if (!f) await page.waitForTimeout(500);
  }
  if (!f) throw new Error("Stripe form frame not found");
  await f.getByText("Card", { exact: true }).first().click({ timeout: 30000 });
  const field = (re) => f.locator(`input[autocomplete='${re}'], input[name='${re}']`).first();
  await f.locator("input[name='email'], input[type='email'], input[autocomplete='email']").first().fill(`builder-test-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`, { timeout: 20000 }).catch(() => {});
  await field("cc-number").fill("4242424242424242", { timeout: 30000 }).catch(async (e) => {
    await page.screenshot({ path: `${OUT}/stripe-debug.png` });
    throw e;
  });
  await field("cc-exp").fill("1234");
  await field("cc-csc").fill("123");
  const nm = f.locator("input[autocomplete='cc-name'], input[name='name'], input[name='billingName']").first();
  if (await nm.isVisible().catch(() => false)) await nm.fill("Test Builder");
  const zip = f.locator("input[name='postalCode'], input[autocomplete='postal-code']").first();
  if (await zip.isVisible().catch(() => false)) await zip.fill("60601");
  const save = f.getByRole("checkbox", { name: /Save my information/ });
  if (await save.isChecked().catch(() => false)) await save.uncheck().catch(() => {});
  await page.screenshot({ path: `${OUT}/stripe-filled.png` });
  const payBtn = f.locator("button[type='submit']").filter({ hasText: /^\s*Pay\s*$/ }).first();
  await payBtn.scrollIntoViewIfNeeded().catch(() => {});
  await payBtn.click({ timeout: 20000 }).catch(() => page.locator("button[type='submit'], .SubmitButton").first().click());
  for (let attempt = 0; attempt < 4 && page.url().includes("checkout.stripe.com"); attempt++) {
    await page.waitForTimeout(attempt === 0 ? 8000 : 12000);
    if (!page.url().includes("checkout.stripe.com")) break;
    await page.screenshot({ path: `${OUT}/stripe-after-pay-${attempt}.png`, fullPage: true }).catch(() => {});
    // still here: submit again (the first click can land while the card fields are still validating)
    await payBtn.scrollIntoViewIfNeeded().catch(() => {});
    await payBtn.click({ timeout: 10000 }).catch(() => zip.press("Enter").catch(() => {}));
  }
}
async function readBytes(download) {
  return readFile(await download.path());
}
let current;
try {
  for (const width of (process.env.WIDTHS || "1440,390").split(",").map(Number)) {
    const tag = (s) => `${s} @${width}`;
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1, acceptDownloads: true });
    // the builder talks to the TEST copy of the pay workflow
    await context.route("**/webhook/builder-pay-v2", (route) => route.continue({ url: TEST_HOOK }));
    // the buyer never gets back: the success redirect is blocked (tab closed, redirect blocked, app switched)
    await context.route(/\/builder\/\?pay_session=/, (route) => route.abort());
    const page = await context.newPage();
    current = page;
    const shot = (n) => page.screenshot({ path: `${OUT}/restore-${width}-${n}.png` });
    const base = server.base + "/builder/";
    const R = crypto.randomUUID();
    const R2 = crypto.randomUUID();
    await page.goto(base);
    await seed(page, R, "Restore check", "Pat Restore");
    await seed(page, R2, "Other resume", "Olive Other");
    await page.goto(base + `#/r/${R}`);
    await page.getByRole("button", { name: "Download", exact: true }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByText("$1 · PDF + Word").waitFor({ timeout: 30000 });
    step(tag("unpaid resume is locked before paying"), true);
    await dialog.getByRole("button", { name: "Pay $1 and download" }).click();
    await stripePay(page);
    // the redirect was blocked: whatever page we are on, the browser never came back to the builder with a session id
    await page.waitForTimeout(6000);
    await page.goto(base); // the blocked redirect left an error page; this is the same browser reopening the builder
    const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("atshack.pay.")));
    step(tag("paid in test mode, return from Stripe skipped (no pay_session stored)"), stored.length === 0, `stored=${stored.join(",")}`);
    // Stripe search can lag up to about a minute: poll the server for the paid state of THIS resume id
    let found = false;
    for (let i = 0; i < 24 && !found; i++) {
      const j = await hook({ action: "verify_session", resume_id: R });
      found = j.unlocked === true;
      if (!found) await new Promise((r) => setTimeout(r, 5000));
    }
    step(tag("server finds the paid session bound to this resume id (no session id sent)"), found);
    const other = await hook({ action: "verify_session", resume_id: R2 });
    step(tag("a different resume id is NOT unlocked by it"), other.unlocked === false, JSON.stringify(other));
    const again = await hook({ action: "create_session", resume_id: R, return_origin: "http://127.0.0.1:8123" });
    step(tag("second checkout cannot start for the paid resume (already_paid, no url)"), again.already_paid === true && !again.url, JSON.stringify(again).slice(0, 80));
    // reopen the builder in the same browser
    await page.goto(base);
    await page.goto(base + `#/r/${R}`);
    await page.reload();
    await shot("reopened");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByText("Paid").first().waitFor({ timeout: 40000 });
    step(tag("reopen /builder, press Download: unlocked on its own (Paid), no checkout"), true);
    await dialog.getByText("Payment found. PDF and Word are unlocked for this resume.").waitFor({ timeout: 20000 });
    step(tag("the dialog says the payment was found at load"), true);
    await shot("dialog-unlocked");
    let wait = page.waitForEvent("download", { timeout: 60000 });
    await dialog.getByRole("button", { name: "Download PDF" }).click();
    const pdf = await readBytes(await wait);
    step(tag("PDF downloads with no second payment"), pdf.subarray(0, 4).toString() === "%PDF");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click().catch(() => {});
    await page.getByLabel("Download format", { exact: true }).selectOption("DOCX").catch(async () => {
      await page.getByRole("button", { name: "More", exact: true }).click();
      await page.getByLabel("Mobile download format", { exact: true }).selectOption("DOCX");
    });
    await page.getByRole("button", { name: "Download", exact: true }).click();
    wait = page.waitForEvent("download", { timeout: 60000 });
    await page.getByRole("dialog").getByRole("button", { name: "Download DOCX" }).click();
    const docx = await readBytes(await wait);
    step(tag("Word downloads too (both files)"), docx.subarray(0, 2).toString() === "PK");
    // a different resume stays locked, and the restore button reports honestly
    await page.goto(base + `#/r/${R2}`);
    await page.reload();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByText("$1 · PDF + Word").waitFor({ timeout: 30000 });
    await dialog.getByRole("button", { name: "Already paid? Restore my download" }).click();
    await dialog.getByText("No payment found for this resume yet.").waitFor({ timeout: 30000 });
    step(tag("other resume stays locked; Restore says no payment found"), true);
    await shot("other-locked");
    await context.close();
  }
  console.log(JSON.stringify({ step: "done", ok: true }));
} catch (e) {
  console.log(JSON.stringify({ step: "ERROR", ok: false, note: String(e && e.message).slice(0, 300) }));
  if (current) await current.screenshot({ path: `${OUT}/restore-error.png` }).catch(() => {});
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
  process.exit(process.exitCode || 0);
}
