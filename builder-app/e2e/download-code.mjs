import "./source-loader.mjs";
// 10-pack code box in the Download dialog (12-21, Darius "i see no promo on this page"). The pay workflow is stood in locally
// (no live service, no real code is spent); the REAL server rules (atomic, one use per resume, never twice, used-up / unknown
// refused) are proven on a TEST copy by _tools/n8n_v2/builder_code_test.py and in the database by builder_code_db.py selftest.
// This check proves what the BROWSER does, at 390 and 1440:
//   D1 first open shows no "No payment found" line (it only follows a real Restore click) and offers "Have a 10-pack code?"
//   D2 NO_SHIFT: opening the box, a refused code, and closing it move nothing (dialog, Pay button, shared links/form slot within 1px)
//   D3 an unknown / used-up / malformed code shows its plain message and unlocks nothing (NO_CLIENT_ENTITLEMENT)
//   D4 a good code unlocks PDF + Word with exactly one use_code request; reopening spends nothing again
//   D5 Restore with nothing paid shows the "No payment found" line, after the click only
// Prints one JSON line per step; exit 1 on any failure.
import { mkdir } from "node:fs/promises";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const OUT = process.env.OUT || "out";
await mkdir(OUT, { recursive: true });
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
const NO_PAYMENT = "No payment found for this resume yet";
async function seed(page, id) {
  const data = sampleResume();
  data.metadata.template = "modern"; // a look whose PDF is not free
  data.basics.name = "Casey Code";
  await page.evaluate(
    ({ id, data }) =>
      localStorage.setItem(
        "atshack.builder." + id,
        JSON.stringify({ id, name: "Code check", data, hasSavedChanges: true, updatedAt: new Date().toISOString() }),
      ),
    { id, data },
  );
}
/** a stateful stand-in for the pay workflow's use_code: GOOD-CODE has 3 uses, USED-UP has 0, anything else is unknown */
function makePay() {
  const st = { uses: { "PACK-GOOD-0001": 3, "PACK-USED-0000": 0 }, spent: new Set(), calls: [] };
  const handler = async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const b = JSON.parse(req.postData() || "{}");
    st.calls.push(b.action);
    let json = { ok: true, unlocked: false, via: null };
    if (b.action === "verify_session" && st.spent.has(b.resume_id)) json = { ok: true, unlocked: true, via: "paid", source: "pack" };
    if (b.action === "use_code") {
      const code = String(b.code || "");
      if (st.spent.has(b.resume_id)) json = { ok: true, unlocked: true, via: "paid", source: "pack", spent: false };
      else if (!/^[A-Z0-9-]{4,64}$/.test(code)) json = { ok: true, unlocked: false, reason: "bad_code" };
      else if (!(code in st.uses)) json = { ok: true, unlocked: false, reason: "unknown_code" };
      else if (st.uses[code] < 1) json = { ok: true, unlocked: false, reason: "used_up" };
      else {
        st.uses[code]--;
        st.spent.add(b.resume_id);
        json = { ok: true, unlocked: true, via: "paid", source: "pack", spent: true, uses_left: st.uses[code] };
      }
    }
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: JSON.stringify(json) });
  };
  return { st, handler };
}
const rects = (dialog) =>
  dialog.evaluate((d) => {
    const r = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return [b.x, b.y, b.width, b.height].map(Math.round);
    };
    return {
      dialog: r(d),
      pay: r(d.querySelector('[data-paywall="pay"].primary')),
      links: r(d.querySelector('[data-paywall="code"]')),
      cancel: r(d.querySelector('button[aria-label="Cancel"]')),
      tailor: r(d.querySelector(".tailor-card")),
    };
  });
const same = (a, b) =>
  Object.keys(a).every((k) => a[k] && b[k] && a[k].every((v, i) => Math.abs(v - b[k][i]) <= 1));
