import "./source-loader.mjs";
// 12-12 double-charge fix, planted journeys in Stripe TEST mode against the TEST copies of the Tailor and Builder Pay workflows (never live):
//   1. pay the Tailor's $1 in test mode -> its success page -> "Open in the builder" -> Download: PDF and Word download with NO second checkout
//   2. the SAME Tailor payment on a second resume is refused (server + browser): that resume still asks the $1
//   3. a resume with no Tailor payment still asks the $1 and Pay opens a Stripe checkout
//   4. two resumes racing for one Tailor payment: exactly one unlocks
// The Tailor's own "fulfill" answer is stubbed (no AI run, no email); everything about the payment and the unlock is real.
// Env: OUT, TAILOR_HOOK (Tailor TEST copy url), TEST_HOOK (Builder Pay TEST copy url), WIDTHS (default "1440,390"), BUILDER_OUT_DIR, CAPTURE_PORT.
// Prints one JSON line per step; the cs_test ids it paid are printed as step "session" so the caller can clean up.
import { mkdir, readFile } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const OUT = process.env.OUT || "out";
const TAILOR_HOOK = process.env.TAILOR_HOOK;
const TEST_HOOK =
  process.env.TEST_HOOK ||
  "https://n8n.stromation.com/webhook/builder-pay-v2-test";
const ORIGIN = "http://127.0.0.1:8123";
if (!TAILOR_HOOK) throw new Error("TAILOR_HOOK is required");
await mkdir(OUT, { recursive: true });
process.env.CAPTURE_PORT = process.env.CAPTURE_PORT || "8123";
const server = await serveBuilder();
const browser = await launchBrowser();
let failed = false;
const step = (name, ok, note = "") => {
  if (!ok) failed = true;
  console.log(JSON.stringify({ step: name, ok, note }));
};
const RESUME = `Pat Tailored
Chicago, IL | pat.tailored@example.com | 312-555-0100

SUMMARY
Operations analyst with six years of experience improving warehouse throughput and reporting.

EXPERIENCE
Operations Analyst, Northwind Logistics | 2020 - Present
- Cut average order picking time by 18% by re-slotting the 200 fastest-moving items.
- Built a weekly throughput dashboard used by four site managers.
- Trained 12 new hires on the inventory system.

Warehouse Associate, Contoso Supply | 2017 - 2020
- Processed about 300 outbound orders per shift with a 99.6% accuracy rate.

EDUCATION
B.S. Business Administration, State University | 2017

SKILLS
Excel, SQL, inventory systems, process improvement`;
const JOB = `Logistics Analyst. We are hiring a logistics analyst to improve warehouse throughput, build weekly reports in Excel and SQL, and train new staff on inventory systems. Two to five years of experience required.`;
const post = async (url, body, origin = ORIGIN) => {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(body),
  });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const hook = async (body) => (await post(TEST_HOOK, body)).json;
