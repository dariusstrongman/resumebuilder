// test-api-tab.mjs (12-29): the API tab of the account page never waits without an end and never says the wrong reason.
// The real account.html in a browser, with faked time (page.clock), a fake supabase and a fake fetch. Nothing leaves the machine.
// Run: node scripts/test-api-tab.mjs [path of account-api.js] [--shots DIR]   (needs playwright + chromium)
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
const root = resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const args = process.argv.slice(2), at = args.indexOf('--shots'), shots = at >= 0 ? args.splice(at, 2)[1] : '';
if (shots) mkdirSync(shots, { recursive: true });
const source = readFileSync(args[0] || join(root, 'assets/account-api.js'), 'utf8');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => {
  const path = decodeURIComponent(q.url.split('?')[0]), p = join(root, path);
  if (path === '/assets/account-api.js') { r.writeHead(200, { 'content-type': 'text/javascript' }); return r.end(source); }
  if (!existsSync(p) || statSync(p).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'content-type': types[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p));
});
await new Promise((res) => srv.listen(0, '127.0.0.1', res)); const base = 'http://127.0.0.1:' + srv.address().port;
let fail = 0, passed = 0;
const ok = (c, m, got) => { if (c) { passed++; console.log('pass', m); } else { fail++; console.log('FAIL', m, got === undefined ? '' : JSON.stringify(got)); } };

const require = createRequire(import.meta.url);
const { chromium } = await import('playwright').catch(() => require('playwright'));
const browser = await chromium.launch();

// Runs in the page before anything else. window.T says how the fakes behave; the last item of a list repeats.
function fakes(start) {
  const T = window.T = Object.assign({ session: ['ok'], refresh: ['ok'], api: ['ok'], write: ['ok'], hidden: false, online: true, last4: 'aaaa', hasKey: true, credits: 7 }, start);
  T.calls = []; T.refreshes = 0; T.sessions = 0; T.token = 'tok-1';
  const next = (list) => list.length > 1 ? list.shift() : list[0];
  const later = (ms, v) => new Promise((done) => setTimeout(() => done(v), ms));
  const session = () => ({ data: { session: { access_token: T.token } }, error: null });
  const none = (name, status) => ({ data: { session: null }, error: name ? { name, status, message: name } : null });
  const signIn = (how, good) => how === 'ok' ? Promise.resolve(good()) : how === 'hang' ? new Promise(() => {})
    : how === 'network' ? later(300, none('AuthRetryableFetchError', 0)) : how === 'refused' ? later(100, none('AuthApiError', 400)) : later(how, 0).then(good);
  const rows = new Proxy(function () {}, { get: (_, k) => k === 'then' ? (done) => done({ data: null, count: 0, error: null }) : () => rows, apply: () => rows });
  window.supabase = { createClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: { id: 'u1', email: 'jordan.avery@example.com', user_metadata: {}, identities: [], created_at: '2026-01-01T00:00:00Z' } }, error: null }),
      getSession: () => { T.sessions++; return signIn(next(T.session), session); },
      refreshSession: () => { T.refreshes++; return signIn(next(T.refresh), () => { T.token = 'tok-' + (T.refreshes + 1); return session(); }); },
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } })
    },
    from: () => rows, rpc: () => rows, storage: { from: () => rows }
  }) };
  const account = () => ({ email: 'jordan.avery@example.com', key: T.hasKey ? { prefix: 'ats_live_', last4: T.last4, active: true, created_at: '2026-12-01T12:00:00Z', free_calls_left: 3, credits: T.credits, credits_reserved: 0, can_buy: true, recent: [] } : null,
    packs: [{ pack: 'p5', usd_cents: 500, credits: 20 }], credit_cost: { tailor: 4, grade: 1, cover: 2 } });
  window.fetch = (url, o = {}) => {
    if (!/^https:\/\/api\.atshack\.com\//.test(url)) return Promise.reject(new TypeError('blocked'));
    const method = o.method || 'GET', path = String(url).slice(23), how = next(method === 'GET' ? T.api : T.write);
    T.calls.push({ t: Date.now(), method, path, auth: o.headers.Authorization, hidden: document.hidden });
    const json = (status, body) => ({ ok: status < 400, status, json: async () => { if (body === undefined) throw new SyntaxError('not JSON'); return body; } });
    const good = () => {
      if (method === 'GET') return json(200, account());
      if (path === '/v1/account/code') return json(200, { ok: true });
      T.hasKey = true; T.last4 = 'bbbb'; return json(200, { account: account(), api_key: 'ats_live_FULLKEYbbbb' });
    };
    return new Promise((done, no) => {
      if (o.signal) o.signal.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError')));
      if (!T.online || how === 'network') return setTimeout(() => no(new TypeError('Failed to fetch')), 20);
      if (how === 'hang') return;
      if (typeof how === 'object') return setTimeout(() => done(json(how.status, how.error && { error: { code: how.error } })), 80);
      if (how === 401 || how === 502) return setTimeout(() => done(json(how, how === 401 ? { error: { code: 'login' } } : undefined)), 80);
      setTimeout(() => done(good()), how === 'ok' ? 80 : how);
    });
  };
  Object.defineProperty(document, 'hidden', { get: () => T.hidden });
  Object.defineProperty(document, 'visibilityState', { get: () => T.hidden ? 'hidden' : 'visible' });
  Object.defineProperty(navigator, 'onLine', { get: () => T.online });
  T.hide = (v) => { T.hidden = v; document.dispatchEvent(new Event('visibilitychange')); };
  T.net = (v) => { T.online = v; window.dispatchEvent(new Event(v ? 'online' : 'offline')); };
  if (start.shape) localStorage.setItem('atsDashShape', JSON.stringify({ key: 1 }));
}

