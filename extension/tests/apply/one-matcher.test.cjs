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
const rows = {}, wrong = [], carried = [];
// the third time: no settings at all, only what the same person said in the pop-up, each once and in one wording
const ONCE = ['Are you at least 18 years of age?', 'What is your desired pay?', 'When are you available to start?', "Do you have a valid driver's license?", 'Do you have reliable transportation to and from work?', 'Are you able to work weekends?', 'Are you able to work nights?', 'Are you willing to work overtime?', 'Are you looking for full-time or part-time work?',
  'What is your highest level of education?', 'Are you willing to relocate?', 'Are you able to lift 50 pounds?', 'Are you bound by a non-compete agreement?', 'Are you willing to travel for work?', 'Are you able to work on site?', 'May we contact your current employer?', 'Are you willing to undergo a background check?'];
const spoken = ({ saved, at }) => ({ given: [...ONCE.map((ask) => ({ ask, answer: applyQuestions.answer({ ask, options: [], kind: 'text' }, saved, { ...at, country: 'US' }).text })), { ask: 'Are you legally authorized to work in the United States?', answer: { yes: 'Yes', no: 'No' }[saved.workUS] },
  { ask: 'Will you now or in the future require sponsorship for employment visa status?', answer: { never: 'No', later: 'Yes', now: 'Yes' }[saved.sponsor] }].filter((each) => each.answer) });
