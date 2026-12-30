// Who presses Send: Review, Hybrid and Auto, the card on the phone, agreements word for word, and the locks.
//   node modes.test.mjs [part of a name]     SHOTS=folder keeps pictures
import fs from 'node:fs';
import path from 'node:path';
import { alone, covered, modeOf } from '../src/modes.mjs';
import { chromium, report, sleep, until, uuid, world, OPEN, ON } from './kit.mjs';
import { Store } from '../src/store.mjs';
const only = process.argv[2], t = report('modes ' + (only || '')), SHOTS = process.env.SHOTS, w = await world({ slots: 4, holdMs: 45000 }), { company } = w, count = (n) => company.count(n);
const TERMS = `<div style="height:90px;overflow:auto" id="terms"><h3>Applicant statement</h3><p>I certify that all answers are true.</p><p>I understand that a false answer may end my employment.</p><p>See the <a href="https://steps.example/privacy">privacy notice</a>.</p></div><label><input type="checkbox" id="c2" required> I agree to the applicant statement*</label>`;
const locked = JSON.parse(fs.readFileSync(new URL('../modes.json', import.meta.url)));
const runner = await w.runner(), browser = await chromium.launch({ args: ['--no-proxy-server'] });
const phone = async (person) => { const page = await (await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage(); page.on('pageerror', (error) => w.errors.push('phone ' + error)); page.on('dialog', (dialog) => dialog.accept()); await page.goto(`${runner.address}/#${w.store.link(person)}`); return page; };
const shot = (page, name) => SHOTS && page.screenshot({ path: path.join(SHOTS, name + '.png'), fullPage: true });
const add = async (person, n, mode, plan = {}, more = {}) => { w.person(person, { mode }); company.plan[n] = { one: true, ...plan }; return w.add(person, 'steps', n, more); };
const sent = (n) => until(() => w.state(n).step === 'sent' && count(n) === 1, 30000);
const send = (page) => page.getByRole('button', { name: 'Send', exact: true });

const cases = {
  async 'locks'() {
    t.ok(modeOf('auto', locked) === 'review' && modeOf('hybrid', locked) === 'review' && modeOf('review', locked) === 'review' && modeOf('nonsense', OPEN) === 'review' && modeOf('constructor', OPEN) === 'review', 'in the real file only Review is open');
    w.person('loc', { mode: 'auto' });   // chosen while it was open, locked since
    const store = new Store(w.file, w.store.box, w.engine, { switches: ON, modes: locked });
    t.ok(store.mode('loc') === 'review' && store.setMode('loc', 'hybrid') === false && new Store(w.file, w.store.box, w.engine, { switches: ON }).mode('loc') === 'review', 'a locked mode can\'t be chosen, and whoever had it is back in Review');
    const { default: real } = { default: JSON.parse(fs.readFileSync(new URL('../switches.json', import.meta.url))) };
    t.ok(Object.values(real).every(({ server, restart }) => server !== 'on' && !restart), 'every real system is off');
    const off = path.join(w.dir, 'off.db'), state = (switches) => new Store(off, w.store.box, w.engine, { switches }).switchOf('steps', 'steps.example').state;
    t.ok(state({ steps: { server: 'on', why: '' } }) === 'on' && state({ steps: { server: 'off', why: '' } }) === 'off' && state({ steps: { server: 'on', why: '' } }) === 'off', 'a system set to off in the file is off at the next start, and does not come back by itself');
    t.ok(alone('hybrid', 85) && !alone('hybrid', 84) && !alone('hybrid', undefined) && !alone('hybrid', '99') && !alone('review', 100) && alone('auto', 1), 'strong starts at 85, and no number is not strong');
    const go = { shown: [['A', '1'], ['B', '2']], agreed: ['C'] };
    t.ok(covered(go, [['A', '1'], ['C', 'x']]) && !covered(go, [['A', '2']]) && !covered(go, [['A', '1'], ['A', '1']]) && !covered(go, [['A', '1'], ['D', '4']]) && !covered(null, []), 'Send covers what was on the screen and nothing more');
  },
  async 'review'() {
    await add('rea', 501, undefined, {}, { pay: '$24 to $28 an hour' }); w.store.run("update people set mode = 'review' where id = 'rea'");
    const s = await w.settled(501); await sleep(1500);
    t.ok(s.wait === 'review' && s.code === 'review' && !count(501) && await until(() => !runner.sessions.size || ![...runner.sessions.keys()].includes(uuid(501)), 5000), 'Review: filled in, read back, not sent, and no browser waits', s);
    t.ok((await w.send(501, { seal: 'x'.repeat(32) })).reason === 'changed' && (await w.send(501, { person: 'bob' }).catch(() => ({}))).ok !== true && !count(501), 'a Send for another card, or by somebody else, does nothing');
    const page = await phone('rea'); await page.waitForSelector('#deck article'); await shot(page, 'review');
    const text = await page.locator('#deck').innerText();
    t.ok(/Dispatch Coordinator/.test(text) && /Harbor Co 501/.test(text) && /\$24 to \$28 an hour/.test(text) && /Robin-Vale\.pdf/.test(text) && /What we filled in/.test(text), 'the card says job, company, pay and which resume goes', text);
    await page.getByRole('button', { name: /Robin-Vale\.pdf/ }).tap(); await page.waitForSelector('#deck a[download]'); t.ok(/Robin/.test(await page.locator('#deck .words').first().innerText()), 'the resume opens there');
    await send(page).tap(); t.ok(await sent(501), 'one tap on Send, and it goes out once', [w.state(501), count(501)]);
    t.ok((await w.send(501).catch(() => ({ ok: false }))).ok === false, 'a second Send does nothing');
  },
  async 'everything on one card'() {
    await add('one', 502, 'auto', { ask: 'How many pallets can you move in an hour?', pick: ['Which shift do you want?', ['Early', 'Late', 'Night']], extraHtml: TERMS + '<label for="sg">Signature (type your full legal name)*</label><input id="sg" required>' });
    const s = await w.settled(502), card = w.store.cardOf(w.job(502));
    t.ok(s.wait === 'review' && s.code === 'question' && !count(502) && card.asks.length === 2 && card.agreements.length === 2 && !card.stops.length, 'also in Auto: questions, an agreement and a signature go to the person', card);
    const tick = card.agreements.find((each) => each.kind === 'tick');
    t.ok(['Applicant statement', 'I certify that all answers are true.', 'I understand that a false answer may end my employment.', 'I agree to the applicant statement'].every((line) => tick.text.includes(line)) && tick.links[0].href === 'https://steps.example/privacy', 'the agreement is there in full, with the notice it links to', tick);
    const page = await phone('one'); await page.waitForSelector('#deck article'); await shot(page, 'card');
    t.ok(await page.locator('#deck .send').isDisabled() && await page.locator('#deck input[type=checkbox]:checked').count() === 0, 'nothing is ticked for them, and Send waits for all of it');
    t.ok((await w.send(502, { answers: { 'How many pallets can you move in an hour?': '30', 'Which shift do you want?': 'Late' }, agreed: [] })).reason === 'questions' && (await w.send(502, { answers: { 'How many pallets can you move in an hour?': '30', 'Which shift do you want?': 'Noon' }, agreed: [true, 'Robin Vale'] })).reason === 'questions', 'the server does not take it without their tick, or with a choice the form does not have');
    await page.locator('#deck input[type=text]').first().fill('30'); await page.getByRole('button', { name: 'Late', exact: true }).tap(); await page.locator('#deck input[type=checkbox]').tap(); await page.locator('#deck .agree input[type=text]').fill('Robin Vale'); await shot(page, 'card-done');
    await send(page).tap(); const ok = await sent(502), got = company.got[502]?.[0] || [];
    t.ok(ok && got.some(([ask, value]) => /applicant statement/.test(ask) && value === true) && got.some(([ask, value]) => /Signature/.test(ask) && value === 'Robin Vale') && got.some(([, value]) => value === 'Late') && got.some(([, value]) => value === '30'), 'one Send for all of it: their answers, their tick and their name arrive, once', [w.state(502), got]);
  },
  async 'changed words'() {
    await add('cha', 503, 'auto', { extraHtml: TERMS }); await w.settled(503);
    company.plan[503].extraHtml = TERMS.replace('may end my employment', 'may end my employment, and I give up my right to sue');
    await w.send(503, { agreed: [true] }); let s = await until(() => { const now = w.state(503); return now.wait === 'review' && now; }, 30000);
    t.ok(s && !count(503) && /right to sue/.test(w.store.cardOf(w.job(503)).agreements[0]?.text), 'the text changed after their tick: not ticked, not sent, asked again with the new words', s);
    await w.send(503, { agreed: [true] }); t.ok(await sent(503), 'and after their new tick it goes', w.state(503));
    await add('chb', 504, 'review'); await w.settled(504); company.plan[504].pick = ['Do you have a dog?', ['Yes', 'No']];
    await w.send(504); s = await until(() => { const now = w.state(504); return now.wait === 'review' && now.code === 'question' && now; }, 30000);
    t.ok(s && !count(504), 'a new question after Send: back to the person', w.state(504));
  },
  async 'folded text'() {
    await add('fol', 505, 'auto', { extraHtml: '<div><p>Terms</p><p style="display:none">You pay us 500 dollars if you leave within a year of your first day.</p><label><input type="checkbox" id="c3" required> I agree to the terms*</label></div>' });
    const s = await w.settled(505); t.ok(s.wait === 'live' && s.code === 'sign' && !count(505), 'a text that is folded away is not shown as the full text: they see the page itself', s);
    w.store.stopAll('fol'); t.ok(await until(() => w.state(505).code === 'stopped' && !runner.sessions.has(uuid(505)), 8000), 'and Stop closes that page too', w.state(505));
  },
  async 'hybrid'() {
    await add('hya', 506, 'hybrid', {}, { match: 91 }); await add('hyb', 507, 'hybrid', {}, { match: 70 }); await add('hyc', 508, 'hybrid', { ask: 'Which gate?' }, { match: 95 }); await add('hyd', 509, 'hybrid', {}, { match: undefined });
    const [, b, c, d] = await Promise.all([506, 507, 508, 509].map((n) => w.settled(n, 60000)));
    t.ok(count(506) === 1 && w.state(506).step === 'sent', 'Hybrid: a strong match with nothing open goes by itself', w.state(506));
    t.ok(b.code === 'review' && c.code === 'question' && d.code === 'review' && !count(507) && !count(508) && !count(509), 'a weaker one, one with a question and one without a number wait', [b.code, c.code, d.code]);
  },
  async 'auto'() {
    await add('aua', 511, 'auto', {}, { match: 12 }); await add('aub', 512, 'auto', { check: 'before' }); await add('auc', 513, 'auto', { signin: true }); await add('aud', 514, 'auto', { extraHtml: TERMS });
    const [a, b, c, d] = await Promise.all([511, 512, 513, 514].map((n) => w.settled(n, 60000)));
    t.ok(a.step === 'sent' && count(511) === 1, 'Auto: nothing open goes by itself', a);
    t.ok(b.code === 'captcha' && b.wait === 'live' && c.code === 'signin' && c.wait === 'live' && d.code === 'question' && d.wait === 'review' && ![512, 513, 514].some(count), 'a bot check, a sign-in and an agreement go to the person, in Auto too', [b, c, d].map((each) => [each.code, each.wait]));
    w.store.stopAll('aub'); w.store.stopAll('auc');
    t.ok(await until(() => w.state(512).code === 'stopped' && w.state(513).code === 'stopped', 8000), 'Stop also closes a page that waits for them', [w.state(512).code, w.state(513).code]);
  },
  async 'after a check'() {   // Review, and they answered a check on the page: that page stays open, so the check is not asked twice
    await add('aft', 515, 'review', { check: 'before' }); await w.settled(515); const session = runner.sessions.get(uuid(515)); await until(() => session.page, 5000);
    await session.page.frameLocator('iframe').locator('button').click();
    const s = await until(() => { const now = w.state(515); return now.wait === 'review' && now; }, 30000), opened = company.log.filter((each) => each.path === '/job/515').length;
    t.ok(s && s.step === 'filling' && !count(515) && runner.sessions.has(uuid(515)), 'after their check the page waits for Send', s);
    await sleep(2500); const from = Date.now(); t.ok((await w.send(515)).ok && await sent(515) && company.log.filter((each) => each.path === '/job/515').length === opened, `Send goes out from the same page, ${Date.now() - from} ms`, w.state(515));
  },
  async 'stop file'() {
    const file = path.join(w.dir, 'STOP'); await add('sto', 516, 'review'); await w.settled(516); fs.writeFileSync(file, '');
    await w.send(516); await add('stp', 517, 'auto'); await sleep(4000);
    t.ok(!count(516) && !count(517) && w.state(516).step === 'queued' && w.state(517).step === 'queued', 'the stop button for everything: nothing starts, nothing is lost', [w.state(516), w.state(517)]);
    fs.rmSync(file); t.ok(await sent(516) && await sent(517), 'and everything goes on when it is lifted');
    await add('stq', 518, 'auto', { slow: 1500 }); await until(() => w.state(518).step === 'filling', 20000); fs.writeFileSync(file, ''); const s = await w.settled(518, 30000); fs.rmSync(file);
    t.ok(s.code === 'off' && !count(518), 'pressed while a form is being filled in: it is not sent', s);
  },
  async 'many cards'() {   // ten jobs of one person: how fast do the cards come, and what does each need?
    w.person('ten', { mode: 'review' }); const all = Array.from({ length: 10 }, (_, i) => 530 + i); for (const n of all) { company.plan[n] = { one: true, ...(n % 2 ? { pick: ['Which shift do you want?', ['Early', 'Late']] } : {}) }; await w.add('ten', 'steps', n, { pay: '$25 an hour' }); }
    await until(() => all.every((n) => w.state(n).wait === 'review'), 80000); const page = await phone('ten'); await page.waitForSelector('#deck article'); const gaps = []; let taps = 0;
    for (let i = 0; i < 10; i++) {
      const name = await page.locator('#deck .under').innerText();
      if (await page.getByRole('button', { name: 'Late', exact: true }).count()) { await page.getByRole('button', { name: 'Late', exact: true }).tap(); taps++; }
      const from = Date.now(); await send(page).tap(); taps++;
      if (i < 9) { await page.waitForFunction((old) => document.querySelector('#deck .under')?.textContent !== old, name, { timeout: 5000 }); gaps.push(Date.now() - from); }
    }
    t.ok(taps === 15 && Math.max(...gaps) < 1500, `ten jobs, ${taps} taps; the next card is there ${gaps.sort((a, b) => a - b)[4]} ms after Send, ${gaps.at(-1)} at most`, gaps);
    t.ok(await until(() => all.every((n) => w.state(n).step === 'sent' && count(n) === 1), 80000), 'all ten went out once', all.map((n) => [w.state(n).step, w.state(n).code, count(n)]));
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only.split(',').some((each) => name === each)) { try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } }
t.ok(!w.errors.length, 'no errors', w.errors);
await browser.close(); await w.shut();
process.exit(t.end() ? 1 : 0);
