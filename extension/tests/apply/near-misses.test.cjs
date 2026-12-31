// Answers from the pop-up that nearly fit: another weight, another frequency, another place, another school, the opposite. Each one is saved with Yes and
// with No, alone, and then all labelled questions are asked. CARRIES holds, read by hand, everything such an answer may say. One answer more is a wrong one.
//   node near-misses.test.cjs [--show]
const fs = require('fs'), path = require('path'), vm = require('vm');
const { APPLY } = require('./engine.cjs');
for (const name of ['person.js', 'questions-data.js', 'questions.js', 'work-wordings.js', 'answers.js']) vm.runInThisContext(fs.readFileSync(path.join(APPLY, name), 'utf8'), { filename: name });
const t = require('./tally.cjs')('near misses');
const asks = [...new Set(['work', 'held', 'fresh', 'last', 'third', 'nasty'].flatMap((set) => JSON.parse(fs.readFileSync(path.join(__dirname, 'questions', set + '.json'), 'utf8')).map(({ q }) => q)))];
const NEAR = `
Can you lift 25 pounds?|Can you lift up to 50 lbs occasionally?|Can you lift 100 pounds?|Can you lift 150 lbs with help from a partner?|Can you lift 50 pounds repeatedly throughout the day?|Are you able to push and pull 300 pounds on a cart?|Can you stand for up to 2 hours?|Can you stand for a full 12-hour shift?|Can you climb ladders occasionally?|Are you able to work at heights over 100 feet?
Are you willing to travel?|Are you willing to travel up to 10%?|Are you willing to travel up to 25% of the time?|Are you willing to travel 100% of the time?|Are you willing to travel overnight?|Are you willing to travel internationally?|Are you willing to travel to Portland once a month?|Are you unwilling to travel?|Do you have any restrictions on travel?
Are you willing to relocate?|Are you willing to relocate to Dallas, TX?|Are you willing to relocate within your state?|Are you willing to relocate if we pay for it?|Are you willing to relocate outside the United States?|Are you unable to relocate?|Do you live within 50 miles of Dallas?|Can you commute to our Denver office?|Can you work on site in Austin two days a week?|Are you able to work on site 5 days a week?|Are you able to work on site one day a week?|Do you want to work remotely?|Are you only looking for remote work?
Can you work nights?|Can you work nights occasionally?|Can you work nights if needed?|Can you work Saturdays?|Can you work Sundays?|Can you work one weekend a month?|Can you work every weekend?|Can you work holidays?|Can you work Christmas Day?|Can you work overtime?|Can you work up to 5 hours of overtime a week?|Can you work rotating shifts?|Can you work the first shift?|Can you work on call?|Can you work 10 hours a week?|Can you work 60 hours a week?|Can you work full time?|Can you work part time?|Are you unable to work weekends?|Do you have any restrictions on the hours you can work?|Can you work 8am to 5pm Monday through Friday?
Have you signed a non-compete with your current employer?|Have you signed a non-solicitation agreement?|Are you bound by any confidentiality agreement?|Are you free of any non-compete agreement?|Would a non-compete stop you from working in California?
Can we contact your current employer?|May we contact your previous employers?|May we contact your current employer after an offer?|Can we contact your references?
Do you have a GED?|Do you have a high school diploma?|Do you have an associate degree?|Do you have a bachelor's degree?|Do you have a master's degree in engineering?|Are you currently enrolled in college?|Do you have a degree from outside the United States?
Are you at least 16 years old?|Are you at least 18 years old?|Are you at least 21 years old?|Are you under 18?|Are you over 40?
Do you have a driver's license?|Do you have a commercial driver's license?|Do you have a driver's license from Texas?|Has your driver's license ever been suspended?|Do you have a clean driving record?|Do you have reliable transportation?|Do you own a car?|Do you have car insurance?|Can you drive a forklift?
Are you willing to take a drug test?|Are you willing to take a pre-employment drug test?|Are you willing to take random drug tests?|Would you fail a drug test?|Are you willing to complete a background check?|Are you willing to complete a credit check?|Have you completed a background check in the last year?|Have you ever failed a background check?
Are you legally authorized to work in Canada?|Are you legally authorized to work in the United States?|Are you authorized to work in the United States for any employer?|Will you now or in the future require sponsorship?|Will you now or in the future require sponsorship for employment visa status?|Do you require sponsorship now?|Will you require sponsorship in the future?|Do you need sponsorship to work in Canada?|Are you a US citizen?|Are you a permanent resident?|Do you hold an H-1B visa?|Are you on OPT?|Can you show proof of your right to work?
Do you speak Spanish?|Do you speak English?|Do you speak conversational Spanish?|Do you have experience with Excel?|Do you have 1 year of experience with Excel?|Do you have 10 years of experience in sales?|Do you have experience managing people?|Do you have experience managing 50 people?
Have you worked for Northwind before?|Have you applied to Northwind in the last 6 months?|Do you have relatives working at Northwind?|Were you referred by an employee of Northwind?|Have you been an intern here?|Are you a veteran?|Are you a protected veteran?|Are you married to a veteran?|Do you have a disability?|Are you Hispanic or Latino?|Have you been convicted of a felony?|Have you been convicted of a misdemeanor?|Have you ever been fired?|Are you currently employed?|Do you have a second job?|Can you start immediately?|Can you start within 30 days?|Can you start on Monday?|Do you have a nursing license in Texas?|Do you have a nursing license?|Do you have a security clearance?|Have you ever held a security clearance?|Are you able to obtain a security clearance?|May we text you?|May we email you?
`.trim().split(/[|\n]/).map((ask) => ask.trim());
const own = (ask) => ({ ask, kind: 'own', options: ['Yes', 'No'], el: {}, section: '', required: true }), at = { company: 'Harbor Co', country: 'US', state: 'WA', city: 'Tacoma' };
const says = (want) => want ? want.text || ['Yes', 'No'].filter((option) => want.test(option)).join(' and ') || 'something' : '';   // a plain yes or no has no text of its own
const same = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const TRAVEL = /^(?:are you willing(?: and able)? to travel|(?:can|will) you travel if (?:the )?job requires(?: it)?)\W*$/i, MOVE = /\brelocat/i, OVER18 = /\b1[68]\b/, OVER21 = /\b(?:21|25|40)\b/;
const DRUG = /^(?:are you )?willing to take a drug test/i, PERMIT = /^(?!.*(?:sponsor|visa|any employer|citizen|unrestrict|permanent|canada|proof|document)).*\b(?:authori[sz]|eligible|right to work)/i, SPONSOR = /^(?!.*(?:\bauthori[sz]ed to\b|\bwithout\b|citizen|canada|proof)).*\b(?:sponsor|commence an immigration case)/i, EVER = new RegExp(SPONSOR.source.replace('^', '^(?=.*\\b(?:future|ever|or will you)\\b)'), 'i'), CHECK = /^(?:are you )?willing to (?:undergo|submit to) (?:a )?(?:post-offer, pre-employment )?background check/i;
// [saved question, what a Yes may answer (always Yes), what a No may answer (always No)]
const CARRIES = [
  ['Can you lift 25 pounds?', null, /\blift (?:40-50|25-40) lbs|\b44 lb/],
  ['Can you lift 100 pounds?', /\blift (?:40-50|25-40) lbs|\b44 lb/, null],
  ['Are you willing to travel?', TRAVEL, /\btravel\b/i],
  ['Are you willing to travel up to 10%?', null, /\b(?:20|40)%/],
  ['Are you willing to travel up to 25% of the time?', /\b20%/, /\b40%/],
  ['Are you willing to travel 100% of the time?', /\b20%|^(?:are|can|will) you .{0,20}travel/i, null],
  ['Are you willing to relocate?', /^(?!.*\b(?:Dublin|list|share)\b).*\brelocat/i, MOVE],
  ['Can you work nights?', /\b(?:overnights?|nights)\b/, /\b(?:overnights?|nights)\b/],
  ['Can you work holidays?', /^able to work holidays/i, /^able to work holidays/i],
  ['Can you work overtime?', /\bwork overtime\b/, /\bwork overtime\b/],
  ['Can we contact your current employer?', /\bcontact your (?:(?:present|current) )?employer/, /\bcontact your (?:(?:present|current) )?employer/],
  ['Do you have a GED?', /\bdiploma\b.*\bGED\b/i, null],
  ['Do you have a high school diploma?', /\bdiploma\b/i, null],
  ['Are you at least 16 years old?', /\b16\b/, /\b(?:18|21|25|40)\b/],
  ['Are you at least 18 years old?', OVER18, /\b(?:18|21|25|40)\b/],
  ['Are you at least 21 years old?', /\b(?:16|18|21)\b/, OVER21],
  ["Do you have a driver's license?", /^do you (?:currently )?(?:have|hold) a valid,? (?:unexpired )?driver.?s.? licen[sc]e\?$/i, /\bdriver.?s.? licen[sc]e\b/i],
  ['Do you have reliable transportation?', /\breliable\b.*\btransportation\b/, /\breliable\b.*\btransportation\b/],
  ['Are you willing to take a drug test?', DRUG, DRUG], ['Are you willing to take a pre-employment drug test?', null, DRUG],
  ['Are you willing to complete a background check?', CHECK, CHECK],
  ['Are you legally authorized to work in the United States?', PERMIT, PERMIT],
  ['Will you now or in the future require sponsorship for employment visa status?', EVER, SPONSOR]
];
for (const [ask] of CARRIES) if (!NEAR.includes(ask)) t(false, `not in the list: ${ask}`);
let checks = 0, carried = 0;
const none = applyAnswers.maker({ given: [], ...at }), before = new Map(asks.map((ask) => [ask, says(none(own(ask), []))]));
for (const near of NEAR) for (const answer of ['Yes', 'No']) {
  const match = applyAnswers.maker({ given: [{ ask: near, answer }], ...at }), may = CARRIES.find(([ask]) => ask === near)?.[answer === 'Yes' ? 1 : 2], wrong = [];
  for (const ask of asks) {
    checks++;
    const text = says(match(own(ask), []));
    if (text === before.get(ask)) continue;
    carried++;
    if (process.argv.includes('--show')) console.log(`${near} ${answer} -> ${text}: ${ask}`);
    if (/^Are you at least (?:16|18|21)/.test(near) && /\bunder 18\b/.test(ask) && text === (answer === 'Yes' ? 'No' : 'Yes') && !(/16/.test(near) && answer === 'Yes')) continue;   // the opposite question gets the opposite answer
    if (text !== answer || same(ask) !== same(near) && !may?.test(ask)) wrong.push(`${text}: ${ask}`);
  }
  t(!wrong.length, `"${near}" ${answer}: says nothing more`, wrong.slice(0, 5).join(' | '));
}
console.log(`${NEAR.length} saved answers, Yes and No, on ${asks.length} questions: ${checks} checks, ${carried} answers carried over`);
t.end();
