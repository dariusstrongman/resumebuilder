// The free grader in a real browser, every state: score, one line fixed, every problem by name, then the two ways to the fixes (GRADER_GATE).
//   node scripts/grader_result_check.mjs [--engines chromium,webkit] [--widths 390,1440] [--shots DIR]      exit 1 on any failure
// The server is mocked with the answer shape app.js expects (scripts/grade_fix_examples.json holds real examples of it). Other hosts are refused.
// WebKit: Playwright's own when it is installed, else WebKitWebDriver (WebKitGTK; needs a display, for example xvfb-run).
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';

import { answer as made } from './grader_gate_answers.mjs';

const PW = createRequire(import.meta.url)('playwright');
const ROOT = new URL('..', import.meta.url).pathname;
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; };
const SHOTS = arg('shots', ''), ENGINES = arg('engines', 'chromium,webkit').split(','), WIDTHS = arg('widths', '390,1440').split(',').map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EX = JSON.parse(readFileSync(join(ROOT, 'scripts/grade_fix_examples.json'), 'utf8'));
const RESUME = EX.weak.resume + '\nCoached the Wrenfield Marmots chess club';
const MANY = Array.from({ length: 9 }, (_, i) => ({ title: 'Issue number ' + (i + 1), severity: ['low', 'medium', 'high'][i % 3], description: `Line ${i + 1} says little about the work; add one thing you did there.` }));

let fail = 0;
const ok = (c, m, note = '') => { if (!c) fail++; console.log((c ? 'pass ' : 'FAIL ') + m + (c || !note ? '' : '   ' + JSON.stringify(note))); };

// ---- the site, with the mock put in front of every page script
const MOCK = `<script>(function(){
  window.__sent=[];window.__errs=[];addEventListener('error',function(e){__errs.push(e.message)});
  var real=window.fetch.bind(window),later=window.setTimeout.bind(window);
  // the long waits of app.js, shortened: "a bit longer" after 25 s, give up after 90 s
  window.setTimeout=function(f,ms){var a=[].slice.call(arguments,2);return later.apply(null,[f,ms===25000?500:ms===90000?1600:ms].concat(a))};
  window.fetch=function(u,o){u=String(u&&u.url||u);if(new URL(u,location).origin===location.origin)return real(u,o);
    if(/webhook\\/health/.test(u))return Promise.resolve(new Response('{"status":"ok"}'));
    var post=o&&o.body&&/^\\{/.test(o.body)?JSON.parse(o.body):{},a=/grader-relay/.test(u)?window.__mail:post.mode==='grade'?window.__answer:null;
    if(!a)return Promise.reject(new TypeError('Failed to fetch'));
    __sent.push({url:u,body:post});
    return new Promise(function(done,no){
      if(o.signal)o.signal.addEventListener('abort',function(){no(new DOMException('Aborted','AbortError'))});
      if(a.hang)return;
      later(function(){a.drop?no(new TypeError('Failed to fetch')):done(new Response(a.text!==undefined?a.text:JSON.stringify(a.body),{status:a.status||200}))},a.wait||0)})};
  window.mammoth={extractRawText:function(){return Promise.resolve({value:window.__fileText||''})}};
})()</script>`;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer(async (q, s) => {
  let p = normalize(decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
  try {
    let b = await readFile(join(ROOT, p)); const html = extname(p) === '.html';
    if (html) b = b.toString().replace(/<head>/, '<head>' + MOCK);
    s.writeHead(200, { 'content-type': TYPE[extname(p)] || 'application/octet-stream', ...(html ? { 'content-security-policy': "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:" } : {}) }); s.end(b);
  } catch { s.writeHead(404); s.end(); }
}).listen(0);
await new Promise((r) => server.on('listening', r));
const BASE = 'http://127.0.0.1:' + server.address().port;

// ---- the same few actions in both browsers
const BAR = (v) => { document.querySelector('header').style.visibility = v; };   // the menu bar stays out of a picture of the whole box
async function playwright(engine, width) {
  const b = await PW[engine].launch(), c = await b.newContext({ viewport: { width, height: 844 } }), p = await c.newPage(); p.setDefaultTimeout(6000);
  return { go: (u) => p.goto(BASE + u, { waitUntil: 'load' }), js: (f, a) => p.evaluate(f, a), click: (s) => p.click(s), fill: (s, v) => p.fill(s, v), tab: () => p.keyboard.press('Tab'), enter: () => p.keyboard.press('Enter'),
    file: (s, path) => p.setInputFiles(s, path), shot: async (path) => { await p.evaluate(BAR, 'hidden'); await p.locator('#grader').screenshot({ path }); await p.evaluate(BAR, ''); }, view: (path) => p.screenshot({ path }), end: () => b.close() };
}
async function webdriver(width) {
  const at = await new Promise((r) => { const s = createServer().listen(0, () => { const n = s.address().port; s.close(() => r(n)); }); }), proc = spawn('WebKitWebDriver', ['--port=' + at], { stdio: 'ignore' }), W = 'element-6066-11e4-a52e-4f735466cecf';
  let base = `http://127.0.0.1:${at}/session`;
  const call = async (method, path, body) => {
    const r = await fetch(base + path, { method, body: body === undefined ? undefined : JSON.stringify(body) }), v = (await r.json()).value;
    if (v && v.error) throw new Error(v.error + ': ' + v.message);
    return v;
  };
  for (let i = 0; ; i++) try {
    const mini = '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser';
    const v = await call('POST', '', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: mini, args: ['--automation'] } } } });
    base += '/' + v.sessionId; break;
  } catch (e) { if (i > 40) throw e; await sleep(100); }
  const js = (f, a) => call('POST', '/execute/sync', { script: `return (${f}).apply(null,arguments)`, args: a === undefined ? [] : [a] });
  const el = async (s) => (await call('POST', '/element', { using: 'css selector', value: s }))[W];
  const keys = (k) => call('POST', '/actions', { actions: [{ type: 'key', id: 'k', actions: [{ type: 'keyDown', value: k }, { type: 'keyUp', value: k }] }] });
  // the window has a frame around the page: ask for the size until the page itself is right
  for (let w = width, h = 844, i = 0; i < 6; i++) {
    await call('POST', '/window/rect', { width: w, height: h }); await sleep(150);
    const [iw, ih] = await js(() => [innerWidth, innerHeight]); if (iw === width && ih === 844) break; w += width - iw; h += 844 - ih;
  }
  const png = async (path, data) => writeFile(path, Buffer.from(await data, 'base64'));
  return { go: (u) => call('POST', '/url', { url: BASE + u }), js, click: async (s) => { await js((q) => document.querySelector(q).scrollIntoView({ block: 'center', behavior: 'instant' }), s); await call('POST', `/element/${await el(s)}/click`, {}); },
    fill: async (s, v) => { const e = await el(s); await call('POST', `/element/${e}/clear`, {}); await call('POST', `/element/${e}/value`, { text: v }); }, tab: () => keys('\uE004'), enter: () => keys('\uE007'),
    file: async (s, path) => call('POST', `/element/${await el(s)}/value`, { text: path }), shot: async (path) => {
      const was = await js(() => scrollY), r = await call('GET', '/window/rect'), tall = await js(() => document.getElementById('grader').offsetHeight + 160);
      await js(BAR, 'hidden'); await call('POST', '/window/rect', { width: r.width, height: Math.max(844, tall) }); await js(() => document.getElementById('grader').scrollIntoView({ behavior: 'instant' })); await sleep(250);
      await png(path, call('GET', '/screenshot'));
      await call('POST', '/window/rect', { width: r.width, height: r.height }); await js(BAR, ''); await sleep(150); await js((y) => scrollTo({ top: y, behavior: 'instant' }), was); }, view: (path) => png(path, call('GET', '/screenshot')),
    end: async () => { await call('DELETE', ''); proc.kill(); } };
}

