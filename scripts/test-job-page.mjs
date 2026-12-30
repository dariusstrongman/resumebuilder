// test-job-page.mjs: the page for one job (assets/job-page.js), every state, in Chromium and WebKit at 390 and 1440 wide. Runs on the demo in
// reports/dash-job-page-1230. Nothing leaves this computer. Invented people and companies only.
// Run: node scripts/test-job-page.mjs [--shots DIR] [--browser chromium|webkit] [--width 390|1440]
// With no --browser and no --width the four parts run at the same time, each in its own process. Needs Playwright; exit 1 on any failure
// WebKit is Playwright's own when it is installed; otherwise WebKitGTK through WebKitWebDriver (Ubuntu: apt install webkit2gtk-driver xvfb,
// then run this under xvfb-run -s "-screen 0 1600x1200x24"). A missing WebKit is a failure, never a silent pass.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const pw = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SHOTS = arg('--shots'), ONLY = arg('--browser'), WIDTH = +arg('--width');
if (!ONLY && !WIDTH) {
  const parts = ['chromium', 'webkit'].flatMap((b) => [390, 1440].map((w) => new Promise((done) => {
    const c = spawn(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), '--browser', b, '--width', w], { stdio: 'inherit' }); c.on('close', done);
  })));
  const codes = await Promise.all(parts), all = codes.every((c) => c === 0); console.log(all ? 'test-job-page: ALL PASS' : 'test-job-page: FAIL'); process.exit(all ? 0 : 1);
}
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, count = 0, where = '';
const ok = (name, good, seen) => { count++; if (!good) { bad++; console.log('FAIL', where, name, JSON.stringify(seen ?? '').slice(0, 400)); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the files as written
{
  where = 'files:';
  const js = readFileSync(join(ROOT, 'assets/job-page.js'), 'utf8'), css = readFileSync(join(ROOT, 'assets/job-page.css'), 'utf8'), code = js.replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, '');
  ok('no em dash', !/\u2014/.test(js + css));
  ok('never writes HTML', !/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(code));
  ok('never calls the network', !/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|supabase/i.test(code));
  ok('no pop-up', !/\b(?:alert|confirm|prompt)\(|showModal|beforeunload/.test(code));
  ok('no word about AI', !/\bAI\b|artificial|GPT/i.test(code));
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const asked = [];
const site = createServer((q, s) => {
  asked.push(q.url);
  let f = join(ROOT, normalize(decodeURIComponent(q.url.split('?')[0]))); if (f.endsWith('/')) f += 'index.html';
  if (!existsSync(f)) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); s.end(readFileSync(f));
});
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const DEMO = 'http://127.0.0.1:' + site.address().port + '/reports/dash-job-page-1230/';

// ---- two ways to drive a browser, one set of steps
async function playwright(kind) {
  const b = await pw[kind].launch(); let p, ctx;
  return {
    name: kind + ' ' + b.version(),
    size: async (width) => { if (ctx) await ctx.close(); ctx = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, timezoneId: 'America/Chicago' }); p = await ctx.newPage(); },
    go: (u) => p.goto(u), ev: (f, ...a) => p.evaluate(([src, args]) => (0, eval)('(' + src + ')')(...args), [f.toString(), a]),
    click: (s) => p.locator(s).click(), type: async (s, t) => { await p.locator(s).focus(); await p.keyboard.type(t); }, key: (k) => p.keyboard.press(k),
    shot: (f) => p.screenshot({ path: f, fullPage: true }), close: () => b.close()
  };
}
const KEY = { ArrowRight: '\uE014', ArrowLeft: '\uE012', Tab: '\uE004', Enter: '\uE007', Escape: '\uE00C', Space: ' ', End: '\uE010' };
async function webdriver() {
  const port = 4700 + Math.floor(Math.random() * 900), proc = spawn('WebKitWebDriver', ['--port=' + port], { stdio: 'ignore', env: { ...process.env, TZ: 'America/Chicago', WEBKIT_DISABLE_COMPOSITING_MODE: '1' } });
  await new Promise((yes, no) => { proc.once('error', no); setTimeout(yes, 800); });
  const raw = async (method, path, body) => {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, { method, body: body && JSON.stringify(body) }), v = (await r.json()).value;
    if (v && v.error) throw new Error(v.error + ': ' + v.message); return v;
  };
  let base = ''; const w = (m, p, b) => raw(m, base + p, b);
  const box = MINI ? { 'webkitgtk:browserOptions': { binary: MINI, args: ['--automation'] } } : {};
  const made = await raw('POST', '/session', { capabilities: { alwaysMatch: box } }).catch((e) => { proc.kill(); throw e; }); base = '/session/' + made.sessionId;
  const ID = 'element-6066-11e4-a52e-4f735466cecf';
  const find = async (s) => (await w('POST', '/element', { using: 'css selector', value: s }))[ID];
  const ev = (f, ...a) => w('POST', '/execute/sync', { script: `return (${f.toString()}).apply(null, arguments);`, args: a });
  const keys = (list) => w('POST', '/actions', { actions: [{ type: 'key', id: 'k', actions: list.flatMap((c) => [{ type: 'keyDown', value: c }, { type: 'keyUp', value: c }]) }] });
  let width = 0, tall = 0;
  return {
    name: `WebKitGTK ${made.capabilities.browserVersion}`,
    // the page sits in a frame of the asked size, because a desktop window has a smallest width of its own
    size: async (n) => { width = n; tall = n < 600 ? 844 : 900; await w('POST', '/window/rect', { width: 1500, height: 1100 }); },
    go: async (u) => {
      await w('POST', '/frame', { id: null }); await w('POST', '/url', { url: DEMO.replace(/reports.*/, 'assets/ats-tokens.css') });
      await ev((src, x, y) => { document.documentElement.innerHTML = ''; document.documentElement.append(document.createElement('body')); document.body.style.margin = 0; const f = document.createElement('iframe'); f.style.cssText = `border:0;display:block;width:${x}px;height:${y}px`; f.src = src; document.body.append(f); }, u, width, tall);
      await w('POST', '/frame', { id: { [ID]: await find('iframe') } });
      for (let i = 0; i < 80; i++) { if (await ev(() => document.readyState === 'complete' && !!window.DEMO && document.fonts.status === 'loaded')) return; await sleep(50); }
      throw new Error('the demo did not load');
    },
    ev, click: async (s) => w('POST', `/element/${await find(s)}/click`, {}),
    type: async (s, t) => { await ev((q) => document.querySelector(q).focus(), s); await keys([...t].map((c) => c === '\n' ? KEY.Enter : c)); }, key: (k) => keys([KEY[k]]),
    shot: async (f) => {
      const h = await ev(() => document.documentElement.scrollHeight);
      await w('POST', '/frame', { id: null }); await ev((y) => { document.querySelector('iframe').style.height = y + 'px'; }, h);
      writeFileSync(f, Buffer.from(await w('GET', `/element/${await find('iframe')}/screenshot`), 'base64'));
      await ev((y) => { document.querySelector('iframe').style.height = y + 'px'; }, tall); await w('POST', '/frame', { id: { [ID]: await find('iframe') } });
    },
    close: async () => { await w('DELETE', '').catch(() => {}); proc.kill(); }
  };
}
const MINI = ['/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', '/usr/lib/aarch64-linux-gnu/webkit2gtk-4.1/MiniBrowser'].find((f) => existsSync(f));

