// The dashboard editor in a real browser: its page stands where the finished PDF stands, and editing keeps working.
//   node e2e/editor-page.mjs [CASES.json]   CASES = {name: {text, pages}}; with OUT=dir the lines on the page are written to OUT/page.json
// _tools/n8n_v2/editor_page_check.py runs it on E2B and compares every line with the PDF the live engine draws from the same text.
import { readFile, writeFile } from "node:fs/promises";
import { serveBuilder } from "./server.mjs";
import { launchBrowser } from "./browser.mjs";

const server = await serveBuilder(),
  browser = await launchBrowser(),
  out = process.env.OUT;
let bad = 0;
const say = (step, ok, note = "") => {
  if (!ok) bad++;
  console.log(JSON.stringify({ step, ok, note }));
};
const open = async (width) => {
  const context = await browser.newContext({ viewport: { width, height: width < 500 ? 844 : 900 }, hasTouch: width < 500, isMobile: width < 500, acceptDownloads: true });
  await context.route("**/*", (route) => (new URL(route.request().url()).hostname === "127.0.0.1" ? route.continue() : route.abort()));
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto(server.base + "/dashboard/edit/?demo=1");
  await page.waitForFunction(() => window.__editor?.doc?.querySelector("[data-ref=name]"));
  return { context, page, errors };
};

{
  const { context, page, errors } = await open(1440);
  const cases = process.argv[2] ? JSON.parse(await readFile(process.argv[2], "utf8")) : {};
  const drawn = {};
  for (const [name, { text, pages }] of Object.entries(cases))
    drawn[name] = await page.evaluate(
      ({ text, pages }) => {
        const { S, RC, render } = window.__editor;
        S.d = RC.cleanData(RC.textToResume(text)).data;
        S.pref = pages;
        S.sel = null;
        render();
        const { doc } = window.__editor, win = doc.defaultView, lines = [];
        const walk = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        for (let node; (node = walk.nextNode()); )
          for (const m of node.data.matchAll(/\S+/g)) {
            const range = doc.createRange();
            range.setStart(node, m.index);
            range.setEnd(node, m.index + m[0].length);
            const box = range.getClientRects()[0];
            if (box) lines.push([m[0], Math.floor((box.top + win.pageYOffset) / 1080), +((box.left * 72) / 96).toFixed(1), +((((box.top + box.height / 2 + win.pageYOffset) % 1080) * 72) / 96).toFixed(1)]);
          }
        return { index: S.idx, air: S.air, pages: S.pages, state: S.fitState, words: lines };
      },
      { text, pages },
    );
  if (out) await writeFile(`${out}/page.json`, JSON.stringify(drawn));
  say("no script errors on any resume", !errors.length, errors.slice(0, 2).join(" | "));
  await context.close();
}
for (const width of [1440, 390]) {
  const { context, page, errors } = await open(width),
    tag = (s) => `${s} @${width}`;
  const state = () => page.evaluate(() => ({ text: window.__editor.RC.resumeToText(window.__editor.S.d), pages: window.__editor.S.pages, idx: window.__editor.S.idx }));
  if (out) await page.screenshot({ path: `${out}/editor-${width}.png` });
  const frame = page.frameLocator("#edFrame"),
    first = await state();
  say(tag("a skills label stands on one line"), await page.evaluate(() => [...window.__editor.doc.querySelectorAll(".lab")].every((e) => { const g = e.ownerDocument.createRange(); g.selectNodeContents(e); return g.getClientRects().length === 1; })));
  if (width > 500) {
    const line = frame.locator("[data-ref='job:0:b:0']");
    await line.click();
    await page.keyboard.press("End");
    await page.keyboard.type(" and more words");
    await page.waitForTimeout(700);
    await page.keyboard.type(" typed");
    say(tag("typing goes on while the page is measured"), (await state()).text.includes(" and more words typed"), (await line.innerText()).slice(-40));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(500);
    await page.keyboard.type("A new bullet with a dash \u2013 here");
    await frame.locator("[data-ref='summary']").click();
    await page.waitForTimeout(500);
    say(tag("a new bullet is kept and its dash becomes a comma"), (await state()).text.includes("* A new bullet with a dash, here"));
    await frame.locator("[data-ref='job:1:dates']").click();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type("2017 - 2020");
    await frame.locator("[data-ref='summary']").click();
    await page.waitForTimeout(400);
    say(tag("dates are edited on their own"), /\*\*Support Specialist\*\* \| Northpeak Telecom \| Aurora, CO\t2017 - 2020/.test((await state()).text));
    await frame.locator("[data-ref='skill:0:items']").click();
    await page.getByRole("button", { name: "Move down", exact: true }).click();
    await page.waitForTimeout(400);
    say(tag("a skills row moves"), /SKILLS & CERTIFICATIONS\nTools: /.test((await state()).text));
    await frame.locator("[data-ref='job:1:title']").click();
    await page.getByRole("button", { name: "Move job up", exact: true }).click();
    await page.waitForTimeout(400);
    say(tag("a job moves"), /PROFESSIONAL EXPERIENCE\n\*\*Support Specialist/.test((await state()).text));
    for (let n = 0; n < 12; n++) await page.keyboard.press("ControlOrMeta+z");
    await page.locator("#btnUndo").click({ trial: false }).catch(() => undefined);
    for (let n = 0; n < 12 && (await page.locator("#btnUndo").isEnabled()); n++) await page.locator("#btnUndo").click();
    say(tag("undo brings the first page back"), (await state()).text === first.text);
    await page.locator("#pg2").click();
    await page.waitForTimeout(500);
    const two = await state();
    say(tag("too little text for two pages stays one page"), two.pages === 1 && two.idx === first.idx, JSON.stringify([first.idx, two.idx]));
  } else {
    await frame.locator("[data-ref='job:0:b:1']").tap();
    await page.locator("#sheetText").fill("Raised renewals from 84% to 93%");
    await page.locator("#sheetDone").click();
    await page.waitForTimeout(400);
    say(tag("the phone sheet edits a line"), (await state()).text.includes("* Raised renewals from 84% to 93%"));
  }
  say(tag("no sideways scroll"), (await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  say(tag("no script errors"), !errors.length, errors.slice(0, 2).join(" | "));
  await context.close();
}
await browser.close();
await server.close?.();
console.log(bad ? `EDITOR PAGE CHECK FAIL ${bad}` : "EDITOR PAGE CHECK PASS");
process.exit(bad ? 1 : 0);
