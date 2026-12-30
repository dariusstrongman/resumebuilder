// The check: the server fills in and never sends. The person sees every answer, answers what is open, agrees by their own hand and presses Send.
//   node check.test.mjs     SHOTS=folder keeps pictures
import path from 'node:path';
import { chromium, report, sleep, until, world } from './kit.mjs';
const t = report('check'), SHOTS = process.env.SHOTS, w = await world({ slots: 3 }), { company } = w, count = (n) => company.count(n), who = 'ann';
const browser = await chromium.launch({ args: ['--no-proxy-server'] }), runner = await w.runner(), token = w.person(who);
const page = await (await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (error) => w.errors.push('phone ' + error)); page.on('dialog', (dialog) => dialog.accept());
const shot = (name) => SHOTS && page.screenshot({ path: path.join(SHOTS, name + '.png') });
const start = async (n, plan, more = {}, options = {}) => { company.plan[n] = { one: true, ...plan }; const said = await w.add(who, 'steps', n, { company: 'Harbor ' + n, show: { place: 'Dallas, TX', pay: '$22 to $26 an hour' }, ...more }, { mode: 'review', ...options }); if (!said.ok) console.log(said); return w.settled(n, 40000); };
const api = (method, at, body) => w.api(token, method, at, body), card = async (n) => (await api('GET', 'jobs')).jobs.find((each) => each.id === w.job(n).job.id);
const sent = (n) => until(() => w.state(n)?.step === 'sent', 40000), got = (n) => company.got[n]?.[0];

