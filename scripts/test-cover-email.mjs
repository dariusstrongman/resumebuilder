// test-cover-email.mjs (12-16): a code run with a cover letter, no sign-in and no email asks for an email before it starts.
// Class rule (COVER_CODE_EMAIL): every page script that starts a Tailor run checks the email with ATSEmail.validateForRun
// (assets/email-check.js); the Tailor server refuses the same run (n8n_v2/build_cover4.py TAILOR_EMAIL_REQUIRED).
// Run: node scripts/test-cover-email.mjs   (STATIC_ONLY=1 skips the browser; the browser part needs playwright + chromium)
import { createServer } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, resolve, relative } from 'node:path';
import vm from 'node:vm';

const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('pass', m); };
const ASK = 'Where should we send your letter if you close this page?';
const BLANK = 'Enter your email so your cover letter reaches you if you close this page.';
const SERVER = BLANK + ' Your credit was not used.';

// 1. static class check: every run start goes through validateForRun; the old "code means email optional" test is gone
const walk = (d) => readdirSync(d).flatMap((f) => { if (['node_modules', '.git', 'builder-app', 'supabase', 'shots'].includes(f)) return []; const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(root).filter((p) => /\.(html|js|mjs)$/.test(p) && !p.endsWith('test-cover-email.mjs'));
const src = Object.fromEntries(files.map((p) => [relative(root, p).replace(/\\/g, '/'), readFileSync(p, 'utf8')]));
const old = Object.keys(src).filter((f) => /\|\|\s*!(promo|code)\)\s*&&\s*!window\.ATSEmail\.validateField/.test(src[f]));
ok(old.length === 0, 'no run start keeps the old code-means-email-optional check ' + old.join(','));
const starts = Object.keys(src).filter((f) => /await (flow\.)?requestTailoring\(/.test(src[f]));
ok(starts.length >= 3, 'found every Tailor run start (' + starts.join(', ') + ')');
for (const f of starts) ok(src[f].includes('ATSEmail.validateForRun('), f + ' checks the email with validateForRun before the run');
ok(src['assets/friendly-error.js'].includes("'" + SERVER + "'"), 'the server refusal copy is reviewed (friendly-error.js)');

// 2. the rule itself (email-check.js in a sandbox)
const sandbox = { window: {}, document: { readyState: 'complete', addEventListener() {}, getElementById: () => null }, setTimeout };
vm.runInNewContext(src['assets/email-check.js'], sandbox);
const E = sandbox.window.ATSEmail;
ok(E.LETTER_ASK === ASK, 'ask line is the reviewed copy');
const need = (run, signedIn) => { sandbox.window.RESUMEGO_USER_ID = signedIn ? 'u1' : undefined; return E.runNeedsEmail(run); };
ok(need({ code: 'PACK1', cover: true }, false) === true, 'code + cover letter + signed out: email needed');
ok(need({ code: 'PACK1', cover: true }, true) === false, 'code + cover letter + signed in: no change (optional)');
ok(need({ code: 'PACK1', cover: false }, false) === false, 'code + resume only: no change (optional)');
ok(need({ code: '', cover: false }, false) === true && need({ code: '', cover: true }, true) === true, 'no code (checkout): always needed, as before');

// site and server agree: every address the site accepts passes the Tailor's guard (n8n_v2/build_cover4.py EMAIL_GUARD, same literal)
const SERVER_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const odd = ["o'brien@gmail.com", 'a+tag@sub.example.co.uk', 'first.last@x-y.io', "q!#$%&*/=?^_`{|}~-@ex.org", 'UPPER@EXAMPLE.COM', 'j@a1.museum'];
for (const e of odd) ok(!E.check(e).ok || SERVER_SHAPE.test(e), 'server accepts what the site accepts: ' + e);
ok(['', 'a@b', 'not-an-email@', 'a b@c.com'].every((e) => !SERVER_SHAPE.test(e)), 'server still refuses blank and broken addresses');

if (process.env.STATIC_ONLY) { console.log(fail ? 'FAILED ' + fail : 'static cover-email checks pass'); process.exit(fail ? 1 : 0); }

// 3. browser journey on /tailor.html at 390 and 1440 (n8n mocked: validate_promo says valid, tailor answers a stub)
const { chromium } = await import('playwright');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => { let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (existsSync(p) && statSync(p).isDirectory()) p = join(p, 'index.html'); if (!existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise((res) => srv.listen(0, res)); const base = 'http://127.0.0.1:' + srv.address().port;
const shots = join(root, 'shots', 'atshack-cover-email-1216'); mkdirSync(shots, { recursive: true });
const RESUME = 'Jordan Avery\njordan.avery@example.com | Chicago, IL\n\nEXPERIENCE\nOperations Coordinator, Northwind Logistics, 2021-2024\n- Ran daily dispatch for 40 drivers and cut late deliveries by 18 percent.\n- Built the shift schedule in Excel for three warehouses.';
const JOB = 'Operations Manager at Contoso Freight. You will lead dispatch, scheduling and a team of 12 coordinators across two sites. Excel and route planning required.';
const browser = await chromium.launch();
for (const [w, h] of [[390, 844], [1440, 900]]) {
  for (const signedIn of [false, true]) {
    const tag = w + (signedIn ? ' signed-in' : ' signed-out');
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const runs = [];
    await page.route(/n8n\.stromation\.com\/webhook\/resume-tailor/, async (r) => {
      const req = r.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' };
      if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
      const body = JSON.parse(req.postData() || '{}');
      if (body.mode === 'validate_promo') return r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ valid: true, uses_remaining: 9 }) });
      if (body.mode === 'tailor') runs.push(body);
      r.fulfill({ status: 200, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify({ error: 'Too many tries. Wait a minute and try again.' }) });
    });
    await page.route(/n8n\.stromation\.com\/webhook\/health/, (r) => r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type' }, body: '{}' }));
    await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => /resume-tailor|webhook\/health/.test(r.request().url()) ? r.fallback() : r.abort());
    await page.goto(base + '/tailor.html', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.ATSEmail && typeof window.getPromoCode === 'function');
    if (signedIn) await page.evaluate(() => { window.RESUMEGO_USER_ID = 'test-user'; window.__sb = { auth: { getSession: async () => ({ data: { session: { access_token: 'proof', expires_at: 4e9 } } }), refreshSession: async () => ({ data: {} }) } }; });
    const hint = page.locator('#email-hint');
    const plain = await hint.innerText();
    await page.evaluate(() => switchResumeTab('paste'));
    await page.fill('#resumeText', RESUME);
    await page.fill('#jobText', JOB);
    if (await page.locator('#promoToggle').isVisible()) await page.click('#promoToggle');
    await page.fill('#promoCode', 'PACK-TEST-1');
    await page.waitForFunction(() => window.getPromoCode() === 'PACK-TEST-1', null, { timeout: 8000 });
    await page.locator('#coverLetter').check({ force: true });
    await page.waitForTimeout(100);
    if (!signedIn) {
      ok((await hint.innerText()) === ASK, tag + ' the ask shows above the email field once a code and a cover letter are picked');
      await page.locator('#submitBtn').click({ timeout: 8000 });
      await page.waitForTimeout(300);
      const fb = page.locator('#userEmail-error');
      ok(await fb.isVisible() && (await fb.innerText()).includes(BLANK), tag + ' blank email: the run does not start and the field says why');
      ok(runs.length === 0, tag + ' no Tailor run was sent without an email');
      await page.locator('#userEmail').scrollIntoViewIfNeeded();
      await page.screenshot({ path: join(shots, 'ask-' + w + '.png') });
      await page.locator('#coverLetter').uncheck({ force: true });
      await page.waitForTimeout(100);
      ok((await hint.innerText()) === plain, tag + ' resume only: the hint goes back to the plain line');
      await page.locator('#coverLetter').check({ force: true });
      await page.fill('#userEmail', 'buyer@gmail.com');
      await page.locator('#submitBtn').click({ timeout: 8000 });
      await page.waitForTimeout(800);
      ok(runs.length === 1 && runs[0].user_email === 'buyer@gmail.com' && runs[0].include_cover_letter === true && runs[0].promo_code === 'PACK-TEST-1',
        tag + ' with an email the run starts and carries it (the result email is the fallback)');
    } else {
      ok((await hint.innerText()) === plain, tag + ' signed in: no ask, the hint is unchanged');
      await page.locator('#submitBtn').click({ timeout: 8000 });
      await page.waitForTimeout(800);
      ok(runs.length === 1 && !runs[0].user_email, tag + ' signed in: a blank email still runs, as before');
    }
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), tag + ' no sideways scroll');
    await page.close();
  }
}
await browser.close(); srv.close();
console.log(fail ? 'FAILED ' + fail : 'cover-email checks pass'); process.exit(fail ? 1 : 0);
