import "./source-loader.mjs";
// 10-pack credit in the download dialog against the LIVE Builder Pay (12-13). A real throwaway member (session in SESSION_FILE) with a real
// test pack; every pay request goes to the live workflow (proxied server-side with the live origin, so the browser's CORS never gets in the way).
// Run by _tools/pack_credit_live_check.py, which creates the member + pack, checks the database afterwards and deletes them. No card, no real customer.
import { mkdir, readFile } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const OUT = process.env.OUT || "out";
const WIDTH = Number(process.env.WIDTH || 1440);
const CREDITS = Number(process.env.CREDITS || 5);
const LIVE_PAY = "https://n8n.stromation.com/webhook/builder-pay-v2";
const session = JSON.parse(await readFile(process.env.SESSION_FILE, "utf8"));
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
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};
async function seed(page, id, who) {
  const data = sampleResume();
  data.basics.name = who;
  await page.evaluate(
    ({ id, data }) =>
      localStorage.setItem(
        "atshack.builder." + id,
        JSON.stringify({
          id,
          name: "Live pack check",
          data,
          hasSavedChanges: true,
          updatedAt: new Date().toISOString(),
        }),
      ),
    { id, data },
  );
}
const calls = [];
async function open() {
  const context = await browser.newContext({
    viewport: { width: WIDTH, height: WIDTH === 390 ? 844 : 900 },
    deviceScaleFactor: 1,
    acceptDownloads: true,
  });
  await context.route("**/webhook/builder-pay-v2", async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS")
      return route.fulfill({ status: 204, headers: cors });
    const b = JSON.parse(req.postData() || "{}");
    const r = await route.fetch({
      url: LIVE_PAY,
      headers: { ...req.headers(), origin: "https://www.atshack.com" },
    });
    const text = await r.text();
    let j = {};
    try {
      j = JSON.parse(text);
    } catch {}
    calls.push({
      action: b.action + (b.access_token ? "+token" : ""),
      status: r.status(),
      j,
    });
    return route.fulfill({
      status: r.status(),
      headers: { ...cors, "content-type": "application/json" },
      body: text,
    });
  });
  await context.route("**/rest/v1/resumes**", (route) =>
    route.request().method() === "GET"
      ? route.fulfill({ json: [] })
      : route.fulfill({ status: 201, json: { id: crypto.randomUUID() } }),
  );
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(server.base + "/builder/");
  await page.evaluate(
    (s) =>
      localStorage.setItem(
        "sb-jjiizicwjldusuteffnb-auth-token",
        JSON.stringify(s),
      ),
    session,
  );
  return { context, page };
}
async function openDialog(page, id) {
  await page.goto(server.base + "/builder/#/r/" + id);
  await page.reload();
  await page.getByRole("button", { name: "Download", exact: true }).click();
  return page.getByRole("dialog");
}
const uses = () => calls.filter((c) => c.action === "use_pack+token");
try {
  const tag = (s) => `${s} @${WIDTH}`;
  const { context, page } = await open();
  const R = crypto.randomUUID(),
    R2 = crypto.randomUUID();
  await seed(page, R, "Pat Pack");
  await seed(page, R2, "Olive Other");
  let dialog = await openDialog(page, R);
  await dialog.getByText("$1 · PDF + Word").waitFor();
  const btn = dialog.getByRole("button", {
    name: `Use 1 pack credit (${CREDITS} left)`,
  });
  await btn.waitFor();
  step(
    tag(
      `LIVE pack_status: the dialog offers 'Use 1 pack credit (${CREDITS} left)' next to 'Pay $1 and download'`,
    ),
    (await btn.isVisible()) &&
      (await dialog
        .getByRole("button", { name: "Pay $1 and download" })
        .isVisible()),
    JSON.stringify(
      calls
        .filter((c) => c.action.startsWith("pack_status"))
        .map((c) => [c.status, c.j.credits, c.j.signed_in]),
    ),
  );
  step(tag("nothing is spent just by opening the dialog"), uses().length === 0);
  const box = await dialog.boundingBox();
  step(
    tag("the dialog fits the screen (no sideways scroll)"),
    box &&
      box.x >= 0 &&
      box.x + box.width <= WIDTH &&
      (await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      )),
    JSON.stringify(box),
  );
  await page.screenshot({ path: `${OUT}/live-${WIDTH}-1-locked.png` });
  await btn.click();
  await dialog.getByText("Pack credit used").waitFor();
  step(
    tag(
      "one click: 'Pack credit used', exactly one LIVE use_pack request, spent true, credit left = start - 1",
    ),
    uses().length === 1 &&
      uses()[0].status === 200 &&
      uses()[0].j.spent === true &&
      uses()[0].j.credits_left === CREDITS - 1,
    JSON.stringify(
      uses().map((c) => [c.status, c.j.unlocked, c.j.spent, c.j.credits_left]),
    ),
  );
  const pill = page.locator(".nav2__cta").first();
  await page
    .waitForFunction(
      (n) =>
        document.querySelector(".nav2__cta")?.innerText.includes(String(n)),
      CREDITS - 1,
      { timeout: 10000 },
    )
    .catch(() => {});
  const pillText = (await pill.innerText()).replace(/\s+/g, " ");
  step(
    tag(
      `the site bar's Tailor button shows the same number (${CREDITS - 1} left) right after the spend`,
    ),
    pillText.includes(String(CREDITS - 1)) &&
      !pillText.includes(String(CREDITS)),
    pillText,
  );
  await page.screenshot({ path: `${OUT}/live-${WIDTH}-2-unlocked.png` });
  const wait = page.waitForEvent("download", { timeout: 60000 });
  await dialog.getByRole("button", { name: "Download PDF" }).click();
  const pdf = await readFile(await (await wait).path());
  step(
    tag("PDF downloads with the credit (no checkout)"),
    pdf.subarray(0, 4).toString() === "%PDF" &&
      !calls.some((c) => c.action.startsWith("create_session")),
  );
  dialog = await openDialog(page, R);
  await dialog.getByText("Pack credit used").waitFor();
  step(
    tag(
      "reopen the same resume: still unlocked (LIVE verify_session), NO second credit spent",
    ),
    uses().length === 1,
    calls.map((c) => c.action).join(","),
  );
  await dialog.getByRole("button", { name: "Cancel" }).click();
  dialog = await openDialog(page, R2);
  await dialog
    .getByRole("button", { name: `Use 1 pack credit (${CREDITS - 1} left)` })
    .waitFor();
  step(
    tag(`a second resume is still locked and offers '(${CREDITS - 1} left)'`),
    true,
  );
  await page.screenshot({ path: `${OUT}/live-${WIDTH}-3-second.png` });
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await context.close();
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
