// dash-check.mjs (12-30): speed and accessibility of the signed-in dashboard, measured the same way every time. Invented accounts only, nothing leaves this computer.
//   node scripts/dash-check.mjs [--browser chromium|webkit|both] [--width 1440,1024,390] [--tabs feed,jobs] [--fails] [--why] [--json file]
// One line for each number: page | what | number | limit | pass or fail. --why adds the elements behind a fail. Exit 1 when anything fails.
// Needs PGlite once (npm i --prefix .job-feed @electric-sql/pglite). WebKit is Playwright's when installed, else WebKitGTK (apt install webkit2gtk-driver xvfb).
// The "slowed phone": every answer waits 100 ms and shares a 1.6 Mbit line (both engines); at 390 wide Chromium also runs its processor 4 times slower.
import { createServer, request } from 'node:http';
import { createRequire } from 'node:module';
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { engine, manyJobs, resume } from './dashboard_world.mjs';
import { applyWorld, shut } from './job_feed/apply_world.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { autopilotStub } from './job_feed/autopilot_stub.mjs';

const arg = (n, d = '') => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, has = (n) => process.argv.includes(n);
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), Q = JSON.stringify;
const WIDTHS = arg('--width', '1440,1024,390').split(',').map(Number);
const ALL = { feed: '#feedView', jobs: '#jobsView', job: '#jobHost', autopilot: '#autopilotHost', resumes: '#resumesView', plan: '#planView', settings: '#settingsView' };
const TABS = arg('--tabs', Object.keys(ALL).join(',')).split(',');
const HASH = (t) => '#' + (t === 'job' ? 'job/j-000' : t);
const LIMIT = { load: 2500, react: 200, first: 1000, again: 200, shift: 0.02, moved: 2, kb: 400, requests: 50, tbt: 200 };

// ---------------------------------------------------------------- the phone's line: a proxy in front of the invented world
async function line(target) {
  const S = { delay: 100, rate: 200 * 1024, log: [], free: 0 };
  const server = createServer((q, s) => {
    const u = new URL(q.url, target), chunks = []; const entry = { path: u.pathname, at: Date.now(), bytes: 0 }; S.log.push(entry);
    const out = request(u, { method: q.method, headers: { ...q.headers, host: u.host } }, (r) => {
      r.on('data', (c) => chunks.push(c)); r.on('end', () => {
        let body = Buffer.concat(chunks); const h = { ...r.headers };
        if (/text|javascript|json|svg/.test(h['content-type'] || '') && body.length > 600) { body = gzipSync(body); h['content-encoding'] = 'gzip'; }
        h['content-length'] = body.length; delete h['transfer-encoding']; entry.bytes = body.length;
        const now = Date.now(); S.free = Math.max(now + S.delay, S.free) + (body.length / S.rate) * 1000;
        setTimeout(() => { if (s.destroyed) return; s.writeHead(r.statusCode, h); s.end(body); }, S.free - now);
      });
    });
    out.on('error', () => s.destroy()); q.on('error', () => out.destroy()); q.pipe(out);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  S.url = 'http://127.0.0.1:' + server.address().port; S.close = () => { server.closeAllConnections(); server.close(); };
  return S;
}

// an invented Pro member with everything switched on: Jobs for you, applying, Autopilot running, saved resumes and jobs
async function place() {
  const stub = applyStub({ quick: true, me: { profile: { firstName: 'Marisol', lastName: 'Vega', email: 'marisol.vega@example.com' }, facts: {}, yes: null, approved: 1 } }); autopilotStub(stub, { state: 'running' });
  const w = await applyWorld({ stub, inject: `<script>(${member})()</script><script>(${inPage})(${Q(ALL)})</script>`, seed: (t) => {
    t.t.applications = manyJobs(30).map((j) => ({ ...j, user_id: t.user.id, resume_id: null }));
    t.t.resumes = Array.from({ length: 6 }, (_, i) => resume(i, { user_id: t.user.id }));
  } });
  const net = await line(w.url);
  return { w, net, page: (tab) => net.url + '/account.html' + HASH(tab), close: () => { net.close(); w.close(); } };
}

// what a member's browser still holds from the last visit: the sign-in and that Jobs for you was on
function member() {
  try { const id = '00000000-0000-4000-8000-000000000001'; if (location.pathname !== '/account.html') return; localStorage.setItem('atsJobFeed', id); localStorage.setItem('atsAutopilot', id + '|running');
    localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'invented', user: { id, app_metadata: { job_feed: true, apply: true } } })); } catch (e) {}
}

