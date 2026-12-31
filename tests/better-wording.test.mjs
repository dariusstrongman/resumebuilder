// 200 invented short answers, each with the wording a person agreed means the same, or with nothing when it is unclear. node tests/better-wording.test.mjs [--show]
import fs from 'node:fs';
import vm from 'node:vm';
vm.runInThisContext(fs.readFileSync(new URL('../assets/better-wording.js', import.meta.url), 'utf8'));
const { offer, noAi } = globalThis.ATSBetterWording;
const ASKS = { A: 'What is your availability?', S: 'When can you start?', W: 'Why do you want this job?', E: 'Tell us about your experience.' };
// typed > what is offered. Nothing after the > means: no suggestion
const CASES = `
A im available 24/7 > I have open availability, including nights and weekends.
A available 24/7 > I have open availability, including nights and weekends.
A Im free 24/7!! > I have open availability, including nights and weekends.
A open 24 / 7 > I have open availability, including nights and weekends.
A not available 24/7 > Not available 24/7.
A im not available 24/7 > I'm not available 24/7.
A available 24/7 except sundays > Available 24/7 except Sundays.
A any shift > I can work any shift.
A any shifts > I can work any shift.
A anytime > I can work at any time.
A any time > I can work at any time.
A any day but sunday > Any day but Sunday.
A any shift but nights > Any shift but nights.
A mon-fri after 3pm > Monday to Friday after 3pm.
A mon-fri > Monday to Friday.
A mon - sat 7 to 5 > Monday to Saturday 7 to 5.
A sat and sun only > Saturday and Sunday only.
A weekends only >
A weekdays, no nights >
A i cant do nights > I can't do nights.
A i can do nights > I can do nights.
A i dont work sundays > I don't work Sundays.
A no weekends pls >
A 9 a.m. to 5 p.m. >
A from 9 a.m. to 5 p.m. im free > From 9 a.m. to 5 p.m. I'm free.
A 20 hrs a week >
A up to 30 hours > Up to 30 hours.
A after 4 bc of school > After 4 because of school.
A mornings only cuz i have kids > Mornings only because I have kids.
A tuesday and thursday > Tuesday and Thursday.
A not fridays >
A every other weekend > Every other weekend.
A i have class til noon > I have class til noon.
A idk yet >
A depends on the shift > Depends on the shift.
A flexible >
A Flexible, I can switch shifts. >
A whenever u need me > Whenever you need me.
A im open to whatever >
A nights r fine >
S asap > I can start as soon as possible.
S ASAP >
S right away > I can start right away.
S Immediately > I can start right away.
S now > I can start right away.
S 2 weeks > I can start in two weeks.
S two weeks > I can start in two weeks.
S in 2 weeks > I can start in two weeks.
S 2 weeks notice >
S i need to give 2 weeks notice > I need to give 2 weeks notice.
S 1 week > I can start in one week.
S a month > I can start in one month.
S tomorrow > I can start tomorrow.
S monday >
S next monday >
S after june 1 > After june 1.
S not until march > Not until march.
S 3 weeks >
S maybe in may >
S when school ends > When school ends.
S i can start monday > I can start Monday.
S as soon as u want > As soon as you want.
S after my notice, 2 weeks > After my notice, 2 weeks.
S 06/01/2027 >
W cuz its close to home and i need more hours > Because it's close to home and I need more hours.
W bc its close > Because it's close.
W its close to my house > It's close to my house.
W because its a good company > Because it's a good company.
W because its owner is my friend > Because its owner is my friend.
W i wanna learn a trade > I want to learn a trade.
W i need a job > I need a job.
W need money lol >
W i need a steady paycheck > I need a steady paycheck.
W my friend works there > My friend works there.
W friend works there says its good > Friend works there says its good.
W i like working with my hands > I like working with my hands.
W I like working with my hands. >
W I like working with my hands >
W ive always lived here > I've always lived here.
W im gonna be a nurse > I'm going to be a nurse.
W im not picky > I'm not picky.
W im sick of my job tbh >
W the pay is better > The pay is better.
W u pay more > You pay more.
W i dont like my boss > I don't like my boss.
W i didnt like retail > I didn't like retail.
W i never miss work > I never miss work.
W i wont quit > I won't quit.
W i want to work w/ people > I want to work with people.
W i want to work w/o a boss watching > I want to work without a boss watching.
W no commute >
W it sounds fun > It sounds fun.
W because >
W why not? >
W good hours good people > Good hours good people.
W i heard ur team is great > I heard your team is great.
W i love it here fr >
W my kids go to school nearby > My kids go to school nearby.
W i definately want to stay > I definitely want to stay.
W i beleive in hard work > I believe in hard work.
W want to move up > Want to move up.
W i want a manger job > I want a manager job.
W i want to be a manger > I want to be a manager.
W to build a manger for the church > To build a manger for the church.
W porque necesito trabajo >
W me gusta trabajar con la gente y los carros >
W soooo excited >
W i excel at sales > I excel at sales.
W i'm ready > I'm ready
W I'm ready to work, >
E i was a manger at a pizza place > I was a manager at a pizza place.
E worked w/ my uncle doing roofs for 3 yrs > Worked with my uncle doing roofs for 3 years.
E 3 yrs of roofing > 3 years of roofing.
E 1 yr of roofing > 1 year of roofing.
E 5 yrs exp > 5 years experience.
E no exp > No experience
E w/o exp > Without experience
E i have no exp but learn fast > I have no experience but learn fast.
E ive done alot of custumer service > I've done a lot of customer service.
E i speak spanish and english > I speak Spanish and English.
E some spanish >
E i used excel and word > I used Excel and word.
E excel, word, outlook >
E i dont have a car but i live close > I don't have a car but I live close.
E i cant drive stick > I can't drive stick.
E i can drive stick > I can drive stick.
E forklift certifed > Forklift certified
E im forklift certified > I'm forklift certified.
E im not forklift certified > I'm not forklift certified.
E crew forman for 2 yrs > Crew foreman for 2 years.
E worked for george forman > Worked for george forman.
E asst mgr at a gas station > Asst manager at a gas station.
E ran a resturant kitchen > Ran a restaurant kitchen.
E cooked in a restaraunt > Cooked in a restaurant.
E line cook, 2 places > Line cook, 2 places.
E stocked shelves >
E stocked shelves at night > Stocked shelves at night.
E did inventory and stuff > Did inventory and stuff.
E fixed cars w/ my dad > Fixed cars with my dad.
E fixed cars w my dad >
E warehouse and picking > Warehouse and picking.
E loaded trucks 40 lbs. boxes > Loaded trucks 40 lbs. boxes.
E lifted up to 75 lbs. all day > Lifted up to 75 lbs. all day.
E iPhone repair for 2 yrs > iPhone repair for 2 years.
E node.js and react >
E i built sites in node.js for my school > I built sites in node.js for my school.
E built pcs since i was 12 > Built pcs since I was 12.
E i recieved an award > I received an award.
E i ran i/o tests > I ran i/o tests.
E my favorite class i dont remember > My favorite class I don't remember.
E worked in vancouver, bc for a year > Worked in vancouver, bc for a year.
E worked in bc canada > Worked in bc canada.
E went to u of m >
E lived in the u.s. for 10 yrs > Lived in the u.s. for 10 years.
E did im injections as a nurse >
E DID MACHINE WORK >
E machinary repair > Machinery repair
E maintainance work for the city > Maintenance work for the city.
E small buisness owner > Small business owner.
E none really >
E nothing yet >
E never had a job > Never had a job.
E never worked before but im a fast learner > Never worked before but I'm a fast learner.
E i havent worked in a yr > I haven't worked in a year.
E i wasnt late once > I wasn't late once.
E i was late once > I was late once.
E babysat for ppl in my building > Babysat for people in my building.
E helped ppl move > Helped people move.
E drove thru snow > Drove through snow.
E drive thru cashier > Drive thru cashier.
E worked the drive thru at a burger place > Worked the drive thru at a burger place.
E separate jobs, seperate schedules > Separate jobs, separate schedules.
E responsable for 12 rooms > Responsible for 12 rooms.
E made the shedule for 8 people > Made the schedule for 8 people.
E cashier for 2 yrs, never short > Cashier for 2 years, never short.
E used a pallet jack and a forklift > Used a pallet jack and a forklift.
E security guard. nights. no incidents > Security guard. Nights. No incidents.
E mowed lawns . painted houses > Mowed lawns. Painted houses.
E my exp date is 2027 >
E exp: 4 yrs >
E see resume >
E see my resume > See my resume.
E n/a >
E none >
E yes >
E i did > I did
E https://my.site >
E me@mail.test >
E 45 >
E $25 >
E B2B sales >
E OSHA 10, CPR >
E cna for 6 yrs > Cna for 6 years.
E phlebotomy >
E i help my mom, she is sick > I help my mom, she is sick.
E it was ok ig >
E kinda like security >
E retired army >
E worked at target and a deli > Worked at target and a deli.
E i know excel > I know Excel.
E im good w/ excel > I'm good with Excel.
E i use word every day > I use word every day.
E did 2 jobs at once, 60 hrs > Did 2 jobs at once, 60 hrs.
E i sold cars i also washed them > I sold cars I also washed them.
E we cleaned, i drove > We cleaned, I drove.
E i worked in victoria bc for 3 years > I worked in victoria bc for 3 years.
E i live in vancouver bc and like it > I live in vancouver bc and like it.
E i left at 3 bc my kids were small > I left at 3 because my kids were small.
E w/in 2 weeks >
E w/e shifts ok >
E i worked for u haul 3 yrs > I worked for u haul 3 years.
E ran a u pick farm > Ran a u pick farm.
E ran a wont ton stand > Ran a wont ton stand.
E they wont regret it > They won't regret it.
E iphone repair tech > iPhone repair tech.
E black friday sales > Black Friday sales.
E ill work hard >
E i, my dad, and 2 cousins > I, my dad, and 2 cousins.
W cuz its owner is my friend > Because its owner is my friend.
W because its good reputation matters to me > Because its good reputation matters to me.
W because its good pay > Because it's good pay.
W i like its close ties to town > I like its close ties to town.
W ur hiring >
W ur great >
E moved to bc last year > Moved to bc last year.
E exp cook >
E i have a class i license >
E i took a class i liked > I took a class I liked.
E i work hard and excel under pressure > I work hard and excel under pressure.
E taught type i diabetes care >
E gave im shots at a clinic >
E now im a cook > Now I'm a cook.
`.trim().split('\n').map((row) => { const [, key, typed, after] = row.match(/^(\w) (.*?) >(.*)$/); return { ask: ASKS[key], typed, after: after.trim() }; });
let good = 0; const bad = [], ok = (yes, name) => { if (yes) good++; else bad.push(name); };
let offered = 0;
for (const { ask, typed, after } of CASES) { const got = offer(typed, { ask, kind: 'text' })?.after || ''; if (got) offered++; ok(got === after, `${typed}  WANT [${after}]  GOT [${got}]`); if (process.argv.includes('--show') && got) console.log(`${typed} -> ${got}`); }
console.log(`${CASES.length} answers, ${offered} with a suggestion`);
// found by the reviewer on 12-30, and more of the same kind
for (const [typed, asks] of Object.entries({ 'any time': ['Which hours do you want off?', 'Which days off do you need? (schedule)', 'When are you available for an interview?', 'When can we call you? Days and hours', 'What hours are you unavailable?', 'When are you available to talk?', 'What days are you not available?'], 'any shift': ['Which shift do you dislike?', 'Are there shifts you avoid?', 'Which shifts did you work?', 'What shift do you work now?'], tomorrow: ['When does your vacation start?'], '2 weeks': ['When does your class schedule begin?', 'When did you start?', 'How long before you start do you need training?'], now: ['Can you start before 6 am?', 'When can you not start?'] })) for (const ask of asks) ok(!/^I can/.test(offer(typed, { ask })?.after || ''), `${typed} for: ${ask}`);
for (const [typed, asks] of Object.entries({ 'any time': ['Availability', 'Your availability:', 'When can you work?', 'What days and hours can you work?', 'Which days are you available to work?', 'What is your general availability for this position?', 'Please list your availability.'], asap: ['When can you start?', 'How soon could you start work?', 'When would you be available to start?', 'When are you able to begin?', 'What is the earliest you can start?', 'When can you start if hired?'] })) for (const ask of asks) ok(offer(typed, { ask }), `${typed} not offered for: ${ask}`);
for (const text of ['No AI please', 'No ChatGPT', 'No AI-generated answers.', 'AI-free answers only', 'AI-generated responses are discouraged', 'Applicants using AI will be removed', 'Please do not use artificial-intelligence', 'Do not use Claude or Copilot', 'Not written by AI', 'Human-written answers only', 'We want to hear from you, not a chatbot', 'Please do not use automated tools to write this', 'Answers must be written by a human.', 'Use of A.I. is banned.', 'We prefer your voice instead of AI.']) ok(noAi(text), 'wants no AI: ' + text);
for (const text of ['We build AI tools.', 'You will train AI models.', 'Our chatbot answers customers.', 'No experience needed.', 'We are a team of humans.']) ok(!noAi(text), 'no such rule: ' + text);
for (const ask of ['Do you have a green card?', 'Are you a permanent resident?', 'Work permit status', 'Are you eligible to work in the US?', 'Are you a U.S. person?', 'Do you identify as Hispanic?', 'Sexual orientation', 'Pronouns', 'Marital status', 'Any allergies?', 'Vaccinated?', 'Do you smoke?', 'Mental wellness', 'Do you have a condition that limits lifting?', 'Height and weight', 'Desired rate', 'What is your hourly rate?', 'Expected earnings', 'Bonus expectations', 'Have you ever been dismissed from a job?', 'Reason for leaving', 'Why did you leave?', 'Background check: anything to disclose?', 'Initial here', 'Were you laid off?', 'Do you have children?']) ok(!offer('i dont mind nights', { ask }), 'never here: ' + ask);
// a whole answer only where exactly that is asked
for (const [typed, ask] of [['2 weeks', 'How long was your last job?'], ['any shift', 'Which shifts can you not work?'], ['any time', 'When can you start?'], ['im available 24/7', 'Why are you a good fit?'], ['asap', 'What is your availability?'], ['2 weeks', 'When did you start your last job?'], ['2 weeks', 'How much notice do you need before you start?'], ['24/7', 'How many hours a week do you prefer?']]) ok(!/^I (?:can|have)/.test(offer(typed, { ask })?.after || ''), `${typed} for: ${ask}`);
for (const ask of ['Please sign here', 'Describe any medical condition', 'Explain any conviction', 'Do you need a visa?', 'What pay do you want?', 'Full name', 'Why were you fired?']) ok(!offer('i dont know much about it', { ask }), 'never here: ' + ask);
for (const how of [{ form: 'Please do not use AI.' }, { post: 'Applications written with ChatGPT will be rejected.' }, { kind: 'yesno' }, { kind: 'date' }, { kind: 'choice' }]) ok(!offer('i dont mind nights', { ask: ASKS.E, ...how }), 'nothing: ' + JSON.stringify(how));
ok(noAi('Answer without AI.') && !noAi('We build AI tools for hospitals.') && !noAi('Experience with AI is a plus.'), 'the no AI rule');
ok(!offer('', { ask: ASKS.E }) && !offer('i dont mind nights') && !offer('i dont '.repeat(80), { ask: ASKS.E }), 'empty, no question, too long');
for (const { ask, typed } of CASES) { const first = offer(typed, { ask }); if (first) ok(!offer(first.after, { ask }), 'offered twice: ' + first.after); }
for (const name of bad) console.log('  FAIL', name);
console.log(`better wording: ${good} good, ${bad.length} bad`); process.exitCode = bad.length ? 1 : 0;
