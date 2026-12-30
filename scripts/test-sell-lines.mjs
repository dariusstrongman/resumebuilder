// test-sell-lines.mjs (12-30): the sell lines (assets/gap-offer.js, job-nudge.js, pay-quote.js, posting-pay.js), every state, and the real check.
// Run: node scripts/test-sell-lines.mjs [--browser chromium|webkit] [--width 390|1440] [--shots DIR] [--all]      exit 1 on any failure
// WebKit is Playwright's when it is installed, else WebKitGTK (apt install webkit2gtk-driver xvfb). A browser that is missing is a failure, not a skip.
// The pay reader has its own test: tests/posting-pay.test.mjs. All people, jobs and companies are invented. Nothing leaves this computer.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), require = createRequire(import.meta.url);
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SHOTS = arg('--shots'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, count = 0;
const ok = (name, good, seen) => { count++; if (!good) bad++; if (!good || process.argv.includes('--all')) console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 600)); };
const flatKeys = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x));   // WebKitGTK hands keys back in its own order
const same = (name, a, b) => ok(name, flatKeys(a) === flatKeys(b), { got: a, want: b });

// ---------------------------------------------------------------- the words, no browser
const FILES = ['gap-offer', 'job-nudge', 'pay-quote', 'posting-pay'], src = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(ROOT, `assets/${f}.js`), 'utf8')]));
for (const f of FILES) {
  ok(f + ': one switch', (src[f].match(/var SHOW = 'a';/g) || []).length === 1);
  ok(f + ': no em dash, no network, no HTML from text', !/\u2014|fetch\(|XMLHttp|sendBeacon|WebSocket|innerHTML|insertAdjacentHTML|outerHTML/.test(src[f]));
}
globalThis.window = undefined; delete globalThis.window;
for (const f of FILES) (0, eval)(src[f]);
const flat = (h) => h.map((p) => (typeof p === 'string' ? p : p[0])).join('');
const G = globalThis.ATSGapOffer, N = globalThis.ATSJobNudge, Q = globalThis.ATSQuote;
const g = (asks, have, near = 0, must = 0) => { const t = G.say({ asks, have, near, must }); return [t.state, flat(t.head), t.button]; };
same('gap', g(13, 6, 3, 2), ['gap', 'This job asks for 13 things. Your resume shows 6.', 'Fix it for $1']);
same('gap: good', g(10, 8), ['good', 'Good match. This job asks for 10 things. Your resume shows 8.', 'Get the finished resume, $1']);
same('gap: all', g(5, 5)[1], 'Good match. This job asks for 5 things. Your resume shows all 5.');
same('gap: a required thing missing is never a good match', g(13, 12, 0, 1)[0], 'gap');
same('gap: just under', g(10, 7)[0], 'gap');
for (const n of [0, 1, 3]) ok(`gap: ${n} named, no numbers`, g(n, n)[0] === 'thin' && !/\d/.test(g(n, n)[1]) && !/\d/.test(G.say({ asks: n, have: n }).line), g(n, n));

const J = (saved, ready, more = {}) => Array.from({ length: saved }, (_, i) => ({ id: i + 1, stage: 'saved', resumeId: i < ready ? 'r' : '', ...more }));
const n = (o) => { const t = N.say({ plan: 'free', ...o }); return t && [flat(t.head), t.main.text, t.main.ids || 'pack', t.side && t.side.text, t.line]; };
same('jobs: uses left', n({ jobs: J(5, 1), packUses: 7 }), ['5 jobs saved. 1 resume ready. 4 still have your old resume.', 'Get all 4 ready', [2, 3, 4, 5], null, 'You have 7 resumes left on your pack.']);
same('jobs: fewer uses than jobs', n({ jobs: J(5, 1), packUses: 2 }).slice(1), ['Get 2 ready', [2, 3], null, 'You have 2 resumes left on your pack.']);
for (const k of [2, 3, 4]) same(`jobs: ${k} waiting`, n({ jobs: J(k, 0) }).slice(1, 4), [`Get all ${k} ready, $${k}`, J(k, 0).map((j) => j.id), '10 resumes, $5']);
same('jobs: 1 waiting', n({ jobs: J(3, 2) }).slice(0, 4), ['3 jobs saved. 2 resumes ready. 1 still has your old resume.', 'Get it ready, $1', [3], null]);
same('jobs: 5 waiting, the pack leads', n({ jobs: J(5, 0) }).slice(1), ['Get 10 resumes, $5', 'pack', null, 'Covers all 5, with 5 left for your next jobs. They never expire.']);
same('jobs: 8 waiting', n({ jobs: J(8, 0) })[4], 'Covers all 8, with 2 left for your next jobs. One at a time, that is $8.');
same('jobs: 10 waiting', n({ jobs: J(10, 0) })[4], 'Covers all 10. One at a time, that is $10.');
same('jobs: 12 waiting', n({ jobs: J(12, 0) })[4], 'Covers 10 of the 12, at 50 cents each instead of $1.');
same('jobs: pro', n({ jobs: J(5, 1), plan: 'pro' }).slice(1), ['Get all 4 ready', [2, 3, 4, 5], null, 'Included in Pro.']);
same('jobs: pro with nothing left this month', n({ jobs: J(5, 1), plan: 'pro', proLeft: 0 }), null);
same('jobs: one without a posting is not in the button', [n({ jobs: [...J(4, 1, { posting: 'x' }), { id: 9, stage: 'saved', posting: '' }] }), N.say({ jobs: [...J(4, 1, { posting: 'x' }), { id: 9, stage: 'saved', posting: '' }] }).missing],
  [['5 jobs saved. 1 resume ready. 4 still have your old resume.', 'Get 3 ready, $3', [2, 3, 4], '10 resumes, $5', 'One resume written for each job, from what is already on yours.'], '1 has no job posting saved. Add it to get that one ready too.']);
for (const [name, jobs] of Object.entries({ none: [], 'all ready': J(4, 4), 'no list': null, 'only sent ones': [{ id: 1, stage: 'applied' }, { id: 2, stage: 'closed' }], junk: [null, 5, {}, { id: '' }], 'no postings': J(3, 0, { posting: '' }) })) same('jobs: gone, ' + name, n({ jobs }), null);
same('jobs: the same id counts once', n({ jobs: [...J(2, 0), ...J(2, 0)] })[0], '2 jobs saved. No resume ready. 2 still have your old resume.');
{
  const strip = (s) => s.replace(/&ldquo;/g, '\u201c').replace(/&rdquo;/g, '\u201d').replace(/&rsquo;/g, '\u2019'), home = strip(readFileSync(join(ROOT, 'index.html'), 'utf8'));
  for (const q of Q.quotes) ok('quote on the home page, word for word, under its name: ' + q.id, home.includes(`<p class="msg__who">${q.name}</p><blockquote class="msg__b"><p>${q.text}</p></blockquote>`), q);
}
const wordChecks = count;

// ---------------------------------------------------------------- one driver, two engines (as in the dashboard's own tests)
const { chromium, webkit } = require('playwright');
const until = async (js, code, ms = 9000) => { for (const end = Date.now() + ms; ;) { try { if (await js(code)) return; } catch (e) { if (Date.now() > end) throw e; } if (Date.now() > end) throw new Error('never true: ' + code.slice(0, 200)); await wait(50); } };
async function viaPlaywright(type) {
  const b = await type.launch();
  return { close: () => b.close(), async tab(width) {
    const phone = width < 600, c = await b.newContext({ viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 }), p = await c.newPage();
    const outside = []; await c.route('**/*', (r) => { if (r.request().url().startsWith('http://127.0.0.1')) return r.continue(); outside.push(r.request().url() + (r.request().postData() || '')); return r.abort(); });
    return { outside, js: (code) => p.evaluate(code), go: (u) => p.goto(u), click: (s) => p.locator(s).first().click({ timeout: 5000 }), shot: (f, s) => (s ? p.locator(s).screenshot({ path: f }) : p.screenshot({ path: f })), close: () => c.close() };
  } };
}
async function viaDriver(lane) {
  // the test browser's own toolbar would keep the window wider than a phone: its buttons are drawn small, the page is untouched
  const home = mkdtempSync(join(tmpdir(), 'sell-webkit-')); mkdirSync(join(home, 'gtk-3.0')); writeFileSync(join(home, 'gtk-3.0/gtk.css'), 'headerbar *,toolbar *,box>button,entry{min-width:0;padding:0;margin:0;border:0;-gtk-icon-transform:none} image{-gtk-icon-size:4px} headerbar image,toolbar image,entry image{opacity:0;-gtk-icon-source:none}');
  const screen = ':' + (140 + lane), port = 5240 + lane, at = 'http://127.0.0.1:' + port;
  // the proxy goes nowhere, so a page cannot reach anything but this computer
  const env = { ...process.env, DISPLAY: screen, XDG_CONFIG_HOME: home, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '1', LIBGL_ALWAYS_SOFTWARE: '1', http_proxy: 'http://127.0.0.1:9', https_proxy: 'http://127.0.0.1:9', HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', no_proxy: '127.0.0.1', NO_PROXY: '127.0.0.1' };
  const x = spawn('Xvfb', [screen, '-screen', '0', '1600x1200x24'], { stdio: 'ignore' }), d = spawn('WebKitWebDriver', ['--port=' + port], { env, stdio: 'ignore' });
  const call = async (m, p, body) => { const v = (await (await fetch(at + p, { method: m, body: body && JSON.stringify(body) })).json()).value; if (v && v.error) throw new Error(v.error + ': ' + v.message); return v; };
  for (let i = 0; ; i++) { try { await call('GET', '/status'); break; } catch (e) { if (i > 60) throw e; await wait(100); } }
  return { close: () => { d.kill(); x.kill(); rmSync(home, { recursive: true, force: true }); }, async tab(width) {
    const made = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }), S = '/session/' + made.sessionId, tall = width < 600 ? 844 : 900;
    const js = async (code) => { const v = await call('POST', S + '/execute/async', { script: 'const done = arguments[arguments.length - 1]; Promise.resolve().then(() => (0, eval)(arguments[0])).then((v) => done({ v: v === undefined ? null : v }), (e) => done({ e: String(e) }));', args: [code] }); if (v.e) throw new Error(v.e); return v.v; };
    let bw = width, bh = tall; for (let i = 0; i < 5; i++) { await call('POST', S + '/window/rect', { width: bw, height: bh }); await wait(120); const [iw, ih] = await js('[innerWidth, innerHeight]'); if (iw === width && ih === tall) break; bw += width - iw; bh += tall - ih; }
    const find = async (s) => Object.values(await call('POST', S + '/element', { using: 'css selector', value: s }))[0];
    return { outside: [], js, go: (u) => call('POST', S + '/url', { url: u }),
      async click(s) { const e = await find(s); await js(`document.querySelector(${JSON.stringify(s)}).scrollIntoView({ block: 'center' })`); await call('POST', `${S}/element/${e}/click`, {}); },
      shot: async (f, s) => writeFileSync(f, Buffer.from(await call('GET', s ? `${S}/element/${await find(s)}/screenshot` : S + '/screenshot'), 'base64')), close: () => call('DELETE', S).catch(() => {}) };
  } };
}
const engine = (name, lane) => { const own = name === 'webkit' ? webkit : chromium; if (existsSync(own.executablePath())) return viaPlaywright(own); if (name === 'webkit' && existsSync('/usr/bin/WebKitWebDriver')) return viaDriver(lane); throw new Error(name + ' is not installed here'); };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
const server = createServer((q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (!existsSync(file)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const HOME = `http://127.0.0.1:${server.address().port}`, DEMO = HOME + '/reports/sell-lines-1230/';

const RESUME = 'Riley Example\nShift Lead, Wrenfield Market, 2020 - 2024\n- Handled cash handling for 4 registers\n- Customer service on the floor\n- Counted inventory every Sunday\nSkills: customer service, Spanish';
const POSTING = 'Store Supervisor at Quillhaven\nRequirements\n- Cash handling\n- Loss prevention\n- Customer service\n- Microsoft Excel\n- Forklift certification\n- Visual merchandising\nPreferred\n- Spanish\n- Kronos\nSalary: $48,000 to $54,000 a year';
const CHECKS = {
  gap: [POSTING, RESUME], good: ['Store Supervisor at Quillhaven, a busy market on the harbor with a friendly team.\nRequirements\n- Cash handling\n- Customer service\n- Spanish\n- Inventory counts\n', RESUME],
  thin: ['Quillhaven needs a helper. We are a friendly family place by the harbor and we would love to meet you soon. Come by any day.', RESUME]
};

async function walk(name, width, lane) {
  const at = `${name} ${width}: `, b = await engine(name, lane);
  try {
    const t = await b.tab(width), js = t.js, txt = (s) => js(`(document.querySelector(${JSON.stringify(s)}) || {}).innerText || ''`);
    const saw = async (label, s) => { if (SHOTS) await t.shot(join(SHOTS, `${name}-${width}-${label}.png`), s); };
    const open = async (query) => { await t.go(DEMO + query); await until(js, '!!window.ready && document.fonts.status === "loaded"'); };
    await open(''); same(at + 'the page is as wide as asked', await js('innerWidth'), width);
    for (const w of ['a', 'b']) {
      await open('?w=' + w); const ids = await js('ready');
      const off = await js(`[...document.querySelectorAll('.sl,.sl-quote,.sl button')].filter((n) => { const r = n.getBoundingClientRect(); return !r.width || r.right > innerWidth + .5 || r.left < 0 || n.scrollWidth > n.clientWidth + 1 || (n.nodeName === 'BUTTON' && r.height < 48); }).map((n) => n.className + ' ' + n.textContent)`);
      same(at + w + ': everything fits, buttons are tall enough', off, []);
      ok(at + w + ': no em dash, no hurry, no promise', !/\u2014|hurry|last chance|today only|guarantee|interview|landed|\bAI\b/i.test(await txt('#demo')), await txt('#demo'));
      same(at + w + ': one strong button in each state', await js(`[...document.querySelectorAll('.st')].filter((s) => s.querySelectorAll('.btn--main').length !== 1).map((s) => s.id)`), []);
      if (SHOTS) for (const id of ids) await saw(`${w}-${id}`, '#' + id);
    }
    // clicks and counts
    await open('?only=gap'); await t.click('.sl-gap .btn'); await until(js, 'counts.length >= 2');
    same(at + 'gap: shown and clicked are counted, nothing else', [await js('did'), await js('counts')], [['go'], ['shown', 'clicked'].map((k) => ['sell_line_' + k, { block: 'gap', wording: 'a', state: 'gap', page: 'demo' }])]);
    await open('?only=jobs-single'); await t.click('.sl-side .btn'); await t.click('.sl-acts > .btn'); await until(js, 'did.length === 2');
    same(at + 'jobs: the pack button and the ids', await js('did'), ['pack', ['demo-1', 'demo-2', 'demo-3', 'demo-4']]);
    await until(js, 'counts.length === 3'); same(at + 'jobs: counts carry no job', (await js('counts')).map((c) => c[1].state).sort(), ['single', 'single_main', 'single_pack']);
    const before = await js(`document.querySelector('.sl-jobs').id = 'same'`);
    await js(`nudge.update({ packUses: 0 })`); same(at + 'jobs: an update with the same facts moves nothing', await js(`!!document.getElementById('same')`), true);
    await js(`nudge.update({ packUses: 9 })`); same(at + 'jobs: a new pack changes the button', await txt('.sl-acts'), 'Get all 4 ready');
    await js(`window.calls = 0; nudge.update({ tailorAll: () => { calls++; return new Promise((_, no) => { window.fail = no; }); } })`);
    await js(`for (let i = 0; i < 3; i++) document.querySelector('.sl-acts .btn').click()`); same(at + 'jobs: three fast clicks are one order', [await js('calls'), await js(`document.querySelector('.sl-acts .btn').disabled`)], [1, true]);
    await js(`fail(new Error('no'))`); await until(js, `!document.querySelector('.sl-acts .btn').disabled`); same(at + 'jobs: a failure is said, and it can be tried again', await txt('.sl-status'), 'That did not go through. Please try again.');
    await js(`nudge.update({ jobs: [] })`); same(at + 'jobs: gone when nothing waits', await js(`document.querySelector('.host').childNodes.length`), 0);
    // one quote for a visit
    await open('?only=quote'); const first = await txt('.sl-quote'); await open('?only=quote'); await open('?only=quote');
    ok(at + 'quote: the same one for the visit', first.length > 20 && first === await txt('.sl-quote'), first);
    await t.click('[data-pay]'); await until(js, 'counts.length === 2'); same(at + 'quote: a click on the pay button counts', (await js('counts')).map((c) => c[0]), ['sell_line_shown', 'sell_line_clicked']);
    // the pay line
    await open('?only=pay-range'); same(at + 'pay: the line', (await txt('.sl-pay')).trim().split(/\n+/), ['This job lists $68,000 to $76,000 a year.', 'Your resume for it is $1.']);
    await js(`payline.update('<img src=x onerror="did.push(666)"> Pay: $19/hr <b>x</b>')`); await wait(60);
    same(at + 'pay: only the numbers come from the posting', [await txt('.sl-pay__job'), await js(`document.querySelectorAll('.sl-pay img, .host img').length + did.length`)], ['This job lists $19 an hour.', 0]);
    await js(`payline.update('Pay: competitive')`); same(at + 'pay: nothing stated, nothing shown', await js(`document.querySelectorAll('.sl-pay').length`), 0);

    // the real check, on two of its pages
    for (const pg of ['resume-grader', 'keyword-extractor']) for (const [state, [posting, resume]] of Object.entries(CHECKS)) {
      if (pg !== 'resume-grader' && state !== 'gap') continue;
      await t.go(`${HOME}/${pg}.html`); await until(js, `!!window.ATSGapOffer && !!window.ATSAnalytics && document.readyState === 'complete'`);
      await js(`window.sent = []; { const was = ATSAnalytics.track; ATSAnalytics.track = (e, p) => { sent.push([e, p]); was(e, p); }; } document.getElementById('jmJob').value = ${JSON.stringify(posting)}; document.getElementById('jmCv').value = ${JSON.stringify(resume)}; document.getElementById('jmRun').click(); true`);
      const id = at + `${pg}, ${state}: `, seen = await js(`(() => { const o = document.getElementById('jmOut'), f = o.firstElementChild, r = f.querySelector('.btn').getBoundingClientRect(); return { cls: f.className, head: f.querySelector('h3').innerText, have: o.querySelectorAll('.jm-hit').length, near: o.querySelectorAll('.jm-rows .is-near').length, miss: o.querySelectorAll('.jm-rows .is-miss').length, marks: [f.querySelectorAll('.sl-marks i').length, f.querySelectorAll('.is-have').length, f.querySelectorAll('.is-near').length], sell: o.querySelectorAll('.btn--main').length + [...document.querySelectorAll('main .btn--main, .rail .btn--main')].filter((n) => { const q = n.getBoundingClientRect(); return !o.contains(n) && n.id !== 'jmRun' && q.height && q.bottom > 0 && q.top < innerHeight && getComputedStyle(n).visibility === 'visible'; }).length, wide: document.documentElement.scrollWidth > innerWidth, sub: o.querySelector('.jm-sub').innerText, inView: r.top >= 0 && r.bottom <= innerHeight, resume: o.querySelector('.jm-res').textContent.length }; })()`);
      ok(id + 'one offer, first, on the first screen, no sideways scroll', seen.cls === `sl sl-gap is-${state}` && seen.sell === 1 && seen.inView && !seen.wide, seen);
      ok(id + 'the full list and the resume are open below', seen.resume > 100 && seen.have + seen.near + seen.miss > 0 === (state !== 'thin'), seen);
      if (state === 'thin') ok(id + 'no numbers', !/\d/.test(seen.head + seen.sub), seen);
      else { const all = seen.have + seen.near + seen.miss; ok(id + 'the numbers are the ones in the list', seen.head.includes(`asks for ${all} things`) && seen.head.includes(seen.have === all ? `all ${all}` : `shows ${seen.have}.`) && JSON.stringify(seen.marks) === JSON.stringify([all, seen.have, seen.near]), seen); }
      await wait(150); await saw(`check-${pg}-${state}`);
      if (state !== 'gap') continue;
      await until(js, 'sent.length > 0'); const told = JSON.stringify(await js('sent')); ok(id + 'the count carries no words of either text', !/quillhaven|wrenfield|riley|cash|48,000/i.test(told), told);
      await t.click('.sl-gap .btn'); await until(js, `location.pathname === '/tailor/' && [...document.querySelectorAll('textarea')].some((x) => /Quillhaven/.test(x.value))`);
      ok(id + 'resume and posting arrive on the Tailor page', /Wrenfield/.test(await js(`[...document.querySelectorAll('textarea')].map((x) => x.value).join(' ') + document.body.innerText`)));
    }
    ok(at + 'no word of either text left the computer', !/quillhaven|wrenfield/i.test(decodeURIComponent(t.outside.join(' ').replace(/%(?![0-9a-f]{2})/gi, '%25'))), t.outside);
    await t.close();
  } catch (e) { ok(at + 'the walk finished', false, String(e && e.stack || e)); } finally { await b.close(); }
}
const pairs = ['chromium', 'webkit'].filter((x) => !arg('--browser') || x === arg('--browser')).flatMap((x) => [390, 1440].filter((w) => !arg('--width') || w === +arg('--width')).map((w) => [x, w]));
await Promise.all(pairs.map(([x, w]) => walk(x, w, w === 390 ? 0 : 1)));   // a lane of its own for each width, also when the parts are started one by one
server.close();
console.log(`${count - bad} of ${count} checks pass (${wordChecks} on the words, the rest in ${pairs.map((p) => p.join(' ')).join(', ')})`);
process.exit(bad ? 1 : 0);
