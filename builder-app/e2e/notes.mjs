// Small promises of the builder in a real browser: an unknown address says so, and a press beside a dialog closes it.
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";

const server = await serveBuilder(), browser = await launchBrowser();
let bad = 0;
const say = (step, ok) => (ok || bad++, console.log(JSON.stringify({ step, ok })));
for (const [width, height] of [[1440, 900], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.route("**/*", (r) => (new URL(r.request().url()).hostname === "127.0.0.1" ? r.continue() : r.abort()));
  const page = await context.newPage();
  await page.goto(server.base + "/builder/#/r/22222222-2222-4222-8222-222222222222");
  const note = page.getByTestId("unknown-resume");
  await note.waitFor();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/unknown-${width}.png` });
  const address = page.url();
  await page.getByRole("button", { name: "More", exact: true }).click();
  const fresh = page.getByRole("button", { name: "New resume", exact: true }).or(page.getByRole("menuitem", { name: "New resume", exact: true })).first();
  if (await fresh.isVisible().catch(() => false)) {
    await fresh.click();
    await page.waitForFunction((old) => location.href !== old, address);
    await page.getByLabel("Full name", { exact: true }).first().waitFor({ state: "attached" });
    say(`a new resume is not reported as not found @${width}`, (await note.count()) === 0);
    await page.goto(address.replace(/2222-/, "3333-"));
    await note.waitFor();
  } else await page.keyboard.press("Escape");
  await note.getByRole("button", { name: "Start over" }).click();
  await page.waitForURL(/#\/start/);
  // the looks: one badge only, the true line on every card, and hover moves nothing
  const looks = async (place, card) => {
    const facts = card.locator(".look-facts");
    await facts.first().waitFor();
    await page.waitForTimeout(2500);
    say(`${place}: the line stands on 4 looks, the badge on one @${width}`, (await card.locator(".ats-line").count()) === 4 && (await card.locator(".recommended").count()) === 1);
    const rects = () => card.locator("*").evaluateAll((all) => all.map((n) => { const r = n.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height].map(Math.round).join(); }).join(" "));
    await facts.first().scrollIntoViewIfNeeded();
    const before = await rects();
    await facts.first().hover();
    await page.waitForTimeout(250);
    say(`${place}: hover moves nothing @${width}`, (await rects()) === before);
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    say(`${place}: no sideways scroll @${width}`, wide <= 0);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${place}-${width}.png`, fullPage: place !== "panel" });
  };
  await page.goto(server.base + "/builder/");
  await looks("landing", page.locator(".landing-looks"));
  await page.goto(server.base + "/builder/#/start");
  await page.getByRole("button", { name: "Experienced professional", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await looks("picker", page.locator(".journey-templates"));
  await page.goto(server.base + "/builder/#/r/22222222-2222-4222-8222-222222222222");
  await page.getByRole("tab", { name: "Design" }).or(page.getByRole("button", { name: "Design", exact: true })).first().click();
  await looks("panel", page.locator(".journey-templates"));
  await page.getByRole("button", { name: "See Modern bigger" }).click();
  const dialog = page.locator("dialog[open]");
  await dialog.waitFor();
  const box = await dialog.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 20);
  say(`a press inside keeps the dialog @${width}`, await dialog.count() === 1);
  const beside = box.x > 8 ? [box.x / 2, height / 2] : box.y > 8 ? [width / 2, box.y / 2] : null;
  if (beside) {
    await page.mouse.click(...beside);
    await page.waitForTimeout(300);
    say(`a press beside it closes the dialog @${width}`, await dialog.count() === 0);
  }
  say(`an unknown address says so and offers a fresh start @${width}`, true);
  await context.close();
}
await browser.close();
await server.close?.();
console.log(bad ? `FAILED ${bad}` : "OK");
process.exit(bad ? 1 : 0);
