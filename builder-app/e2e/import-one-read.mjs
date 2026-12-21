import "./source-loader.mjs";
// ONE_READ (12-21, Darius "ok do it"): Upload my resume has ONE primary action (the server read) and a small
// "Keep it on my device" link with a one-line privacy note. At 390 and 1440 with a stand-in server:
//   R1 one primary button, the device link and its note show                R2 NO_SHIFT: reading moves nothing (button, card, link line)
//   R3 a failed / timed-out read opens the editor with a plain note about device sorting
//   R4 "Keep it on my device" sends nothing to the server and shows no fallback note
// Prints one JSON line per step; exit 1 on any failure.
import { fileURLToPath } from "node:url";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const server = await serveBuilder();
const browser = await launchBrowser();
const fixture = fileURLToPath(new URL("../test/fixtures/import-b.docx", import.meta.url));
let failed = 0;
const step = (name, ok, note = "") => {
  if (!ok) failed++;
  console.log(JSON.stringify({ step: name, ok: !!ok, note }));
};
const NOTE = /did not answer in time, so we sorted your resume in\s+your browser/i;
const rects = (page) =>
  page.evaluate(() => {
    const r = (el) => (el ? [...Object.values(el.getBoundingClientRect().toJSON())].slice(0, 4).map(Math.round) : null);
    return { button: r(document.querySelector(".import-actions .primary")), card: r(document.querySelector(".import-card")), line: r(document.querySelector(".import-local")) };
  });
const same = (a, b) => Object.keys(a).every((k) => a[k] && b[k] && a[k].every((v, i) => Math.abs(v - b[k][i]) <= 1));
try {
  for (const width of [1440, 390]) {
    for (const mode of ["slow", "down", "local"]) {
      const tag = (s) => `${s} @${width} ${mode}`;
      const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
      let calls = 0;
      let release;
      const held = new Promise((r) => (release = r));
      await context.route("**/webhook/builder-pay-v2", (route) =>
        route.fulfill({ json: { ok: true, unlocked: false } }),
      );
      await context.route("**/webhook/resume-builder-import-v2", async (route) => {
        calls++;
        if (mode === "down") return route.fulfill({ status: 503, body: "" });
        await held; // a slow read: held until the shift has been measured
        return route.fulfill({ status: 503, body: "" });
      });
      const page = await context.newPage();
      page.setDefaultTimeout(60000);
      await page.goto(server.base + "/builder/#/import");
      await page.getByLabel("Choose resume file", { exact: true }).setInputFiles(fixture);
      const primary = page.locator(".import-actions button");
      const local = page.getByRole("button", { name: "Keep it on my device" });
      if (mode === "slow") {
        step(tag("R1 one primary action plus the device link and note"),
          (await primary.count()) === 1 && (await primary.innerText()) === "Read my resume" && (await local.isVisible()) &&
            (await page.getByText("Sorted in your browser. Nothing is sent.").isVisible()));
        const before = await rects(page);
        await primary.click();
        await page.locator(".import-busy").waitFor();
        const during = await rects(page);
        step(tag("R2 reading moves nothing"), same(before, during), JSON.stringify([before, during]));
        await page.screenshot({ path: `out/import-${width}-reading.png` }).catch(() => {});
        release();
      } else if (mode === "down") await primary.click();
      else await local.click();
      await page.waitForURL(/#\/r\/[A-Za-z0-9-]+$/);
      const name = page.getByLabel("Resume name", { exact: true });
      await name.waitFor();
      step(
        tag("upload opens the prefilled editor"),
        (await name.inputValue()) === "Casey Synthetic",
      );
      const said = NOTE.test(await page.locator("body").innerText());
      if (mode === "local") step(tag("R4 device sort: no server call, no fallback note"), calls === 0 && !said, `calls=${calls}`);
      else step(tag("R3 failed read falls back with a plain note"), calls >= 1 && said, `calls=${calls}`);
      await context.close();
    }
  }
} catch (e) {
  failed++;
  console.log(JSON.stringify({ step: "run", ok: false, note: String(e.message || e).slice(0, 300) }));
} finally {
  await browser.close();
  await server.close();
}
console.log(failed ? `IMPORT ONE READ CHECK FAIL (${failed})` : "IMPORT ONE READ CHECK PASS");
process.exit(failed ? 1 : 0);
