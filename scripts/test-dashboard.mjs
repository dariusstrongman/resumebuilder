// test-dashboard.mjs (12-30): the signed-in dashboard, every state and action, at 390 and 1440 wide, in Chromium and WebKit.
// Run: node scripts/test-dashboard.mjs [--browser chromium|webkit] [--width 390|1440] [--only word] [--shots DIR] [--all]      exit 1 on any failure
// The four browser and width pairs run side by side. WebKit is Playwright's when it is installed, else WebKitGTK (apt install webkit2gtk-driver xvfb).
// A browser that is missing is a failure, not a skip. The account, the tables and the order server are invented (scripts/dashboard_world.mjs).
import { mkdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { ROOT, world, engine, day, resume, job, manyJobs, sessions, PRO, PACK, NAME, TEXT } from './dashboard_world.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SHOTS = arg('--shots'), ONLY = arg('--only'), pause = (ms) => new Promise((r) => setTimeout(r, ms)), child = arg('--browser') && arg('--width');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, count = 0;
const ok = (name, good, seen) => { count++; if (!good) bad++; if (!good || process.argv.includes('--all')) console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 500)); };
const same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });

export const POSTING = 'Shift Lead\nJuniper Freight, Dallas, TX\n\nAbout Juniper Freight\nJuniper Freight is hiring a Shift Lead for our night warehouse team.\n\nRequirements\n- 2 years of warehouse experience\n- Forklift certification\n- Experience training new hires\n- Excel\n\nPreferred\n- Spanish';

