// The rules for help with their own words. No AI call, no key, no server: node apply-runner/test/drafts.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import { approve, better, blanks, holds, mayHelp, noAi, problems, SWITCH, waits, write } from '../src/drafts.mjs';
const apply = new URL('../../extension/src-apply/apply/', import.meta.url);
for (const name of ['person.js', 'questions-data.js', 'questions.js']) vm.runInThisContext(fs.readFileSync(new URL(name, apply), 'utf8'));
const { invented } = globalThis.applyQuestions;
let good = 0, bad = 0; const ok = (yes, name, more = '') => { if (yes) good++; else { bad++; console.log('  FAIL', name, more); } };
const ON = { on: true }, WHY = { ask: 'Why do you want to work here?', group: 'words', input: 'long' }, BOX = { ask: 'What is your availability?', group: 'facts', input: 'text' };
const ME = { resume: 'Forklift operator at Bay Foods, 2021 to 2024. Loaded 40 trucks a week with 0 injuries. Customer service at Green Market.', answers: [], post: 'Harbor Co hires a warehouse worker in Tacoma. 12 people on the team.' }, JOBS = [{ title: 'Forklift Operator', company: 'Bay Foods', lines: ['Loaded 40 trucks a week with 0 injuries'] }];

ok(SWITCH.drafts === false && !mayHelp(WHY).ok && better('im available 24/7', BOX) === null, 'switched off: no draft and no wording');
// no AI wanted
for (const text of ['Please do not use AI to answer.', 'Applications written with ChatGPT will be rejected.', 'Use of AI tools is prohibited.', 'Answer without AI.', "Don\u2019t use generative AI."]) ok(noAi(text) && !mayHelp(WHY, { ...ON, form: text }).ok && !mayHelp(WHY, { ...ON, post: text }).ok, 'no AI: ' + text);
for (const text of ['We build AI tools for hospitals.', 'Experience with AI is a plus.', 'You will train our AI models.', 'Our team maintains a shared mailbox.']) ok(!noAi(text), 'only talks about AI: ' + text);
for (const ask of ['Please sign here', 'Do you have a disability?', 'Explain any conviction', 'Will you need a visa? Explain', 'What are your salary expectations?', 'Why were you fired?']) ok(!mayHelp({ ...WHY, ask }, ON).ok, 'never here: ' + ask);
// the draft
const first = write({ ...WHY, company: 'Harbor Co', jobs: JOBS });
ok(blanks(first).length === 1 && first.includes('Loaded 40 trucks a week with 0 injuries') && !problems(first, ME, invented).length, 'their own line and a blank for the reason', first);
ok(blanks(write({ ...WHY, jobs: [] })).length === 2, 'no resume: only blanks');
ok(problems('I loaded 55 trucks a week.', ME, invented).length && problems('I led 12 people.', ME, invented).length, 'an invented number, or a number of the job post, is found');
ok(problems('I worked at Costco.', ME, invented).length && problems('I am passionate about warehouses.', ME, invented).length, 'an invented name or feeling is found');
ok(!problems('I love early shifts.', { ...ME, answers: [{ ask: 'x', answer: 'I love early shifts' }] }, invented).length, 'a feeling they told us is theirs');
ok(problems('I leveraged forklifts \u2014 daily.', ME, invented).length >= 2, 'machine words are found');
// the yes
ok(approve({ ask: WHY.ask, company: 'Harbor Co', text: first }).error === 'blanks', 'a blank can not be approved');
const text = 'It is close to home. I loaded 40 trucks a week.', yes = approve({ ask: WHY.ask, company: 'Harbor Co', text });
ok(holds(yes, { ask: WHY.ask, company: 'harbor co', text }) && !holds(yes, { ask: WHY.ask, company: 'Pier Co', text }) && !holds(yes, { ask: WHY.ask, company: 'Harbor Co', text: text + ' ' }) && !holds(yes, { ask: 'Why us?', company: 'Harbor Co', text }), 'one yes: this text, this question, this company');
ok(waits([{ ask: WHY.ask, company: 'Harbor Co', text }], []).length === 1 && !waits([{ ask: WHY.ask, company: 'Harbor Co', text }], [yes]).length, 'Autopilot waits for the yes');
// the better wording
const same = (typed, item = WHY) => better(typed, item, ON)?.after || '';
const PAIRS = [['im available 24/7', 'I have open availability, including nights and weekends.', BOX], ['any shift', 'I can work any shift.', BOX], ['2 weeks', "I can start after two weeks' notice.", { ...BOX, ask: 'When can you start?' }], ['asap', 'I can start right away.', { ...BOX, ask: 'When can you start?' }],
  ['mon-fri after 3pm', 'Monday to Friday after 3pm.', BOX], ['i dont have a car but i live close', "I don't have a car but I live close."], ['worked w/ my uncle doing roofs for 3 yrs', 'Worked with my uncle doing roofs for 3 years.'], ['i was a manger at a pizza place', 'I was a manager at a pizza place.'],
  ['cuz its close to home and i need more hours', "Because it's close to home and I need more hours."], ['i speak spanish and english', 'I speak Spanish and English.'], ['ive done alot of custumer service', "I've done a lot of customer service."], ['i wanna learn a trade', 'I want to learn a trade.']];
for (const [typed, after, item] of PAIRS) ok(same(typed, item) === after, typed, same(typed, item));
for (const typed of ['yes', 'No', 'N/A', '45', '$25', '06/01/2027', 'a@b.co', 'Close to home.', 'I like working with my hands.']) ok(!same(typed), 'nothing offered: ' + typed, same(typed));
ok(!same('2 weeks', BOX).includes('start') && !same('im free 24/7', { ...BOX, ask: 'Why are you a good fit?' }).includes('nights'), 'a whole answer only where that is asked');
ok(!better('i hurt my back', { ...BOX, ask: 'Describe any medical condition' }, ON) && !better('im available 24/7', BOX, { ...ON, form: 'Do not use AI.' }), 'not for health, not where AI is not wanted');
if (process.argv.includes('--show')) for (const [typed, , item] of PAIRS) console.log(`${typed} -> ${same(typed, item)}`);
console.log(`drafts: ${good} good, ${bad} bad`); process.exitCode = bad ? 1 : 0;