try {
  // ---- nothing open ----
  let s = await start(501, {});
  t.ok(s.step === 'needs' && s.wait === 'check' && !count(501), 'filled in, waits for the person, nothing sent', s);
  await page.goto(`${runner.address}/#${token}`);
  await page.waitForSelector('#send'); await shot('1-nothing-open');
  const text = await page.textContent('#check');
  t.ok(/Dallas, TX/.test(text) && /\$22 to \$26/.test(text) && /\.pdf/.test(text), 'place, pay and the resume are on the screen', text);
  t.ok(await page.textContent('#send') === 'Send' && await page.evaluate(() => { const box = document.getElementById('send').getBoundingClientRect(); return box.bottom <= innerHeight; }), 'Send is there without scrolling');
  await page.tap('summary'); await shot('2-all-answers');
  t.ok(/authorized to work/.test(await page.textContent('dl')), 'every answer can be looked at');
  await page.tap('#send');
  t.ok(await sent(501) && count(501) === 1, 'one tap on Send, sent once', w.state(501));

  // ---- a question, a choice and a promise ----
  const vow = 'I agree to the privacy policy';
  s = await start(502, { ask: 'Which gate code do you want?', pick: ['Which shift do you want?', ['Early', 'Late', 'Night']], consent: true });
  t.ok(s.wait === 'check' && s.job.detail.asks.length === 2 && s.job.detail.agrees.length === 1 && s.job.detail.agrees[0].text.includes(vow), 'open questions and the promise, in full', s.job?.detail);
  await page.waitForFunction(() => document.querySelector('.vow'), null, { timeout: 15000 }); await shot('3-open');
  t.ok(!(await page.locator('.tick input').isChecked()) && /3 left/.test(await page.textContent('#send')), 'the box is empty and three things are left');
  const c = await card(502);
  t.ok((await api('POST', `jobs/${c.id}/send`, { seen: c.seen, answers: { 'Which gate code do you want?': '1', 'Which shift do you want?': 'Late' }, agreed: {} })).reason === 'questions', 'without the tick the server says no');
  t.ok((await api('POST', `jobs/${c.id}/send`, { seen: c.seen, answers: { 'Which gate code do you want?': '1', 'Which shift do you want?': 'Never' }, agreed: { 0: true } })).reason === 'questions', 'an answer the form does not offer is refused');
  t.ok((await api('POST', `jobs/${c.id}/send`, { seen: 'old', answers: {}, agreed: {} })).reason === 'changed', 'a Send for a screen from before is refused');
  await page.fill('#a0 input', '4711'); await page.locator('#a1 label', { hasText: 'Late' }).tap(); await page.locator('.tick').tap(); await sleep(400); await shot('4-answered');
  await page.tap('#send');
  t.ok(await sent(502) && count(502) === 1, 'sent once', w.state(502));
  t.ok(JSON.stringify(got(502)).includes('4711') && JSON.stringify(got(502)).includes('Late') && /privacy policy[^\]]*true/.test(JSON.stringify(got(502))), 'their answers and their tick arrived', got(502));

  // ---- a promise nobody ticked ----
  s = await start(503, { consent: true }, { agreed: [{ ask: vow, text: vow, kind: 'tick', said: 'yes' }] });
  t.ok(s.wait === 'check' && s.job.detail.agrees.length === 1 && !count(503), 'a tick somebody else hands over does not count', s);
  // the words change after they agreed
  company.plan[503].script = `for (const each of document.querySelectorAll('label')) if (/privacy/.test(each.textContent)) each.append(' and to being called at night');`;
  let k = await card(503);
  await api('POST', `jobs/${k.id}/send`, { seen: k.seen, answers: {}, agreed: { 0: true } });
  s = await until(() => { const at = w.state(503); return at.wait === 'check' && at.job.detail.agrees[0]?.text.includes('at night') && at; }, 40000);
  t.ok(s && !count(503), 'other words than they agreed to: asked again, not sent', w.state(503));

  // ---- a question that comes up later ----
  s = await start(504, {});
  company.plan[504].ask = 'What is your middle name?';
  k = await card(504);
  await api('POST', `jobs/${k.id}/send`, { seen: k.seen, answers: {}, agreed: {} });
  s = await until(() => { const at = w.state(504); return at.wait === 'check' && at.job.detail.asks.length && at; }, 40000);
  t.ok(s && !count(504), 'a new question: back to the person, not sent', w.state(504));
  for (const n of [503, 504]) await api('DELETE', 'jobs/' + (await card(n)).id);

  // ---- several in a row ----
  for (const n of [511, 512, 513]) await start(n, n === 512 ? { pick: ['Do you have a forklift license?', ['Yes', 'No']] } : {});
  await page.waitForFunction(() => /Ready to check: 3/.test(document.querySelector('#check .state')?.textContent), null, { timeout: 15000 });
  const waits = [];
  for (let i = 0; i < 3; i++) {
    const title = await page.textContent('#check .under');
    if (await page.locator('#a0').count()) await page.locator('#a0 label', { hasText: 'Yes' }).tap();
    const from = Date.now(); await page.tap('#send');
    await page.waitForFunction((before) => document.querySelector('#check .under')?.textContent !== before, title); waits.push(Date.now() - from);
  }
  t.ok(Math.max(...waits) < 700, 'the next job is there at once, ms: ' + waits.join(', '));
  t.ok(await sent(511) && await sent(512) && await sent(513) && [511, 512, 513].every((n) => count(n) === 1), 'all three went out once, while the person went on');

  // ---- a job they don't want ----
  await start(521, {});
  await page.waitForFunction(() => /Harbor 521/.test(document.querySelector('#check .under')?.textContent), null, { timeout: 15000 });
  await page.getByRole('button', { name: 'Don\'t apply' }).tap(); await sleep(800);
  t.ok(!w.job(521) && !count(521), 'gone, and nothing was sent');
  // ---- handed over by the dashboard ----
  const { application, uuid } = await import('./kit.mjs'), raw = application('steps', 525, { approvedAt: Date.now(), show: { place: 'Plano, TX', pay: '$20' } });
  company.plan[525] = { one: true };
  const handed = await api('POST', 'jobs', { facts: { authorized: 'yes', sponsor: 'no' }, applications: [raw, { ...raw, id: uuid(526), url: 'https://example.com/x' }, { ...application('steps', 527), approvedAt: 0 }] });
  t.ok(handed.ok && handed.jobs.length === 1 && handed.jobs[0].place === 'Plano, TX' && handed.refused.map(({ reason }) => reason).join() === 'site,approval', 'jobs are handed over, a bad one or one without their pick is refused', handed);
  t.ok((await w.settled(525, 40000)).wait === 'check' && !count(525) && (await api('GET', 'jobs')).sites.includes('steps'), 'it is filled in and waits');
  await api('DELETE', 'jobs/' + uuid(525));

  // ---- the other two modes ----
  s = await start(531, {}, {}, { mode: 'auto' }); const s2 = await start(532, {}, {}, { mode: 'hybrid', strong: true });
  t.ok(s.wait === 'check' && s2.wait === 'check' && !count(531) && !count(532), 'Hybrid and Auto are locked: they wait for the person too');
  w.store.modes = { auto: true, hybrid: true };
  s = await start(533, {}, {}, { mode: 'auto' });
  t.ok(s.step === 'sent' && count(533) === 1, 'opened, Auto sends what has nothing open', s);
  s = await start(534, { consent: true }, {}, { mode: 'auto' });
  t.ok(s.wait === 'check' && !count(534), 'Auto: a promise still waits for the person', s);
  s = await start(535, { ask: 'Which gate code do you want?' }, {}, { mode: 'auto' });
  t.ok(s.wait === 'check' && !count(535), 'Auto: an open question still waits', s);
  s = await start(536, {}, {}, { mode: 'hybrid', strong: true });
  t.ok(s.step === 'sent' && count(536) === 1, 'Hybrid sends a strong match with nothing open', s);
  s = await start(537, {}, {}, { mode: 'hybrid' });
  t.ok(s.wait === 'check' && !count(537), 'Hybrid: any other match waits', s);
  await shot('5-list');
  t.ok(!w.errors.length, 'no errors', w.errors);
} catch (error) { t.ok(false, String(error.stack || error), w.errors); await shot('fail'); }
await browser.close(); await w.shut();
process.exit(t.end() ? 1 : 0);
