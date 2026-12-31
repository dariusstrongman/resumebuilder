// test-job-match.mjs (12-30): the match for a saved job (assets/job-match.js) and "Find jobs like this" (assets/find-jobs.js).
//   node scripts/test-job-match.mjs [--only chromium|webkit] [--shots DIR] [--all]      exit 1 on any failure
// Every state of reports/dash-match-1230/ at 390 and 1440 wide, in Chromium and WebKit, and the time 60 jobs take.
// WebKit is Playwright's when it is installed, else WebKitGTK (apt install webkit2gtk-driver xvfb). A missing browser is a failure, not a skip.
// Nothing outside this computer is contacted: other hosts are refused, and what was asked for is read from the refusal.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname, arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SHOTS = arg('--shots'), ONLY = arg('--only'), wait = (ms) => new Promise((r) => setTimeout(r, ms));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, count = 0;
const ok = (name, good, seen) => { count++; if (!good) bad++; if (!good || process.argv.includes('--all')) console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 500)); };
const same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });
const SRC = { match: readFileSync(join(ROOT, 'assets/job-match.js'), 'utf8'), find: readFileSync(join(ROOT, 'assets/find-jobs.js'), 'utf8'), css: readFileSync(join(ROOT, 'assets/job-match.css'), 'utf8') };
await import('../assets/posting-match.js'); await import('../assets/find-jobs.js'); await import('../reports/dash-match-1230/world.js');
const { addresses } = globalThis.ATSFindJobs, { DEMO, ATSPosting } = globalThis;
const SECRET = /marisol|vantree|pinecrest|bright ?harbor|zanzibarian|rf scanners/i;
const reads = (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };

