import "./source-loader.mjs";
// REAL pay flow against the test copy of the n8n workflow and Stripe TEST mode. Driven by _tools/n8n_v2/builder_pay_copy_test.py
// (a throwaway copy of the live pay workflow; its address comes in PAY_ENDPOINT).
//   PART=paid   seed -> Pay $1 -> Stripe test card -> back -> Paid -> PDF -> refresh -> Word; cancel path; replay on another resume
//   PART=pro    signed-in member (PAY_QA_SESSION in env, never printed): expects PRO=1 "Included with Pro" or PRO=0 the $1 dialog
// Prints one JSON result line per step: {"step":..,"ok":true|false,"note":..}. Screenshots go to OUT.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const PART = process.env.PART || "paid";
if (!process.env.PAY_ENDPOINT) throw new Error("PAY_ENDPOINT is required: run _tools/n8n_v2/builder_pay_copy_test.py");
const OUT = process.env.OUT;
await mkdir(OUT, { recursive: true });
process.env.CAPTURE_PORT = process.env.CAPTURE_PORT || "8123";
const server = await serveBuilder();
const browser = await launchBrowser();
// LOOK=atshack: the PDF is free there, so the payment is for the Word file.
const LOOK = process.env.LOOK || "modern";
const PRICE = LOOK === "atshack" ? "Word is $1, one time." : "$1 · PDF + Word";
const PAY = LOOK === "atshack" ? "Word, $1" : "Pay $1 and download";
const results = [];
const step = (name, ok, note = "") => {
  results.push({ step: name, ok, note });
  console.log(JSON.stringify({ step: name, ok, note }));
};
const { sampleResume } = await import("../src/sample-resume.ts");
async function seed(page, id, name, who) {
  const data = sampleResume();
  data.metadata.template = LOOK;
  data.basics.name = who;
  await page.evaluate(
    ({ id, name, data }) =>
      localStorage.setItem(
        "atshack.builder." + id,
        JSON.stringify({ id, name, data, hasSavedChanges: true, updatedAt: new Date().toISOString() }),
      ),
    { id, name, data },
  );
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
  const path = await download.path();
  return readFile(path);
}
let current;
try {
  for (const width of (process.env.WIDTHS || "1440,390").split(",").map(Number)) {
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      deviceScaleFactor: 1,
      acceptDownloads: true,
    });
    // 12-12: the live checkout stays on; test runs use the TEST copy of the pay workflow
    await context.route("**/webhook/builder-pay-v2", (route) => route.continue({ url: process.env.PAY_ENDPOINT }));
    const page = await context.newPage();
    current = page;
    const calls = [];
    const seen = {};
    page.on("request", (r) => {
      if (r.url().includes("/webhook/builder-pay-v2")) {
        try {
          const b = JSON.parse(r.postData() || "{}");
          if (b.action) calls.push(b.action + (b.access_token ? "+token" : ""));
          if (b.session_id && !seen.session) seen.session = b.session_id;
        } catch {}
      }
    });
    const shot = (n) => page.screenshot({ path: `${OUT}/${PART}-${width}-${n}.png` });
    const base = server.base + "/builder/";
    const tag = (s) => `${s} @${width}`;
    if (PART === "pro") {
      const session = process.env.PAY_QA_SESSION;
      await page.goto(base);
      await page.evaluate((s) => localStorage.setItem("sb-jjiizicwjldusuteffnb-auth-token", s), session);
      const id = crypto.randomUUID();
      await seed(page, id, "Pro check", "Pat Pro");
      await page.goto(base + `#/r/${id}`);
      await page.reload(); // the store reads the member session at page load
      await page.getByRole("button", { name: "Download", exact: true }).click();
      const dialog = page.getByRole("dialog");
      if (process.env.PRO === "1") {
        await dialog.getByText("Included with Pro").waitFor({ timeout: 30000 });
        await shot("pro-dialog");
        const wait = page.waitForEvent("download", { timeout: 60000 });
        await dialog.getByRole("button", { name: "Download PDF" }).click();
        const bytes = await readBytes(await wait);
        step(tag("pro member: included with Pro, no payment, PDF downloads"), bytes.subarray(0, 4).toString() === "%PDF" && calls.includes("verify_session+token") && !calls.includes("create_session"), `${bytes.length} bytes; calls=${calls.join(",")}`);
      } else {
        await dialog.getByText(PRICE).waitFor({ timeout: 30000 });
        await shot("not-pro-dialog");
        step(tag("signed-in member without Pro still sees the $1 dialog (server was asked with the member token)"), calls.includes("verify_session+token"), `calls=${calls.join(",")}`);
      }
      await context.close();
      continue;
    }
    if (PART === "cancel") {
      // 12-29: one run in three came back from a cancelled checkout to an empty page; ten returns must all paint
      await page.goto(base);
      const id = crypto.randomUUID();
      await seed(page, id, "Cancel check", "Cal Cancel");
      for (let n = 1; n <= 10; n++) {
        await page.goto(base + `#/r/${id}`);
        await page.reload();
        await page.getByRole("button", { name: "Download", exact: true }).click();
        await page.getByRole("dialog").getByRole("button", { name: PAY }).click();
        await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60000 });
        await page.waitForLoadState("domcontentloaded");
        const link = page.locator("[data-testid='business-link'], a:has-text('Back'), a[href*='pay_cancel']").first();
        await link.waitFor({ timeout: 30000 });
        await link.click();
        await page.waitForURL(/127\.0\.0\.1:8123\/builder\//, { timeout: 60000 });
        await page.getByText("Checkout cancelled").waitFor({ timeout: 30000 });
        await page.waitForTimeout(1500);
        const frames = await page.evaluate(() => Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))), new Promise((r) => setTimeout(() => r(false), 3000))]));
        const picture = await page.screenshot({ path: `${OUT}/cancel-${width}-${n}.png` });
        step(tag(`return ${n} from a cancelled checkout paints the page`), frames && picture.length > 25000, `${picture.length} bytes, frames ${frames}`);
      }
      await context.close();
      continue;
    }
    // ---- paid path
    await page.goto(base);
    const R1 = crypto.randomUUID();
    await seed(page, R1, "Paid check", "Pia Paid");
    await page.goto(base + `#/r/${R1}`);
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText(PRICE).waitFor({ timeout: 30000 });
    const text = await dialog.innerText();
    step(tag("dialog says $1 · PDF + Word, no test wording"), !/testing|not connected|free while/i.test(text), text.replace(/\s+/g, " ").slice(0, 120));
    await shot("1-dialog");
    await dialog.getByRole("button", { name: PAY }).click();
    await stripePay(page);
    await page.waitForURL(/127\.0\.0\.1:8123\/builder\//, { timeout: 90000 });
    await dialog.getByText("Payment confirmed. Your resume is ready to download.").waitFor({ timeout: 40000 });
    const session = seen.session;
    step(tag("Stripe test card 4242 -> back on /builder/, resume route kept, session sent to the server"), /^cs_test_/.test(session || "") && page.url().includes(`#/r/${R1}`), (session || "").slice(0, 12) + "...");
    await shot("2-paid");
    step(tag("server confirmed paid: dialog shows payment confirmation, URL query removed"), !page.url().includes("pay_session"), page.url().slice(0, 70));
    const kept = await page.evaluate((id) => JSON.parse(localStorage.getItem("atshack.builder." + id)).data.basics.name, R1);
    step(tag("resume survived the redirect (localStorage)"), kept === "Pia Paid", kept);
    let wait = page.waitForEvent("download", { timeout: 60000 });
    await dialog.getByRole("button", { name: "Download PDF" }).click();
    let bytes = await readBytes(await wait);
    step(tag("PDF unlocked and downloads"), bytes.subarray(0, 4).toString() === "%PDF", `${bytes.length} bytes`);
    await writeFile(`${OUT}/paid-${width}.pdf`, bytes);
    await page.reload();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await dialog.getByText("Payment found. PDF and Word are unlocked for this resume.").waitFor({ timeout: 40000 });
    step(tag("refresh after paying still unlocks via the confirmed session"), true, "dialog says payment was found after reload");
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    wait = page.waitForEvent("download", { timeout: 60000 });
    await page.getByRole("dialog").getByRole("button", { name: "Download Word" }).click();
    bytes = await readBytes(await wait);
    step(tag("Word unlocked with the same payment"), bytes.subarray(0, 2).toString() === "PK", `${bytes.length} bytes`);
    await writeFile(`${OUT}/paid-${width}.docx`, bytes);
    // ---- replay: the same paid session cannot unlock another resume
    const R3 = crypto.randomUUID();
    await seed(page, R3, "Replay check", "Rae Replay");
    await page.evaluate(([id, s]) => localStorage.setItem("atshack.pay." + id, s), [R3, session]);
    await page.goto(base + `#/r/${R3}`);
    await page.reload();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await page.getByRole("dialog").getByText(PRICE).waitFor({ timeout: 30000 });
    step(tag("a paid session copied onto another resume does NOT unlock it"), true, "server answered locked");
    await shot("3-replay-locked");
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
    // ---- cancel path
    const R2 = crypto.randomUUID();
    await seed(page, R2, "Cancel check", "Cal Cancel");
    await page.goto(base + `#/r/${R2}`);
    await page.reload();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await page.getByRole("dialog").getByRole("button", { name: PAY }).click();
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60000 });
    await page.waitForLoadState("domcontentloaded");
    await shot("4-stripe-page");
    const back = page.locator("[data-testid='business-link'], a:has-text('Back'), a[href*='pay_cancel']").first();
    await back.waitFor({ timeout: 30000 });
    await back.click();
    await page.waitForURL(/127\.0\.0\.1:8123\/builder\//, { timeout: 60000 });
    await page.getByText("Checkout cancelled").waitFor({ timeout: 30000 });
    await shot("5-cancelled");
    const nm = await page.evaluate((id) => JSON.parse(localStorage.getItem("atshack.builder." + id)).data.basics.name, R2);
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await page.getByRole("dialog").getByText(PRICE).waitFor({ timeout: 30000 });
    step(tag("cancelled checkout returns to the editor, resume intact, still locked"), nm === "Cal Cancel" && !page.url().includes("pay_cancel"), nm);
    step(tag("server calls seen"), calls.includes("create_session") && calls.filter((c) => c === "verify_session").length >= 2, calls.join(","));
    await context.close();
  }
} catch (e) {
  await current?.screenshot({ path: `${OUT}/crash.png` }).catch(() => {});
  step("flow crashed", false, String(e).slice(0, 300));
  process.exitCode = 1;
} finally {
  await browser.close();
  await server.close();
}
if (results.some((r) => !r.ok)) process.exitCode = 1;
