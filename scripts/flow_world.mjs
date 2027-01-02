// dashboard_world.mjs: a copy of the site with an invented account behind it, and one small browser driver for Chromium and WebKit.
// Used by scripts/test-dashboard.mjs. Nothing leaves this computer: the Supabase library, the order server and every outside address are answered here.
// The mock keeps each table's rows on this side, filters them by the signed-in person like the real row rules do, and enforces the status rule of
// migrations/applications.sql, so a write the real table would refuse is refused here too. columns: true is the table after proposed.sql;
// everyone: true serves assets/jobs.js with its switch the other way.
import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pdfOf } from './invented_pdf.mjs';
process.env.TZ = 'America/Chicago';   // the browsers run in the same zone, so “today” is the same day on both sides
export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
// nothing leaves this computer: a page may load and ask only here. The Chromium driver refuses outside addresses too, the WebKit one cannot.
const HERE = "default-src 'self' 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' data: blob:; form-action 'self'";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// the page's side of the mock: the same calls supabase-js has, sent to /__db
function client() {
  const post = async (body) => { const r = await fetch('/__db', { method: 'POST', body: JSON.stringify(body) }); const a = await r.json(); if (a.drop) return { data: null, count: null, error: { message: 'TypeError: Failed to fetch' } }; return a; };
  const out = () => { try { return !!window.__canLeave && !!localStorage.getItem('demo:out'); } catch (e) { return false; } }, user = async () => out() ? { user: null } : post({ auth: 'user' });      // demo_all.mjs: who signed out is out until they sign in again
  const from = (table) => {
    const q = { table, act: 'select', f: [], order: [] };
    const api = {
      then: (ok, no) => post(q).then(ok, no),
      select(cols, o) { q.cols = cols; if (o) q.opt = o; q.ret = true; return api; }, insert(v) { q.act = 'insert'; q.v = v; return api; }, update(v) { q.act = 'update'; q.v = v; return api; }, upsert(v) { q.act = 'upsert'; q.v = v; return api; }, delete() { q.act = 'delete'; return api; },
      order(c, o) { q.order.push([c, !!(o && o.ascending)]); return api; }, limit(n) { q.limit = n; return api; }, range(a, b) { q.range = [a, b]; return api; }, single() { q.one = 1; return api; }, maybeSingle() { q.one = 1; return api; }, not(c, op, v) { q.f.push(['not', c, op, v]); return api; }
    };
    for (const k of ['eq', 'neq', 'gt', 'gte', 'in', 'like']) api[k] = (c, v) => { q.f.push([k, c, v]); return api; };
    return api;
  };
  window.supabase = { createClient: () => ({ from, rpc: (rpc, args) => post({ rpc, args }), storage: { from: () => ({}) }, auth: {
    getUser: async () => { const a = await user(); return a.error ? { data: { user: null }, error: { name: 'AuthRetryableFetchError', message: 'x' } } : { data: { user: a.user } }; },
    getSession: async () => { const a = await user(); return { data: { session: a.user ? { access_token: window.__who || 'invented', user: a.user } : null } }; },
    updateUser: async (v) => post({ auth: 'update', v }), refreshSession: async () => { const a = await user(); return { data: { session: a.user ? { access_token: 'invented', user: a.user } : null }, error: null }; }, signInWithPassword: async () => { const a = await user(); return { data: { user: a.user, session: { access_token: 'invented', user: a.user } }, error: null }; }, onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async (o) => { if (o && o.scope === 'others') return post({ auth: 'others' }); localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token'); if (window.__canLeave) localStorage.setItem('demo:out', '1'); return {}; }
  } }) };
  const real = window.fetch;
  window.fetch = (u, o) => String(u).includes('.supabase.co/rest/v1/') ? real('/__rest/' + String(u).split('/rest/v1/')[1], o) : String(u).includes('/webhook/health') ? real('/__health', o) : String(u).includes('n8n.') ? real('/__order?to=' + encodeURIComponent(String(u).split('/webhook/')[1] || ''), o) : String(u).startsWith('https://api.atshack.com/v1/') ? real('/__v1/' + String(u).slice(27), o) : String(u) === 'https://api.atshack.com/job-feed' ? real('/__feed', o) : String(u).startsWith('https://api.atshack.com/apply/') ? real('/__apply/' + String(u).slice(30), o) : real(u, o);
  try { if (out()) localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token'); else localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'invented', user: { id: window.__uid, app_metadata: window.__marks || {}, ...(window.__mail || {}) } })); } catch (e) {}
  window.__cls = 0; window.__errs = [];
  addEventListener('error', (e) => window.__errs.push(e.message)); addEventListener('unhandledrejection', (e) => window.__errs.push('promise: ' + (e.reason && e.reason.message || e.reason)));
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__cls += e.value; if (e.value > .01) (window.__clsWhat = window.__clsWhat || []).push(+e.value.toFixed(3) + ' ' + (e.sources || []).map((s) => (s.node && (s.node.id || s.node.className || s.node.nodeName) || 'gone') + ' ' + Math.round(s.previousRect.top) + '>' + Math.round(s.currentRect.top)).join(', ')); })).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
}

