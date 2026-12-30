// test-left-early.mjs (12-24): a customer who closes the slow dialog ("Close ...", offered after 60 s) never loses the finished order.
// Code and Pro runs, with and without an email: the button and the message say "email" only when there is one, and when the answer
// arrives afterwards the result opens again and is saved. Time is faked (page.clock). n8n is mocked, nothing is sent or paid.
// Run: node scripts/test-left-early.mjs   (needs playwright + chromium)
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => { let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html'); if (!existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise((res) => srv.listen(0, res)); const base = 'http://127.0.0.1:' + srv.address().port;
const RESUME = 'Jordan Avery\njordan.avery@example.com | Chicago, IL\n\nEXPERIENCE\nOperations Coordinator, Northwind Logistics, 2021-2024\n- Ran daily dispatch for 40 drivers and cut late deliveries by 18 percent.\n- Built the shift schedule in Excel for three warehouses.';
let fail = 0; const ok = (c, m, got) => { if (!c) { fail++; console.log('FAIL', m, got === undefined ? '' : JSON.stringify(got)); } else console.log('pass', m); };
const { chromium } = await import('playwright');
const browser = await chromium.launch();
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
const FINISHED = RESUME + '\nSKILLS\nFinished late';
// a Pro run without a code always asks for the email on this page (runNeedsEmail), so Pro without an email cannot start
for (const [who, withEmail] of [['code', true], ['code', false], ['pro', true]]) {
  const tag = who + (withEmail ? ' with email' : ' no email');
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.clock.install();
  let release; const held = new Promise((r) => { release = r; }); let orders = 0;
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, async (r) => {
    const req = r.request();
    if (/webhook\/health/.test(req.url())) return r.fulfill({ status: 200, headers: cors, body: '{}' });
    if (!/resume-tailor/.test(req.url())) return r.abort();
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const body = JSON.parse(req.postData() || '{}');
    const json = { 'content-type': 'application/json', ...cors };
    if (body.mode === 'validate_promo') return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ valid: true, uses_remaining: 9 }) });
    if (body.mode === 'tailor_result') return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ pending: true }) });
    if (body.mode === 'tailor') { orders++; await held; return r.fulfill({ status: 200, headers: json, body: JSON.stringify({ resume_text: FINISHED }) }); }
    return r.fulfill({ status: 200, headers: json, body: '{}' });
  });
  await page.goto(base + '/tailor/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.ATSEmail && typeof window.getPromoCode === 'function');
  await page.click('[data-cv-swap]'); await page.fill('#go-cv', RESUME); await page.click('[data-save-text]');
  await page.locator('[name="resumeMode"][value="cleanup"]').check({ force: true });
  if (withEmail) await page.fill('#userEmail', 'buyer@gmail.com');
  if (who === 'code') {
    await page.click('#promoToggle'); await page.fill('#promoCode', 'PACK-TEST-1');
    await page.waitForFunction(() => window.getPromoCode() === 'PACK-TEST-1', null, { timeout: 8000 });
  } else {
    await page.evaluate(() => { window.RESUMEGO_USER_ID = 'test-user'; window.__sb = { auth: { getSession: async () => ({ data: { session: { access_token: 'proof', expires_at: 4e9 } } }) } }; proStatus.isPro = true; planState = 'known'; refreshPriceLabel(); });
  }
  await page.locator('[data-main-action]').click();
  const started = await page.waitForSelector('dialog.tailor-progress[open]', { timeout: 6000 }).then(() => true, () => false);
  if (!started) { ok(false, tag + ' the run starts on this page', { error: (await page.locator('[data-tailor-error]').innerText()).trim(), url: page.url() }); await page.close(); continue; }
  await page.clock.fastForward(61000);
  const close = page.locator('dialog.tailor-progress .tp-close');
  const label = (await close.innerText()).trim();
  ok(label === (withEmail ? 'Close and check my email' : 'Close'), tag + ' the close button says ' + (withEmail ? 'check my email' : 'only Close'), label);
  await close.click();
  const note = (await page.locator('[data-tailor-error]').innerText()).trim();
  ok(withEmail ? /emailed/i.test(note) : /Keep this page open/i.test(note) && !/email/i.test(note), tag + ' the message after leaving fits', note);
  release();
  await page.waitForSelector('.tp-last', { timeout: 8000 }).catch(() => {});
  const reopened = await page.locator('.tp-last').count(), popped = await page.locator('dialog.tailor-progress[open]').count();
  const saved = await page.evaluate(() => Object.entries(sessionStorage).filter(([k]) => k.startsWith('atshack:tailor:result:')).map(([, v]) => v).join(''));
  ok(orders === 1, tag + ' one order sent', orders);
  ok(reopened === 1 && popped === 0 && saved.includes('Finished late'), tag + ' the late answer waits behind the small note, saved, and opens nothing by itself', { reopened, saved: saved.slice(0, 60) });
  const stale = (await page.locator('[data-tailor-error]').innerText()).trim();
  ok(!/still running/i.test(stale), tag + ' the "still running" message is gone once the result shows', stale);
  await page.close();
}
await browser.close(); srv.close();
console.log(fail ? 'FAILED ' + fail : 'left-early checks pass'); process.exit(fail ? 1 : 0);