// ---- no browser
{
  for (const [n, s] of Object.entries(SRC)) {
    ok(n + ': no em dash, no HTML from text, no way to send or store', !/\u2014|innerHTML|outerHTML|insertAdjacent|document\.write|\bfetch\b|XMLHttp|sendBeacon|WebSocket|EventSource|new Image|Storage\b|indexedDB|cookie|gtag|import\(/.test(s), s.match(/\u2014|innerHTML|fetch|Storage/));
    ok(n + ': no word about AI, an ATS score or a partner', !/\bAI\b|ATS score|partner|guarantee/i.test(s));
  }
  same('the four sites, plain', addresses('Warehouse Supervisor', 'Dallas, TX'), [
    { name: 'LinkedIn', url: 'https://www.linkedin.com/jobs/search/?keywords=Warehouse%20Supervisor&location=Dallas%2C%20TX' },
    { name: 'Indeed', url: 'https://www.indeed.com/jobs?q=Warehouse%20Supervisor&l=Dallas%2C%20TX' },
    { name: 'Glassdoor', url: 'https://www.glassdoor.com/Job/jobs.htm?sc.keyword=Warehouse%20Supervisor&locKeyword=Dallas%2C%20TX' },
    { name: 'USAJOBS', url: 'https://www.usajobs.gov/Search/Results?k=Warehouse%20Supervisor&l=Dallas%2C%20TX' }]);
  const HOSTS = ['www.linkedin.com', 'www.indeed.com', 'www.glassdoor.com', 'www.usajobs.gov'];
  for (const t of ['a&l=x#y', '"><script>alert(1)</script>', '../../evil?x=1', 'https://evil.example', '\ud83d half', '😀'.repeat(150), 'C++ / C# & R', 'line\nbreak\u202eabc', 'Año Niño', 'x'.repeat(5000), '%00%0d%0a', '\\\\evil.example', '@evil.example']) for (const [i, a] of addresses(t, t).entries()) {
    const u = new URL(a.url), v = [...u.searchParams.values()];
    ok(`${a.name}: ${JSON.stringify(t.slice(0, 24))} stays inside its value`, u.protocol === 'https:' && u.host === HOSTS[i] && !u.hash && !u.username && [...u.searchParams.keys()].length === 2 && v[0] === v[1] && Array.from(v[0]).length <= 100 && !/[\u0000-\u001f\u202e]/.test(v[0]), a.url);
  }
  same('no title, no address', [addresses('', 'Dallas'), addresses('  \n', ''), addresses(null, undefined), addresses({}, [])], [[], [], [], []]);
  same('no place, no empty value', addresses('Cook', '').map((a) => new URL(a.url).search), ['?keywords=Cook', '?q=Cook', '?sc.keyword=Cook', '?k=Cook']);
  same('remote is a word where the site knows only towns', addresses('Cook', 'Remote, US').map((a) => new URL(a.url).search), ['?keywords=Cook%20remote', '?q=Cook&l=Remote', '?sc.keyword=Cook%20remote', '?k=Cook%20remote']);
  same('Hybrid is not part of a place', new URL(addresses('Cook', 'Dallas, TX (Hybrid)')[0].url).searchParams.get('location'), 'Dallas, TX');
  ok('the browser button switch is off', /var BROWSER_BUTTON = false;/.test(SRC.find));
}

// ---- a small server that remembers everything it was asked
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' }, asked = [];
const server = createServer(async (q, s) => {
  let body = ''; for await (const c of q) body += c;
  asked.push(q.url + '\n' + JSON.stringify(q.headers) + '\n' + body);
  const p = normalize(decodeURIComponent(q.url.split('?')[0])), f = join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
  if (!existsSync(f) || !TYPE[extname(f)]) { s.writeHead(404); return s.end(); }
  let out = readFileSync(f);
  if (q.url.includes('find-jobs.js') && /button-on/.test(q.headers.referer || '')) out = SRC.find.replace('BROWSER_BUTTON = false', 'BROWSER_BUTTON = true');
  s.writeHead(200, { 'content-type': TYPE[extname(f)], 'cache-control': f.endsWith('.woff2') ? 'max-age=600' : 'no-store' }); s.end(out);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.on('listening', r));
const PAGE = `http://127.0.0.1:${server.address().port}/reports/dash-match-1230/`;

// ---- one driver, two engines: go, js, click, type, shot
const { chromium, webkit } = createRequire(import.meta.url)('playwright');
async function open(name, width, lane) {
  const own = name === 'webkit' ? webkit : chromium, tall = width < 600 ? 844 : 900;
  if (existsSync(own.executablePath())) {
    const b = await own.launch(), c = await b.newContext({ viewport: { width, height: tall }, hasTouch: width < 600, isMobile: width < 600, deviceScaleFactor: SHOTS ? 2 : 1 }), p = await c.newPage(), out = [];
    await c.route('**/*', (r) => { const u = r.request().url(); if (u.startsWith('http://127.0.0.1')) return r.continue(); out.push(u + '\n' + JSON.stringify(r.request().headers())); return r.abort(); });
    return { out, p, js: (code) => p.evaluate(code), go: (u) => p.goto(u), click: (s) => p.locator(s).first().click({ timeout: 5000 }), type: (s, v) => p.locator(s).first().fill(v), shot: (f) => p.screenshot({ path: f, fullPage: true }), close: () => b.close() };
  }
  if (name !== 'webkit' || !existsSync('/usr/bin/WebKitWebDriver')) throw new Error(name + ' is not installed here');
  // The test browser's own toolbar would keep the window wider than a phone, so its buttons are drawn small. The page is untouched.
  const home = mkdtempSync(join(tmpdir(), 'jm-webkit-')); mkdirSync(join(home, 'gtk-3.0'));
  writeFileSync(join(home, 'gtk-3.0/gtk.css'), 'headerbar *,toolbar *,box>button,entry{min-width:0;padding:0;margin:0;border:0;-gtk-icon-transform:none} image{-gtk-icon-size:4px} headerbar image,toolbar image,entry image{opacity:0;-gtk-icon-source:none}');
  const env = { ...process.env, DISPLAY: ':' + (70 + lane), XDG_CONFIG_HOME: home, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '1', LIBGL_ALWAYS_SOFTWARE: '1' };
  const x = spawn('Xvfb', [env.DISPLAY, '-screen', '0', '1600x6000x24'], { stdio: 'ignore' }), d = spawn('WebKitWebDriver', ['--port=' + (4970 + lane)], { env, stdio: 'ignore' });
  const call = async (m, path, body) => { const r = await fetch(`http://127.0.0.1:${4970 + lane}${path}`, { method: m, body: body && JSON.stringify(body) }), v = (await r.json()).value; if (v && v.error) throw new Error(v.error + ': ' + v.message); return v; };
  for (let i = 0; ; i++) { try { await call('GET', '/status'); break; } catch (e) { if (i > 80) throw e; await wait(100); } }
  const made = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }), S = '/session/' + made.sessionId;
  const js = async (code) => { const v = await call('POST', S + '/execute/async', { script: 'const done = arguments[arguments.length - 1]; Promise.resolve().then(() => eval(arguments[0])).then((v) => done({ v: v === undefined ? null : v }), (e) => done({ e: String(e) }));', args: [code] }); if (v.e) throw new Error(v.e); return v.v; };
  const size = async (w, h) => { let bw = w, bh = h; for (let i = 0; i < 5; i++) { await call('POST', S + '/window/rect', { width: bw, height: bh }); await wait(150); const [iw, ih] = await js('[innerWidth, innerHeight]'); if (iw === w && ih === h) return; bw += w - iw; bh += h - ih; } };
  await size(width, tall);
  const el = async (s) => Object.values(await call('POST', S + '/element', { using: 'css selector', value: s }))[0];
  return { out: [], js, go: (u) => call('POST', S + '/url', { url: u }), click: async (s) => call('POST', `${S}/element/${await el(s)}/click`, {}),
    type: async (s, v) => { const e = await el(s); await call('POST', `${S}/element/${e}/clear`, {}); if (v) await call('POST', `${S}/element/${e}/value`, { text: v }); await js(`document.querySelector(${JSON.stringify(s)}).dispatchEvent(new Event('input', { bubbles: true }))`); },
    shot: async (f) => { const h = Math.min(5000, await js('document.documentElement.scrollHeight')); await size(width, Math.max(tall, h)); await wait(150); writeFileSync(f, Buffer.from(await call('GET', S + '/screenshot'), 'base64')); await size(width, tall); },
    close: async () => { await call('DELETE', S).catch(() => {}); d.kill(); x.kill(); await wait(200); rmSync(home, { recursive: true, force: true }); } };
}

