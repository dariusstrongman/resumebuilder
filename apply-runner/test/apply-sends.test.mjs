// "Pressing Apply sends this application": every rule once kept and once broken on purpose, against the invented companies only.
//   node apply-sends.test.mjs [part of a name]
import { aboutThem, APPLY_WORDS, doubt, isOn, pressOf } from '../src/apply-sends.mjs';
import { application, report, sleep, until, uuid, world, FACTS } from './kit.mjs';
import fs from 'node:fs';
const only = process.argv[2], t = report('apply ' + (only || '')), w = await world({ slots: 4, modes: { review: { open: true } } }), { company } = w, count = (n) => company.count(n);
w.applySends(true);
const runner = await w.runner(), hooks = runner.hooks, LICENSE = '<label for="q9">QUESTION</label><input id="q9">';
const put = async (who, n, plan = {}, { press = {}, id = uuid(n), more = {}, ...options } = {}) => {
  if (!w.store.get('select 1 from people where id = ?', who)) w.person(who, { mode: 'review' });
  company.plan[n] = { one: true, ...plan }; const raw = application('steps', n, { id, ...more });
  if (press) raw.press = { at: Date.now(), shown: APPLY_WORDS, job: raw.id, url: raw.url, ...press };
  return w.store.add(who, raw, { facts: FACTS, ...options });
};
const sent = (n) => until(() => w.state(n)?.step === 'sent' && count(n) === 1, 40000), waits = async (n, why) => { const s = await w.settled(n, 40000); return (s.wait === 'review' || s.code === 'sign' && s.wait === 'live') && !count(n) && (!why || why.test(s.why)) && s; };

