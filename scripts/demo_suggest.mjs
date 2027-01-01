// demo_suggest.mjs (01-01): the ready-made suggested answers of scripts/demo_all.mjs, for its made-up person (OWN in demo_week.mjs). On the real site server/suggest writes them; the question and the answer have the same shape.
// Only for the resume of that person (MINE). Every fact stands in it or was just tapped; two short sentences, the way people talk. Another resume, or another question: none, and the box stays as it was.
const MINE = [/Sample Street Group/, /Made-Up Partners/, /team of 12/i, /train 4 new people a year/i, /repeat errors by 18%/i, /count stock every month/i, /weekly schedule/i, /handled returns/i];
const SKIP = 'Skip', HERE = 'Sample Street Group', BEFORE = 'Made-Up Partners';
const say = (...l) => l.map((t) => t.replace(/'/g, '\u2019'));
// what they typed beside a tap, as a sentence of its own
const plus = (t, what) => (what ? `${t} ${what[0].toUpperCase() + what.slice(1)}.` : t);

// ---- "Why do you want to work here?": the reason is theirs, in one tap. The words fit the company and its kind of work
const REASONS = ['I want to learn more', 'Closer to home', 'Better hours', 'A step up', 'I like this kind of work'];
const tradeOf = (title, posting) => { const t = String(title || ''); return /front desk|guest|hotel|reserv|reception/i.test(t) ? 'desk' : /store|shop|retail|cashier|stock|sales assoc|merchandis/i.test(t) ? 'store' : /manager|supervisor|director|lead\b/i.test(t) ? 'team' : /customer|guest/i.test(t + ' ' + String(posting || '').slice(0, 1500)) ? 'people' : 'other'; };
function why({ title, posting, company }, reason) {
  const k = tradeOf(title, posting), at = company ? ' at ' + company : ' for you', job = String(title || '').split(/[,(|]/)[0].trim().replace(/^[A-Z][a-z]/, (x) => x.toLowerCase()).replace(/ [A-Z][a-z]/g, (x) => x.toLowerCase()) || 'new';
  const work = { desk: 'front desk work', store: 'how another company runs its stores', team: 'how another company runs its teams', people: job + ' work', other: job + ' work' }[k];
  if (/learn/i.test(reason)) return say(`I run a store with a team of 12 right now. I'd like to learn ${work}${at}.`, `I've worked in stores since 2020. I want to learn something new.`, `I train 4 new people a year at my store. I'm ready to learn something new myself.`);
  if (/home/i.test(reason)) return say(`I manage a store in Dallas now. I want to work${at} because it's closer to home.`, `This job is closer to home for me. I have 6 years in retail, and I lead a team of 12.`, `I'm looking for work closer to home. Right now I plan the week for 12 people at ${HERE}.`);
  if (/hours/i.test(reason)) return say(`I've been a store manager since April 2022. The hours${at} would suit me better.`, `These hours work well for me. I have 6 years in retail, and I lead a team of 12.`, `I'm looking for hours that suit me better, and yours do. I run a store in Dallas now.`);
  if (/step/i.test(reason)) return say(`I started as an assistant store manager in 2020 and became store manager in 2022. I'm ready for the next step${at}.`, `I lead a team of 12 and train 4 new people a year. I want to take on more.`, `I've run a store since April 2022. This job looks like a good next step for me.`);
  if (/like/i.test(reason)) return say(...{
    desk: [`I like working with people. I've done that in stores since 2020, and I'd like to do it at a front desk.`], store: [`I like running a store. I lead a team of 12 and count the stock every month.`], team: [`I like leading a team. I have 12 people now, and I plan their week.`]
  }[k] || [`I like working with people. I've done that in stores since 2020.`], `I like training new people. I teach 4 a year how to handle cash and take care of customers.`, `I like keeping things organized. I make the weekly schedule and count the stock every month.`);
  return say({ desk: `I've worked with customers in stores since 2020. I'd like to do that at your front desk.`, store: `I run a store with a team of 12 in Dallas. I'd like to do that kind of work${at}.`, team: `I lead a team of 12 and plan their week. I'd like to do that${at}.`, people: `I've worked with customers in stores since 2020. I'd like to keep doing that${at}.`, other: `I've worked in stores since 2020. I'm ready to do something new${at}.` }[k],
    `I cut repeat errors at my store by 18% with a short daily checklist. I'd like to bring that to your team.`, `I train 4 new people a year on cash handling and customer service. I can help your new people get started too.`);
}

// ---- "Describe your customer service experience": what comes up a lot, then what they do about it
const COMES_UP = ['People not sure what to buy', 'Someone upset about a return', 'Explaining the return policy', 'Regulars I know by name', 'A weekend rush'];
const DO_CHOOSE = ['I ask what they need', 'I show them a few choices', 'I walk them through it'], DO_UPSET = ['I stay calm and listen', 'I look for a fix', 'I step in for my team'], DO_RUSH = ['I keep the line moving', 'I stay calm', 'I jump in and help'];
const doOf = (a) => (/rush/i.test(a) ? DO_RUSH : /upset/i.test(a) ? DO_UPSET : DO_CHOOSE);
function customers(tap, how) {
  const a = tap.answer, what = how && how.what, now = `I've managed a store at ${HERE} since April 2022.`, teach = `I train the new people on customer service too.`;
  if (a === SKIP) return say(`I've worked with customers in stores since 2020. Now I run a team of 12 and train the new people on customer service.`, `I train 4 new people a year on customer service at ${HERE}.`, `I helped customers and handled returns as an assistant manager at ${BEFORE}. Now I manage a store.`);
  if (/explain/i.test(a)) return say(`${now} I explain the return policy to customers a lot.`, `When a customer asks about a return, I go over the policy with them. ${teach}`, `I handled returns at ${BEFORE}, and now I run a store. I still go over the return policy with customers a lot.`);
  if (/regular/i.test(a)) return say(`${now} We get a lot of regulars, and I know them by name.`, `I know our regulars by name. ${teach}`, `I've worked in stores since 2020. A lot of the people who come in now are regulars I know by name.`);
  const way = how && how.answer !== SKIP ? how.answer : '';
  const [x, y, z, past] = /rush/i.test(a) ? ['We get a lot of weekend rushes', 'When the store fills up on a weekend', 'I handle a lot of weekend rushes', `I've worked in stores since 2020.`] : /upset/i.test(a) ? ['People often come to me upset about a return', 'When someone is upset about a return', 'I still help a lot of people who are upset about one', `I handled returns at ${BEFORE} too.`] : ['A lot of people come in not sure what to buy', `When someone can't decide what to buy`, `I often get people who aren't sure what they want`, `I've helped customers in stores since 2020.`];
  if (!way) return say(`${now} ${x}.`, `${x}. ${teach}`, /upset/i.test(a) ? `I handled returns at ${BEFORE}, and now I run a store. ${z}.` : `${past} ${z}.`);
  const third = /upset/i.test(a) ? `I handled returns at ${BEFORE}, and now I run a store. When someone is upset about one, ${way}.` : `${past} ${z}, and ${way}.`;
  return say(...[`${now} ${y}, ${way}.`, `${x}, and ${way}. ${teach}`, third].map((t) => plus(t, what)));
}

// ---- "Tell us about a time you dealt with a difficult person": it happened, or nothing is written
const WENT = ['A customer upset about a return', 'A customer upset about a wait', 'A coworker who was not helping'], DID = ['Listened and explained', 'Found a fix', 'Stayed calm and talked it through'];
function story(tap, how) {
  const a = tap.answer, end = how.what ? ` In the end ${how.what.replace(/^in the end,? /i, '').replace(/^(?!I\b)[A-Z](?=[a-z])/, (c) => c.toLowerCase())}.` : '', team = /coworker/i.test(a), thing = /wait/i.test(a) ? 'a wait' : 'a return';
  const start = team ? [`At ${HERE} one of my coworkers wasn't helping.`, `I had a coworker at my store who wasn't helping.`, `Someone I worked with at ${HERE} wasn't helping the rest of us.`] : [`At ${HERE} a customer was upset about ${thing}.`, `I had a customer at my store who was upset about ${thing}.`, `Someone came to me at ${HERE}, upset about ${thing}.`];
  const did = /fix/i.test(how.answer) ? [team ? 'I found a way to fix it.' : 'I found a way to fix it for them.', 'I looked into it and fixed it.', 'I took care of it.'] : /calm/i.test(how.answer) ? ['I stayed calm, and we talked about it.', 'I kept calm, and we talked it through.', 'I stayed calm and talked it through with them.'] : team ? ['I listened to them first. Then I explained my side.', 'I heard them out and explained my side.', 'I listened, then I explained.'] : ['I listened first. Then I explained what was going on.', `I heard them out and explained ${thing === 'a wait' ? 'what was taking so long' : 'how returns work'}.`, 'I let them talk, and then I explained it.'];
  return say(...start.map((t, i) => `${t} ${did[i]}${end}`));
}

// ---- "What is your greatest strength?": their own word, and one fact beside it
const GOOD = ['I stay calm', "I'm organized", "I'm patient", 'I notice small things'];
const STRONG = [
  [/calm/i, [`I stay calm when the store is busy. I lead a team of 12 at ${HERE}.`, `I'm calm with customers. I handled returns at ${BEFORE}.`, `I stay calm when I'm in charge. I opened and closed the store at ${BEFORE}, and now I manage one.`]],
  [/organi/i, [`I'm organized at work. I plan the weekly schedule for a team of 12 at ${HERE}.`, `I keep a store organized. I count the stock every month and order what runs low.`, `I'm an organized manager. I cut repeat errors by 18% with a short daily checklist.`]],
  [/patient/i, [`I'm patient with new people. I train 4 a year on cash handling and customer service.`, `I'm patient with customers. I handled returns at ${BEFORE}.`, `I'm patient with my team. I lead 12 people at ${HERE}.`]],
  [/small/i, [`I notice small things in a store. I count the stock every month and order what runs low.`, `I notice small mistakes. At ${HERE} I cut repeat errors by 18% with a short daily checklist.`, `I'm good at spotting small things. I built the displays for each season at ${BEFORE}.`]]
];
const SHOWN = [`I'm good at cutting down mistakes. At ${HERE} I brought repeat errors down by 18% with a short daily checklist.`, `I'm good at training people. I teach 4 new ones a year how to handle cash and take care of customers.`, `Planning is my strong point. I make the weekly schedule for a team of 12.`];

// ---- experience with something their own lines speak of: no tap
const DONE = [
  [/\bscheduling\b/i, [`I plan the weekly schedule for a team of 12 at ${HERE}. I've been the manager there since April 2022.`, `I schedule 12 people every week, and I train the new ones too.`, `I make the schedule at my store every week. My team is 12 people.`]],
  [/\btraining\b/i, [`I train 4 new people a year at ${HERE}. I teach them cash handling and customer service.`, `New people at my store learn cash handling and customer service from me. I train 4 a year.`, `I lead a team of 12, and I train the new ones myself. I do that with 4 people a year.`]],
  [/\binventory\b|\bstock\b/i, [`I count the stock every month at ${HERE} and order what runs low.`, `I run the stock room at my store. I count it once a month and order what we need.`]]
];
const FIRST = (ask, choices, skill, more, skip = SKIP) => ({ suggestions: [], tap: { ask, choices, skill, ...(more ? { more } : {}), ...(skip ? { skip } : {}) } }), WORDS = { ask: 'Anything to add?', hint: 'a few words, if you like', max: 60 };
/** the questions that start with a tap -> texts, or the next tap. null: another question */
function tapped(q, b, t) {
  const told = (k) => t.find((z) => z.skill === k);
  if (/\bcustomer (?:service|care|support)\b.*\bexperience\b|\bexperience\b.*\bcustomers?\b/i.test(q)) {
    const a = told('customers'), how = told('customers-how'); if (!a) return FIRST('What do you handle a lot?', COMES_UP, 'customers');
    if (a.answer !== SKIP && !/^(?:explain|regular)/i.test(a.answer) && !how) return FIRST('What do you usually do?', doOf(a.answer), 'customers-how', WORDS); return customers(a, how);
  }
  if (/\btime\b.*\b(?:difficult|upset|angry|unhappy|hard to work with)\b/i.test(q)) {
    const a = told('story'), how = told('story-how'); if (!a) return FIRST('At your store, what went wrong?', [...WENT, 'Nothing like that'], 'story', null, ''); if (/^nothing/i.test(a.answer)) return [];
    return how ? story(a, how) : FIRST('What did you do?', DID, 'story-how', { ask: 'How did it end?', hint: 'like: they took a refund', max: 60 }, '');
  }
  if (/\bstrengths?\b/i.test(q)) { const a = told('strength'); return !a ? FIRST('What would you say you are good at?', GOOD, 'strength', WORDS) : a.answer === SKIP ? say(...SHOWN) : say(...(STRONG.find(([re]) => re.test(a.answer)) || [0, SHOWN])[1].map((x) => plus(x, a.what))); }
  if (/^why\b/i.test(q) && !/\bhire you\b/i.test(q)) { const a = told('reason'); return !a ? FIRST('What is your main reason for this job?', REASONS, 'reason', WORDS) : why(b, a.answer === SKIP ? '' : a.answer).map((x) => plus(x, a.what)); }
  return null;
}
// "Describe your experience with Python": a resume that only lists it, or does not name it, leads to one tap first, as on the real site. What is told is all that is said about it
const THING = /\b(Python|SQL|Excel|Forklift)\b/i, PLACES = ['At work', 'School projects', 'My own projects', 'Just learning'], WHERE = ['Yes, at work', 'Yes, in class', 'Yes, on my own', 'No'];
const on = (what, a, b) => (what ? a + what.replace(/[.\s]+$/, '') : b) + '.';
function told(thing, t) {
  const a = t.answer, w = String(t.what || '').trim();
  if (/^no$|haven.t/i.test(a)) return null;
  if (/learning/i.test(a)) return [`I\u2019m learning ${thing} right now.`];
  if (/at work/i.test(a)) return [on(w, `I\u2019ve used ${thing} at work, on `, `I\u2019ve used ${thing} at work`), on(w, `At work I\u2019ve used ${thing}. It was for `, `${thing} isn\u2019t new to me. I\u2019ve used it at work`)];
  if (/^school/i.test(a)) return [on(w, `I\u2019ve used ${thing} on a school project, `, `I\u2019ve used ${thing} for school projects`), on(w, `So far I\u2019ve used ${thing} in school. The project was `, `${thing} isn\u2019t new to me. I\u2019ve used it in school`)];
  if (/^my own/i.test(a)) return [on(w, `I\u2019ve used ${thing} on my own project, `, `I\u2019ve used ${thing} on my own projects`), on(w, `I use ${thing} on my own time. My project is `, `I use ${thing} on my own time, for my own projects`)];
  if (/class/i.test(a)) return [`I\u2019ve used ${thing} in class.`, `${thing} isn\u2019t new to me. I\u2019ve used it in a class.`];
  return [`I\u2019ve used ${thing} on my own.`, `${thing} isn\u2019t new to me. I use it on my own time.`];
}
/** -> { suggestions:[{ text }], tap?, why? }, the answer of server/suggest/suggest_answer.mjs */
export function suggestions(b, resumes) {
  const { ask, avoid, max, taps, required } = b;
  const text = resumes.join('\n'), q = String(ask || '').trim(), mine = MINE.every((re) => re.test(text)), clean = (taps || []).map((t) => ({ ...t, answer: String(t.answer || ''), what: String(t.what || '').trim().replace(/[.\s]+$/, '').slice(0, 60) })), had = Array.isArray(avoid) ? avoid : [], out = (l) => l.filter((t) => !had.includes(t) && (!max || t.length <= max)).map((t) => ({ text: t }));
  const thing = /experience/i.test(q) && (THING.exec(q) || [])[1];
  if (thing) {
    const lines = text.split('\n').filter((l) => new RegExp('\\b' + thing + '\\b', 'i').test(l)), t = (taps || []).find((z) => new RegExp('\\b' + thing + '\\b', 'i').test(z.ask)); if (lines.some((l) => /^\s*-/.test(l))) return { suggestions: [] };      // a line of their own work speaks of it: that one is shown
    if (!t) return { suggestions: [], tap: lines.length ? { ask: `Where have you used ${thing}?`, choices: PLACES, skill: thing, more: { ask: 'On what?', hint: 'a few words, like: a resume website', max: 60 } } : { ask: `Have you used ${thing}?`, choices: WHERE } };
    const l = told(thing, t); return l ? { suggestions: out(l) } : required ? { suggestions: out([`I haven\u2019t used ${thing}.`]) } : { suggestions: [], why: 'not-done' };
  }
  if (!mine) return { suggestions: [] }; const l = tapped(q, b, clean); if (l && l.tap) return l; if (l) return { suggestions: out(l), ...(l.length ? {} : { why: 'no-story' }) };
  return { suggestions: out(say(...((/experience/i.test(q) && DONE.find(([re]) => re.test(q))) || [0, []])[1])) };
}