// ---- what is on the screen
const seen = () => {
  const r = document.getElementById('graderResult'), all = [...r.querySelectorAll('*')], one = (s) => r.querySelector(s), top = (s) => { const e = one(s); return e ? Math.round(e.getBoundingClientRect().top + scrollY) : null; };
  const css = (e) => getComputedStyle(e);
  return { shown: r.style.display === 'block', text: r.innerText, head: (one('#graderResultHead') || {}).textContent, focus: document.activeElement.id, say: document.getElementById('graderSay').textContent,
    meaning: (one('.grader-meaning') || {}).textContent, issues: [...r.querySelectorAll('.grader-issues li')].map((l) => [(l.querySelector('.grader-issue-step') || {}).textContent || '', l.innerText, !!l.querySelector('.grader-how')]), html: r.innerHTML, count: (one('#graderListHead') || {}).textContent || '', gate: !!one('#graderEmailCapture'), ask: !!one('#graderEmailInput'), paid: (one('#graderNextBtn') || {}).innerText, top: (one('.grader-top') || {}).innerText || '',
    order: ['#graderResultHead', '.grader-meaning', '.grader-fix,.grader-top', '.grader-issues', '.grader-now', '#graderEmailCapture'].map((s) => all.indexOf(one(s))).filter((v) => v >= 0), tops: ['.grader-fix,.grader-top', '.grader-issues', '.grader-now'].map(top).filter((v) => v !== null),
    parts: [...r.querySelectorAll('.grader-parts li')].map((l) => l.innerText.replace(/\s+/g, ' ')), keep: r.querySelectorAll('.grader-keep li').length, fix: !!one('.grader-fix'),
    gold: [...r.querySelectorAll('button,a')].filter((b) => css(b).backgroundColor === 'rgb(255, 181, 71)').map((b) => b.id), quiet: [...r.querySelectorAll('.grader-now-quiet a')].map((a) => a.getAttribute('href')),
    veiled: all.filter((e) => { const c = css(e); return c.filter !== 'none' || +c.opacity < 1 || c.visibility === 'hidden' || c.display === 'none' || e.hidden || /hidden|scroll|auto/.test(c.overflowY) && !e.matches('.grader-sr') && e.scrollHeight > e.clientHeight + 4; }).map((e) => e.className || e.tagName),
    wide: document.documentElement.scrollWidth > innerWidth, small: [...r.querySelectorAll('button,.grader-now-quiet a')].filter((b) => b.getBoundingClientRect().height < 43.5).map((b) => b.textContent),
    tiny: all.filter((e) => e.childElementCount === 0 && e.textContent.trim() && !e.closest('.gauge') && parseFloat(css(e).fontSize) < 13).map((e) => e.className), after: [...document.querySelectorAll('[data-jm-after]')].some((e) => e.getClientRects().length), errs: window.__errs };
};
const places = () => ['.grader-gauge-col', '.grader-issues', '.grader-now', '#graderWays', '.grader-reset', 'footer'].map((s) => { const e = document.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : 0; }).concat(Math.round(scrollY));

