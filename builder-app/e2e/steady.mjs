// NOTHING_MOVES (12-29): picking 1 or 2 pages, a look, a zoom or typing moves nothing but the paper's own text, the page never goes blank or
// loses layers while the next one is drawn, a short wait is not announced, the note does not come and go, and the PDF reader is fetched once.
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const server = await serveBuilder(), browser = await launchBrowser();
let fails = 0;
const step = (name, ok, note = "") => { if (!ok) fails++; console.log(JSON.stringify({ step: name, ok: Boolean(ok), note })); };
const watch = (page) => page.evaluate(() => {
  const seen = (window.__seen = { status: new Set(), notes: [], buttons: new Set(), paper: new Set(), blank: 0, layers: new Set(), frames: 0 });
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width].map((v) => v.toFixed(1)).join(","); };
  const tick = () => {
    const panel = [...document.querySelectorAll(".preview-panel")].find((e) => e.offsetParent && !e.closest(".page-peek"));
    if (panel) {
      seen.frames++;
      seen.status.add(panel.querySelector("[data-testid=preview-status]").textContent);
      const note = panel.querySelector(".page-choice-note")?.textContent ?? "";
      if (seen.notes.at(-1) !== note) seen.notes.push(note);
      seen.buttons.add([...panel.querySelectorAll(".preview-toolbar button")].map(box).join(" "));
      const first = panel.querySelector(".pdf-page"), canvas = first?.querySelector("canvas");
      seen.paper.add(first ? box(first) : "none");
      seen.layers.add(first ? first.querySelectorAll(":scope > :not(.pdf-block-highlight)").length : 0);
      if (canvas) { const c = canvas.getContext("2d").getImageData(0, 0, canvas.width, Math.min(canvas.height, 260)).data; let ink = 0; for (let i = 0; i < c.length; i += 64) if (c[i] < 120 && c[i + 3]) ink++; if (!ink) seen.blank++; }
    }
    window.__raf = requestAnimationFrame(tick);
  };
  tick();
});
const stop = (page) => page.evaluate(() => { cancelAnimationFrame(window.__raf); const s = window.__seen; return Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v instanceof Set ? [...v] : v])); });
const nameAt = (page) => page.evaluate(() => { const panel = [...document.querySelectorAll(".preview-panel")].find((e) => e.offsetParent && !e.closest(".page-peek")); const e = [...panel.querySelectorAll(".textLayer span")].find((x) => x.textContent.trim()); const r = e.getBoundingClientRect(); return [r.x, r.y, r.height].map((v) => +v.toFixed(1)); });
try {
  for (const width of [1440, 1024]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const readers = [];
    page.on("request", (r) => { if (/pdf\.worker/.test(r.url())) readers.push(r.url()); });
    await page.goto(server.base + "/builder/#/r/22222222-2222-4222-8222-222222222222");
    await page.getByLabel("Full name", { exact: true }).fill("Avery Sample");
    await page.getByLabel("Email", { exact: true }).fill("avery@example.test");
    await page.waitForFunction(() => document.querySelector(".pdf-page [data-testid=preview-text]")?.textContent.includes("AVERY SAMPLE"), null, { timeout: 60000 });
    await page.waitForTimeout(800);
    const two = page.getByRole("button", { name: "2 pages", exact: true }), one = page.getByRole("button", { name: "1 page", exact: true });
    const before = await nameAt(page);
    await watch(page);
    await two.click(); await page.waitForTimeout(1500);
    let s = await stop(page);
    step(`${width}: 2 pages: buttons and paper stay`, s.buttons.length === 1 && s.paper.length === 1, { buttons: s.buttons.length, paper: s.paper });
    step(`${width}: 2 pages: never blank, layers steady`, s.blank === 0 && s.layers.length === 1, { blank: s.blank, layers: s.layers, frames: s.frames });
    step(`${width}: 2 pages: short work is not announced`, !s.status.some((t) => /updating/i.test(t)), s.status);
    step(`${width}: 2 pages: the note appears once and stays`, s.notes.length === 2 && /enough for two pages/.test(s.notes[1]), s.notes);
    step(`${width}: 2 pages with too little text: the type stays as it is`, JSON.stringify(await nameAt(page)) === JSON.stringify(before), [before, await nameAt(page)]);
    await watch(page); await one.click(); await page.waitForTimeout(1200); s = await stop(page);
    step(`${width}: back to 1 page: nothing moves, the note leaves once`, s.buttons.length === 1 && s.paper.length === 1 && s.blank === 0 && s.notes.length === 2, s.notes);
    await watch(page); await page.getByLabel("Full name", { exact: true }).pressSequentially(" Jones", { delay: 60 }); await page.waitForTimeout(1500); s = await stop(page);
    step(`${width}: typing: nothing moves but the paper's text`, s.buttons.length === 1 && s.paper.length === 1 && s.blank === 0 && s.layers.length <= 2, { status: s.status, layers: s.layers });
    await watch(page); await page.getByRole("button", { name: "Zoom in" }).click(); await page.waitForTimeout(900); s = await stop(page);
    step(`${width}: zoom: the page is never blank and the toolbar stays`, s.blank === 0 && s.buttons.length === 1, { blank: s.blank, buttons: s.buttons.length });
    await page.getByRole("button", { name: "Design", exact: true }).first().click().catch(() => undefined);
    const look = page.getByRole("button", { name: /modern/i }).first();
    if (await look.count()) { await watch(page); await look.click(); await page.waitForTimeout(1800); s = await stop(page); step(`${width}: another look: no blank page, toolbar stays`, s.blank === 0 && s.buttons.length === 1, { blank: s.blank, status: s.status }); }
    step(`${width}: the PDF reader was fetched once`, readers.filter((u) => u.endsWith(".mjs")).length === 1, readers.map((u) => u.split("/").pop()));
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/builder-${width}.png` });
    await page.close();
  }
} finally { await browser.close(); await server.close?.(); }
console.log(fails ? `FAILED ${fails}` : "OK"); process.exit(fails ? 1 : 0);
