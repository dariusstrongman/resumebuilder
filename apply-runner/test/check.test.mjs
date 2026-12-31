// The rest of the phone page, next to modes.test.mjs: every kind of question on the card, answers from before, answers the page put in itself, jobs handed over
// by the dashboard, and the same job twice. Only Review is open here, as in modes.json.
//   node check.test.mjs     SHOTS=folder keeps pictures
import path from 'node:path';
import { application, chromium, report, sleep, until, uuid, world } from './kit.mjs';
const t = report('check'), SHOTS = process.env.SHOTS, w = await world({ slots: 3, modes: { review: { open: true }, hybrid: { open: false }, auto: { open: false } } }), { company } = w, count = (n) => company.count(n), who = 'ann';
const browser = await chromium.launch({ args: ['--no-proxy-server'] }), runner = await w.runner(), token = w.person(who);
const page = await (await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (error) => w.errors.push('phone ' + error)); page.on('dialog', (dialog) => dialog.accept());
const shot = (name) => SHOTS && page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true });
const start = async (n, plan, more = {}) => { company.plan[n] = { one: true, ...plan }; const said = await w.add(who, 'steps', n, { company: 'Harbor ' + n, show: { place: 'Dallas, TX', pay: '$22 to $26 an hour' }, ...more }); if (!said.ok) console.log(said); return w.settled(n, 40000); };
const api = (method, at, body) => w.api(token, method, at, body), card = (n) => w.store.cardOf(w.job(n)), got = (n) => JSON.stringify(company.got[n]?.[0]);
const sent = (n) => until(() => w.state(n)?.step === 'sent' && count(n) === 1, 40000), again = (n, test) => until(() => { const now = w.state(n); return now.wait === 'review' && test(card(n)) && now; }, 40000);
const shows = (n) => page.waitForFunction((name) => document.querySelector('#deck .under')?.textContent.includes(name), 'Harbor ' + n, { timeout: 15000 }), press = () => page.getByRole('button', { name: 'Send', exact: true }).tap(), send = page.locator('#deck .send');
const TICKS = `<fieldset><legend>Which licenses do you have?*</legend>${['Forklift', 'CDL', 'None of these'].map((each, i) => `<label><input type="checkbox" name="lic" id="l${i}"> ${each}</label>`).join('')}</fieldset>`;

