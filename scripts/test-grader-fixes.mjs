// test-grader-fixes.mjs (12-24): the grader / free-tool bug-hunt fixes. No browser: the page scripts run in node:vm against a tiny fake DOM.
// Covers G-01 (email sent only on a real ok), G-02 (capture/given fire once, only after success), G-09 (upload rules + specific read errors),
// G-13 (api.html uses the shared email check), G-14/15 (keyword extractor), G-16/17 (bullet analyzer), G-24 (email check dots).
// Run: node scripts/test-grader-fixes.mjs        (ROOT=<dir> tests another checkout, e.g. one made from origin/main, to see it fail)
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import vm from 'node:vm';

const ROOT = process.env.ROOT ? resolve(process.env.ROOT) : resolve(new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const read = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('pass', m); };
const tick = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };

// ---- tiny fake DOM
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function mk() {
  const e = { children: [], style: {}, listeners: {}, _html: '', _t: '', value: '', disabled: false, offsetHeight: 0, offsetParent: {},
    classList: { s: new Set(), add(c) { this.s.add(c); }, remove(c) { this.s.delete(c); }, contains(c) { return this.s.has(c); }, toggle() {} },
    addEventListener(t, f) { e.listeners[t] = f; }, appendChild(c) { e.children.push(c); }, focus() {}, scrollIntoView() {}, setAttribute() {}, querySelector() { return null; }, querySelectorAll() { return []; } };
  Object.defineProperty(e, 'textContent', { get: () => e._t, set: (v) => { e._t = String(v); e._html = esc(String(v)); } });
  Object.defineProperty(e, 'innerHTML', { get: () => e._html, set: (v) => { e._html = String(v); if (v === '') e.children = []; } });
  return e;
}
function fakeDoc() {
  const els = new Proxy({}, { get: (t, k) => (t[k] ||= mk()) });
  return { els, readyState: 'complete', getElementById: (id) => els[id], createElement: () => mk(), querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: mk() };
}
// top-level function source out of a script file
function fnSrc(src, name) {
  const i = src.indexOf('\nfunction ' + name + '(');
  if (i < 0) return null;
  const j = src.indexOf('\n}\n', i);
  return src.slice(i + 1, j + 3);
}
function inlineScript(html, needle) {
  const all = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  return all.find((s) => s.includes(needle));
}

// ---- G-01 / G-02: sendGraderReport
const app = read('app.js');
async function sendCase(answer) {
  const doc = fakeDoc();
  const events = []; const toasts = [];
  doc.getElementById('graderEmailInput').value = 'someone@gmail.com'; doc.getElementById('graderEmailBtn'); doc.getElementById('graderEmailCapture');
  const win = { ATSEmail: { validateField: () => true }, _graderLastResult: { score: 70 }, _graderResumeText: 'resume text', SelfOperate: undefined };
  const ctx = vm.createContext({ document: doc, window: win, console, setTimeout, parseFloat,
    track: (n, p) => events.push(n), toast: (m) => toasts.push(m), ATSFriendlyError: (e) => 'friendly', escapeHtml: esc,
    GRADER_EMAIL_VARIANT: 'v', GRADER_EMAIL_URL: 'https://relay.invalid/',
    fetch: () => answer.abort ? Promise.reject(new TypeError('Failed to fetch')) : Promise.resolve({ ok: answer.status < 400, status: answer.status, json: () => (answer.body === undefined ? Promise.reject(new Error('no json')) : Promise.resolve(answer.body)) }) });
  vm.runInContext(fnSrc(app, 'graderScoreBand') + ['displayText', 'graderFix', 'graderReport'].map((n) => fnSrc(app, n) || '').join('') + fnSrc(app, 'sendGraderReport'), ctx);
  ctx.sendGraderReport();
  await tick();
  return { events, toasts, sent: doc.els.graderEmailCapture.classList.contains('is-sent') };
}
for (const [name, ans] of [['HTTP 500 html', { status: 500 }], ['403 {message}', { status: 403, body: { message: 'Authorization data is wrong!' } }], ['500 {message}', { status: 500, body: { message: 'Error in workflow' } }],
  ['200 empty body', { status: 200 }], ['200 {ok:false}', { status: 200, body: { ok: false } }], ['network error', { abort: true }]]) {
  const r = await sendCase(ans);
  ok(!r.sent && !r.events.includes('grader_email_given') && !r.events.includes('grader_email_capture') && r.events.filter((e) => e === 'grader_email_failed').length === 1, 'G-01/G-02 ' + name + ' is a failed send (no Sent box, no given/capture, one failed)');
}
{
  const r = await sendCase({ status: 200, body: { ok: true } });
  ok(r.sent && r.events.filter((e) => e === 'grader_email_capture').length === 1 && r.events.filter((e) => e === 'grader_email_given').length === 1 && !r.events.includes('grader_email_failed'), 'G-01/G-02 {ok:true} sends once: one capture, one given');
}