// ---------------------------------------------------------------- what runs inside the page
function inPage(VIEWS) {
  const C = window.__check = { shift: 0, moved: 0, movedWho: '', long: [], ready: 0, shiftWho: [] };
  const seen = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const tag = (e) => !e || !e.tagName ? '' : e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ((e.textContent || '').trim() ? ' "' + e.textContent.trim().replace(/\s+/g, ' ').slice(0, 30) + '"' : '');
  C.tag = tag; C.seen = seen;
  C.isReady = (tab) => {
    const d = document.getElementById('dashboard'), v = document.querySelector(VIEWS[tab]);
    if (!d || d.classList.contains('is-loading') || !seen(v) || v.innerText.trim().length < 80) return false;
    return ![...v.querySelectorAll('[class*=wait]:not(.api-wait),[class*=skel],[aria-busy=true]')].some((e) => e.checkVisibility ? e.checkVisibility() : seen(e));
  };
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.hadRecentInput) return; C.shift += e.value; if (e.value > .005) C.shiftWho.push(+e.value.toFixed(3) + ' ' + (e.sources || []).slice(0, 3).map((s) => tag(s.node)).join(', ')); })).observe({ type: 'layout-shift', buffered: true }); C.canShift = 1; } catch (e) {}
  try { new PerformanceObserver((l) => l.getEntries().forEach((e) => C.long.push([e.startTime, e.duration]))).observe({ type: 'longtask', buffered: true }); C.canLong = PerformanceObserver.supportedEntryTypes.includes('longtask'); } catch (e) {}
  // where the big blocks stand, frame by frame: the jump a person sees, also in WebKit, which has no layout-shift entries
  const BLOCKS = '.bar a, .bar button, main h1, main h2, main [data-part], main .g-card, main section, #viewHost, #autopilotHost h1';
  let last = new Map();
  C.watch = () => { last = new Map(); C.moved = 0; C.movedWho = ''; };
  (function frame() {
    const now = new Map();
    document.querySelectorAll(BLOCKS).forEach((e) => {
      if (!seen(e) || getComputedStyle(e).opacity === '0' || e.getAnimations().length) return; const r = e.getBoundingClientRect(), at = [r.left, r.top + scrollY]; now.set(e, at);
      const was = last.get(e); if (was && r.width > 1) { const by = Math.max(Math.abs(at[0] - was[0]), Math.abs(at[1] - was[1])); if (by > C.moved) { C.moved = Math.round(by); C.movedWho = tag(e); } }
    });
    last = now;
    if (!C.ready) { const h = location.hash.slice(1).split('/')[0] || 'jobs'; if (VIEWS[h] && C.isReady(h)) C.ready = performance.now(); }
    requestAnimationFrame(frame);
  })();
  // press a tab the way a person does, and time the answer
  C.press = (tab, hash) => new Promise((done) => {
    const at = [...document.querySelectorAll(`[data-tab-name="${tab}"], a[href="${hash}"]`)].find(seen), v = () => document.querySelector(VIEWS[tab]);
    C.watch(); const t0 = performance.now(); let react = 0, full = 0, from = 0;
    if (at) at.click(); else location.hash = hash;
    (function look() {
      const t = performance.now() - t0;
      if (!react && seen(v())) react = t;
      if (!full && C.isReady(tab)) { full = t; from = C.shift; C.watch(); }
      if ((full && t > full + 500) || t > 8000) return done({ react: Math.round(react || 8000), full: Math.round(full || 8000), shift: full ? C.shift - from : 0, moved: C.moved, who: C.movedWho, pressed: !!at });
      requestAnimationFrame(look);
    })();
  });
}

