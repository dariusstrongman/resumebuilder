// test-order-page.mjs: the private order page (order.html), every state, at 390 and 1440 wide. The server is answered here; nothing leaves this
// computer. Invented people only (tests/papers).
// Run: node scripts/test-order-page.mjs [--shots DIR] [--only word]       needs Playwright; exit 1 on any failure
// It proves: each state's words, refresh, Back, a second order in the same tab, file bytes and names, keyboard use, no jump while loading,
// server text never becomes HTML, and the token is in the body of the POST and in no other request, address, link, title or log.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url)), PAPERS = join(ROOT, 'tests/papers');
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SHOTS = arg('--shots'), ONLY = arg('--only');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, count = 0;
const ok = (name, good, seen) => { count++; if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 500)); };

const page = readFileSync(join(ROOT, 'order.html'), 'utf8').replace(/\r\n/g, '\n');     // the site serves plain line ends; a Windows checkout does not
// ---- the page as written
{
  const head = page.slice(0, page.indexOf('</head>')), csp = /Content-Security-Policy" content="([^"]+)"/.exec(head)[1];
  const inline = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => "'sha256-" + createHash('sha256').update(m[1]).digest('base64') + "'");
  ok('every inline script is allowed by hash, and no other', JSON.stringify(csp.match(/'sha256-[^']+'/g)) === JSON.stringify(inline), 'script-src should be: \'self\' ' + inline.join(' '));
  ok('noindex and no-referrer', /name="robots" content="noindex"/.test(head) && /name="referrer" content="no-referrer"/.test(head));
  ok('no outside script, no analytics', ![...page.matchAll(/<(?:script|link)[^>]+(?:src|href)="([^"]+)"/g)].some((m) => /^(?:https?:)?\/\//.test(m[1]) || /analytics|so-attrib|gtag/.test(m[1])) && !/googletagmanager|gtag\(/.test(page));
  for (const f of ['sitemap.xml', 'sitemap-pages.xml', 'sitemap_index.xml', 'llms.txt', 'llms-full.txt', 'feed.xml', 'scripts/page_dates.json']) ok('not in ' + f, !readFileSync(join(ROOT, f), 'utf8').includes('order.html'));
  const said = page.replace(/<!--[\s\S]*?-->|<(script|style)[\s\S]*?<\/\1>/g, '') + readFileSync(join(ROOT, 'assets/order.js'), 'utf8').replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '');
  ok('no em dash in the words', !said.includes('\u2014'));
  const tailor = readFileSync(join(ROOT, 'tailor/index.html'), 'utf8').replace(/\r\n/g, '\n'), cut = (t, a, b) => t.slice(t.indexOf(a), t.indexOf(b));
  ok('the shared header and footer, unchanged', cut(page, '<!-- ats-menubar:start', '<!-- ats-menubar:end') === cut(tailor, '<!-- ats-menubar:start', '<!-- ats-menubar:end') && cut(page, '<footer', '</footer>') === cut(tailor, '<footer', '</footer>'));
}

// ---- a local copy of the site, and the server's answers
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
const site = createServer((q, s) => {
  let f = join(ROOT, normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith('/')) f += 'index.html';
  if (!existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); s.end(readFileSync(f));
});
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const B = 'http://127.0.0.1:' + site.address().port;
const b64 = (f) => readFileSync(join(PAPERS, f)).toString('base64'), text = (f) => readFileSync(join(PAPERS, f), 'utf8');
const WORD = Buffer.from('PK\x03\x04 an invented Word file', 'latin1').toString('base64'), WORD2 = Buffer.from('PK\x03\x04 an invented letter', 'latin1').toString('base64');
const A = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0_-x', Z = 'z9Y8x7W6v5U4t3S2r1Q0p9O8n7M6l5K4j3I2h1G0-_q';
const names = (p) => ({ resume: { pdf: p + '-Resume.pdf', docx: p + '-Resume.docx' }, cover_letter: { pdf: p + '-Cover-Letter.pdf', docx: p + '-Cover-Letter.docx' } });
const LETTER = { text: 'Dear Hiring Team,\n\nI would like to help your crews run on time.\n\nPat Example', pdf_base64: b64('letter.pdf'), docx_base64: WORD2 };
const order = (more = {}, o = {}) => ({ ok: true, order: { number: 'ATS-1234', kind: 'tailor', job_title: 'Operations Manager', company: 'Larkspur Supply Co.', date: '2026-12-29T17:20:00Z', expires_at: '2027-01-28T17:20:00Z', updated_at: null, ...o },
  resume: { text: text('one-page.txt'), pdf_base64: b64('one-page.pdf'), docx_base64: WORD }, letter: null, letter_status: 'none', file_names: names('Pat-Example'), ...more });
const full = (o) => order({ letter: LETTER, letter_status: 'ready' }, o);
const error = (code, after = null) => ({ ok: false, error_code: code, retry_after: after });

const browser = await chromium.launch();
// answer(body, n): what to send; 'hold' waits for t.release(answer); 'drop' cuts the line; { status, body } sends that status
async function open(width, answer, { clock = false, motion, signedIn = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height: width > 600 ? 900 : 844 }, reducedMotion: motion, acceptDownloads: true, timezoneId: 'America/Chicago', isMobile: width < 600, hasTouch: width < 600 });
  const p = await ctx.newPage(), t = { p, ctx, width, posts: [], tallies: [], seen: [], logs: [], errors: [], held: [] };
  if (clock) await p.clock.install();
  if (signedIn) await ctx.addInitScript(() => localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'a.b.c', user: { id: 'u1' } })));
  await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); });
  p.on('console', (m) => t.logs.push(m.text())); p.on('pageerror', (e) => t.errors.push(String(e)));
  ctx.on('request', (r) => t.seen.push({ url: r.url(), head: JSON.stringify(r.headers()), body: r.postData() || '', method: r.method() }));
  await ctx.route('**/*', async (r) => {
    const q = r.request(), u = q.url();
    if (u.startsWith(B) || u.startsWith('blob:') || u.startsWith('data:')) return r.continue();
    if (!u.includes('/webhook/atshack-order')) return r.abort();
    const body = JSON.parse(q.postData() || '{}');
    if (body.mode === 'order_count') { t.tallies.push(body); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: '{"ok":true}' }).catch(() => {}); }   // daily totals: one word, never the link
    t.posts.push(body);
    const send = (a) => r.fulfill({ status: a.status || 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: typeof a.body === 'string' ? a.body : JSON.stringify(a.body || a) }).catch(() => {});
    const a = answer(body, t.posts.length);
    if (a === 'hold') return t.held.push(send);
    if (a === 'drop') return r.abort();
    return send(a);
  });
  t.go = (hash = '#t=' + A) => p.goto(B + '/order.html' + hash);
  t.release = (a) => t.held.shift()(a);
  t.words = () => p.locator('main').innerText();
  t.ready = () => p.waitForSelector('#orderPaper[data-paper=pages],#orderPaper[data-paper=words]');
  t.shot = async (name) => { if (SHOTS) await p.screenshot({ path: join(SHOTS, `${width}_${name}.png`) }); };
  t.fit = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  // the token: in the body of our POST only
  t.end = async (name) => {
    for (const token of [A, Z]) {
      const loose = t.seen.filter((r) => r.url.includes(token) || r.head.includes(token) || (r.body.includes(token) && !(r.method === 'POST' && r.url === 'https://n8n.stromation.com/webhook/atshack-order' && JSON.stringify(Object.keys(JSON.parse(r.body))) === '["mode","token","again"]')));
      const left = p.isClosed() ? [] : await p.evaluate((x) => [location.href, document.title, JSON.stringify(history.state), document.documentElement.outerHTML, JSON.stringify(localStorage), document.cookie].map((s, i) => s.includes(x) ? i : -1).filter((i) => i >= 0), token);
      if (loose.length || left.length || t.logs.some((l) => l.includes(token))) ok(name + ': the token stays in the POST body', false, [loose, left, t.logs]);
    }
    const out = t.seen.filter((r) => !/^(?:blob|data):/.test(r.url) && !r.url.startsWith(B) && !r.url.startsWith('https://n8n.stromation.com/'));
    const ours = t.logs.filter((l) => !/^Failed to load resource|^Warning: Indexing all PDF objects/.test(l));     // the browser's and pdf.js's own lines; the token was looked for in all of them
    ok(name + ': token only in the POST body, no outside request, no log, no script error, no side scroll', !out.length && !ours.length && !t.errors.length && (p.isClosed() || await t.fit()), [out, ours, t.errors]);
    await ctx.close();
  };
  return t;
}
// the groups do not depend on each other: a few run side by side
const jobs = [], run = (name, fn) => { if (!ONLY || name.includes(ONLY)) jobs.push(async () => { try { await fn(); } catch (e) { ok(name, false, String(e).slice(0, 400)); } }); };
const saved = async (t, sel) => { const [d] = await Promise.all([t.p.waitForEvent('download'), t.p.locator(sel).click()]); return [d.suggestedFilename(), readFileSync(await d.path()).toString('base64')]; };

