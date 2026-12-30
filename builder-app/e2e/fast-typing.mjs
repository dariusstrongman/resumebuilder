// Typing with no pause between keys (voice typing, a slow phone) loses no letter and never stops the page. BASE=url runs it against another server.
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";

const server = process.env.BASE ? { base: process.env.BASE } : await serveBuilder(), browser = await launchBrowser();
let bad = 0;
const say = (step, ok, note = "") => (ok || bad++, console.log(JSON.stringify({ step, ok, ...(ok ? {} : { note }) })));
const line = "Scheduled three shifts a week, fixed late loads and trained new people on the scanners and forklift";
const long = (line + ", " + line).slice(0, 180);
for (const [width, height] of [[1440, 900], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.route("**/*", (r) => (/^(127\.0\.0\.1|localhost)$/.test(new URL(r.request().url()).hostname) || r.request().url().startsWith("blob:") ? r.continue() : r.abort()));
  const page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message + (process.env.STACK ? e.stack : "")));
  page.on("console", (m) => /#185|Maximum update/.test(m.text()) && errors.push(m.text().slice(0, 1500)));
  const next = () => page.getByRole("button", { name: "Next", exact: true }).click();
  const field = (name) => page.getByLabel(name, { exact: true });
  await page.goto(server.base + "/builder/#/start");
  await page.getByRole("button", { name: "Experienced professional", exact: true }).click();
  await next(); await next();
  const typed = async (what, target) => {
    await target.fill(""); await target.pressSequentially(long, { delay: 0 });
    await page.waitForTimeout(300);
    say(`${what}: every letter is there @${width}`, (await target.inputValue().catch(() => "page stopped")) === long, [await target.inputValue().catch(() => "page stopped"), ...errors]);
  };
  await field("Full name").fill("Jordan Lee"); await field("Email").fill("jordan@example.com");
  await typed("job title", field("Job title you want (optional)"));
  await next();
  await page.getByRole("button", { name: /^Add (a|another) job$/ }).click();
  await field("Job title").fill("Warehouse Supervisor");
  await next();
  await typed("bullet", field("Bullet 1"));
  // Enter is a new bullet with the cursor in it; pasted lines are bullets of their own
  const say2 = (step, ok, note) => say(`${step} @${width}`, ok, note);
  await field("Bullet 1").fill("Ran the late shift"); await field("Bullet 1").press("Enter");
  await field("Bullet 2").waitFor();
  say2("Enter: the cursor is in the new bullet", await field("Bullet 2").evaluate((n) => n === document.activeElement));
  await page.keyboard.type("Trained 4 new people", { delay: 0 }); await page.keyboard.press("Enter"); await page.keyboard.type("Fixed late loads", { delay: 0 });
  say2("three bullets, one line each", (await field("Bullet 1").inputValue()) === "Ran the late shift" && (await field("Bullet 2").inputValue()) === "Trained 4 new people" && (await field("Bullet 3").inputValue()) === "Fixed late loads");
  await page.keyboard.press("Enter"); await field("Bullet 4").waitFor();
  await page.evaluate(() => { const box = document.activeElement, text = "\u2022 Kept 98% on time\n- Counted 12 aisles"; box.setRangeText(text, 0, box.value.length, "end"); box.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" })); });
  await field("Bullet 5").waitFor();
  say2("a paste of two lines is two bullets without their marks", (await field("Bullet 4").inputValue()) === "Kept 98% on time" && (await field("Bullet 5").inputValue()) === "Counted 12 aisles", [await field("Bullet 4").inputValue(), await field("Bullet 5").inputValue()]);
  await next(); await next(); await next(); await next();
  await page.getByText("Warehouse Supervisor: 5 bullets complete").waitFor();
  say2("review counts every one", true);
  await page.waitForTimeout(500);
  const id = page.url().match(/start\/([\w-]+)/)[1];
  const draft = page.url();
  await page.goto(server.base + "/favicon.svg"); // the open page would save its own copy over this one
  // a draft from before: the later lines of a bullet were saved as plain text
  await page.evaluate((id) => { const key = "atshack.builder." + id, r = JSON.parse(localStorage.getItem(key)); delete r.journey.bulletsSplit; r.data.sections.experience.items[0].description = "<ul><li><p>Ran the late shift</p></li></ul><p>Trained &amp; led 4</p><p>Fixed late loads</p>"; localStorage.setItem(key, JSON.stringify(r)); }, id);
  await page.goto(draft);
  await page.getByText("Warehouse Supervisor: 3 bullets complete").waitFor();
  const saved = await page.evaluate((id) => JSON.parse(localStorage.getItem("atshack.builder." + id)).data.sections.experience.items[0].description, id);
  say2("an older draft: every line is a bullet and no word is lost", saved === "<ul><li><p>Ran the late shift</p></li><li><p>Trained &amp; led 4</p></li><li><p>Fixed late loads</p></li></ul>", saved);
  // the same older draft in a browser whose storage is full: it opens, mended on the screen
  await page.goto(server.base + "/favicon.svg");
  await page.evaluate((id) => { const key = "atshack.builder." + id, r = JSON.parse(localStorage.getItem(key)); delete r.journey.bulletsSplit; r.data.sections.experience.items[0].description = "<ul><li><p>Ran the late shift</p></li></ul><p>Trained 4 people</p><p>Fixed late loads</p>"; localStorage.setItem(key, JSON.stringify(r)); }, id);
  await context.addInitScript(() => { if (sessionStorage.getItem("full") !== "no") { const put = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && k.startsWith("atshack.builder")) throw new DOMException("full", "QuotaExceededError"); return put.call(this, k, v); }; } });
  await page.goto(draft);
  await page.getByText("Warehouse Supervisor: 3 bullets complete").waitFor();
  say2("storage full: the older draft still opens", (await page.getByText("Unable to open").count()) === 0);
  await page.goto(server.base + "/favicon.svg"); await page.evaluate(() => sessionStorage.setItem("full", "no")); await page.goto(draft); await page.getByText("Warehouse Supervisor: 3 bullets complete").waitFor();
  await page.getByRole("button", { name: "Open full builder", exact: true }).and(page.locator(":visible")).first().click();
  await page.waitForURL(/#\/r\//);
  if (width === 1440) await typed("full builder", field("Full name"));
  say(`no page error @${width}`, !errors.length, errors);
  await context.close();
}
await browser.close(); await server.close?.();
console.log(bad ? `FAIL ${bad}` : "OK fast typing"); process.exit(bad ? 1 : 0);
