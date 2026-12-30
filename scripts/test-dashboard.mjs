// test-dashboard.mjs (12-30): the signed-in dashboard, every state and action, at 390 and 1440 wide, in Chromium and WebKit.
// Run: node scripts/test-dashboard.mjs [--browser chromium|webkit] [--only word] [--shots DIR]      exit 1 on any failure
// WebKit is Playwright's when it is installed, else WebKitGTK (apt install webkit2gtk-driver xvfb). A browser that is missing is a failure, not a skip.
// The account, the tables and the order server are invented and answered on this computer (scripts/dashboard_world.mjs).
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { ROOT, world, engine, day, resume, job, manyJobs, sessions, PRO, PACK, NAME, TEXT } from './dashboard_world.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; };
const SHOTS = arg('--shots'), ONLY = arg('--only'), pause = (ms) => new Promise((r) => setTimeout(r, ms));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let bad = 0, count = 0;
const ok = (name, good, seen) => { count++; if (!good) bad++; if (!good || process.argv.includes('--all')) console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 400)); };
const same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });

// ---- the data rules, no browser
{
  const require = createRequire(import.meta.url); globalThis.ATSDate = require('../assets/dates.js');
  const M = require('../assets/jobs.js').model, T = '2026-12-30', row = (more) => job(1, { applied_at: '2026-12-01T09:00:00+00:00', ...more });
  const after = (r, c) => ({ ...r, ...M.toPatch(r, c, T) });
  for (const [st, stage, why] of [['applied', 'applied', ''], ['interview', 'interview', ''], ['offer', 'offer', ''], ['rejected', 'closed', 'rejected'], ['ghosted', 'closed', 'ghosted'], ['withdrawn', 'closed', 'withdrawn']]) {
    const r = row({ status: st, notes: 'Call Sam.\n', source_url: 'https://a.example/1', follow_up_at: '2027-01-02T00:00:00+00:00' }), j = M.toJob(r);
    same('old status ' + st, [j.stage, j.reason, j.notes, j.link, j.date, j.applied], [stage, why, 'Call Sam.\n', 'https://a.example/1', '2027-01-02', '2026-12-01']);
    same('an untouched ' + st + ' record is not rewritten', M.toPatch(r, {}, T), {});
    same('renaming a ' + st + ' record writes only that', M.toPatch(r, { role: 'Lead' }, T), { role: 'Lead' });
  }
  same('a status this page does not know is shown and kept', [M.toJob(row({ status: 'paused' })).stage, M.toPatch(row({ status: 'paused' }), { company: 'X' }, T)], ['applied', { company: 'X' }]);
  const allowed = ['applied', 'interview', 'offer', 'rejected', 'ghosted', 'withdrawn'];
  for (const [a] of M.STAGES) for (const [b] of M.STAGES) for (const [why] of M.REASONS) {
    const start = after(row({ notes: 'My words\n\nsecond' }), { stage: a, posting: 'Lift 40 lb.\nStage: Closed' }), end = after(start, { stage: b, reason: b === 'closed' ? why : '' }), j = M.toJob(end);
    ok(`${a} to ${b} ${why}: the table accepts it, notes and posting stay`, allowed.includes(end.status) && j.stage === b && j.reason === (b === 'closed' ? why : '') && j.notes === 'My words\n\nsecond' && j.posting === 'Lift 40 lb.\nStage: Closed', { end, j });
  }
  const sent = row({}), back = after(sent, { stage: 'saved' });
  same('back to Saved and out again keeps the day it was sent', M.toJob(after(back, { stage: 'applied' })).applied, '2026-12-01');
  same('a job saved first gets the day it is sent', M.toJob(after(M.toRow({ role: 'A', stage: 'saved' }, '2026-12-20'), { stage: 'applied' })).applied, T);
  same('our own mark typed by a person stays their text', M.toJob({ status: 'applied', notes: M.toPatch(row({}), { notes: M.MARK + '\nStage: Saved' }, T).notes }).stage, 'applied');
  for (const [v, w] of [['', ''], ['jobs.example.com/a', 'https://jobs.example.com/a'], ['http://a.example/x', 'http://a.example/x'], ['javascript:alert(1)', null], ['data:text/html,x', null], ['not a link', null]]) same('link ' + v, M.webLink(v), w);
  same('due: tomorrow is an interview to do, a follow-up for tomorrow is not', [M.dueOf({ stage: 'interview', date: '2026-12-31', dateIs: 'interview' }, T)?.days, M.dueOf({ stage: 'applied', date: '2026-12-31', dateIs: 'follow' }, T), M.dueOf({ stage: 'closed', date: T, dateIs: 'follow' }, T)], [1, null, null]);
  const src = readFileSync(join(ROOT, 'assets/jobs.js'), 'utf8'), page = readFileSync(join(ROOT, 'account.html'), 'utf8');
  ok('one switch, set to Pro', (src.match(/WHO_CAN_USE_JOBS = 'pro';/g) || []).length === 1);
  ok('no em dash, and the signed-in id on every jobs call', !/\u2014|&mdash;/.test(src + page.slice(page.indexOf('<main'))) && !/from\('applications'\)\.(select|update|delete)\((?:(?!\n).)*$/gm.exec(src.split('\n').filter((l) => /from\('applications'\)\.(select|update|delete)/.test(l) && !/user_id/.test(l)).join('\n')));
}

const J = (id) => `[data-job="${id}"]`, saved = (w, id) => w.t.applications.find((r) => r.id === id);
const many = () => { const a = manyJobs(20); a[1].follow_up_at = day(0) + 'T00:00:00+00:00'; a[4].follow_up_at = day(-3) + 'T00:00:00+00:00'; a[2].follow_up_at = day(5); a[3].follow_up_at = day(1) + 'T00:00:00+00:00'; a[3].notes = 'Panel of three.\n\n[Job details kept by ATSHack]\nDate: Interview'; return a; };
const pro = (more = {}) => ({ t: { ...NAME, ...PRO, resumes: [0, 1, 2, 3].map((i) => resume(i)), resumego_sessions: sessions(4), ...more } });

async function walk(engines, width) {
  const tests = [];
  const test = (name, seed, f, o = {}) => { if (!ONLY || name.includes(ONLY)) tests.push([name, seed, f, o]); };

  test('new account', { t: NAME }, async (t, w, n) => {
    ok(n + 'the first steps, no last resume, no empty box twice', await t.seen('#stepsPart') && !(await t.seen('#lastPart')) && !(await t.seen('#resumesPart')));
    same(n + 'nothing is shown as done', await t.js("document.querySelectorAll('.step--done').length"), 0);
    ok(n + 'jobs: one line about Pro, no list, and no jobs were read', /part of Pro/.test(await t.text('#jobsPart')) && !(await t.seen('.stage-chip')) && !w.log.some((q) => q.table === 'applications'));
    ok(n + 'nothing opened by itself', !(await t.js("!!document.querySelector('dialog[open], .modal:not([hidden])')")));
    await t.click('#stepsHide'); ok(n + 'hidden: the empty state takes its place', !(await t.seen('#stepsPart')) && await t.seen('.resume-empty'));
    await t.click('.toast button'); ok(n + 'undo brings the list back', await t.seen('#stepsPart'));
    await t.click('#stepsHide'); await pause(200); await t.js("localStorage.clear()"); await t.go(w.url + '/account.html'); await t.ready();
    ok(n + 'hidden for good, on another device too', !(await t.seen('#stepsPart')) && w.user.user_metadata.dash_steps_off === true);
  }, { shot: '01-new-account' });

  test('steps show real state', { t: { ...NAME, resumes: [resume(1)], resumego_sessions: sessions(1) }, user: { id: 'u-1', email: 'riley@example.com', user_metadata: { graded_at: '2026-12-29T00:00:00Z' } } }, async (t, w, n) => {
    same(n + 'two done, the letter is not', await t.js("[...document.querySelectorAll('.step')].map((e) => e.classList.contains('step--done'))"), [true, true, false]);
    w.t.resumes[0].cover_letter_text = 'Dear team'; await t.go(w.url + '/account.html'); await t.ready();
    ok(n + 'all done: gone', !(await t.seen('#stepsPart'))); await pause(200);
    w.t.resumes = []; await t.go(w.url + '/account.html'); await t.ready(); ok(n + 'gone for good', !(await t.seen('#stepsPart')));
  });
  test('a Builder resume is not a tailored one', { t: { ...NAME, resumes: [resume(0, { title: 'Riley Example', target_company: null, cover_letter_text: null, builder_json: { data: { basics: { name: 'Riley Example' } } } })] } }, async (t, w, n) => {
    same(n + 'named by the job, not by the person', [await t.text('#lastTitle'), await t.text('.resume-row__title')], ['Operations Manager', 'Operations Manager']);
    same(n + 'no step is claimed', await t.js("document.querySelectorAll('.step--done').length"), 0);
  });
  test('unknown is not undone', { t: { ...NAME, resumes: [resume(0)] }, fail: (q) => q.table === 'resumego_sessions' }, async (t, w, n) => ok(n + 'the steps stay away when their state could not be read', !(await t.seen('#stepsPart')) && await t.seen('#lastPart')));

  test('one resume, free', { t: { ...NAME, resumes: [resume(0)] } }, async (t, w, n) => {
    ok(n + 'the last resume, its day, its price', /Operations Manager at Larkspur/.test(await t.text('#lastTitle')) && /Saved \w+ \d+, \d{4}/.test(await t.text('#lastSub')) && /\$1/.test(await t.text('#lastCost')));
    ok(n + 'no jobs button on a row without Jobs', !(await t.seen('.resume-row [data-action=job]')));
    ok(n + 'Edit goes to this resume', (await t.js("document.getElementById('lastEdit').getAttribute('href')")) === '/dashboard/edit/?id=r-0');
    await t.click('#lastDownload'); await t.until("document.querySelectorAll('.modal__downloads a[download]').length >= 2"); await t.key('Escape'); ok(n + 'Download opens the files, Escape closes them', !(await t.seen('#resumeModal')));
    w.fail = (q) => q.table === 'resumes' && q.one; await t.js('sessionStorage.clear()'); await t.go(w.url + '/account.html'); await t.ready();
    await t.click('#lastTailor'); await t.until("!!document.querySelector('.fail-box')"); ok(n + 'a failed read says so and the button works again', !(await t.js("document.getElementById('lastTailor').disabled"))); await t.click('.fail-box button');
    w.fail = null; await t.click('#lastTailor'); await t.until("location.pathname === '/tailor/'"); await t.until("/Pinecrest Goods/.test(document.body.innerText + [...document.querySelectorAll('textarea')].map((e) => e.value).join())");
    ok(n + 'the Tailor page has the resume and asks for the posting', await t.js("!document.querySelector('.handoff-choice[open]')"));
  }, { shot: '02-one-resume-free' });
  test('Tailor asks before it replaces a draft', { t: { ...NAME, resumes: [resume(0)] } }, async (t, w, n) => {
    await t.click('#lastTailor'); await t.until("location.pathname === '/tailor/'"); await t.until("/Pinecrest/.test(document.body.innerText)"); await pause(400);
    w.t.resumes[0].tailored_resume_text = TEXT.replace('Pinecrest', 'Elmgrove'); await t.go(w.url + '/account.html'); await t.ready(); await t.click('#lastTailor');
    await t.until("!!document.querySelector('.handoff-choice[open]')"); ok(n + 'in the right words', /your saved resume/.test(await t.text('.handoff-choice')));
  });
  test('code pack', { t: { ...NAME, ...PACK, resumes: [resume(0)] } }, async (t, w, n) => ok(n + 'credits beside the button, Jobs still part of Pro', /7 credits/.test(await t.text('#lastCost')) && /part of Pro/.test(await t.text('#jobsPart'))), { shot: '03-code-pack' });

  test('Pro, no jobs yet', pro(), async (t, w, n) => {
    ok(n + 'says how to start', /No jobs yet/.test(await t.text('#jobsPart')));
    await t.click('.resume-row[data-resume-id="r-0"] [data-action=job]'); await t.until("document.querySelectorAll('.job').length === 1");
    const r = w.t.applications[0]; same(n + 'one click: title, company, resume, Saved', [r.role, r.company, r.resume_id, r.status, /Stage: Saved/.test(r.notes)], ['Operations Manager', 'Larkspur Supply Co.', 'r-0', 'applied', true]);
    ok(n + 'shown as Saved, with its resume and letter', /Saved/.test(await t.text('.job__meta')) && /Resume and letter/.test(await t.text('.job__meta')) && !/Job details kept/.test(await t.text('#jobsPart')));
    await t.until("/In your jobs/.test(document.querySelector('[data-resume-id=\"r-0\"]').innerText)");
    await t.click('.resume-row[data-resume-id="r-0"] [data-action=job]'); ok(n + 'pressed again: opens it, never twice', await t.js("!!document.querySelector('.job-dlg[open]')") && w.t.applications.length === 1); await t.key('Escape'); await t.until("!document.querySelector('.job-dlg')");
    await t.click('.job__next'); await t.until("document.querySelector('.job select').value === 'applied'"); await pause(150);
    same(n + 'one tap: applied today', [w.t.applications[0].applied_at.slice(0, 10), w.t.applications[0].notes], [day(0), null]);
    await t.until("/Follow up in a week/.test(document.getElementById('toast').innerText)"); await t.click('.toast button'); await pause(250); same(n + 'follow-up in a week, one more tap', w.t.applications[0].follow_up_at, day(7));
  }, { shot: '04-pro-no-jobs' });

  test('Pro, 20 jobs', pro({ applications: many() }), async (t, w, n) => {
    same(n + 'counts', await t.js("[...document.querySelectorAll('.stage-chip')].map((e) => e.innerText.replace(/\\s+/g, ' '))"), ['All 20', 'Saved 0', 'Applied 12', 'Interview 2', 'Offer 1', 'Closed 5']);
    same(n + 'what to do next, the interview first', await t.js("[...document.querySelectorAll('.due strong')].map((e) => e.innerText.replace(/due .*/, 'due'))"), ['Interview tomorrow', 'Follow-up was due', 'Follow up today']);
    await t.click('.due [data-do=done]'); await pause(250); same(n + 'Done clears that date', saved(w, 'j-004').follow_up_at, null); await t.click('.toast button'); await pause(250); ok(n + 'and Undo returns it', saved(w, 'j-004').follow_up_at.startsWith(day(-3)));
    await t.click('[data-stage=closed]'); same(n + 'old statuses are in Closed with their reason', await t.js("[...new Set([...document.querySelectorAll('.job__meta')].map((e) => (e.innerText.match(/Not selected|No reply|I withdrew/) || [''])[0]))].sort()"), ['I withdrew', 'No reply', 'Not selected']);
    await t.click('[data-stage=all]'); await t.type('[data-do=find]', 'juniper'); ok(n + 'search narrows, focus stays in the box', await t.js("[...document.querySelectorAll('.job')].every((e) => /Juniper/i.test(e.innerText)) && document.activeElement.dataset.do === 'find'"));
    await t.type('[data-do=find]', 'zzzz'); await t.click('[data-do=clear]'); await t.click('[data-do=all]'); same(n + 'no match offers the way back; all are there, newest first', await t.js("[...document.querySelectorAll('.job')].map((e) => e.dataset.job)"), w.t.applications.map((r) => r.id));
    ok(n + 'resume used opens', await (async () => { await t.click('.job__file'); await t.until("!document.getElementById('resumeModal').hidden"); await t.key('Escape'); return true; })());
  }, { shot: '05-pro-20-jobs' });
  test('Pro, 60 and 620 jobs', pro({ applications: manyJobs(620) }), async (t, w, n) => {
    ok(n + 'every record is read, past the old limit of 100', /620/.test(await t.text('[data-stage=all]')));
    w.t.applications = manyJobs(60); await t.go(w.url + '/account.html'); await t.ready(); ok(n + '60: a short list and one button for the rest', (await t.js("document.querySelectorAll('.job').length")) <= 10 && /Show all 60 jobs/.test(await t.text('#jobsPart')));
  }, { shot: '06-pro-60-jobs' });

  test('moving', pro({ applications: [job(0), job(1, { status: 'interview' }), job(2, { notes: 'Keep me' })] }), async (t, w, n) => {
    ok(n + 'three jobs: no search box needed', !(await t.seen('.jobs-find')));
    await t.js("document.querySelector('[data-key=\"next-j-000\"]').focus()"); await t.key('Enter'); await pause(250); same(n + 'by keyboard', saved(w, 'j-000').status, 'interview'); same(n + 'focus stays on the job', await t.js('document.activeElement.dataset.key'), 'next-j-000');
    await t.pick(J('j-002') + ' select', 'closed'); await pause(250); same(n + 'closed without a reason, notes kept', [saved(w, 'j-002').status, saved(w, 'j-002').notes.startsWith('Keep me')], ['withdrawn', true]);
    await t.until("/Say why/.test(document.getElementById('toast').innerText)"); await t.js("[...document.querySelectorAll('.toast button')].find((b) => b.innerText === 'Undo').click()"); await pause(300); same(n + 'Undo puts everything back', [saved(w, 'j-002').status, saved(w, 'j-002').notes], ['applied', 'Keep me']);
    w.delay = (q) => (q.act === 'update' ? 300 : 0); await t.click('[data-key="next-j-002"]'); await t.click('[data-key="next-j-002"]'); await pause(900); same(n + 'two quick taps land in order', saved(w, 'j-002').status, 'offer'); w.delay = null;
    w.fail = (q) => q.act === 'update'; await t.click('[data-key="next-j-001"]'); await t.until("/not changed/.test(document.getElementById('toast').innerText)"); same(n + 'a failed move goes back and says so', await t.js("document.querySelector('" + J('j-001') + " select').value"), 'interview');
    w.fail = null; await t.click('.toast button'); await pause(250); same(n + 'Try again works', saved(w, 'j-001').status, 'offer');
  }, { shot: '07-three-jobs' });

  test('details', pro({ applications: [job(0, { notes: 'First call went well.', source_url: 'https://jobs.example.com/1', follow_up_at: day(4) })] }), async (t, w, n) => {
    await t.click('.job__open'); await t.until("!!document.querySelector('.job-dlg[open]')"); if (SHOTS) await pause(500), await t.shot(join(SHOTS, `${width}-08-job-details.png`));
    await t.type('#job_notes', 'Ask about shifts'); await t.type('#job_posting', 'Lead a team.'); await t.type('#job_link', 'javascript:alert(1)'); await t.click('.job-dlg [type=submit]'); ok(n + 'a bad link is refused beside the form', /link does not look right/.test(await t.text('.job-dlg__msg')) && saved(w, 'j-000').source_url === 'https://jobs.example.com/1');
    await t.type('#job_link', 'jobs.example.com/2'); w.fail = (q) => q.act === 'update'; await t.click('.job-dlg [type=submit]'); await t.until("/Nothing you typed is lost/.test(document.querySelector('.job-dlg__msg').innerText)"); same(n + 'saving failed: the words are still there', await t.js("document.getElementById('job_notes').value"), 'Ask about shifts');
    await t.key('Escape'); ok(n + 'Escape asks first', /Leave without saving/.test(await t.text('.job-dlg__foot'))); await t.click('[data-x=stay]');
    w.fail = null; Object.assign(saved(w, 'j-000'), { notes: 'Written in another tab', updated_at: new Date(Date.now() + 9999).toISOString() }); await t.click('.job-dlg [type=submit]'); await t.until("/another tab/.test(document.querySelector('.job-dlg__msg').innerText)"); same(n + 'another tab is not overwritten unasked', saved(w, 'j-000').notes, 'Written in another tab');
    await t.click('.job-dlg [type=submit]'); await t.until("!document.querySelector('.job-dlg')"); const r = saved(w, 'j-000'); ok(n + 'saved: notes, posting, link; the rest as it was', r.notes.startsWith('Ask about shifts\n\n') && /Lead a team\./.test(r.notes) && r.source_url === 'https://jobs.example.com/2' && r.follow_up_at === day(4) && r.status === 'applied', r);
    await t.click('.job__next'); await t.until("/interview date/.test(document.getElementById('toast').innerText)"); await t.click('.toast button'); await t.type('#job_date', day(1)); await t.click('.job-dlg [type=submit]'); await t.until("!document.querySelector('.job-dlg')"); ok(n + 'an interview tomorrow is at the top', /Interview tomorrow/.test(await t.text('.jobs-next')), await t.text('.jobs-next'));
    await t.click('.job__open'); await t.click('[data-x=delete]'); await t.until("/No jobs yet/.test(document.getElementById('jobsPart').innerText)"); const gone = !w.t.applications.length; w.fail = (q) => q.act === 'insert'; await t.click('.toast button'); await t.until("/did not come back/.test(document.getElementById('toast').innerText)"); w.fail = null; await t.click('.toast button'); await t.until("!!document.querySelector('.job')");
    ok(n + 'deleted, and Undo brings the same record back, also after a failed try', gone && JSON.stringify(saved(w, 'j-000')) !== undefined && saved(w, 'j-000').notes.startsWith('Ask about shifts'));
    await t.click('[data-do=add]'); await t.click('.job-dlg [type=submit]'); ok(n + 'an empty job is not saved', /Add the job title/.test(await t.text('.job-dlg__msg'))); await t.type('#job_role', 'Night Lead'); await t.key('Enter'); await t.until("document.querySelectorAll('.job').length === 2"); same(n + 'title and Enter is enough', (({ role, status, applied_at }) => [role, status, applied_at])(w.t.applications.at(-1)), ['Night Lead', 'applied', day(0)]);
    await t.click('.toast button'); await t.until("document.activeElement.id === 'job_role' && document.activeElement.value === ''"); ok(n + 'Add another opens an empty one', true);
  });

  test('stored text is only text', pro({ resumes: [resume(0, { title: '<img src=x onerror="window.__pwn=1">"\'' })], applications: [job(0, { role: '<img src=x onerror="window.__pwn=1">', company: '"><script>window.__pwn=1</script>', notes: '<b onclick=x>n</b>', source_url: 'javascript:window.__pwn=1', id: 'j"><img src=x onerror=window.__pwn=1>' }), job(1, { user_id: 'u-2', role: 'Someone else' })] }), async (t, w, n) => {
    await t.click('.job__open'); await t.until("!!document.querySelector('.job-dlg')"); ok(n + 'no script ran, no script link', !(await t.js("window.__pwn || !!document.querySelector('main a[href^=\"javascript\"], main img[src=x], dialog img')")));
    ok(n + 'nobody else’s job', !/Someone else/.test(await t.text('body')) && w.log.filter((q) => q.table === 'applications').every((q) => q.act === 'insert' || q.f.some((f) => f[1] === 'user_id' && f[2] === 'u-1')));
  });

  test('saved resumes', pro({ resumes: [resume(0), resume(0, { id: 'r-twin', created_at: resume(0).created_at.replace(/T\d\d/, 'T18') }), resume(2, { title: 'For the night shift' }), ...[3, 4, 5, 6].map((i) => resume(i))] }), async (t, w, n) => {
    ok(n + 'same name and day: the time tells them apart', await t.js("(() => { const d = [...document.querySelectorAll('.resume-row__date')].slice(0, 2).map((e) => e.innerText); return d[0] !== d[1]; })()"));
    ok(n + 'a typed name wins, the job is under it', /For the night shift\n.*Logistics Coordinator at Juniper Freight/s.test(await t.text('[data-resume-id="r-2"] .resume-row__open')), await t.text('[data-resume-id="r-2"] .resume-row__open'));
    const first = '.resume-row'; await t.click(first + ' [data-action=more]'); await t.click(first + ' [data-action=rename]'); w.fail = (q) => q.act === 'update'; await t.type('.resume-row__title-input', 'Best one'); await t.key('Enter'); await t.until("/name was not saved/.test(document.getElementById('toast').innerText)");
    w.fail = null; await t.click('.toast button'); await pause(250); ok(n + 'a failed rename is kept, one press saves it', w.t.resumes.some((r) => r.title === 'Best one') && (await t.text('.resume-row__title')) === 'Best one' && (await t.text('#lastTitle')) === 'Best one');
    await t.click('#resumeSelectAll'); await t.click('#resumeBulkDelete'); await t.click('#resumeBulkConfirmYes'); await t.until("!document.querySelector('.resume-row')"); ok(n + 'all deleted: Undo is still in reach', await t.seen('#resumeUndoBtn')); await t.click('#resumeUndoBtn'); await t.until("document.querySelectorAll('.resume-row').length === 5"); ok(n + 'and all are back', w.t.resumes.length === 7 && await t.seen('#lastPart'));
  });

  test('jobs did not load', { ...pro({ applications: many() }), fail: (q) => q.table === 'applications' }, async (t, w, n) => { ok(n + 'says so, the rest of the page works', /could not load your jobs/.test(await t.text('#jobsPart')) && await t.seen('#lastPart') && !(await t.seen('.resume-row [data-action=job]'))); w.fail = null; await t.click('[data-do=reload]'); await t.until("document.querySelectorAll('.job').length > 3"); }, { shot: '09-jobs-did-not-load' });
  test('plan did not load', { ...pro({ applications: many() }), fail: (q) => q.table === 'subscriptions' }, async (t, w, n) => ok(n + 'a Pro member is not told to buy Pro', /could not check your plan/.test(await t.text('#jobsPart')) && !/part of Pro/.test(await t.text('main'))));
  test('resumes did not load', { ...pro(), fail: (q) => q.table === 'resumes' }, async (t, w, n) => ok(n + 'says they are still saved, claims nothing else', /could not load your resumes/.test(await t.text('#resumesPart')) && !(await t.seen('#lastPart')) && !(await t.seen('#stepsPart'))), { shot: '10-resumes-did-not-load' });

  test('refresh moves nothing', pro({ applications: many() }), async (t, w, n) => {
    const spots = "JSON.stringify([...document.querySelectorAll('[data-part]')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top + scrollY), Math.round(r.height)]; }))";
    await pause(200); const now = await t.js(spots); w.delay = (q) => (q.table ? 900 : 0); await t.go(w.url + '/account.html'); await t.until("document.getElementById('dashboard').classList.contains('is-loading')"); const early = await t.js(spots); await t.ready(); const late = await t.js(spots);
    same(n + 'every part has its place before the data is in', [early, late], [now, now]); ok(n + 'nothing jumped', (await t.js('window.__cls')) < 0.005, await t.js('window.__cls'));
    ok(n + 'no side scroll', await t.js('document.documentElement.scrollWidth <= innerWidth'));
    if (width < 600) { w.delay = null; same(n + 'every jobs control is big enough for a thumb', await t.js("[...document.querySelectorAll('#jobsHost button, #jobsHost select, #lastPart button, #lastPart a')].filter((e) => e.getClientRects().length && !e.matches('.due__job, .job__open, .job__file')).filter((e) => e.getBoundingClientRect().height < 40).map((e) => e.outerHTML.slice(0, 90))"), []); }
  });
  test('grading is noted on the account', { t: NAME }, async (t, w, n) => {
    await t.go(w.url + '/resume-grader.html'); await t.until('!!window.__sb'); await t.js("import('/assets/grade-who.js?v=1230d').then((m) => m.noteGrade())"); ok(n + 'once, on their own account', !!w.user.user_metadata.graded_at);
    await t.go(w.url + '/account.html'); await t.ready(); ok(n + 'the first step says done', await t.seen('[data-step=grade].step--done'));
  });

  let at = 0;
  async function lane(E) {
    while (at < tests.length) {
      const [name, seed, f, o] = tests[at++], n = `${E.name.split(' ')[0]} ${width} ${name}: `; let w, t;
      try {
        w = await world(structuredClone({ ...seed, fail: null })); w.fail = seed.fail || null; t = await E.tab(width);
        if (t.size && t.size !== width) throw new Error('the window is ' + t.size + ' wide');
        await t.go(w.url + '/account.html'); await t.ready(); if (SHOTS && o.shot) await t.shot(join(SHOTS, `${width}-${o.shot}.png`), true);
        await f(t, w, n); same(n + 'no script errors', await t.js('window.__errs || []'), []);
      } catch (e) { ok(n + 'finished', false, String(e.message || e)); }
      await t?.close(); w?.close();
    }
  }
  await Promise.all(engines.map(lane));
}

for (const b of arg('--browser') ? [arg('--browser')] : ['chromium', 'webkit']) {
  const E = []; try { E.push(await engine(b, 1)); for (let i = 2; i <= 4; i++) E.push(E[0].name === 'WebKitGTK' ? await engine(b, i) : E[0]); } catch (e) { ok(b + ' can run here', false, e.message); continue; }
  const before = count; await Promise.all([walk(E.slice(0, 2), 390), walk(E.slice(2), 1440)]);
  console.log(E[0].name + ': ' + (count - before) + ' checks'); for (const e of new Set(E)) await e.close();
}
console.log(bad ? `FAIL ${bad} of ${count}` : `PASS ${count} checks`); process.exit(bad ? 1 : 0);
