// test-grade-fix.mjs (12-28): the code gate behind "one of your lines, fixed" (scripts/grade_fix.js). No network.
// Run: node scripts/test-grade-fix.mjs [path to a copy of the live grade branch]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const G = createRequire(import.meta.url)('./grade_fix.js');
let fail = 0;
const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } };
const samples = JSON.parse(readFileSync(new URL('./grade_fix_samples.json', import.meta.url), 'utf8'));
const by = (id) => samples.find((s) => s.id === id).resume;

// ---- rewrites that must be refused, and why
const L = 'Responsible for stocking shelves and helping about 40 customers a day with returns';
const good = 'Stocked shelves and helped about 40 customers a day with returns';
ok(G.problem(L, good) === '', 'good rewrite allowed: ' + G.problem(L, good));
for (const [name, after] of Object.entries({
  'new number': 'Stocked 200 shelves and helped about 40 customers a day with returns',
  'number changed': 'Stocked shelves and helped about 50 customers a day with returns',
  'number dropped': 'Stocked shelves and helped customers with returns each day',
  'number word added': 'Stocked shelves for three years and helped about 40 customers a day with returns',
  'new tool': 'Stocked shelves in SAP and helped about 40 customers a day with returns',
  'new employer': 'Stocked shelves at Walmart and helped about 40 customers a day with returns',
  'new title': 'As lead, stocked shelves and helped about 40 customers a day with returns',
  'new result': 'Stocked shelves and helped about 40 customers a day with returns, improving satisfaction',
  'new purpose': 'Stocked shelves to ensure availability and helped about 40 customers a day with returns',
  'hedge dropped': 'Stocked shelves and helped 40 customers a day with returns',
  'help dropped': 'Stocked shelves and served about 40 customers a day with returns',
  'percent added': 'Stocked shelves and helped about 40% customers a day with returns',
  'same line': L + '.',
  'still weak': 'Responsible for shelves, stocking, and helping about 40 customers a day with returns',
})) ok(G.problem(L, after) !== '', 'refuses ' + name);
ok(/sole credit/.test(G.problem('Worked with the design team on weekly store signs', 'Made weekly design team store signs')), 'shared work stays shared');
ok(G.problem('Responsible for a team of 6 cashiers on weekends', 'Managed a team of 6 cashiers on weekends') === '', 'responsible for a team may become managed');
ok(/new word: managed/.test(G.problem('Worked in a team of 6 cashiers on weekends', 'Managed a team of 6 cashiers on weekends')), 'worked in a team never becomes managed');

// ---- which lines are offered
for (const s of samples) for (const l of G.findWeakLines(s.resume)) {
  ok(s.resume.replace(/\s+/g, ' ').includes(l.text), s.id + ': the line is in the resume word for word');
  ok(!/@|555|University|College|School|GPA|Bachelor/.test(l.text), s.id + ': never a contact or school line');
}
ok(G.findWeakLines(by('student')).length === 0 && G.promptFor(by('student')) === '', 'student without jobs: no line, no call');
ok(G.findWeakLines(by('strong')).length === 0, 'strong resume: lines that already open well are left alone');
ok(/new devices in the store$/.test(G.findWeakLines(by('retail-pdf'))[0].text), 'a wrapped PDF line is read whole');
ok(G.findWeakLines(by('no-bullets')).length === 2, 'Word text without bullet marks still works');
ok(G.findWeakLines('Experience\n- Responsible for renewing software licenses for the college').length === 1, 'licenses and college at work are not school lines');
ok(G.findWeakLines('Education\n- Responsible for a college project on licenses').length === 0, 'nothing from Education');
ok(G.findWeakLines('').length === 0 && G.findWeakLines(null).length === 0, 'empty text');

