// Nothing of the person reaches a company without their yes, and what they emptied stays empty. The two findings of 12-30 on commit 4e3834a6: every check marked (old) fails there.
//   node permission.test.mjs [names, with commas]
import fs from 'node:fs';
import http from 'node:http';
import { ANN, BEN, dash } from './dash-kit.mjs';
import { fake, report, sleep, until, uuid, FACTS } from './kit.mjs';
const only = process.argv[2]?.split(','), t = report('permission ' + (only || '')), errors = [];
const PRIVATE = /gender|hispanic|veteran|disab|\brac/i, once = (hooks, name, work) => { hooks[name] = async (...all) => { hooks[name] = null; await work(...all); }; };
// nothing of theirs was ever on the page: it was not even opened
const untouched = (w, n) => !w.seen(n).length && !w.company.count(n);

// a page whose request is still on its way: the first half is there, "between" happens, then the rest comes
const slowly = (w, who, method, at, value, between) => new Promise((done, no) => { const data = Buffer.from(JSON.stringify(value)), to = http.request({ socketPath: w.inner, path: '/' + at, method, headers: { 'x-door': w.secret, 'x-person': who, 'content-length': data.length } }, (reply) => { reply.resume(); reply.on('end', () => done(reply.statusCode)); }); to.on('error', no); to.write(data.subarray(0, 5)); setTimeout(async () => { await between(); to.end(data.subarray(5)); }, 400); });
const cases = {
  async 'taken back'() {
    const w = await dash({ slots: 2 }); try {
      const back = (n) => w.call(ANN, 'DELETE', `jobs/${uuid(n)}/consent`), go = (n) => w.apply(ANN, n, { consent: w.consent(n) });
      const files = w.uploads.length;
      w.runner.restUntil = Date.now() + 4000; await go(760001); const said = await back(760001); let now = await w.over(760001); await sleep(5000);
      t.ok(said.ok && untouched(w, 760001) && w.uploads.length === files && now.step === 'needs' && now.code === 'stopped' && now.wait === 'again' && !now.job.fileOut && /look before it is sent/.test(now.why), '(old) taken back in the line: the company\'s page is not opened at all', [said, now?.step, now?.code, now?.why, w.typed(760001)]);
      const card = await w.card(ANN, 760001), again = await w.call(ANN, 'POST', `jobs/${uuid(760001)}/again`, {}); now = await w.over(760001);
      t.ok(card.state === 'needs you' && card.canAgain && !card.consent && again.ok && now.wait === 'review' && !w.uploads.length && !w.company.count(760001) && !(await w.card(ANN, 760001)).consent, 'one press goes on: filled in for a look, the resume still here, nothing sent', [card, again, now.step, now.code]);
      const sent = await w.send(ANN, 760001); now = await w.over(760001); t.ok(sent.ok && now.step === 'sent' && w.company.count(760001) === 1, 'and their Send sends it, once', [sent, now.step, now.why]);
      // out of the line already, the browser is starting
      const before = w.uploads.length; once(w.runner.hooks, 'browser', async () => {}); let took; w.runner.hooks.browser = () => { w.runner.hooks.browser = null; w.store.consentOff(ANN, uuid(760002)); took = true; }; await go(760002); now = await w.over(760002);
      t.ok(took && untouched(w, 760002) && w.uploads.length === before && now.code === 'stopped', '(old) taken back while the browser starts: the page is not opened', [now.step, now.code, w.typed(760002)]);
      // the page is on its way
      w.company.plan[760003] = { slow: 2500 }; await go(760003); await until(() => w.seen(760003).some(({ path }) => /760003$/.test(path)), 30000); const third = await back(760003); now = await w.over(760003); await sleep(3000);
      t.ok(third.ok && !w.typed(760003).length && w.uploads.length === before && now.code === 'stopped' && !w.company.count(760003), '(old) taken back while the page loads: not one word goes in', [now.step, now.code, w.typed(760003)]);
      // in the middle of filling in: what is in is in, but nothing more, and it closes
      await go(760004); await until(() => w.typed(760004).length, 30000); const fourth = await back(760004), at = Date.now(); now = await w.over(760004); await sleep(2500);
      t.ok(fourth.ok && !w.typed(760004).some((each) => each.at > at + 400) && now.code === 'stopped' && now.ended_at - at < 1500 && !w.company.count(760004), '(old) taken back while it is filled in: it stops there', [now.step, now.code, now.ended_at - at, w.typed(760004).map((each) => [each.said, each.at - at])]);
      // filled in, and only the truth box is open: the second round is asked again
      const box = '<script>addEventListener("load", () => { document.querySelector("form").insertAdjacentHTML("afterbegin", "<div><input type=checkbox id=bx required aria-required=true><label for=bx>I certify that the information provided is true and complete.*</label></div>"); });</script>';
      w.company.plan[760005] = { tail: box }; let rounds = 0; w.runner.hooks.browser = () => { if (++rounds === 2) w.store.consentOff(ANN, uuid(760005)); }; await go(760005); now = await w.over(760005); w.runner.hooks.browser = null; const opened = w.seen(760005).filter(({ path }) => /760005$/.test(path)).length; await sleep(1500);
      t.ok(rounds === 2 && opened === 1 && now.code === 'stopped' && !w.company.count(760005), '(old) taken back between the two rounds: not opened a second time', [rounds, opened, now.step, now.code]);
      // all of them at once
      w.runner.restUntil = Date.now() + 5000; await go(760006); await go(760007); const all = await w.call(ANN, 'DELETE', 'consent'); await w.over(760006); await w.over(760007); await sleep(2500); t.ok(all.ok && untouched(w, 760006) && untouched(w, 760007), '(old) the setting switched off: what stands in the line is not opened', [w.row(760006).code, w.row(760007).code]);
      // a card that waits for them stays a card
      const open = { answers: w.raw(1).answers.filter(({ ask }) => !/sponsorship/.test(ask)) }; await w.apply(ANN, 760008, { ...open, consent: w.consent(760008) }); await w.over(760008); const files8 = w.uploads.length; await back(760008); now = w.row(760008); const last = await w.send(ANN, 760008); const end = await w.over(760008);
      t.ok(now.wait === 'review' && last.ok && end.step === 'sent' && w.company.count(760008) === 1 && w.uploads.length > files8, 'a card that waits for them already is not touched, and their Send counts', [now.wait, last, end.step]);
      // our own switch goes off with one in the line, and on again
      w.runner.restUntil = Date.now() + 4000; await go(760009); fs.writeFileSync(w.laneFile, '{}'); now = await w.over(760009); fs.writeFileSync(w.laneFile, '{"systems":["greenhouse"]}'); const none = untouched(w, 760009); await w.call(ANN, 'POST', `jobs/${uuid(760009)}/again`, {}); const look = await w.over(760009);
      t.ok(none && now.code === 'stopped' && /switched off/.test(now.why) && look.wait === 'review' && !w.company.count(760009), '(old) our switch goes off: not opened, and after "Start again" they look first, also when the switch is on again', [now.code, now.why, look.step, look.code]);
      // switched off while another page of theirs was saving something: it does not come back with that
      const { CONSENT } = await import('../src/apply-sends.mjs'), on = () => w.call(ANN, 'PUT', 'consent', { all: true, version: CONSENT.version, words: CONSENT.words }), all_ = async () => (await w.call(ANN, 'GET', 'jobs')).consent.all, offs = [];
      for (const [at, value] of [['me', { me: { profile: {}, facts: {} } }], ['answers', { answers: [{ ask: 'Shift?', answer: 'Any' }] }]]) { await on(); const was = await all_(); await slowly(w, ANN, 'PUT', at, value, () => w.call(ANN, 'DELETE', 'consent')); offs.push([at, !!was, await all_()]); }
      t.ok(offs.every(([, was, now_]) => was && now_ === null), '(old) switched off while another page was saving: it stays off', offs);
      await on(); const { add } = w.store; w.store.add = async function (...all) { w.store.add = add; const got = add.apply(w.store, all); await w.call(ANN, 'DELETE', 'consent'); return got; }; await w.apply(ANN, 760010); now = await w.over(760010); await sleep(1000); t.ok(!w.company.count(760010) && !(await w.card(ANN, 760010)).consent, 'switched off in the moment a job is taken in: it does not go by itself', [now.step, now.code]);
      errors.push(...w.errors);
    } finally { await w.shut(); }
  },
  async 'Autopilot'() {
    const w = await dash({ slots: 2 }); try {
      let asked = 0; w.store.mayGo = () => { asked++; return ''; };
      await w.rules(ANN, 761001); let now = await w.over(761001); t.ok(now.step === 'sent' && w.company.count(761001) === 1 && asked >= 3, 'Autopilot on: sent once, and asked before the page, on the page and before Submit', [now.step, now.code, asked]); w.store.run('delete from claims');
      // the server comes up again without Autopilot, at three moments
      for (const [n, moment, name] of [[761002, () => true, 'in the line'], [761003, () => w.row(761003).step === 'opening', 'while the browser starts'], [761004, () => w.typed(761004).length, 'while it is filled in']]) {
        w.store.mayGo = () => ''; const files = w.uploads.length; if (n === 761002) w.runner.restUntil = Date.now() + 60000; await w.rules(ANN, n); await until(moment, 30000); await w.kill(() => { w.store.mayGo = undefined; }); const at = Date.now(); now = await w.over(n); await sleep(1500);
        const later = w.typed(n).filter((each) => each.at > at); t.ok(now.code === 'rules-off' && !later.length && !w.company.count(n) && (n === 761004 || untouched(w, n) && w.uploads.length === files), `(old) a restart without Autopilot ${name}: nothing more of theirs goes to the page`, [now.step, now.code, later, w.seen(n).length]);
      }
      // it goes off at its first, second, third ... answer. Whenever that is, nothing is sent
      const bad = []; let last = 0; /* 0: a slow machine asks more often than that */ for (let k = 1, n = 761010; k < 14; k++, n++) { let i = 0; const files = w.uploads.length; w.store.mayGo = () => ++i >= k ? 'stopped' : ''; await w.rules(ANN, n); now = await w.over(n); if (now.step === 'sent') { last = k; w.store.run('delete from claims'); break; } if (now.code !== 'rules-off' || w.company.count(n) || k <= 2 && (w.uploads.length !== files || w.typed(n).length)) bad.push([k, now.step, now.code, w.typed(n).length]); }
      last ||= 14; t.ok(!bad.length && last > 3, `it goes off at its 1st to ${last - 1}th answer: never sent, and before the page is filled nothing of theirs is on it`, bad);
      const odd = []; for (const [n, how] of [[761030, () => undefined], [761031, () => null], [761032, () => { throw new Error('its file is busy'); }], [761033, async () => ''], [761034, () => false]]) { w.store.mayGo = how; await w.rules(ANN, n); now = await w.over(n); if (now.code !== 'rules-off' || !untouched(w, n)) odd.push([n, now.step, now.code]); }
      t.ok(!odd.length, '(old) anything but a clear yes from Autopilot is a no: silence, a mistake, a promise', odd);
      // the last moment of all: written down as submitting, not pressed yet
      w.store.mayGo = () => ''; w.runner.hooks.submitting = async () => { w.runner.hooks.submitting = null; w.store.mayGo = () => 'stopped'; }; await w.rules(ANN, 761040); now = await w.over(761040); await sleep(1000); t.ok(now.code === 'rules-off' && !w.company.count(761040) && !w.store.get('select 1 from claims'), '(old) off between the record and the press: not pressed, and not counted as sent', [now.step, now.code]);
      // "ask me first" on one of Autopilot's
      w.store.mayGo = () => ''; w.runner.restUntil = Date.now() + 3000; await w.rules(ANN, 761041); await w.call(ANN, 'DELETE', `jobs/${uuid(761041)}/consent`); now = await w.over(761041); const none = untouched(w, 761041); await w.call(ANN, 'POST', `jobs/${uuid(761041)}/again`, {}); const look = await w.over(761041); t.ok(none && now.code === 'stopped' && look.wait === 'review' && !w.company.count(761041), '(old) "ask me first" on one of Autopilot\'s: not opened before they press, and then they look', [now.code, look.step, look.code]);
      errors.push(...w.errors.filter((each) => !/its file is busy/.test(each)));
    } finally { await w.shut(); }
  },
  async 'emptied'() {   // a private answer they emptied, by every way back in we could think of
    const w = await dash({ slots: 3 }); try {
      const PLAIN = { authorized: 'yes', sponsor: 'no', texts: 'no', referred: 'no' }, me = (facts, picked = true) => w.call(ANN, 'PUT', 'me', { me: { profile: {}, facts, picked } });
      // what went out about it: the copy is what the company got
      const out = async (n, body, more = {}) => { const got = await w.apply(ANN, n, { consent: w.consent(n), ...more }, { facts: PLAIN, picked: true, ...body }); return over(n, got); }, over = async (n, got) => { const now = await w.over(n), copy = await w.call(ANN, 'GET', `jobs/${uuid(n)}/copy`), rows = (copy.answers || (await w.card(ANN, n))?.rows || []).filter(([ask, value]) => PRIVATE.test(ask) && value); w.store.run('delete from claims'); return { step: now?.step, code: now?.code, rows, got: got?.refused }; };
      const empty = (one) => one.step === 'sent' && !one.rows.length;
      const asks = ['Gender', 'What is your gender?', 'Gender *'], saved = () => w.call(ANN, 'PUT', 'answers', { answers: asks.map((ask) => ({ ask, answer: 'Female', options: ['Male', 'Female'], kind: 'choice' })) });
      const label = JSON.parse(fs.readFileSync(new URL('../../extension/tests/apply/sites/greenhouse/shapes.json', import.meta.url)))['greenhouse-19'].fields.find((each) => /gender/i.test(each.label)).label; asks.push(label);
      await me({ gender: 'woman' }); let one = await out(762001, { facts: { ...PLAIN, gender: 'woman' } }); t.ok(one.step === 'sent' && one.rows.some(([ask, value]) => /gender/i.test(ask) && /female|woman/i.test(value)), 'chosen: it goes in, so the checks below mean something', one);
      one = await out(762002, { facts: { ...PLAIN, gender: '' } }); t.ok(empty(one), '(old) emptied for this press, with an older choice in the setup', one);
      one = await out(762003, { facts: { ...PLAIN, gender: null } }); t.ok(empty(one), '(old) the same as null', one); one = await out(762004, { facts: { ...PLAIN, gender: [] } }); t.ok(empty(one), 'or as an empty list', one);
      one = await out(762005, { facts: { ...PLAIN, gender: 'decline' }, picked: false }); t.ok(empty(one), '(old) a "decline" nobody picked does not bring the older choice back', one);
      await saved(); one = await out(762006, { facts: { ...PLAIN, gender: '' } }); t.ok(empty(one), '(old) emptied, but answered once under the form\'s own words: that one stays out too', one);
      one = await out(762007, { facts: PLAIN }); t.ok(empty(one), '(old) picked, and left out: the same', one);
      one = await out(762008, { facts: PLAIN, picked: false }, { answers: [...w.raw(1).answers, { ask: label, answer: '' }] }); t.ok(empty(one), '(old) emptied by its question in the application itself', one);
      // emptied in the setup
      await me({}); const left = (await w.call(ANN, 'GET', 'answers')).answers; one = await out(762009, { facts: PLAIN, picked: false }); t.ok(!left.some(({ ask }) => /gender/i.test(ask)) && empty(one), '(old) emptied in the setup: the answers saved by its question go with it', [left, one]);
      // the same with questions in other words (review 2, finding 2.2)
      const other_ = ['Are you male or female?', 'How do you identify?', 'Are you Black or African American?', 'Are you trans?', 'What is your sexuality?', 'Do you have an impairment?', 'Are you in the National Guard?', 'Are you Latine?'], plain_ = 'Do you have a forklift license?';
      await me({ gender: 'woman', race: 'black', orientation: 'gay' }); await w.call(ANN, 'PUT', 'answers', { answers: [...other_, plain_].map((ask) => ({ ask, answer: 'Yes', options: ['Yes', 'No'], kind: 'choice' })) }); await me({}); const kept_ = (await w.call(ANN, 'GET', 'answers')).answers.map(({ ask }) => ask);
      t.ok(!other_.some((ask) => kept_.includes(ask)) && kept_.includes(plain_), 'emptied in the setup: answers to the same thing asked in other words go too, a plain one stays', kept_); await w.call(ANN, 'DELETE', 'answers', { ask: plain_ });
      // emptied while a job with it stands in the line
      await me({ gender: 'woman' }); w.runner.restUntil = Date.now() + 4000; await w.apply(ANN, 762010, { consent: w.consent(762010) }, { facts: { ...PLAIN, gender: 'woman' }, picked: true }); await sleep(20); await me({}); one = await over(762010); t.ok(empty(one), '(old) emptied while a job stands in the line: it goes without', one);
      await saved(); w.runner.restUntil = Date.now() + 4000; await w.apply(ANN, 762011, { consent: w.consent(762011) }, { facts: PLAIN, picked: false }); await sleep(20); await w.call(ANN, 'DELETE', 'answers', { all: true }); one = await over(762011); t.ok(empty(one), '(old) a saved answer deleted while a job stands in the line: it goes without', one);
      // another page of theirs, open since before, still sends the old choice or saves something old
      one = await out(762014, { facts: { ...PLAIN, gender: 'woman' } }); t.ok(empty(one), '(old) a page that was open before they emptied it: its old choice does not count', one);
      await me({ gender: 'woman' }); await slowly(w, ANN, 'PUT', 'answers', { answers: [{ ask: 'Shift?', answer: 'Any' }] }, () => me({})); const after = (await w.call(ANN, 'GET', 'me')).me; t.ok(!after.facts.gender, '(old) emptied while another page was saving: it stays empty', after.facts);
      // stopped at the code, emptied, started again
      await me({ gender: 'woman' }); w.company.plan[762012] = { code: '12AB34CD' }; await w.apply(ANN, 762012, {}, { facts: { ...PLAIN, gender: 'woman' }, picked: true }); await w.over(762012); const had = (await w.card(ANN, 762012)).rows.some(([ask, value]) => /gender/i.test(ask) && value); await w.send(ANN, 762012); await until(() => w.row(762012).code === 'code', 40000); await w.call(ANN, 'POST', `jobs/${uuid(762012)}/stop`, {}); await w.over(762012); await me({}); w.company.plan[762012] = {}; await w.call(ANN, 'POST', `jobs/${uuid(762012)}/again`, {}); await sleep(500); one = await over(762012); t.ok(had && empty(one) && w.company.count(762012) === 1, '(old) emptied before "Start again": the second time without', [had, one]);
      // emptied on the card itself
      const shape = JSON.parse(fs.readFileSync(new URL('../../extension/tests/apply/sites/greenhouse/shapes.json', import.meta.url)))['greenhouse-19']; shape.fields.find((each) => /gender/i.test(each.label)).required = true; w.company.plan[762013] = { shape };
      await w.apply(ANN, 762013, {}, { facts: PLAIN, picked: true }); await w.over(762013); let card = await w.card(ANN, 762013); const ask = card.asks.find((each) => /gender/i.test(each.ask)), say = (answer) => w.call(ANN, 'POST', `jobs/${uuid(762013)}/answer`, { ask: ask.ask, answer, remember: true }); const yes = await say(ask.options[0]), off = await say(''); const sent = await w.call(ANN, 'POST', `jobs/${uuid(762013)}/send`, { seen: off.job?.seen, answers: {}, agreed: {} });
      t.ok(yes.ok && off.ok && off.job.asks.some((each) => each.ask === ask.ask) && !off.job.rows.some(([name]) => name === ask.ask) && sent.reason === 'questions' && !(await w.call(ANN, 'GET', 'answers')).answers.some((each) => each.ask === ask.ask) && !w.company.count(762013), '(old) emptied on the card: open again, not remembered, and Send waits for it', [yes.ok, off, sent]);
      // what they did choose is left alone
      await saved(); await me({ gender: 'woman', race: 'asian' }); t.ok((await w.call(ANN, 'GET', 'answers')).answers.length >= 3, 'a saved answer stays while its setting is chosen'); const other = await w.call(BEN, 'GET', 'answers'); t.ok(!other.answers.length, 'and nobody else has it');
      errors.push(...w.errors);
    } finally { await w.shut(); }
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only.includes(name)) { console.log(name); try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } }
t.ok(!errors.length, 'no errors', errors);
process.exit(t.end() ? 1 : 0);