for (const w of [390, 1440]) {
  run('ready', async () => {
    const n = `${w} resume and letter`, t = await open(w, () => 'hold');
    await t.go(); await t.p.waitForSelector('.paper--wait'); await t.p.waitForTimeout(500);
    ok(n + ': the address bar is clean at once', t.p.url() === B + '/order.html', t.p.url());
    const at = () => t.p.evaluate(() => ['#orderTitle', '#orderResume .order__row', '#orderResume .order__row > :first-child', '#orderResume .order__row > :last-child'].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }).concat([[document.querySelector('.foot').getBoundingClientRect().top >= innerHeight]]));
    const before = await at(); await t.shot('loading'); t.release(full()); await t.ready(); await t.p.waitForSelector('#letterPaper[data-paper=pages]'); await t.p.waitForTimeout(400);
    const after = await at(), cls = await t.p.evaluate(() => window.__cls);
    ok(n + ': title and buttons stay where they were', JSON.stringify(before.slice(1)) === JSON.stringify(after.slice(1)) && before[0][1] === after[0][1], [before, after]); ok(n + ': nothing jumps while it loads', cls < .02, cls);
    ok(n + ': the footer never shows on the first screen', before[4][0] && after[4][0]);
    const words = await t.words();
    for (const s of ['Your resume is ready', 'Tailored for Operations Manager at Larkspur Supply Co.\n', 'December 29, 2026', 'ATS-1234', 'January 28, 2027', 'contact@atshack.com', 'Cover letter']) ok(`${n}: says "${s}"`, words.includes(s), words);
    ok(n + ': no "Updated" when it was not', !words.includes('Updated'));
    ok(n + ': all four buttons are on the first screen', await t.p.evaluate(() => { const a = [...document.querySelectorAll('a[download]')]; return a.length === 4 && a.every((e) => { const r = e.getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight && r.height >= 44; }); }));
    const want = [['#orderResume [data-file=pdf]', 'Pat-Example-Resume.pdf', b64('one-page.pdf')], ['#orderResume [data-file=docx]', 'Pat-Example-Resume.docx', WORD], ['#orderLetter [data-file=pdf]', 'Pat-Example-Cover-Letter.pdf', LETTER.pdf_base64], ['#orderLetter [data-file=docx]', 'Pat-Example-Cover-Letter.docx', WORD2]];
    for (const [sel, name, bytes] of want) { const got = await saved(t, sel); ok(`${n}: ${name}, the same bytes`, got[0] === name && got[1] === bytes, got[0]); }
    ok(n + ': one request', t.posts.length === 1 && t.posts[0].token === A && t.posts[0].mode === 'order_page', t.posts.length);
    await t.shot('ready_letter'); if (SHOTS) await t.p.screenshot({ path: join(SHOTS, `${w}_ready_letter_full.png`), fullPage: true });
    // refresh, then leave and come back
    await t.p.reload(); await t.p.waitForSelector('.paper--wait'); ok(n + ': a refresh asks for the same order', t.posts[1]?.token === A && t.p.url() === B + '/order.html', t.posts.length); t.release(full()); await t.ready();
    await t.p.goto(B + '/help.html'); await t.p.goBack(); await t.p.waitForSelector('#orderTitle'); if (t.held.length) t.release(full()); await t.ready(); ok(n + ': Back returns to the order', (await t.words()).includes('ATS-1234') && t.posts.every((b) => b.token === A));
    // the help page is a page of the site with its own counting scripts: only its address matters here
    t.seen = t.seen.filter((r) => r.url.startsWith(B) || r.url.includes(A) || r.url.includes('n8n.') && r.body.includes('order_page')); t.logs = t.logs.filter((l) => l.includes(A)); t.errors = [];
    await t.end(n);
  });

  run('only', async () => {
    const n = `${w} resume only, cleaned up, updated`, t = await open(w, () => order({ resume: { text: text('two-pages.txt'), pdf_base64: b64('two-pages.pdf'), docx_base64: WORD } }, { kind: 'cleanup', job_title: null, company: null, updated_at: '2026-12-30T18:00:00Z' }));
    await t.go(); await t.ready(); await t.p.waitForTimeout(300); const words = await t.words();
    ok(n + ': no letter area at all', !/letter/i.test(words) && !(await t.p.locator('#orderLetter').isVisible()), words); ok(n + ': says Updated and what it is', words.includes('Updated December 30, 2026') && words.includes('Cleaned up and ready to send.'), words);
    ok(n + ': both pages are shown', await t.p.locator('#orderPaper canvas').count() === 2); await t.shot('cleanup_updated'); await t.end(n);
  });

  run('null', async () => {
    let fixed = false; const none = order({ resume: { text: text('one-page.txt'), pdf_base64: null, docx_base64: WORD }, letter: { ...LETTER, docx_base64: null }, letter_status: 'ready' });
    const n = `${w} a file is missing`, t = await open(w, (b, i) => i === 1 ? none : fixed ? full() : i === 2 ? none : i === 3 ? 'drop' : error('rate_limited', 20), { clock: true });
    await t.go(); await t.ready(); let words = await t.words();
    ok(n + ': the words are still there to read', words.includes(text('one-page.txt').split('\n')[0].trim()) && words.includes('The PDF file did not load.'), words); await t.shot('missing_pdf'); if (SHOTS) await t.p.screenshot({ path: join(SHOTS, `${w}_missing_pdf_full.png`), fullPage: true });
    ok(n + ': only that file has Try again', await t.p.locator('#orderResume button').count() === 1 && await t.p.locator('#orderResume a[download]').count() === 1 && await t.p.locator('#orderLetter button').count() === 1);
    const press = async () => { await t.p.click('#orderResume button'); await t.p.waitForTimeout(400); return t.p.locator('#orderResume').innerText(); };
    ok(n + ': still missing says so', (await press()).includes('still not here')); ok(n + ': no answer says so', (await press()).includes('couldn’t get the PDF')); await t.shot('missing_pdf_again');
    ok(n + ': too many tries waits', (await press()).includes('in 20 seconds') && await t.p.locator('#orderResume button').isDisabled()); fixed = true; await t.p.clock.runFor(21000); ok(n + ': and can be pressed after the wait', await t.p.locator('#orderResume button').isEnabled());
    await press(); await t.p.waitForSelector('#orderPaper[data-paper=pages]'); ok(n + ': the file arrives, its page is drawn, focus stays on it', await t.p.locator('#orderResume a[download]').count() === 2 && await t.p.evaluate(() => document.activeElement.dataset.file === 'pdf'));
    await t.end(n);
    const both = await open(w, () => order({ resume: { text: 'Pat Example\nCook', pdf_base64: 'bm90IGEgcGRm', docx_base64: '%%%' }, file_names: null })); await both.go(); await both.ready(); ok(`${w} files that are not files are never offered`, await both.p.locator('a[download]').count() === 0 && await both.p.locator('#orderResume button').count() === 2); await both.end(`${w} broken files`);
    const torn = await open(w, () => order({ resume: { text: text('one-page.txt'), pdf_base64: 'JVBERi0xLjQK', docx_base64: WORD } })); await torn.go(); await torn.ready(); ok(`${w} a PDF that can't be drawn: the words, and the download stays`, (await torn.words()).includes('The preview did not load') && await torn.p.locator('#orderResume a[download]').count() === 2, await torn.words()); await torn.end(`${w} PDF not drawn`);
  });

  run('pending', async () => {
    const wait = order({ letter_status: 'pending' }); let done = false;
    let n = `${w} letter on its way`, t = await open(w, () => done ? full() : wait, { clock: true });
    await t.go(); await t.ready(); ok(n + ': says so', (await t.words()).includes('Still being written.')); await t.shot('letter_pending');
    await t.p.clock.runFor(9000); ok(n + ': not asked before 10 s', t.posts.length === 1, t.posts.length); await t.p.clock.runFor(1500); await t.p.waitForTimeout(200); ok(n + ': asked again after 10 s', t.posts.length === 2, t.posts.length);
    done = true; await t.p.clock.runFor(10500); await t.p.waitForSelector('#letterPaper[data-paper=pages]'); ok(n + ': it shows up by itself', await t.p.locator('#orderLetter a[download]').count() === 2); await t.p.clock.runFor(60000); ok(n + ': then the asking stops', t.posts.length === 3, t.posts.length); await t.end(n);
    n = `${w} letter that does not come`; t = await open(w, () => wait, { clock: true }); await t.go(); await t.ready(); for (let i = 0; i < 26; i++) { await t.p.clock.runFor(5000); await t.p.waitForTimeout(40); }
    const asked = t.posts.length; ok(n + ': asked for at most 2 minutes', asked >= 11 && asked <= 13, asked); ok(n + ': then says it plainly', (await t.words()).includes('Your cover letter is not ready yet.')); await t.shot('letter_late'); await t.p.clock.runFor(120000); ok(n + ': and stays quiet', t.posts.length === asked); 
    await t.p.locator('#orderLetter').getByRole('button', { name: 'Check again' }).click(); await t.p.clock.runFor(10500); await t.p.waitForTimeout(100); ok(n + ': Check again asks again', t.posts.length === asked + 1, t.posts.length - asked); await t.end(n);
    n = `${w} letter failed`; t = await open(w, () => order({ letter_status: 'failed' })); await t.go(); await t.ready(); ok(n + ': says so with the address', (await t.p.locator('#orderLetter').innerText()).includes('contact@atshack.com') && await t.p.locator('#orderResume a[download]').count() === 2); await t.shot('letter_failed'); await t.end(n);
  });

  run('errors', async () => {
    const say = {};
    for (const [name, hash, answer, title, sent] of [['unknown token', '#t=' + A, error('not_found'), 'We couldn’t find this order.', 1], ['short token', '#t=abc', null, 'We couldn’t find this order.', 0], ['bad characters', '#t=' + '<'.repeat(43), null, 'We couldn’t find this order.', 0], ['empty token', '#t=', null, 'We couldn’t find this order.', 0],
      ['no token', '', null, 'Open this page from your email.', 0], ['token in the query is not read', '?t=' + 'q'.repeat(43), null, 'Open this page from your email.', 0], ['expired', '#t=' + A, { status: 410, body: error('expired') }, 'This link has expired.', 1],
      ['server down', '#t=' + A, { status: 502, body: '<h1>Bad gateway</h1>' }, 'We couldn’t load your files.', 1], ['line cut', '#t=' + A, 'drop', 'We couldn’t load your files.', 1], ['unavailable', '#t=' + A, error('unavailable'), 'We couldn’t load your files.', 1], ['unknown code', '#t=' + A, error('E_X99'), 'We couldn’t load your files.', 1], ['half an answer', '#t=' + A, { ok: true }, 'We couldn’t load your files.', 1]]) {
      const n = `${w} ${name}`, t = await open(w, () => answer); await t.go(hash); await t.p.waitForSelector('#orderFail:not([hidden])'); const words = await t.words(); say[name] = words;
      ok(n + `: "${title}"`, words.includes(title) && words.includes('contact@atshack.com') && !/not_found|unavailable|E_X99|\b50\d\b/.test(words), words); ok(n + ': requests ' + sent, t.posts.length === sent, t.posts.length); ok(n + ': no files, clean address', !(await t.p.locator('#orderGrid').isVisible()) && t.p.url() === B + '/order.html', t.p.url());
      ok(n + ': the footer closes the page', await t.p.evaluate(() => document.querySelector('.foot').getBoundingClientRect().bottom >= innerHeight - 1));
      if (['unknown token', 'no token', 'expired', 'server down'].includes(name)) await t.shot(name.replace(/ /g, '_')); if (name === 'short token') { await t.p.reload(); await t.p.waitForSelector('#orderFail:not([hidden])'); ok(n + ': the same words after a refresh', await t.words() === words); }
      await t.end(n);
    }
    if (!ONLY || ONLY === 'errors') ok(`${w} wrong, short and odd tokens all read the same`, new Set(['unknown token', 'short token', 'bad characters', 'empty token'].map((k) => say[k])).size === 1);
    let up = false; const n = `${w} Try again`, t = await open(w, () => up ? full() : error('unavailable')); await t.go(); await t.p.waitForSelector('#orderFail:not([hidden])'); up = true; await t.p.getByRole('button', { name: 'Try again' }).focus(); await t.p.keyboard.press('Enter'); await t.ready(); ok(n + ' works from the keyboard', (await t.words()).includes('ATS-1234') && await t.p.evaluate(() => document.activeElement.id === 'orderTitle')); await t.end(n);
  });

  run('limited', async () => {
    let n = `${w} too many visits`, t = await open(w, (b, i) => i === 1 ? { status: 429, body: error('rate_limited', 30) } : full(), { clock: true }); await t.go(); await t.p.waitForFunction(() => /30 seconds/.test(document.getElementById('orderStatus').textContent)); await t.shot('rate_limited');
    await t.p.clock.runFor(28000); ok(n + ': waits as long as it is told', t.posts.length === 1, t.posts.length); await t.p.clock.runFor(3000); await t.ready(); ok(n + ': then loads by itself', t.posts.length === 2 && (await t.words()).includes('ATS-1234')); await t.end(n);
    n = `${w} no answer`; t = await open(w, () => 'hold', { clock: true }); await t.go(); await t.p.waitForSelector('.paper--wait'); await t.p.clock.runFor(13000); ok(n + ': says it takes longer', (await t.words()).includes('a bit longer')); await t.p.clock.runFor(31000); ok(n + ': still waiting at 44 s', await t.p.locator('#orderGrid').isVisible()); await t.p.clock.runFor(2000); await t.p.waitForSelector('#orderFail:not([hidden])'); ok(n + ': Try again after 45 s', (await t.words()).includes('We couldn’t load your files.')); await t.end(n);
  });

  run('second', async () => {
    const two = order({ resume: { text: 'Sam Sample\nCook', pdf_base64: b64('two-pages.pdf'), docx_base64: WORD }, file_names: names('Sam-Sample') }, { number: 'ATS-5678', job_title: 'Line Cook', company: 'Pine Diner' });
    const n = `${w} a second order in the same tab`, t = await open(w, (b) => b.token === A ? full() : b.token === Z ? two : error('not_found')); await t.go(); await t.ready();
    await t.p.evaluate((z) => { location.hash = 't=' + z; }, Z); await t.p.waitForFunction(() => /ATS-5678/.test(document.body.innerText)); await t.ready(); let words = await t.words();
    ok(n + ': shows only the second', !/ATS-1234|Larkspur|Cover letter/.test(words) && t.p.url() === B + '/order.html', words); ok(n + ': its own file', (await saved(t, '#orderResume [data-file=pdf]')).join() === ['Sam-Sample-Resume.pdf', b64('two-pages.pdf')].join());
    await t.p.reload(); await t.p.waitForFunction(() => /ATS-5678/.test(document.body.innerText)); ok(n + ': a refresh keeps the second', t.posts.at(-1).token === Z);
    await t.p.goBack(); await t.p.waitForFunction(() => /ATS-1234/.test(document.body.innerText)); ok(n + ': Back shows the first', t.posts.at(-1).token === A && !(await t.words()).includes('ATS-5678')); await t.p.goForward(); await t.p.waitForFunction(() => /ATS-5678/.test(document.body.innerText)); ok(n + ': Forward shows the second', true);
    await t.p.evaluate(() => { location.hash = 't=broken'; }); await t.p.waitForSelector('#orderFail:not([hidden])'); words = await t.words(); ok(n + ': a broken link shows no earlier order', !/ATS-/.test(words)); await t.p.reload(); await t.p.waitForSelector('#orderFail:not([hidden])'); ok(n + ': not after a refresh either', !/ATS-\d/.test(await t.words())); await t.end(n);
    // an answer for the first order that comes after the second was opened is dropped
    const late = await open(w, () => 'hold'); await late.go(); await late.p.waitForSelector('.paper--wait'); while (!late.held.length) await late.p.waitForTimeout(20); await late.p.evaluate((z) => { location.hash = 't=' + z; }, Z); while (late.held.length < 2) await late.p.waitForTimeout(20); const [first, second] = late.held; second(two); first(full()); await late.ready(); await late.p.waitForTimeout(300); ok(`${w} a late first answer never shows`, (await late.words()).includes('ATS-5678') && !(await late.words()).includes('ATS-1234')); await late.end(`${w} late first answer`);
  });

  run('hostile', async () => {
    const x = '<img src=x onerror="window.__pwn=1"><script>window.__pwn=1</script>', n = `${w} hostile text`, t = await open(w, () => order({ resume: { text: x + '\n' + x, pdf_base64: null, docx_base64: WORD }, letter: { text: x, pdf_base64: b64('letter.pdf'), docx_base64: null }, letter_status: 'ready', file_names: { resume: { docx: '../../x.html' } } }, { number: x, job_title: x + 'W'.repeat(300), company: x, date: x, expires_at: 7, updated_at: x }));
    await t.go(); await t.ready(); await t.p.waitForTimeout(500); ok(n + ': stays text', await t.p.evaluate(() => !window.__pwn && !document.querySelector('main img') && document.querySelectorAll('main script').length === 7) && (await t.words()).includes('<img src=x'), await t.p.evaluate(() => document.querySelectorAll('main script').length)); ok(n + ': an unsafe file name is not used', await t.p.locator('#orderResume [data-file=docx]').getAttribute('download') === 'Resume.docx', await t.p.locator('#orderResume [data-file=docx]').getAttribute('download')); ok(n + ': a date that is not a date is left out', !(await t.words()).includes('Invalid')); await t.shot('hostile'); await t.end(n);
  });

  run('keyboard', async () => {
    const n = `${w} keyboard`, t = await open(w, () => full(), { motion: 'reduce', signedIn: true }); await t.go(); await t.ready(); await t.p.keyboard.press('Tab'); ok(n + ': first stop is Skip to content', await t.p.evaluate(() => document.activeElement.textContent) === 'Skip to content'); await t.p.keyboard.press('Enter'); await t.p.waitForTimeout(200);
    const stops = []; for (let i = 0; i < 5; i++) { await t.p.keyboard.press('Tab'); stops.push(await t.p.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return e.textContent + (c.outlineStyle === 'solid' && parseFloat(c.outlineWidth) >= 2 ? '' : ' NO RING'); })); }
    ok(n + ': then the four files and the address, each with a ring', stops.join('|') === 'Download PDF (resume)|Download Word (resume)|Download PDF (cover letter)|Download Word (cover letter)|contact@atshack.com', stops);
    await t.p.locator('#orderResume [data-file=pdf]').focus(); const [d] = await Promise.all([t.p.waitForEvent('download'), t.p.keyboard.press('Enter')]); ok(n + ': Enter downloads', d.suggestedFilename() === 'Pat-Example-Resume.pdf');
    ok(n + ': the skip link leaves the order and the address alone', t.posts.length === 1 && t.p.url() === B + '/order.html', [t.posts.length, t.p.url()]); await t.p.reload(); await t.ready(); ok(n + ': refresh after it still works', t.posts.at(-1).token === A); await t.end(n);
  });
}
// the menu bar sits where it sits on /tailor/, signed in or out, and the first painted frame is already the settled one
run('header', async () => {
  const bar = `(()=>[...document.querySelectorAll('.nav2 .logo img,.nav2__links>li,#navAuthLink,.nav2__cta,.nav__menu>summary')].filter((e)=>e.getClientRects().length).map((e)=>{const r=e.getBoundingClientRect();return [e.textContent.trim().slice(0,12),...[r.left,r.top,r.width,r.height].map(Math.round)].join(' ')}).join('|'))()`;
  for (const w of [1440, 1024, 768, 390, 360]) for (const signedIn of [false, true]) {
    const n = `${w} header ${signedIn ? 'signed in' : 'signed out'}`, t = await open(w, () => full(), { signedIn });
    await t.p.addInitScript(`new PerformanceObserver(()=>{window.__first=window.__first||[${bar},!!document.querySelector('#orderFail:not([hidden])'),!!document.querySelector('.foot')]}).observe({type:'paint',buffered:true})`);
    await t.go(''); await t.p.waitForSelector('#orderFail:not([hidden])'); await t.p.waitForTimeout(400); const first = await t.p.evaluate(() => window.__first), here = await t.p.evaluate(bar); ok(n + ': the first frame is the settled page', first && first[0] === here && first[1], [first, here]); ok(n + ': no side scroll', await t.fit());
    if (SHOTS && w === 768) { await t.go(); await t.ready(); await t.shot('ready'); }
    if (SHOTS && w === 1024) { await t.go(); await t.ready(); await t.shot('ready'); }
    await t.end(n); const other = await open(w, () => ({ ok: true }), { signedIn }); await other.p.goto(B + '/tailor/'); await other.p.waitForTimeout(400); const there = await other.p.evaluate(bar); ok(n + ': same places as on /tailor/', here === there, [here, there]);
    // every other page draws with the same reader, from this site (12-31)
    if (w === 1440 && !signedIn) { await other.p.evaluate((pdf) => { const d = document.createElement('div'); d.style.width = '600px'; document.body.append(d); window.ATSPaper.pages(d, { pdf }); }, b64('one-page.pdf')); await other.p.waitForTimeout(300); ok('other pages load the same preview reader from this site', other.seen.some((r) => r.url.endsWith('/assets/vendor/pdfjs-3.11.174/pdf.min.js'))); }
    await other.ctx.close();
  }
});
// the page right after paying (success.html) when the order gives no resume: "Try again" stands only where it can help
run('after paying', async () => {
  const cases = [
    ['the files are gone', 'This resume was already delivered and the original copy is no longer stored. Check your inbox for the file we sent you, or start a new tailor at www.atshack.com.', /couldn’t show your resume/, /Check your inbox for the file we sent you/, false],
    ['the writer failed', 'The resume could not be verified.', /couldn’t finish your resume/, /order is saved, and you won’t be charged again/, true],
    ['not paid yet', 'Payment not completed', /couldn’t confirm a payment/, /isn’t complete yet/, true]];
  for (const w of [390, 1440]) for (const [name, error, title, words, again] of cases) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }), p = await ctx.newPage(), h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' };
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: h }) : /resume-tailor/.test(r.request().url()) ? r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: JSON.stringify({ error }) }) : r.fulfill({ status: 200, headers: h, contentType: 'application/json', body: '{}' }));
    await p.goto(B + '/success.html?session_id=cs_test_abcdefghijkl'); await p.waitForFunction(() => getComputedStyle(document.getElementById('error')).display !== 'none', null, { timeout: 60000 });
    const box = await p.locator('#error').innerText(), shown = await p.locator('#errorCheckBtn').isVisible();
    ok(`${w} after paying, ${name}: heading and words`, title.test(box) && words.test(box), box); ok(`${w} after paying, ${name}: ${again ? '"Try again" is there' : 'no "Try again" and no check button'}`, again ? /Try again/.test(await p.locator('#errorCheckBtn').innerText()) && shown : !/Try again/i.test(box) && !shown, box);
    if (SHOTS) await p.screenshot({ path: join(SHOTS, `${w}_after_${name.replace(/ /g, '_')}.png`) }); await ctx.close();
  }
});
await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close(); site.close();
console.log(`test-order-page: ${count} checks, ${bad} bad`);
process.exit(bad ? 1 : 0);