// ---- choosing
const w = by('warehouse'), first = G.findWeakLines(w)[0].text;
const pick = (o) => G.choose(w, o);
ok(pick([{ line: 1, after: 'Loaded and unloaded trucks and picked orders with an RF scanner', why: 'It starts with what you did. How many orders per shift?' }]).before === first, 'before comes from the resume, not the model');
ok(pick([{ line: 1, after: 'Loaded and unloaded trucks \u2014 picked orders with an RF scanner', why: 'Stronger \u2014 clear. How many?' }]) && !/[\u2013\u2014]/.test(JSON.stringify(pick([{ line: 1, after: 'Loaded and unloaded trucks \u2014 picked orders with an RF scanner', why: 'Stronger \u2014 clear. How many?' }]))), 'no long dashes');
ok(!/\d/.test(pick([{ line: 1, after: 'Loaded and unloaded trucks and picked orders with an RF scanner', why: 'Teams like this do 200 orders.' }]).why), 'why never states a number');
ok(/Add it if you know it\.$/.test(pick([{ line: 1, after: 'Loaded and unloaded trucks and picked orders with an RF scanner' }]).why), 'no why: a plain one is used');
for (const why of ['You put the cleanup result first.', 'You lead with the work. How many orders?', 'Now you start with a verb.', "You've cut the filler."]) ok(!/\byou (?:put|lead|start|now)|you've/i.test(pick([{ line: 1, after: 'Loaded and unloaded trucks and picked orders with an RF scanner', why }]).why), 'why never credits the person: ' + why);
for (const junk of [undefined, null, 'nope', '{"fix_options":', [], [{}], [null], [{ line: 99, after: 'x' }], [{ line: 1 }], [{ line: 1, after: 5 }]]) ok(pick(junk) === null, 'junk answer gives no fix');
ok(G.choose(w, '```json\n{"fix_options":[{"line":1,"after":"Loaded and unloaded trucks and picked orders with an RF scanner","why":"Clear."}]}\n```</final>'), 'fenced or tailed JSON is read');

// ---- the date (today is fixed to 12-28-2026, late evening in US Central, already the 29th in UTC)
const now = new Date('2026-12-29T03:00:00Z');
ok(/December 28, 2026/.test(G.dateRule(now)), 'full date, US Central');
const R = 'Aide, Oak Home   May 2026 - Nov 2026\n- Fed residents';
for (const t of ['The May 2026 - Nov 2026 job has not concluded as of the current date.', 'Role dated May 2026 to Nov 2026 is listed as finished but is still ongoing.', 'End date is in the future. Fix the dates of your latest job.', 'Dates 05/2026 - 11/2026 are impossible.', 'The job ending December 2026 is not yet finished.']) ok(G.wrongAboutDate(t, R, now), 'dropped: ' + t);
ok(G.wrongAboutDate('Current role date needs clarification. “January 2020 - Present” indicates current employment; verify it is accurate.', R, now), 'dropped: a doubt about Present');
ok(!G.wrongAboutDate('Clarify tense. “Lead a squad” is present tense while other bullets describe completed work.', R, now), 'kept: a note about tense');
ok(G.textCheck(by('student')).score === 100, 'a student without a job still has standard headings');
for (const t of ['The job ending March 2027 is in the future.', 'Your last job ended in Nov 2026; add what you do now.', 'No numbers. Say how many residents you fed.', 'Add Expected before the date. Surgical Technology May 2028 is in the future.', 'Work on future goals is not described.']) ok(!G.wrongAboutDate(t, R, now), 'kept: ' + t);
ok(!G.wrongAboutDate('A date is in the future.', 'Aide May 2026 - Feb 2027', now), 'kept when the resume really has a future date');

// ---- a job posting, and real resumes that must never be refused
const posting = 'Registered Nurse, Med Surg\nTulsa, OK\nAbout the role\nWe are looking for a nurse to join our team. You will care for 5 patients a shift.\nRequirements:\n- Active RN license required\n- 1 year of experience preferred\nBenefits: health insurance, 401(k)\nApply now. We are an equal opportunity employer.';
ok(G.looksLikePosting(posting), 'posting found');
const odd = ['john smith. i need a job. worked at mcdonalds 2 years, cashier, also mowing. call 918 555 0100', 'Maria\nCNA\nSunrise Home 2019-2023\nfed and bathed residents',
  'Recruiter, Acme, 2020 - Present\n- Wrote job descriptions: "We are looking for..." and "Apply now"\n- Told candidates must have a license; explained health insurance, equal opportunity rules\nsam@example.com'];
for (const t of samples.filter((x) => x.id !== 'posting').map((x) => x.resume).concat(odd)) ok(G.checkGrade({ score: 40, issues: [], document_type: 'job_posting' }, t).score === 40, 'a resume is graded even if the model calls it a posting: ' + t.slice(0, 30));
ok(G.checkGrade({ score: 40, issues: [], document_type: 'resume' }, posting).score === 40, 'the model must agree before anything is refused');
const no = G.checkGrade({ score: 22, issues: [], document_type: 'job_posting' }, posting);
ok(no.not_resume === 'job_posting' && !('score' in no), 'posting: no score');

// ---- no layout claims; the text check says what it looked at
const cg = G.checkGrade({ score: 60, summary: 'Clean two-column layout.', strengths: ['Good fonts', 'Clear titles'], issues: [{ title: 'Two-column layout', description: 'x' }, { title: 'No numbers', description: 'Say how many tables you served.' }], ats_compatibility: { score: 78, notes: 'No tables.' } }, w, now);
ok(cg.summary === '' && cg.strengths.length === 1 && cg.issues.length === 1 && /tables you served/.test(cg.issues[0].description), 'layout claims dropped, the waiter keeps his tables');
ok(cg.ats_compatibility.score === 100 && /not the layout/.test(cg.ats_compatibility.notes), 'text check, full marks');
ok(G.textCheck(odd[0]).score <= 50, 'a bare note is not vouched for: ' + JSON.stringify(G.textCheck(odd[0])));

// ---- inside the grade branch (kept out of this public repo, so its path is given)
const run = async (src, resume, second) => {
  const calls = [];
  const gpt = async (s, u) => { calls.push(u); if (s !== G.SYSTEM) return '{"score":50,"issues":[]}'; return second(); };
  const f = new (async () => {}).constructor('mode', 'body', 'gptMini', '$getWorkflowStaticData', '$', 'opsClientIp', 'GradeFix', G.patchBranch(src));
  return { calls, out: (await f.call({}, 'grade', { resume }, gpt, () => ({}), () => ({ first: () => ({ json: { headers: {} } }) }), () => 'x', G))[0].json };
};
const answer = () => '{"fix_options":[{"line":1,"after":"Loaded and unloaded trucks and picked orders with an RF scanner","why":"Clear."}]}';
if (!process.argv[2]) console.log('skipped: the grade branch itself (give its path)');
for (const src of process.argv[2] ? [readFileSync(process.argv[2], 'utf8').replace(/\r\n/g, '\n')] : []) {
  let r = await run(src, w, answer);
  ok(r.out.score === 50 && r.out.ats_compatibility.score === 100 && r.out.fix.before === first && r.calls.length === 2, 'grade plus fix, two calls');
  r = await run(src, by('student'), answer);
  ok(r.out.score === 50 && !('fix' in r.out) && r.calls.length === 1, 'no weak line: one call, no field');
  r = await run(src, w, () => { throw new Error('down'); });
  ok(r.out.score === 50 && !('fix' in r.out), 'second call fails: the grade still goes out');
  const t = Date.now();
  r = await run(src, w, () => new Promise((d) => setTimeout(d, 6000, answer())));
  ok(r.out.score === 50 && !('fix' in r.out) && Date.now() - t < 3500, 'slow second call: the grade waits 3 seconds at most');
}
let threw = false; try { G.patchBranch('something else'); } catch { threw = true; } ok(threw, 'a changed branch is refused');
console.log(fail ? fail + ' FAILED' : 'grade fix: all pass'); process.exit(fail ? 1 : 0);