// From inside the page: every way to send or store something is watched, and errors are kept.
const WATCH = `(() => { window.__out = []; window.__err = window.__err || []; addEventListener('error', (e) => __err.push(e.message)); addEventListener('unhandledrejection', (e) => __err.push(String(e.reason)));
  const f = window.fetch; window.fetch = (...a) => { __out.push('fetch ' + JSON.stringify(a)); return f(...a); };
  const s = XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send = function (b) { __out.push('xhr ' + b); return s.call(this, b); };
  navigator.sendBeacon = (u, b) => { __out.push('beacon ' + u + b); return true; }; window.WebSocket = class { constructor(u) { __out.push('socket ' + u); } };
  Storage.prototype.setItem = (k, v) => { __out.push('stored ' + k + v); }; })()`;

async function walk(name, width, lane) {
  const t = await open(name, width, lane), n = `${name} ${width}: `;
  const until = async (code, ms = 6000) => { for (const end = Date.now() + ms; ;) { if (await t.js(code)) return true; if (Date.now() > end) return false; await wait(40); } };
  const text = (s) => t.js(`(document.querySelector(${JSON.stringify(s)}) || {}).innerText || ''`), state = (s, f = 'full') => until(`document.querySelector('.${f}').dataset.state === '${s}'`);
  try {
    await t.go(PAGE); await wait(300); await t.go(PAGE); await t.js(WATCH); await t.js('document.fonts.ready.then(() => 1)');
    const WANT = { tailored: 'match', latest: 'match', applied: 'match', all: 'match', noresume: 'resume', noposting: 'posting', nopostinglist: 'posting', unnamed: 'match', unsafe: 'match' };
    for (const [s, want] of Object.entries(WANT)) {
      await t.js(`location.hash = '${s}'; show('${s}')`);
      ok(n + s + ': arrives', await state(want) && await state(want, 'small'), await t.js("[...document.querySelectorAll('[data-state]')].map((e) => e.dataset.state)"));
      const look = await t.js(`(() => { const all = [...document.querySelectorAll('.jmx *,.fj *')], css = (e) => getComputedStyle(e);
        return { wide: document.documentElement.scrollWidth > innerWidth, out: all.filter((e) => !e.closest('.jmx--small,.jmx-sr') && !e.matches('.jmx-sr') && e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).length,
          hidden: [...document.querySelectorAll('.full *')].filter((e) => !e.matches('.jmx-sr') && (css(e).filter !== 'none' || css(e).display === 'none' || +css(e).opacity < 1 || (e.scrollHeight > e.clientHeight + 4 && /hidden|auto|scroll/.test(css(e).overflowY)))).map((e) => e.className),
          low: [...document.querySelectorAll('.jmx a,.jmx button,.fj a,.fj input')].filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent), small: [...document.querySelectorAll('.jmx *,.fj *')].filter((e) => parseFloat(css(e).fontSize) < 13).length,
          small2: document.querySelector('.small').getBoundingClientRect().height, tags: [...new Set([...document.querySelectorAll('.small *')].map((e) => e.tagName))].join(), text: document.getElementById('page').innerText }; })()`);
      ok(n + s + ': fits, nothing hidden, tall enough to tap, readable size', !look.wide && !look.out && !look.hidden.length && !look.low.length && !look.small, { ...look, text: 0 });
      ok(n + s + ': the row is 40 high and only spans', look.small2 === 40 && /^(?:SPAN|B|,)+$/.test(look.tags), [look.small2, look.tags]);
      ok(n + s + ': no em dash, percent score, ATS score, undefined', !/\u2014|\bATS score|undefined|null|NaN|\[object/.test(look.text) && !/\b(?:match|score)\W+\d+ ?%/i.test(look.text));
      if (SHOTS) await t.shot(join(SHOTS, `${name}-${width}-${s}.png`));
    }
    // The numbers are the free check's own numbers.
    for (const [s, cv] of [['latest', DEMO.latest], ['tailored', DEMO.tailored]]) {
      const r = ATSPosting.check(DEMO.posting, cv), all = r.skills.concat(r.conds.filter((c) => !c.form)).filter((x) => !x.or), of = (v) => all.filter((x) => x.status === v).length;
      await t.js(`show('${s}')`); await state('match', 'small');
      same(n + s + ': the same count as the free check', await text('.full h3'), `Your resume shows ${of('have')} of ${all.length} things the posting asks for`);
      same(n + s + ': all of them are listed', await t.js("['miss','near','have'].map((k) => document.querySelectorAll('.full li.is-' + k).length)"), [of('miss'), of('near'), of('have')]);
      ok(n + s + ': the row says the same', (await text('.small .jmx-s1')) === `${of('have')} of ${all.length} things the posting asks for`, await text('.small .jmx-s1'));
      ok(n + s + ': says what it is and which resume', /not a score, and no employer sees it/.test(await text('.full')) && (await text('.full')).includes(s === 'latest' ? 'your latest resume' : 'the resume you tailored for this job'));
      ok(n + s + ': one next step, and only what is true', (await t.js("document.querySelectorAll('.jmx-next').length")) === 1 && /Warehouse management system\s+The posting requires it\. Add it only if you have done it/.test(await text('.jmx-next')) && /Add only what you have done/.test(await text('.full')), await text('.jmx-next'));
    }
    ok(n + 'tailored: the change is shown', /Since tailoring, your resume also shows inventory management, safety training and scheduling\./.test(await text('.jmx-change')), await text('.jmx-change'));
    await t.js("show('latest')"); ok(n + 'latest resume: no change is claimed', !(await text('.jmx-change')));
    for (const [why, early] of [['same text', 'DEMO.tailored'], ['only the name differs', "DEMO.tailored.replace('Marisol', 'Mari')"], ['earlier text unknown', 'undefined'], ['too short', "'hello'"]]) {
      await t.js(`(() => { show('latest'); const j = DEMO.states.tailored[0]; mounted[0].update({ ...j, id: 'x' }, { earlierText: ${early} }); })()`);
      ok(n + 'no change shown: ' + why, !(await text('.jmx-change')) && /tailored for this job/.test(await text('.full')));
    }
    await t.js("show('tailored'); mounted[0].update({ ...DEMO.states.tailored[0], resume: { text: DEMO.latest } }, { earlierText: DEMO.tailored })");
    ok(n + 'something lost is said too', /no longer shows/.test(await text('.jmx-change')) && !/also shows/.test(await text('.jmx-change')));
    await t.js("show('noresume')"); ok(n + 'no resume: the same number of things, none marked', /asks for 17 things/.test(await text('.full h3')) && (await text('.small .jmx-s1')) === 'Asks for 17 things' && !(await t.js("document.querySelectorAll('.full .is-have,.full .is-miss,.jmx-next').length")), await text('.full h3'));
    // Stages.
    for (const [stage, want] of [['saved', /Add it only if you have done it/], ['applied', /Be ready for a question about/], ['interview', /Be ready for a question about/], ['offer', null], ['closed', null]]) {
      await t.js(`show('latest'); mounted[0].update({ ...DEMO.states.latest[0], stage: '${stage}' })`); const s = await text('.jmx-next');
      ok(n + stage + ': the next step fits', want ? want.test(s) : s === '', s);
    }
    await t.js("show('all')"); ok(n + 'nothing missing says so', /then apply/.test(await text('.jmx-next')) && !(await t.js("document.querySelectorAll('.full .is-miss,.full .is-near').length")), await text('.full'));
    // The same input again touches nothing; a new one does.
    same(n + 'the same job again changes nothing', await t.js("(() => { show('latest'); const k = document.querySelector('.full').firstChild; mounted[0].update({ ...DEMO.states.latest[0], notes: 'x', updated_at: 'y' }); const a = k === document.querySelector('.full').firstChild; mounted[0].update(null, { resumeText: DEMO.tailored }); return [a, k === document.querySelector('.full').firstChild]; })()"), [true, false]);
    // No posting: ask, too short, could not save, saved.
    await t.js("show('noposting'); mounted[0].update(null, { onPosting: () => Promise.reject(new Error('no')) })");
    ok(n + 'no posting: the link to it is there', await t.js("(() => { const a = document.querySelector('.full a'); return a.href === 'https://jobs.example.com/4410' && a.rel === 'noopener noreferrer' && a.target === '_blank'; })()"));
    await t.type('.full textarea', 'too short'); await t.click('.full button');
    ok(n + 'too short is explained, focus goes back', /at least a paragraph/.test(await text('.jmx-say')) && await t.js("document.activeElement.tagName === 'TEXTAREA'"));
    await t.js("document.querySelector('.full textarea').value = DEMO.posting"); await t.click('.full button');
    ok(n + 'could not save: said, and the text stays', await until("/could not save/.test(document.querySelector('.jmx-say').textContent)") && await t.js("document.querySelector('.full textarea').value === DEMO.posting"));
    await t.js("mounted[0].update({ ...DEMO.states.noposting[0], notes: 'later' })");
    ok(n + 'a refresh of the list keeps the typed text', await t.js("document.querySelector('.full textarea').value === DEMO.posting"));
    await t.js("window.__saved = 0; mounted[0].update(null, { onPosting: (x, j) => { __saved += (x === DEMO.posting && j.id === 'job-1') ? 1 : 100; } })"); await t.click('.full button');
    ok(n + 'saved: the match takes its place and the focus', await state('match') && await t.js("__saved === 1 && document.activeElement.matches('.full h3')"));
    await t.js("show('noposting'); mounted[0].update(null, { onPosting: () => new Promise((r) => setTimeout(r, 200)) }); document.querySelector('.full textarea').value = DEMO.posting"); await t.click('.full button');
    await t.js("mounted[0].update({ ...DEMO.states.nopostinglist[0], id: 'other' })"); await wait(400);
    ok(n + 'a save that ends late does not land on another job', await t.js("document.querySelector('.full').dataset.state === 'posting'"));
    await t.js("show('nopostinglist')"); ok(n + 'an address that is not a web page is no link', !(await t.js("document.querySelectorAll('.full a,.full textarea').length")));
    // Text stays text.
    await t.js("show('unsafe')"); await wait(150);
    ok(n + 'text from the job never becomes a tag', await t.js("!window.__hit && !document.querySelector('.jmx img,.jmx script,.fj img,.fj script')"));
    // Odd input.
    same(n + 'odd input does not throw', await t.js("(() => { const h = document.createElement('div'); document.body.append(h); const r = [undefined, null, {}, { posting: 5, resume: 'x', url: {} }, { posting: 'a'.repeat(200), resume: { text: 7 } }].map((j) => { const m = ATSJobMatch.mount(h, j); const s = h.dataset.state; m.destroy(); m.destroy(); m.update({}); return [s, h.childNodes.length, h.className]; }); const f = ATSFindJobs.mount(h); f.update(null); f.destroy(); f.update({ title: 'x' }); r.push(h.childNodes.length); h.remove(); return r; })()"), [['posting', 0, ''], ['posting', 0, ''], ['posting', 0, ''], ['posting', 0, ''], ['resume', 0, ''], 0]);
    // Find jobs.
    await t.js("show('latest')");
    const links = () => t.js("[...document.querySelectorAll('.fj a')].map((a) => [a.firstChild.data, a.getAttribute('href')])");
    same(n + 'links: the four sites', await links(), addresses('Warehouse Supervisor', 'Dallas, TX').map((a) => [a.name, a.url]));
    ok(n + 'links: new tab, no referrer', await t.js("[...document.querySelectorAll('.fj a')].every((a) => a.target === '_blank' && a.rel === 'noopener noreferrer' && a.referrerPolicy === 'no-referrer') && !document.querySelector('.fj img')"));
    ok(n + 'the browser button is not mentioned', !/browser button/i.test(await t.js("document.body.innerHTML.replace(/<script[^]*?<\\/script>/g, '')")));
    await t.type('.fj input', 'Shift Lead'); same(n + 'typing changes the links', await links(), addresses('Shift Lead', 'Dallas, TX').map((a) => [a.name, a.url]));
    await t.js("mounted[2].update({ title: 'Warehouse Supervisor', place: 'Irving, TX' })"); same(n + 'an update keeps what was typed', await links(), addresses('Shift Lead', 'Irving, TX').map((a) => [a.name, a.url]));
    await t.js("mounted[2].update({ title: 'Cook' })"); same(n + 'another job replaces it', await links(), addresses('Cook', 'Irving, TX').map((a) => [a.name, a.url]));
    await t.type('.fj input', '');
    ok(n + 'no title: no address, and it says why', (await links()).every((a) => a[1] === null) && /Add a job title first/.test(await text('.fj')));
    if (SHOTS) await t.shot(join(SHOTS, `${name}-${width}-notitle.png`));
    await t.js("document.querySelector('.fj a').click()"); ok(n + 'no title: a press leads to the title', await t.js("document.activeElement === document.querySelector('.fj input')"));
    if (t.p) {
      await t.type('.fj input', 'Shift Lead'); const pop = t.p.context().waitForEvent('page'); await t.click('.fj a'); const tab = await pop; await wait(300); await tab.close();
      ok(n + 'one press, one address, no referrer', t.out.length === 1 && t.out[0].startsWith(addresses('Shift Lead', 'Irving, TX')[0].url) && !/"referer"|127\.0\.0\.1/i.test(t.out[0]), t.out);
    }
    // 60 jobs: heights before and after, none left waiting once seen.
    await t.js("scrollTo(0, 0); show('list')");
    const tall = "[...document.querySelectorAll('.row')].map((r) => r.getBoundingClientRect().height)", before = await t.js(tall);
    ok(n + '60 jobs: rows far below wait their turn', await until("document.querySelector('.row .jmx').dataset.state === 'match'") && (await t.js("document.querySelectorAll('[data-state=wait]').length")) > 20, await t.js("[innerHeight, document.querySelectorAll('[data-state=wait]').length, document.querySelector('.row .jmx').dataset.state, document.querySelectorAll('.row').length]"));
    if (SHOTS) await t.shot(join(SHOTS, `${name}-${width}-list.png`));
    for (let i = 0; i < 60; i += 4) { await t.js(`document.querySelectorAll('.row')[${i}].scrollIntoView({ block: 'center', behavior: 'instant' })`); await wait(60); }
    ok(n + '60 jobs: every row has its answer', await until("!document.querySelector('[data-state=wait]')", 10000), await t.js("document.querySelectorAll('[data-state=wait]').length"));
    same(n + '60 jobs: no row changed its height', await t.js(tall), before);
    same(n + 'destroyed: nothing is left behind', await t.js("(() => { const h = [...document.querySelectorAll('.row .jmx')]; mounted.forEach((m) => m.destroy()); return h.filter((x) => x.childNodes.length || x.className || x.dataset.state).length; })()"), 0);
    // What left the page.
    same(n + 'nothing was sent or stored from inside', await t.js('__out'), []);
    ok(n + 'only the demo’s own files were asked for', await t.js("performance.getEntriesByType('resource').every((e) => /^http:\\/\\/127\\.0\\.0\\.1:\\d+\\/(?:assets\\/[\\w.\\/-]+|reports\\/dash-match-1230\\/world\\.js)$/.test(e.name) || !e.name.startsWith('http://127'))"));
    same(n + 'no script errors', await t.js('__err'), []);
    await t.go(PAGE + '?button-on'); ok(n + 'with the switch on, the line is there', /ATSHack browser button can bring it back here/.test(await text('.fj')));
  } catch (e) { ok(n + 'the walk finished', false, String(e.stack)); }
  await t.close();
}

// ---- time for 60 jobs, alone on the machine, also on a processor four times slower
async function speed() {
  for (const slow of [1, 4]) {
    const t = await open('chromium', 1440, 0), dev = await t.p.context().newCDPSession(t.p);
    await dev.send('Emulation.setCPUThrottlingRate', { rate: slow });
    await t.go(PAGE + '#nopostinglist'); await wait(500);   // no check has run yet: the first one is the slowest
    const r = await t.js(`(async () => { const long = [], shift = [], each = [], real = ATSPosting.check; ATSPosting.check = (...a) => { const t = performance.now(); try { return real(...a); } finally { each.push(performance.now() - t); } }; new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push(e.duration))).observe({ type: 'longtask' }); new PerformanceObserver((l) => l.getEntries().forEach((e) => shift.push(e.value))).observe({ type: 'layout-shift' });
      const done = (n) => document.querySelectorAll('.row [data-state]:not([data-state=wait])').length >= n, till = async (f) => { while (!f()) await new Promise((x) => setTimeout(x, 5)); };
      await new Promise((x) => setTimeout(x, 100)); const t0 = performance.now(); show('list'); const mount = performance.now() - t0;
      const near = [...document.querySelectorAll('.row')].filter((e) => e.getBoundingClientRect().top < innerHeight).length; await till(() => done(near)); const first = performance.now() - t0;
      const rows = [...document.querySelectorAll('.row')]; const t1 = performance.now(); for (let i = 0; i < 60; i += 5) { rows[i].scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise((x) => setTimeout(x, 30)); } await till(() => !document.querySelector('[data-state=wait]')); const all = performance.now() - t1;
      await new Promise((x) => setTimeout(x, 200)); const t2 = performance.now(); show('list'); const again = performance.now() - t2, wait = document.querySelectorAll('[data-state=wait]').length;
      await new Promise((x) => setTimeout(x, 300)); const warm = each.slice(1).sort((a, b) => a - b); return { one: each[0], typical: warm[warm.length >> 1], checks: each.length, mount, first, all, again, wait, longest: Math.max(0, ...long), long: long.length, shift: shift.reduce((a, b) => a + b, 0) }; })()`);
    const ms = (x) => Math.round(x) + ' ms';
    console.log(`60 jobs, processor ${slow}x slower: mount ${ms(r.mount)}, rows on screen answered after ${ms(r.first)}, all while scrolling ${ms(r.all)}, first check ${ms(r.one)}, then ${ms(r.typical)} each (${r.checks}), longest piece ${r.longest ? ms(r.longest) : 'under 50 ms'}, second visit ${ms(r.again)}`);
    ok('60 jobs: mounted at once', r.mount < 60 * slow, r); ok('60 jobs: no piece holds the page long', r.longest < (slow === 1 ? 100 : 350), r);
    ok('60 jobs: remembered on the second visit', r.wait === 0, r); ok('60 jobs: nothing jumps', r.shift < 0.001, r);
    await t.close();
  }
}

if (ONLY !== 'webkit') await speed();
await Promise.all([['chromium', 390], ['chromium', 1440], ['webkit', 390], ['webkit', 1440]].filter((j) => !ONLY || j[0] === ONLY).map(([b, w], i) => walk(b, w, i).catch((e) => ok(`${b} ${w}: opened`, false, String(e)))));
ok(`none of ${asked.length} requests carries a word of a resume or a posting`, asked.length > 20 && !asked.some((a) => SECRET.test(reads(a))), asked.find((a) => SECRET.test(reads(a))));
server.closeAllConnections(); server.close();
console.log(bad ? `JOB MATCH: ${bad} of ${count} FAILED` : `JOB MATCH OK: ${count} checks`);
process.exit(bad ? 1 : 0);