// the checks of one view, run in the page
function audit(sel, narrow) {
  const C = window.__check, seen = C.seen, tag = C.tag, out = { targets: [], contrast: [], names: [], headings: [] };
  const shown = (e) => seen(e) && (!e.checkVisibility || e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) && !e.closest('[inert],[aria-hidden="true"]');
  const tiny = (r) => r.width <= 2 || r.height <= 2 || r.right <= 0;
  out.wide = Math.max(0, document.documentElement.scrollWidth - innerWidth);
  if (out.wide > 1) out.wideWho = [...document.querySelectorAll('body *')].filter((e) => seen(e) && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map(tag);
  const controls = [...document.querySelectorAll('a[href],button,input,select,textarea,summary,[role=button],[role=tab],[tabindex]:not([tabindex="-1"])')].filter((e) => shown(e) && !tiny(e.getBoundingClientRect()) && e.type !== 'hidden' && !e.matches('iframe,div[tabindex],section[tabindex]'));
  if (narrow) for (const e of controls) {
    let r = e.getBoundingClientRect(); const label = e.matches('input[type=checkbox],input[type=radio]') && (e.closest('label') || document.querySelector(`label[for="${e.id}"]`)); if (label) r = label.getBoundingClientRect();
    if (r.width >= 43.5 && r.height >= 43.5) continue;
    if (e.tagName === 'A' && getComputedStyle(e).display === 'inline' && e.parentElement.textContent.trim().length > e.textContent.trim().length + 8) continue;   // a link inside a sentence
    e.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const hit = (dx, dy) => { const h = document.elementFromPoint(x + dx, y + dy); return !!h && (h === e || e.contains(h) || (label && label.contains(h))); };
    if (hit(-21.5, 0) && hit(21.5, 0) && hit(0, -21.5) && hit(0, 21.5)) continue;   // a bigger area answers than is drawn
    out.targets.push(`${Math.round(r.width)}x${Math.round(r.height)} ${tag(e)}`);
  }
  scrollTo(0, 0);
  for (const e of controls) {
    const by = (e.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent || '').join('');
    const text = (e.matches('input,select,textarea') ? '' : e.innerText || e.textContent || '') + [...e.querySelectorAll('img[alt]')].map((i) => i.alt).join('') + [...e.querySelectorAll('[aria-label]')].map((i) => i.getAttribute('aria-label')).join('');
    const name = (e.getAttribute('aria-label') || by || [...(e.labels || [])].map((l) => l.textContent).join('') || text || e.title || (/^(submit|button)$/.test(e.type) && e.value) || '').trim();
    if (!name) out.names.push(tag(e) || e.outerHTML.slice(0, 80));
  }
  const paint = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { paint.clearRect(0, 0, 1, 1); paint.fillStyle = '#000'; paint.fillStyle = c; paint.fillRect(0, 0, 1, 1); const d = paint.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const mix = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3])).concat(1);
  const lum = (c) => { const f = (v) => ((v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), done = new Set();
  for (let n; (n = walker.nextNode());) {
    const e = n.parentElement; if (!n.nodeValue.trim() || done.has(e) || !shown(e) || e.closest('button:disabled,[aria-disabled=true],svg,select')) continue; done.add(e);
    const r = e.getBoundingClientRect(); if (tiny(r)) continue;
    let bg = null, stack = [], picture = false, faded = 1;
    for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); faded *= +s.opacity; if (s.backgroundImage !== 'none') { picture = true; break; } const c = rgba(s.backgroundColor); if (c[3]) stack.push(c); if (c[3] === 1) break; }
    if (picture) continue;   // on a picture or a gradient: left for the eye
    bg = stack.reverse().reduce((under, top) => mix(top, under), [255, 255, 255, 1]);
    const s = getComputedStyle(e), fg = rgba(s.color); fg[3] *= faded; const a = lum(mix(fg, bg)), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
    const big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && +s.fontWeight >= 700), need = big ? 3 : 4.5;
    if (ratio < need - .02) out.contrast.push(`${ratio.toFixed(2)} (needs ${need}) ${tag(e)}`);
  }
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter((h) => seen(h) && !h.closest('[aria-hidden="true"],[hidden]'));
  const ones = hs.filter((h) => h.tagName === 'H1');
  if (ones.length !== 1) out.headings.push(`${ones.length} level 1 headings ${ones.map(tag).join(', ')}`);
  let level = 0; for (const h of hs) { const l = +(h.getAttribute('aria-level') || h.tagName[1]); if (level && l > level + 1) out.headings.push(`level ${level} then ${l}: ${tag(h)}`); level = l; }
  return out;
}