async function run(engine, width) {
  const b = engine === 'webkit' && !existsSync(PW.webkit.executablePath()) ? await webdriver(width) : await playwright(engine, width);
  const t = `${engine} ${width} `, pic = async (n) => { if (SHOTS) await b.shot(join(SHOTS, `${n}-${engine}-${width}.png`)); };
  const until = async (f, a, ms = 8000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(40)) if (await Promise.resolve(b.js(f, a)).catch(() => false)) return true; return false; };   // false too while the page changes
  const open = async (path = '/resume-grader.html') => { await b.go(path); await until(() => document.readyState === 'complete' && typeof renderGraderResult === 'function'); await b.js(() => { window.__ev = []; window.gtag = function () { window.__ev.push([].slice.call(arguments)); }; }); };
  const events = () => b.js(() => window.__ev.map((e) => e[1]));
  const grade = async (answer, text = RESUME) => {
    await b.js((a) => { window.__answer = a; }, answer);
    await b.click('#graderInput [data-tab="paste"]'); await b.js((v) => { document.getElementById('graderResumeText').value = v; }, text); await b.click('#graderBtn');
  };
  const result = async (body, path) => { await open(path); await grade({ body }); await until(() => document.getElementById('graderResult').style.display === 'block'); return b.js(seen); };
  const good = (r, n) => {
    ok(r.order.every((v, i) => v >= 0 && (!i || v > r.order[i - 1])) && r.tops.every((v, i) => !i || v > r.tops[i - 1]), t + n + ': score, their own line, the problems, then the ways on', r.order.concat(r.tops));
    ok(r.issues.every((i) => i[2] ? !i[0] : /^How to fix it: .{12,}[.!?]["”’]?$/.test(i[0])), t + n + ': each problem has its fix, or a closed button for it', r.issues);
    ok(r.gate === r.issues.some((i) => i[2]), t + n + ': it asks only when a fix is closed', [r.gate, r.issues]);
    if (r.issues.length) ok(new RegExp('^' + r.issues.length + '( more)? problems? (to fix|and how to fix (it|each))$').test(r.count), t + n + ': the true count', r.count);
    ok(r.gold.join() === 'graderTopBtn,graderNextBtn' && r.quiet.length === 1, t + n + ': the main button under the score and in the offer, one quiet link', [r.gold, r.quiet]);
    ok(!r.veiled.length && !r.wide && !r.small.length && !r.tiny.length && !r.after, t + n + ': nothing hidden, cut, too small or too wide', [r.veiled, r.wide, r.small, r.tiny, r.after]);
    ok(/Employers do not see it, and there is no single ATS score/.test(r.text) && !/—|undefined|NaN|\[object/.test(r.text), t + n + ': says whose score it is, clean text');
    ok(r.focus === 'graderResultHead' && /^Your resume scored \d+ out of 100/.test(r.head) && /^Your grade is ready/.test(r.say), t + n + ': the result is announced', [r.focus, r.head, r.say]);
    ok(!r.errs.length, t + n + ': no script errors', r.errs);
  };
  try {
    // the form
    await open();
    const form = await b.js(() => ({ file: document.getElementById('graderFileInput').labels.length && getComputedStyle(document.getElementById('graderFileInput')).display !== 'none', text: document.getElementById('graderResumeText').labels[0]?.textContent, picks: (() => { let n = 0; const i = document.getElementById('graderFileInput'); i.addEventListener('click', (e) => { n++; e.preventDefault(); }, { capture: true, once: false }); document.getElementById('graderUploadZone').click(); return n; })() }));
    ok(form.file && form.text === 'Your resume text', t + 'form: both fields have a real label', form); ok(form.picks === 1, t + 'form: a click in the zone opens the picker once', form.picks);
    await b.js(() => document.querySelector('#graderInput [data-tab="paste"]').focus()); await b.tab();
    ok(await b.js(() => document.activeElement.id === 'graderFileInput'), t + 'form: Tab reaches the file field'); await pic('form-focus');
    await b.click('#graderBtn'); ok(await until(() => /Choose your resume file first/.test(document.getElementById('graderInput').innerText)), t + 'form: nothing chosen is explained');
    const docx = join(await mkdtemp(join(tmpdir(), 'grader-')), 'Marcus Bell Resume.docx'); await writeFile(docx, 'x');
    await open(); await b.file('#graderFileInput', docx);
    ok(await until(() => /Marcus Bell Resume\.docx is ready/.test(document.getElementById('graderSay').textContent) && document.querySelector('.upload-zone.has-file')), t + 'upload: the file name shows and is announced'); await pic('form-file');
    await b.js(([x, a]) => { window.__fileText = x; window.__answer = { body: a }; }, [RESUME, EX.weak.answer]); await b.click('#graderBtn');
    ok(await until(() => document.querySelector('.grader-issues li')), t + 'upload: a Word file is read and graded'); 
    await b.click('.grader-reset'); ok(await until(() => document.getElementById('graderInput').style.display === 'block' && !document.getElementById('graderResult').childElementCount), t + 'grade another: the form is back');
    await b.click('#graderRemoveFile'); ok(await b.js(() => !document.querySelector('.has-file') && document.activeElement.id === 'graderFileInput'), t + 'upload: Remove clears the file and keeps the focus');
    ok(await b.js(() => { const f = (n, s) => { const x = new File(['x'], n); Object.defineProperty(x, 'size', { value: s }); return graderFileProblem(x); }; return /docx or PDF/.test(f('a.doc', 9)) && /PDF or Word/.test(f('a.png', 9)) && /5 MB/.test(f('a.pdf', 6e6)) && !f('a.pdf', 9); }), t + 'upload: wrong type and size are named');

    // the answers
    const weak = await result(EX.weak.answer); good(weak, 'weak');
    await pic('weak');
    ok(weak.issues.length === 4 && weak.fix && weak.keep === 3 && /^Readability 100 out of 100 Found:/.test(weak.parts[0]) && weak.parts.length === 1, t + 'weak: every issue, the fixed line, the strengths and only the part that came back', weak.parts);
    ok(/Fix first/.test(weak.issues[0][1]) && weak.issues[0][2] && !/Add truthful figures that show your impact/i.test(weak.html), t + 'weak: worst first, and the closed fix is not in the page', weak.issues[0]);
    const sent = await b.js(() => window.__sent); ok(sent.length === 1 && sent[0].body.mode === 'grade' && sent[0].body.resume.startsWith('Marcus Bell'), t + 'weak: graded once');
    const strong = Object.values(EX).map((e) => e.answer).find((a) => a.score >= 90 && a.issues); const top = await result(strong); good(top, '90 and up'); ok(/Excellent/.test(top.meaning), t + '90 and up: ' + top.meaning); await pic('strong');
    const low = await result(Object.values(EX).map((e) => e.answer).find((a) => a.score < 40 && a.issues)); good(low, 'under 40'); await pic('low');
    // GRADE_LETTERS (12-31): the letter, the words and the emailed letter follow the score, whatever letter the server sends
    for (const [score, letter, words] of [[100, 'A', 'Excellent'], [90, 'A', 'Excellent'], [89, 'B', 'Good'], [80, 'B', 'Good'], [79, 'C', 'Fair'], [78, 'C', 'Fair'], [70, 'C', 'Fair'], [69, 'D', 'Mixed'], [60, 'D', 'Mixed'], [59, 'F', 'It needs'], [0, 'F', 'It is hard'], [85, 'B', 'Good'], [92, 'A', 'Excellent'], ['78', 'C', 'Fair']]) {
        const r = await result({ ...EX.good.answer, score, grade: score === 78 ? 'B' : 'C+' }), got = await b.js(() => [document.querySelector('.gauge-score').textContent, document.querySelector('.gauge-grade-badge').textContent, (document.querySelector('.gauge-fill') || { className: { baseVal: '' } }).className.baseVal, graderReport(window._graderLastResult).grade, graderReport(window._graderLastResult).score]);
        ok(got[0] === String(score) && got[1] === 'Grade ' + letter && (!+score || got[2].endsWith('grade--' + letter)) && got[3] === letter && got[4] === score && r.head === 'Your resume scored ' + score + ' out of 100, grade ' + letter + '.' && r.meaning.startsWith(words), t + 'letter at ' + score, [got, r.head, r.meaning]);
        if ([78, 85, 92].includes(score)) await pic('letter-' + score);
    }
    for (const score of [undefined, 'seventy']) { await open(); await grade({ body: { ...EX.good.answer, score, grade: 'B' } }); const said = await until(() => document.getElementById('graderError')?.innerText.trim()), now = await b.js(() => [document.getElementById('graderError')?.innerText, document.querySelectorAll('.gauge-grade-badge').length, document.getElementById('graderInput').style.display]); ok(said && !now[1] && now[2] === 'block' && !/grade [A-F]\b/i.test(now[0]), t + 'no number, no letter: ' + score, now); }
    await open(); ok((await b.js(() => [...document.querySelectorAll('#what-is-a-good-resume-score ~ table strong')].slice(0, 5).map((e) => e.textContent.replace(/\s/g, '')))).join() === 'A·90–100,B·80–89,C·70–79,D·60–69,F·0–59', t + 'the table on the page uses the same scale');
    const none = await result({ score: 92, grade: 'A', issues: [] }); good(none, 'no issues'); ok(/No problems to list/.test(none.text) && !none.gate && !none.parts.length && !none.keep && !none.fix, t + 'no issues: nothing is made up', none.parts); await pic('none');
    const many = await result({ score: 60, grade: 'D', summary: 'x'.repeat(90), issues: [...MANY, 'Dates are missing on two jobs', { title: 'Too long', severity: 'odd', description: 'It runs to 4 pages.' }], categories: { writing: { score: 60, notes: 'Mostly duties.' }, evidence: 20, layout: null }, ats_compatibility: { score: 75, notes: 'To fix: no phone number.' } });
    good(many, 'many'); ok(many.issues.length === 10 && many.top && many.parts.length === 3 && /Fix first/.test(many.issues[1][1]) && many.gate, t + 'many: one open and 10 named, plain text ones too, and three parts', many.parts); await pic('many');
    const danger = await result({ score: '71.4', issues: [{ title: '<img src=x onerror=__errs.push(1)>', description: 'a <b>b</b>' }], summary: '<script>1</script>' }); good(danger, 'odd text'); ok(await b.js(() => !document.querySelector('#graderResult img,#graderResult script')) && /scored 71 /.test(danger.head), t + 'odd text stays text');
    await open('/resume-grader.html?regrade=1&prev=48'); await grade({ body: EX.weak.answer }); await until(() => document.querySelector('.grader-lift')); ok(/Last time 48, now 55: 7 points up/.test(await b.js(() => document.querySelector('.grader-lift').textContent)), t + 'a second grade says how far it moved'); await pic('again');

    // nothing moves
    await open(); await grade({ body: EX.weak.answer }); await until(() => document.querySelector('.grader-now'));
    const p0 = await b.js(places); if (SHOTS) await b.view(join(SHOTS, `first-view-${engine}-${width}.png`)); await sleep(1300); const p1 = await b.js(places);
    ok(JSON.stringify(p0) === JSON.stringify(p1), t + 'the result stands still', [p0, p1]); ok(p0[0] > 60 && p0[0] < 220 && await b.js(() => { const f = document.querySelector('.grader-offer').getBoundingClientRect(), x = document.querySelector('.grader-fix').getBoundingClientRect(); return f.bottom < innerHeight && x.top < innerHeight - 120; }), t + 'the score, the way to the fixes and their own line are in the first view', p0);
    ok(await b.js(() => !document.querySelector('dialog[open],.toast.show')), t + 'nothing pops up');
    // GRADER_GATE: an address opens every fix at once, the copy goes out behind it
    const openNow = () => b.js(() => ({ head: document.getElementById('graderListHead').textContent, focus: document.activeElement.id, steps: [...document.querySelectorAll('#graderList .grader-issue-step')].map((e) => e.textContent), shut: document.querySelectorAll('.grader-how').length, ways: !!document.getElementById('graderWays'), sent: document.getElementById('graderSent')?.textContent, left: document.querySelector('.grader-left')?.textContent, kept: localStorage.getItem('atshack_grader_open'), top: Math.round(document.getElementById('graderListHead').getBoundingClientRect().top), mails: window.__sent.filter((s) => s.body.mode === 'grade-email') }));
    const ask = async (score, n, fixed, path) => { await open(path); await b.js(() => { localStorage.removeItem('atshack_grader_open'); localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token'); }); const r = await result(made(score, n, fixed), path); return r; };
    for (const [score, n, fixed] of [[78, 4, true], [78, 4, false], [35, 8, true], [92, 2, true], [64, 2, false], [72, 1, false], [72, 1, true], [92, 0, false]]) for (const path of ['/resume-grader.html', '/']) {
      const r = await ask(score, n, fixed, path), tag = `${path} ${score}, ${n} problems${fixed ? ', line' : ''}`, shut = n < 2 ? 0 : fixed ? n : n - 1; good(r, tag);
      ok(r.issues.filter((i) => i[2]).length === shut && r.gate === shut > 0 && r.ask === shut > 0, t + tag + ': ' + shut + ' closed', r.issues);
      ok((score < 80 ? /^Fix it for me/ : /^Match it to a job/).test(r.paid) && (score < 80 || /Is it right for the job you want/.test(r.text)), t + tag + ': the right $1 offer', r.paid);
      ok(!shut || new RegExp(shut === 1 ? 'opens the fix right here' : shut === 2 ? 'opens both fixes right here' : 'opens all ' + shut + ' fixes right here').test(r.text), t + tag + ': the button tells the true count');
      if (path !== '/' || score === 78 && fixed) { await pic(`state-${path === '/' ? 'home-' : ''}${score}-${n}${fixed ? '-line' : ''}`); await b.js(() => document.getElementById('graderResult').scrollIntoView({ behavior: 'instant' })); if (SHOTS && n > 1) await b.view(join(SHOTS, `first-${path === '/' ? 'home-' : ''}${score}-${n}${fixed ? '-line' : ''}-${engine}-${width}.png`)); }
    }
    for (const path of ['/resume-grader.html', '/']) {
      await ask(78, 4, true, path);
      await b.js(() => document.getElementById('graderFix').scrollIntoView({ block: 'center', behavior: 'instant' })); await until(() => window.__ev.some((e) => e[1] === 'grader_fix_shown'));
      await b.js(() => document.getElementById('graderList').scrollIntoView({ block: 'center', behavior: 'instant' })); await until(() => window.__ev.some((e) => e[1] === 'grader_problems_shown'));
      await b.js(() => document.querySelector('.grader-how').focus()); await b.enter();
      ok(await until(() => document.activeElement.id === 'graderEmailInput'), t + path + ' a closed fix leads to the email field');
      await until(() => window.__ev.some((e) => e[1] === 'grader_email_ask_shown') && window.__ev.some((e) => e[1] === 'grader_ways_shown'));
      await b.click('#graderEmailBtn'); ok(await until(() => /Enter your email address/.test(document.getElementById('graderEmailCapture').innerText)), t + path + ' an empty field is explained');
      await b.fill('#graderEmailInput', 'dana@gmial.com'); await b.click('#graderEmailBtn');
      ok(await until(() => /Did you mean dana@gmail\.com/.test(document.getElementById('graderEmailCapture').innerText)) && (await openNow()).shut === 4, t + path + ' a typo is caught and nothing opens'); if (path !== '/') await pic('typo');
      await b.js(() => { window.__mail = { status: 500, text: 'no', wait: 500 }; window.__shift = 0; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__shift += e.value; })).observe({ type: 'layout-shift' }); } catch (_) {} });
      await b.fill('#graderEmailInput', 'dana@example.com'); await b.click('#graderEmailBtn');
      const now = await openNow(); ok(now.shut === 0 && now.steps.length === 4 && now.steps.every((x) => x.length > 30) && /and how to fix each/.test(now.head) && !now.ways && now.kept === '1', t + path + ' open at once, before the email is through', now);
      ok(now.focus === 'graderListHead' && now.top >= 60 && now.top < 500, t + path + ' the view and the focus are at the fixes', now); ok(/4 fixes to make by hand.*rewrite for \$1/.test(now.left), t + path + ' one quiet $1 line after the fixes', now.left);
      const before = await b.js(places); ok(await until(() => /could not email the copy.*open here/i.test(document.getElementById('graderSent').textContent)), t + path + ' a failed email says so, the fixes stay'); const after = await b.js(places);
      ok(JSON.stringify(before) === JSON.stringify(after), t + path + ' the email answer moves nothing', [before, after]); if (path !== '/') { await pic('open-mail-failed'); if (SHOTS) await b.view(join(SHOTS, `open-view-${engine}-${width}.png`)); }
      await b.js(() => { window.__mail = { body: { ok: true } }; }); await b.click('#graderSent button'); ok(await until(() => /We sent a copy to dana@example\.com/.test(document.getElementById('graderSent').textContent)), t + path + ' try again sends it'); await pic('open' + (path === '/' ? '-home' : ''));
      const mail = (await openNow()).mails.pop().body; ok(mail.email === 'dana@example.com' && mail.grade.issues.length === 4 && mail.grade.issues.every((i) => i.description.length > 30) && mail.grade.issues[1].severity === 'high' && mail.grade.issues[3].severity === 'low' && mail.grade.fix && mail.resume.startsWith('Marcus'), t + path + ' the copy holds every fix, worst first', mail.grade.issues);
      const ev = await events(); ok(['resume_graded', 'grader_result', 'grader_fix_shown', 'grader_problems_shown', 'grader_fix_asked', 'grader_ways_shown', 'grader_email_ask_shown', 'grader_unlocked', 'grader_email_failed', 'grader_email_capture', 'grader_email_given'].every((n) => ev.filter((e) => e === n).length === 1), t + path + ' events: old names kept, new steps added, once each', ev);
      const again = await result(made(81, 3, true), path); good(again, path + ' next grade'); ok(!again.gate && again.issues.every((i) => i[0]), t + path + ' not asked again in this browser'); if (path !== '/') await pic('again-open');
      // signed in: one press, no email unless asked
      await open(path); await b.js(() => { localStorage.removeItem('atshack_grader_open'); localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'x', expires_at: 9999999999, user: { email: 'dana@example.com' } })); });
      const mine = await result(made(78, 4, true), path); good(mine, path + ' signed in'); ok(mine.gate && !mine.ask && /Show the full breakdown/.test(mine.text) && /No email is sent/.test(mine.text), t + path + ' signed in: one button, no email field'); if (path !== '/') await pic('signed-in');
      await b.js(() => { window.__mail = { body: { ok: true } }; }); await b.click('#graderOpenBtn'); await sleep(300); const own = await openNow(); ok(own.shut === 0 && own.steps.length === 4 && !own.mails.length, t + path + ' signed in: opens, no email sent', own); if (path !== '/') await pic('signed-in-open');
      await b.click('#graderSent button'); ok(await until(() => /We sent a copy to dana@example\.com/.test(document.getElementById('graderSent').textContent)) && (await openNow()).mails.length === 1, t + path + ' signed in: a copy only when asked');
      await b.js(() => localStorage.clear());
    }
    // the $1 way from a closed result, and from an open one: the resume comes along, in Clean up mode
    await ask(78, 4, true);
    ok(await b.js(() => (document.getElementById('graderResult').innerText.match(/with your email/g) || []).length === 1), t + 'the email is named once above the list');
    await b.click('.grader-jump a'); ok(await until(() => { const r = document.getElementById('graderEmailCapture').getBoundingClientRect(); return r.top >= 66 && r.top < innerHeight - 200; }), t + 'the quiet link goes to the email part');
    if (width >= 900) ok(await b.js(() => getComputedStyle(document.querySelector('.grader-jump a')).color !== 'rgb(255, 255, 255)'), t + 'a link stays readable under the mouse');
    if (width >= 900) { const col = []; for (const id of ['graderFix', 'graderList']) { await b.js((i) => document.getElementById(i).scrollIntoView({ behavior: 'instant', block: 'start' }), id); await sleep(100); col.push(await b.js(() => [document.querySelector('.gauge').getBoundingClientRect().top, document.getElementById('graderTopBtn').getBoundingClientRect().bottom, document.querySelector('header').getBoundingClientRect().bottom, innerHeight])); }
      ok(col.every((c) => c[0] >= c[2] && c[1] < c[3]), t + 'the score and its button stay in view, below the top bar', col); if (SHOTS) await b.view(join(SHOTS, `stays-${engine}-${width}.png`)); }
    for (const [first, event, press] of [[false, 'grader_paid_instead', '#graderNextBtn'], [false, 'grader_paid_instead', '#graderTopBtn'], [true, 'grader_paid_after_open', '#graderLaterBtn']]) {
      await ask(78, 4, true); await b.js(() => { window.__mail = { body: { ok: true } }; window.__paid = []; const g = window.gtag; window.gtag = function () { g.apply(null, arguments); sessionStorage.setItem('ev', JSON.stringify(window.__ev.map((e) => e[1]))); }; });
      if (first) { await b.fill('#graderEmailInput', 'dana@example.com'); await b.click('#graderEmailBtn'); }
      await b.click(press); ok(await until(() => location.pathname === '/tailor/' && document.querySelector('[name="resumeMode"]:checked')?.value === 'cleanup'), t + event + ': Tailor, Clean up chosen');
      const ev = await b.js(() => JSON.parse(sessionStorage.getItem('ev') || '[]')); ok(ev.includes(event) && ev.includes('grader_upsell_click') && ev.includes('grader_fix_click'), t + event + ': counted', ev); await b.js(() => localStorage.clear());
    }

    // the waits and the failures
    await open(); await grade({ body: EX.weak.answer, wait: 1300 }); ok(await until(() => /Reading your resume/.test(document.getElementById('graderSay').textContent) && document.getElementById('graderLoading').style.display === 'block'), t + 'slow: the wait is announced');
    ok(await until(() => /taking a bit longer/.test(document.getElementById('graderLoading').innerText)), t + 'slow: says it takes longer'); await pic('slow'); ok(await until(() => document.querySelector('.grader-issues li')), t + 'slow: the answer still comes');
    const LIMIT = { five: 'You have used your 5 free grades for today. Sign in for 10 a day of your own, or get your tailored resume for $1.', ten: 'You have used your 10 grades for today. Come back tomorrow.', network: "This network has used today's free grades. Sign in for your own.", all: "Today's free grades are used up for everyone. Sign in for your own, or come back tomorrow.", busy: 'Grading is very busy today. Please come back tomorrow.' };
    const cases = [['limit five', { status: 429, body: { error: LIMIT.five } }, 'That’s today’s 5 free grades.', 'Sign in'], ['limit ten', { body: { error: LIMIT.ten } }, 'That’s all your grades for today.', 'Tailor it for $1'], ['limit network', { body: { error: LIMIT.network } }, 'This network used today’s free grades.', 'Sign in'], ['limit all', { body: { error: LIMIT.all } }, 'Today’s free grades are used up.', 'Sign in'], ['limit busy', { body: { error: LIMIT.busy } }, 'Grading is very busy today.', 'Tailor it for $1'],
      ['posting', { body: { not_resume: 'job_posting', error: 'x' } }, 'That looks like a job posting.', ''], ['not a resume', { body: { not_resume: 'recipe' } }, 'That doesn’t look like a resume.', ''], ['server error page', { status: 500, text: '<h1>Error</h1>' }, 'That didn’t go through.', 'Try again'], ['dropped', { drop: 1 }, 'The connection dropped.', 'Try again'], ['no answer', { hang: 1 }, 'That took too long.', 'Try again'], ['no score', { body: { score: null, issues: [] } }, 'That didn’t go through.', 'Try again'], ['empty', { body: {} }, 'That didn’t go through.', 'Try again']];
    for (const [n, answer, title, act] of cases) {
      await open(); await grade(answer); await until(() => document.querySelector('#graderError .fail__title'));
      const f = await b.js(() => { const e = document.getElementById('graderError'), r = e.getBoundingClientRect(); return { title: e.querySelector('.fail__title')?.textContent, acts: e.querySelector('.fail__btn')?.textContent || '', focus: document.activeElement === e, role: e.getAttribute('role'), on: r.height > 0 && r.top > 60 && r.bottom < innerHeight, kept: document.getElementById('graderResumeText').value.length > 100, live: !document.getElementById('graderBtn').disabled, result: document.getElementById('graderResult').childElementCount }; });
      ok(f.title === title && f.acts === act && f.focus && f.role === 'alert' && f.on && f.kept && f.live && !f.result, t + n + ': ' + title, f);
      if (/five|no score/.test(n)) await pic(n.replace(' ', '-'));
    }
    await b.js((a) => { window.__answer = { body: a }; }, EX.weak.answer); await b.click('#graderError .fail__btn'); ok(await until(() => document.querySelector('.grader-issues li')), t + 'Try again works');
    await open(); await grade({ body: EX.weak.answer }, 'too short'); ok(await until(() => /too short to grade/.test(document.getElementById('graderInput').innerText)), t + 'a short text is explained');

    // the other pages, and the ways on
    for (const [path, link] of [['/ats-resume-checker-no-sign-up.html', '#against-a-posting'], ['/', '/keyword-extractor.html'], ['/resume-grader.html', '#grade-against-a-job']]) {
      const r = await result(EX.middle.answer, path); good(r, path); ok(r.quiet[0] === link, t + path + ' free check: ' + link, r.quiet); await pic('page' + path.replace(/\W+/g, '-'));
      ok(await b.js((l) => l[0] === '/' || !!document.querySelector(l) && document.getElementById('jmCv').value.startsWith('Marcus'), link), t + path + ' free check: the resume is already there');
    }
    await b.js(() => document.getElementById('graderNextBtn').focus()); await b.enter();
    ok(await until(() => location.pathname === '/tailor/'), t + 'main button, by keyboard: the Tailor page');
    ok(await until(() => /Wrenfield/.test([...document.querySelectorAll('textarea')].map((x) => x.value).join() + document.body?.innerText) && document.querySelector('[name="resumeMode"]:checked')?.value === 'cleanup'), t + 'the resume came along');
    ok(await b.js(() => !!document.querySelector('[name="resumeMode"][value="cleanup"]') && /Clean up/.test(document.body.innerText)), t + 'Clean up is there, as we said');
  } catch (e) { ok(false, t + 'stopped: ' + e.message.slice(0, 400)); } finally { await b.end().catch(() => {}); }
}
if (SHOTS) await mkdir(SHOTS, { recursive: true });
await Promise.all(ENGINES.flatMap((e) => WIDTHS.map((w) => run(e, w))));
server.close();
console.log(fail ? `GRADER RESULT CHECK: ${fail} FAILED` : 'GRADER RESULT CHECK OK');
process.exit(fail ? 1 : 0);
