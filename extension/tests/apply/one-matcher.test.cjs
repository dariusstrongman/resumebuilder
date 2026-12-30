// There is one question matcher (answers.js), and every system asks it. This puts all 3,592 labelled questions and trick questions through that one
// door, the way the panel and Autopilot do, for three invented people. No answer may be wrong. Then the promises about private answers.
//   node one-matcher.test.cjs [--wrong]
const fs = require('fs'), path = require('path'), vm = require('vm');
const { APPLY, files } = require('./engine.cjs'), people = require('./questions/people.cjs');
for (const name of ['person.js', 'questions-data.js', 'questions.js', 'work-wordings.js', 'answers.js']) vm.runInThisContext(fs.readFileSync(path.join(APPLY, name), 'utf8'), { filename: name });
const t = require('./tally.cjs')('one matcher');
const plain = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9$ ]+/g, ' ').replace(/\s+/g, ' ').trim(), digits = (text) => String(text).replace(/,/g, '').match(/\d+/)?.[0];
// the switches of the settings page: allowed to work, needs a sponsor (now or later)
const factsOf = ({ saved }) => ({ ...saved, authorized: saved.workUS, sponsor: { never: 'no', later: 'yes', now: 'yes' }[saved.sponsor] || 'ask', texts: saved.sms });
const itemOf = ({ q, opts, type }) => ({ ask: q, kind: opts?.length ? 'own' : type === 'long' ? 'long' : 'text', many: type === 'many', options: opts?.length ? opts : undefined, el: { type }, section: '', pledge: false });
// what goes in, or null
function say(match, item) {
  const want = match(item);
  if (!want || want.resolve && !want.resolve(item.options || [])) return null;
  if (!item.options) return want.text ? { text: want.text } : null;
  const pick = item.options.flatMap((option, i) => want.test(option) ? [i] : []);
  return pick.length === 1 ? { pick } : null;   // two that fit: the engine leaves it
}
function same(got, key, item) {
  if (item.opts?.length) return key?.all ? key.all.length === 1 && key.all[0] === got.pick[0] : [key].flat().includes(got.pick[0]);
  const said = plain(got.text), want = plain(key);
  if (key === 'Y' || key === 'N') return said === (key === 'Y' ? 'yes' : 'no');
  if (/right away|immediate|now/.test(want) && said === 'right away') return true;
  if (/two weeks|2 weeks|30 days|one month/.test(want)) return /two weeks|2 weeks/.test(want) ? /^two weeks/.test(said) : /^30 days/.test(said);
  if (item.topic === 'pay') return digits(key) === digits(got.text) && /hour/.test(want) === /hour/.test(said);
  return want === said || want.includes(said) || said.includes(want) || want === 'none' && said === 'right away';
}
const rows = {}, wrong = [];
// twice: with the older switches, and with the setup's own words (never, later, now) for a job that is known to be in the US
for (const [facts_, country] of [[factsOf, ''], [({ saved }) => ({ ...saved, texts: saved.sms }), 'US']]) for (const set of ['work', 'held', 'fresh', 'last', 'third', 'nasty']) for (const item of JSON.parse(fs.readFileSync(path.join(__dirname, 'questions', set + '.json')))) people.forEach((person, who) => {
  const { at } = person, got = say(applyAnswers.maker({ facts: facts_(person), here: at.here, company: at.company, country, state: at.state, city: at.city }), itemOf(item)), key = (item.fixed?.a || item.a)[who];
  const row = rows[set] ||= { right: 0, empty: 0, left: 0, wrong: 0 };
  if (country && got && key === null && /\b(countr(y|ies)|location|region|located|here)\b|\bTFD\b/i.test(item.q)) return;   // the key was written for a job whose country nobody knew
  const kind = got ? key !== null && same(got, key, item) ? 'right' : 'wrong' : key === null ? 'left' : 'empty';
  row[kind]++;
  if (kind === 'wrong') wrong.push(`${set} ${item.id} ${item.topic} ${person.name} key ${JSON.stringify(key)} got ${JSON.stringify(got)} | ${item.q.slice(0, 200)} ${JSON.stringify((item.opts || []).slice(0, 6))}`);
});
console.table(rows);
if (process.argv.includes('--wrong')) console.log(wrong.join('\n'));
for (const set of Object.keys(rows)) t(rows[set].wrong === 0, `${set}: nothing wrong`, wrong.filter((each) => each.startsWith(set + ' ')).slice(0, 4));