async function suite(b) {
  const T = '.jp__title', BTN = { back: '.jp__back', tailor: '.jp__main', area: '.jp__area', sayNotes: '.jp__notes .jp__say', sayStage: '.jp__say--stage', sayDate: '.jp__next .jp__say', date: '.jp__next input[type=date]' };
  const text = (s) => b.ev((q) => { const e = document.querySelector(q); return e && e.getClientRects().length ? e.innerText.trim() : null; }, s);
  const until = async (name, f, ms = 4000) => { let v; for (const end = Date.now() + ms; Date.now() < end;) { v = await f(); if (v) { ok(name, true); return v; } await sleep(40); } ok(name, false, v); return v; };
  const says = (name, s, want, ms) => until(name, async () => (await text(s) || '').replace(/\s+/g, ' ') === want, ms).then(async (v) => { if (!v) console.log('     saw', JSON.stringify(await text(s))); });
  const saves = () => b.ev(() => window.DEMO.saves), calls = () => b.ev(() => window.DEMO.calls), mode = (m) => b.ev((x) => { window.DEMO.mode = x; }, m);
  const line = (on) => b.ev((x) => { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => x }); window.dispatchEvent(new Event(x ? 'online' : 'offline')); }, on);
  const open = (state, more = '') => b.go(DEMO + '?state=' + state + more);
  const tops = () => b.ev(() => [...document.querySelectorAll('.jp__card')].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top + scrollY)));

  for (const width of WIDTH ? [WIDTH] : [390, 1440]) {
    where = `${b.name} ${width}:`; await b.size(width);
    const shot = async (n) => { if (SHOTS) await b.shot(join(SHOTS, `${b.name.split(' ')[0].toLowerCase()}_${width}_${n}.png`)); };

    // every state: the line under the stages, what to do, the main action
    const LOOK = {
      new: [/^Saved \w+ \d+\. No tailored resume yet\.$/, 'Tailor your resume, then apply.', 'Tailor my resume for this job, $1'],
      ready: [/Your resume is ready\.$/, 'Apply with this resume.', 'Download PDF'],
      applied: [/^Applied\. No follow-up date yet\.$/, 'Pick a day to follow up.', 'Download PDF'],
      waiting: [/^Applied\. Follow up \w+, \w+ \d+\.$/, /^Nothing to do until \w+ \d+\.$/, 'Download PDF'],
      today: [/^Applied\. Follow up today\.$/, 'Send a short follow-up note.', 'Download PDF'],
      overdue: [/^Applied\. Your follow-up is 4 days late\.$/, 'Follow up now.', 'Download PDF'],
      tomorrow: [/^Interview tomorrow at 2:00 PM\.$/, 'Get ready for your interview.', 'Download PDF'],
      'interview-no-date': [/^Interview stage\. No date added yet\.$/, 'Add your interview date.', 'Download PDF'],
      interviewed: [/^Interviewed yesterday\.$/, 'Send a thank-you note.', 'Download PDF'],
      offer: [/^You have an offer\.$/, 'Read the offer and reply on time.', 'Download PDF'],
      closed: [/^This job is closed\.$/, 'Nothing left to do here.', 'Download PDF'],
      'closed-no-resume': [/^This job is closed\.$/, 'Nothing left to do here.', 'Tailor my resume for this job, $1'],
      empty: [/^Saved\. No tailored resume yet\.$/, 'Tailor your resume, then apply.', 'Tailor my resume for this job, $1'],
      'no-company': [/^Saved/, 'Tailor your resume, then apply.', 'Tailor my resume for this job, $1'],
      long: [/^Saved/, 'Apply with this resume.', 'Download PDF'],
      evil: [/^Applied/, 'Pick a day to follow up.', 'Download PDF']
    };
    for (const [state, [now, next, main]] of Object.entries(LOOK)) {
      await open(state); await sleep(120);
      const s = await b.ev(() => {
        const seen = (e) => e && e.getClientRects().length > 0, small = [], names = [];
        document.querySelectorAll('.jp button, .jp a, .jp summary, .jp input, .jp textarea').forEach((e) => { if (!seen(e)) return; const r = e.getBoundingClientRect(); if (!e.matches('.jp__again') && (r.height < 44 || r.width < 40)) small.push([e.className, r.width, r.height]); if (r.left < 0 || r.right > innerWidth) small.push(['off', e.className]); });
        document.querySelectorAll('.jp button').forEach((e) => { if (seen(e)) names.push(e.getAttribute('aria-label') || e.innerText.trim()); });
        const cut = [...document.querySelectorAll('.jp .btn, .jp__stage span, .jp__do')].filter((e) => seen(e) && e.scrollWidth > e.clientWidth + 1).map((e) => e.innerText);
        return { now: document.querySelector('.jp__stand').innerText.trim(), next: document.querySelector('.jp__do').innerText.trim(), main: [...document.querySelectorAll('.jp__main, .jp__paper--resume .btn')].filter(seen).map((e) => e.innerText.trim())[0], amber: [...document.querySelectorAll('.jp .btn--main')].filter(seen).length, fit: document.documentElement.scrollWidth <= innerWidth, small, cut, names, hacked: window.hacked, tags: document.querySelectorAll('.jp img, .jp script').length, link: (document.querySelector('.jp__out[href]') || {}).href || '', top: scrollY, focus: document.activeElement.className, area: [document.querySelector('.jp__area').scrollHeight, document.querySelector('.jp__area').offsetHeight], stage: [...document.querySelectorAll('.jp__stage input:checked')].length };
      });
      ok(state + ': where it stands', now.test(s.now), s.now); ok(state + ': next step', next.test ? next.test(s.next) : next === s.next, s.next); ok(state + ': main action', s.main === main, s.main);
      ok(state + ': one amber button', s.amber === (state === 'closed-no-resume' ? 0 : 1), s.amber); ok(state + ': no sideways scroll', s.fit); ok(state + ': all can be tapped', !s.small.length, s.small); ok(state + ': no words cut off', !s.cut.length, s.cut);
      ok(state + ': each button has its own name', new Set(s.names).size === s.names.length, s.names); ok(state + ': one stage', s.stage === 1);
      ok(state + ': starts at the top, on the title', s.top === 0 && /jp__title/.test(s.focus), [s.top, s.focus]); ok(state + ': notes all in view', s.area[1] >= s.area[0], s.area);
      ok(state + ': stored text stays text', !s.hacked && s.tags === 0, s); ok(state + ': posting link', state === 'evil' || state === 'empty' ? s.link === '' : s.link === 'https://example.com/jobs/hr-coordinator', s.link);
      await shot(state);
    }
    await open('empty'); ok('empty: words for a missing title and posting', await text(T) === 'Untitled job' && await text('.jp__post') === 'No posting text saved for this job.');
    await open('no-company'); ok('no company: only the place', await text('.jp__who') === 'Charlotte, NC', await text('.jp__who'));
    ok('an empty date says so', /Not set/.test(await text('.jp__next')));
    await open('overdue'); ok('a set date does not', !/Not set/.test(await text('.jp__next')));
    await open('closed'); ok('closed: an old follow-up does not call', await b.ev(() => !document.querySelector('[data-tone=late]')));
    await open('new', '&plan=pro'); ok('Pro: no price', await text(BTN.tailor) === 'Tailor my resume for this job', await text(BTN.tailor));
    await b.click(BTN.tailor); await until('tailor gets the job', async () => JSON.stringify(await calls()) === '[["tailor","new"]]');

    // long resume: nothing is dropped; folding
    await open('long'); ok('the whole resume is on the paper', await b.ev(() => { const t = document.querySelector('.jp__sheet').textContent; return /Extra line 1 /.test(t) && /Extra line 81 /.test(t) && /Extra line 120 /.test(t) && document.querySelectorAll('.jp__sheet .own-name').length === 1; }));
    await b.click('.jp__paper--resume .jp__more'); await sleep(100); ok('the paper opens', await b.ev(() => { const d = document.querySelector('.jp__desk'); return d.offsetHeight >= d.firstElementChild.nextElementSibling.offsetHeight && document.querySelector('.jp__more').getAttribute('aria-expanded') === 'true'; }));
    await open('long'); ok('the posting is folded', !(await text('.jp__posting'))); await b.click('.jp__post summary'); await until('the posting opens', async () => /^Human Resources Coordinator/.test(await text('.jp__posting') || '')); await until('the word changes', async () => await text('.jp__foldword') === 'Hide');
    await b.click('.jp__post > details > .jp__quick'); await until('and folds from its end', async () => !(await text('.jp__posting')));

    // files
    await open('applied'); for (const s of ['.jp__paper--resume', '.jp__paper--letter']) for (const n of [1, 2, 3]) { await b.click(`${s} .jp__acts .btn:nth-child(${n})`); await sleep(30); }
    ok('files: the right format each time', JSON.stringify((await calls()).map((c) => c[1] + ':' + c[2])) === JSON.stringify(['r1:pdf', 'r1:word', 'r1:edit', 'r1:letter-pdf', 'r1:letter-word', 'r1:letter-edit']), await calls());
    await open('ready'); await b.click('.jp__add .btn'); await sleep(30); ok('add a letter', JSON.stringify(await calls()) === '[["open","r1","letter-add"]]', await calls());
    await mode('fail'); await b.click('.jp__paper--resume .btn--main'); await says('a file that fails says so', '.jp__paper--resume .jp__note', 'That did not work. Try again'); await mode('ok'); await b.click('.jp__paper--resume .jp__note .jp__again'); await until('and its message goes', async () => !(await text('.jp__paper--resume .jp__note')));

    // stage: one tap, keyboard, nothing moves
    await open('waiting'); const before = await tops(); await b.click('.jp__stage:nth-child(4)'); await says('one tap moves it', BTN.sayStage, 'Moved to Offer'); ok('only the stage is sent', JSON.stringify(await saves()) === '[{"stage":"offer"}]', await saves());
    ok('the cards above the next step do not move', JSON.stringify((await tops()).slice(0, 4)) === JSON.stringify(before.slice(0, 4)), [before, await tops()]);
    await open('new'); await b.ev(() => document.querySelector('.jp__stage input:checked').focus()); await b.key('ArrowRight'); await b.key('ArrowRight'); await says('arrow keys move it', BTN.sayStage, 'Moved to Interview'); ok('stages passed on the way are not saved', JSON.stringify(await saves()) === '[{"stage":"interview"}]', await saves()); ok('the interview field appears', await b.ev(() => !!document.querySelector('.jp input[type=datetime-local]').getClientRects().length));

    // notes
    await open('new'); ok('notes say they save by themselves', await text(BTN.sayNotes) === 'Saves as you type'); const still = await tops(); await b.type(BTN.area, 'Call Marisol'); await says('notes saved', BTN.sayNotes, 'Saved'); ok('one save for one thought', JSON.stringify(await saves()) === '[{"notes":"Call Marisol"}]', await saves()); ok('saving moves nothing', JSON.stringify(await tops()) === JSON.stringify(still), [still, await tops()]);
    ok('focus stays in the notes', await b.ev(() => document.activeElement.className === 'jp__area'));
    await b.ev((s) => { const a = document.querySelector(s); a.value = 'x\n'.repeat(40); a.dispatchEvent(new Event('input')); }, BTN.area); ok('long notes grow', await b.ev((s) => { const a = document.querySelector(s); return a.offsetHeight >= a.scrollHeight; }, BTN.area));

    // failed save: kept, Try again, then saved with what was typed since
    await open('new', '&save=fail'); await b.type(BTN.area, 'Pay is $58,000'); await says('failed save', BTN.sayNotes, 'Not saved. Try again'); await shot('failed-save'); ok('what was typed is still there', await b.ev((s) => document.querySelector(s).value, BTN.area) === 'Pay is $58,000');
    await b.ev(() => window.DEMO.page.update(Object.assign({}, window.DEMO.jobs.new, { notes: 'older', company: 'Harbor Street Foods' }))); ok('newer data does not overwrite it', await b.ev((s) => document.querySelector(s).value, BTN.area) === 'Pay is $58,000' && /Harbor Street Foods/.test(await text('.jp__who')));
    await mode('ok'); await b.click(BTN.sayNotes + ' .jp__again'); await says('Try again saves it', BTN.sayNotes, 'Saved'); ok('with the same words', (await saves()).pop().notes === 'Pay is $58,000'); ok('focus goes to the notes, not away', await b.ev(() => document.activeElement.className === 'jp__area'));
    await open('new', '&save=fail'); await b.click('.jp__stage:nth-child(2)'); await says('failed stage', BTN.sayStage, 'Not saved. Try again'); ok('the choice is kept', await b.ev(() => document.querySelector('.jp__stage input:checked').value) === 'applied');

    // slow save, and typing during it
    await open('new', '&save=slow'); await b.type(BTN.area, 'one'); await says('saving', BTN.sayNotes, 'Saving'); await until('sent', async () => (await saves()).length === 1); await b.type(BTN.area, ' two'); await says('slow save says so', BTN.sayNotes, 'Still saving. Keep this open.', 6000); await shot('slow-save'); await mode('ok'); await says('then saved', BTN.sayNotes, 'Saved', 9000); ok('the later words follow in a second save', JSON.stringify(await saves()) === '[{"notes":"one"},{"notes":"one two"}]', await saves());

    // offline: no call, and it sends itself when the line is back
    await open('new'); await line(false); await b.type(BTN.area, 'On the train'); await says('offline', BTN.sayNotes, 'You are offline. Not saved yet. Try again'); ok('nothing was called', !(await saves()).length); await shot('offline'); await line(true); await says('back online saves it', BTN.sayNotes, 'Saved');

    // dates
    await open('applied'); await b.click('.jp__field:last-of-type > .jp__quick, .jp__field > .jp__quick'); await says('suggested day', BTN.sayDate, 'Date saved'); { const d = (await saves())[0].follow_up; ok('is a plain weekday date', /^\d{4}-\d\d-\d\d$/.test(d) && ![0, 6].includes(new Date(d + 'T12:00').getDay()), d); }
    await open('overdue'); await b.ev((s) => { const i = document.querySelector(s); i.value = '2031-03-09'; i.dispatchEvent(new Event('input')); }, BTN.date); await says('a new date', BTN.sayDate, 'Date saved'); ok('the late line is gone', /^Applied\. Follow up Sun, Mar 9, 2031\.$/.test(await text('.jp__stand')), await text('.jp__stand')); await b.ev((s) => { const i = document.querySelector(s); i.value = '0002-03-09'; i.dispatchEvent(new Event('input')); }, BTN.date); await sleep(900); ok('a half typed year is not saved', (await saves()).length === 1, await saves());
    await b.click('.jp__clear:not([hidden])'); await until('clear sends null', async () => (await saves()).some((x) => x.follow_up === null));
    await open('interview-no-date'); await b.ev(() => { const i = document.querySelector('.jp input[type=datetime-local]'); i.value = '2031-03-10T09:30'; i.dispatchEvent(new Event('input')); }); await says('interview time', BTN.sayDate, 'Date saved'); ok('is the same moment', await b.ev(() => new Date(window.DEMO.saves[0].interview_at).getTime() === new Date(2031, 2, 10, 9, 30).getTime())); ok('and reads right', /Mon, Mar 10, 2031 at 9:30 AM/.test(await text('.jp__stand')), await text('.jp__stand'));

    // back keeps the list's place, saves first, and never drops a failed note in silence
    await b.go(DEMO); await b.ev(() => { document.querySelector('#list ul').style.paddingBottom = '900px'; scrollTo(0, 420); document.querySelectorAll('#list button')[5].focus({ preventScroll: true }); document.activeElement.click(); }); await until('opens at the top', () => b.ev(() => scrollY === 0 && !!document.querySelector('.jp')));
    await b.type(BTN.area, ' z'); await b.click(BTN.back); await until('back to the same place', () => b.ev(() => scrollY === 420 && !document.querySelector('.jp') && !document.getElementById('list').hidden)); ok('the note was saved on the way', (await saves()).some((x) => / z$/.test(x.notes || '')), await saves()); await until('and on the same job', () => b.ev(() => document.activeElement.dataset.id === 'overdue'));
    await open('new', '&save=fail'); const put = await tops(); await b.type(BTN.area, 'Keep me'); await b.click(BTN.back); await says('back with a failed save asks on the page', '.jp__leave', 'Not saved. Try again Leave anyway'); await shot('leave'); ok('and nothing moves', JSON.stringify(await tops()) === JSON.stringify(put), [put, await tops()]); ok('still here', await b.ev(() => window.DEMO.backs) === 0); await mode('ok'); await b.click('.jp__leave .jp__again:nth-of-type(1)'); await until('Try again saves and goes back', () => b.ev(() => window.DEMO.backs === 1 && window.DEMO.jobs.new.notes === 'Keep me'));
    await open('new', '&save=never'); await b.type(BTN.area, 'Hang'); await b.click(BTN.back); await says('back during a slow save', '.jp__leave', 'Still saving. Leave now'); await b.click('.jp__leave .jp__again:nth-of-type(1)'); await until('leaves', () => b.ev(() => window.DEMO.backs === 1));
    await open('new'); await b.type(BTN.area, 'Last words'); await b.ev(() => window.DEMO.page.destroy()); await until('destroy sends the last words', async () => (await saves()).some((x) => x.notes === 'Last words')); ok('and empties the host', await b.ev(() => !document.getElementById('job').firstChild));

    // remove: asked on the page
    await open('new', '&save=fail'); await b.click('.jp__del'); ok('remove asks first', await text('.jp__suretext') === 'Remove this job from your list?' && !(await calls()).length); ok('on the safe button', await b.ev(() => document.activeElement.innerText.trim()) === 'Keep it'); await b.key('Escape'); ok('Escape keeps it', await text('.jp__sure') === null); await b.click('.jp__del'); await b.click('.jp__sure .btn--navy'); await says('failed remove', '.jp__suretext', 'This job was not removed.'); await shot('remove-failed'); await mode('ok'); await b.click('.jp__sure .btn--navy'); await until('removed, once back', () => b.ev(() => window.DEMO.backs === 1 && !window.DEMO.jobs.new));

    // the other pieces
    await open('ready', '&blocks=1'); ok('both mount points hold their blocks', await b.ev(() => ['[data-job-match]', '[data-job-emails]'].every((s) => document.querySelector(s + ' .demo-block').getClientRects().length))); await b.ev(() => { window.mark = document.querySelector('.demo-block'); window.DEMO.page.update(Object.assign({}, window.DEMO.jobs.ready, { stage: 'offer', resume: null })); }); ok('update keeps them and changes the rest', await b.ev(() => window.mark.isConnected) && await text('.jp__stand') === 'You have an offer.' && await text(BTN.tailor) === 'Tailor my resume for this job, $1'); await shot('blocks');
  }
}

for (const kind of ['chromium', 'webkit']) {
  if (ONLY && ONLY !== kind) continue;
  let b; where = kind + ':';
  try { b = kind === 'webkit' && !existsSync(pw.webkit.executablePath()) ? await webdriver() : await playwright(kind); } catch (e) { ok('starts', false, String(e)); continue; }
  const c = count, f = bad;
  try { await suite(b); } catch (e) { ok('ran to the end', false, String(e.stack || e)); }
  await b.close(); console.log(`${b.name}: ${count - c - (bad - f)} of ${count - c} passed`);
}
where = 'all:'; ok('only the demo and its own files were asked for', asked.every((u) => /^\/(?:reports\/dash-job-page-1230|assets)\//.test(u) || u === '/favicon.ico'), asked.filter((u) => !/^\/(reports|assets)/.test(u)));
site.close(); console.log(bad ? `test-job-page: FAIL (${bad} of ${count})` : `test-job-page: PASS (${count} checks)`); process.exit(bad ? 1 : 0);