// ---- G-09: file rules and specific read errors
{
  const ctx = vm.createContext({});
  const a = fnSrc(app, 'graderFileProblem'), b = fnSrc(app, 'graderReadMessage');
  ok(!!a && !!b, 'G-09 graderFileProblem and graderReadMessage exist');
  if (a && b) {
    vm.runInContext(a + b, ctx);
    const f = (name, size = 1000) => ctx.graderFileProblem({ name, size });
    ok(f('a.pdf') === '' && f('A.DOCX') === '', 'G-09 pdf and docx are accepted');
    ok(/\.docx or PDF/.test(f('old.doc')), 'G-09 .doc is refused at selection with the save-as message');
    ok(/PDF or Word/.test(f('notes.txt')) && /PDF or Word/.test(f('noext')) && /PDF or Word/.test(f('resume.pdf.exe')), 'G-09 txt, no extension and .pdf.exe are refused');
    ok(/too large/.test(f('a.pdf', 6 * 1024 * 1024)), 'G-09 over 5 MB is refused');
    ok(/scanned/.test(ctx.graderReadMessage(new Error('PDF appears to be scanned or image-based. Please use the Paste Text tab.'))), 'G-09 scanned PDF keeps its specific message');
    ok(/\.doc file/.test(ctx.graderReadMessage(new Error('.doc format is not supported. Please save as .docx'))), 'G-09 .doc read error keeps its specific message');
    ok(/Paste text tab/.test(ctx.graderReadMessage(new Error('boom'))), 'G-09 unknown errors fall back to the generic line');
  }
}

// ---- G-13: api.html signup uses the shared email check
{
  const api = read('api.html');
  // Keys are made in the account page since 12-28, so api.html has no form of its own; if one comes back it must use the shared check.
  ok(!/<(?:input|form)\b/i.test(api) || (/assets\/email-check\.js/.test(api) && /ATSEmail\.validateField\(input\)/.test(api)), 'G-13 api.html has no email form, or validates it with ATSEmail');
}

// ---- G-24: email check dots
{
  const doc = { ...fakeDoc(), getElementById: () => null, addEventListener() {} }; const win = {};
  vm.runInContext(read('assets/email-check.js'), vm.createContext({ window: win, document: doc, setTimeout, Object, WeakMap, Event: class {} }));
  const c = (v) => win.ATSEmail.check(v).ok;
  ok(!c('a..b@x.com') && !c('.a@x.com') && !c('a.@x.com') && c('a.b@x.com') && c('a+tag@x.co'), 'G-24 consecutive, leading and trailing dots in the local part are refused');
}