try {
  for (const width of (process.env.WIDTHS || "1440,390").split(",").map(Number)) {
    const tag = (s) => `${s} @${width}`;
    const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, deviceScaleFactor: 1 });
    const pay = makePay();
    await context.route("**/webhook/builder-pay-v2", pay.handler);
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    await page.goto(server.base + "/builder/");
    const R = crypto.randomUUID();
    await seed(page, R);
    const openDialog = async () => {
      await page.goto(server.base + "/builder/#/r/" + R);
      await page.reload();
      await page.getByRole("button", { name: "Download", exact: true }).click();
      const d = page.getByRole("dialog");
      await d.getByText("$1 · PDF + Word").or(d.getByRole("button", { name: /^Download / })).first().waitFor();
      return d;
    };
    let dialog = await openDialog();
    const toggle = dialog.getByRole("button", { name: "Have a 10-pack code?" });
    step(tag("D1 first open: no 'No payment found' line, code box offered"),
      !(await dialog.innerText()).includes(NO_PAYMENT) && (await toggle.isVisible()));
    const base = await rects(dialog);
    await page.screenshot({ path: `${OUT}/code-${width}-1-locked.png` });
    await toggle.click();
    const input = dialog.getByLabel("10-pack code");
    await input.waitFor();
    step(tag("D2a opening the code box moves nothing, the input has focus"),
      same(base, await rects(dialog)) && !(await toggle.isVisible()) &&
        !(await dialog.getByRole("button", { name: "Already paid? Restore my download" }).isVisible()) && (await input.evaluate((el) => el === document.activeElement)), JSON.stringify([base, await rects(dialog)]));
    for (const [code, text, label] of [
      ["PACK-NOPE-1234", "Code not found. Check it", "unknown"],
      ["PACK-USED-0000", "This code has no uses left", "used up"],
      ["<bad>", "Use letters, numbers and dashes only.", "malformed"],
    ]) {
      await input.fill(code);
      await dialog.getByRole("button", { name: "Apply" }).click();
      await dialog.getByText(text).waitFor();
      step(tag(`D3 ${label} code: plain message, still locked, nothing moved`),
        (await dialog.getByRole("button", { name: "Pay $1 and download" }).isVisible()) && same(base, await rects(dialog)), JSON.stringify(await rects(dialog)));
    }
    await page.screenshot({ path: `${OUT}/code-${width}-2-refused.png` });
    await dialog.getByRole("button", { name: "Close the code box" }).click();
    const focused = await page
      .waitForFunction(() => document.activeElement?.textContent === "Have a 10-pack code?", null, { timeout: 2000 })
      .then(() => true, () => false);
    const after = await rects(dialog);
    step(tag("D2b closing the code box moves nothing, focus back on the toggle"), same(base, after) && focused,
      JSON.stringify({ focused, base, after }));
    await dialog.getByRole("button", { name: "Already paid? Restore my download" }).click();
    await dialog.getByText(NO_PAYMENT).waitFor();
    step(tag("D5 Restore with nothing paid shows 'No payment found' (after the click only)"), true);
    await toggle.click();
    await input.fill("PACK-NOPE-5678");
    await dialog.getByRole("button", { name: "Apply" }).click();
    await dialog.getByText("Code not found. Check it").waitFor();
    step(tag("D5b a code message never sits next to 'No payment found'"), !(await dialog.innerText()).includes(NO_PAYMENT));
    await dialog.getByRole("button", { name: "Close the code box" }).click();
    await toggle.click();
    const before = pay.st.calls.filter((c) => c === "use_code").length;
    await input.fill("pack-good-0001");
    await dialog.getByRole("button", { name: "Apply" }).click();
    await dialog.getByRole("button", { name: "Download PDF" }).waitFor();
    step(tag("D4a a good code (any case) unlocks PDF + Word with ONE use_code request"),
      pay.st.calls.filter((c) => c === "use_code").length === before + 1 && pay.st.uses["PACK-GOOD-0001"] === 2 &&
        (await dialog.getByText("Code used. 2 uses left on this code.").isVisible()));
    await page.screenshot({ path: `${OUT}/code-${width}-3-unlocked.png` });
    await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
    const calls = pay.st.calls.length;
    dialog = await openDialog();
    await dialog.getByRole("button", { name: "Download PDF" }).waitFor();
    step(tag("D4b reopening: unlocked by the server, no second code spend"),
      !pay.st.calls.slice(calls).includes("use_code") && pay.st.uses["PACK-GOOD-0001"] === 2);
    await context.close();
  }
} catch (e) {
  failed++;
  console.log(JSON.stringify({ step: "run", ok: false, note: String(e.message || e).slice(0, 300) }));
} finally {
  await browser.close();
  await server.close();
}
console.log(failed ? `DOWNLOAD CODE CHECK FAIL (${failed})` : "DOWNLOAD CODE CHECK PASS");
process.exit(failed ? 1 : 0);