// ---- the data rules, no browser
if (!child) {
  const require = createRequire(import.meta.url); globalThis.ATSDate = require('../assets/dates.js');
  const src = readFileSync(join(ROOT, 'assets/saved-resumes.js'), 'utf8'); globalThis.document = { addEventListener() {} }; new Function('window', src)(globalThis);
  const M = require('../assets/jobs.js').model, T = '2026-12-30', row = (more) => job(1, { applied_at: '2026-12-01T09:00:00+00:00', ...more }), NEW = { posting_text: null, interview_at: null, closed_reason: null, thanked_on: null };
  const after = (r, c) => ({ ...r, ...M.toPatch(r, c, T) });
  for (const cols of [{}, NEW]) for (const [st, stage, why] of [['applied', 'applied', ''], ['interview', 'interview', ''], ['offer', 'offer', ''], ['rejected', 'closed', 'rejected'], ['ghosted', 'closed', 'ghosted'], ['withdrawn', 'closed', 'withdrawn']]) {
    const r = row({ ...cols, status: st, notes: 'Call Sam.\n', source_url: 'https://a.example/1', follow_up_at: '2027-01-02T00:00:00+00:00' }), j = M.toJob(r);
    same('old status ' + st, [j.stage, j.reason, j.notes, j.url, j.follow_up, j.applied], [stage, why, 'Call Sam.\n', 'https://a.example/1', '2027-01-02', '2026-12-01']);
    same('an untouched ' + st + ' record is not rewritten', M.toPatch(r, {}, T), {});
    same('renaming a ' + st + ' record writes only that', M.toPatch(r, { title: 'Lead' }, T), { role: 'Lead' });
  }
  same('a status this page does not know is shown and kept', [M.toJob(row({ status: 'paused' })).stage, M.toPatch(row({ status: 'paused' }), { company: 'X' }, T)], ['applied', { company: 'X' }]);
  for (const cols of [{}, NEW]) {
    const allowed = ['applied', 'interview', 'offer', 'rejected', 'ghosted', 'withdrawn'].concat(cols === NEW ? ['saved', 'closed'] : []), kind = cols === NEW ? ' (columns)' : '';
    for (const [a] of M.STAGES) for (const [b] of M.STAGES) for (const [why] of M.REASONS) {
      const start = after(row({ ...cols, notes: 'My words\n\nsecond' }), { stage: a, posting: 'Lift 40 lb.\nStage: Closed', interview_at: '2027-01-07T20:00:00.000Z' }), end = after(start, { stage: b, reason: b === 'closed' ? why : '' }), j = M.toJob(end);
      ok(`${a} to ${b} ${why}: the table accepts it, notes, posting and interview stay${kind}`, allowed.includes(end.status) && j.stage === b && j.reason === (b === 'closed' ? why : '') && j.notes === 'My words\n\nsecond' && j.posting === 'Lift 40 lb.\nStage: Closed' && j.interview_at === '2027-01-07T20:00:00.000Z' && (cols !== NEW || !/Job details/.test(end.notes) || b === 'saved'), { end, j });
    }
  }
  // the SQL arrives later: a row with the block moves over with its next edit, and says the same before and after
  for (const c of [{ stage: 'saved', posting: 'P', interview_at: '2027-01-07T20:00:00.000Z', thanked: '2027-01-08' }, { stage: 'closed', reason: 'accepted' }, { stage: 'closed' }]) {
    const old = after(row({ notes: 'Mine' }), c), now = { ...old, ...NEW }, was = M.toJob(old), moved = after(now, { notes: 'Mine too' });
    same('read the same with the new columns: ' + c.stage, M.toJob(now), was);
    same('and after the next edit: ' + c.stage, { ...M.toJob(moved), notes: 'Mine' }, was);
    ok('the block is gone: ' + c.stage, !/Stage:|Posting:|Interview:/.test(moved.notes), moved);
  }
  const sent = row({}), back = after(sent, { stage: 'saved' });
  same('back to Saved and out again keeps the day it was sent', M.toJob(after(back, { stage: 'applied' })).applied, '2026-12-01');
  same('a job saved first gets the day it is sent', M.toJob(after(M.toRow({ title: 'A', stage: 'saved' }, '2026-12-20'), { stage: 'applied' })).applied, T);
  same('our own mark typed by a person stays their text', M.toJob({ status: 'applied', notes: M.toPatch(row({}), { notes: M.MARK + '\nStage: Saved' }, T).notes }).stage, 'applied');
  for (const [v, w] of [['', ''], ['jobs.example.com/a', 'https://jobs.example.com/a'], ['http://a.example/x', 'http://a.example/x'], ['javascript:alert(1)', null], ['data:text/html,x', null], ['not a link', null], ['https://user:pw@a.example/', null]]) same('link ' + v, M.webLink(v), w);
  const due = (j, now) => M.dueOf({ stage: 'applied', follow_up: '', interview_at: '', thanked: '', ...j }, T, now)?.kind || '';
  same('today: what counts', [due({ follow_up: T }), due({ follow_up: '2026-12-31' }), due({ stage: 'closed', follow_up: T }), due({ stage: 'interview', interview_at: '2026-12-31T15:00' }), due({ stage: 'interview', interview_at: '2026-12-29' }), due({ stage: 'interview', interview_at: '2026-12-29', thanked: '2026-12-29' }), due({ stage: 'interview', interview_at: '2026-12-20' }), due({ stage: 'offer', interview_at: '2026-12-29' })], ['follow', '', '', 'interview', 'thank', '', '', '']);
  const P = (t) => { const r = M.readPaste(t); return [r.kind, r.title, r.company, r.url]; };
  same('a pasted posting', P(POSTING), ['posting', 'Shift Lead', 'Juniper Freight', '']);
  same('a posting with its link on a line', P('https://jobs.example.com/77\n' + POSTING), ['posting', 'Shift Lead', 'Juniper Freight', 'https://jobs.example.com/77']);
  same('links say what they say', ['https://jobs.lever.co/larkspur/3f2a', 'https://www.linkedin.com/jobs/view/shift-lead-at-juniper-freight-3812345678', 'https://www.indeed.com/viewjob?jk=abc', 'https://acme.wd5.myworkdayjobs.com/en-US/Careers/job/Dallas-TX/Warehouse-Shift-Lead_R12345'].map((u) => P(u).slice(0, 3)), [['link', '', 'Larkspur'], ['link', 'Shift Lead', 'Juniper Freight'], ['link', '', ''], ['link', 'Warehouse Shift Lead', 'Acme']]);
  same('typed by hand', [P('Night Lead at Maple & Main'), P('Night Lead')], [['title', 'Night Lead', 'Maple & Main', ''], ['title', 'Night Lead', '', '']]);
  same('a script is not a link', [M.readPaste('javascript:alert(1)').url], ['']);
  const R = (more) => ({ id: 'r', target_role: 'Shift Lead', target_company: 'Juniper Freight Inc.', created_at: '2026-12-30T12:05:00Z', ...more }), O = { job: 'j', at: Date.parse('2026-12-30T12:00:00Z'), had: '' }, JJ = { id: 'j', title: 'Shift Lead', company: 'Juniper Freight', resumeId: '' };
  const fit = (rs, jobs = []) => { const h = M.resumeFor(O, JJ, rs, jobs); return h && [h.resume.id, h.sure]; };
  same('a resume finds its job: the company says so', fit([R()]), ['r', true]);
  same('no company on the resume: ask', fit([R({ target_company: null })]), ['r', false]);
  same('another company, older than the order, already used, or from the Builder: never', [fit([R({ target_company: 'Maple & Main' })]), fit([R({ created_at: '2026-12-30T11:00:00Z' })]), fit([R()], [{ resumeId: 'r' }]), fit([R({ built: true })])], [null, null, null, null]);
  const js = ['jobs.js', 'jobs-page.js'].map((f) => readFileSync(join(ROOT, 'assets', f), 'utf8')), page = readFileSync(join(ROOT, 'account.html'), 'utf8'), sql = readFileSync(join(ROOT, 'reports/dash-final-1230/proposed.sql'), 'utf8');
  ok('one switch, set to Pro', (js.join('').match(/WHO_CAN_USE_JOBS = 'pro';/g) || []).length === 1);
  ok('only the store touches the table', !/from\('applications'\)/.test(js[1] + page) && js[0].split('\n').filter((l) => /from\('applications'\)\.(select|update|delete)/.test(l)).every((l) => /user_id/.test(l)));
  ok('stored text is never written as HTML', !/innerHTML|insertAdjacentHTML|outerHTML|document\.write/.test(js.join('').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')));
  ok('no em dash, no word about AI', !/\u2014|&mdash;|\bAI\b/.test(js.join('') + page.slice(page.indexOf('<main'))));
  ok('the SQL keeps the row rule and every old status', /ENABLE ROW LEVEL SECURITY/.test(sql) && /auth\.uid\(\) = user_id/.test(sql) && ['applied', 'interview', 'offer', 'rejected', 'ghosted', 'withdrawn'].every((s) => sql.includes(`'${s}'`)) && !/DROP (TABLE|COLUMN)|DELETE FROM|TRUNCATE/i.test(sql));
}

const saved = (w, id) => w.t.applications.find((r) => r.id === id), J = (id) => `[data-job="${id}"]`, at0 = 'T00:00:00+00:00';
const block = (more) => '[Job details kept by ATSHack]\n' + more;
const many = () => {
  const a = manyJobs(20); a[1].follow_up_at = day(0) + at0; a[4].follow_up_at = day(-3) + at0; a[2].follow_up_at = day(5) + at0; a[3].notes = 'Panel of three.\n\n' + block('Interview: ' + day(1) + 'T14:00');
  a[0] = { ...a[0], role: 'Shift Lead', company: 'Juniper Freight', resume_id: null, notes: block('Stage: Saved\nPosting:\n' + POSTING) }; a[2].notes = block('Posting:\n' + POSTING); a[6].notes = 'Asked for Tuesday.\n\n' + block('Posting:\n' + POSTING); return a;
};
const pro = (more = {}, rest = {}) => ({ t: { ...NAME, ...PRO, resumes: [0, 1, 2, 3].map((i) => resume(i)), resumego_sessions: sessions(4), ...more }, ...rest });
const toast = (t, re) => t.until(`${re}.test(document.getElementById('toast').innerText)`), press = (t, words) => t.js(`(() => { const b = [...document.querySelectorAll('.toast button')].find((b) => b.innerText === ${JSON.stringify(words)}); b.click(); })()`);
const openJob = async (t, id) => { await t.js(`location.hash = '#job/${id}'`); await t.until("!!document.querySelector('#jobHost .jp') && !document.getElementById('jobHost').hidden"); await pause(60); };
const say = (t, text) => t.until(`document.querySelector('.jp').innerText.includes(${JSON.stringify(text)})`);

async function walk(E, width) {
  const tests = [], phone = width < 600;
  const test = (name, seed, f, o = {}) => { if (!ONLY || name.includes(ONLY)) tests.push([name, seed, f, o]); };

  // the live table stamps nothing by itself (12-30): the page brings the stamp, or an older tab writes over a newer one without a word
  test('two tabs, one job', { t: { ...NAME, ...PRO, applications: [job(1, { notes: 'Before' })] } }, async (t, w, n) => {
    const got = await t.js(`(async () => { const sb = supabase.createClient(), r = await sb.from('applications').select('*').eq('user_id', 'u-1'), open = () => ATSJobs.createStore({ sb, user: { id: 'u-1' }, rows: JSON.parse(JSON.stringify(r.data)) }), one = open(), two = open(), old = open();
      await one.save('j-001', { notes: 'Typed in tab one' }); await two.save('j-001', { follow_up: '2027-01-09' }); try { await old.save('j-001', { notes: 'Typed in tab three' }); } catch (e) { return e.message; } return 'written'; })()`);
    const row = saved(w, 'j-001'); ok(n + 'the notes of the first tab stay, the date of the second is added', /Typed in tab one/.test(row.notes) && /2027-01-09/.test(JSON.stringify(row)), row); same(n + 'words over newer words are refused, never lost in silence', got, 'changed');
  });
  // a resume's files: asked once in a visit, only in the page's memory, never in the browser's storage (12-30)
  const asks = (w) => w.log.filter((q) => q.path === '/__order' && q.mode === 'get_resume').length, stored = "JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes('JVBERi') || JSON.stringify(Object.values(sessionStorage)).length > 400000";
  test('files are made once', { t: { ...NAME, ...PRO, resumes: [resume(1)], applications: [job(1, { resume_id: 'r-1' }), job(2)] } }, async (t, w, n) => {
    const visit = async () => { await openJob(t, 'j-001'); await t.until("document.querySelector('.jp__paper--resume .jp__desk')"); await pause(700); };
    await visit(); same(n + 'opening a job asks once', asks(w), 1); ok(n + 'and shows the real pages', await t.js("!document.querySelector('.jp__paper--resume .jp__desk').classList.contains('is-words')"));
    await t.type('.jp textarea.jp__area', 'One'); await pause(900); await t.type('.jp textarea.jp__area', 'Two'); await pause(900); await t.js("location.hash = '#jobs'"); await pause(300); await visit(); same(n + 'notes and coming back make no new files', asks(w), 1);
    same(n + 'nothing of the files is written to the browser', [await t.js(stored), await t.js("indexedDB.databases ? indexedDB.databases().then((d) => d.filter((x) => /file/.test(x.name)).length) : 0")], [false, 0]);
  });
  test('files: none today', { t: { ...NAME, ...PRO, resumes: [resume(1)], applications: [job(1, { resume_id: 'r-1' })] }, fail: (q) => q.mode === 'get_resume' }, async (t, w, n) => {
    await openJob(t, 'j-001'); await t.until("document.querySelector('.jp__paper--resume .paper__own')"); await pause(500); await t.type('.jp textarea.jp__area', 'One'); await pause(1200);
    ok(n + 'one try, then quietly the words', asks(w) === 1 && /Pinecrest/.test(await t.text('.jp__paper--resume')) && !(await t.js("!!document.querySelector('.toast.is-on, dialog[open]')")), asks(w));
  });
  test('files: a letter that failed once', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1, { resume_id: 'r-0' })] } }, async (t, w, n) => {
    w.noLetter = true; await openJob(t, 'j-001'); await pause(900); w.noLetter = false; await t.js("[...document.querySelectorAll('.jp__paper--letter button')].find((b) => /Download/.test(b.innerText)).click()");
    for (let i = 0; i < 40 && asks(w) < 2; i++) await pause(100); same(n + 'the next press asks again', asks(w), 2); await pause(400); await t.js("[...document.querySelectorAll('.jp__paper--resume button')].find((b) => /Download/.test(b.innerText)).click()"); await pause(500); same(n + 'and now the whole set is remembered', asks(w), 2);
  });
  test('files: an answer after sign-out', { t: { ...NAME, ...PRO, resumes: [resume(1)], applications: [job(1, { resume_id: 'r-1' })] } }, async (t, w, n) => {
    w.delay = (q) => (q.mode === 'get_resume' ? 1500 : 0); await openJob(t, 'j-001'); await pause(300); w.user = null; await pause(2200); same(n + 'it is thrown away: not shown, not stored', [asks(w), await t.js("!!document.querySelector('.jp__paper--resume .is-words')"), await t.js(stored)], [1, true, false]);
  });
  test('greeting without a name', { t: { profiles: [{ id: 'u-1', display_name: null }], ...PACK } }, async (t, w, n) => { same(n + 'no piece of the email address', (await t.text('#welcomeTitle')).trim(), 'Welcome back'); ok(n + 'a letter is included with a code', /included with your code/.test(await t.text('#stepsPart')) && !/0\.50/.test(await t.text('#stepsPart')), await t.text('#stepsPart')); await t.js("(() => { const f = document.getElementById('settingsNameForm'); document.getElementById('settingsNameInput').value = 'Kim Lee'; f.requestSubmit(); })()"); await t.until("/Kim/.test(document.getElementById('welcomeTitle').textContent)"); same(n + 'a name saved in Settings joins the greeting', await t.js("document.getElementById('welcomeTitle').textContent.trim()"), 'Welcome back, Kim'); });
  // while the writer rests (assets/resting.js): the server's words, no way to Tailor, everything else as always
  test('resting', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1), job(2)] }, resting: 'We rest (invented words).' }, async (t, w, n) => {
    await t.until("window.ATSResting && ATSResting.words() === 'We rest (invented words).'"); const here = () => t.js("location.pathname === '/account.html'"), words = async () => { await t.until("/We rest \\(invented words\\)/.test((document.querySelector('.toast.is-on') || {}).innerText || '')"); return here(); };
    ok(n + 'the last resume: the words above the button', /We rest/.test(await t.text('#lastPart'))); await t.js("document.querySelector('.jr__btn').click()"); ok(n + 'a job in the list: the words, and we stay here', await words()); ok(n + 'with the free builder', /Build one free/.test(await t.text('.toast')));
    await openJob(t, 'j-001'); await t.until("document.querySelector('.jp .resting')"); await t.js("document.querySelector('.jp__main').click()"); await pause(300); ok(n + 'one job: the words in place, nothing opens', /We rest/.test(await t.text('.jp')) && await here());
    await t.type('.jp textarea.jp__area', 'Still saves'); for (let i = 0; i < 60 && !/Still saves/.test(saved(w, 'j-001').notes || ''); i++) await pause(100); ok(n + 'notes still save', /Still saves/.test(saved(w, 'j-001').notes || ''), saved(w, 'j-001').notes); same(n + 'no order and no checkout was asked for', w.log.filter((q) => q.path === '/__order' && q.mode !== 'get_resume').length, 0);
    await t.go(w.url + '/account.html?r=3'); await t.ready(); await t.click('#tabResumes'); await t.until("!!document.querySelector('.svr-row [data-act=open]')"); await t.js("document.querySelector('.svr-row [data-act=open]').click()"); await t.until("!!document.querySelector('.svr-win[open] .resting')"); await pause(300); if (SHOTS) await t.shot(join(SHOTS, `${width}-resume-window-resting.png`));
    const box = await t.js("(() => { const p = document.querySelector('.svr-win .resting'), r = document.createRange(); r.selectNodeContents(p); return [Math.round(p.getBoundingClientRect().height), Math.round(r.getBoundingClientRect().height)]; })()"); ok(n + 'the resume window: the box is as tall as its words', box[0] <= box[1] + 24, box);
    w.resting = ''; await t.go(w.url + '/account.html?awake=1'); await t.ready(); await pause(600); ok(n + 'awake again: no words left', !(await t.js("!!document.querySelector('.resting')"))); await t.click('#lastTailor'); await t.until("location.pathname === '/tailor/'"); ok(n + 'and Tailor opens', true);
  });
  // removing (12-30): one press, gone at once, the server follows; it comes back only when the server still has it, with the reason on its row
  const JOBS3 = () => ({ t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1, { notes: 'Before' }), job(2), job(3)] } }), NINE = () => ({ t: { ...NAME, ...PRO, applications: manyJobs(12) } }), DEL = (q) => q.table === 'applications' && q.act === 'delete', has = (t, id) => t.js(`!!document.querySelector('.jr[data-job="${id}"]')`);
  test('remove: one press', JOBS3(), async (t, w, n) => {
    await t.click('.jr[data-job="j-001"] .jr__name'); await t.until("!!document.querySelector('#jobHost .jp')"); await pause(100); w.delay = (q) => (q.table === 'applications' ? 2500 : 0); await t.js("document.querySelector('.jp__del').scrollIntoView({ block: 'center' })"); const ms = await t.js("new Promise((y) => { const s = performance.now(), f = () => document.getElementById('jobHost').hidden && !document.querySelector('.jr[data-job=\"j-001\"]') ? y(performance.now() - s) : requestAnimationFrame(f); document.querySelector('.jp__del').click(); f(); })"); ok(n + 'out of the list within 200 ms, on a 2.5 s line', ms < 200, ms);
    await pause(500); ok(n + 'said, with Undo, and the list has the focus', /is removed/.test(await t.text('#toast')) && (await t.js("document.activeElement.className")) === 'jr__name', await t.js('document.activeElement.className')); ok(n + 'the server is not there yet', !!saved(w, 'j-001'));
    await t.reload(); w.delay = null; await t.ready(); ok(n + 'a reload in between does not bring it back', !(await has(t, 'j-001'))); await t.until('localStorage.getItem("atsJobsLeaving") === null'); await pause(100); ok(n + 'and the delete is finished', !saved(w, 'j-001') && !(await has(t, 'j-001')) && (await has(t, 'j-002')));
  });
  test('remove: the list keeps its place', NINE(), async (t, w, n) => {
    const back = async (press) => { await t.js("(() => { const m = document.getElementById('jobsMore'); if (!m.hidden && m.getAttribute('aria-expanded') === 'false') m.click(); window.scrollTo({ top: document.querySelectorAll('.jr')[6].getBoundingClientRect().top + scrollY - 250, behavior: 'instant' }); })()"); await pause(150); await t.js("document.addEventListener('click', () => { window.__left = scrollY; }, { capture: true, once: true })"); await t.click('.jr:nth-child(7) .jr__name'); await t.until("!!document.querySelector('#jobHost .jp')"); const was = await t.js('window.__left');      /* at the press: the WebKit driver scrolls the row to the middle first */ await pause(200); await t.click(press); await t.until("document.getElementById('jobHost').hidden"); await pause(700); return [was, await t.js('scrollY')]; };
    let p = await back('.jp__back'); ok(n + 'Back', p[0] > 200 && Math.abs(p[0] - p[1]) < 3, p); p = await back('.jp__del'); ok(n + 'and after removing', p[0] > 200 && Math.abs(p[0] - p[1]) < 100, p);
  });
  test('remove: undo', JOBS3(), async (t, w, n) => {
    await openJob(t, 'j-001'); await t.type('.jp textarea.jp__area', 'Typed just before'); w.delay = (q) => (q.table === 'applications' ? 900 : 0); await t.click('.jp__del'); await t.until("/is removed/.test(document.getElementById('toast').innerText)"); await press(t, 'Undo'); ok(n + 'back at once', await has(t, 'j-001')); await pause(4500); ok(n + 'and it stays, with the last words', await has(t, 'j-001') && /Typed just before/.test((saved(w, 'j-001') || {}).notes), saved(w, 'j-001'));
    w.delay = null; await openJob(t, 'j-002'); await t.click('.jp__del'); await t.until("/is removed/.test(document.getElementById('toast').innerText)"); await pause(400); ok(n + 'deleted', !saved(w, 'j-002')); await press(t, 'Undo'); ok(n + 'undone after the delete: at once too', await has(t, 'j-002')); await pause(400); ok(n + 'the same record', saved(w, 'j-002') && saved(w, 'j-002').role, saved(w, 'j-002')); await t.reload(); await t.ready(); ok(n + 'also after a reload', (await has(t, 'j-001')) && (await has(t, 'j-002')));
  });
  test('remove: undone, and the answer of the delete got lost', JOBS3(), async (t, w, n) => {
    await openJob(t, 'j-001'); w.delay = (q) => (q.table === 'applications' ? 1200 : 0); w.lost = DEL; await t.click('.jp__del'); await t.until("/is removed/.test(document.getElementById('toast').innerText)"); await press(t, 'Undo'); ok(n + 'closing the tab now asks first', await t.js("(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()"));
    for (let i = 0; i < 90 && !(w.log.some((q) => q.table === 'applications' && q.act === 'insert')); i++) await pause(100); await pause(1500); w.lost = w.delay = null; ok(n + 'the delete was done, and the job is back on the server with its notes', /Before/.test((saved(w, 'j-001') || {}).notes), saved(w, 'j-001')); ok(n + 'nothing asks anymore', !(await t.js("(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()"))); await t.reload(); await t.ready(); ok(n + 'also after a reload', await has(t, 'j-001'));
  });
  test('remove: the server says no', JOBS3(), async (t, w, n) => {
    await openJob(t, 'j-001'); w.refuse = (q) => DEL(q) && 'permission denied'; await t.click('.jp__del'); await t.until("!!document.querySelector('.jr[data-job=\"j-001\"] .jr__no')"); ok(n + 'back in the list, the reason on the row', /Not removed\. Could not delete it/.test(await t.text('.jr__no')), await t.text('.jr__no')); w.refuse = null; await t.click('.jr__no button'); await pause(400); ok(n + 'Try again on the row removes it', !(await has(t, 'j-001')) && !saved(w, 'j-001'));
    await openJob(t, 'j-002'); w.expired = DEL; await t.click('.jp__del'); await t.until("!!document.querySelector('.jr__no')"); ok(n + 'the server deleted nothing and gave no error: never "is removed"', !!saved(w, 'j-002') && /was not removed/.test(await t.text('#toast'))); w.expired = null; w.refuse = (q) => DEL(q) && 'Error: signed-out'; await t.click('.jr__no button'); await t.until("/signed out/.test((document.querySelector('.jr__no') || {}).innerText || '')"); ok(n + 'signed out: said, with the way in', /Sign in/.test(await t.text('.jr__no')));
  });
  test('remove: a job far down the list', NINE(), async (t, w, n) => {
    await openJob(t, 'j-011'); w.refuse = (q) => DEL(q) && 'permission denied'; await t.click('.jp__del'); await t.until("!!document.querySelector('.jr__no')"); ok(n + 'the reason is in sight, on top', (await t.js("document.querySelector('.jr').dataset.job")) === 'j-011' && await t.seen('.jr__no'));
  });
  test('signed out while the page was open', JOBS3(), async (t, w, n) => {
    await openJob(t, 'j-001'); w.refuse = (q) => q.act === 'update' && 'Error: signed-out'; await t.type('.jp textarea.jp__area', 'Do not lose this'); await t.until("/signed out/.test(document.getElementById('toast').innerText)"); ok(n + 'never "deleted in another tab"; the words are still there', /Your words are still here/.test(await t.text('#toast')) && (await t.js("document.querySelector('.jp textarea.jp__area').value")) === 'Do not lose this', await t.text('#toast')); w.refuse = null;
    same(n + 'nothing goes out as nobody, or as somebody else', await t.js(`(async () => { const b = (o) => btoa(JSON.stringify(o)).replace(/=+$/, ''), jwt = (s) => 'x.' + b({ sub: s }) + '.x', f = ATSMemberFetch('public', async () => 'ok'), go = async (u, t) => { try { return await f(u, { headers: t ? { Authorization: 'Bearer ' + t } : {} }); } catch (e) { return e.message; } }; ATSMemberFetch.who('u-9');
      const r = [await go('https://x/rest/v1/a', jwt('u-9')), await go('https://x/rest/v1/a', 'public'), await go('https://x/rest/v1/a', ''), await go('https://x/rest/v1/a', jwt('u-8')), await go('https://x/auth/v1/token', 'public')]; ATSMemberFetch.who('u-1'); return r; })()`), ['ok', 'signed-out', 'signed-out', 'signed-out', 'ok']);
  });
  // ---- nobody is sent out of the dashboard without its bar and a way back (12-30)
  const ED = "document.querySelector('.view__frame').contentWindow", TYPE = (v) => `(() => { const d = ${ED}.document.getElementById('edFrame').contentDocument, e = [...d.querySelectorAll('[data-ref]')].find((x) => /picking errors/.test(x.innerText)); e.innerText = ${JSON.stringify(v)}; e.dispatchEvent(new d.defaultView.Event('input', { bubbles: true })); return ${ED}.ATSEditor.dirty(); })()`, inEditor = (t) => t.until(`document.documentElement.hasAttribute('data-view') && ${ED}.ATSEditor && ${ED}.document.getElementById('edFrame').contentDocument.querySelectorAll('[data-ref]').length > 3`, 15000);
  const SAVE = `(() => { ${ED}.document.getElementById('btnSave').click(); })()`, asksToLeave = (t) => t.js("(() => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()");
  test('the editor inside the dashboard', { t: { ...NAME, ...PRO, resumes: [resume(0), resume(1)], applications: manyJobs(9).map((j, i) => (i === 3 ? { ...j, resume_id: 'r-0' } : { ...j, resume_id: null })) } }, async (t, w, n) => {
    await t.click('.jr[data-job="j-003"] .jr__name'); await t.until("!!document.querySelector('.jp__paper--resume')"); await pause(400); await t.js("document.querySelector('.jp__paper--resume .jp__acts').scrollIntoView({ block: 'center', behavior: 'instant' })"); await pause(100); const y = await t.js('scrollY'); await t.js("[...document.querySelectorAll('.jp__paper--resume button')].find((b) => b.innerText.trim() === 'Edit').click()"); await inEditor(t); await pause(200);
    ok(n + 'the bar stays, one way back with the name of the job', (await t.seen('#tabResumes')) && /^Back to /.test(await t.text('.view__back')) && !(await t.seen('.jp')) && (await t.js('location.pathname')) === '/account.html', await t.text('.view__back')); ok(n + 'the editor shows no second logo', await t.js(`${ED}.getComputedStyle(${ED}.document.querySelector('.ed-brand')).display === 'none'`)); if (SHOTS) await t.shot(join(SHOTS, `${width}-editor.png`));
    ok(n + 'nothing wider than the screen', await t.js("document.documentElement.scrollWidth <= innerWidth + 1")); if (width < 600) { const tops = (w2) => t.js(`(async () => { const f = document.querySelector('.view__frame'); f.style.width = '${w2}px'; await new Promise((y) => setTimeout(y, 250)); const d = f.contentDocument, r = (s) => [...d.querySelectorAll(s)].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().top)); const v = [[...new Set(r('#btnSave,#btnWord,#btnPdf'))].length, [...new Set(r('#pg1,#btnUndo,#btnRedo'))].length, d.getElementById('edTop').offsetHeight < 125]; f.style.width = ''; return v; })()`); for (const w2 of [390, 360]) same(n + w2 + ': two even rows, Save beside Word and PDF', await tops(w2), [1, 1, true]); } await t.click('.view__back'); await t.until("!document.documentElement.hasAttribute('data-view')"); await pause(300); ok(n + 'back at the same job, at the same place', (await t.seen('.jp')) && Math.abs((await t.js('scrollY')) - y) < 3, [y, await t.js('scrollY')]);
    await t.js("[...document.querySelectorAll('.jp__paper--resume button')].find((b) => b.innerText.trim() === 'Edit').click()"); await inEditor(t); ok(n + 'typed', await t.js(TYPE('Led a team of 14 and halved picking errors.'))); await t.click('.view__back'); await t.until("!!document.querySelector('.view__ask:not([hidden])')"); ok(n + 'unsaved words: asked in the bar, still in the editor', /Not saved yet/.test(await t.text('.view__ask')) && (await asksToLeave(t)));
    await t.click('.view__ask .job-btn--main'); await t.until("!document.documentElement.hasAttribute('data-view')", 9000); await pause(500); ok(n + 'saved, and the job shows the new words', /halved picking errors/.test(w.t.resumes.find((r) => r.id === 'r-0').tailored_resume_text) && w.log.filter((q) => q.mode === 'get_resume').length >= 2, w.log.filter((q) => q.mode === 'get_resume').length);
    await t.click('.jp__back'); await t.until("document.getElementById('jobHost').hidden"); await pause(500); ok(n + 'and Back from the job is still the list', (await t.js("location.hash.indexOf('edit') < 0 && location.hash.indexOf('job') < 0")) && await t.seen('.jr'));
  });
  test('the editor and the browser\u2019s own Back', { t: { ...NAME, ...PRO, resumes: [resume(0), resume(1)], applications: [job(1)] } }, async (t, w, n) => {
    await t.click('#tabResumes'); await t.until("!!document.querySelector('.svr-row [data-act=open]')"); await t.js("location.hash = '#edit/r-0'"); await inEditor(t); await t.js(TYPE('Unsaved words about picking errors.')); await t.js('history.back()'); await t.until("!!document.querySelector('.view__ask:not([hidden])')"); ok(n + 'asks first, the editor is still open', (await t.js('location.hash')) === '#edit/r-0'); await t.js("[...document.querySelectorAll('.view__ask button')].find((b) => /without saving/.test(b.innerText)).click()"); await t.until("!document.documentElement.hasAttribute('data-view') && location.hash === '#resumes'"); ok(n + 'left without saving: nothing was written', !/Unsaved words/.test(w.t.resumes[0].tailored_resume_text));
    await t.go(w.url + '/account.html?direct=1#edit/r-1'); await t.ready(); await inEditor(t); ok(n + 'the address opened directly works', await t.seen('.view__back')); await t.click('.view__back'); await t.until("location.hash === '#resumes' && !document.documentElement.hasAttribute('data-view')"); ok(n + 'and leads to the resumes', await t.seen('#resumesView'));
  });
  test('the pages outside keep the bar', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1), job(2)] } }, async (t, w, n) => {
    await openJob(t, 'j-001'); await t.js("document.querySelector('.jp__main, .jp [data-pay]').click()"); await t.until("location.pathname === '/tailor/'"); await t.until("!!document.querySelector('.fdash')"); ok(n + 'Tailor: the dashboard\'s bar, not the website\'s menu', !(await t.seen('header.nav')) && /My jobs/.test(await t.text('.fdash')) && /^Back to /.test(await t.text('.fdash__back')), await t.text('.fdash')); ok(n + 'nothing wider than the screen', await t.js("document.documentElement.scrollWidth <= innerWidth + 1")); if (SHOTS) await t.shot(join(SHOTS, `${width}-tailor.png`));
    await t.click('.fdash__back'); await t.until("location.pathname === '/account.html'"); await t.ready(); await t.until("!!document.querySelector('#jobHost .jp')"); ok(n + 'and back at the same job', (await t.js('location.hash')) === '#job/j-001');
    for (const p of ['/resume-grader.html', '/help.html', '/pricing.html', '/terms.html', '/success.html', '/builder/']) { await t.go(w.url + p); await pause(200); ok(n + p + ' keeps the bar', (await t.seen('.fdash')) && !(await t.seen('header.nav'))); if (SHOTS && p === '/builder/') await t.shot(join(SHOTS, `${width}-builder.png`)); }
    await t.js("sessionStorage.clear()"); await t.go(w.url + '/help.html'); await pause(200); ok(n + 'someone who did not come from the dashboard sees the website\'s menu', !(await t.seen('.fdash')) && (await t.seen('header.nav')) && !(await t.js("performance.getEntriesByType('resource').some((r) => /from-dash/.test(r.name))"))); await t.go(w.url + '/account.html'); await t.ready(); await t.js("sessionStorage.clear(); localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token'); location.hash = '#job/j-001'"); await t.js("window.dispatchEvent(new Event('pagehide'))"); ok(n + 'signed out: no note about the last job', (await t.js("sessionStorage.getItem('atshack:from-dash')")) === null); ok(n + 'the logo stays in the dashboard', (await t.js("document.querySelector('.bar .logo').getAttribute('href')")) === '#jobs');
  });
  test('notices', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1), job(2)] } }, async (t, w, n) => {
    await openJob(t, 'j-001'); w.refuse = (q) => q.table === 'applications' && q.act === 'delete' && 'permission denied'; await t.click('.jp__del'); await t.until("/was not removed/.test(document.getElementById('toast').innerText)"); await t.js("document.activeElement.blur()"); await pause(10800); ok(n + 'a trouble stays', /was not removed/.test(await t.text('#toast'))); await t.click('.toast__x'); ok(n + 'until it is closed', !(await t.js("document.getElementById('toast').classList.contains('is-on')")));
    same(n + 'no line is not "signed out"', await t.js(`(async () => { const f = ATSMemberFetch('public', () => Promise.reject(new TypeError('Failed to fetch'))); ATSMemberFetch.who('u-9'); let r; try { await f('https://x/rest/v1/a', { headers: {} }); } catch (e) { r = e.message; } ATSMemberFetch.who('u-1'); return r; })()`), 'Failed to fetch');
  });
  test('remove: undone while the line is down', JOBS3(), async (t, w, n) => {
    await openJob(t, 'j-001'); await t.click('.jp__del'); await t.until("/is removed/.test(document.getElementById('toast').innerText)"); await pause(300); w.refuse = (q) => q.act === 'insert' && 'permission denied'; await press(t, 'Undo'); await t.until("!!document.querySelector('.jr[data-job=\"j-001\"] .jr__no')"); ok(n + 'it stays in the list and says it is not saved yet', /Not saved again yet/.test(await t.text('.jr__no')) && (await asksToLeave(t)), await t.text('.jr__no')); w.refuse = null; await t.click('.jr__no button'); await pause(400); ok(n + 'Try again saves it', !!saved(w, 'j-001') && !(await t.seen('.jr__no')) && !(await asksToLeave(t)));
  });
  test('remove: another tab does not finish what was undone', JOBS3(), async (t, w, n) => {
    await t.js("localStorage.setItem('atsJobsLeaving', JSON.stringify({ user: 'u-1', ids: { 'j-001': Date.now() } }))"); await t.reload(); await t.ready(); ok(n + 'hidden while the other tab is at it', !(await has(t, 'j-001'))); await t.js("localStorage.removeItem('atsJobsLeaving')"); await pause(3200); ok(n + 'undone there: back here, never deleted', (await has(t, 'j-001')) && !!saved(w, 'j-001') && !w.log.some(DEL));
  });
  test('the note for the pages outside belongs to one member', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1, { resume_id: 'r-0' }), job(2)] } }, async (t, w, n) => {
    await openJob(t, 'j-001'); await t.go(w.url + '/help.html'); await pause(200); ok(n + 'the member has the bar', await t.seen('.fdash'));
    w.user = { id: 'u-2', email: 'sam@example.com', user_metadata: {} }; await t.go(w.url + '/__blank'); await t.js("localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'invented', user: { id: 'u-2' } }))"); await t.go(w.url + '/pricing.html'); await pause(200);
    ok(n + 'the next member never sees the last one\'s job', !(await t.seen('.fdash')) && (await t.seen('header.nav')) && (await t.js("sessionStorage.getItem('atshack:from-dash')")) === null, await t.text('.fdash'));
    w.user = { id: 'u-1', email: 'riley@example.com', user_metadata: {} }; await t.go(w.url + '/account.html#job/j-001'); await t.ready(); await t.js("location.hash = '#edit/r-0'"); await inEditor(t); await t.go(w.url + '/help.html'); await pause(200);
    ok(n + 'from the editor: the words on the button say where it leads', (await t.text('.fdash__back')).trim() === 'Back to your resumes' && /#resumes$/.test(await t.js("document.querySelector('.fdash__back').href")), await t.text('.fdash__back'));
    await t.go(w.url + '/account.html'); await t.ready(); await t.js("localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token'); window.dispatchEvent(new Event('pagehide'))"); ok(n + 'signed out in another tab: the note goes', (await t.js("sessionStorage.getItem('atshack:from-dash')")) === null);
  });
  test('editor: words typed while it is saving', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1)] } }, async (t, w, n) => {
    const words = () => w.t.resumes[0].tailored_resume_text, drafts = () => t.js("Object.keys(localStorage).filter((k) => /^atshack_edit_draft_/.test(k)).length");
    await t.js("location.hash = '#edit/r-0'"); await inEditor(t); await t.js(TYPE('First words on picking errors.')); await t.js(SAVE); await t.until(`!${ED}.ATSEditor.dirty()`); await pause(1100); ok(n + 'a quick save leaves no old draft behind', /First words/.test(words()) && (await drafts()) === 0, await drafts());
    w.delay = (q) => (q.table === 'resumes' && q.act === 'update' ? 900 : 0); await t.js(TYPE('Second words on picking errors.')); await t.js(SAVE); await pause(300); await t.js(TYPE('Third words on picking errors.')); await pause(1500); ok(n + 'they are not called saved', (await t.js(`${ED}.ATSEditor.dirty()`)) && /Second words/.test(words()) && (await asksToLeave(t)));
    await t.js(SAVE); await pause(200); await t.js(TYPE('Fourth words on picking errors.')); await t.click('.view__back'); await t.until("!!document.querySelector('.view__ask:not([hidden])')"); await t.click('.view__ask .job-btn--main'); await t.until("!document.documentElement.hasAttribute('data-view')", 9000); ok(n + 'Save and go back takes the last words along', /Fourth words/.test(words()), words());
  });
  test('unsaved words and the other ways out of the editor', { t: { ...NAME, ...PRO, resumes: [resume(0), resume(1)], applications: [job(1, { resume_id: 'r-0' }), job(2)] } }, async (t, w, n) => {
    const answer = (word) => t.js(`[...document.querySelectorAll('.view__ask button')].find((b) => b.innerText.includes(${JSON.stringify(word)})).click()`), asked = () => t.until("!!document.querySelector('.view__ask:not([hidden])')"), tab = () => t.text('[role=tab][aria-selected=true]');
    await openJob(t, 'j-001'); await t.until("!!document.querySelector('.jp__paper--resume')"); await pause(300); await t.js("[...document.querySelectorAll('.jp__paper--resume button')].find((b) => b.innerText.trim() === 'Edit').click()"); await inEditor(t); await t.js(TYPE('New words on picking errors.')); const said = await t.text('.view__back');
    await t.click('#tabPlan'); await asked(); ok(n + 'a tab: asked, and the tab in front stays the same', (await tab()).trim() === 'My jobs' && (await t.js('location.hash')) === '#edit/r-0', await tab()); await answer('Keep editing'); await t.click('.view__back'); await asked(); await answer('without saving'); await t.until("!document.documentElement.hasAttribute('data-view')"); await pause(300);
    ok(n + 'Back still leads to what it says', /^Back to /.test(said) && (await t.js('location.hash')) === '#job/j-001' && (await t.seen('#jobHost .jp')), [said, await t.js('location.hash')]);
    await t.js("location.hash = '#edit/r-0'"); await inEditor(t); await t.js(TYPE('Newer words on picking errors.')); await t.click('#tabPlan'); await asked(); await answer('Save'); await t.until("location.hash === '#plan' && !document.documentElement.hasAttribute('data-view')", 9000); ok(n + 'saved, and then to the tab that was pressed', /Newer words/.test(w.t.resumes[0].tailored_resume_text) && (await tab()).trim() === 'Plan');
    await t.js("location.hash = '#edit/r-0'"); await inEditor(t); await t.js(TYPE('Latest words on picking errors.')); await t.js("location.hash = '#edit/r-1'"); await asked(); ok(n + 'another resume: asked first', (await t.js('location.hash')) === '#edit/r-0' && (await t.js(`${ED}.ATSEditor.dirty()`))); await answer('without saving'); await t.until("location.hash === '#edit/r-1' && /id=r-1/.test(document.querySelector('.view__frame').src)"); await inEditor(t); ok(n + 'then it opens', !(await t.js(`${ED}.ATSEditor.dirty()`)));
  });
  test('signing out with the editor open', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1)] } }, async (t, w, n) => {
    const out = () => t.js("void ATSAccountMenu.signOut()"), left = () => t.js("Object.keys(localStorage).filter((k) => /edit_draft/.test(k)).concat(Object.keys(sessionStorage).filter((k) => /from-dash|atsJobsUnsaved|atsAddJob/.test(k)))");
    await t.js("location.hash = '#edit/r-0'"); await inEditor(t); await t.js(TYPE('Private words on picking errors.')); await pause(1000); ok(n + 'the words are kept on this computer while signed in', (await left()).length === 1, await left());
    await out(); await t.until("!!document.querySelector('.view__ask:not([hidden])')"); ok(n + 'asked first, still signed in', (await t.js("!!localStorage.getItem('sb-jjiizicwjldusuteffnb-auth-token')")) && (await t.js('location.pathname')) === '/account.html');
    await t.js("sessionStorage.setItem('atsJobsUnsaved', '{\"user\":\"u-1\",\"jobs\":{}}'); sessionStorage.setItem('atsAddJob', '{}'); localStorage.setItem('atshack_edit_draft_r-9', '{}')"); await t.click('.view__ask .job-btn--main'); await t.until("location.pathname === '/' && document.readyState === 'complete'", 12000); ok(n + 'saved, and then signed out', /Private words/.test(w.t.resumes[0].tailored_resume_text)); same(n + 'nothing of the member stays in the browser', await left(), []);
  });
  test('signed out in another tab while the editor is open', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1)] } }, async (t, w, n) => {
    await t.js("location.hash = '#edit/r-0'"); await inEditor(t); await t.js("localStorage.removeItem('sb-jjiizicwjldusuteffnb-auth-token')"); w.refuse = (q) => q.table === 'resumes' && 'Error: signed-out'; await t.js(TYPE('Late words on picking errors.')); await t.js(SAVE); await pause(1200);
    ok(n + 'not saved, still on the screen, leaving asks', (await t.js(`${ED}.ATSEditor.dirty() && ${ED}.document.getElementById('edState').dataset.s === 'err'`)) && (await asksToLeave(t)) && !/Late words/.test(w.t.resumes[0].tailored_resume_text)); same(n + 'and not written down for the next person', await t.js("Object.keys(localStorage).filter((k) => /edit_draft/.test(k))"), []);
    await t.js("localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'invented', user: { id: 'u-1' } }))"); w.refuse = null; await t.js(SAVE); await t.until(`!${ED}.ATSEditor.dirty()`); ok(n + 'signed in again: Save works, nothing was lost', /Late words/.test(w.t.resumes[0].tailored_resume_text));
  });
  test('one resume open in two tabs', { t: { ...NAME, ...PRO, resumes: [resume(0)], applications: [job(1)] } }, async (t, w, n) => {
    const words = () => w.t.resumes[0].tailored_resume_text; await t.js("location.hash = '#edit/r-0'"); await inEditor(t); w.t.resumes[0].tailored_resume_text = words().replace('Trained new hires', 'Words of the other tab'); await t.js(TYPE('My words on picking errors.')); await t.js(SAVE); await t.until(`${ED}.document.getElementById('edState').dataset.s === 'err'`);
    ok(n + 'the other tab\'s words are not written over, and it says so', /Words of the other tab/.test(words()) && /also changed in another tab/.test(await t.js(`${ED}.document.getElementById('edToast').textContent`)) && (await t.js(`${ED}.ATSEditor.dirty()`))); await t.js(SAVE); await t.until(`!${ED}.ATSEditor.dirty()`); ok(n + 'pressed again: mine are kept', /My words/.test(words()));
    await t.js(TYPE('More words on picking errors.')); await t.js(SAVE); await t.until(`!${ED}.ATSEditor.dirty()`); ok(n + 'and after that it saves as always', /More words/.test(words()));
  });
  test('the editor\'s address when the account does not load', { t: { ...NAME, ...PRO, resumes: [resume(0)] } }, async (t, w, n) => {
    w.fail = (q) => q.auth === 'user'; await t.go(w.url + '/account.html?again=1#edit/r-0'); await t.until("document.getElementById('dashboard').classList.contains('is-stuck')"); ok(n + 'it says why and offers to try again, no empty page', (await t.seen('#loadProblem')) && (await t.seen('#loadProblem button'))); w.fail = null; await t.reload(); await t.ready(); await inEditor(t); ok(n + 'and then the editor opens', !(await t.seen('#loadProblem')) && (await t.seen('.view__back')));
  });
  test('remove: undone while the line is down, and then worked on', JOBS3(), async (t, w, n) => {
    const undone = async (id) => { await openJob(t, id); await t.click('.jp__del'); await t.until("/is removed/.test(document.getElementById('toast').innerText)"); await pause(300); w.refuse = (q) => q.act === 'insert' && 'permission denied'; await press(t, 'Undo'); await t.until(`!!document.querySelector('.jr[data-job="${id}"] .jr__no')`); w.refuse = null; };
    await undone('j-001'); await openJob(t, 'j-001'); await t.type('.jp textarea.jp__area', 'Typed after the undo'); await t.js("document.activeElement.blur()"); await pause(2500); ok(n + 'a change brings the job back with it', /Typed after the undo/.test((saved(w, 'j-001') || {}).notes) && (await t.js("location.hash")) === '#job/j-001' && !(await asksToLeave(t)), [saved(w, 'j-001'), await t.text('#toast')]);
    await t.js("location.hash = '#jobs'"); await undone('j-002'); same(n + 'reading the list again does not drop it', await t.js(`(async () => { const row = (id) => ({ id, user_id: 'u-1', company: 'A', role: 'B', status: 'applied', created_at: '2026-12-01', updated_at: '2026-12-01' }); let there = [row('a'), row('b')], down = false;
      const sb = { from: () => { const q = { act: 'select' }, me = { then: (f, g) => Promise.resolve().then(() => { if (q.act === 'delete') { const r = there.filter((x) => x.id === q.id); there = there.filter((x) => x.id !== q.id); return { data: r }; } if (q.act === 'insert') { if (down) return { error: { message: 'no' } }; there.push(q.v); return { data: q.v }; } const r = q.id ? there.filter((x) => x.id === q.id) : there; return { data: q.one ? r[0] || null : r.slice() }; }).then(f, g) }; for (const k of ['select', 'order', 'limit', 'range', 'neq', 'gt']) me[k] = () => me; me.eq = (c, v) => { if (c === 'id') q.id = v; return me; }; me.maybeSingle = () => { q.one = 1; return me; }; me.delete = () => { q.act = 'delete'; return me; }; me.insert = (v) => { q.act = 'insert'; q.v = v; return me; }; return me; } };
      const s = ATSJobs.createStore({ sb, user: { id: 'u-test' }, rows: there.slice() }), ids = () => s.jobs().map((j) => j.id).sort().join(); await s.drop('a'); down = true; await s.undrop('a').catch(() => {}); await s.reload(); const kept = ids(), why = !!s.notBack('a'); down = false; await s.undrop('a'); await s.reload(); return [kept, why, ids(), there.length]; })()`), ['a,b', true, 'a,b', 2]); await t.click('.jr__no button'); await pause(400); ok(n + 'Try again', !!saved(w, 'j-002'));
  });
  test('the editor by keyboard', { t: { ...NAME, ...PRO, resumes: [resume(0), resume(1)], applications: [job(1)] } }, async (t, w, n) => {
    await t.click('#tabResumes'); await t.until("!!document.querySelector('.svr-row [data-act=open]')"); await pause(200); await t.js("document.querySelector('.svr-row [data-act=open]').focus()"); await t.key('Enter'); await t.until("!!document.querySelector('.svr-win[open] [data-act=edit]')"); await t.js("document.querySelector('.svr-win [data-act=edit]').focus()"); await t.key('Enter'); await inEditor(t);
    ok(n + 'the cursor is on the way back', await t.js("document.activeElement.classList.contains('view__back')")); await t.key('Enter'); await t.until("!document.documentElement.hasAttribute('data-view')"); await pause(300); ok(n + 'and then on the resume it came from', await t.js("document.activeElement.dataset.act === 'open' && !!document.activeElement.closest('.svr-row')"), await t.js("document.activeElement.outerHTML.slice(0, 120)"));
  });
  test('nothing leaves this computer', { t: NAME }, async (t, w, n) => {
    ok(n + 'an outside address is not reached', (await t.js("fetch('https://www.atshack.com/robots.txt', { mode: 'no-cors' }).then(() => 'reached', () => 'not reached')")) === 'not reached');
  });
  test('new account', { t: NAME, user: { id: 'u-1', email: 'riley@example.com', user_metadata: {}, created_at: new Date().toISOString() } }, async (t, w, n) => {
    ok(n + 'Jobs is the first tab, the three steps stand where the list will be, no empty box', (await t.text('[role=tab][aria-selected=true]')) === 'My jobs' && (await t.js("document.querySelectorAll('.step').length")) === 3 && !(await t.seen('#listPart')) && !(await t.seen('#lastPart')) && !(await t.seen('#findPart')) && !(await t.seen('#todayPart')));
    ok(n + 'greeted as new, nothing shown as done, nothing opened by itself', /^Welcome,\s+Riley/.test(await t.text('#welcomeTitle')) && !(await t.seen('.step--done')) && !(await t.js("!!document.querySelector('dialog[open], .modal:not([hidden])')")));
    ok(n + 'the tracker is part of Pro, said once and quietly; no jobs were read', (await t.js("(document.querySelector('main').innerText.match(/part of Pro/g) || []).length")) === 1 && !w.log.some((q) => q.table === 'applications'));
    await t.click('#stepsHide'); ok(n + 'hidden', !(await t.seen('#stepsPart'))); await t.click('.toast button'); ok(n + 'undo brings the steps back', await t.seen('#stepsPart'));
    await t.type('#addText', 'https://jobs.example.com/12'); ok(n + 'a link alone: says what to do', /can.t open links/.test(await t.text('#addHint')) && !(await t.seen('#addFields')));
    await t.click('#addGo'); ok(n + 'and does not leave the page without a posting', /Paste the posting/.test(await t.text('#addMsg')));
    await t.js(`(() => { const b = document.getElementById('addText'); b.value = ${JSON.stringify(POSTING)}; b.dispatchEvent(new Event('input')); })()`); ok(n + 'a posting is recognized, the price is on the button', /Shift Lead at Juniper Freight/.test(await t.text('#addHint')) && (await t.text('#addGo')) === 'Tailor my resume, $1');
    await t.click('#addGo'); await t.until("location.pathname === '/tailor/'"); await t.until("/Forklift certification/.test((document.getElementById('go-job') || {}).value || '')"); ok(n + 'the Tailor page has the posting', true);
  }, { shot: 'new-account' });
  test('steps show real state', { t: { ...NAME, resumes: [resume(1)], resumego_sessions: sessions(1) }, user: { id: 'u-1', email: 'riley@example.com', user_metadata: { graded_at: '2026-12-29T00:00:00Z' } } }, async (t, w, n) => {
    same(n + 'two done, the letter is not', await t.js("[...document.querySelectorAll('.step')].map((e) => e.classList.contains('step--done'))"), [true, true, false]);
    w.t.resumes[0].cover_letter_text = 'Dear team'; await t.go(w.url + '/account.html'); await t.ready(); ok(n + 'all done: gone', !(await t.seen('#stepsPart')) && await t.seen('#lastPart'));
  });
  test('unknown is not undone', { t: { ...NAME, resumes: [resume(0)] }, fail: (q) => q.table === 'resumego_sessions' }, async (t, w, n) => ok(n + 'the steps stay away when their state could not be read', !(await t.seen('#stepsPart')) && await t.seen('#lastPart')));

  test('one resume, free', { t: { ...NAME, resumes: [resume(0)] } }, async (t, w, n) => {
    ok(n + 'the last resume, its day, its price', /Operations Manager at Larkspur/.test(await t.text('#lastTitle')) && /Saved \w+ \d+, \d{4}/.test(await t.text('#lastSub')) && /\$1/.test(await t.text('#lastCost')));
    await t.click('#lastSecond'); await t.until("!!document.querySelector('.svr-win[open]')"); ok(n + 'Open it shows the resume', /Operations Manager/.test(await t.text('.svr-win'))); await t.key('Escape'); await t.until("!document.querySelector('.svr-win')");
    await t.click('#tabJobs'); w.fail = (q) => q.table === 'resumes' && q.act === 'select' && /tailored/.test(q.cols || ''); await t.go(w.url + '/account.html'); await t.ready();
    await t.click('#lastTailor'); await t.until("!!document.querySelector('.fail-box')"); await t.click('.fail-box button'); w.fail = null; await pause(80);
    await t.click('#lastTailor'); await t.until("location.pathname === '/tailor/'"); await t.until("/Pinecrest Goods/.test(document.body.innerText + [...document.querySelectorAll('textarea')].map((e) => e.value).join())"); ok(n + 'a failed read says so and the button works again; the Tailor page has the resume', true);
  }, { shot: 'free-one-resume' });
  test('code pack', { t: { ...NAME, ...PACK, resumes: [resume(0)] } }, async (t, w, n) => ok(n + 'credits, not dollars', /7 credits/.test(await t.text('#lastCost')) && /7 of 10 uses left/.test(await t.text('#planLine'))));

  test('open to everyone', { t: { ...NAME, resumes: [resume(1)], resumego_sessions: sessions(1), applications: many().slice(0, 4) }, everyone: true }, async (t, w, n) => {
    ok(n + 'the same page with the switch the other way: list, today, price', (await t.js("document.querySelectorAll('.jr').length")) === 4 && await t.seen('#todayPart') && !(await t.seen('#proLine')) && (await t.text(J('j-000') + ' .jr__btn')) === 'Tailor my resume, $1');
    await openJob(t, 'j-000'); ok(n + 'the job has the price too', /Tailor my resume for this job, \$1/.test(await t.text('.jp')));
  }, { shot: 'free-tracker-open' });

  test('Pro, 20 jobs', pro({ applications: many() }), async (t, w, n) => {
    same(n + 'counts', await t.js("[...document.querySelectorAll('.stage-chip')].map((e) => e.innerText.replace(/\\s+/g, ' '))"), ['All 20', 'Saved 1', 'Applied 11', 'Interview 2', 'Offer 1', 'Closed 5']);
    same(n + 'today, the interview first', await t.js("[...document.querySelectorAll('.due strong')].map((e) => e.innerText)"), ['Interview tomorrow at 2:00 PM', 'Follow up, 3 days late', 'Follow up today']);
    same(n + 'today, Add a job, the list, the last resume, Find jobs', await t.js("[...document.querySelectorAll('[data-part]')].filter((e) => e.getClientRects().length).map((e) => e.dataset.part)"), ['today', 'add', 'list', 'last', 'find']);
    await t.js(`document.querySelector('${J('j-000')}').scrollIntoView({ block: 'center' })`); await t.until(`/\\d of \\d+ thing/.test(document.querySelector('${J('j-000')} .jr__match').innerText)`); same(n + 'one button in each row', await t.js("[...document.querySelectorAll('.jr')].every((e) => e.querySelectorAll('.jr__btn').length === 1)"), true);
    same(n + 'the button fits: no resume yet, or Open', [await t.text(J('j-000') + ' .jr__btn'), await t.text(J('j-003') + ' .jr__btn')], ['Tailor my resume', 'Open']);
    await t.click('.due--follow [data-key^=done]'); await pause(250); same(n + 'Done clears that date', saved(w, 'j-004').follow_up_at, null); await toast(t, /Follow-up done/); await press(t, 'Undo'); await pause(250); ok(n + 'and Undo returns it', saved(w, 'j-004').follow_up_at.startsWith(day(-3)));
    await t.click('[data-stage=closed]'); ok(n + 'old statuses are in Closed with their reason', /Not selected/.test(await t.text('#jobsList')) && /No reply/.test(await t.text('#jobsList')) && /I withdrew/.test(await t.text('#jobsList')));
    await t.click('[data-stage=all]'); await t.type('#jobsFind', 'juniper'); ok(n + 'search narrows, focus stays in the box', await t.js("[...document.querySelectorAll('.jr')].every((e) => /Juniper/i.test(e.innerText)) && document.activeElement.id === 'jobsFind'"));
    await t.type('#jobsFind', 'zzzz'); await t.click('#jobsShowAll'); await t.click('#jobsMore'); same(n + 'the way back; all are there, newest first', await t.js("[...document.querySelectorAll('.jr')].map((e) => e.dataset.job)"), w.t.applications.map((r) => r.id));
    await t.click('.due--follow .job-btn--main'); await t.until("!!document.querySelector('.je')"); await pause(150); ok(n + 'Write it opens the job at its email', await t.js("location.hash === '#job/j-004' && document.querySelector('.je').getBoundingClientRect().top < innerHeight && document.querySelector('.je').getBoundingClientRect().top > -20"));
  }, { shot: 'pro-20-jobs' });
  test('Pro, 60 and 620 jobs', pro({ applications: manyJobs(620) }), async (t, w, n) => {
    ok(n + 'every record is read', /620/.test(await t.text('[data-stage=all]')));
    w.t.applications = manyJobs(60); await t.go(w.url + '/account.html'); await t.ready(); ok(n + '60: a short list and one button for the rest', (await t.js("document.querySelectorAll('.jr').length")) <= 10 && /Show all 60 jobs/.test(await t.text('#jobsMore')));
  });

  test('a link alone', pro({ applications: [] }), async (t, w, n) => {
    await t.js("(() => { const b = document.getElementById('addText'); b.focus(); b.value = 'https://jobs.example.com/careers/shift-lead'; b.dispatchEvent(new Event('input')); b.dispatchEvent(new Event('paste')); })()"); await t.until("/\\n$/.test(document.getElementById('addText').value)");
    ok(n + 'one line says the text is needed', /^Now paste the posting.s text under the link\. Your match needs it\.$/.test(await t.text('#addHint')), await t.text('#addHint')); ok(n + 'and the box is ready for it', await t.js("(() => { const b = document.getElementById('addText'); return document.activeElement === b && b.selectionStart === b.value.length && b.offsetHeight > 90; })()"));
    await t.js(`(() => { const b = document.getElementById('addText'); b.value += ${JSON.stringify(POSTING)}; b.dispatchEvent(new Event('input')); })()`); await t.click('#addGo'); await t.until("document.querySelectorAll('.jr').length === 1"); ok(n + 'link and text are saved together', w.t.applications[0].source_url === 'https://jobs.example.com/careers/shift-lead' && /Forklift/.test(w.t.applications[0].notes), w.t.applications[0]);
  });
  test('add a job', pro({ applications: [] }), async (t, w, n) => {
    await t.js(`(() => { const b = document.getElementById('addText'); b.value = ${JSON.stringify('https://jobs.example.com/77\n' + POSTING)}; b.dispatchEvent(new Event('input')); })()`);
    same(n + 'title and company are found and shown', await t.js("[document.getElementById('addTitle_').value, document.getElementById('addCompany').value]"), ['Shift Lead', 'Juniper Freight']);
    if (SHOTS) await t.shot(join(SHOTS, `${width}-add-a-job.png`), true);
    await t.type('#addTitle_', 'Night Shift Lead'); await t.go(w.url + '/account.html'); await t.ready(); ok(n + 'a refresh loses nothing typed', await t.js("document.getElementById('addTitle_').value === 'Night Shift Lead' && /Forklift/.test(document.getElementById('addText').value)"));
    w.fail = (q) => q.act === 'insert'; await t.click('#addGo'); await t.until("/Nothing you typed is lost/.test(document.getElementById('addMsg').innerText)"); w.fail = null;
    await t.click('#addGo'); await t.until("document.querySelectorAll('.jr').length === 1"); const r = w.t.applications[0]; ok(n + 'saved as corrected, with link and posting', w.t.applications.length === 1 && r.role === 'Night Shift Lead' && r.company === 'Juniper Freight' && r.source_url === 'https://jobs.example.com/77' && /Stage: Saved/.test(r.notes) && /Forklift/.test(r.notes), r);
    ok(n + 'the box is empty again and the steps have made room', await t.js("document.getElementById('addText').value === ''") && !(await t.seen('#stepsPart')));
    await t.type('#addText', 'night shift lead at juniper freight'); await t.click('#addGo'); await t.until("/already have/.test(document.getElementById('addMsg').innerText)"); same(n + 'the same job is not added twice unasked', w.t.applications.length, 1);
    await t.click('#addClear'); await t.type('#addText', 'Store Manager at Maple & Main'); await t.js("document.querySelector('[name=sent][value=yes]').click()"); await t.click('#addGo'); await t.until("document.querySelectorAll('.jr').length === 2"); same(n + 'already applied, typed by hand', (({ role, company, status, notes }) => [role, company, status, notes])(w.t.applications[1]), ['Store Manager', 'Maple & Main', 'applied', null]);
    await toast(t, /Saved as applied/); await press(t, 'Follow up in a week'); await pause(250); ok(n + 'a follow-up with one more tap', w.t.applications[1].follow_up_at >= day(7));
  });
  test('add a job with the new columns', pro({ applications: [] }, { columns: true }), async (t, w, n) => {
    await t.js(`(() => { const b = document.getElementById('addText'); b.value = ${JSON.stringify(POSTING)}; b.dispatchEvent(new Event('input')); })()`); await t.click('#addGo'); await t.until("document.querySelectorAll('.jr').length === 1"); const r = w.t.applications[0];
    ok(n + 'they are used', r.status === 'saved' && /Forklift/.test(r.posting_text) && r.notes === null, r); await openJob(t, r.id); await t.js("document.querySelector('.jp input[value=closed]').click()"); await t.until("!!document.querySelector('.jp select').getClientRects().length"); await t.pick('.jp select', 'accepted'); await pause(700); same(n + 'closed, with why', [saved(w, r.id).status, saved(w, r.id).closed_reason], ['closed', 'accepted']);
  });

  test('one job', pro({ applications: many() }), async (t, w, n) => {
    await t.click('#jobsMore'); await t.js(`document.querySelector('${J('j-006')}').scrollIntoView()`); await pause(60); const y = await t.js('Math.round(scrollY)'); await t.js(`document.querySelector('${J('j-006')} a.jr__name').click()`); await t.until("!!document.querySelector('.jp .je') && !!document.querySelector('.jp .jmx')"); await pause(80);
    ok(n + 'its own address, its title on top, the list away', await t.js("location.hash === '#job/j-006' && !document.getElementById('jobsHome').getClientRects().length && scrollY < 5 && document.activeElement.className.includes('jp__title')"));
    ok(n + 'match, posting, emails, resume, next step, notes, once each', await t.js("['.jp .jmx', '.jp .je', '.jp__post', '.jp__next', '.jp__notes', '.jp__paper--resume'].every((s) => document.querySelectorAll(s).length === 1)")); if (SHOTS) await t.shot(join(SHOTS, `${width}-job-applied.png`), true);
    await t.js('history.back()'); await t.until("document.getElementById('jobHost').hidden"); await pause(120); ok(n + 'Back is where it was', Math.abs((await t.js('scrollY')) - y) < 3, [y, await t.js('scrollY')]);
    await openJob(t, 'j-006'); await t.go(w.url + '/account.html?r=1#job/j-006'); await t.ready(); await t.until("!!document.querySelector('.jp')"); ok(n + 'a refresh opens it again', /Logistics Coordinator|Inventory|Manager|Lead|Analyst|Planner|Agent|Supervisor/.test(await t.text('.jp__title')) && !(await t.seen('#jobsHome')));
    await t.type('.jp textarea.jp__area', 'Bring the forklift card'); await t.js("document.querySelector('.jp__area').blur()"); await t.until("document.querySelector('.jp__notes .jp__say').innerText.startsWith('Saved')"); ok(n + 'notes save, the posting under them stays', saved(w, 'j-006').notes.startsWith('Bring the forklift card\n\n') && /Forklift certification/.test(saved(w, 'j-006').notes));
    await t.js("document.querySelector('.jp input[value=interview]').click()"); await pause(700); same(n + 'moved', saved(w, 'j-006').status, 'interview'); await t.until("/Around the interview/.test(document.querySelector('.je').innerText)"); ok(n + 'the emails follow the stage', true);
    await t.js("(() => { const i = document.querySelector('.jp input[type=datetime-local]'); i.value = '" + day(-1) + "T10:00'; i.dispatchEvent(new Event('input')); })()"); await say(t, 'Send a thank-you note'); await pause(900); await t.js("document.querySelector('.jp__sent').click()"); await say(t, 'Thank-you note sent'); await pause(350); ok(n + 'interview day, time and thank-you are kept', /Interview: \d{4}-.*T/.test(saved(w, 'j-006').notes) && /Thanked: /.test(saved(w, 'j-006').notes), saved(w, 'j-006').notes.slice(-400));
    await t.click('.jp__back'); await t.until("!!document.querySelector('.jr') && document.getElementById('jobHost').hidden"); if (phone) await t.click('#jobsMore'); same(n + 'the list knows', await t.text(J('j-006') + ' .jr__stage'), 'Interview');
  });
  test('nothing typed is lost', pro({ applications: many() }), async (t, w, n) => {
    await openJob(t, 'j-006'); w.fail = (q) => q.act === 'update'; await t.type('.jp textarea.jp__area', 'Ask for Kim'); await t.until("/Not saved/.test(document.querySelector('.jp__notes .jp__say').innerText)");
    await t.js("location.hash = '#jobs'"); await t.until("document.getElementById('jobHost').hidden"); await openJob(t, 'j-006'); same(n + 'left and came back: the words are there', await t.js("document.querySelector('.jp__area').value"), 'Ask for Kim');
    w.fail = null; await t.js("document.querySelectorAll('.toast button').length && document.querySelector('.toast button').click()"); await t.js("location.hash = '#jobs'"); await pause(300); await t.go(w.url + '/account.html?r=2'); await t.ready(); await pause(500); ok(n + 'and they reach the server after a refresh', saved(w, 'j-006').notes.startsWith('Ask for Kim'));
    await openJob(t, 'j-002'); Object.assign(saved(w, 'j-002'), { notes: 'Written in another tab', updated_at: new Date(Date.now() + 9999).toISOString() }); await t.type('.jp textarea.jp__area', 'Mine'); await toast(t, /another tab/); same(n + 'another tab is not overwritten unasked', saved(w, 'j-002').notes, 'Written in another tab'); await press(t, 'Keep mine'); await pause(300); ok(n + 'until the person says so', saved(w, 'j-002').notes.startsWith('Mine'));
  });
  test('edit details, remove', pro({ applications: many() }), async (t, w, n) => {
    await openJob(t, 'j-001'); ok(n + 'no posting yet: one place asks for it', await t.js("document.querySelectorAll('.jp .jmx-form').length === 1 && !document.querySelector('.jp__post').getClientRects().length"));
    await t.js(`document.querySelector('.jmx-form textarea').value = ${JSON.stringify(POSTING)}`); await t.click('.jmx-form button'); await say(t, 'things the posting asks for'); ok(n + 'pasted there, it is kept and compared', /Forklift/.test(saved(w, 'j-001').notes));
    await t.click('.jp__change'); await t.until("!!document.querySelector('.job-dlg[open]')"); await t.type('#job_title', 'Buyer'); await t.type('#job_url', 'javascript:alert(1)'); await t.click('.job-dlg [type=submit]'); ok(n + 'a bad link is refused', /link does not look right/.test(await t.text('.job-dlg__msg')));
    await t.key('Escape'); ok(n + 'Escape asks first', /Leave without saving/.test(await t.text('.job-dlg__foot'))); await t.click('.job-dlg__acts:not([hidden]) .job-btn--main'); await t.type('#job_url', 'jobs.example.com/9'); await t.pick('#job_resumeId', 'r-2'); await t.click('.job-dlg [type=submit]'); await t.until("!document.querySelector('.job-dlg')");
    same(n + 'saved', (({ role, source_url, resume_id }) => [role, source_url, resume_id])(saved(w, 'j-001')), ['Buyer', 'https://jobs.example.com/9', 'r-2']); await say(t, 'Your tailored resume'); same(n + 'the page follows', await t.text('.jp__title'), 'Buyer');
    await t.click('.jp__del'); await t.until("document.getElementById('jobHost').hidden && location.hash.indexOf('job/') < 0"); await pause(300); ok(n + 'removed, back on the list', !saved(w, 'j-001')); await toast(t, /is removed/); await press(t, 'Undo'); await pause(300); same(n + 'and Undo brings the same record back', saved(w, 'j-001')?.role, 'Buyer');
    await t.js("location.hash = '#job/nothing'"); await t.until("!!document.getElementById('jobGone').getClientRects().length"); await t.click('#jobGoneBack'); await t.until("!!document.querySelector('.jr').getClientRects().length"); ok(n + 'an unknown address has a way back', true);
  });

  test('a tailored resume comes home', pro({ applications: many() }), async (t, w, n) => {
    await t.until("!!window.ATSJobMatch"); await t.click(J('j-000') + ' .jr__btn'); await t.until("location.pathname === '/tailor/'"); await t.until("/Forklift certification/.test((document.getElementById('go-job') || {}).value || '') && /Pinecrest/.test(document.body.innerText)"); ok(n + 'the Tailor page has the posting and the resume', true);
    w.t.resumes.push(resume(5, { id: 'r-new', target_role: 'Shift Lead', target_company: 'Juniper Freight', created_at: new Date(Date.now() + 2000).toISOString() })); await t.go(w.url + '/account.html'); await t.ready(); await toast(t, /now with Shift Lead at Juniper Freight/); same(n + 'the new resume is with its job', saved(w, 'j-000').resume_id, 'r-new'); same(n + 'its button is Open', await t.text(J('j-000') + ' .jr__btn'), 'Open');
    await press(t, 'Undo'); await pause(300); same(n + 'Undo', saved(w, 'j-000').resume_id, null);
  });
  test('not sure: it asks', pro({ applications: many() }), async (t, w, n) => {
    await t.js(`localStorage.setItem('atsJobOrders', JSON.stringify({ user: 'u-1', list: [{ job: 'j-000', at: Date.now() - 5000, had: '' }] }))`); w.t.resumes.push(resume(5, { id: 'r-new', target_role: null, target_company: null, title: 'Fresh one', created_at: new Date().toISOString() })); await t.go(w.url + '/account.html'); await t.ready();
    ok(n + 'in Today, and nothing is linked yet', /Is this your resume for Shift Lead at Juniper Freight/.test(await t.text('#todayPart')) && saved(w, 'j-000').resume_id === null); await t.click('.due--ask .job-btn--main'); await pause(350); same(n + 'Yes links it', saved(w, 'j-000').resume_id, 'r-new'); ok(n + 'the question is gone', !/Is this your resume/.test(await t.text('#todayPart')));
    await t.js(`localStorage.setItem('atsJobOrders', JSON.stringify({ user: 'someone-else', list: [{ job: 'j-000', at: 1, had: '' }] }))`); await t.go(w.url + '/account.html'); await t.ready(); ok(n + 'another person’s note is never used', !(await t.seen('.due--ask')));
  });

  const EVIL = '<img src=x onerror="window.__pwn=1">';
  test('stored text is only text', pro({ profiles: [{ id: 'u-1', display_name: EVIL }], resumes: [resume(0, { title: EVIL + '"\'' })], applications: [job(0, { role: EVIL, company: '"><script>window.__pwn=1</script>', notes: '<b onclick=x>n</b>\n\n' + block('Posting:\n' + EVIL + POSTING), source_url: 'javascript:window.__pwn=1', follow_up_at: day(0) + at0 }), job(1, { user_id: 'u-2', role: 'Someone else' })] }), async (t, w, n) => {
    await openJob(t, 'j-000'); await t.click('.jp__change'); await pause(100); await t.key('Escape'); await t.js("location.hash = '#resumes'"); await t.until("!!document.querySelector('.svr-row:not(.svr-row--wait)')");
    ok(n + 'no script ran, no script link', !(await t.js("window.__pwn || !!document.querySelector('main a[href^=\"javascript\"], main img[src=x], dialog img')")));
    ok(n + 'nobody else’s job', !/Someone else/.test(await t.text('body')) && w.log.filter((q) => q.table === 'applications').every((q) => q.act === 'insert' || q.f.some((f) => f[1] === 'user_id' && f[2] === 'u-1')));
  });
  test('another person on this browser', pro({ applications: many() }), async (t, w, n) => {
    await t.type('#addText', 'Secret Role at Hidden Co'); w.user = { id: 'u-9', email: 'sam@example.com', user_metadata: {} }; await t.js("localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'x', user: { id: 'u-9' } }))"); w.t.profiles.push({ id: 'u-9', display_name: 'Sam' }); await t.go(w.url + '/account.html'); await t.ready(); await pause(200);
    ok(n + 'sees nothing of the first one', await t.js("document.getElementById('addText').value === ''") && !/Riley|Secret|Juniper/.test(await t.text('main')) && !(await t.js("/Secret/.test(JSON.stringify(sessionStorage))")), [await t.text('main'), await t.js('JSON.stringify(sessionStorage)'), await t.js("document.getElementById('addText').value")]);
  });

  test('resumes tab', pro({ applications: many() }), async (t, w, n) => {
    await t.click('#tabResumes'); await t.until("document.querySelectorAll('.svr-row:not(.svr-row--wait)').length === 4"); ok(n + 'the list, with what each was used for', /Used for|Applied|Interview/.test(await t.text('#resumeHost')) && (await t.js('location.hash')) === '#resumes'); await pause(150); if (SHOTS) await t.shot(join(SHOTS, `${width}-resumes.png`), true);
    await t.click('.svr-row [data-act=rename]'); await t.type('.svr-rename input', 'Best one'); await t.key('Enter'); await t.until("/Best one/.test(document.querySelector('.svr-row').innerText)"); await pause(100); ok(n + 'renamed on the server and on the Jobs tab', w.t.resumes.some((r) => r.title === 'Best one') && await t.js("document.getElementById('lastTitle').textContent === 'Best one'"));
    await t.click('.svr-row [data-act=menu]'); await t.click('.svr-row [data-act=delete]'); await t.until("document.querySelectorAll('.svr-row').length === 3"); ok(n + 'deleted: its jobs know', !w.t.resumes.some((r) => r.id === 'r-0')); await t.click('.svr-toast__btn'); await t.until("document.querySelectorAll('.svr-row').length === 4"); ok(n + 'and back', w.t.resumes.some((r) => r.id === 'r-0'));
  });
  test('a Builder resume keeps a typed name', { t: { ...NAME, resumes: [resume(0, { title: 'Riley Example', target_company: null, builder_json: { data: { basics: { name: 'Riley Example' } } } }), resume(2, { title: 'For the night shift', builder_json: { data: { basics: { name: 'Riley Example' } } } })] } }, async (t, w, n) => {
    same(n + 'named by the job, not by the person', await t.text('#lastTitle'), 'Operations Manager'); same(n + 'and it is not counted as tailored', await t.seen('[data-step=tailor].step--done'), false);
    await t.click('#tabResumes'); await t.until("document.querySelectorAll('.svr-row:not(.svr-row--wait)').length === 2"); same(n + 'a typed name wins', await t.js("[...document.querySelectorAll('.svr-name')].map((e) => e.innerText)"), ['Operations Manager', 'For the night shift']);
  });
  test('tabs and old addresses', pro({ applications: many() }), async (t, w, n) => {
    same(n + 'four tabs', await t.js("[...document.querySelectorAll('[role=tab]')].filter((e) => e.getClientRects().length).map((e) => e.innerText)"), ['My jobs', 'Resumes', 'Plan', 'Settings']);
    await t.go(w.url + '/account.html?view=api'); await t.ready(); await t.until("document.getElementById('apiPart').open && scrollY > 0", 3000).catch(() => {}); ok(n + '?view=api lands on the API in Settings', await t.js("document.documentElement.dataset.tab === 'settings' && location.hash === '#api' && document.getElementById('apiPart').getBoundingClientRect().top < innerHeight - 60"));
    await t.click('#tabPlan'); await pause(120); ok(n + 'Plan: the plan, the code form, no second place in Settings', await t.seen('#planView') && await t.seen('#claimCode') && (await t.js("document.querySelectorAll('#settingsView #claimCode, #settingsView [id*=Billing]').length")) === 0); await t.js('history.back()'); await pause(200); same(n + 'Back returns to Settings', await t.js('document.documentElement.dataset.tab'), 'settings');
    await t.go(w.url + '/account.html#dashboard'); await t.ready(); same(n + 'the old #dashboard is Jobs', await t.js('document.documentElement.dataset.tab'), 'jobs');
  });

  test('jobs did not load', { ...pro({ applications: many() }), fail: (q) => q.table === 'applications' }, async (t, w, n) => { ok(n + 'says so, the rest of the page works', /could not load your jobs/.test(await t.text('#listPart')) && await t.seen('#lastPart') && !(await t.seen('#stepsPart'))); w.fail = null; await t.click('#jobsRetry'); await t.until("document.querySelectorAll('.jr').length > 3"); });
  test('plan did not load', { ...pro({ applications: many() }), fail: (q) => q.table === 'subscriptions' }, async (t, w, n) => ok(n + 'a Pro member is not told to buy Pro', /could not check your plan/.test(await t.text('#listPart')) && !/part of Pro|\$1/.test(await t.text('main')), await t.text('main')));
  test('resumes did not load', { ...pro({ applications: many() }), fail: (q) => q.table === 'resumes' }, async (t, w, n) => { ok(n + 'the jobs still work', (await t.js("document.querySelectorAll('.jr').length")) > 3 && !(await t.seen('#lastPart'))); await t.click('#tabResumes'); await t.until("/could not load your resumes/.test(document.getElementById('resumeHost').innerText)"); });

  test('refresh moves nothing', pro({ applications: many() }), async (t, w, n) => {
    const spots = "JSON.stringify([...document.querySelectorAll('[data-part]')].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.dataset.part, Math.round(r.top + scrollY), Math.round(r.height)]; }))";
    await pause(1700); const now = await t.js(spots); w.delay = (q) => (q.table ? 700 : 0); await t.go(w.url + '/account.html'); await t.until("document.getElementById('dashboard').classList.contains('is-loading')"); const early = await t.js(spots); await t.ready(); const late = await t.js(spots); await pause(900); const settled = await t.js(spots);
    same(n + 'every part has its place before the data is in, and keeps it', [early, late, settled], [now, now, now]); ok(n + 'nothing jumped', (await t.js('window.__cls')) < 0.005, await t.js('window.__cls')); ok(n + 'no side scroll', await t.js('document.documentElement.scrollWidth <= innerWidth'));
    await openJob(t, 'j-000'); ok(n + 'no side scroll on a job', await t.js('document.documentElement.scrollWidth <= innerWidth')); await t.js("location.hash = '#jobs'"); await pause(100);
    if (phone) same(n + 'every control is big enough for a thumb', await t.js("[...document.querySelectorAll('#jobsHome button, #jobsHome a.job-btn, #jobsHome select, #jobsHome input:not([type=radio])')].filter((e) => e.getClientRects().length && !e.matches('.jobs-more--in, .due__job')).filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.outerHTML.slice(0, 90))"), []);
  });
  test('reload starts from the last frame', pro({ applications: many() }), async (t, w, n) => {
    await t.type('#addText', 'Night Lead at Maple & Main'); await t.type('#addTitle_', 'Night Lead II'); await pause(500); await t.reload(); await t.ready(); await pause(300);
    ok(n + 'nothing is there twice, the draft is whole, the buttons work', await t.js("document.querySelectorAll('.stage-chip').length === 6 && document.querySelectorAll('.fj .fj-h').length === 1 && document.getElementById('addTitle_').value === 'Night Lead II'") && (await t.js("[...document.querySelectorAll('.jr')].map((e) => e.dataset.job).join() === [...new Set([...document.querySelectorAll('.jr')].map((e) => e.dataset.job))].join()")));
    await t.click('.due--follow [data-key^=done]'); await pause(250); same(n + 'Done works once', saved(w, 'j-004').follow_up_at, null);
    await openJob(t, 'j-006'); await pause(300); await t.reload(); await t.ready(); await t.until("!!document.querySelector('.jp .je')"); ok(n + 'one job, once', await t.js("document.querySelectorAll('.jp').length === 1 && document.querySelectorAll('.je').length === 1")); await t.type('.jp textarea.jp__area', 'After a reload'); await pause(1100); ok(n + 'and it saves', saved(w, 'j-006').notes.startsWith('After a reload'));
    await t.js('location.hash = "#resumes"'); await t.until("document.querySelectorAll('.svr-row:not(.svr-row--wait)').length === 4"); await t.reload(); await t.ready(); await t.until("document.querySelectorAll('.svr-row:not(.svr-row--wait)').length === 4"); ok(n + 'one list of resumes', await t.js("document.querySelectorAll('.svr').length === 1"));
  });
  if (ONLY === 'fast enough') test('fast enough', pro({ applications: manyJobs(60).map((j, i) => (i % 2 ? j : { ...j, notes: block('Posting:\n' + POSTING) })) }), async (t, w, n) => {
    w.delay = (q) => (q.table || q.auth ? 150 : 0); await pause(1600); await t.slow(4); await t.go(w.url + '/account.html'); await t.ready(); const ms = await t.js("Math.round(performance.getEntriesByName('jobs-shown')[0].startTime)"); console.log(`${n}60 jobs on screen after ${ms} ms (processor 4 times slower, 150 ms for each answer)`); ok(n + 'useful within a second', ms < 1000, ms);
  });
  test('grading is noted on the account', { t: NAME }, async (t, w, n) => {
    await t.go(w.url + '/resume-grader.html'); await t.until('!!window.__sb'); await t.js("import('/assets/grade-who.js?v=1230d').then((m) => m.noteGrade())"); await t.go(w.url + '/account.html'); await t.ready(); ok(n + 'the first step says done', await t.seen('[data-step=grade].step--done'));
  });

  let at = 0;
  async function lane(E) {
    while (at < tests.length) {
      const [name, seed, f, o] = tests[at++], n = `${E.name.split(' ')[0]} ${width} ${name}: `; let w, t;
      try {
        w = await world(structuredClone({ ...seed, fail: null })); w.fail = seed.fail || null; t = await E.tab(width);
        if (t.size && t.size !== width) throw new Error('the window is ' + t.size + ' wide');
        await t.go(w.url + '/account.html'); await t.ready(); if (SHOTS && o.shot) { await pause(500); await t.shot(join(SHOTS, `${width}-${o.shot}.png`), true); }
        await f(t, w, n); same(n + 'no script errors', await t.js('window.__errs || []'), []);
      } catch (e) { ok(n + 'finished', false, String(e.message || e)); }
      await t?.close(); w?.close();
    }
  }
  await Promise.all(E.map(lane));
}

