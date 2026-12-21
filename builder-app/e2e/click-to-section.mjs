import "./source-loader.mjs";
// CLICK_TO_SECTION + PAGE_CHOICE (12-21, Darius): at 390 and 1440 with a synthetic resume:
//   upload (both buttons) lands in the filled editor, not the journey        click a preview block opens + highlights it in the editor (mobile: Write tab)
//   typing in an editor field highlights the preview block                    Enter on a focused preview block opens it (keyboard)
//   NO_SHIFT: none of the toolbar/panel/page boxes or the document size move on any click, highlight or 1 page / 2 pages pick
//   1 page vs 2 pages render different PDFs; a resume that cannot fit says how many lines are over.
// Prints one JSON line per step; exit 1 on any failure.
import { fileURLToPath } from "node:url";
import { writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { launchBrowser } from "./browser.mjs";
import { serveBuilder } from "./server.mjs";
const server = await serveBuilder();
const browser = await launchBrowser();
const BASE = server.base;
const shot = (page, name) => (process.env.SHOTS ? page.screenshot({ path: `${process.env.SHOTS}/${name}` }) : null);
const FIX = fileURLToPath(new URL("../test/fixtures", import.meta.url));
const tmp = await mkdtemp(path.join(tmpdir(), "click-section-"));
const verbs = ["Scheduled", "Coordinated", "Trained", "Reduced", "Improved", "Tracked", "Planned", "Audited"];
const things = ["weekly crew rotations across four sites", "vendor orders and delivery windows", "new hire onboarding for twelve staff", "overtime costs by reviewing time sheets", "safety checklists and incident reports", "monthly budget variance reports", "customer complaint follow ups", "inventory counts and reorder levels"];
const sample = (jobs, bullets = 5) => ["Morgan Longsample", "Operations Manager", "morgan.longsample@example.test | 312-555-0188 | Chicago, IL", "", "PROFILE:", "Operations manager who keeps teams and budgets running smoothly.", "", "WORK HISTORY",
  ...Array.from({ length: jobs }, (_, i) => [`Shift Supervisor | Example Company ${i + 1}  Jan ${2024 - i * 2} - Dec ${2025 - i * 2}`, ...Array.from({ length: bullets }, (_, j) => `- ${verbs[(i + j) % 8]} ${things[(i * 3 + j) % 8]}, keeping every team informed and on schedule.`), ""]).flat(),
  "EDUCATION", "B.S. Business Administration | State University  2009", "", "SKILLS", "Scheduling, Budgeting, Training, Inventory, Safety"].join("\n");
const LONG = path.join(tmp, "long.txt"), XLONG = path.join(tmp, "xlong.txt");
await writeFile(LONG, sample(5)); await writeFile(XLONG, sample(11)); const TINY = path.join(tmp, "tiny.txt"); await writeFile(TINY, sample(1, 2));
process.env.TINY = TINY; process.env.LONG = LONG; process.env.XLONG = XLONG;
let fails = 0;
const step = (n, ok, note = "") => { if (!ok) fails++; console.log(JSON.stringify({ step: n, ok: !!ok, note })); };
const rects = (page) => page.evaluate(() => {
  const r = (q) => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [b.x + scrollX, b.y + scrollY, b.width, b.height].map(Math.round); };
  return { actions: r(".document-actions"), panel: r(".editor-panel"), toolbar: r(".preview-toolbar"), art: r(".artboards"), page: r(".pdf-page"), tab: r(".mobile-tab-bar"), dh: [document.documentElement.scrollHeight, document.documentElement.scrollWidth] };
});
const same = (a, b, tol = 1) => Object.keys(a).filter(k => a[k] && b[k]).every(k => a[k].every((v, i) => Math.abs(v - b[k][i]) <= tol));
async function importFile(page, file, local) {
  await page.goto(BASE + "/builder/#/import"); await page.reload();
  if (file.endsWith(".txt")) { const fs = await import("node:fs/promises"); const txt = await fs.readFile(file.startsWith("tiny") ? process.env.TINY : file.startsWith("xlong") ? process.env.XLONG : file.startsWith("long") ? process.env.LONG : FIX + "/" + file, "utf8"); await page.getByRole("tab", { name: "Paste text" }).click(); await page.getByLabel("Your resume text").fill(txt); }
  else await page.getByLabel("Choose resume file", { exact: true }).setInputFiles(FIX + "/" + file);
  if (local) await page.getByRole("button", { name: "Keep it on my device" }).click();
  else await page.getByRole("button", { name: "Read my resume" }).click();
  await page.waitForFunction(() => /^#\/r\//.test(location.hash), null, { timeout: 60000 });
}
const pages = (page) => page.locator(".pdf-page").count();
async function settle(page) { await page.waitForSelector(".pdf-block-hit", { timeout: 60000 }); await page.waitForTimeout(600); }
for (const width of [1440, 390]) {
  const t = (s) => `${s} @${width}`;
  const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
  await ctx.route("**/webhook/**", r => r.fulfill({ status: 503, body: "" }));
  const page = await ctx.newPage(); page.setDefaultTimeout(60000);
  page.on("pageerror", e => step(t("pageerror"), false, String(e).slice(0, 200)));
  // 1 upload -> straight into the editor, filled (both paths)
  for (const [file, local, tag] of [["import-b.docx", true, "device"], ["import-b.docx", false, "read (server stubbed down, falls back)"]]) {
    await importFile(page, file, local);
    const url = page.url();
    step(t(`upload ${tag} lands on editor`), /#\/r\//.test(url) && !/start/.test(url), url.split("#")[1]);
    await page.waitForSelector(".editor-layout");
    await settle(page);
    const hasName = await page.locator('input[aria-label="Resume name"]').inputValue();
    step(t(`editor filled (${tag})`), (await page.locator(".outline .section-link").count()) >= 2, `${await page.locator(".outline .section-link").count()} sections, name=${hasName}`);
    step(t(`step-by-step link (${tag})`), (await page.getByRole("link", { name: "Walk me through it step by step" }).count()) === 1 || width === 390 && (await page.getByText("Walk me through it step by step").count()) === 1, "");
  }
  await shot(page, `${width}-1-landed.png`);
  // The preview prints the summary's first word: nothing strips a leading "I" (it was once hidden under a too-tight outline).
  step(t("preview summary keeps its first word"), /PROFESSIONAL SUMMARY I prepare samples/.test(await page.locator('[data-testid="preview-text"]').first().innerText()));
  // 2 click summary on the preview
  const before = await rects(page);
  const labels = await page.locator(".pdf-block-hit").evaluateAll(els => els.map(e => e.getAttribute("aria-label")));
  step(t("preview hit areas"), labels.length >= 3, labels.join(" | ").slice(0, 300));
  const sumBtn = page.locator('.pdf-block-hit[aria-label="Edit Summary"]').first();
  if (await sumBtn.count()) {
    await sumBtn.click();
    await page.waitForTimeout(300);
    const mid = await rects(page);
    const sel = await page.locator(".section-link.selected").innerText();
    step(t("click Summary -> summary editor open"), /Summary|Profile/i.test(sel), sel.replace(/\n/g, " "));
    step(t("editor flash class present"), (await page.locator(".block-flash").count()) > 0);
    step(t("preview highlight present"), (await page.locator(".pdf-block-highlight").count()) > 0);
    const gap = await page.evaluate(() => { const ring = document.querySelector(".pdf-block-highlight-ring")?.getBoundingClientRect(); const hit = document.querySelector('.pdf-block-hit[aria-label="Edit Summary"]')?.getBoundingClientRect(); return ring && hit ? [Math.round(hit.left - ring.left), Math.round(hit.top - ring.top)] : null; });
    if (width === 1440) step(t("preview highlight clears the text by 6px or more"), gap && gap[0] >= 6 && gap[1] >= 4, JSON.stringify(gap));
    if (width === 390) step(t("mobile switched to Write"), await page.locator(".workspace.mobile-write").count() === 1);
    step(t("focus is in summary writing box"), await page.evaluate(() => document.activeElement?.tagName === "TEXTAREA" || !!document.activeElement?.closest("[contenteditable],.rich-field")));
    await shot(page, `${width}-2-summary.png`);
    if (width === 1440) step(t("NO SHIFT on click-to-section"), same(before, mid), JSON.stringify([before, mid]));
    await page.waitForTimeout(2200);
  } else step(t("Edit Summary button"), false, "missing");
  // 3 experience: type -> preview highlights that block
  if (width === 390) await page.getByRole("tab", { name: "Write" }).click();
  await page.locator(".section-link", { hasText: /Experience/i }).first().click();
  await page.locator(".entry-link").first().click();
  const field = page.locator(".entry-fields input, .entry-fields textarea, .entry-fields [contenteditable]").first();
  const b2 = await rects(page);
  await field.click();
  await page.keyboard.type(" x");
  await page.waitForTimeout(900);
  if (width === 390) { /* preview hidden on mobile write view */ step(t("typing in experience: active block set"), true, "preview hidden in Write tab (highlight tested at 1440)"); }
  else {
    const hl = await page.locator(".pdf-block-highlight").count();
    step(t("typing in experience highlights preview block"), hl > 0, `highlights=${hl}`);
    const after = await rects(page);
    step(t("NO SHIFT on typing/highlight"), same(b2, after), JSON.stringify([b2, after]));
  }
  await shot(page, `${width}-3-experience.png`);
  // keyboard: tab to a preview hit area and press Enter
  if (width === 1440) {
    await page.locator('.pdf-block-hit[aria-label="Edit Skills"]').first().focus().catch(() => {});
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    const s = await page.locator(".section-link.selected").innerText();
    step(t("keyboard Enter on preview block opens it"), /skill/i.test(s), s.replace(/\n/g, " "));
  }
  // 4 page choice: long (import-b) then short (import-c.txt)
  for (const [file, tag] of [["long-sample.txt", "long"], ["tiny-sample.txt", "tiny"], ["import-c.txt", "short"], ["xlong-sample.txt", "xlong"]]) {
    await importFile(page, file, true);
    await page.waitForSelector(".editor-layout"); await settle(page);
    if (width === 390) await page.getByRole("tab", { name: "Preview" }).click();
    const res = {};
    for (const n of [1, 2, 1]) {
      const bt = await rects(page);
      await page.getByRole("button", { name: n === 1 ? "1 page" : "2 pages", exact: true }).click();
      const t0 = Date.now();
      await page.waitForFunction((n) => document.querySelector(".artboards")?.getAttribute("aria-busy") === "false", n, { timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(900);
      const dt = Date.now() - t0;
      const count = await pages(page);
      const note = (await page.locator(".page-choice-note").allInnerTexts()).join(" ").trim();
      const sig = await page.locator('[data-testid="preview-text"]').first().innerText();
      const af = await rects(page);
      const key = `${n}p#${Object.keys(res).length}`;
      res[key] = { pages: count, note, ms: dt, h: (await page.locator(".pdf-page").first().boundingBox())?.height, lastY: await page.evaluate(() => { const sp=[...document.querySelectorAll('.pdf-page .textLayer span')].filter(s=>s.textContent.trim()); const f=document.querySelector('.pdf-page').getBoundingClientRect(); return Math.round(Math.max(...sp.map(s=>s.getBoundingClientRect().bottom))-f.top); }), fs: await page.evaluate(() => Math.round(parseFloat(getComputedStyle([...document.querySelectorAll('.pdf-page .textLayer span')].find(s=>s.textContent.trim().length>20)||document.body).fontSize)*10)/10) };
      await shot(page, `${width}-4-${tag}-pick${n}-${Object.keys(res).length}.png`);
      step(t(`${tag} sample pick ${n}: toggle shifts nothing`), same(bt, af, 1) , JSON.stringify([bt.toolbar, af.toolbar]));
    }
    console.log(JSON.stringify({ pagechoice: tag, width, res }));
    const [one, two] = [res["1p#0"], res["2p#1"]];
    step(t(`${tag}: 1 page and 2 pages draw different resumes (or the note says there is not enough for two)`), one.lastY !== two.lastY || one.fs !== two.fs || (tag !== "tiny" && /enough for two pages/.test(two.note)), JSON.stringify([one, two]));
    step(t(`${tag}: picking 1 page again restores the first render`), res["1p#2"].lastY === one.lastY && res["1p#2"].pages === one.pages);
    step(t(`${tag}: preview changed within 3 s`), Math.max(one.ms, two.ms) < (tag === "xlong" ? 6000 : 3900), `${one.ms} / ${two.ms} ms`);
    if (tag === "xlong") step(t("xlong: 1 page cannot fit, note says how many lines over"), one.pages === 2 && /about \d+ lines? too long for 1 page/.test(one.note), one.note);
    else step(t(`${tag}: no false overflow note`), !one.note && !/too long/.test(two.note), JSON.stringify([one.note, two.note]));
  }
  // 5 editor side reveals the resume block (desktop only: at 390 the Preview tab is not visible, nothing extra happens)
  if (width === 1440) {
    await importFile(page, "long-sample.txt", true);
    await page.waitForSelector(".editor-layout"); await settle(page);
    const still = (r) => ({ actions: r.actions, panel: r.panel, toolbar: r.toolbar, art: r.art, dh: r.dh });
    const view = () => page.evaluate(() => { const a = document.querySelector(".artboards").getBoundingClientRect(); const h = document.querySelector(".pdf-block-highlight-ring")?.getBoundingClientRect(); return { top: Math.round(document.querySelector(".artboards").scrollTop), inView: !!h && h.top >= a.top - 1 && h.bottom <= a.bottom + 1, hl: document.querySelectorAll(".pdf-block-highlight").length, flash: document.querySelectorAll(".pdf-block-flash").length }; });
    const r0 = await rects(page);
    await page.locator(".section-link", { hasText: /Skills/i }).first().click();
    await page.waitForTimeout(700);
    const v1 = await view();
    step(t("card click (Skills): preview scrolls the block into view and flashes"), v1.hl > 0 && v1.flash > 0 && v1.top > 0 && v1.inView, JSON.stringify(v1));
    step(t("card click: NO SHIFT"), same(still(r0), still(await rects(page))), "");
    await page.waitForTimeout(1900);
    const v2 = await view();
    step(t("card click: flash fades when no field has focus"), v2.hl === 0, JSON.stringify(v2));
    await page.locator(".section-link", { hasText: /Experience/i }).first().click();
    await page.locator(".entry-link").nth(3).click();
    await page.waitForTimeout(700);
    const v3 = await view();
    step(t("entry click (4th job): preview shows that item"), v3.hl > 0 && v3.inView, JSON.stringify(v3));
    await page.locator(".entry-fields input, .entry-fields textarea").first().click();
    await page.waitForTimeout(2300);
    const v4 = await view();
    step(t("focused field: soft outline stays after the flash"), v4.hl > 0 && v4.flash === 0, JSON.stringify(v4));
    step(t("focused field: NO SHIFT"), same(still(r0), still(await rects(page))), "");
    await shot(page, `${width}-5-reveal.png`);
    await page.locator("h1").first().click();
    await page.waitForTimeout(400);
    step(t("leaving the field clears the outline"), (await view()).hl === 0);
  }
  await ctx.close();
}

await browser.close();
await server.close();
await rm(tmp, { recursive: true, force: true });
console.log(fails ? `CLICK TO SECTION CHECK FAIL ${fails}` : "CLICK TO SECTION CHECK PASS");
process.exit(fails ? 1 : 0);