// the look of everything focusable before it has the focus
function before() {
  const look = (e) => [e, e.parentElement, e.closest('label')].filter(Boolean).map((x) => [null, '::before', '::after'].map((p) => { const s = getComputedStyle(x, p); return [s.outlineStyle, s.outlineWidth, s.outlineColor, s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine, s.color].join(); }).join()).join('|');
  window.__look = look; const m = window.__was = new Map();
  document.querySelectorAll('a[href],button,input,select,textarea,summary,iframe,[tabindex]').forEach((e) => m.set(e, look(e)));
  document.activeElement?.blur(); scrollTo(0, 0);
  const s = document.createElement('span'); s.tabIndex = -1; document.body.prepend(s); s.focus(); s.remove();
}
function focused() {
  const e = document.activeElement, C = window.__check; if (!e || e === document.body || e === document.documentElement) return null;
  e.getAnimations({ subtree: false }).forEach((a) => { try { a.finish(); } catch (x) {} });
  const r = e.getBoundingClientRect(), k = e.dataset.checkK || (e.dataset.checkK = String(Math.random()));
  return { k, who: C.tag(e) || e.outerHTML.slice(0, 80), x: r.left, y: r.top + scrollY, hidden: !C.seen(e) || r.width <= 1 || r.right <= 0 || r.left >= innerWidth, same: window.__was.has(e) && window.__was.get(e) === window.__look(e), fixed: !!e.closest('.bar') };
}
function motion(sel) {
  const C = window.__check, bad = [];
  for (const a of document.getAnimations()) { const t = a.effect?.getTiming(), el = a.effect?.target; if (!el || !C.seen(el) || !(t.duration > 50)) continue; const keys = a.effect.getKeyframes().flatMap((f) => Object.keys(f)).filter((p) => !/^(offset|easing|composite|computedOffset|opacity|color|backgroundColor|borderColor|boxShadow|visibility)$/.test(p)); if (keys.length) bad.push(`moves (${[...new Set(keys)].join()}) ${C.tag(el)}`); }
  for (const e of document.querySelectorAll('body *')) { if (!C.seen(e)) continue; const s = getComputedStyle(e), props = s.transitionProperty.split(', '), secs = s.transitionDuration.split(', ').map(parseFloat); if (props.some((p, i) => /^(all|transform|translate|scale|width|height|top|left|margin.*)$/.test(p) && secs[i % secs.length] > .05)) bad.push('slides ' + C.tag(e)); if (bad.length > 12) break; }
  if (getComputedStyle(document.documentElement).scrollBehavior === 'smooth') bad.push('smooth scrolling');
  return bad;
}
// twice the text size, as a browser's text-only zoom does it: every size read first, then doubled
function doubled(sel) {
  const C = window.__check, all = [...document.querySelectorAll('body, body *')].filter((e) => !e.closest('svg'));
  const sizes = all.map((e) => { const s = getComputedStyle(e); return [parseFloat(s.fontSize), parseFloat(s.lineHeight)]; }), was = all.map((e) => e.getAttribute('style'));
  all.forEach((e, i) => { e.style.setProperty('font-size', sizes[i][0] * 2 + 'px', 'important'); if (sizes[i][1]) e.style.setProperty('line-height', sizes[i][1] * 2 + 'px', 'important'); });
  const bad = [], wide = document.documentElement.scrollWidth - innerWidth; if (wide > 1) bad.push(`page ${Math.round(wide)}px wider than the screen: ` + all.filter((e) => C.seen(e) && e.getBoundingClientRect().right > innerWidth + 1).slice(0, 3).map(C.tag).join(', '));
  for (const e of all) {
    if (!C.seen(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue; const s = getComputedStyle(e); if (e.clientWidth <= 2) continue;
    for (let p = e, i = 0; p && i < 3; p = p.parentElement, i++) { const q = getComputedStyle(p); if (q.overflowX === 'auto' || q.overflowX === 'scroll' || q.overflowY === 'auto' || q.overflowY === 'scroll') break; if ((q.overflow === 'hidden' || q.overflow === 'clip' || q.textOverflow === 'ellipsis') && (p.scrollWidth > p.clientWidth + 3 || p.scrollHeight > p.clientHeight + 6) && p.clientWidth > 2) { bad.push('words cut off: ' + C.tag(e)); break; } }
    if (bad.length > 12) break;
  }
  all.forEach((e, i) => (was[i] === null ? e.removeAttribute('style') : e.setAttribute('style', was[i])));
  return bad;
}

// ---------------------------------------------------------------- the two browsers
async function chromiumDriver() {
  const b = await createRequire(import.meta.url)('playwright').chromium.launch();
  return { name: 'chromium', close: () => b.close(), async tab(width) {
    const c = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, isMobile: width < 600, timezoneId: 'America/Chicago' }), p = await c.newPage();
    await c.route('**/*', (r) => (/^(http:\/\/127\.0\.0\.1|data:|blob:)/.test(r.request().url()) ? r.continue() : r.abort()));
    return { go: (u) => p.goto(u, { waitUntil: 'commit' }), js: (code) => p.evaluate(code), key: (k) => p.keyboard.press(k), close: () => c.close(), calm: (on) => p.emulateMedia({ reducedMotion: on ? 'reduce' : 'no-preference' }), slow: async (x) => (await c.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: x }) };
  } };
}
// WebKitGTK on a bare X screen gives the keyboard to the window under the pointer, and a narrow window is not under it: the pointer is put there
function pointer(lane) {
  spawnSync('python3', ['-I', '-c', 'import ctypes as c\nx=c.CDLL("libX11.so.6"); x.XOpenDisplay.restype=c.c_void_p; x.XDefaultRootWindow.restype=c.c_ulong\nx.XDefaultRootWindow.argtypes=[c.c_void_p]; x.XWarpPointer.argtypes=[c.c_void_p,c.c_ulong,c.c_ulong]+[c.c_int]*6; x.XFlush.argtypes=[c.c_void_p]\nd=x.XOpenDisplay(None); x.XWarpPointer(d,0,x.XDefaultRootWindow(d),0,0,0,0,30,300); x.XFlush(d)'], { env: { ...process.env, DISPLAY: ':' + (90 + lane) } });
}
const until = async (t, code, ms = 9000) => { const end = Date.now() + ms; for (;;) { let v; try { v = await t.js(code); } catch (e) {} if (v) return v; if (Date.now() > end) return null; await wait(50); } };
const call = (f, ...a) => `(${f})(${a.map((x) => Q(x)).join()})`;