// ---- G-14 / G-15: keyword extractor
async function runKx(text) {
  const doc = fakeDoc(); const events = [];
  const ctx = vm.createContext({ document: doc, window: { gtag: () => {} }, gtag: (...a) => events.push(a), Set, RegExp, console });
  vm.runInContext(inlineScript(read('keyword-extractor.html'), 'kxRun'), ctx);
  doc.els.kxInput.value = text;
  doc.els.kxRun.listeners.click();
  const word = (c) => c.innerHTML.replace(/<.*$/, '');
  return { skills: doc.els.kxSkills.children.map(word), freq: doc.els.kxFreq.children.map(word), status: doc.els.kxStatus.textContent, visible: doc.els.kxResults.classList.contains('visible') };
}
{
  const r = await runKx('Estamos buscando un ingeniero con experiencia en gestión de proyectos y comunicación efectiva. Café con equipo en Zürich. Müller GmbH busca desarrollador con experiencia.');
  const all = [...r.skills, ...r.freq];
  ok(all.includes('gestión') && all.includes('comunicación') && all.includes('café') && !all.includes('gesti') && !all.includes('caf'), 'G-14 accented words stay whole');
  const s = await runKx('We use Python, R, SQL, .NET, C# and React.js with Go in a big team building products for customers every single day, with C++/C# tools too.');
  ok(['r', '.net', 'c#', 'react.js', 'go', 'python', 'sql', 'c++'].every((k) => s.skills.includes(k)) && !s.freq.includes('net'), 'G-15 R, .NET, C#, React.js, Go and C++/C# count as skills: ' + s.skills.join(','));
  const g = await runKx('Go to market strategy and go live with the new product launch plan to deliver value for our customers this quarter fully committed.');
  ok(!g.skills.includes('go') && !g.freq.includes('go'), 'G-15 plain English "go" is not a skill');
  const rd = await runKx('Lead the R&D group and plan the research budget for the next fiscal year across every single product line we make here today.');
  ok(!rd.skills.includes('r'), 'G-15 "R&D" is not the R language');
  const one = await runKx('We are hiring a careful person who can write clear notes, plan the week, and talk to customers every day, using Python only when needed for reports.');
  ok(/^1 skill \+/.test(one.status), 'G-15 status says "1 skill": ' + one.status);
  const doc = fakeDoc(); // short paste after a good run hides the old results
  const ctx = vm.createContext({ document: doc, window: {}, gtag() {}, Set, RegExp, console });
  vm.runInContext(inlineScript(read('keyword-extractor.html'), 'kxRun'), ctx);
  doc.els.kxInput.value = 'Python and SQL and Docker '.repeat(6); doc.els.kxRun.listeners.click();
  doc.els.kxInput.value = 'too short'; doc.els.kxRun.listeners.click();
  ok(!doc.els.kxResults.classList.contains('visible'), 'G-15 a too-short paste hides the old results');
}

// ---- G-16 / G-17: bullet analyzer
function runRba(text) {
  const doc = fakeDoc();
  const ctx = vm.createContext({ document: doc, window: {}, console, Math, RegExp });
  vm.runInContext(inlineScript(read('resume-bullet-analyzer.html'), 'rbaBtn'), ctx);
  doc.els.rbaInput.value = text; doc.els.rbaBtn.listeners.click();
  const html = doc.els.rbaResults.innerHTML;
  return { html, scores: [...html.matchAll(/rba-badge [a-z]+">(\d+)</g)].map((m) => +m[1]) };
}
{
  const g = runRba('\u2013 Led a team of 5 engineers to cut costs 30%\n\uf0b7 Led a team of 5 engineers to cut costs 30%\n\u25aa Led a team of 5 engineers to cut costs 30%\n1. Led a team of 5 engineers to cut costs 30%\n\u2022 Led a team of 5 engineers to cut costs 30%');
  ok(g.scores.length === 5 && g.scores.every((s) => s === 100) && !/Consider opening/.test(g.html), 'G-17 en dash, Word bullet, square and "1." are stripped (all five score 100): ' + g.scores.join(','));
  const p = runRba('Managed Level I trauma center intake of 40 patients per shift\nOpened branch in Portland, ME and grew sales 20%\nDeveloped Phase I trial protocol for 12 sites');
  ok(!/Drop &quot;I|Drop "I/.test(p.html), 'G-16 "Level I", "Portland, ME" and "Phase I" are not first person');
  const q = runRba('I led the team and cut costs 30%\nLed work that my manager praised across 4 offices');
  ok((q.html.match(/Drop "I\/my\/me"/g) || []).length === 2, 'G-16 a real first-person bullet is still flagged');
}

console.log(fail ? 'FAILED ' + fail : 'grader fix checks pass');
process.exit(fail ? 1 : 0);
