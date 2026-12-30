// test-job-emails.mjs (12-30): the emails for a job (assets/job-emails.js, job-emails-texts.js, job-emails.css): the texts, and the box on a page.
// Run: node scripts/test-job-emails.mjs [--browser chromium|webkit] [--width 390|1440] [--shots DIR] [--all]      exit 1 on any failure
// WebKit is Playwright's when it is installed, else WebKitGTK (apt install webkit2gtk-driver xvfb). A browser that is missing is a failure, not a skip.
// The four browser and width pairs run side by side. All people and companies are invented. Nothing leaves this computer.
process.env.TZ = 'America/Chicago';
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
const ok = (name, good, seen) => { count++; if (!good) bad++; if (!good || process.argv.includes('--all')) console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 500)); };
const same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });

// ---------------------------------------------------------------- the texts, no browser
const T = require('../assets/job-emails-texts.js'), M = require('../assets/job-emails.js').model, NOW = new Date(2027, 0, 8, 12);
const LONG = 'Senior Regional Operations Manager, Cold Storage and Overnight Distribution (Fort Worth and Surrounding Counties) - Req 00418';
const JOBS = {
  usual: { title: 'Operations Manager', company: 'Juniper Freight', interview_at: '2027-01-07T14:00' }, 'no company': { title: 'Shift Lead', company: null, interview_at: '2027-01-12' },
  'company with a period': { title: 'Buyer', company: 'Larkspur Supply Co.' }, accents: { title: 'Chef de Café', company: 'Crème & Brûlée Señorita', interview_at: '2027-01-12T09:05' },
  'long title': { title: LONG, company: 'Larkspur Supply Co.' }, 'no title': { title: '', company: 'Juniper Freight' }, nothing: {}
};
const STAGE_COUNTS = { saved: 2, applied: 2, interview: 4, offer: 4, closed: 1 };
for (const [s, n] of Object.entries(STAGE_COUNTS)) same(`${s}: how many emails`, M.listFor({ stage: s }, 'pro', NOW).map((x) => x.full), Array(n).fill(true));
for (const [jn, j] of Object.entries(JOBS)) for (const e of T.emails) for (const name of ['Zoë Núñez-Ångström', '']) {
  const f = M.fill(e, j, name, NOW), all = f.subject + '\n' + f.body, id = `${e.id}, ${jn}${name ? '' : ', no name'}`;
  ok(id + ': nothing left unfilled, no hole, no double mark', !/[{}<>|]|undefined|null|NaN/.test(all) && !/ {2}| [,.?]|\.\.|\bat[ ,.?]*$|\bat [,.?]|,,/m.test(all), all);
  ok(id + ': the subject is one line with no blank in it', f.subject && !/[\n\[\]]/.test(f.subject) && f.subject.length <= 100, f.subject);
  ok(id + ': starts with Hi, ends with the name', f.body.startsWith('Hi [their first name],\n\n') && f.body.endsWith(',\n' + (name || '[your name]')), f.body);
  ok(id + ': short', f.body.split(/\s+/).length <= 130, f.body.split(/\s+/).length);
  ok(id + ': only named blanks', M.openBlanks(f.body, M.labelsIn(f.body)).length === M.labelsIn(f.body).length);
  if (!j.company) ok(id + ': no company, none mentioned', !/ at (your|the) (company|team)|\[company/i.test(all), all);
  ok(id + ': fits a mailto', M.mailto(f.subject, f.body).whole || jn !== 'usual', M.mailto(f.subject, f.body).url.length);
}
{
  const src = readFileSync(join(ROOT, 'assets/job-emails-texts.js'), 'utf8') + readFileSync(join(ROOT, 'assets/job-emails.js'), 'utf8'), said = T.emails.map((e) => [e.label, e.gets || '', e.when, e.subject, ...e.body].join('\n')).join('\n');
  ok('no em dash anywhere', !/\u2014|&mdash;/.test(src + readFileSync(join(ROOT, 'assets/job-emails.css'), 'utf8')));
  const stiff = /hope this (email|finds)|to whom|dear (sir|hiring)|i am writing to|sorry to bother|just checking in|touch base|circle back|esteemed|thrilled|perfect fit|passionate|at your earliest|please find|kindly|regards|\bAI\b|guarantee|!/i;
  ok('nothing stiff, begging or shouted', !stiff.test(said), stiff.exec(said));
  ok('no network call in the code', !/fetch\(|XMLHttp|sendBeacon|WebSocket|innerHTML|insertAdjacentHTML|outerHTML/.test(src));
  const best = (at) => M.listFor({ stage: 'interview', interview_at: at }, 'pro', NOW)[0].email.id;
  same('interview: the date decides which shows first', [null, 'nonsense', '2027-01-12', '2027-01-08T15:00', '2027-01-08T09:00', '2027-01-08', '2027-01-05', '2026-12-20'].map(best),
    ['interview-thanks', 'interview-thanks', 'interview-confirm', 'interview-confirm', 'interview-thanks', 'interview-thanks', 'interview-thanks', 'interview-checkin']);
  const by = (id, j) => M.fill(T.emails.find((e) => e.id === id), j, 'Riley Example', NOW), first = (id, at) => by(id, { interview_at: at }).body.split('\n\n')[1];
  for (const [at, want] of [['2027-01-08T09:00', 'with me today.'], ['2027-01-07', 'with me yesterday.'], ['2027-01-04', 'with me on Monday.'], ['2026-12-20', 'with me on December 20.'], ['2027-01-12', 'with me.']]) ok('thank you, ' + at, first('interview-thanks', at).includes(want), first('interview-thanks', at));
  for (const [at, want] of [['2027-01-12T14:00', 'Tuesday, January 12 at 2:00 PM works'], ['2027-01-12T20:00:00+00:00', 'Tuesday, January 12 at 2:00 PM works'], ['2027-01-12 20:00:00+00', 'Tuesday, January 12 at 2:00 PM works'], ['2027-01-12T00:00:00+00:00', 'Tuesday, January 12 at [time] works'], ['2027-01-12', 'Tuesday, January 12 at [time] works'], ['2027-01-12T12:05', '12:05 PM'], ['2027-01-05', '[day and time] works'], [null, '[day and time] works']]) ok('confirm, ' + at, first('interview-confirm', at).includes(want), first('interview-confirm', at));
  same('a long title is cut at a natural place', [M.shortTitle(LONG), M.shortTitle('Shift Lead [Nights]\n x'), M.shortTitle('A'.repeat(90))], ['Senior Regional Operations Manager', 'Shift Lead (Nights) x', 'A'.repeat(90)]);
  ok('a title that already says internship is not called a role twice', by('applied-first', { title: 'Marketing Internship' }).body.includes('applied for the Marketing Internship, and'));
  same('half-deleted blanks still count', [M.openBlanks('Hi [their fir,', ['their first name']), M.openBlanks('Hi name],', ['their first name']), M.openBlanks('Hi ,\n', ['their first name']), M.openBlanks('Hi Sam,', ['their first name'])], [['their first name'], ['their first name'], ['their first name'], []]);
  const m = M.mailto('Añb & c?', 'Hi\n\nZoë'); same('mailto', m.url, 'mailto:?subject=A%C3%B1b%20%26%20c%3F&body=Hi%0D%0A%0D%0AZo%C3%AB');
  same('mailto, a long text', [M.mailto('S', 'x'.repeat(3000)).whole, M.mailto('S', 'x'.repeat(3000)).url], [false, 'mailto:?subject=S']);
  same('free: one full email in each stage', Object.keys(STAGE_COUNTS).map((s) => M.listFor({ stage: s }, 'free', NOW).filter((x) => x.full).length), [1, 1, 1, 1, 1]);
}
for (const s of Object.keys(STAGE_COUNTS)) for (const at of [null, '2027-01-12', '2026-12-20']) for (const x of M.listFor({ stage: s, interview_at: at }, 'free', NOW)) if (!x.full) ok(`${x.email.id}: says what it does while it is locked`, x.email.gets && x.email.gets.length <= 70, x.email.gets);
const textChecks = count;

// ---------------------------------------------------------------- one driver, two engines (the same way as the dashboard's own test)
const { chromium, webkit } = require('playwright'), CTRL = '\uE009';
const until = async (js, code, ms = 6000) => { for (const end = Date.now() + ms; ;) { if (await js(code)) return; if (Date.now() > end) throw new Error('never true: ' + code.slice(0, 200)); await wait(40); } };
async function viaPlaywright(type) {
  const b = await type.launch();
  return { close: () => b.close(), async tab(width) {
    const phone = width < 600, c = await b.newContext({ viewport: { width, height: phone ? 844 : 900 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2, timezoneId: 'America/Chicago' }), p = await c.newPage();
    if (type === chromium) await c.grantPermissions(['clipboard-read', 'clipboard-write']);
    const outside = []; await c.route('**/*', (r) => { if (r.request().url().startsWith('http://127.0.0.1')) return r.continue(); outside.push(r.request().url()); return r.abort(); });
    return { outside, js: (code) => p.evaluate(code), go: (u) => p.goto(u), click: (s) => (phone ? p.locator(s).first().tap({ timeout: 5000 }) : p.locator(s).first().click({ timeout: 5000 })), type: (t) => p.keyboard.type(t), enter: () => p.keyboard.press('Enter'), paste: () => p.keyboard.press('Control+V'), shot: (f) => p.screenshot({ path: f, fullPage: true }), close: () => c.close() };
  } };
}
async function viaDriver(lane) {
  // the test browser's own toolbar would keep the window wider than a phone: its buttons are drawn small, the page is untouched
  const home = mkdtempSync(join(tmpdir(), 'emails-webkit-')); mkdirSync(join(home, 'gtk-3.0')); writeFileSync(join(home, 'gtk-3.0/gtk.css'), 'headerbar *,toolbar *,box>button,entry{min-width:0;padding:0;margin:0;border:0;-gtk-icon-transform:none} image{-gtk-icon-size:4px} headerbar image,toolbar image,entry image{opacity:0;-gtk-icon-source:none}');
  const screen = ':' + (120 + lane), port = 5120 + lane, at = 'http://127.0.0.1:' + port;
  const env = { ...process.env, DISPLAY: screen, XDG_CONFIG_HOME: home, WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '1', LIBGL_ALWAYS_SOFTWARE: '1' };
  const x = spawn('Xvfb', [screen, '-screen', '0', '1600x1200x24'], { stdio: 'ignore' }), d = spawn('WebKitWebDriver', ['--port=' + port], { env, stdio: 'ignore' });
  const call = async (m, p, body) => { const v = (await (await fetch(at + p, { method: m, body: body && JSON.stringify(body) })).json()).value; if (v && v.error) throw new Error(v.error + ': ' + v.message); return v; };
  for (let i = 0; ; i++) { try { await call('GET', '/status'); break; } catch (e) { if (i > 60) throw e; await wait(100); } }
  return { close: () => { d.kill(); x.kill(); rmSync(home, { recursive: true, force: true }); }, async tab(width) {
    const made = await call('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }), S = '/session/' + made.sessionId, tall = width < 600 ? 844 : 900;
    const js = async (code) => { const v = await call('POST', S + '/execute/async', { script: 'const done = arguments[arguments.length - 1]; Promise.resolve().then(() => (0, eval)(arguments[0])).then((v) => done({ v: v === undefined ? null : v }), (e) => done({ e: String(e) }));', args: [code] }); if (v.e) throw new Error(v.e); return v.v; };
    let bw = width, bh = tall; for (let i = 0; i < 5; i++) { await call('POST', S + '/window/rect', { width: bw, height: bh }); await wait(120); const [iw, ih] = await js('[innerWidth, innerHeight]'); if (iw === width && ih === tall) break; bw += width - iw; bh += tall - ih; }
    const keys = (list) => call('POST', S + '/actions', { actions: [{ type: 'key', id: 'k', actions: list }] }), press = (k) => [{ type: 'keyDown', value: k }, { type: 'keyUp', value: k }];
    return { outside: [], js, go: (u) => call('POST', S + '/url', { url: u }),
      async click(s) { const e = Object.values(await call('POST', S + '/element', { using: 'css selector', value: s }))[0]; await js(`document.querySelector(${JSON.stringify(s)}).scrollIntoView({ block: 'center' })`); await call('POST', `${S}/element/${e}/click`, {}); },
      type: (t) => keys([...t].flatMap(press)), enter: () => keys(press('\uE007')), paste: () => keys([{ type: 'keyDown', value: CTRL }, ...press('v'), { type: 'keyUp', value: CTRL }]),
      shot: async (f) => writeFileSync(f, Buffer.from(await call('GET', S + '/screenshot'), 'base64')), close: () => call('DELETE', S).catch(() => {}) };
  } };
}
const engine = (name, lane) => { const own = name === 'webkit' ? webkit : chromium; if (existsSync(own.executablePath())) return viaPlaywright(own); if (name === 'webkit' && existsSync('/usr/bin/WebKitWebDriver')) return viaDriver(lane); throw new Error(name + ' is not installed here'); };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/assets/ats-tokens.css"><link rel="stylesheet" href="/assets/job-emails.css"></head>
<body style="margin:0;padding:18px;background:var(--paper)"><div id="host" style="max-width:820px;margin:auto"></div><p id="under">Under</p><div id="gmail" contenteditable="true" style="min-height:40px"></div><script src="/assets/job-emails-texts.js"></script><script src="/assets/job-emails.js"></script><script>
window.errs=[];window.mails=[];window.saves=[];window.ups=0;addEventListener('error',function(e){errs.push(e.message)});addEventListener('unhandledrejection',function(e){errs.push(String(e.reason))});
document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href^="mailto:"]');if(a){e.preventDefault();mails.push(a.href)}},true);
function start(job,o){if(window.box)box.destroy();window.job=Object.assign({id:'j-1',title:'Operations Manager',company:'Juniper Freight',stage:'applied'},job);o=Object.assign({name:'Riley Example',plan:'pro',now:'2027-01-08T12:00:00',upgrade:function(){ups++}},o);window.box=ATSJobEmails.mount(document.getElementById('host'),window.job,o);return true}
function $(s){return document.querySelector(s)}function txt(s){return ($(s)||{}).innerText||''}function up(j){Object.assign(job,j);box.update(Object.assign({},job));return true}
</script></body></html>`;
const server = createServer((q, r) => {
  const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), file = join(ROOT, path.endsWith('/') ? path + 'index.html' : path);
  if (path === '/test') return r.writeHead(200, { 'content-type': TYPES['.html'] }).end(PAGE);
  if (!existsSync(file)) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const HOME = `http://127.0.0.1:${server.address().port}`;

async function walk(name, width, lane) {
  const at = `${name} ${width}: `, b = await engine(name, lane);
  try {
    const t = await b.tab(width), js = t.js, start = (job, o) => js(`start(${JSON.stringify(job)}, ${JSON.stringify(o || {})})`);
    const pick = (id) => t.click(`[data-email="${id}"]`), body = () => js(`txt('.je-body')`), bar = () => js(`txt('.je-bar')`), blank = (n) => `.je-body .je-blank:nth-of-type(${n})`;
    const saw = async (label) => { if (SHOTS) await t.shot(join(SHOTS, `${name}-${width}-${label}.png`)); };
    await t.go(HOME + '/test'); await until(js, 'document.readyState === "complete" && !!window.ATSJobEmails'); await js('document.fonts.ready.then(() => true)');
    same(at + 'the page is as wide as asked', await js('innerWidth'), width);

    // every stage, every kind of job, every email: the page shows what the model says, inside its width
    for (const [jn, j] of Object.entries(JOBS)) for (const stage of Object.keys(STAGE_COUNTS)) {
      await start({ title: null, company: null, ...j, stage }, { name: 'Zoë Núñez-Ångström' });
      const got = await js(`(() => { const out = []; for (const b of document.querySelectorAll('button.je-pick')) { b.click(); const M = ATSJobEmails.model, e = ATSJobEmailTexts.emails.find((e) => e.id === b.dataset.email), f = M.fill(e, job, 'Zoë Núñez-Ångström', new Date('2027-01-08T12:00:00'));
        if (txt('.je-body') !== f.body || txt('.je-subject') !== f.subject) out.push([e.id, 'text', txt('.je-body')]);
        if (document.querySelectorAll('.je-blank').length !== M.labelsIn(f.body).length) out.push([e.id, 'blanks']);
        if (document.documentElement.scrollWidth > innerWidth) out.push([e.id, 'too wide']);
        for (const n of document.querySelectorAll('.je button')) { const r = n.getBoundingClientRect(); if (r.width && (r.height < 43.5 || r.right > innerWidth || n.scrollWidth > n.clientWidth + 1)) out.push([e.id, n.textContent, r.width, r.height]); }
        if (document.querySelectorAll('[aria-pressed=true]').length !== 1) out.push([e.id, 'pressed']); }
        return out.concat(document.querySelectorAll('button.je-pick').length === ${STAGE_COUNTS[stage]} ? [] : ['count']); })()`);
      same(at + `${stage}, ${jn}: texts, blanks, size, taps`, got, []);
    }

    // fill the blanks by tapping and typing
    await start({ stage: 'interview', interview_at: '2027-01-07T14:00' });
    ok(at + 'thank you shows first after the interview', (await body()).includes('talking with me yesterday'), await body());
    ok(at + 'says how many blanks', (await bar()).startsWith('2 blanks to fill in'), await bar()); await saw('interview');
    const before = await js(`$('.je-acts').getBoundingClientRect().top + scrollY`);
    await t.click('.je-acts .btn--main');
    ok(at + 'Copy asks first, and names the blanks', (await bar()).startsWith('Still blank: their first name and something you talked about.') && (await js(`txt('.je-acts .btn--main')`)) === 'Copy email', await bar());
    same(at + 'the question moves nothing', await js(`$('.je-acts').getBoundingClientRect().top + scrollY`), before); await saw('asks');
    await t.click('.je-bar .je-link'); same(at + 'Fill them in selects the first blank', await js('String(getSelection())'), '[their first name]');
    await t.type('Dana'); ok(at + 'typing replaces it', (await body()).startsWith('Hi Dana,\n\nThank you'), await body());
    await t.click('.je-body .je-blank:not(.is-done)'); same(at + 'one tap selects a blank', await js('String(getSelection())'), '[something you talked about]');
    await t.type('the new dock'); ok(at + 'the second one too', (await body()).includes('hearing about the new dock. It gave') && (await bar()).startsWith('No blanks left'), [await body(), await bar()]);
    same(at + 'nothing is marked any more', await js(`[...document.querySelectorAll('.je-blank:not(.is-done)')].filter((n) => n.textContent).length`), 0); await saw('filled');

    // copy, then a real paste into a rich box like Gmail's
    await t.click('.je-acts .btn--main'); await until(js, `txt('.je-acts .btn--main') === 'Copied'`);
    await t.click('#gmail'); await t.paste(); await wait(150);
    // innerText counts an empty line's <div><br></div> twice, so the lines are read from the boxes the paste made
    const pasted = `(() => { const out = ['']; (function walk(n) { for (const c of n.childNodes) { if (c.nodeType === 3) c.data.split('\\n').forEach((s, i) => { if (i) out.push(''); out[out.length - 1] += s; }); else if (c.nodeName === 'BR') { if (!(c.parentNode.id !== 'gmail' && !c.nextSibling)) out.push(''); } else { if (c.nodeName === 'DIV' && c.previousSibling) out.push(''); walk(c); } } })($('#gmail')); return out.join('\\n'); })()`;
    same(at + 'pasted with every line break', (await js(pasted)).replace(/\u00a0/g, ' ').replace(/\n+$/, ''), await body());
    if (process.argv.includes('--paste')) console.log(at, await js(`$('#gmail').innerHTML`));
    await js(`$('#gmail').textContent = ''`); await t.click('.je-acts .btn:nth-child(2)'); await until(js, `txt('.je-acts .btn:nth-child(2)') === 'Copied'`);
    await t.click('#gmail'); await t.paste(); await wait(150); same(at + 'Copy subject', (await js(`txt('#gmail')`)).trim(), 'Thank you for the Operations Manager interview');
    await until(js, `txt('.je-acts .btn--main') === 'Copy email'`);
    await js(`Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: () => Promise.reject(new Error('no')) } }); document.execCommand = ((real) => function (c, ...a) { return c === 'copy' ? false : real.call(document, c, ...a); })(document.execCommand); true`);
    await t.click('.je-acts .btn--main'); await until(js, `txt('.je-bar').startsWith('Your browser did not let us copy')`);
    ok(at + 'no clipboard at all: the text is selected', (await js('String(getSelection())')).startsWith('Hi Dana,'));

    // the email app
    await t.click('.je-acts .btn:nth-child(3)'); const mail = await js('mails.pop()');
    same(at + 'the email app gets subject and text', [new URL(mail).searchParams.get('subject'), new URL(mail).searchParams.get('body').replace(/\r\n/g, '\n')], ['Thank you for the Operations Manager interview', await body()]);

    // an edit stays while the person looks around; our text comes back when asked
    await pick('interview-move'); ok(at + 'another email, one tap away', (await body()).includes('I can no longer make our interview'), await body());
    await pick('interview-thanks'); ok(at + 'the edit is still there', (await body()).startsWith('Hi Dana,'));
    await js(`up({ notes: 'x', company: 'Copperline Tools' })`); ok(at + 'a change to the job keeps the edit', (await body()).startsWith('Hi Dana,'), await body());
    await t.click('.je-reset'); ok(at + 'Undo edits', (await body()).startsWith('Hi [their first name],') && (await js(`getComputedStyle($('.je-reset')).visibility`)) === 'hidden', await body());

    // new lines, no name, and an update while typing
    await start({ stage: 'applied' }); await pick('applied-second');
    await t.click('.je-bar .je-link:last-child'); ok(at + 'no name: Hello', (await body()).startsWith('Hello,\n\nOne more') && (await bar()).startsWith('No blanks left'), await body());
    await js(`(() => { const r = document.createRange(), n = $('.je-body').lastChild; r.setStart(n, n.data.length); r.collapse(true); $('.je-body').focus(); getSelection().removeAllRanges(); getSelection().addRange(r); })()`);
    await t.enter(); await t.type('PS one'); await js(`up({ title: 'Fleet Manager', updated_at: 'now' })`); await t.type(' two');
    ok(at + 'Enter makes a line, and an update does not take the caret away', (await body()).endsWith('Riley Example\nPS one two'), await body());
    await js(`up({ stage: 'offer' })`); ok(at + 'a new stage shows its first email', (await js(`txt('.je-h')`)) === 'When you have an offer' && (await body()).includes('offering me the Fleet Manager role'), await body());
    await js(`(() => { const n = $('.je-subject'); n.focus(); getSelection().selectAllChildren(n); })()`); await t.type('One'); await t.enter(); await t.type('line'); same(at + 'the subject stays one line', await js(`$('.je-subject').textContent`), 'Oneline');

    // untrusted text, a long email, save, free, destroy
    const EVIL = '<img src=x onerror="errs.push(1)"><b>x</b>'; await start({ title: EVIL, company: EVIL, stage: 'applied' }, { name: EVIL }); await wait(80);
    same(at + 'stored text is never HTML', await js(`[document.querySelectorAll('.je img, .je b').length, errs.length]`), [0, 0]); ok(at + 'it is shown as typed', (await body()).includes(EVIL));
    await js(`start({ stage: 'closed' }, { save: (c) => saves.push(c), saved: { 'closed-thanks': { subject: 'Mine', body: 'Hi Sam,\\n\\n' + 'Zoë. '.repeat(500) } } })`);
    same(at + 'a saved edit is back', [await js(`txt('.je-subject')`), (await body()).slice(0, 7)], ['Mine', 'Hi Sam,']);
    await t.click('.je-acts .btn:nth-child(3)'); same(at + 'a long text: the app opens with the subject only', await js('mails.pop()'), 'mailto:?subject=Mine'); ok(at + 'and the person is told what to do', /too long|copied the text/.test(await bar()), await bar());
    await t.click('.je-reset'); await until(js, 'saves.length === 1'); same(at + 'save hears about it once', await js('saves.map((c) => [c.job_id, c.email_id, c.subject, c.body])'), [['j-1', 'closed-thanks', null, null]]);
    await start({ stage: 'offer' }, { plan: 'free' }); await saw('free');
    same(at + 'free: one full email, the others as a title, a lock and what they get', await js(`[document.querySelectorAll('button.je-pick').length, document.querySelectorAll('.je-lock svg').length, [...document.querySelectorAll('.je-lock b')].map((n) => n.textContent), [...document.querySelectorAll('.je-lock p')].every((n) => n.textContent.length > 20), txt('.je-more').trim(), $('.je').textContent.includes('happy to get the news')]`), [1, 3, ['Ask about pay', 'Accept', 'Decline'], true, 'Pro opens all of these. See Pro, $15 a month', true]);
    ok(at + 'free: no text of a locked email is on the page', await js(`!/Is there room|Just so we have|\\[the pay|decided not to|a great person/i.test($('.je').innerHTML)`));
    await t.click('.je-more .je-link'); same(at + 'See Pro asks the host', await js('ups'), 1);
    await start({ stage: 'closed' }, { plan: 'free' }); same(at + 'free: no Pro line when nothing is held back', await js(`$('.je-more').getClientRects().length`), 0);
    await js('box.destroy(); box.destroy(); box.update({}); true'); same(at + 'destroy leaves nothing', await js(`$('#host').childNodes.length`), 0);
    same(at + 'no errors, nothing asked of the outside', [await js('errs'), t.outside], [[], []]);

    // the demo page
    await t.go(HOME + '/reports/dash-emails-1230/'); await until(js, `!!document.querySelector('.je-body')`);
    for (const s of ['saved', 'applied', 'interview', 'offer', 'closed']) { await js(`(() => { const n = document.getElementById('stage'); n.value = '${s}'; n.dispatchEvent(new Event('change')); })()`); if (SHOTS && name === 'chromium') await saw('demo-' + s); }
    ok(at + 'the demo page works', (await js(`document.querySelector('.je-h').textContent`)) === 'After a no' && (await js('document.documentElement.scrollWidth <= innerWidth')));
    await t.close();
  } catch (e) { ok(at + 'the walk finished', false, String(e && e.stack || e)); } finally { await b.close(); }
}
const pairs = ['chromium', 'webkit'].filter((n) => !arg('--browser') || n === arg('--browser')).flatMap((n) => [390, 1440].filter((w) => !arg('--width') || w === +arg('--width')).map((w) => [n, w]));
await Promise.all(pairs.map(([n, w]) => walk(n, w, w === 390 ? 0 : 1)));   // a lane of its own for each width, also when the parts are started one by one
server.close();
console.log(`${count - bad} of ${count} checks pass (${textChecks} on the texts, the rest in ${pairs.map((p) => p.join(' ')).join(', ')})`);
process.exit(bad ? 1 : 0);
