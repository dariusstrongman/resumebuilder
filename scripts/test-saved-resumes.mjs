// test-saved-resumes.mjs: the list of saved resumes and its window (assets/saved-resumes.js, mount(host, ...)), on the demo page, in Chromium and
// WebKit at 390 and 1440 wide. Invented people only; nothing leaves this computer.
// Run: node scripts/test-saved-resumes.mjs [--engine chromium|webkit] [--width 390|1440] [--shots DIR]      exit 1 on any failure
// WebKit: Playwright's when it is installed, else WebKitGTK (apt install webkit2gtk-driver xvfb).
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
let pw; try { pw = createRequire(import.meta.url)('playwright'); } catch (e) { pw = createRequire(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'x.js'))('playwright'); }
const ROOT = fileURLToPath(new URL('..', import.meta.url)), arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SHOTS = arg('--shots'); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), J = JSON.stringify;
let bad = 0, count = 0;
const ok = (name, good, seen) => { count++; if (!good) { bad++; console.log('FAIL', name, J(seen ?? '').slice(0, 400)); } };

{ // the file as written
  const src = readFileSync(join(ROOT, 'assets/saved-resumes.js'), 'utf8'), mine = src.slice(src.indexOf('The dashboard\'s list of saved resumes'));
  ok('makes no request of its own', !/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|supabase/.test(mine));
  ok('never writes HTML', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(mine));
  ok('no em dash in the words', !/'[^'\n]*\u2014[^'\n]*'/.test(mine.replace(/\[[^\]\n]*\]/g, '')));
  ok('what the pages promise is still what this says', /Your saved resumes stay until you delete them\. Without Pro, their PDF and Word files are deleted after 30 days\./.test(readFileSync(join(ROOT, 'account.html'), 'utf8')) && /Your saved resumes stay until you delete them\. Without Pro, their PDF and Word files are deleted after 30 days\./.test(readFileSync(join(ROOT, 'account-flow.html'), 'utf8')) && /until you delete them or close your account\. Without Pro, their PDF and Word files are deleted after 30 days\./.test(readFileSync(join(ROOT, 'privacy.html'), 'utf8')) && /KEEP_DAYS = 30/.test(mine));
  // 01-01: a saved resume is free, so no page sells it with Pro. Pro keeps the files
  const sold = ['index', 'pricing', 'pro', 'help', 'contact', 'terms', 'ats', 'success', 'account', 'account-flow', 'pay-once-resume-tools', 'vs-teal'].filter((p) => /resume history|saved history|Every resume saved|Pro saves (your|them)/i.test(readFileSync(join(ROOT, p + '.html'), 'utf8'))); ok('no page sells saved resumes with Pro', !sold.length && !/Every resume saved|Pro saves/.test(src + readFileSync(join(ROOT, 'assets/plan-page.js'), 'utf8')), sold);
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const site = createServer((q, s) => { const f = join(ROOT, normalize(decodeURIComponent(q.url.split('?')[0]))); if (!existsSync(f) || f.endsWith('/')) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Security-Policy': "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:", 'Content-Type': TYPES[extname(f)] || 'application/octet-stream', 'Cache-Control': 'max-age=600' }); s.end(readFileSync(f)); });
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const HOME = 'http://127.0.0.1:' + site.address().port, DEMO = HOME + '/reports/dash-resumes-1230/demo.html?slow=60&';

// ---- one driver, two engines: go, js, click, type, key, shot
const KEY = { Enter: '\uE007', Escape: '\uE00C', Tab: '\uE004', ArrowDown: '\uE015', ArrowRight: '\uE014' };
async function engine(name, lane) { const own = pw[name]; return existsSync(own.executablePath()) ? viaPlaywright(own) : viaDriver(lane); }
async function viaPlaywright(type) {
  const b = await type.launch(type.name() === 'chromium' ? { args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] } : {});
  return { name: type.name() + ' ' + b.version(), close: () => b.close(), async tab(width) {
    const c = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, isMobile: width < 600, timezoneId: 'America/Chicago', deviceScaleFactor: SHOTS ? 2 : 1 }), p = await c.newPage();
    return { go: (u) => p.goto(u), js: (code) => p.evaluate(code), click: (s) => (width < 600 ? p.locator(s).first().tap({ timeout: 6000 }) : p.locator(s).first().click({ timeout: 6000 })), type: (s, v) => p.locator(s).first().fill(v), key: (k) => p.keyboard.press(k), shot: (f) => p.screenshot({ path: f }) };
  } };
}
async function viaDriver(lane) {
  const bin = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser'; if (!existsSync(bin)) throw new Error('no WebKit here: apt install webkit2gtk-driver xvfb');
  // the test browser's own toolbar would keep the window wider than a phone: its buttons are drawn small, the page is untouched
  const home = mkdtempSync(join(tmpdir(), 'svr-webkit-')); mkdirSync(join(home, 'gtk-3.0')); writeFileSync(join(home, 'gtk-3.0/gtk.css'), 'headerbar *,toolbar *,box>button,entry{min-width:0;padding:0;margin:0;border:0;-gtk-icon-transform:none} image{-gtk-icon-size:4px} headerbar image,toolbar image,entry image{opacity:0;-gtk-icon-source:none}');
  const screen = ':' + (80 + lane), port = 4970 + lane, env = { ...process.env, DISPLAY: screen, XDG_CONFIG_HOME: home, TZ: 'America/Chicago', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '1', LIBGL_ALWAYS_SOFTWARE: '1' };
  const x = spawn('Xvfb', [screen, '-screen', '0', '1600x1200x24'], { stdio: 'ignore' }); await wait(400); const d = spawn('WebKitWebDriver', ['--port=' + port], { env, stdio: 'ignore' });
  const call = async (m, p, body) => { const r = await fetch('http://127.0.0.1:' + port + p, { method: m, body: body && J(body) }), v = (await r.json()).value; if (v && v.error) throw new Error(v.error + ': ' + v.message); return v; };
  for (let i = 0; ; i++) { try { await call('GET', '/status'); break; } catch (e) { if (i > 60) throw e; await wait(100); } }
  let S = '';
  return { name: 'WebKitGTK', close: async () => { await call('DELETE', S).catch(() => {}); d.kill(); x.kill(); rmSync(home, { recursive: true, force: true }); }, async tab(width) {
    S = '/session/' + (await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: bin, args: ['--automation'] } } } })).sessionId; const tall = width < 600 ? 844 : 900;
    const js = async (code) => { const v = await call('POST', S + '/execute/async', { script: 'const done = arguments[arguments.length - 1]; Promise.resolve().then(() => eval(arguments[0])).then((v) => done({ v: v === undefined ? null : v }), (e) => done({ e: String(e) }));', args: [code] }); if (v.e) throw new Error(v.e); return v.v; };
    let w = width, h = tall; for (let i = 0; i < 5; i++) { await call('POST', S + '/window/rect', { width: w, height: h }); await wait(120); const [iw, ih] = await js('[innerWidth, innerHeight]'); if (iw === width && ih === tall) break; w += width - iw; h += tall - ih; }
    const el = async (s) => { for (let i = 0; ; i++) { try { return Object.values(await call('POST', S + '/element', { using: 'css selector', value: s }))[0]; } catch (e) { if (i > 40) throw e; await wait(80); } } };
    const press = (k) => call('POST', S + '/actions', { actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value: KEY[k] || k }, { type: 'keyUp', value: KEY[k] || k }] }] });
    return { js, key: press, go: (u) => call('POST', S + '/url', { url: u }), async click(s) { const e = await el(s); await js(`document.querySelector(${J(s)}).scrollIntoView({block:'center'})`); await call('POST', `${S}/element/${e}/click`, {}); },
      async type(s, v) { await el(s); await js(`(() => { const e = document.querySelector(${J(s)}); e.focus(); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); })()`); await call('POST', `${S}/element/${await el(s)}/value`, { text: v }); },
      shot: async (f) => writeFileSync(f, Buffer.from(await call('GET', S + '/screenshot'), 'base64')) };
  } };
}

