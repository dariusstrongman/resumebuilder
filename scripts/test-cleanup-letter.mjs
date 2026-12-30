// test-cleanup-letter.mjs (12-22): a cover letter can be added to a Clean up run, on every payment path that sells letters.
// Class rule: the letter choice belongs to the checkbox alone; no script may switch it off by mode (static check), and card, code and Pro runs
// from /tailor/ and /tailor.html send include_cover_letter with an empty job_posting, show $1.50, and keep the choice over a reload.
// Run: node scripts/test-cleanup-letter.mjs   (needs playwright + chromium; n8n is mocked, nothing is sent or paid)
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
let fail = 0; const ok = (c, m, got) => { if (!c) { fail++; console.log('FAIL', m, got === undefined ? '' : JSON.stringify(got)); } else console.log('pass', m); };
for (const f of ['app.js', 'assets/tailor-workspace.js', 'assets/tailor-flow.js', 'assets/email-check.js', 'assets/handoff.js']) {
  const src = readFileSync(join(root, f), 'utf8');
  ok(!/(!cleanup(Only)?|mode === 'tailor'|!== 'cleanup') && [^;\n]*cover/i.test(src) && !/coverCheck\.(disabled|checked) = /.test(src), f + ' never switches the letter off by mode');
}

const { chromium } = await import('playwright');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => { let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html'); if (!existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise((res) => srv.listen(0, res)); const base = 'http://127.0.0.1:' + srv.address().port;
const RESUME = 'Jordan Avery\njordan.avery@example.com | Chicago, IL\n\nEXPERIENCE\nOperations Coordinator, Northwind Logistics, 2021-2024\n- Ran daily dispatch for 40 drivers and cut late deliveries by 18 percent.\n- Built the shift schedule in Excel for three warehouses.';
const NOTE = 'Written for your line of work. Ready at the same time.';
const browser = await chromium.launch();
async function open(w, h, path, runs) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => {
    const req = r.request();
    if (/webhook\/health/.test(req.url())) return r.fulfill({ status: 200, headers: cors, body: '{}' });
    if (!/resume-tailor/.test(req.url())) return r.abort();
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const body = JSON.parse(req.postData() || '{}');
    if (body.mode === 'tailor') runs.push(body);
    r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body.mode === 'validate_promo' ? { valid: true, uses_remaining: 9 } : { error: 'Too many tries. Wait a minute and try again.' }) });
  });
  await page.goto(base + path, { waitUntil: 'load' });
  await page.waitForFunction(() => window.ATSEmail && typeof window.getPromoCode === 'function');
  await page.waitForTimeout(500);
  return page;
}
const price = (page) => page.locator('#btnPrice').innerText();
const sent = async (page, runs, n) => { for (let i = 0; i < 60 && runs.length < n; i++) await page.waitForTimeout(150); return runs[n - 1]; };
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const path of ['/tailor/', '/tailor.html']) for (const pay of ['card', 'code', 'pro']) {
    const tag = [w, path, pay].join(' '), runs = [], workspace = path === '/tailor/';
    const page = await open(w, h, path, runs);
    page.on('dialog', (d) => d.dismiss());
    const cv = workspace ? '#go-cv' : '#resumeText', mail = '#userEmail', go = workspace ? '[data-main-action]' : '#submitBtn';
    if (workspace) await page.click('[data-cv-swap]'); else await page.evaluate(() => switchResumeTab('paste'));
    await page.fill(cv, RESUME);
    if (workspace) await page.click('[data-save-text]');
    await page.locator('#coverLetter').check({ force: true });
    await page.locator('[name="resumeMode"][value="cleanup"]').check({ force: true });
    ok(await page.locator('#coverLetter').isChecked() && await page.locator('#coverLetter').isEnabled(), tag + ' the tick stays when the mode changes to Clean up');
    ok((await page.locator('[data-cover-note]').innerText()) === NOTE, tag + ' the note says what the letter is');
    if (pay === 'card') {
      ok((await price(page)) === '$1.50', tag + ' price with the letter is $1.50', await price(page));
      await page.locator('#coverLetter').uncheck({ force: true });
      ok((await price(page)) === '$1.00', tag + ' price without it is $1.00');
      await page.locator('#coverLetter').check({ force: true });
      await page.locator('[name="resumeMode"][value="tailor"]').check({ force: true });
      ok((await page.locator('[data-cover-note]').innerText()) !== NOTE && (await price(page)) === '$1.50', tag + ' back in Tailor the first note and the price return');
      await page.locator('[name="resumeMode"][value="cleanup"]').check({ force: true });
    } else if (pay === 'code') {
      await page.click('#promoToggle');
      await page.fill('#promoCode', 'PACK-TEST-1');
      await page.waitForFunction(() => window.getPromoCode() === 'PACK-TEST-1', null, { timeout: 8000 });
      await page.locator(go).click();
      await page.waitForTimeout(300);
      ok(runs.length === 0 && (await page.locator('body').innerText()).includes('Enter your email so your cover letter reaches you'), tag + ' a code run with a letter asks for the email first');
    } else {
      await page.evaluate(() => { window.RESUMEGO_USER_ID = 'test-user'; window.__sb = { auth: { getSession: async () => ({ data: { session: { access_token: 'proof', expires_at: 4e9 } } }), refreshSession: async () => ({ data: {} }) } }; proStatus.isPro = true; planState = 'known'; refreshPriceLabel(); });
      ok(/included/i.test(await page.locator('#coverLetterPrice').innerText()) && /Pro/.test(await price(page)), tag + ' Pro: the letter is included');
    }
    await page.fill(mail, 'buyer@gmail.com');
    await page.locator(go).click();
    const body = await sent(page, runs, 1);
    ok(body && body.include_cover_letter === true && !body.job_posting && (body.promo_code || '') === (pay === 'code' ? 'PACK-TEST-1' : ''), tag + ' the run asks for a letter, without a posting', body && { ...body, resume: '' });
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), tag + ' no sideways scroll');
    if (pay === 'card') {
      await page.goto(base + path, { waitUntil: 'load' });
      await page.waitForTimeout(700);
      ok(await page.locator('#coverLetter').isChecked() && await page.locator('[name="resumeMode"][value="cleanup"]').isChecked() && (await price(page)) === '$1.50', tag + ' the saved draft keeps Clean up and the letter',
        [await page.locator('#coverLetter').isChecked(), await page.locator('[name="resumeMode"][value="cleanup"]').isChecked(), await price(page)]);
    }
    await page.close();
  }
  const runs = [], page = await open(w, h, '/tailor/', runs);
  await page.click('[data-cv-swap]'); await page.fill('#go-cv', RESUME); await page.click('[data-save-text]');
  await page.locator('[name="resumeMode"][value="cleanup"]').check({ force: true });
  await page.fill('#userEmail', 'buyer@gmail.com'); await page.locator('[data-main-action]').click();
  const plain = await sent(page, runs, 1);
  ok(plain && plain.include_cover_letter === false && !plain.job_posting, w + ' Clean up without a letter sends what it sent before', plain && { ...plain, resume: '' });
  await page.close();
}
await browser.close(); srv.close();
console.log(fail ? 'FAILED ' + fail : 'cleanup-letter checks pass'); process.exit(fail ? 1 : 0);