export async function world(seed = {}) {
  const w = { user: { id: 'u-1', email: 'riley@example.com', user_metadata: {} }, t: { profiles: [], subscriptions: [], resumes: [], resumego_sessions: [], resumego_packs: [], applications: [], ...seed.t }, fail: null, delay: null, log: [], clock: 0, ...seed };
  delete w.seed; w.t = { profiles: [], subscriptions: [], resumes: [], own_resumes: [], did_this: [], resumego_sessions: [], resumego_packs: [], applications: [], ...seed.t };
  const stamp = () => new Date(Date.now() + ++w.clock).toISOString();
  function db(q) {
    const mine = (r) => (q.table === 'profiles' ? r.id : r.user_id) === w.user.id;
    const get = (r, c) => c.split('->').reduce((o, k) => (o == null ? o : o[k.replace(/^>/, '')]), r);
    const hit = (r) => mine(r) && q.f.every(([k, c, v, x]) => { const a = get(r, c); return k === 'eq' ? a === v : k === 'neq' ? a != null && a !== v : k === 'gt' ? a > v : k === 'gte' ? a >= v : k === 'in' ? v.includes(a) : k === 'like' ? String(a || '').startsWith(v.replace('%', '')) : !(v === 'is' && a == x); });
    const NEW = ['posting_text', 'interview_at', 'closed_reason', 'thanked_on'], unknown = q.table === 'applications' && !w.columns && NEW.some((c) => (q.cols || '').includes(c) || [].concat(q.v || []).some((v) => c in v));
    if (unknown) return { data: null, count: null, error: { code: '42703', message: 'column does not exist' } };
    if (q.table === 'applications' && w.columns) for (const r of w.t.applications.concat(q.act === 'insert' ? q.v : [])) for (const c of NEW) if (!(c in r)) r[c] = null;
    const T = w.t[q.table], bad = (r) => (q.table === 'applications' && !['applied', 'interview', 'offer', 'rejected', 'ghosted', 'withdrawn'].concat(w.columns ? ['saved', 'closed'] : []).includes(r.status) ? { code: '23514', message: 'violates check constraint' } : r.applied_at === null ? { code: '23502', message: 'null value' } : !mine(r) ? { code: '42501', message: 'row-level security' } : null);
    const cols = (r) => { if (!q.cols || q.cols === '*') return { ...r }; const o = {}; q.cols.split(',').map((c) => c.trim()).forEach((c) => { const [as, src] = c.includes(':') ? c.split(':') : [c, c]; o[as] = get(r, src) ?? null; }); return o; };
    let out;
    if (q.act === 'select') {
      out = T.filter(hit); q.order.slice().reverse().forEach(([c, up]) => out.sort((a, b) => String(a[c]).localeCompare(String(b[c])) * (up ? 1 : -1)));
      const count = out.length; if (q.range) out = out.slice(q.range[0], q.range[1] + 1); if (q.limit) out = out.slice(0, q.limit);
      out = out.map(cols); return { data: q.opt?.head ? null : q.one ? out[0] || null : out, count: q.opt?.count ? count : null, error: null };
    }
    // migrations/applications_free.sql: without Pro no new day to follow up is set, the rest of the row is saved
    if (q.table === 'applications' && w.reminderRule && !w.t.subscriptions.filter(mine).slice(-1).some((s) => /^pro_(monthly|yearly)$/.test(s.plan) && s.status === 'active')) for (const v of [].concat(q.v || [])) if (v.follow_up_at) { if (q.act === 'insert') v.follow_up_at = null; else delete v.follow_up_at; }
    if (q.act === 'insert') { out = [].concat(q.v).map((r) => ({ id: w.ids ? w.ids() : 'n-' + ++w.clock, created_at: stamp(), updated_at: stamp(), ...r })); for (const r of out) { const e = bad(r) || (T.some((x) => x.id === r.id || q.table === 'own_resumes' && x.user_id === r.user_id || q.table === 'did_this' && x.user_id === r.user_id && x.thing.toLowerCase() === r.thing.toLowerCase()) && { code: '23505', message: 'duplicate key' }); if (e) return { data: null, error: e }; } T.push(...out); }
    if (q.act === 'upsert') { let r = T.find((x) => x.id === q.v.id); if (r) Object.assign(r, q.v); else T.push(r = { ...q.v }); out = [r]; }
    if (q.act === 'update') { out = T.filter(hit); for (const r of out) { const e = bad({ ...r, ...q.v }); if (e) return { data: null, error: e }; } out.forEach((r) => Object.assign(r, q.v)); }
    if (q.act === 'delete') { out = T.filter(hit); w.t[q.table] = T.filter((r) => !out.includes(r)); }
    out = out.map(cols); return { data: !q.ret ? null : q.one ? out[0] || null : out, error: null };
  }
  // a page that closes in the middle of a request is no fault of the test: only that answer is dropped
  const server = createServer((q, s) => answer(q, s).catch((e) => { if (e.code !== 'ECONNRESET') throw e; s.destroy(); }));
  async function answer(q, s) {
    const path = decodeURIComponent(q.url.split('?')[0]), send = (type, body, code = 200, more = {}) => { s.writeHead(code, { ...more, 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Security-Policy': HERE }); s.end(body); };
    if (typeof w.page === 'function') { const a = await w.page(path, q); if (a) { if (a.to) { s.writeHead(302, { location: a.to, 'cache-control': 'no-store' }); return s.end(); } return send(a.type || TYPES['.html'], a.body); } }      // the demo's own pages (scripts/demo_all.mjs)
    if (path === '/__db' || path === '/__order') {
      let raw = ''; for await (const c of q) raw += c; const body = JSON.parse(raw || '{}'); w.log.push({ path, ...body });
      if (path === '/__order' && w.delay && w.delay(body)) await wait(w.delay(body));
      if (path === '/__order' && w.fail && w.fail(body)) return send('application/json', JSON.stringify({ error: 'busy' }), 500);
      if (path === '/__order' && w.order) { const a = await w.order(body, new URL(q.url, 'http://x').searchParams.get('to')); return send('application/json', JSON.stringify(a.body), a.status || 200); }
      if (path === '/__order') { if (body.mode === 'grade') return send('application/json', JSON.stringify({ score: 71, grade: 'C', summary: 'Clear.', issues: [] })); const r = w.t.resumes.find((x) => x.id === body.resume_id && x.user_id === (w.user || { id: 'u-1' }).id); if (r && body.contact_email && w.contact) { const c = w.contact(r, body.contact_email); if (c.error) return send('application/json', JSON.stringify(c)); r = { ...r, tailored_resume_text: c.text, cover_letter_text: c.letter, ...(c.not ? {} : { contact_email: body.contact_email }) }; }  /* a copy for one application (scripts/job_feed/mail_stub.mjs) */ const pdf = (r ? w.pdf ? w.pdf(r) : pdfOf(r.tailored_resume_text) : readFileSync(join(ROOT, 'tests/papers/one-page.pdf'))).toString('base64');  /* the file shows this very person's words */ return send('application/json', JSON.stringify(r ? { ...r, resume_text: r.tailored_resume_text, ...(w.noPdf || { resume_pdf_base64: pdf }), resume_docx_base64: 'UEsDBA==', ...(r.cover_letter_text && !w.noLetter ? { cover_pdf_base64: pdfOf(r.cover_letter_text).toString('base64'), cover_docx_base64: 'UEsDBA==' } : {}) } : { ok: true })); }
      const d = w.delay && w.delay(body); if (d) await wait(d);
      if (w.fail && w.fail(body)) return send('application/json', JSON.stringify(body.auth === 'user' ? { error: 1 } : { drop: 1 }));
      if (body.rpc) { (w.counted = w.counted || []).push(body); return send('application/json', JSON.stringify({ data: null, error: null })); }
      if (body.auth === 'user') return send('application/json', JSON.stringify({ user: w.user }));
      if (body.auth === 'others') return send('application/json', JSON.stringify({ error: null }));
      if (body.auth === 'update') { w.user.user_metadata = { ...w.user.user_metadata, ...body.v.data }; return send('application/json', JSON.stringify({ data: { user: w.user }, error: null })); }
      if (w.refuse && w.refuse(body)) return send('application/json', JSON.stringify({ data: null, count: null, error: { message: w.refuse(body) } }));      // e.g. 'Error: signed-out', what assets/member-fetch.js makes of a sign-in that ran out
      if (w.expired && w.expired(body)) return send('application/json', JSON.stringify(body.act === 'insert' ? { data: null, error: { code: '42501', message: 'row-level security' } } : { data: body.one ? null : [], count: null, error: null }));   // the sign-in ran out: the row rule matches nothing, and that is no error
      if (w.lost && w.lost(body)) { db(body); return send('application/json', JSON.stringify({ drop: 1 })); }      // it was done, only the answer got lost
      return send('application/json', JSON.stringify(db(body)));
    }
    if (path.startsWith('/__apply/')) {   // our apply server: w.apply(method, path, body) -> { status, body } or { pdf } or { html }
      let raw = ''; for await (const c of q) raw += c; const a = w.apply ? await w.apply(q.method, decodeURIComponent(path.slice(9)) + (q.url.includes('?') ? '?' + q.url.split('?')[1] : ''), raw ? JSON.parse(raw) : undefined) : { status: 404, body: {} }; if (a.pdf) return send('application/pdf', a.pdf); if (a.file) return send(a.type, a.file); if (a.html) return send('text/html', a.html); return send('application/json', JSON.stringify(a.body), a.status);
    }
    if (path.startsWith('/__v1/')) {      // the API for developers: w.api(method, path, body) -> { status, body }; without it it is not there
      let raw = ''; for await (const c of q) raw += c; const a = w.api ? await w.api(q.method, path.slice(6), raw ? JSON.parse(raw) : undefined) : { status: 500, body: { error: { code: 'down' } } }; w.log.push({ path, method: q.method }); return send('application/json', JSON.stringify(a.body), a.status || 200);
    }
    if (path === '/__feed') {   // "Jobs for you": w.feed answers like the server function; without it the function is simply not there
      let raw = ''; for await (const c of q) raw += c; const said = JSON.parse(raw || '{}'); w.asked = (w.asked || []).concat({ ...said, bearer: q.headers.authorization || '' }); const a = w.feed ? await w.feed(said, w) : null; if (a && a.cut) return q.socket.destroy(); return send('application/json', JSON.stringify(a ? a.body : { code: 'NOT_FOUND' }), a ? a.status : 404, a && a.headers);
    }
    if (path === '/__links') {   // the job link reader: w.links(link, bearer) -> { status, body }, or a promise of it; the switch in assets/read-link.js is on only then
      let raw = ''; for await (const c of q) raw += c; const a = await w.links(JSON.parse(raw).link, q.headers.authorization || ''); if (a.cut) return q.socket.destroy(); return send('application/json', JSON.stringify(a.body), a.status || 200);
    }
    if (path === '/__health') return send('application/json', JSON.stringify(w.resting ? { ok: true, resting: true, message: w.resting } : { ok: true }));
    if (path === '/__mammoth.js') return send(TYPES['.js'], w.mammoth = w.mammoth || existsSync(join(ROOT, 'scripts/demo_mammoth.js')) && readFileSync(join(ROOT, 'scripts/demo_mammoth.js'), 'utf8') || await (await fetch('https://unpkg.com/mammoth@1.8.0/mammoth.browser.min.js')).text());      // w.readers: the two libraries that read a resume file, from here; only the public library itself is fetched
    if (w.readers && /\/(app|tailor-resume-file|file-reader)\.js$/.test(path)) return send(TYPES['.js'], readFileSync(join(ROOT, normalize(path)), 'utf8').replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/pdf\.js\/3\.11\.174\//g, '/assets/vendor/pdfjs-3.11.174/').replace(/https:\/\/unpkg\.com\/mammoth@1\.8\.0\/mammoth\.browser\.min\.js/g, '/__mammoth.js'));
    if (path === '/__blank') return send('text/html', '<!doctype html><title>blank</title>');
    let f = join(ROOT, normalize(path)); if (/[\\/]$/.test(f)) f += 'index.html'; if (!existsSync(f)) return send('text/plain', 'no', 404);
    if (path === '/assets/read-link.js') return send(TYPES['.js'], w.links ? readFileSync(f, 'utf8').replace('https://api.atshack.com/job-feed', '/__links') : readFileSync(f, 'utf8').replace('var ON = true;', 'var ON = false;'));
    if (!f.endsWith('.html')) return send(TYPES[extname(f)] || 'application/octet-stream', readFileSync(f));
    send(TYPES['.html'], readFileSync(f, 'utf8').replace('<head>', () => '<head>' + (w.inject || '')).replace(/<script[^>]*src="https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase[^>]*><\/script>/g, `<script>window.__uid = ${JSON.stringify(w.user && w.user.id)};window.__marks = ${JSON.stringify(w.user && w.user.app_metadata || {})};window.__mail = ${JSON.stringify(w.mail && w.user ? { email: w.user.email, user_metadata: w.user.user_metadata, created_at: w.user.created_at } : {})};(${client})()</script>`).replace(/<script[^>]*src="https:\/\/[^>]*><\/script>/g, '').replace(/https:\/\/www\.googletagmanager[^"']*/g, ''));
  }
  await new Promise((r) => server.listen(w.port || 0, '127.0.0.1', r));
  w.url = 'http://127.0.0.1:' + server.address().port; w.close = () => { server.closeAllConnections(); server.close(); };
  return w;
}

// ---- one driver, two engines. tab: go, js, click, type, key, shot, until, close
const KEY = { Enter: '\uE007', Escape: '\uE00C', Tab: '\uE004', Space: ' ', ArrowDown: '\uE015', ArrowUp: '\uE013', ArrowRight: '\uE014', ArrowLeft: '\uE012', Backspace: '\uE003', Home: '\uE011', End: '\uE010' };
export async function engine(name, lane = +process.env.WEBKIT_LANE || 0) {   // lane (WEBKIT_LANE: several test runs side by side): WebKitGTK runs one window per driver, so each lane has its own screen and port
  if (process.env.DASH_LANE) lane = +process.env.DASH_LANE * 10 + lane % 10;      // scripts/test-dash-all.mjs gives each of its processes ten of its own
  const { chromium, webkit } = createRequire(import.meta.url)('playwright'), own = name === 'webkit' ? webkit : chromium;
  if (existsSync(own.executablePath())) return viaPlaywright(own);
  if (name === 'webkit' && existsSync('/usr/bin/WebKitWebDriver')) return viaDriver(lane);   // WebKitGTK: apt install webkit2gtk-driver xvfb
  throw new Error(name + ' is not installed here');
}
const shared = (t) => Object.assign(t, {
  async until(code, ms = 6000) { const end = Date.now() + ms; for (;;) { let v; try { v = await t.js(code); } catch (e) { v = false; } if (v) return v; if (Date.now() > end) throw new Error('never true: ' + code.slice(0, 200)); await wait(40); } },
  async ready() { await t.until("document.getElementById('dashboard') && !document.getElementById('dashboard').classList.contains('is-loading')"); await wait(80); },
  text: (sel) => t.js(`(document.querySelector(${JSON.stringify(sel)}) || {}).innerText || ''`),
  seen: (sel) => t.js(`!!(document.querySelector(${JSON.stringify(sel)}) || { getClientRects: () => [] }).getClientRects().length`)
});
async function viaPlaywright(type) {
  const b = await type.launch();
  return { name: type.name() + ' ' + b.version(), close: () => b.close(), async tab(width) {
    const c = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, isMobile: width < 600, timezoneId: 'America/Chicago', deviceScaleFactor: 2 }), p = await c.newPage();
    await c.route('**/*', (r) => (/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.request().url()) ? r.continue() : r.abort()));
    return shared({ width, calm: () => p.emulateMedia({ reducedMotion: 'reduce' }), slow: async (x) => (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: x }), go: (u) => p.goto(u), reload: () => p.reload(), hover: (s) => p.locator(s).first().hover({ timeout: 6000 }), press: async (s) => { const r = await p.locator(s).first().boundingBox(); await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2); }, js: (code) => p.evaluate(code), click: (s) => (width < 600 ? p.locator(s).first().tap({ timeout: 6000 }) : p.locator(s).first().click({ timeout: 6000 })), type: async (s, v) => { await p.locator(s).first().fill(v); }, pick: (s, v) => p.locator(s).first().selectOption(v), key: (k) => p.keyboard.press(k), shot: (f, full) => p.screenshot({ path: f, fullPage: !!full }), close: () => c.close() });
  } };
}
async function viaDriver(lane) {
  // the test browser's own toolbar would keep the window wider than a phone: its buttons are drawn small, the page is untouched
  const home = mkdtempSync(join(tmpdir(), 'dash-webkit-')); mkdirSync(join(home, 'gtk-3.0')); writeFileSync(join(home, 'gtk-3.0/gtk.css'), 'headerbar *,toolbar *,box>button,entry{min-width:0;padding:0;margin:0;border:0;-gtk-icon-transform:none} image{-gtk-icon-size:4px} headerbar image,toolbar image,entry image{opacity:0;-gtk-icon-source:none}');
  const screen = ':' + (90 + lane), port = 5100 + lane;      // from 5100: Node's fetch refuses 5060 and 5061
  const env = { ...process.env, DISPLAY: screen, XDG_CONFIG_HOME: home, TZ: 'America/Chicago', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '1', LIBGL_ALWAYS_SOFTWARE: '1' };
  const x = spawn('Xvfb', [screen, '-screen', '0', '1600x1200x24'], { stdio: 'ignore' }), d = spawn('WebKitWebDriver', ['--port=' + port], { env, stdio: 'ignore' }), at = 'http://127.0.0.1:' + port;
  const call = async (m, p, body) => { const r = await fetch(at + p, { method: m, body: body && JSON.stringify(body) }), v = (await r.json()).value; if (v && v.error) throw new Error(v.error + ': ' + v.message); return v; };
  for (let i = 0; ; i++) { try { await call('GET', '/status'); break; } catch (e) { if (i > 60) throw e; await wait(100); } }
  return { name: 'WebKitGTK', close: () => { d.kill(); x.kill(); rmSync(home, { recursive: true, force: true }); }, async tab(width) {
    const made = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }), S = '/session/' + made.sessionId, tall = width < 600 ? 844 : 900;
    const send = (run, args) => call('POST', S + '/execute/async', { script: `const done = arguments[arguments.length - 1]; Promise.resolve().then(() => (${run})).then((v) => done({ v: v === undefined ? null : v }), (e) => done({ e: String(e) }));`, args });
    // a page whose own script policy forbids eval (the Builder) gets the words as part of the script itself; there they must be one expression
    const js = async (code) => { let v = await send('eval(arguments[0])', [code]); if (v.e && /^EvalError/.test(v.e)) v = await send(code.replace(/;\s*$/, ''), []); if (v.e) throw new Error(v.e); return v.v; };
    await call('POST', S + '/timeouts', { script: 20000 });
    let bw = width, bh = tall; for (let i = 0; i < 4; i++) { await call('POST', S + '/window/rect', { width: bw, height: bh }); await wait(120); const [iw, ih] = await js('[innerWidth, innerHeight]'); if (iw === width && ih === tall) break; bw += width - iw; bh += tall - ih; }
    const el = async (s) => { for (let i = 0; ; i++) { try { return Object.values(await call('POST', S + '/element', { using: 'css selector', value: s }))[0]; } catch (e) { if (i > 40) throw e; await wait(100); } } };
    const mid = (s) => js(`(() => { const e = document.querySelector(${JSON.stringify(s)}); e.scrollIntoView({ block: 'center', behavior: 'instant' }); })()`);
    const t = shared({ width, js, go: (u) => call('POST', S + '/url', { url: u }), reload: () => call('POST', S + '/refresh', {}), async click(s) { for (let i = 0; ; i++) { const e = await el(s); await mid(s); try { return await call('POST', `${S}/element/${e}/click`, {}); } catch (x) { if (i > 3 || !/not interactable|stale/.test(x.message)) throw x; await wait(200); } } },      // drawn anew between looking and pressing: look again
      async type(s, v) { const e = await el(s); await mid(s); await js(`(() => { const e = document.querySelector(${JSON.stringify(s)}); e.focus(); if (e.type === 'date') e.value = ${JSON.stringify(v)}; else e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`); if (v && !(await js(`document.querySelector(${JSON.stringify(s)}).type === 'date'`))) await call('POST', `${S}/element/${await el(s)}/value`, { text: v }); },
      pick: (s, v) => js(`(() => { const e = document.querySelector(${JSON.stringify(s)}); e.focus(); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); })()`),
      key: (k) => call('POST', S + '/actions', { actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value: KEY[k] || k }, { type: 'keyUp', value: KEY[k] || k }] }] }), shot: async (f) => writeFileSync(f, Buffer.from(await call('GET', S + '/screenshot'), 'base64')), close: () => call('DELETE', S).catch(() => {}) });
    t.size = await js('innerWidth'); return t;
  } };
}

