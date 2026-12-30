// The Resume-to-Job Check in a real browser, on every page that carries it.
//   node scripts/job_check_browser.mjs [--shots DIR]      exit 1 on any failure
// - No request of any kind (address, body, headers) carries a word of the resume or the posting, from page load to the handoff.
// - The answer is complete: a next step for every missing item, the whole resume shown and marked, nothing blurred or hidden, no sign-up box.
// - Keyboard only works, focus lands on the result, a found skill leads to its place in the resume.
// - The resume and posting arrive on /tailor/. Nothing outside this machine is contacted: other hosts are refused.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { PAIRS } from '../tests/posting-pairs.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = new URL('..', import.meta.url).pathname;
const at = process.argv.indexOf('--shots'), SHOTS = at > 0 ? process.argv[at + 1] : '';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer(async (q, s) => {
  let p = normalize(decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(ROOT, p)); s.writeHead(200, { 'content-type': TYPE[extname(p)] || 'application/octet-stream' }); s.end(b); } catch { s.writeHead(404); s.end(); }
}).listen(0);
await new Promise((r) => server.on('listening', r));
const BASE = 'http://127.0.0.1:' + server.address().port;
const PAGES = ['keyword-extractor', 'resume-grader', 'ats-resume-checker-no-sign-up', 'tailor-resume-to-job-description', 'workday-ats'];
const pair = PAIRS.find((p) => p.trade === 'Teacher');
const posting = pair.posting + '\nQuillhaven Academy needs a zanzibarian lamplighter.', resume = pair.resume + '\n- Coached the Wrenfield Marmots chess club';
const SECRET = /quillhaven|zanzibarian|wrenfield|marmots|nia ford|guided reading/i;
let fail = 0;
const ok = (c, m) => { if (!c) fail++; console.log((c ? 'pass ' : 'FAIL ') + m); };
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch();
async function visit(name, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce', hasTouch: w < 500 });
  const sent = [], errors = [];
  await ctx.route('**/*', (r) => (r.request().url().startsWith(BASE) ? r.continue() : r.abort()));
  ctx.on('request', (r) => sent.push(r.url() + '\n' + (r.postData() || '') + '\n' + JSON.stringify(r.headers())));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', () => errors.push('a dialog opened'));
  await page.goto(`${BASE}/${name}.html`, { waitUntil: 'load' });
  const t = `${name} ${w}: `;
  // Every way a page can send something, watched from inside as well.
  await page.evaluate(() => {
    window.__out = [];
    const beacon = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = (u, b) => { window.__out.push(u + String(b)); return beacon(u, b); };
    const f = window.fetch; window.fetch = (...a) => { window.__out.push(JSON.stringify(a)); return f(...a); };
    const s = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function (b) { window.__out.push(String(b)); return s.call(this, b); };
    window.WebSocket = class { constructor(u) { window.__out.push('socket ' + u); } };
  });
  const box = page.locator('.jm');
  const shot = async (state) => { if (SHOTS) { await box.screenshot({ path: `${SHOTS}/${name}-${w}-${state}.png` }); } };
  await page.locator('#jmJob').scrollIntoViewIfNeeded();
  await shot('empty');
  await page.click('#jmRun');
  ok(/Paste the full job posting/.test(await page.textContent('#jmSay')) && await page.evaluate(() => document.activeElement.id === 'jmJob'), t + 'an empty box is explained and gets the focus');
  await shot('error');
  await page.fill('#jmJob', posting);
  await page.click('#jmRun');
  ok(/What this posting asks for/.test(await page.textContent('#jmOut h3')), t + 'a posting alone gives its list');
  await shot('posting-only');
  await page.fill('#jmCv', resume);
  ok(await page.locator('#jmOut').isHidden(), t + 'old results go when the text changes');
  // Keyboard only from here: tab to the button and press Enter.
  await page.focus('#jmCv'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  ok(await page.evaluate(() => document.activeElement.id === 'jmRun'), t + 'Tab reaches the button');
  await page.keyboard.press('Enter');
  ok(await page.evaluate(() => document.activeElement.id === 'jmOut'), t + 'focus lands on the result');
  await shot('result');
  const r = await page.evaluate(() => {
    const out = document.getElementById('jmOut'), rows = [...out.querySelectorAll('.jm-rows li')];
    const hidden = [...out.querySelectorAll('*')].filter((e) => !e.classList.contains('sr-only') && (() => { const c = getComputedStyle(e); return c.filter !== 'none' || +c.opacity < 1 || c.visibility === 'hidden' || c.display === 'none' || (e.scrollHeight > e.clientHeight + 4 && /auto|scroll|hidden/.test(c.overflowY)); })());
    return { head: out.querySelector('h3').textContent, rows: rows.length, steps: rows.filter((x) => (x.querySelector('.jm-st') || {}).textContent?.length > 20).length, resume: out.querySelector('.jm-res').textContent, marks: out.querySelectorAll('.jm-res mark').length, hidden: hidden.length, fields: out.querySelectorAll('input').length,
      wide: document.documentElement.scrollWidth > innerWidth, small: [...document.querySelectorAll('.jm button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 43.5).map((b) => b.textContent), text: out.innerText };
  });
  ok(/^This job asks for \d+ things\. Your resume shows (\d+|none)/.test(r.head), t + r.head);
  ok(r.rows > 0 && r.rows === r.steps, t + `a next step on each of ${r.rows} rows`);
  ok(r.resume === resume && r.marks > 3, t + `the whole resume is shown, ${r.marks} marks`);
  ok(!r.hidden && !r.fields, t + 'nothing blurred, cut off or behind a form ' + r.hidden);
  ok(!r.wide && !r.small.length, t + 'no sideways scroll, buttons are tall enough ' + r.small.join());
  ok(/not a score/.test(r.text) && /No employer sees it/.test(r.text) && !/\d%/.test(r.text) && !/—/.test(r.text), t + 'says what the count is, no percent, no em dash');
  await page.locator('.jm-hit').first().focus(); await page.keyboard.press('Enter');
  ok(await page.evaluate(() => document.activeElement.matches('.jm-res mark')), t + 'a found skill leads to its words in the resume');
  await page.waitForTimeout(300);
  const inside = await page.evaluate(() => window.__out);
  await page.locator('.sl-gap .btn').click();
  await page.waitForURL('**/tailor/'); await page.waitForTimeout(900);
  const there = await page.evaluate(() => [...document.querySelectorAll('textarea')].map((x) => x.value).join('\n') + document.body.innerText);
  ok(/Quillhaven/.test(there) && /Wrenfield/.test(there), t + 'both texts arrive on the Tailor page');
  ok(!sent.concat(inside).some((x) => SECRET.test(decodeURIComponent(x.replace(/%(?![0-9a-f]{2})/gi, '%25')))), t + `none of ${sent.length} requests carries either text`);
  ok(!errors.length, t + 'no script errors ' + errors.join(' | '));
  await ctx.close();
}
// Four at a time: each has its own context, so nothing is shared between them.
const jobs = [[390, 844], [1440, 900]].flatMap(([w, h]) => PAGES.map((name) => [name, w, h]));
await Promise.all(Array.from({ length: 4 }, async () => { for (let j; (j = jobs.shift());) await visit(...j); }));
await browser.close(); server.close();
console.log(fail ? `JOB CHECK BROWSER: ${fail} FAILED` : 'JOB CHECK BROWSER OK');
process.exit(fail ? 1 : 0);