// ---- promises ----
const YN = ['Yes', 'No'], one = (ask, how = {}, more = {}, items) => { const item = { ask, kind: 'own', options: YN, el: {}, section: '', ...more }; const match = applyAnswers.maker({ company: 'Harbor Co', country: 'US', state: 'WA', city: 'Tacoma', ...how }), want = match(item, items || [item]); if (!want || want.resolve && !want.resolve(item.options || [])) return ''; return item.options ? item.options.filter((option) => want.test(option)).join() : want.text; };
const facts = { authorized: 'yes', sponsor: 'no' }, NEED = 'Do you now or will you in the future require sponsorship?';
t(one(NEED, { facts }) === 'No' && one(NEED, { facts: { sponsor: 'yes' } }) === 'Yes', 'sponsorship, from the checked list');
const LEGAL = 'Are you legally authorized to work in the United States?', ANY = 'Are you currently legally authorized to work in the United States for any employer?';
const three = (facts) => [LEGAL, ANY, NEED].map((ask) => one(ask, { facts }) || 'ask').join();
t(three({ workUS: 'yes', anyEmployer: 'one', sponsor: 'now' }) === 'Yes,No,Yes', 'a visa tied to one employer: each question from its own part', three({ workUS: 'yes', anyEmployer: 'one', sponsor: 'now' }));
t(three({ workUS: 'yes', anyEmployer: 'any', sponsor: 'later' }) === 'Yes,Yes,Yes' && three({ workUS: 'yes', anyEmployer: 'any', sponsor: 'never' }) === 'Yes,Yes,No', 'allowed for any employer, with and without a sponsor later');
t(three({ workUS: 'yes', sponsor: 'now' }) === 'Yes,ask,Yes', 'the part that was not answered is asked');
for (const odd of [{ workUS: 'no', sponsor: 'now' }, { workUS: 'no', sponsor: 'never' }, { workUS: 'no', anyEmployer: 'any', sponsor: 'later' }, { workUS: 'yes', anyEmployer: 'one', sponsor: 'never' }, { workUS: 'yes', anyEmployer: 'any', sponsor: 'now' }]) t(three(odd) === 'ask,ask,ask', 'parts that do not fit together: the person decides ' + JSON.stringify(odd), three(odd));
// written out, in whole sentences, and "never" against "today"
const OPT = { workUS: 'yes', anyEmployer: 'any', sponsor: 'later', status: 'other' }, GREEN = { workUS: 'yes', anyEmployer: 'any', sponsor: 'never', status: 'resident' }, H1B = { workUS: 'yes', anyEmployer: 'one', sponsor: 'now', status: 'other' };
t(one(LEGAL, { facts: GREEN }, { kind: 'text', options: undefined }) === 'Yes' && one(NEED, { facts: GREEN }, { kind: 'text', options: undefined }) === 'No', 'a box to write in gets the same word');
t(one('Would you require any form of Sponsorship or Visa? If Yes, please elaborate below.', { facts: GREEN }, { kind: 'text', options: undefined }) === '', 'but not for a wording that is not checked');
const FUTURE = 'Are you legally authorized to work in the United States without current or future employer sponsorship?', TODAY = 'Are you authorized to work in the United States without sponsorship?';
t([OPT, H1B, GREEN].map((facts) => one(FUTURE, { facts })).join() === 'No,No,Yes' && one(TODAY, { facts: OPT }) === '', 'never needing a sponsor is another question than today');
const ELIGIBLE = { options: ['I am eligible to work for any employer in the United States without sponsorship.', 'My current employer is sponsoring my visa.', 'I am not currently eligible and require sponsorship of a visa.'] };
t(one('Please indicate your eligibility to work in the United States.', { facts: GREEN }, ELIGIBLE) === ELIGIBLE.options[0] && one('Please indicate your eligibility to work in the United States.', { facts: H1B }, ELIGIBLE) === ELIGIBLE.options[1] && one('Please indicate your eligibility to work in the United States.', { facts: OPT }, ELIGIBLE) === '', 'whole sentences: only when exactly one is true', one('Please indicate your eligibility to work in the United States.', { facts: H1B }, ELIGIBLE));
t(one('Please indicate your eligibility to work in the United States.', { facts: GREEN }, { options: [...ELIGIBLE.options, 'I would rather explain.'] }) === '', 'one sentence we do not know, and the question is the person\'s');
t(one('Please indicate your eligibility to work in Canada.', { facts: GREEN }, ELIGIBLE) === '', 'never for another country');
t(one('If hired, would you have a reliable means of transportation to and from work?', { facts: { transport: 'other' } }) === 'Yes' && one('Do you have reliable transportation if we send you to clients?', { facts: { transport: 'other' } }) === '', '"If hired" changes nothing, another "if" does');
t(one(NEED, { facts, country: '' }) === '', 'without the country of the job it is left');
t(one('Are you authorized to work in the United States without sponsorship?', { facts: { authorized: 'yes', sponsor: 'yes' } }) === '', 'needs a sponsor now or later: we don\'t know if they can work without one today');
t(one('Are you in need of any form of visa sponsorship from us?', { facts: { ...facts, workUS: 'yes' } }) === '', 'a wording that is not on the list is left, though a rule might know it');
// ---- differently worded, turned round, two at once (byRule) ----
const says = (facts, ...asks) => asks.map((ask) => one(ask, { facts }) || 'ask').join();
const TURNS = ['Can you work without sponsorship?', 'Do you require immigration assistance?', 'Will you need visa sponsorship from an employer in the future?', 'Are you able to work in the United States without sponsorship now or in the future?'];
t(says(GREEN, ...TURNS) === 'Yes,No,No,Yes', 'opposite questions, opposite answers: needs no sponsor', says(GREEN, ...TURNS));
t(says(H1B, TURNS[0], TURNS[1]) === 'ask,Yes' && says(OPT, ...TURNS) === 'ask,ask,Yes,No', 'needs one now, needs one later', [says(H1B, ...TURNS), says(OPT, ...TURNS)]);
for (const ask of ['Are you not authorized to work without sponsorship?', 'Do you not require sponsorship?', "Don't you need sponsorship?", 'Is it true that you do not need sponsorship?', 'Will you be unable to work without sponsorship?', 'Are you ineligible to work in the United States?', 'Have you never needed visa sponsorship?']) t([GREEN, OPT, H1B].every((facts) => says(facts, ask) === 'ask'), 'a "not" in it is asked: ' + ask);
for (const ask of ['Are you authorized to work in the US and will you require sponsorship?', 'Do you need sponsorship? If so, which visa?', 'Are you authorized to work in the United States, or do you require sponsorship?', 'Are you legally authorized to work in the United States and do you have a car?']) t([GREEN, OPT, H1B].every((facts) => says(facts, ask) === 'ask'), 'two questions in one are asked: ' + ask);
const PERMIT = { workUS: 'yes', anyEmployer: 'any', sponsor: 'never' };
for (const ask of ['Are you a U.S. citizen?', 'Are you a US citizen or authorized to work in the United States?', 'Are you a citizen or permanent resident of the United States?', 'Are you a U.S. person as defined by ITAR?', 'What is your citizenship status?']) t(says(PERMIT, ask) === 'ask', 'citizenship is never concluded from a permit: ' + ask);
t(says({ ...PERMIT, status: 'other' }, 'Will you need a visa to work in the United States?') === 'ask', 'a visa and a sponsor are not the same');
t(one('Can you work without sponsorship?', { facts: GREEN, country: 'Canada' }) === '' && one('Are you legally authorized to work in the United States or Canada?', { facts: GREEN }) === '', 'nor for another country');
for (const ask of ['Are you authorized to work in the country in which this job is located?', 'Do you require sponsorship to work in this location?']) t(says(GREEN, ask) === 'ask', 'a country that is not named is asked: ' + ask);
t(says({ workUS: 'yes', anyEmployer: 'one', sponsor: 'now' }, 'Are you authorized to work in the United States for any employer?') === 'No' && says({ workUS: 'yes', sponsor: 'now' }, 'Are you authorized to work in the United States for any employer?') === 'ask', 'any employer is a question of its own');
t(says({ contactBoss: 'no', employed: 'yes' }, 'May we contact your current employer?', 'Do you authorize us to contact your current employer regarding your employment?', 'Would you mind if we contact your current employer?', 'May we contact your previous employer?') === 'No,No,ask,ask', 'the company they work for now');
t(says({ shifts: ['days', 'weekends', 'overtime'] }, 'Can you work overtime?', 'Are you available to work on Saturdays?', 'Can you work weekends?', 'Can you work nights?') === 'Yes,Yes,Yes,No' && says({ shifts: ['days'] }, 'Can you work overtime?', 'Are you available to work on Saturdays?') === 'No,ask', 'overtime and weekends');
t(one('Do you need a visa?', { given: [{ ask: 'Can you work without a visa?', answer: 'Yes' }] }) === '', 'an answer to the opposite question is no answer');
t(one('Do you need a visa?', { given: [{ ask: 'Do you need a visa?', answer: 'No' }] }) === 'No', 'the same question word for word is');
t(one('Do you need a visa (e.g. H-1B)?', { given: [{ ask: 'Do you need a visa?', answer: 'No' }] }) === '', 'an example in brackets makes it another question');
t(one('Do you need a visa?', { given: [{ ask: 'Do you need a visa?', answer: 'No' }, { ask: 'Do you need a visa?', answer: 'Yes' }] }) === '', 'two saved answers that differ: ask');
t(one('I certify that this is true', { given: [{ ask: 'I certify that this is true', answer: 'Yes' }] }) === '' && one('I agree to the terms', { given: [{ ask: 'I agree to the terms', answer: 'Yes' }] }) === '', 'a promise is never repeated');
const twice = { ask: 'Do you drive?', kind: 'own', options: YN };
t(one('Do you drive?', { given: [{ ask: 'Do you drive?', answer: 'Yes' }] }, {}, [twice, { ...twice }]) === '', 'the same words in two places: ask');
t(one("Do you have a valid driver's license?", { facts: { driver: 'yes' } }) === 'Yes' && one("Do you have a valid driver's license?", { facts: { driver: 'ask' } }) === '' && one("Do you have a valid driver's license?") === '', 'a setting answers, "ask me" and nothing do not');
t(one("Do you have a valid driver's license?", { facts: { driver: 'yes' } }, { others: true }) === '', "somebody else's license is not asked of us");
t(one('Do you have a car and a valid driver\'s license?', { facts: { driver: 'yes', transport: 'no' } }) === '', 'no way to work does not say there is no car');
t(one(NEED, { facts }, { options: ['Yes', 'No', 'No, but I will need it later'] }) === '' && one('Are you legally authorized to work in the United States?', { facts }, { options: ['Yes', 'Yes, with sponsorship', 'No'] }) === '', 'a choice that says more than yes or no: the person');
t(one('Were you referred by anyone? (optional)', { facts: { referred: 'no' } }, { others: true }) === 'No', 'the word "referred" does not make it somebody else\'s question');
t(one('Have you ever worked for Harbor Co?', { here: { worked: 'never' } }) === 'No' && one('Have you ever worked for Harbor Co?', { facts: { worked: 'never' } }) === '', 'what changes with each company is only taken from this application');
t(one('How did you hear about this job?', { here: { heard: 'Handshake' } }, { options: ['Indeed', 'LinkedIn', 'Other'] }) === '', '"Other" is never our guess');

// ---- one door ----
const read = (name) => fs.readFileSync(path.join(APPLY, name), 'utf8'), all = fs.readdirSync(APPLY).filter((name) => name.endsWith('.js')).concat(fs.readdirSync(APPLY + '/sites').map((name) => 'sites/' + name));
t(all.filter((name) => /applyQuestions\.(answer|classify)|applyWorkWordings/.test(read(name))).sort().join() === 'answers.js,questions.js,work-wordings.js' || all.filter((name) => /applyQuestions\.(answer|classify)|applyWorkWordings/.test(read(name))).sort().join() === 'answers.js,work-wordings.js', 'only answers.js reads the rules and the checked list', all.filter((name) => /applyQuestions\.(answer|classify)|applyWorkWordings/.test(read(name))));
t(fs.readdirSync(APPLY + '/sites').every((name) => !/\.answers\b|saved\.(answers|given)/.test(read('sites/' + name))), 'no system reads saved answers by itself');
for (const id of fs.readdirSync(APPLY + '/sites').map((name) => name.slice(0, -3))) t(files(id).includes('answers.js') && files(id).includes(`sites/${id}.js`), `${id} gets the matcher with its own file`);
t.end();