async function open(start = {}, width = 1440, scale = 1) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: scale });
  page.log = []; page.loads = 0;
  page.on('console', (m) => page.log.push(m.text())); page.on('pageerror', (e) => page.log.push('ERROR ' + e.message)); page.on('load', () => page.loads++);
  await page.clock.install({ time: new Date('2026-12-29T12:00:00Z') });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.addInitScript(fakes, { shape: start.shape });   // the page itself loads well; the trouble starts below
  await page.goto(base + '/account.html?view=api', { waitUntil: 'load' });
  await page.clock.pauseAt(new Date('2026-12-29T12:01:00Z'));
  // Start the section again from a known moment: everything before it was loading the page itself.
  await page.evaluate((s) => { ATSAccountApi.close(); Object.assign(T, JSON.parse(JSON.stringify(s))); T.calls = []; T.sessions = T.refreshes = 0; T.t0 = Date.now(); ATSAccountApi.open(window.__atsSb, {}); }, start);
  page.go = async (ms) => { for (let left = ms; left > 0; left -= 250) await page.clock.runFor(Math.min(250, left)); };
  page.see = () => page.evaluate(() => {
    const q = (s) => document.querySelector('#apiBody ' + s), txt = (e) => e ? e.textContent.trim() : '';
    return { waiting: !!q('.api-wait'), h: txt(q('h2')), p: txt(q('.api-p')), button: txt(q('#apiRetry')), signIn: !!q('a[href^="/login.html"]'), key: txt(q('.api-keyrow code')), fullKey: txt(q('#apiNewKey')),
      msg: txt(q('#apiMsg')), note: txt(document.getElementById('apiNote')), calls: T.calls.length, gets: T.calls.filter((c) => c.method === 'GET').length, seconds: (Date.now() - T.t0) / 1000 };
  });
  page.until = async (test, max) => { let s; for (let t = 0; t <= max; t += 250) { s = await page.see(); if (test(s)) return s; await page.go(250); } return s; };
  page.shot = async (name) => { if (shots) await page.screenshot({ path: join(shots, name + '-' + width + '.png') }); };
  return page;
}
const settled = (s) => !s.waiting, details = (s) => /aaaa|bbbb/.test(s.key);
const act = (page, sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
const WORDS = { offline: 'You are offline', down: 'Our API is not answering', signin: 'We could not check your sign-in', login: 'Sign in again' };
const says = (s, kind) => s.h === WORDS[kind] && (kind === 'login' ? s.signIn && !s.button : !!s.button && !s.signIn);
async function check(name, start, run) {
  const page = await open(start);
  try {
    await run(page, (c, m, got) => ok(c, name + ': ' + m, got));
    const leaks = await page.evaluate(() => /tok-\d|FULLKEY/.test(location.href + JSON.stringify(localStorage) + JSON.stringify(sessionStorage)));
    ok(!leaks && !page.log.some((l) => /tok-\d|FULLKEY|ERROR/.test(l)), name + ': no token or key in the console, address or storage, no page error', page.log.filter((l) => /ERROR|tok-/.test(l)));
  } catch (e) { ok(false, name + ': ran to the end', String(e.message).split('\n')[0]); }
  await page.close();
}

await check('hung getSession', { session: ['hang'] }, async (p, t) => {
  let s = await p.until(settled, 12000);
  t(says(s, 'signin') && s.seconds <= 10.5, 'a message with a button within 10 s', s);
  await p.shot('signin-hung');
  await p.evaluate(() => { T.session = ['ok']; }); await act(p, '#apiRetry');
  s = await p.until(details, 3000); t(details(s), 'the button loads the details', s);
});
await check('getSession hung for good', { session: ['hang'] }, async (p, t) => {
  await p.until(settled, 12000); await act(p, '#apiRetry');
  const s = await p.until(settled, 12000); t(s.button === 'Reload the page', 'the second time the button reloads the page', s);
  const before = p.loads; await act(p, '#apiRetry'); await p.waitForEvent('load', { timeout: 5000 }).catch(() => {});
  t(p.loads === before + 1 && /#api$/.test(p.url()), 'it reloads, still on the API tab', p.url());
});
await check('hung refresh', { api: [401], refresh: ['hang'] }, async (p, t) => {
  const s = await p.until(settled, 12000); t(says(s, 'signin') && s.seconds <= 10.5, 'not called expired, within 10 s', s);
});
await check('refresh fails on the network', { api: [401], refresh: ['network'] }, async (p, t) => {
  const s = await p.until(settled, 12000); t(says(s, 'signin') && s.seconds <= 10.5 && s.calls <= 3, 'not called expired', s);
});
await check('getSession fails on the network', { session: ['network'] }, async (p, t) => {
  const s = await p.until(settled, 12000); t(says(s, 'signin') && s.calls === 0, 'not called expired', s);
});
await check('sign-in refused', { session: ['refused'] }, async (p, t) => {
  const s = await p.until(settled, 12000); t(says(s, 'login') && s.seconds < 2, 'says Sign in again at once', s); await p.shot('expired');
});
await check('401 then success', { api: [401, 'ok'] }, async (p, t) => {
  const s = await p.until(details, 12000); const c = await p.evaluate(() => T.calls.map((x) => x.auth));
  t(details(s) && s.calls === 2 && c[1] === 'Bearer tok-2', 'refreshes once and shows the details', c);
});
await check('401 twice', { api: [401] }, async (p, t) => {
  const s = await p.until(settled, 12000); t(says(s, 'login') && s.calls === 2, 'says Sign in again after 2 calls', s);
});
await check('502s', { api: [502] }, async (p, t) => {
  let s = await p.until(settled, 80000); t(says(s, 'down') && s.seconds <= 10.5, 'a message with a button within 10 s', s);
  const c = await p.evaluate(() => T.calls.map((x) => x.t)); const gaps = c.slice(1).map((x, i) => x - c[i]);
  t(c.length === 3 && gaps[1] > gaps[0], '3 calls with growing pauses', { calls: c.length, gaps: gaps.slice(0, 4) }); await p.shot('down');
  await p.go(60000); s = await p.see(); t(s.calls === 3, 'then no more calls', s.calls);
  await p.evaluate(() => { T.hide(true); T.hide(false); }); await p.go(1000); await p.evaluate(() => { T.api = ['ok']; });
  s = await p.until(details, 12000); t(details(s), 'loads by itself when the tab is looked at again', s);
});
await check('hung API', { api: ['hang'] }, async (p, t) => {
  const s = await p.until(settled, 80000); t(says(s, 'down') && s.seconds <= 10.5, 'a message with a button within 10 s', s);
});
await check('offline', { online: false }, async (p, t) => {
  let s = await p.until(settled, 80000); t(says(s, 'offline') && s.seconds <= 3.5, 'says offline within 3 s', s); await p.shot('offline');
  const before = s.calls; await p.go(30000); s = await p.see(); t(s.calls === before, 'no calls while offline', s.calls);
  await p.evaluate(() => T.net(true)); s = await p.until(details, 3000);
  t(details(s) && s.calls === before + 1, 'one call by itself when the network is back', s);
});
await check('slow but fine', { api: [8000] }, async (p, t) => {
  await p.go(4000); const mid = await p.see(); await p.shot('loading');
  const s = await p.until(settled, 12000); t(mid.waiting && details(s) && s.calls === 1, 'keeps the skeleton, then the details from 1 call', s); await p.shot('details');
});
await check('tab hidden', { api: [502] }, async (p, t) => {
  await p.go(500); await p.evaluate(() => T.hide(true)); await p.go(60000);
  let s = await p.see(); t(s.calls === 1, 'no new try while hidden', s.calls);
  await p.evaluate(() => { T.api = ['ok']; T.hide(false); T.net(true); }); s = await p.until(details, 3000);
  t(details(s) && s.calls === 2, 'one call when it is visible again', s);
});
await check('opened in a hidden tab', { hidden: true }, async (p, t) => {
  await p.go(20000); let s = await p.see(); t(s.calls === 0 && s.waiting, 'no call', s);
  await p.evaluate(() => T.hide(false)); s = await p.until(details, 3000); t(details(s) && s.calls === 1, 'loads when looked at', s);
});
await check('quick tab switching', { session: [1000], api: [502] }, async (p, t) => {
  for (let i = 0; i < 5; i++) { await act(p, '#tabPlan'); await p.go(100); await act(p, '#tabApi'); await p.go(100); }
  await p.go(500); await act(p, '#tabPlan'); await p.go(60000);
  let s = await p.see(); t(s.calls === 0, 'nothing keeps asking after the tab is left', s.calls);
  await p.evaluate(() => { T.api = ['ok']; }); await act(p, '#tabApi'); s = await p.until(details, 4000); t(details(s) && s.calls === 1, 'back on the tab: 1 call, the details', s);
});

const toCode = async (p, create) => {
  await p.until(settled, 3000);
  if (create) await act(p, '#apiCreate'); else { await act(p, '#apiReplace'); await act(p, '#apiReplaceGo'); }
  await p.until(() => false, 500); await p.fill('#apiCode', '12345678');
};
for (const create of [true, false]) await check(create ? 'key creation times out' : 'key replacement times out', { hasKey: !create }, async (p, t) => {
  await toCode(p, create); await p.evaluate(() => { T.write = ['hang']; T.calls = []; }); await act(p, '#apiCodeForm button[type=submit]');
  await p.go(90000); const s = await p.see(); const w = await p.evaluate(() => T.calls.filter((c) => c.method === 'POST').length);
  t(w === 1 && /lost the connection/.test(s.note) && !s.waiting && !s.fullKey, 'sent once, then the account is read again', { w, s });
});
await check('key creation answered with 401', { hasKey: false }, async (p, t) => {
  await toCode(p, true); await p.evaluate(() => { T.write = [401, 'ok']; T.calls = []; }); await act(p, '#apiCodeForm button[type=submit]');
  await p.go(3000); let s = await p.see(); t(s.calls === 1 && /Press the button again/.test(s.msg), 'not repeated by itself', s);
  await act(p, '#apiCodeForm button[type=submit]'); await p.go(1000); s = await p.see(); t(/FULLKEYbbbb/.test(s.fullKey) && s.calls === 2, 'pressing again makes the key', s);
});
await check('replacing while the first key is on show', { hasKey: false }, async (p, t) => {
  await toCode(p, true); await act(p, '#apiCodeForm button[type=submit]'); await p.go(500);
  await act(p, '#apiReplace'); await act(p, '#apiReplaceGo'); await p.go(500); await p.fill('#apiCode', '12345678');
  await p.evaluate(() => { T.write = ['hang']; }); await act(p, '#apiCodeForm button[type=submit]'); await p.go(500);
  await act(p, '#tabPlan'); await act(p, '#tabApi'); await p.go(1000);
  const s = await p.see(); t(!s.fullKey, 'the first key is not shown as if it were new', s);
});
await check('a wrong code on replace', { hasKey: false }, async (p, t) => {
  await toCode(p, true); await act(p, '#apiCodeForm button[type=submit]'); await p.go(500);
  await act(p, '#apiReplace'); await act(p, '#apiReplaceGo'); await p.go(500); await p.fill('#apiCode', '12345678');
  await p.evaluate(() => { T.write = [{ status: 400, error: 'wrong_code' }]; }); await act(p, '#apiCodeForm button[type=submit]'); await p.go(500);
  const m = await p.see(); await act(p, '#apiCancel'); const s = await p.see();
  t(/not right/.test(m.msg) && /FULLKEYbbbb/.test(s.fullKey), 'the key that still works is still there', { m: m.msg, s });
});
await check('new key arrives after switching tabs', { hasKey: false }, async (p, t) => {
  await toCode(p, true); await p.evaluate(() => { T.write = [3000]; }); await act(p, '#apiCodeForm button[type=submit]'); await p.go(500);
  await act(p, '#tabPlan'); await act(p, '#tabApi'); await p.go(4000);
  const s = await p.see(); t(/FULLKEYbbbb/.test(s.fullKey), 'the key that is shown once is shown', s);
});
await check('after paying, the API is down', {}, async (p, t) => {
  await p.evaluate(() => { ATSAccountApi.close(); T.calls = []; ATSAccountApi.open(window.__atsSb, { paid: true }); });
  await p.until(details, 3000); await p.evaluate(() => { T.calls = []; T.api = [502]; }); await p.go(400000);
  const s = await p.see(); t(s.calls === 3 && /email contact@atshack.com/.test(s.note), 'looks 3 times, then says what to do', s);
});

// Nothing may move when the message takes the place of the skeleton, or when the skeleton comes back.
for (const width of [390, 1440]) for (const shape of [false, true]) {
  const p = await open({ api: [502], shape }, width, shots ? 2 : 1), name = `${width} wide, ${shape ? 'with' : 'no'} key last time: `;
  const box = () => p.evaluate(() => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); };
    return JSON.stringify([r('#apiBody'), r('#apiBody .account-section'), r('.dash-foot'), document.documentElement.scrollHeight]); });
  await p.go(500); const a = await box(); await p.shot('skeleton' + (shape ? '-key' : ''));
  await p.until(settled, 80000); const b = await box(); await p.shot('message' + (shape ? '-key' : ''));
  ok(a === b, name + 'nothing moves when the message appears', { a, b });
  await act(p, '#apiRetry'); await p.go(250); const c = await box(); ok(a === c, name + 'nothing moves on Try again', { a, c });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth); ok(wide <= width, name + 'no sideways scroll', wide);
  await p.close();
}
if (shots) for (const [name, start] of [['signin', { session: ['hang'] }], ['expired', { session: ['refused'] }], ['offline', { online: false }], ['down', { api: [502] }], ['details', {}]]) for (const width of [390, 1440]) {
  const p = await open(start, width, 2); await p.until(settled, 12000); await p.shot('state-' + name); await p.close();
}
await browser.close(); srv.close();
console.log(fail ? `FAILED ${fail}, passed ${passed}` : `api-tab checks pass (${passed})`); process.exit(fail ? 1 : 0);