const { sampleResume } = await import("../src/sample-resume.ts");
async function seed(page, id, name, who, tailorSession) {
  const data = sampleResume();
  data.basics.name = who;
  await page.evaluate(
    ({ id, name, data, tailorSession }) => {
      localStorage.setItem(
        "atshack.builder." + id,
        JSON.stringify({
          id,
          name,
          data,
          hasSavedChanges: true,
          updatedAt: new Date().toISOString(),
        }),
      );
      if (tailorSession)
        localStorage.setItem("atshack.tailor." + id, tailorSession);
    },
    { id, name, data, tailorSession },
  );
}
async function stripePay(page) {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60000 });
  let f;
  for (let i = 0; i < 60 && !f; i++) {
    f = page.frames().find((fr) => fr.url().includes("elements-inner"));
    if (!f) await page.waitForTimeout(500);
  }
  if (!f) throw new Error("Stripe form frame not found");
  await f
    .getByText("Card", { exact: true })
    .first()
    .click({ timeout: 30000 })
    .catch(() => {});
  const field = (re) =>
    f.locator(`input[autocomplete='${re}'], input[name='${re}']`).first();
  await f
    .locator(
      "input[name='email'], input[type='email'], input[autocomplete='email']",
    )
    .first()
    .fill(
      `tailor-handoff-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`,
      { timeout: 20000 },
    )
    .catch(() => {});
  await field("cc-number").fill("4242424242424242", { timeout: 30000 });
  await field("cc-exp").fill("1234");
  await field("cc-csc").fill("123");
  const nm = f
    .locator(
      "input[autocomplete='cc-name'], input[name='name'], input[name='billingName']",
    )
    .first();
  if (await nm.isVisible().catch(() => false)) await nm.fill("Test Tailor");
  const zip = f
    .locator("input[name='postalCode'], input[autocomplete='postal-code']")
    .first();
  if (await zip.isVisible().catch(() => false)) await zip.fill("60601");
  const save = f.getByRole("checkbox", { name: /Save my information/ });
  if (await save.isChecked().catch(() => false))
    await save.uncheck().catch(() => {});
  const payBtn = f
    .locator("button[type='submit']")
    .filter({ hasText: /^\s*Pay\s*$/ })
    .first();
  await payBtn.scrollIntoViewIfNeeded().catch(() => {});
  await payBtn
    .click({ timeout: 20000 })
    .catch(() =>
      page.locator("button[type='submit'], .SubmitButton").first().click(),
    );
  for (
    let attempt = 0;
    attempt < 4 && page.url().includes("checkout.stripe.com");
    attempt++
  ) {
    await page.waitForTimeout(attempt === 0 ? 8000 : 12000);
    if (!page.url().includes("checkout.stripe.com")) break;
    await payBtn.scrollIntoViewIfNeeded().catch(() => {});
    await payBtn
      .click({ timeout: 10000 })
      .catch(() => zip.press("Enter").catch(() => {}));
  }
}
const readBytes = async (download) => readFile(await download.path());
let current;
try {
  for (const width of (process.env.WIDTHS || "1440,390")
    .split(",")
    .map(Number)) {
    const tag = (s) => `${s} @${width}`;
    const context = await browser.newContext({
      viewport: { width, height: width === 390 ? 844 : 900 },
      deviceScaleFactor: 1,
      acceptDownloads: true,
    });
    await context.route("**/webhook/builder-pay-v2", (route) =>
      route.continue({ url: TEST_HOOK }),
    );
    // the Tailor's success redirect lands on OUR copy of the success page (the branch under test), not the live site
    await context.route(
      /^https:\/\/www\.atshack\.com\/success\.html/,
      (route) => {
        const q = route.request().url().split("?")[1] || "";
        return route.fulfill({
          status: 302,
          headers: { location: `${ORIGIN}/success.html?${q}` },
          body: "",
        });
      },
    );
    // the Tailor's fulfill step is stubbed (no AI, no email); the paid Stripe session id it is called with is the real one
    const cors = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "*",
      "access-control-allow-methods": "POST, OPTIONS",
    };
    await context.route("**/webhook/resume-tailor", (route) =>
      route.request().method() === "OPTIONS"
        ? route.fulfill({ status: 204, headers: cors })
        : route.fulfill({
            status: 200,
            contentType: "application/json",
            headers: cors,
            body: JSON.stringify({
              resume_text: RESUME,
              email: "pat.tailored@example.com",
              change_summary: [],
            }),
          }),
    );
    const page = await context.newPage();
    current = page;
    const checkoutCreates = [];
    page.on("request", (r) => {
      if (
        r.url().endsWith("/webhook/builder-pay-v2") &&
        r.method() === "POST" &&
        /create_session/.test(r.postData() || "")
      )
        checkoutCreates.push(r.postData());
    });
    const shot = (n) =>
      page.screenshot({ path: `${OUT}/tailor-${width}-${n}.png` });
    const base = server.base + "/builder/";
    // 0. (RACE=1, first pass only) two resumes claim ONE paid Tailor payment at the same moment: exactly one may win
    if (
      process.env.RACE === "1" &&
      width === Number((process.env.WIDTHS || "1440,390").split(",")[0])
    ) {
      const rt = await post(TAILOR_HOOK, {
        mode: "tailor",
        resume: RESUME,
        job_posting: JOB,
      });
      const rurl = rt.json.payment_url;
      const rcs = (rurl || "").match(/(cs_test_[A-Za-z0-9]+)/)?.[1];
      step("session", !!rcs, rcs || "");
      const rp = await context.newPage();
      await rp.goto(rurl);
      await stripePay(rp);
      await rp.close();
      const ids = [
        crypto.randomUUID(),
        crypto.randomUUID(),
        crypto.randomUUID(),
      ];
      const outs = await Promise.all(
        ids.map((resume_id) =>
          hook({ action: "verify_session", resume_id, tailor_session: rcs }),
        ),
      );
      const won = outs.filter((o) => o.unlocked === true).length;
      step(
        tag(
          "three resumes race for one paid Tailor payment: exactly one unlocks",
        ),
        won === 1,
        JSON.stringify(outs.map((o) => o.unlocked + ":" + (o.reason || "ok"))),
      );
    }
    // 1. the Tailor's own checkout, paid in test mode
    const t = await post(TAILOR_HOOK, {
      mode: "tailor",
      resume: RESUME,
      job_posting: JOB,
    });
    const payUrl = t.json.payment_url;
    const cs = (payUrl || "").match(/(cs_test_[A-Za-z0-9]+)/)?.[1];
    step("session", !!cs, cs || JSON.stringify(t.json).slice(0, 120));
    if (!cs) throw new Error("the Tailor test copy gave no checkout");
    await page.goto(payUrl);
    await stripePay(page);
    await page.waitForURL(/127\.0\.0\.1:8123\/success\.html/, {
      timeout: 60000,
    });
    const btn = page.getByRole("button", { name: "Open in the builder" });
    await btn.waitFor({ timeout: 60000 });
    step(
      tag("Tailor success page after paying shows Open in the builder"),
      true,
    );
    await page.screenshot({ path: `${OUT}/tailor-${width}-success.png` });
    // the SAME paid session must not unlock a resume the builder has not bound yet before it is used: ask for resume X first
    await btn.click();
    await page.waitForURL(/\/builder\/#\/(import|start)/, { timeout: 30000 });
    await page.waitForURL(/\/builder\/#\/start\/[A-Za-z0-9-]+/, {
      timeout: 60000,
    });
    const R = (page.url().match(/#\/start\/([A-Za-z0-9-]+)/) || [])[1];
    step(
      tag("builder opened with the tailored text and sorted it (new resume)"),
      !!R,
      R || page.url(),
    );
    const kept = await page.evaluate(
      (id) => localStorage.getItem("atshack.tailor." + id),
      R,
    );
    step(
      tag("the builder remembered the paid Tailor session for this resume"),
      kept === cs,
      String(kept).slice(-8),
    );
    await page.goto(base + `#/r/${R}`);
    await page.reload();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByText("Paid").first().waitFor({ timeout: 40000 });
    step(
      tag("Download on the Tailor-paid resume: unlocked (Paid), no $1 asked"),
      (await dialog.getByText("$1 · PDF + Word").count()) === 0,
    );
    await dialog
      .getByText("Payment found. PDF and Word are unlocked for this resume.")
      .waitFor({ timeout: 20000 })
      .catch(() => {});
    await shot("dialog-unlocked");
    let wait = page.waitForEvent("download", { timeout: 60000 });
    await dialog.getByRole("button", { name: "Download PDF" }).click();
    const pdf = await readBytes(await wait);
    step(
      tag("PDF downloads with no second payment"),
      pdf.subarray(0, 4).toString() === "%PDF",
    );
    await page.getByRole("button", { name: "Download", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Cancel" })
      .click()
      .catch(() => {});
    await page
      .getByLabel("Download format", { exact: true })
      .selectOption("DOCX")
      .catch(async () => {
        await page.getByRole("button", { name: "More", exact: true }).click();
        await page
          .getByLabel("Mobile download format", { exact: true })
          .selectOption("DOCX");
      });
    await page.getByRole("button", { name: "Download", exact: true }).click();
    wait = page.waitForEvent("download", { timeout: 60000 });
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Download DOCX" })
      .click();
    const docx = await readBytes(await wait);
    step(tag("Word downloads too"), docx.subarray(0, 2).toString() === "PK");
    step(
      tag("no checkout was created for the Tailor-paid resume"),
      checkoutCreates.length === 0,
      `create_session calls: ${checkoutCreates.length}`,
    );
    const again = await hook({
      action: "create_session",
      resume_id: R,
      return_origin: ORIGIN,
      tailor_session: cs,
    });
    step(
      tag("server: create_session for it answers already_paid, no url"),
      again.already_paid === true && !again.url,
      JSON.stringify(again).slice(0, 90),
    );
    // 2. the same payment on a second resume
    const R2 = crypto.randomUUID();
    const second = await hook({
      action: "verify_session",
      resume_id: R2,
      tailor_session: cs,
    });
    step(
      tag("server: the same Tailor payment on a second resume is refused"),
      second.unlocked === false && second.reason === "already_used",
      JSON.stringify(second),
    );
    await seed(page, R2, "Second resume", "Olive Second", cs);
    await page.goto(base + `#/r/${R2}`);
    await page.reload();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByText("$1 · PDF + Word").waitFor({ timeout: 40000 });
    step(
      tag(
        "browser: the second resume with the used Tailor payment still asks the $1",
      ),
      true,
    );
    await shot("second-locked");
    // 3. unpaid resume: the $1 checkout opens
    await dialog.getByRole("button", { name: "Pay $1 and download" }).click();
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 60000 });
    step(tag("unpaid resume: Pay opens a Stripe checkout"), true);
    // 4. race for one fresh Tailor payment is covered by the python driver (needs its own paid session)
    await context.close();
  }
  console.log(JSON.stringify({ step: "done", ok: !failed }));
} catch (e) {
  failed = true;
  console.log(
    JSON.stringify({
      step: "ERROR",
      ok: false,
      note: String(e && e.message).slice(0, 300),
    }),
  );
  if (current)
    await current
      .screenshot({ path: `${OUT}/tailor-error.png` })
      .catch(() => {});
} finally {
  await browser.close();
  await server.close();
  process.exit(failed ? 1 : 0);
}