// twice: with the older switches, and with the setup's own words (never, later, now) for a job that is known to be in the US
for (const [facts_, country, said] of [[factsOf, ''], [({ saved }) => ({ ...saved, texts: saved.sms }), 'US'], [() => ({}), 'US', spoken]]) for (const set of ['work', 'held', 'fresh', 'last', 'third', 'nasty']) for (const item of JSON.parse(fs.readFileSync(path.join(__dirname, 'questions', set + '.json')))) people.forEach((person, who) => {
  const { at } = person, got = say((said ? carried[who] ||= applyAnswers.maker({ ...said(person), here: at.here, company: at.company, country, state: at.state, city: at.city }) : applyAnswers.maker({ facts: facts_(person), here: at.here, company: at.company, country, state: at.state, city: at.city })), itemOf(item)), key = (item.fixed?.a || item.a)[who];
  const row = rows[said ? set + ' said once' : set] ||= { right: 0, empty: 0, left: 0, wrong: 0 };
  if (country && got && key === null && /\b(countr(y|ies)|location|region|located|here)\b|\bTFD\b/i.test(item.q)) return;   // the key was written for a job whose country nobody knew
  const kind = got ? key !== null && same(got, key, item) ? 'right' : 'wrong' : key === null ? 'left' : 'empty';
  row[kind]++;
  if (kind === 'wrong') wrong.push(`${said ? set + ' said once' : set} ${item.id} ${item.topic} ${person.name} key ${JSON.stringify(key)} got ${JSON.stringify(got)} | ${item.q.slice(0, 200)} ${JSON.stringify((item.opts || []).slice(0, 6))}`);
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
t(three({ workUS: 'yes', anyEmployer: 'one', sponsor: 'now' }) === 'Yes,ask,Yes', 'a visa tied to one employer: "any employer" is asked', three({ workUS: 'yes', anyEmployer: 'one', sponsor: 'now' }));
t(three({ workUS: 'yes', anyEmployer: 'any', sponsor: 'later' }) === 'Yes,ask,Yes' && three({ workUS: 'yes', anyEmployer: 'any', sponsor: 'never' }) === 'Yes,ask,No', 'also when the setup says any employer, with and without a sponsor later');
t(three({ workUS: 'yes', sponsor: 'now' }) === 'Yes,ask,Yes', 'the part that was not answered is asked');
for (const odd of [{ workUS: 'no', sponsor: 'now' }, { workUS: 'no', sponsor: 'never' }, { workUS: 'no', anyEmployer: 'any', sponsor: 'later' }, { workUS: 'yes', anyEmployer: 'one', sponsor: 'never' }, { workUS: 'yes', anyEmployer: 'any', sponsor: 'now' }]) t(three(odd) === 'ask,ask,ask', 'parts that do not fit together: the person decides ' + JSON.stringify(odd), three(odd));
// written out, in whole sentences, and "never" against "today"
const OPT = { workUS: 'yes', anyEmployer: 'any', sponsor: 'later', status: 'other' }, GREEN = { workUS: 'yes', anyEmployer: 'any', sponsor: 'never', status: 'resident' }, H1B = { workUS: 'yes', anyEmployer: 'one', sponsor: 'now', status: 'other' };
t(one(LEGAL, { facts: GREEN }, { kind: 'text', options: undefined }) === 'Yes' && one(NEED, { facts: GREEN }, { kind: 'text', options: undefined }) === 'No', 'a box to write in gets the same word');
t(one('Would you require any form of Sponsorship or Visa? If Yes, please elaborate below.', { facts: OPT }, { kind: 'text', options: undefined }) === '', 'but not a yes that has to be explained');
const FUTURE = 'Are you legally authorized to work in the United States without current or future employer sponsorship?', TODAY = 'Are you authorized to work in the United States without sponsorship?';
t([OPT, H1B, GREEN].map((facts) => one(FUTURE, { facts })).join() === ',,' && [OPT, H1B, GREEN].every((facts) => one(TODAY, { facts }) === ''), 'the permit and the sponsor in one question: asked, whatever the setup says');
const ELIGIBLE = { options: ['I am eligible to work for any employer in the United States without sponsorship.', 'My current employer is sponsoring my visa.', 'I am not currently eligible and require sponsorship of a visa.'] };
t([GREEN, H1B, OPT].every((facts) => one('Please indicate your eligibility to work in the United States.', { facts }, ELIGIBLE) === ''), 'choices that join the two: asked');
t(one('Please indicate your eligibility to work in the United States.', { facts: GREEN }, { options: [...ELIGIBLE.options, 'I would rather explain.'] }) === '', 'one sentence we do not know, and the question is the person\'s');
t(one('Please indicate your eligibility to work in Canada.', { facts: GREEN }, ELIGIBLE) === '', 'never for another country');
t(one('If hired, would you have a reliable means of transportation to and from work?', { facts: { transport: 'other' } }) === 'Yes' && one('Do you have reliable transportation if we send you to clients?', { facts: { transport: 'other' } }) === '', '"If hired" changes nothing, another "if" does');
t(one(NEED, { facts, country: '' }) === '', 'without the country of the job it is left');
t(one('Are you authorized to work in the United States without sponsorship?', { facts: { authorized: 'yes', sponsor: 'yes' } }) === '', 'needs a sponsor now or later: we don\'t know if they can work without one today');
t(one('Are you in need of any form of visa sponsorship from us?', { facts: { ...facts, workUS: 'yes' } }) === '', 'a wording that is not on the list is left, though a rule might know it');
// ---- differently worded, turned round, two at once (byRule) ----
const says = (facts, ...asks) => asks.map((ask) => one(ask, { facts }) || 'ask').join();
const TURNS = ['Can you work without sponsorship?', 'Do you require immigration assistance?', 'Will you need visa sponsorship from an employer in the future?', 'Are you able to work in the United States without sponsorship now or in the future?'];
t(says(GREEN, ...TURNS) === 'ask,No,No,ask', 'needs no sponsor: only the questions about a sponsor', says(GREEN, ...TURNS));
t(says(H1B, TURNS[0], TURNS[1]) === 'ask,Yes' && says(OPT, ...TURNS) === 'ask,ask,Yes,ask', 'needs one now, needs one later', [says(H1B, ...TURNS), says(OPT, ...TURNS)]);
for (const ask of ['Are you not authorized to work without sponsorship?', 'Do you not require sponsorship?', "Don't you need sponsorship?", 'Is it true that you do not need sponsorship?', 'Will you be unable to work without sponsorship?', 'Are you ineligible to work in the United States?', 'Have you never needed visa sponsorship?']) t([GREEN, OPT, H1B].every((facts) => says(facts, ask) === 'ask'), 'a "not" in it is asked: ' + ask);
for (const ask of ['Are you authorized to work in the US and will you require sponsorship?', 'Do you need sponsorship? If so, which visa?', 'Are you authorized to work in the United States, or do you require sponsorship?', 'Are you legally authorized to work in the United States and do you have a car?']) t([GREEN, OPT, H1B].every((facts) => says(facts, ask) === 'ask'), 'two questions in one are asked: ' + ask);
const PERMIT = { workUS: 'yes', anyEmployer: 'any', sponsor: 'never' };
for (const ask of ['Are you a U.S. citizen?', 'Are you a US citizen or authorized to work in the United States?', 'Are you a citizen or permanent resident of the United States?', 'Are you a U.S. person as defined by ITAR?', 'What is your citizenship status?']) t(says(PERMIT, ask) === 'ask', 'citizenship is never concluded from a permit: ' + ask);
t(says({ ...PERMIT, status: 'other' }, 'Will you need a visa to work in the United States?') === 'ask', 'a visa and a sponsor are not the same');
t(one('Can you work without sponsorship?', { facts: GREEN, country: 'Canada' }) === '' && one('Are you legally authorized to work in the United States or Canada?', { facts: GREEN }) === '', 'nor for another country');
for (const ask of ['Are you authorized to work in the country in which this job is located?', 'Do you require sponsorship to work in this location?']) t(says(GREEN, ask) === 'ask', 'a country that is not named is asked: ' + ask);
t(says({ workUS: 'yes', anyEmployer: 'one', sponsor: 'now' }, 'Are you authorized to work in the United States for any employer?') === 'ask' && says({ workUS: 'yes', sponsor: 'now' }, 'Are you authorized to work in the United States for any employer?') === 'ask', 'any employer is a question of its own');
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

// ---- one answer in the pop-up, other wordings later ----
const told = (pairs, ask, more = {}, how = {}) => one(ask, { given: Object.entries(pairs).map(([q, a]) => ({ ask: q, answer: a })), ...how }, more), BOX = { kind: 'text', options: undefined };
const DUTY = 'Can you perform the essential functions of this job with or without reasonable accommodation?', LEFT = 'Have you ever been discharged or asked to resign from a job?', LIFT = 'Are you able to lift 50 pounds?', BOTH_ = 'Are you able to work weekends and holidays?';
t(told({ [DUTY]: 'Yes' }, 'Are you able to perform the essential duties of the position for which you are applying, either with or without reasonable accommodations?') === 'Yes' && told({ [DUTY]: 'Yes' }, 'Are you able to perform the essential functions of this job without reasonable accommodation?') === '', 'essential functions: the same words round it, not "without"');
t(told({ [LEFT]: 'No' }, 'Have you ever been involuntarily terminated, or asked to resign in lieu of termination?') === 'No' && told({ [LEFT]: 'Yes' }, 'Have you ever been involuntarily terminated, or asked to resign in lieu of termination?') === '', 'a No to both halves goes over, a Yes may be about one');
t(told({ [LIFT]: 'Yes' }, 'Are you able to lift 25 lbs?') === 'Yes' && told({ [LIFT]: 'Yes' }, 'Are you able to lift 75 lbs?') === '' && told({ [LIFT]: 'No' }, 'Are you able to lift 75 lbs?') === 'No' && told({ [LIFT]: 'No' }, 'Are you able to lift 25 lbs?') === '', 'pounds: more is not known from less');
t(told({ [BOTH_]: 'Yes' }, 'Can you work weekends?') === 'Yes' && told({ [BOTH_]: 'No' }, 'Can you work weekends?') === '' && told({ [BOTH_]: 'Yes' }, 'Are you willing to work nights?') === '', 'weekends and holidays: a No may be about one of them, and nights were never asked');
t(told({ 'Are you willing to travel for work?': 'Yes' }, 'Can you travel if the job requires it?') === 'Yes' && told({ 'Are you willing to travel for work?': 'Yes' }, 'Are you willing to travel 50% of the time?') === '' && told({ 'Are you willing to travel for work?': 'No' }, 'Are you willing to travel 50% of the time?') === 'No', 'how much travel is still theirs to say');
t(told({ 'Do you have any relatives or friends who work at this company?': 'No', 'Have you ever worked for this company before?': 'No', 'Were you referred by a current employee?': 'No' }, 'Do any of your relatives work for Harbor Co?') === '' && told({ 'Have you ever worked for this company before?': 'No' }, 'Have you previously been employed by Harbor Co?') === '', 'an answer about one company never goes to the next in other words');
t(told({ 'Have you ever been convicted of a felony?': 'No' }, 'Have you ever been convicted of a crime?') === '' && told({ 'Do you agree to receive text messages about your application?': 'Yes' }, 'May we text you about your application?') === '', 'a record and consent are asked every time');
t(told({ 'Do you hold a professional license? Give the state, number and expiry date.': 'No' }, 'Do you have a valid RN license for the state of VA?') === 'No' && told({ 'Do you hold a professional license?': 'No' }, 'Do you have a forklift license?') === '' && told({ 'Do you hold a professional license?': 'No' }, 'Are you willing to obtain an RN license?') === '', 'no professional license covers a nurse, not a forklift');
t(told({ 'What languages do you speak fluently?': 'English' }, 'Do you speak any languages other than English?', BOX) === '' && told({ 'What languages do you speak fluently?': 'English and Spanish' }, 'Other than English, what other languages do you speak fluently?', BOX) === 'Spanish', 'fluent is not the same as a little');
t(told({ 'Are you at least 18 years old?': 'Yes' }, 'Are you 18 years of age or older?') === 'Yes' && told({ 'Are you at least 18 years old?': 'Yes' }, 'Are you over the age of 18?') === '' && told({ 'Are you at least 21 years old?': 'Yes' }, 'Are you over the age of 18?') === 'Yes', 'at least 18 is not over 18');
t(told({ 'What is your desired pay?': '$42 per hour' }, 'What is your desired hourly rate?', BOX) === '$42 per hour' && told({ 'What is your desired pay?': '$42 per hour' }, 'What is your desired annual salary?', BOX) === '', 'pay per hour is not turned into pay per year');
t(told({ [LEGAL]: 'Yes', 'Will you now or in the future require sponsorship for employment visa status?': 'No' }, 'Are you authorized to work for any employer in the United States?') === '' && told({ [LEGAL]: 'Yes' }, 'Are you authorized to work for any employer in the United States?') === '', 'any employer: never put together from two answers');
const FREE = 'Are you authorized to work in the United States without sponsorship?', FREE2 = 'Are you legally authorized to work in the U.S. without sponsorship?', EVERY = 'Are you authorized to work in the United States for any employer?';
for (const ask of [FREE, FREE2, EVERY, ANY, FUTURE, 'Can you work in the US without needing a visa?', 'Are you eligible to work in the US without employer support, now or later?', 'Are you authorized to work in the US for all employers?', 'Are you able to work in the United States with no need for sponsorship?', 'Do you have the right to work in the US and not need a sponsor?', 'Do you have the unrestricted right to work in the US?', 'Will you need sponsorship to be authorized to work for any employer in the US?'])
  t([GREEN, OPT, H1B, { ...GREEN, status: 'citizen' }, { workUS: 'yes', sponsor: 'never' }, { authorized: 'yes', sponsor: 'no' }].every((facts) => one(ask, { facts }) === '' && one(ask, { facts }, BOX) === '') && told({ [LEGAL]: 'Yes', [NEED]: 'No' }, ask) === '' && told({ [LEGAL]: 'Yes', [NEED]: 'No' }, ask, BOX) === '', 'joined: ' + ask);
t(['Yes, I am authorized to work and will not require sponsorship', 'I am authorized to work for any employer'].every((option) => one('What is your work authorization status in the United States?', { facts: GREEN }, { options: [option, 'No, I am not authorized to work in the US'] }) === ''), 'joined in the choices');
t(told({ [FREE]: 'Yes' }, FREE) === 'Yes' && told({ [ANY]: 'Yes' }, ANY) === 'Yes' && told({ [FREE]: 'Yes' }, FUTURE) === '' && told({ [FREE]: 'Yes' }, EVERY) === '' && told({ [EVERY]: 'Yes' }, FREE) === '', 'their own answer to the same joined question, and not to another one');
for (const [what, list] of Object.entries(applyWorkWordings)) for (const line of list) if (/\bwithout\b|\b(any|all|every) (\w+ )?(employer|company)|(authorized|eligible|permitted|entitled|allowed|able|right) to (\w+ )?work\b.*(sponsor|visa|immigration)|(sponsor|visa|immigration).*(authorized|eligible|permitted|entitled|allowed|able|right) to (\w+ )?work\b/.test(line))
  t([GREEN, OPT, H1B].every((facts) => one(line.replace('@co', 'Harbor Co'), { facts }) === ''), `joined, on the checked list (${what}): ${line}`);
t(one(LEGAL, { facts: GREEN }) === 'Yes' && one(NEED, { facts: GREEN }) === 'No' && one(NEED, { facts: OPT }) === 'Yes', 'the plain ones stay as they were');

// ---- more words round a work permit, and notices ----
const CAN = { facts: GREEN }, CANNOT = { facts: { workUS: 'no', sponsor: 'now' } };
t(one('Do you now or will you in the future require sponsorship to work in the U.S.?', CAN) === 'No' && one('Do you now or will you in the future require sponsorship to work in the U.S.?', { facts: OPT }) === 'Yes', 'now or will you in the future');
t(one('If hired, can you provide proof that you are eligible to work in the U.S.?', CAN) === '' && told({ 'Can you provide proof of your right to work in the United States?': 'Yes' }, 'If hired, can you provide proof that you are eligible to work in the U.S.?') === 'Yes' && told({ [LEGAL]: 'Yes' }, 'Can you provide proof of your right to work in the United States?') === '' && one('If hired, can you provide proof that you are eligible to work in the U.S.?', CANNOT) === '' && one('If hired, can you provide proof of your U.S. citizenship?', CAN) === '', 'papers: only from their own answer about papers, never from the permit');
t(one('Are you authorized to work in the United States? (Proof of eligibility will be required upon hire.)', CAN) === 'Yes' && one('Are you authorized to work in this country?', CAN) === '' && one('Are you not authorized to work in the United States?', CAN) === '' && one('Are you authorized to work in the United States and do you need a visa?', CAN) === '', 'a notice is not part of the question. No country, turned round or two at once: ask');
t(one('Are you at least 18 years of age? (If no, you will be required to provide a work permit.)', { facts: { age: '21plus' } }) === 'Yes' && one('Are you at least 18 years of age? (Answer no if you are under 21.)', { facts: { age: '18to20' } }) === '', 'an instruction is not a notice');
t(one('Are you willing to undergo a background check, in accordance with local law?', { facts: { background: 'yes' } }) === 'Yes' && one('Are you willing to undergo a background check?', { facts: {} }) === '' && one('Will you consent to a background check?', { facts: { background: 'yes' } }) === '' && one('Do you authorize us to run a background check?', { facts: { background: 'yes' } }) === '', 'willing is answered when it was saved, consent never');
const CHECKS = { facts: { background: 'yes', drugtest: 'yes' } };
t(['Do you authorize the release of your records for a background check?', 'Are you willing to undergo a criminal background check?', 'Are you willing to allow a background check?', 'Are you willing to take a drug test and undergo a background check?', 'Do you agree to a drug test?', 'I consent to a drug test'].every((ask) => one(ask, CHECKS) === ''), 'authorize, release, consent, criminal or both at once: asked every time');
t(told({ 'Do you authorize us to run a background check?': 'Yes' }, 'Are you willing to undergo a background check?') === '' && told({ 'Are you willing to take a drug test?': 'Yes' }, 'Are you willing to undergo a background check?') === '', 'one check says nothing about the other');

// ---- never worked out: who somebody is, and which state a license is for ----
const LGBT = 'Do you identify as a member of the LGBTQIA+ community?', SAY = { options: ['Yes', 'No', 'Prefer not to answer'] };
t([{ orientation: 'straight', trans: 'no', gender: 'man' }, { orientation: 'gay', trans: 'no', gender: 'woman' }, { orientation: 'straight', trans: 'yes', gender: 'man' }].every((facts) => one(LGBT, { facts }, SAY) === '' && one(LGBT, { facts }) === '') && one(LGBT, { facts: { orientation: 'decline' } }, SAY) === 'Prefer not to answer', 'LGBTQ+ is asked, only their own "decline" goes in');
const NURSE = (...certs) => ({ facts: { certs } }), RN = { id: 'rn', state: 'WA' };   // the job and the person are in Washington
t(['Do you have a nursing license?', 'Do you have an active RN license?', 'Do you have a valid RN license in the state of this position?', 'Are you a licensed practical nurse?'].every((ask) => one(ask, NURSE(RN, { id: 'lpn', state: 'WA' })) === '' && one(ask, NURSE(RN, { id: 'lpn' })) === ''), 'no state in the question: asked, whatever their home state is');
t(one('Do you have an active RN license in the state of Washington?', NURSE(RN)) === 'Yes' && one('Do you have an active RN license in the state of Texas?', NURSE(RN)) === '' && one('Do you have an active RN license?', NURSE()) === 'No' && one('Do you have a forklift certification?', NURSE({ id: 'forklift' })) === 'Yes', 'the state named, no license at all, and a certificate no state gives');

// ---- joined plain facts: every part saved, and one No is never a Yes ----
const PAIRS = [["Do you have a valid driver's license and reliable transportation?", { driver: 'yes', transport: 'other' }, { driver: 'no' }, { transport: 'no' }], ['Can you lift 25 lb and stand for a full shift?', { lift: 50, stand: 'yes' }, { lift: 0 }, { stand: 'no' }],
  ['Are you able to work onsite 5 days a week?', { site: ['onsite'], hours: 'full' }, { site: ['remote'] }], ['Are you available to work Monday through Friday, 8:30AM-5:00PM?', { shifts: ['days'], hours: 'full' }, { shifts: ['nights'] }]];
for (const [ask, facts, ...noes] of PAIRS) t(one(ask, { facts }) === 'Yes' && Object.keys(facts).every((key) => one(ask, { facts: { ...facts, [key]: 'ask' } }) !== 'Yes') && noes.every((no) => /^(No|)$/.test(one(ask, { facts: { ...facts, ...no } }))), 'every part saved: ' + ask, [one(ask, { facts }), ...noes.map((no) => one(ask, { facts: { ...facts, ...no } }))]);
const NIGHTS = 'Are you able to work nights?', ENDS = 'Are you able to work weekends?', BOTH2 = 'Are you available to work nights and weekends?';
t(told({ [NIGHTS]: 'Yes', [ENDS]: 'Yes' }, BOTH2) === 'Yes' && told({ [NIGHTS]: 'Yes' }, BOTH2) === '' && told({ [ENDS]: 'Yes' }, BOTH2) === '' && told({ [NIGHTS]: 'Yes', [ENDS]: 'No' }, BOTH2) !== 'Yes' && told({ [NIGHTS]: 'No', [ENDS]: 'No' }, BOTH2) === 'No', 'nights and weekends: only when both were answered');

// ---- a box that goes with a No ----
const IF = 'If you were referred by a current employee, please enter their name', NEVER_ = { here: { referral: 'no', worked: 'never', relatives: 'no' } }, WHO = { ...BOX, required: true };
t(one(IF, NEVER_, WHO) === 'N/A' && one(IF, NEVER_, BOX) === '' && one(IF, { here: { referral: 'yes' } }, WHO) === '' && one(IF, {}, WHO) === '', 'nobody referred them: N/A, only in a box that must be filled');
const KIN = { ask: 'Do any of your relatives work for Harbor Co?', kind: 'own', options: YN, el: {}, section: '' }, THEN = { ask: 'If yes, please provide their name.', kind: 'text', required: true, el: {}, section: '' }, OTHER = { ask: 'Do you like dogs?', kind: 'own', options: YN, el: {}, section: '' };
const after = (here, items) => applyAnswers.maker({ company: 'Harbor Co', country: 'US', here })(THEN, items)?.text || '';
t(after({ relatives: 'no' }, [KIN, THEN]) === 'N/A' && after({ relatives: 'relative' }, [KIN, THEN]) === '' && after({ relatives: 'no' }, [KIN, OTHER, THEN]) === '', '"If yes" goes with the question right before it, and only when that is a No');

const PICKS = { options: ['Army', 'Navy', 'N/A'], required: true };
t(one('If you were a former Harbor Co employee, who was your manager?', NEVER_, WHO) === 'N/A' && one('If you were a former Harbor Co employee, which branch?', NEVER_, PICKS) === 'N/A' && one('If you were a former Harbor Co employee, which branch?', { here: { worked: 'before' } }, PICKS) === '' && one('If you were a former Harbor Co employee, which branch?', NEVER_, { options: ['Army', 'Navy'], required: true }) === '', 'a list only with its own N/A');
t(one('Did anyone refer you to this opportunity?', NEVER_) === 'No' && one('Did anyone refer you to this opportunity?', {}) === '' && one('Did anyone refer you to a doctor?', NEVER_) === '', 'referred, said the other way');
const TONGUES = (more) => ({ facts: { languages: [{ name: 'English', level: 'native' }, ...more] } }), POLISH = { name: 'Polish', level: 'fluent' };
t(one('Are you fluent in any languages other than English?', TONGUES([POLISH])) === 'Yes' && one('Are you fluent in any languages other than English?', TONGUES([])) === 'No' && one('Do you speak any languages other than English?', TONGUES([POLISH]), BOX) === 'Polish' && one('Do you speak any languages other than English?', TONGUES([]), BOX) === 'No', 'other languages');

// ---- what the resume shows is offered, never filled in ----
const JOBS = { first: 'Ana', last: 'Vale', jobs: [{ title: 'Warehouse Associate', start: { month: 1, year: 2020 }, end: { month: 7, year: 2023 } }, { title: 'Cook', start: { month: 1, year: 2018 }, end: { month: 6, year: 2018 } }] }, paper = (ask, options) => applyAnswers.onPaper({ ask, kind: options ? 'own' : 'text', options }, JOBS, !!options);
t(paper('How many years of warehouse experience do you have?') === '3' && paper('How many years of warehouse experience do you have?', ['0-1 years', '2-5 years', '6+ years']) === '2-5 years' && paper('What is your full legal name?') === 'Ana Vale', 'years from titles and dates, and the name');
t(paper('How many years of forklift experience do you have?') === '' && paper('How many years of cook experience do you have?') === '' && paper('Do you have at least 5 years of warehouse experience?', YN) === '', 'what the resume does not show is never a 0 or a No');
t(one('How many years of warehouse experience do you have?', {}, BOX) === '', 'and it is not an answer by itself');

// ---- one door ----
const read = (name) => fs.readFileSync(path.join(APPLY, name), 'utf8'), all = fs.readdirSync(APPLY).filter((name) => name.endsWith('.js')).concat(fs.readdirSync(APPLY + '/sites').map((name) => 'sites/' + name));
t(all.filter((name) => /applyQuestions\.(answer|classify)|applyWorkWordings/.test(read(name))).sort().join() === 'answers.js,questions.js,work-wordings.js' || all.filter((name) => /applyQuestions\.(answer|classify)|applyWorkWordings/.test(read(name))).sort().join() === 'answers.js,work-wordings.js', 'only answers.js reads the rules and the checked list', all.filter((name) => /applyQuestions\.(answer|classify)|applyWorkWordings/.test(read(name))));
t(fs.readdirSync(APPLY + '/sites').every((name) => !/\.answers\b|saved\.(answers|given)/.test(read('sites/' + name))), 'no system reads saved answers by itself');
for (const id of fs.readdirSync(APPLY + '/sites').map((name) => name.slice(0, -3))) t(files(id).includes('answers.js') && files(id).includes(`sites/${id}.js`), `${id} gets the matcher with its own file`);
t.end();