try {
  await page.goto(`${runner.address}/#${token}`);
  // ---- the look of a card with nothing open ----
  let s = await start(601, {}); await shows(601); await shot('1-nothing-open');
  const text = await page.textContent('#deck');
  t.ok(s.wait === 'review' && !count(601) && /Dallas, TX/.test(text) && /\$22 to \$26/.test(text), 'place and pay are on the card', text.slice(0, 300));
  t.ok(await send.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight), 'Send is there without scrolling');
  t.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'nothing is wider than the phone');
  await press(); t.ok(await sent(601), 'one tap, sent once', w.state(601));

  // ---- a question that always stops, and an answer from before ----
  const own = 'What is your middle name?', shift = 'Which shift do you want?';
  s = await start(602, { ask: own, pick: [shift, ['Early', 'Late', 'Night']] }); await shows(602);
  t.ok(await send.isDisabled() && /2 left/.test(await send.textContent()), 'two answers are missing, and the button says so', card(602));
  await page.locator('#deck input[type=text]').fill('Lou'); await page.getByRole('button', { name: 'Late', exact: true }).tap(); await press();
  t.ok(await sent(602) && got(602).includes('Lou') && got(602).includes('Late'), 'both arrive', got(602));
  s = await start(603, { ask: own, pick: [shift, ['Early', 'Late', 'Night']] }); await shows(603); await shot('2-from-before');
  t.ok(await page.locator('#deck input[type=text]').inputValue() === 'Lou' && /Your answer from before/.test(await page.textContent('#deck')), 'the answer from before stands there, marked');
  t.ok(await page.locator('#deck .choice[aria-pressed=true]').count() === 0 && /1 left/.test(await send.textContent()), 'the shift is asked again: it may be another one at another company');
  await page.locator('#deck input[type=text]').fill('Lee'); await page.getByRole('button', { name: 'Early', exact: true }).tap(); await press();
  t.ok(await sent(603) && got(603).includes('Lee') && !got(603).includes('Lou'), 'and it can be changed', got(603));

  // ---- tick all that apply ----
  s = await start(604, { extraHtml: TICKS });
  const ticks = card(604).asks.find((each) => each.kind === 'many');
  if (t.ok(s.wait === 'review' && ticks?.options.length === 3, 'a question with several ticks is on the card', [s.code, card(604)])) {
    t.ok((await w.send(604, { answers: { [ticks.ask]: ['Forklift', 'Pilot'] } })).reason === 'questions' && (await w.send(604, { answers: { [ticks.ask]: [] } })).reason === 'questions', 'a choice the form does not have, or none at all, is refused');
    await shows(604); await shot('3-ticks'); await page.locator('#deck .pick', { hasText: 'Forklift' }).tap(); await page.locator('#deck .pick', { hasText: 'CDL' }).tap(); await press();
    t.ok(await sent(604) && /Forklift",true/.test(got(604)) && /CDL",true/.test(got(604)) && /None of these",false/.test(got(604)), 'exactly their ticks arrive, once', [w.state(604), got(604)]);
  }

  // ---- what the resume shows stands ready for one tap, and is not filled in by itself ----
  s = await start(640, { ask: 'What is your full legal name?' });
  t.ok(s.wait === 'review' && card(640).asks[0]?.paper && !card(640).asks[0].now && !count(640), 'the name on the resume is offered, not filled in', card(640));
  t.ok(card(640).asks[0].group === 'facts' && card(640).asks[0].input === 'text' && Object.keys(card(640).asks[0]).every((key) => ['ask', 'note', 'kind', 'options', 'max', 'now', 'paper', 'group', 'input', 'number', 'picks', 'remember'].includes(key)), 'the card knows how to show it, and gets nothing else', card(640).asks[0]);
  await shows(640); t.ok(/From your resume. Is it right/.test(await page.textContent('#deck')) && await page.locator('#deck input[type=text]').inputValue() === card(640).asks[0].paper, 'the card says where it is from');
  const paper = card(640).asks[0].paper; await press();
  t.ok(await sent(640) && got(640).includes(paper), 'one tap and it goes', [w.state(640), got(640)]);

  // ---- the page put something in by itself ----
  s = await start(605, { ask: 'Who told you about this job?', script: "document.getElementById('x').value = 'A friend';" });
  t.ok(s.wait === 'review' && card(605).asks[0]?.now === 'A friend' && !count(605), 'what the page put in is a question, not an answer of theirs', card(605));
  await shows(605); await shot('4-page-put-in'); t.ok(/page filled this in/.test(await page.textContent('#deck')), 'the card says so');
  await page.locator('#deck input[type=text]').fill('Nobody'); await press();
  t.ok(await sent(605) && got(605).includes('Nobody') && !got(605).includes('A friend'), 'their own answer goes, not the page\'s', [w.state(605), got(605)]);

  // ---- "did a bot fill this in" ----
  s = await start(606, { bot: true }); const bot = card(606).asks[0];
  await shows(606); t.ok(/Please answer truthfully/.test(await page.textContent('#deck')) && await page.locator('#deck .choice[aria-pressed=true]').count() === 0, 'a question about us: they are told a program fills it in, and nothing is chosen for them', bot);
  await w.send(606, { answers: { [bot.ask]: 'No' } }); s = await until(() => { const now = w.state(606); return now.code === 'honest' && now; }, 40000);
  t.ok(s && !count(606), 'an answer that hides us is not sent', w.state(606));

  // ---- what they saw is not what is there now ----
  await start(607, {}); company.plan[607].ask = own; await w.send(607);
  t.ok(await again(607, (now) => now.asks.length === 1) && !count(607), 'a new question after Send: back to the person, not sent', w.state(607));
  await start(608, { consent: true }, { agreed: [{ ask: 'I agree to the privacy policy*', text: 'I agree to the privacy policy*', kind: 'tick', answer: true }] });
  t.ok(card(608).agreements.length === 1 && !count(608), 'a tick handed over by somebody else does not count', card(608));
  for (const n of [607, 608]) await api('DELETE', 'jobs/' + uuid(n));

  // ---- a job they don't want ----
  await start(609, {}); await shows(609); await page.getByRole('button', { name: "Don't send" }).tap();
  t.ok(await until(() => !w.job(609), 5000) && !count(609), 'gone, and nothing was sent');

  // ---- handed over by the dashboard ----
  const raw = application('steps', 610, { approvedAt: Date.now(), show: { place: 'Plano, TX', pay: '$20' } }); company.plan[610] = { one: true };
  const handed = await api('POST', 'jobs', { facts: { authorized: 'yes', sponsor: 'no' }, applications: [raw, { ...raw, id: uuid(611), url: 'https://example.com/x' }, { ...application('steps', 612), approvedAt: 0 }, null] });
  t.ok(handed.ok && handed.jobs.length === 1 && handed.jobs[0].place === 'Plano, TX' && handed.refused.length === 3 && !w.job(611) && !w.job(612), 'good ones are taken, a wrong site, one without their pick and an empty one are not', handed);
  t.ok((await w.settled(610, 40000)).wait === 'review' && !count(610) && (await api('GET', 'jobs')).sites.sort().join() === 'greenhouse,hireology,lever,steps', 'it is filled in and waits', w.state(610));
  t.ok((await api('POST', 'jobs', { applications: Array(26).fill(raw) })).status === 400 && (await w.api('nonsense', 'POST', 'jobs', { applications: [raw] })).status === 401, 'not more than 25 at once, and not without the link');
  await api('DELETE', 'jobs/' + uuid(610));

  // ---- the same job under two ids, the first one waits with its page open ----
  s = await start(613, { check: 'before' }); const opened = () => company.log.filter((each) => each.path === '/job/613').length, was = opened();
  await w.add(who, 'steps', 613, { id: uuid(9613) }); const twin = await w.settled(9613, 40000);
  t.ok(s.wait === 'live' && twin.code === 'twin' && opened() === was, 'the second one is not opened: the first may still press a "Next" that sends', [s.code, twin, was, opened()]);
  await until(() => runner.sessions.get(uuid(613))?.page, 5000); await runner.sessions.get(uuid(613)).page.frameLocator('iframe').locator('button').click(); await until(() => w.state(613).wait === 'review', 30000); await w.send(613);
  t.ok(await sent(613), 'the first one goes on and is sent once', w.state(613));

  // ---- a question on the second page: that page can't be opened again, so it stays open while they answer, and is sent from there ----
  const TWO = `const last = document.getElementById('final'), next = document.createElement('button'); next.type = 'button'; next.id = 'next'; next.textContent = 'Save and continue'; last.replaceWith(next);
    next.onclick = () => { for (const el of [...form.children]) el.style.display = 'none'; form.dataset.step = 'two'; form.insertAdjacentHTML('beforeend', '<label for="w">What made you pick this shop?*</label><input id="w" required><label for="d">First day you could start at this shop*</label><input id="d" type="date" required>'); form.append(last); };`;
  const was_ = w.store.systems.steps; w.store.systems.steps = { ...was_, restart: false };   // the way it is on real systems: a "Next" may have been the send button
  s = await start(614, { script: TWO }); await shows(614); await shot('6-second-page');
  t.ok(s.wait === 'review' && s.step === 'filling' && card(614).asks.map(({ kind }) => kind).join() === 'text,date' && !count(614), 'the second page asks on the card, and stays open', [s, card(614)]);
  const loads = () => company.log.filter((each) => each.path === '/job/614').length, before = loads();
  await page.locator('#deck input[type=text]').fill('It is close to home'); await page.locator('#deck input[type=date]').fill('2027-01-11'); await press();
  t.ok(await sent(614) && got(614).includes('It is close to home') && got(614).includes('2027-01-11') && loads() === before, 'their words go in on that very page, and it is sent once', [w.state(614), got(614), before, loads()]); w.store.systems.steps = was_;

  // ---- companies they ruled out ----
  t.ok((await w.store.add(who, application('steps', 615, { company: 'Harbor Foods LLC' }), { facts: { neverApply: ['harbor foods'] } })).reason === 'never-apply' && !w.job(615), 'a company they never want is refused before anything is opened');
  t.ok(!w.errors.length, 'no errors', w.errors);
} catch (error) { t.ok(false, String(error.stack || error), w.errors); await shot('fail'); }
await browser.close(); await w.shut();
process.exit(t.end() ? 1 : 0);
