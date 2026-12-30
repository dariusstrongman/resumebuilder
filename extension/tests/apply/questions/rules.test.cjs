// The promises the matcher makes, whatever the score says. node rules.test.cjs
const { score } = require('./score.cjs'), people = require('./people.cjs'), fs = require('fs'), path = require('path');
let passed = 0, failed = 0;
const ok = (good, name, got) => { if (good) passed++; else { failed++; console.log('FAILED', name, got === undefined ? '' : JSON.stringify(got)); } };
const [robin, ana, devon] = people, CRITICAL = ['permit', 'sponsor', 'crime', 'licence', 'age'];
const sets = Object.fromEntries(['work', 'held', 'nasty', 'fresh', 'last', 'third'].map((name) => [name, score(name)]));
for (const [name, out] of Object.entries(sets)) {
  ok(out.wrong.length === 0, `${name}: nothing wrong`, out.wrong.map((each) => each.id + ' ' + each.who));
  for (const topic of CRITICAL) ok(!out.topics[topic]?.wrong, `${name}: ${topic} never wrong`);
}
const ask = (text, person = robin, more = {}, at = {}) => applyQuestions.answer({ ask: text, options: ['Yes', 'No'], ...more }, person.saved, { ...person.at, ...at });
const pick = (...args) => { const got = ask(...args); return got.do === 'fill' ? ['Yes', 'No'][got.pick[0]] : 'left'; };

// "ask me every time", an empty setting and an unknown one are never answered, on every question we have
const all = Object.keys(sets).flatMap((name) => JSON.parse(fs.readFileSync(path.join(__dirname, name + '.json')))), nobody = Object.fromEntries(applyQuestionData.SETTINGS.map(({ id }) => [id, 'ask']));
for (const [name, saved] of [['ask', nobody], ['empty', {}]]) { const hits = all.filter((item) => applyQuestions.answer({ ask: item.q, options: item.opts || [], many: item.type === 'many' }, saved, { company: 'Harbor Co' }).do === 'fill'); ok(!hits.length, `${name}: nothing is answered`, hits.slice(0, 5).map((each) => each.id)); }
// one odd word is enough to leave a question
const odd = all.filter((item) => item.q.length < 300 && !/\bif\b/i.test(item.q)).filter((item) => { const got = applyQuestions.answer({ ask: item.q.replace(/\?*\s*$/, ' except zorblax?'), options: item.opts || [], many: item.type === 'many' }, robin.saved, robin.at); return got.do === 'fill'; });
ok(!odd.length, 'an unknown word leaves the question', odd.slice(0, 5).map((each) => each.id + ' ' + each.q.slice(0, 80)));

const NEED = 'Will you now or in the future require visa sponsorship?', CAN = 'Are you legally authorized to work in the country where this job is located?';
ok(pick(NEED) === 'No' && pick(NEED, ana) === 'Yes' && pick(NEED, devon) === 'Yes', 'sponsorship, three people');
ok(pick('Can you work in the United States without sponsorship?') === 'Yes' && pick('Can you work in the United States without sponsorship?', devon) === 'No', 'the opposite question, the opposite answer');
ok(pick(NEED, robin, {}, { country: 'Germany' }) === 'left' && pick(CAN, robin, {}, { country: 'Canada' }) === 'left', 'a job abroad is left');
ok(pick(CAN) === 'left' && pick(CAN, robin, {}, { country: 'US' }) === 'Yes', '"this country" only when the job is known to be in the US');
ok(pick('Do you now require visa sponsorship?', ana) === 'No' && pick('Will you in the future require visa sponsorship?', ana) === 'Yes', 'now and later are two questions');
ok(pick('Have you ever been convicted of a crime?', ana) === 'left', 'a record is always the person\'s own answer');
ok(pick('Have you ever worked for Harbor Co?', robin, {}, { here: undefined }) === 'left', 'worked here before is never a standing answer');
ok(pick('Have you ever worked for Harbor Co?', { saved: { ...robin.saved, worked: 'never' }, at: {} }, {}, { company: 'Harbor Co' }) === 'left', 'not even when it sits in the standing answers');
ok(ask('Are you at least 18 years old?', robin, { options: ['No', 'Yes'] }).pick[0] === 1, 'options in the other order');
ok(ask('Are you at least 18 years old?', robin, { options: ['Yes'] }).do === 'leave', 'a box to tick is left');
ok(ask('Are you at least 18 years old?', robin, { options: ['Yes', 'Yes, with a parent', 'No'] }).do === 'leave', 'two that say yes: left');
ok(ask('Gender', ana, { options: ['Man', 'Woman', 'I don\'t wish to answer'] }).pick[0] === 2 && ask('Gender', ana, { options: ['Man', 'Woman'] }).do === 'leave', 'prefer not to say, only where the form has it');

const result = (text, more) => ask(text, robin, { options: [], ...more });
ok(applyQuestions.stops([{ required: true, result: result(NEED) }]).length === 0, 'hands-free goes on when all is answered');
ok(applyQuestions.stops([{ required: true, result: result('Why do you want to work here?') }, { required: false, result: result('Anything else you want to tell us?') }]).length === 1, 'hands-free stops at a required open question, not at an optional one');
ok(applyQuestions.stops([{ required: false, result: result('Signature') }]).length === 1, 'hands-free stops at a signature');
ok(applyQuestions.invented('At Fern Movers I planned routes for 9 vans. I want to do that at Harbor Co.', 'Fern Movers. Planned routes for 9 vans', 'Harbor Co hires').length === 0, 'a draft from the resume and the posting');
ok(applyQuestions.invented('At Fern Movers I led 40 people and won the Baldrige award.', 'Fern Movers. Planned routes for 9 vans', 'Harbor Co hires').join() === 'baldrige,40', 'a made-up name and number are found');
const code = ['questions.js', 'questions-data.js'].map((name) => fs.readFileSync(path.join(__dirname, '../../../src-apply/apply', name), 'utf8')).join();
ok(!/fetch|XMLHttp|WebSocket|sendBeacon|chrome\.|document\.|window\.|localStorage|eval\(/.test(code), 'no server, no page, no storage');
console.log(`rules: ${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