// files that belong to some tabs only: asked for before this tab is up, they are weight for a tab nobody opened
const OWN = [[/job-feed\.js/, ['feed', 'settings']], [/job-feed\.css/, ['feed', 'jobs', 'job', 'autopilot', 'settings']], [/autopilot-page\./, ['autopilot', 'feed', 'jobs']], [/\/apply(-calls|-setup)?\.(js|css)/, ['feed', 'jobs', 'job', 'autopilot', 'settings']], [/job-(page|emails)|posting-match|job-match\.js/, ['jobs', 'job']], [/find-jobs/, ['feed', 'jobs', 'job']], [/account-api/, ['settings']]];

// ---------------------------------------------------------------- one browser
async function run(name) {
  const rows = [], add = (page, what, number, limit, pass, why) => rows.push({ browser: name, page, what, number, limit, pass: pass === null ? null : !!pass, why: why && why.length ? [...new Set(why)].slice(0, 8) : undefined });
  const make = (lane) => (name === 'chromium' ? chromiumDriver() : engine('webkit', lane).then((E) => ({ ...E, wake: () => (E.name === 'WebKitGTK' ? pointer(lane) : null) }))), started = Date.now();
  const drivers = []; const driver = async (lane) => { const d = await make(lane); drivers.push(d); return d; };

  // 1. a fresh visit to each tab, one at a time so the browsers do not slow each other
  async function loads(width, E, P) {
    for (const tab of TABS) {
      const page = `${tab} ${width}`; let t;
      try {
        t = await E.tab(width); if (width < 600 && t.slow) await t.slow(4);
        P.net.log.length = 0; const t0 = Date.now();
        await t.go(P.page(tab));
        const ready = await until(t, 'window.__check && window.__check.ready', 15000);
        const atReady = P.net.log.slice();
        await wait(800);
        const C = await t.js('(() => { const C = window.__check; return { shift: C.shift, canShift: C.canShift, moved: C.moved, who: C.movedWho, shiftWho: C.shiftWho, long: C.long, canLong: C.canLong, errs: window.__errs || [] }; })()');
        if (width === Math.min(...WIDTHS)) {
          add(page, 'load until the tab is up (ms)', ready ? Math.round(ready) : 'never', LIMIT.load, ready && ready <= LIMIT.load);
          const kb = Math.round(atReady.reduce((n, x) => n + x.bytes, 0) / 1024);
          add(page, 'bytes until the tab is up (KB, gzip)', kb, LIMIT.kb, kb <= LIMIT.kb);
          add(page, 'requests until the tab is up', atReady.length, LIMIT.requests, atReady.length <= LIMIT.requests);
          await wait(2500); const all = Math.round(P.net.log.reduce((n, x) => n + x.bytes, 0) / 1024); add(page, 'bytes of the whole visit, 3 s after (KB)', all, 520, all <= 520);
          const other = atReady.map((x) => x.path).filter((p) => OWN.some(([re, tabs]) => re.test(p) && !tabs.includes(tab)));
          add(page, 'files for other tabs asked before this one is up', other.length, 0, !other.length, other);
          const files = P.net.log.map((x) => x.path).filter((p) => !p.startsWith('/__')), twice = files.filter((p, i) => files.indexOf(p) !== i);
          add(page, 'files asked for twice', twice.length, 0, !twice.length, twice);
          if (C.canLong) { const tbt = Math.round(C.long.reduce((n, [, d]) => n + Math.max(0, d - 50), 0)); add(page, 'main thread blocked while loading (ms)', tbt, LIMIT.tbt, tbt <= LIMIT.tbt, C.long.map(([s, d]) => `${Math.round(d)}ms at ${Math.round(s)}`)); }
          else add(page, 'main thread blocked while loading (ms)', 'no measure here', LIMIT.tbt, null);
        }
        if (C.canShift) add(page, 'layout shift on load', +C.shift.toFixed(3), LIMIT.shift, C.shift <= LIMIT.shift, C.shiftWho);
        else add(page, 'blocks that jumped on load (px)', C.moved, LIMIT.moved, C.moved <= LIMIT.moved, [C.who]);
        add(page, 'script errors', C.errs.length, 0, !C.errs.length, C.errs);
      } catch (e) { add(page, 'load finished', String(e.message).slice(0, 80), 'yes', false); }
      await t?.close();
    }
  }
  // 2. press every tab from one open page, then every tab again
  async function presses(width, E, P) {
    let t;
    try {
      t = await E.tab(width); if (width < 600 && t.slow) await t.slow(4);
      const home = TABS.includes('jobs') ? 'jobs' : TABS[0]; await t.go(P.page(home)); await until(t, 'window.__check && window.__check.ready', 15000); await wait(900);
      const order = TABS.filter((x) => x !== home).concat(home);
      for (const round of ['first', 'again']) for (const tab of order) {
        const page = `${tab} ${width}`; P.net.log.length = 0;
        if (tab === 'job' || tab === 'autopilot') { await t.js(`location.hash = '#jobs'`); await wait(500); }
        const r = await t.js(`window.__check.press(${Q(tab)}, ${Q(HASH(tab))})`);
        if (width === Math.min(...WIDTHS)) {
          if (round === 'first') { add(page, 'press to reaction, first time (ms)', r.react, LIMIT.react, r.react <= LIMIT.react); add(page, 'press to content, first time (ms)', r.full, LIMIT.first, r.full <= LIMIT.first); }
          else add(page, 'press to content, opened before (ms)', r.full, LIMIT.again, r.full <= LIMIT.again, P.net.log.map((x) => x.path));
        }
        if (round === 'first') {
          if (await t.js('!!window.__check.canShift')) add(page, 'layout shift after tab change', +r.shift.toFixed(3), LIMIT.shift, r.shift <= LIMIT.shift);
          else add(page, 'blocks that jumped after tab change (px)', r.moved, LIMIT.moved, r.moved <= LIMIT.moved, [r.who]);
        }
      }
    } catch (e) { add(`tabs ${width}`, 'tab presses finished', String(e.message).slice(0, 80), 'yes', false); }
    await t?.close();
  }
  // 3. what a person with a finger, a keyboard, weak eyes or a screen reader meets on each tab
  async function looks(width, E, P) {
    let t; const page0 = `tabs ${width}`;
    try {
      t = await E.tab(width); P.net.delay = 0; P.net.rate = 50e6;
      for (const tab of TABS) {
        const page = `${tab} ${width}`;
        await t.go(P.net.url + '/__blank'); await t.go(P.page(tab));
        if (!(await until(t, `window.__check && window.__check.isReady(${Q(tab)})`, 12000))) { add(page, 'tab came up', 'never', 'yes', false); continue; }
        await wait(500);
        const a = await t.js(call(audit, ALL[tab], width < 1100));
        add(page, 'sideways overflow (px)', a.wide, 0, a.wide <= 1, a.wideWho);
        if (width < 1100) add(page, 'tap targets under 44 px', a.targets.length, 0, !a.targets.length, a.targets);
        add(page, 'texts under the contrast limit', a.contrast.length, 0, !a.contrast.length, a.contrast);
        add(page, 'buttons and fields with no name', a.names.length, 0, !a.names.length, a.names);
        add(page, 'heading problems', a.headings.length, 0, !a.headings.length, a.headings);
        E.wake?.();
        await t.js(call(before));
        const walk = []; const times = new Map();
        for (let i = 0; i < 30; i++) { await t.key('Tab'); const f = await t.js(call(focused)); if (!f) continue; times.set(f.k, (times.get(f.k) || 0) + 1); if (times.get(f.k) > 1) break; walk.push(f); }
        const order = []; walk.forEach((f, i) => { const p = walk[i - 1]; if (f.hidden) order.push('focus on something unseen: ' + f.who); else if (p && !p.hidden && !p.fixed && !f.fixed && f.y < p.y - 250 && f.x <= p.x + 40) order.push(`jumps back up from ${p.who} to ${f.who}`); });
        if (!walk.length) order.push('Tab reaches nothing');
        add(page, 'focus order problems (first 30 stops)', order.length, 0, !order.length, order);
        const dim = walk.filter((f) => !f.hidden && f.same).map((f) => f.who);
        add(page, 'stops where focus cannot be seen', dim.length, 0, !dim.length, dim);
        const big = await t.js(call(doubled, ALL[tab])); add(page, 'problems with text at 200%', big.length, 0, !big.length, big);
        if (t.calm) { await t.calm(true); await t.go(P.net.url + '/__blank'); await t.go(P.page(tab)); await until(t, `window.__check && window.__check.isReady(${Q(tab)})`); const m = await t.js(call(motion, ALL[tab])); add(page, 'things that still move with reduced motion', m.length, 0, !m.length, m); await t.calm(false); }
        else add(page, 'things that still move with reduced motion', 'no measure here', 0, null);
      }
    } catch (e) { add(page0, 'checks finished', String(e.message).slice(0, 160), 'yes', false); }
    await t?.close();
  }

  try {
    const places = []; for (const _ of WIDTHS) places.push(await place());   // one after another: they share one invented job database
    const lanes = name === 'chromium' ? (await Promise.all([driver(0)])).concat(Array(WIDTHS.length - 1).fill(null)).map((d) => d || drivers[0]) : await Promise.all(WIDTHS.map((_, i) => driver(i + 1)));
    // timed things alone, the phone first; the rest of each width beside each other
    for (let i = WIDTHS.length - 1; i >= 0; i--) if (WIDTHS[i] === Math.min(...WIDTHS)) { await loads(WIDTHS[i], lanes[i], places[i]); await presses(WIDTHS[i], lanes[i], places[i]); }
    await Promise.all(WIDTHS.map(async (w, i) => { if (w === Math.min(...WIDTHS)) return; await loads(w, lanes[i], places[i]); await presses(w, lanes[i], places[i]); }));
    await Promise.all(WIDTHS.map((w, i) => looks(w, lanes[i], places[i])));
    places.forEach((p) => p.close());
  } catch (e) { add('all', 'the check could run', String(e.message).slice(0, 160), 'yes', false); }
  for (const d of drivers) await d.close();
  console.error(`${name}: ${Math.round((Date.now() - started) / 1000)} s`);
  return rows;
}

const want = arg('--browser', 'both'), rows = [];
for (const b of want === 'both' ? ['chromium', 'webkit'] : [want]) rows.push(...(await run(b)));
await shut();
console.log('browser | page | what | number | limit | result');
for (const r of rows) if (!has('--fails') || r.pass === false) console.log(`${r.browser} | ${r.page} | ${r.what} | ${r.number} | ${r.limit} | ${r.pass === null ? 'not measured' : r.pass ? 'pass' : 'FAIL'}${has('--why') && r.pass === false && r.why ? '\n      ' + r.why.join('\n      ') : ''}`);
const n = (v) => rows.filter((r) => r.pass === v).length; console.log(`dash-check: ${n(true)} pass, ${n(false)} fail, ${n(null)} not measured`);
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(rows));
process.exit(n(false) ? 1 : 0);