if (child) {
  const b = arg('--browser'), width = +arg('--width'), E = []; try { const first = width < 600 ? 1 : 3; E.push(await engine(b, first)); E.push(E[0].name === 'WebKitGTK' ? await engine(b, first + 1) : E[0]); } catch (e) { ok(b + ' can run here', false, e.message); }
  if (E.length) await walk(E, width); for (const e of new Set(E)) await e.close();
  console.log(`${E[0]?.name || b} ${width}: ${count - bad} of ${count}`); process.exit(bad ? 1 : 0);
} else {
  console.log(`the data rules: ${count - bad} of ${count}`);
  const runs = (arg('--browser') ? [arg('--browser')] : ['chromium', 'webkit']).flatMap((b) => (arg('--width') ? [arg('--width')] : ['390', '1440']).map((width) => new Promise((done) => {
    const rest = process.argv.slice(2).filter((v, i, a) => !/^--(browser|width)$/.test(v) && !/^--(browser|width)$/.test(a[i - 1] || '')); spawn(process.execPath, [fileURLToPath(import.meta.url), ...rest, '--browser', b, '--width', width], { stdio: 'inherit' }).on('close', done);
  })));
  const codes = await Promise.all(runs);
  // the time is measured alone, or the other browsers would be measured with it
  if (!ONLY && arg('--browser') !== 'webkit') for (const width of arg('--width') ? [arg('--width')] : ['390', '1440']) codes.push(await new Promise((done) => spawn(process.execPath, [fileURLToPath(import.meta.url), '--browser', 'chromium', '--width', width, '--only', 'fast enough'], { stdio: 'inherit' }).on('close', done)));
  const good = !bad && codes.every((c) => c === 0); console.log(good ? 'test-dashboard: ALL PASS' : 'test-dashboard: FAIL'); process.exit(good ? 0 : 1);
}
