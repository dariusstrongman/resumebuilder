// test-grader-relay.mjs (12-15): the grader email report goes through the server relay at 390 and 1440, never straight to n8n.
// Class rule: no site page/script may call the n8n grader-email-report webhook directly (the token lives only in the relay).
// Run: node scripts/test-grader-relay.mjs   (needs playwright + chromium; static server is started here)
import { createServer } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('pass', m); };

// 1. static class check: no direct call to the n8n grader webhook anywhere on the site
const walk = (d) => readdirSync(d).flatMap((f) => { if (['node_modules', '.git', 'builder-app', 'supabase'].includes(f)) return []; const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const hits = walk(root).filter((p) => /\.(html|js|mjs)$/.test(p) && !p.endsWith('test-grader-relay.mjs') && readFileSync(p, 'utf8').includes('webhook/grader-email-report'));
ok(hits.length === 0, 'no site file calls n8n grader-email-report directly ' + hits.join(','));

if (process.env.STATIC_ONLY) { console.log(fail ? 'FAILED' : 'static class check passes'); process.exit(fail ? 1 : 0); }
// 2. browser journey
const { chromium } = await import('playwright');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const srv = createServer((q, r) => { let p = join(root, decodeURIComponent(q.url.split('?')[0])); if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); });
await new Promise((res) => srv.listen(0, res)); const base = 'http://127.0.0.1:' + srv.address().port;
const browser = await chromium.launch();
for (const [w, h] of [[390, 844], [1440, 900]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const seen = []; let direct = 0;
  await page.route(/n8n\.stromation\.com\/webhook\/grader-email-report/, (r) => { direct++; r.abort(); });
  await page.route(/functions\/v1\/grader-relay/, async (r) => {
    const req = r.request();
    if (req.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST' } });
    seen.push(JSON.parse(req.postData()));
    r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' }, body: '{"ok":true}' });
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.request().url().includes('grader-relay') ? r.fallback() : r.abort());
  await page.goto(base + '/resume-grader.html', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    window._graderResumeText = 'Jordan Avery\nEngineer\nBuilt things.';
    renderGraderResult({ score: 71, issues: ['Dates are missing on two jobs', 'Skills are too general'], strengths: [], summary: 'ok', categories: {} });
  });
  const input = page.locator('#graderEmailInput'); await input.waitFor({ timeout: 8000 });
  await input.fill('someone@gmail.com');
  const horiz = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok(horiz, w + ' no sideways scroll');
  await page.locator('#graderEmailBtn').click();
  await page.locator('#graderSent', { hasText: 'We sent a copy' }).waitFor({ timeout: 8000 });
  ok(seen.length === 1 && seen[0].mode === 'grade-email' && seen[0].email === 'someone@gmail.com' && seen[0].resume.startsWith('Jordan'), w + ' report posted once to the relay with the right body');
  ok(direct === 0, w + ' nothing went straight to n8n');
  ok((await page.locator('#graderSent').innerText()).includes('We sent a copy to someone@gmail.com'), w + ' success message shown');
  await page.close();
}
await browser.close(); srv.close();
console.log(fail ? 'FAILED ' + fail : 'grader relay checks pass'); process.exit(fail ? 1 : 0);