const cases = {
  async 'words'() {
    const yes = ['Do you have a disability?', 'Can you pass a drug test?', 'Have you ever been convicted of a felony?', 'Do you agree to a background check?', 'Gender', 'Race/Ethnicity', 'Are you a protected veteran?', 'Date of birth', 'Are you at least 18 years old?', 'Are you a U.S. citizen?', 'What type of visa do you hold?', 'Last 4 of your SSN', "Driver's license number", 'Have you ever been terminated from a job?'];
    const no = ['Are you legally authorized to work in the United States?', 'Will you now or in the future require sponsorship for employment visa status (e.g. H-1B)?', 'Tell us about your background in logistics', 'Do you have a valid driver\'s license?', 'Which shift do you want?', 'Years of experience', 'Desired pay', 'How did you hear about us?', 'Language', 'Can you manage a warehouse?'];
    t.ok(yes.every(aboutThem), 'health, background and identity are known by their words', yes.filter((each) => !aboutThem(each))); t.ok(!no.some(aboutThem), 'and plain work questions are not taken for them', no.filter(aboutThem));
    const raw = { id: 'a', url: 'b' }, now = Date.now(), press = { at: now, shown: APPLY_WORDS, job: 'a', url: 'b' };
    t.ok(pressOf({ ...raw, press }, now).press && [[undefined, 'no-press'], [{ ...press, shown: 'Apply now' }, 'other-words'], [{ ...press, job: 'c' }, 'other-job'], [{ ...press, url: 'c' }, 'other-job'], [{ ...press, at: now - 90000000 }, 'old-press'], [{ ...press, at: now + 900000 }, 'old-press'], [{ ...press, at: '1' }, 'old-press']].every(([each, reason]) => pressOf({ ...raw, press: each }, now).reason === reason), 'a press counts with the exact words, for this job, within a day');
    const real = new URL('../apply-sends.json', import.meta.url); t.ok(!isOn(real) && !isOn('/nowhere') && !isOn(''), 'the real file says off, and no file is off');
    const bad = w.dir + '/x.json'; t.ok(['{"on":"true"}', '{"on":1}', 'on', ''].every((text) => { fs.writeFileSync(bad, text); return !isOn(bad); }), 'anything but a clear yes is off');
    t.ok(doubt({ job: { title: 'X' }, looks: [], still: null }) && doubt({ job: { title: 'X' }, looks: [null], still: null }), 'a form we could not read is a doubt');
  },
  async 'sends'() {
    const said = await put('ann', 701); t.ok(said.applies === true && await sent(701), 'pressed, nothing open: it goes out once, without a second press', [said, w.state(701)]);
    const pressed = w.store.pressed(uuid(701), 'ann'); t.ok(pressed.who === 'ann' && pressed.words === APPLY_WORDS && Math.abs(pressed.at - Date.now()) < 60000 && pressed.title === 'Dispatch Coordinator' && /\/job\/701$/.test(pressed.url) && pressed.sent, 'the press is kept: who, when, which job, which words', pressed);
    const token = w.store.link('ann'), copy = await w.api(token, 'GET', `jobs/${uuid(701)}/copy`), got = company.got[701][0];
    t.ok(copy.answers?.length >= 5 && got.filter(([, value]) => value).every(([, value]) => copy.answers.some(([, mine]) => mine === value)) && copy.files.length === 1 && copy.files[0].name === 'Robin-Vale.pdf' && copy.files[0].base64 === application('steps', 701).resume.base64 && copy.pressed.words === APPLY_WORDS, 'the person has a copy of every answer and file the company got', [copy.answers, copy.files?.map(({ name }) => name), got]);
    w.person('eve'); t.ok((await w.api(w.store.link('eve'), 'GET', `jobs/${uuid(701)}/copy`)).status === 404, 'and nobody else has');
    t.ok(w.told.some(([who, id, code]) => who === 'ann' && id === uuid(701) && code === ''), 'they are told that it was sent', w.told);
    t.ok(!fs.readFileSync(w.file).includes('Dispatch Coordinator'), 'the job in the press and the copy can\'t be read on the disk');
  },
  async 'off'() {
    w.applySends(false); const said = await put('bea', 702); t.ok(said.applyReason === 'off' && await waits(702), 'switched off: the card comes, as today', said);
    const late = await put('bea', 703, { slow: 0 }); w.applySends(true); t.ok(!late.applies && await waits(703), 'a press from before the switch does not wake up when it goes on', w.state(703));
    hooks.looking = async (each) => { if (each.job.site.key === '704') w.applySends(false); }; await put('bea', 704); const s = await waits(704); w.applySends(true); hooks.looking = null;
    t.ok(s, 'switched off while the form is filled in: not sent', w.state(704));
  },
  async 'no press'() {
    const all = [[711, { press: null }], [712, { press: { shown: 'Apply' } }], [713, { press: { url: 'https://steps.example/job/1' } }], [714, { press: { at: Date.now() - 90000000 } }]];
    for (const [n, more] of all) await put('cat', n, {}, more); const ends = []; for (const [n] of all) ends.push(!!await waits(n));
    t.ok(ends.every(Boolean), 'no press, other words, another job, an old press: each waits for Send', ends);
    await put('cat', 715); await until(() => w.store.get('select 1 from presses where job = ?', uuid(715)), 3000); w.store.run('delete from presses where job = ?', uuid(715)); t.ok(await waits(715), 'without the record on file nothing is sent', w.state(715));
  },
  async 'the form'() {
    const box = (text) => `<label><input type="checkbox" id="zz"> ${text}</label>`, all = [
      [721, { consent: true }, /./], [722, { extraHtml: box('I consent to text messages') }, /agree/], [723, { extraHtml: '<label for="sg">Signature</label><input id="sg">' }, /sign|question/i], [724, { extraHtml: '<canvas width="200" height="60"></canvas>' }, /signature/],
      [725, { extraHtml: '<p>By clicking Submit, you agree to our terms.</p>' }, /agreeing/], [726, { extraHtml: LICENSE.replace('QUESTION', 'Do you have a disability?') }, /health/], [727, { extraHtml: LICENSE.replace('QUESTION', 'Have you been convicted of a crime?') }, /background/],
      [728, { extraHtml: '<label for="ge">Gender</label><select id="ge"><option value="">Choose</option><option>Woman</option><option>Man</option></select>' }, /identity|health/], [729, { ask: 'What is your favorite forklift?' }, /./], [730, { script: "document.querySelector('h1').textContent = document.title = 'Night Cleaner'" }, /job you picked/]];
    await Promise.all(all.map(([n, plan], i) => put('dan' + i, n, plan)));
    for (const [n, , why] of all) t.ok(await waits(n, why), `needs the person: ${w.state(n).why}`, [n, w.state(n)]);
  },
  async 'check and sign-in'() {
    await put('eli', 741, { check: 'before' }); await put('elj', 742, { signin: true }); const [a, b] = [await w.settled(741), await w.settled(742)];
    t.ok(a.code === 'captcha' && a.wait === 'live' && b.code === 'signin' && b.wait === 'live' && !count(741) && !count(742), 'a bot check and a sign-in go to the person', [a, b]);
    await until(() => runner.sessions.get(uuid(741))?.page, 5000); await runner.sessions.get(uuid(741)).page.frameLocator('iframe').locator('button').click();
    t.ok(await sent(741), 'they answer the check, everything else holds: it goes', w.state(741)); w.store.stopAll('elj');
  },
  async 'after they answered'() {
    const ask = 'What is your favorite forklift?'; await put('fay', 751, { ask }); await waits(751); await w.send(751, { answers: { [ask]: 'The red one' } }); t.ok(await sent(751), 'answered on the card, the rest holds: sent', w.state(751));
    await put('fay', 752, { ask }); await waits(752); company.plan[752].extraHtml = LICENSE.replace('QUESTION', 'Do you smoke?*').replace('id="q9"', 'id="q9" required'); await w.send(752, { answers: { [ask]: 'The red one' } });
    const s = await until(() => { const now = w.state(752); return now.wait === 'review' && w.store.cardOf(w.job(752)).asks.some((each) => /smoke/.test(each.ask)) && now; }, 30000); t.ok(s && !count(752), 'the form changed after their answer: back to them, the old press does not help', w.state(752));
  },
  async 'closed or changed'() {
    hooks.looking = async (each) => { const n = each.job.site.key; if (n === '761') company.plan[761].status = 404; if (n === '762') await each.page.evaluate(() => document.getElementById('p').value = '(000) 000-0000'); if (n === '764') company.plan[764].says = 'This position has been filled.'; };
    hooks.submitting = async (each) => { if (each.job.site.key === '763') await each.page.evaluate(() => document.querySelector('form').insertAdjacentHTML('afterbegin', '<label><input type="checkbox"> I agree to be called at night</label>')); if (each.job.site.key === '765') await each.page.evaluate(() => document.querySelector('form').insertAdjacentHTML('afterbegin', '<label for="nn">Nickname</label><input id="nn">')); };
    await Promise.all([761, 762, 763, 764, 765].map((n) => put('gus' + n, n)));
    t.ok(await waits(761, /still open/), 'the job page is gone between the check and the send', w.state(761)); t.ok(await waits(764, /closed/), 'or says that the position is filled', w.state(764));
    t.ok(await waits(762, /not from you/), 'the page changed an answer after we read it back', w.state(762));
    for (const n of [763, 765]) { const s = await w.settled(n, 40000); await sleep(1500); t.ok(s.code === 'changed' && !count(n), 'a box or a field that comes up after the yes, right before the click: not pressed', w.state(n)); }
    hooks.looking = hooks.submitting = null;
    await put('gus763', 763, {}, { id: uuid(9763) }); const again = await w.settled(9763); t.ok(again.code === 'duplicate' && !count(763), 'and never tried again by itself', again);
  },
  async 'a Next that sends'() {
    await put('hal', 771, { one: false, early: 'contact', lost: true }); const s = await w.settled(771); t.ok(s.step === 'needs' && s.code === 'gone' && count(771) === 1, 'a "Next" that sent without a word: Apply does not change that', s);
    await put('hal', 771, { one: false }, { id: uuid(9771) }); t.ok((await w.settled(9771)).code === 'duplicate' && count(771) === 1, 'pressed again: not sent twice', w.state(9771));
    await put('ham', 772, { one: false }); const four = await w.settled(772, 60000); t.ok(four.step === 'sent' && count(772) === 1, 'a form of four pages with nothing open goes out once', four);
    await put('han', 773, { go: 'stay' }); const doubtful = await until(() => { const now = w.state(773); return now.step === 'unconfirmed' && now; }, 100000); await put('han', 773, { go: 'stay' }, { id: uuid(9773) });
    t.ok(doubtful && (await w.settled(9773)).code === 'duplicate' && count(773) === 1, 'no receipt: Not confirmed, and never again', [w.state(773), w.state(9773)]);
  },
  async 'stop'() {
    const token = w.person('ida'); let n = 781;
    hooks.submitting = async (each) => { if (each.job.site.key === '781') await w.api(token, 'POST', 'stop'); if (each.job.site.key === '782') fs.writeFileSync(w.dir + '/STOP', ''); };
    await put('ida', 781); let s = await w.settled(781); await sleep(1500); t.ok(s.code === 'stopped' && !count(781) && !w.store.get("select 1 from claims where person = 'ida'"), 'Stop after the yes, before the click: not sent, and not counted as sent', s);
    t.ok(!w.store.copyOf(uuid(781), 'ida') && !w.store.pressed(uuid(781), 'ida').sent, 'no copy and no "sent" for it');
    await put('idb', 782); s = await w.settled(782); fs.rmSync(w.dir + '/STOP'); t.ok(s.code === 'off' && !count(782), 'the stop button for everybody, at the same moment', s); hooks.submitting = null;
    await put('ida', 781, {}, { id: uuid(9781) }); t.ok(await sent(781) || await until(() => count(781) === 1 && w.state(9781).step === 'sent', 5000), 'pressed anew later, it can go', w.state(9781));
    w.person('idc', { limit: 1, mode: 'review' }); w.store.person('idc', { limit: 1 }); await put('idc', 783); await until(() => count(783) === 1, 30000); await put('idc', 784); s = await w.settled(784); t.ok(s.code === 'daily' && !count(784), 'the daily limit counts for Apply too', s);
  },
  async 'two devices'() {
    const a = w.person('jon', { mode: 'review' }); company.plan[791] = { one: true };
    const raw = (id) => { const each = application('steps', 791, { id }); return { ...each, press: { at: Date.now(), shown: APPLY_WORDS, job: id, url: each.url } }; }, hand = (one) => w.api(a, 'POST', 'jobs', { facts: FACTS, applications: [one] });
    const [one, two, three] = await Promise.all([hand(raw(uuid(791))), hand(raw(uuid(791))), hand(raw(uuid(9791)))]); const taken = [one, two].filter((each) => each.ok);
    t.ok(taken.length === 1 && [one, two].some((each) => each.refused?.[0]?.reason === 'busy') && taken[0].jobs[0].applies === true, 'the same press from phone and laptop: taken once', [one, two]);
    await Promise.all([w.settled(791, 40000), w.settled(9791, 40000)]); await sleep(1000); t.ok(count(791) === 1 && [w.state(791), w.state(9791)].filter((each) => each.step === 'sent').length === 1 && three.ok, 'also under two ids: the company gets one', [w.state(791), w.state(9791), count(791)]);
    const list = await w.api(a, 'GET', 'jobs'); t.ok(list.applySends === true && list.applyWords === APPLY_WORDS && list.jobs.find((each) => each.state === 'sent').copy === true, 'the dashboard can read the switch and the words');
    const ask = 'Which gate code do you want?'; await put('jon', 792, { ask }); await waits(792); const both = await Promise.all([w.send(792, { answers: { [ask]: '1' } }), w.send(792, { answers: { [ask]: '2' } })]);
    t.ok(both.filter((each) => each.ok).length === 1 && await sent(792), 'Send on two devices at once: one counts, sent once', both);
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only.split(',').includes(name)) { try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } hooks.looking = hooks.submitting = null; w.applySends(true); }
t.ok(!w.errors.length, 'no errors', w.errors);
await w.shut();
process.exit(t.end() ? 1 : 0);