// ---- invented people and companies
const dayAt = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d; };
export const day = (n) => { const d = dayAt(n), p = (x) => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const ROLES = ['Operations Manager', 'Warehouse Supervisor', 'Logistics Coordinator', 'Inventory Analyst', 'Shift Lead', 'Supply Planner', 'Fleet Manager', 'Purchasing Agent', 'Store Manager', 'Project Coordinator'];
const FIRMS = ['Larkspur Supply Co.', 'Bright Harbor Foods', 'Juniper Freight', 'Copperline Tools', 'Maple & Main', 'Redfern Medical', 'Oakhollow Homes', 'Tidewater Paper', 'Summit Lane Outfitters', 'Fernbrook Dairy'];
export const TEXT = 'Riley Example\nDallas, Texas | riley@example.com\n\nEXPERIENCE\nWarehouse Lead, Pinecrest Goods, 2021 to 2026\nLed a team of 12 and cut picking errors by a third.\nTrained new hires and planned weekly shifts.\n\nEDUCATION\nAssociate degree, Invented College';
export const resume = (i, more = {}) => ({ id: 'r-' + i, user_id: 'u-1', title: null, target_role: ROLES[i % 10], target_company: FIRMS[i % 10], created_at: dayAt(-i * 2 - 1).toISOString(), tailored_resume_text: TEXT, cover_letter_text: i % 2 ? null : 'Dear team, thank you.', builder_json: null, ...more });
export const job = (i, more = {}) => ({ id: 'j-' + String(i).padStart(3, '0'), user_id: 'u-1', resume_id: null, company: FIRMS[(i * 3) % 10], role: ROLES[(i * 7) % 10], status: 'applied', applied_at: day(-i - 1) + 'T00:00:00+00:00', follow_up_at: null, notes: null, source_url: null, created_at: dayAt(-i - 1).toISOString(), updated_at: dayAt(-i - 1).toISOString(), ...more });
export const PRO = { subscriptions: [{ id: 's-1', user_id: 'u-1', plan: 'pro_monthly', status: 'active', current_period_start: dayAt(-10).toISOString(), current_period_end: dayAt(20).toISOString(), created_at: dayAt(-10).toISOString() }] };
export const PACK = { resumego_packs: [{ id: 'p-1', user_id: 'u-1', code: 'PACK-TEST-0000', uses_remaining: 7, uses_total: 10, created_at: dayAt(-9).toISOString() }] };
export const NAME = { profiles: [{ id: 'u-1', display_name: 'Riley', target_role: 'Operations Manager' }] };
export const sessions = (n) => Array.from({ length: n }, (_, i) => ({ id: 'x-' + i, user_id: 'u-1', status: 'complete', stripe_session_id: 'PRO:' + i, created_at: dayAt(-3).toISOString() }));
export function manyJobs(n) {
  const st = ['applied', 'applied', 'applied', 'interview', 'applied', 'rejected', 'applied', 'ghosted', 'offer', 'applied', 'withdrawn', 'applied'];
  return Array.from({ length: n }, (_, i) => job(i, { status: st[i % 12], resume_id: i % 3 ? null : 'r-' + (i % 4), source_url: i % 2 ? 'https://jobs.example.com/' + i : null, notes: i % 5 ? null : 'Spoke with the hiring manager. Day shift, starts in February.' }));
}

// ---- how an application is found on the page since 12-31: on its job in Jobs (its own button and the word in the list), by the number on Applications, and on the board. For the tests of applying
export const HOW = {
  // since 01-01 the questions end with Next and Send stands under the last look. A test that says Send goes through it: true when the questions stayed, because one is still open
  look: async (t) => { if (!await t.js("(() => { const b = [...document.querySelectorAll('#applyHost [data-key=over]')].find((x) => x.getClientRects().length); if (b) b.click(); return !!b; })()")) return false; for (let i = 0; i < 40; i++) { const s = await t.js("document.querySelector('#applyHost .ap-q.is-open') ? 'open' : document.querySelector('#applyHost [data-key=send]') ? 'look' : ''"); if (s === 'look') return false; if (s === 'open') return true; await new Promise((y) => setTimeout(y, 100)); } return true; },
  own: "(() => { const w = document.querySelector('.jf-t:not(.jf-was *) .jf-main:not(.is-wait)'), b = w && w.querySelector('button.jf-go:not([hidden])'); return !!b && /\\bis-(run|ask|end|ok)\\b/.test(w.className) && b.getAttribute('aria-label') !== 'Starting' && b.getAttribute('aria-disabled') !== 'true' && b.getClientRects().length > 0; })()",      // the button of the open job leads to its application
  needs: "+(document.getElementById('appsCount').textContent || 0)",      // the number on Applications: how many need them
  marks: (kinds) => `[...document.querySelectorAll('.jf-job .jf-mine')].filter((x) => /jf-mine--(${kinds})\\b/.test(x.className)).length`,      // the word in the list of Jobs: run, you, later, sent, wait, bad, ask
  bar: "(() => { const b = document.querySelector('.ap-bar:not([hidden])'); return !!b && b.getClientRects().length > 0; })()",      // the small card for a code that runs out
  async open(t) { await t.until(HOW.own, 9000).catch(async () => { throw new Error('the job does not lead to its application: ' + await t.js("(document.querySelector('.jf-t:not(.jf-was *) .jf-main') || {}).outerHTML || location.hash")); }); await t.click('.jf-t:not(.jf-was *) .jf-main button.jf-go'); await t.until("location.hash.startsWith('#apply/')"); }
};
