// Two tabs, hide and close, and failed saves (12-24 review blocker 2). Guest storage only; no network. Exit 1 on any failure.
//   node e2e/save-tabs.mjs   (needs the built builder/ and Playwright Chromium, like the other e2e files)
import "./source-loader.mjs";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const server = await serveBuilder();
const browser = await launchBrowser();
const { sampleResume } = await import("../src/sample-resume.ts");
let failed = 0;
const step = (name, ok, note = "") => {
  if (!ok) failed++;
  console.log(JSON.stringify({ step: name, ok, note }));
};
const ID = "bbbbbbbb-2222-4222-8222-222222222222";
const KEY = "atshack.builder." + ID;
const base = server.base;
async function context() {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route("**/*", (route) => (route.request().url().startsWith(base) ? route.continue() : route.abort()));
  const page = await ctx.newPage();
  await page.goto(base + "/builder/");
  const data = sampleResume();
  data.basics.name = "Seed Person";
  await page.evaluate(
    ({ KEY, ID, data }) => localStorage.setItem(KEY, JSON.stringify({ id: ID, name: "Seed", data, hasSavedChanges: true, updatedAt: new Date().toISOString() })),
    { KEY, ID, data },
  );
  return { ctx, page };
}
const open = async (page) => {
  await page.goto(`${base}/builder/#/r/${ID}`);
  await page.reload();
  await page.getByLabel("Full name", { exact: true }).waitFor({ timeout: 30000 });
};
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) || "null")?.data?.basics?.name, KEY);
const type = async (page, text) => {
  await page.getByLabel("Full name", { exact: true }).fill(text);
  await page.waitForTimeout(1800);
};
try {
  // 1. Tab A is left with an old copy; closing it must not write over tab B's newer edit.
  {
    const { ctx, page: a } = await context();
    await open(a);
    const b = await ctx.newPage();
    await open(b);
    await type(b, "B EDIT 1");
    await type(b, "B EDIT 2");
    await a.waitForTimeout(500);
    await a.close();
    await b.waitForTimeout(500);
    step("closing the old tab keeps the newer edit", (await stored(b)) === "B EDIT 2", String(await stored(b)));
    await ctx.close();
  }
  // 2. Same, but the old tab is only hidden (switching tabs on a phone).
  {
    const { ctx, page: a } = await context();
    await open(a);
    const b = await ctx.newPage();
    await open(b);
    await type(b, "B EDIT 1");
    await type(b, "B EDIT 2");
    await a.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
      dispatchEvent(new Event("pagehide"));
    });
    await a.waitForTimeout(800);
    step("hiding the old tab keeps the newer edit", (await stored(b)) === "B EDIT 2", String(await stored(b)));
    await ctx.close();
  }
  // 3. A save that failed is tried again, and the edit is not lost.
  {
    const { ctx, page } = await context();
    await open(page);
    await page.evaluate((k) => {
      const original = Storage.prototype.setItem;
      window.__restore = () => (Storage.prototype.setItem = original);
      Storage.prototype.setItem = function (key, value) {
        if (key === k) throw new DOMException("full", "QuotaExceededError");
        return original.call(this, key, value);
      };
    }, KEY);
    await type(page, "FAILED THEN SAVED");
    const message = await page.evaluate(() => document.body.innerText);
    step("a failed save is shown", /not saved/i.test(message), "message seen: " + /not saved/i.test(message));
    await page.evaluate(() => window.__restore());
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true });
      document.dispatchEvent(new Event("visibilitychange", { bubbles: true }));
    });
    await page.waitForTimeout(1500);
    step("the failed edit is saved when the tab is hidden", (await stored(page)) === "FAILED THEN SAVED", String(await stored(page)));
    await ctx.close();
  }
} finally {
  await browser.close();
  server.close?.();
}
console.log(failed ? `${failed} FAILED` : "save-tabs OK");
process.exit(failed ? 1 : 0);