const act = (n) => `[data-act="${n}"]`, row = (n) => `.svr-list > .svr-row:nth-child(${n}) `;
async function run(name, width, lane) {
  const E = await engine(name, lane), t = await E.tab(width), at = `${name} ${width}: `;
  const until = async (code, ms = 9000) => { const end = Date.now() + ms; for (;;) { let v; try { v = await t.js(code); } catch (e) { v = false; } if (v) return v; if (Date.now() > end) throw new Error('never true: ' + code.slice(0, 160)); await wait(40); } };
  const text = (s) => t.js(`(document.querySelector(${J(s)}) || {}).innerText || ''`), log = () => t.js('window.__log'), rows = () => t.js(`document.querySelectorAll('.svr-list > .svr-row').length`), has = (s) => `!!document.querySelector(${J(s)})`, focus = () => t.js(`document.activeElement.getAttribute('data-act') || document.activeElement.tagName`);
  const open = async (q) => { await t.go(DEMO + q); await until('window.list'); await t.js(`(window.__errs = [], addEventListener('error', (e) => __errs.push(e.message)), addEventListener('unhandledrejection', (e) => __errs.push(String(e.reason))), document.fonts.ready.then(() => 1))`); };
  const well = async (what) => { const v = await t.js(`[document.documentElement.scrollWidth - ${width}, window.__errs, [...document.querySelectorAll('.svr button, .svr a, .svr input[type=search]')].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height < 36).map((e) => e.textContent)]`); ok(at + what + ': no sideways scroll, no errors, nothing too small to tap', v[0] <= 0 && !v[1].length && !v[2].length, v); if (SHOTS) await t.shot(join(SHOTS, `${name}-${width}-${what.replace(/\W+/g, '-')}.png`)); };
  const fail = (names) => t.js(`(window.__fail.length = 0, window.__fail.push(...${J(names)}), 1)`);
  const say = async (what, run) => { try { await run(); } catch (e) { ok(at + what, false, e.message.slice(-380)); } };

  await say('none', async () => {
    await open('n=0'); ok(at + 'one first step when there is nothing, and one quiet link to the free builder', await t.js(`document.querySelectorAll('.svr a, .svr button:not([hidden])').length === 2 && document.querySelector('.svr-empty a').getAttribute('href') === '/tailor/' && document.querySelector('.svr-empty__note a').getAttribute('href') === '/builder/'`)); await well('none');
  });
  await say('one', async () => { await open('n=1'); ok(at + 'one: no Select, no search', await t.js(`!document.querySelector('[data-act=pick]') && document.querySelector('.svr-find').hidden`) && await rows() === 1); await well('one'); });
  await say('names', async () => {
    await open('n=4'); const got = await t.js(`[...document.querySelectorAll('.svr-row')].map((r) => [r.querySelector('.svr-name').textContent, (r.querySelector('.svr-firm') || {}).textContent || ''])`);
    ok(at + 'named by job and company; a typed name wins; no made-up company', J(got) === J([['Operations Manager', 'Larkspur Supply Co.'], ['Operations Manager', 'Bright Harbor Foods'], ['The one for Dana\u2019s referral', 'Logistics Coordinator at Oakhollow Homes'], ['Inventory Analyst Resume', 'Tailored']]), got);
    ok(at + 'the file line only beside the file that goes soon', await t.js(`[...document.querySelectorAll('.svr-row')].map((r) => +!!r.querySelector('.svr-file')).join('')`) === '0001');
    ok(at + 'delete is only in the menu', await t.js(`[...document.querySelectorAll('.svr ${act('delete')}')].every((b) => b.closest('.svr-menu__list').hidden)`));
    await t.click(row(2) + act('tailor')); await t.click(row(2) + act('menu')); await t.click(row(2) + act('edit')); ok(at + 'tailor and edit reach the page', J(await log()) === J([['tailorAgain', 'r-1'], ['edit', 'r-1']]), await log());
    ok(at + 'edit is also a link', await t.js(`document.querySelector('.svr ${act('edit')}').getAttribute('href')`) === '#edit/r-0'); await well('four');
    const d = await t.js(`(() => { const l = ATSSavedResumes, at = '2026-12-20T15:04:00Z', n = (r, j) => l.describe(Object.assign({ id: 'a', created_at: at }, r), j); return [
      n({ title: 'Resume', target_role: 'Cook', target_company: 'Maple & Main' }).full, n({ title: 'My pick', target_role: 'Cook' }).full, n({ title: 'Cook', target_role: 'Cook', renamed: true, target_company: 'Maple & Main' }).full,
      n({ title: null }).full, n({ target_role: 'Cook', target_company: 'Unknown' }).full, n({ target_role: 'Cook', target_company: 'Staffwell Partners', posting_text: 'Maple & Main is hiring a cook.' }).full,
      n({ target_role: 'Cook', target_company: 'Old Name' }, [{ id: 'j', resume_id: 'a', company: 'Fernbrook Dairy' }]).full, n({ target_role: 'Cook' }, [{ id: 'j', resume_id: 'a', company: 'A Foods' }, { id: 'k', resume_id: 'a', company: 'B Foods' }]).full,
      n({ title: 'Riley Example', tailored_resume_text: 'RILEY EXAMPLE\\n\\nEXPERIENCE\\n**LINE COOK** | Grill\\t2020 to Present' }).full]; })()`);
    ok(at + 'naming rules', J(d) === J(['Cook at Maple & Main', 'My pick', 'Cook', 'General Resume', 'Cook', 'Cook at Maple & Main', 'Cook at Fernbrook Dairy', 'Cook', 'Line Cook Resume, General']), d);
    const f = await t.js(`(() => { const l = ATSSavedResumes, r = (days) => ({ created_at: new Date(Date.now() - days * 864e5).toISOString() }); return [l.fileLine(r(26), 'pro_monthly'), l.fileLine(r(26), ''), l.fileLine(r(5), 'free'), l.fileLine(r(31), 'free'), l.fileLine(r(26), 'free')]; })()`);
    ok(at + 'files: nothing for Pro, unknown plan, a new file or one already gone', f.slice(0, 4).join('') === '' && /30|deleted after/.test(f[4]), f);
    const twin = await t.js(`(() => { const h = document.createElement('div'); document.body.append(h); const r = (id, at) => ({ id, target_role: 'Cook', target_company: 'Maple & Main', created_at: at }); const m = ATSSavedResumes.mount(h, { resumes: [r(1, '2026-12-20T15:04:00Z'), r(2, '2026-12-20T18:09:00Z'), r(3, '2026-12-20T18:09:20Z')] }); const v = [...h.querySelectorAll('.svr-who')].map((x) => x.textContent); m.destroy(); const left = h.childNodes.length; h.remove(); return [new Set(v).size, left]; })()`);
    ok(at + 'three alike are still told apart, and destroy leaves nothing', J(twin) === '[3,0]', twin);
  });
  await say('eighty', async () => {
    const most = width < 1100 ? 5 : 7, lines = (n) => until(`document.querySelectorAll('.svr-lines .svr-row').length === ${n}`);
    await open('n=80'); ok(at + 'a shelf of the newest, newest first', await rows() === most && await t.js(`(() => { const d = [...document.querySelectorAll('.svr-list .svr-open')].map((b) => Date.parse(b.getAttribute('aria-label').split(', ').slice(-2).join(', '))); return d.every((x, i) => !i || x <= d[i - 1]); })()`)); await well('eighty');
    await t.click(act('older')); await lines(80 - most); ok(at + 'all 80', true); await t.click(act('older')); await until(has('.svr-pile')); await t.type('.svr-find input', 'fleet summit'); await lines(8); ok(at + 'search by job and company', true); await well('search');
    await t.type('.svr-find input', '<b>zz'); await until(has('.svr-none')); ok(at + 'nothing found, as plain text', (await text('.svr-none')).includes('<b>zz')); await t.click(act('clear')); ok(at + 'search cleared', await rows() === most);
    await t.click(row(2) + act('menu')); await t.click(row(2) + act('pick')); await t.click(row(4) + '.svr-tick input'); ok(at + 'Select: the card or its box', (await text('.svr-bar__n')) === '2 selected', await text('.svr-bar__n')); await well('select');
    await t.click(act('delete-picked')); await until(has('.svr-ask[open]')); ok(at + 'several always ask first', /Delete 2 resumes\?/.test(await text('.svr-ask')) && !(await log()).length); await well('several'); await t.click('.svr-ask .svr-btn--bad');
    await until(has('.svr-toast__btn')); ok(at + 'both gone, one call', (await text('.svr-count')) === '78 saved' && J(await log()) === J([['remove', ['r-1', 'r-3']]]), await log()); await t.click('.svr-toast__btn'); await until(`document.querySelector('.svr-count').textContent === '80 saved'`); ok(at + 'and both back', true);
  });
  await say('words first', async () => {
    const box = `(() => { const r = document.querySelector('.svr-win .svr-paper:not([hidden]) :is(.svr-sheet, .paper__page)').getBoundingClientRect(); return [r.left, r.top, r.width].map(Math.round); })()`;
    await t.go(DEMO.replace('slow=60', 'slow=1500') + 'n=4'); await until('window.list'); await t.js(`(window.__errs = [], addEventListener('error', (e) => __errs.push(e.message)), 1)`); await t.click(row(1) + act('open')); await until(has('.svr-win [data-paper="wait"]'), 700); await until(`!document.querySelector('.svr-win').getAnimations().length`, 1300);      // it has come up
    const own = await t.js(`document.querySelector('.svr-win .svr-sheet').textContent`), before = await t.js(box); ok(at + 'the words stand on the paper while the file is on its way', own.length > 200, own.length); await well('words-first');
    await until(has('.svr-win [data-paper="pages"]')); const after = await t.js(box); ok(at + 'the real pages take the same place, nothing jumps', before.every((v, i) => Math.abs(v - after[i]) < 3), [before, after]); await t.key('Escape'); await until('!' + has('.svr-win'));
  });
  await say('window', async () => {
    await open('n=4'); await t.click(row(1) + act('open')); await until(has('.svr-win [data-paper="pages"]')); await wait(60);
    ok(at + 'the real pages of the file', await t.js(`document.querySelectorAll('.svr-win .svr-paper:not([hidden]) canvas').length`) === 2); await well('window');
    await t.click('.svr-win .svr-acts ' + act('download')); await until(`__log.length === 2`); await t.click('.svr-tab:nth-child(2)'); await until(has('.svr-paper:not([hidden]) [data-paper="pages"]')); await well('letter');
    await t.click('.svr-win .svr-acts ' + act('download') + ':nth-child(2)'); await until(`__log.length === 3`); ok(at + 'downloads follow the tab', J((await log()).slice(1)) === J([['download', 'r-0', 'pdf'], ['download', 'r-0', 'letter-docx']]), await log());
    ok(at + 'the page behind does not scroll', await t.js(`getComputedStyle(document.body).overflow`) === 'hidden'); await t.key('Escape'); await until('!' + has('.svr-win')); ok(at + 'Escape closes, focus goes back', await focus() === 'open' && await t.js(`document.body.style.overflow`) === '', await focus());
    await t.click(row(2) + act('open')); await until(has('.svr-win [data-paper="pages"]')); ok(at + 'no letter, no letter tab', await t.js(`document.querySelector('.svr-tab:nth-child(2)').hidden`));
    await fail(['rename']); await t.click('.svr-win ' + act('rename')); await t.type('.svr-win .svr-rename input', 'Harbor'); await t.key('Enter'); await until(has('.svr-win .svr-rename [role=alert]')); await well('window rename failed'); await t.key('Escape'); await wait(60);
    ok(at + 'Escape leaves the name first, the window stays', await t.js(has('.svr-win[open]')) && !(await t.js(has('.svr-rename')))); await fail([]);
    if (width < 600) { await t.key('Escape'); await until('!' + has('.svr-win')); await t.click(row(2) + act('menu')); await t.click(row(2) + act('delete')); } else await t.click('.svr-win ' + act('delete')); await until(has('.svr-toast__btn')); ok(at + 'delete from the window closes it', await rows() === 3 && !(await t.js(has('.svr-win'))));
  });
  await say('no file', async () => {
    const plain = async (q, words, what) => { await open(q); await t.click(row(1) + act('open')); await until(has('.svr-win [data-paper="words"]')); const v = await t.js(`[document.querySelector('.svr-paper__say').textContent, getComputedStyle(document.querySelector('.svr-win .svr-sheet')).fontFamily, getComputedStyle(document.querySelector('.svr-win .svr-sheet__name')).fontFamily, document.querySelectorAll('.svr-win .own-name, .svr-win .paper--none').length]`); ok(at + what, words.test(v[0]) && /^Arial/.test(v[1]) && /^Arial/.test(v[2]) && !v[3], v); await well(what); };
    await plain('n=4&file=none', /^$/, 'no file, text in the look of the file'); await plain('n=4&file=bad', /preview did not load/, 'a file that cannot be drawn');
    await plain('n=4&fail=open', /did not load, so here is the text/, 'open failed'); await fail([]); await t.click('.svr-paper__say button'); await until(has('.svr-win [data-paper="pages"]')); ok(at + 'Try again brings the pages', true);
    await open('n=4&bare=1&fail=open'); await t.click(row(1) + act('open')); await until(`/It is still saved/.test((document.querySelector('.svr-paper__say') || {}).textContent)`); ok(at + 'no text and no file: said plainly', true); await well('nothing to show');
  });
  await say('failures', async () => {
    await open('n=4&fail=download,rename,remove'); await t.click(row(1) + act('menu')); await t.click(row(1) + act('download')); await until(has(row(1) + '[role=alert]')); ok(at + 'failed download says so', /PDF did not download. Your resume is still saved/.test(await text(row(1) + '[role=alert]'))); await well('download failed');
    await fail(['rename', 'remove']); await t.click(row(1) + '[role=alert] button'); await until(`document.querySelector(${J(row(1) + '.svr-foot .svr-note')}).hidden && __log.length === 2`); ok(at + 'and Try again works', J((await log())[1]) === J(['download', 'r-0', 'pdf']));
    await t.click(row(2) + act('menu')); await t.click(row(2) + act('rename')); await t.type('.svr-rename input', 'My <i>name</i>'); await t.key('Enter'); await until(has('.svr-rename [role=alert]')); ok(at + 'failed rename keeps what was typed', await t.js(`document.querySelector('.svr-rename input').value`) === 'My <i>name</i>'); await well('rename failed');
    await t.js(`list.update({ jobs: [] })`); ok(at + 'a refresh leaves the open field alone', await t.js(`document.querySelector('.svr-rename input').value`) === 'My <i>name</i>');
    await fail(['remove']); await t.click('.svr-rename button[type=submit]'); await until('!' + has('.svr-rename')); ok(at + 'then the new name wins, as text', (await text(row(2) + '.svr-name')) === 'My <i>name</i>' && await focus() === 'menu', [await text(row(2) + '.svr-name'), await focus()]);
    await t.click(row(2) + act('menu')); await t.click(row(2) + act('rename')); await t.type('.svr-rename input', '   '); await t.key('Enter'); await until('!' + has('.svr-rename')); ok(at + 'an empty name changes nothing', (await text(row(2) + '.svr-name')) === 'My <i>name</i>');
    await t.click(row(1) + act('menu')); await t.key('ArrowDown'); await t.key('Escape'); ok(at + 'menu by keyboard', await focus() === 'menu'); await t.click(row(1) + act('menu')); await well('menu'); await t.click(row(1) + act('delete')); await until(has('.svr-toast__btn')); ok(at + 'failed delete keeps the row', await rows() === 4 && /was not deleted/.test(await text('.svr-toast'))); await well('delete failed');
    await fail(['restore']); await t.click('.svr-toast__btn'); await until(`document.querySelectorAll('.svr-list > .svr-row').length === 3`); await until(`/Undo/.test(document.querySelector('.svr-toast').textContent)`); await well('undo'); await t.click('.svr-toast__btn'); await until(`/did not come back/.test(document.querySelector('.svr-toast').textContent)`); await fail([]); await t.click('.svr-toast__btn'); await until(`document.querySelectorAll('.svr-list > .svr-row').length === 4`); ok(at + 'a failed Undo can be tried again', true);
    await open('n=4&undo=0'); await t.click(row(1) + act('menu')); await t.click(row(1) + act('delete')); await until(has('.svr-ask[open]')); ok(at + 'no undo: asks, and says it is final', /can\u2019t be undone/.test(await text('.svr-ask'))); await well('ask'); await t.click('.svr-ask .svr-btn'); ok(at + 'Keep it keeps it', await rows() === 4 && !(await log()).length);
  });
  await say('older list', async () => {   // account.html still calls mount({ store, ... }) until the new page is put together
    await open('n=0'); const v = await t.js(`(() => { const box = document.createElement('div'), p = (x) => { const e = document.createElement(x); box.append(e); return e; }; document.body.append(box); const o = { listEl: p('div'), pillEl: p('span'), retentionEl: p('p'), moreBtn: p('button'), esc: (x) => String(x == null ? '' : x).replace(/</g, '&lt;'), fmtDate: () => 'Dec 1', emptyHtml: '' }; o.store = ATSSavedResumes.createStore({}, { id: 'u' }, { data: [{ id: 'a', title: 'One' }, { id: 'b', title: 'Two' }], count: 2 }); const c = ATSSavedResumes.mount(o); const n = [box.querySelectorAll('.resume-row').length, o.pillEl.textContent, typeof c.deleteIds, typeof c.askRow, ATSSavedResumes.PREVIEW]; box.remove(); return n; })()`);
    ok(at + 'the account page of today still gets its list', J(v) === J([2, '2 saved', 'function', 'function', 5]), v);
  });
  await say('states', async () => {
    await open('state=loading'); await well('loading'); await open('state=broken'); await well('did not load'); await t.click(act('reload')); await until(`document.querySelectorAll('.svr-list > .svr-row').length === 4`); ok(at + 'Try again loads the list', true);
    await open('evil=1'); await t.click(row(1) + act('open')); await until(has('.svr-win [data-paper="pages"]')); await wait(100); ok(at + 'stored text is never HTML', !(await t.js('window.__pwn')) && !(await t.js(`[...document.querySelectorAll('.svr img, .svr script, .svr [onload], .svr b')].filter((e) => e.tagName !== 'B' || /^(Name|x)$/.test(e.textContent)).length`))); await t.key('Escape'); await well('odd names');
    ok(at + 'long names cover nothing', await t.js(`[...document.querySelectorAll('.svr-row')].every((r) => { const a = [...r.querySelector('.svr-who').children].pop().getBoundingClientRect(), b = r.querySelector('.svr-side').getBoundingClientRect(); return a.bottom <= b.top + 1; })`));
  });
  if (name === 'chromium') await say('still', async () => {
    await open('n=80'); const v = await t.js(`(async () => { let cls = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); const first = document.querySelector('.svr-row'); for (let i = 0; i < 3; i++) { list.update({ resumes: [...document.querySelectorAll('.svr-row')].length ? window.list && JSON.parse(JSON.stringify(window.__rows)) : [] }); await new Promise((r) => setTimeout(r, 80)); } return [cls, first === document.querySelector('.svr-row')]; })()`); ok(at + 'a refresh with the same data moves nothing', v[0] < 0.01 && v[1], v);
  });
  await E.close(); console.log(at + 'done in ' + E.name);
}
const lanes = []; let lane = 0;
for (const e of ['chromium', 'webkit']) for (const w of [390, 1440]) { lane++; if ((!arg('--engine') || arg('--engine') === e) && (!arg('--width') || +arg('--width') === w)) lanes.push(run(e, w, lane)); }
for (const r of await Promise.allSettled(lanes)) if (r.status === 'rejected') ok('ran', false, r.reason.message);
site.closeAllConnections(); site.close();
console.log(`${count} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
