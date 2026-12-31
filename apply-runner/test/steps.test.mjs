// Every way a job can end, limits, switches, sites that say no. All against the fake company server.
import { ANSWERS, report, uuid, world } from './kit.mjs';
import { robotsAllow, asksAboutUs, untrue } from '../src/rules-server.mjs';
const t = report('steps'), w = await world({ slots: 4 }), { company } = w, count = (n) => company.count(n);
const one = { one: true };
Object.assign(company.plan, {
  103: { ...one, bot: true }, 113: { ...one, pick: ['Was this form filled in by a third-party service?', ['Yes', 'No']] },  104: { status: 429 }, 105: { denied: true }, 106: { closed: true }, 107: { ...one, wait: 200, script: "window.stay = 1" }, 108: { extra: false, go: 'code' }, 109: { refuse: 'questions' }, 110: { early: 'contact', lost: true },
  111: { ...one, slow: 4000 }, 112: { go: 'invalid' }
});
const add = (person, site, n, more, options) => { w.person(person); return w.add(person, site, n, more, options); };
await add('ann', 'greenhouse', 101); await add('bob', 'steps', 102);
await add('cat', 'steps', 103, { answers: [{ ask: 'Did you use a bot or an automated tool to fill in this application?', answer: 'No' }] });
await add('dee', 'steps', 113, { answers: [{ ask: 'Was this form filled in by a third-party service?', answer: 'No' }] }); await add('eve', 'greenhouse', 106); await add('gus', 'steps', 108); await add('hal', 'steps', 109); await add('ivy', 'steps', 110); await add('jon', 'steps', 111); await add('kim', 'greenhouse', 112);
await w.runner();
let s = await w.settled(101); t.ok(s.step === 'sent' && count(101) === 1 && /Thank you/.test(s.job.proof), 'Greenhouse: sent once, with proof', s);
s = await w.settled(102); t.ok(s.step === 'sent' && count(102) === 1 && s.job.plan.length >= 5, 'a form of four pages: sent once', s);
s = await w.settled(103); t.ok(s.step === 'needs' && !count(103), 'a question about bots goes to the person, also when they answered it before', s);
s = await w.settled(113); t.ok(s.step === 'needs' && s.code === 'honest' && !count(113), 'and an answer that hides us is never sent from here', s);
s = await w.settled(106); t.ok(s.step === 'failed' && s.code === 'closed-job', 'a closed job: failed', s);
s = await w.settled(108); t.ok(s.step === 'held' && count(108) === 1 && s.live, 'in, but a code is needed: confirm with employer, and the page is open for it', s);
s = await w.settled(109); t.ok(s.step === 'needs' && s.code === 'refused' && !count(109), 'the page refuses an answer: needs you', s);
s = await w.settled(110); t.ok(s.step === 'needs' && s.code === 'gone' && count(110) === 1, 'a "Next" that sent without a word: needs you', [count(110), s.job.tries, company.log.filter((each) => /\/110/.test(each.path || each.url)).map((each) => [each.method, each.path || each.url]), s]);
s = await w.settled(111); t.ok(s.step === 'sent' && count(111) === 1, 'a slow page', s);
s = await w.settled(112); t.ok(s.step === 'needs' && s.code === 'refused' && count(112) === 1, 'the site did not take it after the click: needs you, no second click', s);
const agent = company.log.find((each) => /greenhouse/.test(each.host)).agent;
t.ok(/HeadlessChrome/.test(agent) && /AtshackApplyRunner\/0\.1/.test(agent), 'the request says what we are', agent);

// ---- never twice, limits ----
await add('ann', 'greenhouse', 101, { id: uuid(9101), company: 'Another name' }); await add('ivy', 'steps', 110, { id: uuid(9110) });
s = await w.settled(9101); t.ok(s.code === 'duplicate' && count(101) === 1, 'the same job again under another id: refused', s);
s = await w.settled(9110); t.ok(s.code === 'duplicate' && count(110) === 1 && !s.job.tries, 'also when nobody knows if it was sent', s);
w.person('lea', { limit: 1, tz: 'Pacific/Auckland' });
for (const n of [121, 122]) await w.add('lea', 'greenhouse', n);
await w.settled(121); s = await w.settled(122); t.ok(s.code === 'daily' && count(121) === 1 && !count(122), 'one a day means one', s);
await add('max', 'greenhouse', 123, { company: 'Harbor Co' }); await add('max', 'greenhouse', 124, { company: 'Harbor Co, Inc.' }); await add('max', 'greenhouse', 125, { company: 'HARBOR CO' });
await w.settled(123); await w.settled(124); s = await w.settled(125); t.ok(s.code === 'company-limit' && !count(125) && count(124) === 1, 'the third one to the same company in 30 days: refused', s);
await add('ned', 'greenhouse', 126, { approvedAt: Date.now() - 2 * 86400000 }).then((said) => t.ok(said.reason === 'approval', 'an old approval is not taken', said));

// ---- switches, and sites that say no ----
await add('oda', 'greenhouse', 104); s = await w.settled(104);
t.ok(s.code === 'chrome-only' && company.log.filter((each) => each.path.includes('/104')).length === 1, '429: one request, never a second one, Chrome only', s);
t.ok((await add('pam', 'greenhouse', 130)).reason === 'chrome-only', 'from then on nobody is sent there from the servers');
w.store.run("delete from switches where name like 'host:%'");
await add('pia', 'greenhouse', 105); s = await w.settled(105); t.ok(s.code === 'chrome-only' && !count(105), 'a page that says no to programs in words', s);
w.store.run("delete from switches where name like 'host:%'");
w.store.setSwitch('lever', 'chrome', 'test'); t.ok((await add('quy', 'lever', 131)).reason === 'chrome-only', 'a system that is switched to Chrome');
w.store.setSwitch('lever', 'off', 'test'); t.ok((await add('quy', 'lever', 131)).reason === 'server-off', 'a system that is switched off');
company.robots = 'User-agent: *\nDisallow: /harborco1/*/apply\n\nUser-agent: AtshackApplyRunner\nDisallow: /harborco1/\n'; await add('rob', 'hireology', 132); s = await w.settled(132);
t.ok(s.code === 'chrome-only' && !company.log.some((each) => /hireology/.test(each.host) && each.path !== '/robots.txt'), 'robots.txt names us: not one page is opened', s);
company.robots = '';

// ---- small rules ----
t.ok(robotsAllow('User-agent: *\nDisallow: /\nAllow: /acme/', 'https://x.example/acme/jobs/1') && !robotsAllow('User-agent: *\nDisallow: /*/apply$', 'https://x.example/a/apply') && robotsAllow('User-agent: Googlebot\nDisallow: /', 'https://x.example/a') && !robotsAllow('User-agent: a\nUser-agent: AtshackApplyRunner\nDisallow: /a # x', 'https://x.example/a'), 'robots.txt is read as RFC 9309 says');
t.ok(['Did you use AI to complete this application?', 'Are you a robot?', 'Was this application submitted by an automated tool or a third-party service?', 'I personally completed this application'].every(asksAboutUs) && !['Do you have experience with test automation?', 'How many years have you worked with AI?', 'Are you familiar with robots?', 'Have you applied here before?'].some(asksAboutUs), 'which questions are about us');
t.ok(untrue([['Did you use AI to fill in this form?', 'No']]) && !untrue([['Did you use AI to fill in this form?', 'Yes, a service filled it in']]) && untrue([['I personally completed this application', 'Yes']]), 'and which answers would be a lie');
t.ok(!w.errors.length, 'no errors', w.errors);
await w.shut();
process.exit(t.end() ? 1 : 0);
