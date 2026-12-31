import { report, sleep, until } from './kit.mjs';
import { FACTS } from './kit.mjs';
import { ANN, BEN, CAT, JOBS, MORES, N, TRUTHS, practice, rows } from './autopilot-world.mjs';

// The practice run: 3 invented people, 30 invented jobs, everything real but the companies, the search and the clock of the day.
//   node autopilot-practice.test.mjs [parts of names, with commas]
const only = process.argv[2]?.split(','), t = report('autopilot practice ' + (only || '')), num = (log, list) => (log?.[list] || []).map((each) => each.url ? +each.url.split('/').at(-1) - 760000 : 0);
const reasons = (w, person) => Object.fromEntries(w.pilot.picks(person, 'sent', 'unsure', 'yours', 'skipped', 'ask', 'line', 'new').map(({ step, reason, job }) => [job.feed - 760000, step + (reason ? ' ' + reason : '')])), idle = (log) => log.going.length === 0;

// one box on the form: only the one that says nothing but "my information is true" is ticked. What arrived is read from the company's server
async function truths(part) {
  const w = await practice({ slots: 3 }); try {
    const wake = setInterval(() => w.pilot.wake('greenhouse'), 300), mine = (list) => Object.fromEntries(Object.entries(list).filter((_, n) => n % 3 === part)), plain = mine(TRUTHS), more = mine(MORES), all = { ...plain, ...more }; w.jobs(rows(Object.keys(all))); await w.begin(ANN, { most: 25 });
    await w.ended(ANN, (now) => idle(now) && now.sent.length + now.yours.length + now.skipped.length >= Object.keys(all).length); const ann = reasons(w, ANN); clearInterval(wake);
    for (const [i, [, , , what]] of Object.entries(plain)) t.ok(ann[i] === 'sent' && w.got(i) === 1 && w.received(i)[0].added.length === 1 && w.received(i)[0].added[0] === true, `the plain truth box, ${what}: ticked, and it arrived ticked`, [ann[i], w.received(i).map(({ added }) => added)]);
    for (const [i, [, , , what]] of Object.entries(more)) t.ok(/^yours (sign|about-you)$/.test(ann[i]) && !w.got(i), `with ${what}: waits for them, nothing arrived`, [ann[i], w.got(i)]);
    t.ok(!w.errors.length, 'no errors', w.errors.slice(0, 3));
  } finally { await w.shut(); }
}

const cases = {
  async 'three people'() {
    const w = await practice(); try {
      const wake = setInterval(() => w.pilot.wake('greenhouse'), 300);   // in this part no system may rest, so that every reason comes up
      const taken = { [ANN]: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24] }; w.jobs(rows(Object.keys(JOBS).filter((i) => +i !== 30)));
      const applied = [{ url: `https://job-boards.greenhouse.io/acme23/jobs/${N(23)}?gh_src=mail`, company: '', title: '' }]; for (const each of [ANN, BEN, CAT]) await w.call(each, 'PUT', 'autopilot', { applied });
      const a = await w.begin(ANN, { mode: 'auto', most: 20 }), b = await w.begin(BEN, { mode: 'hybrid', alone: 96, most: 2 }), c = await w.begin(CAT, { mode: 'review', most: 5 });
      t.ok([a, b, c].every(({ start }) => start.state === 'running') && a.first.jobs.length === 5 && !w.all().length, 'three people start, each after a list of five, and nothing has gone out before that', [a.start, b.start, c.start]);
      const log = await w.ended(ANN, (now) => idle(now) && now.sent.length + now.yours.length + now.skipped.length >= 16), all = reasons(w, ANN); console.log('  Ann ' + JSON.stringify(all) + JSON.stringify(w.store.all('select code, count(*) n from jobs where person = ? group by code', ANN)));
      const want = { 1: 'sent', 2: 'sent', 4: 'yours question', 5: 'yours about-you', 6: 'yours sign', 7: 'yours sign', 8: 'yours code', 9: 'skipped closed', 10: 'unsure', 11: 'sent', 24: 'sent', 25: 'sent', 26: 'sent', 27: 'sent', 28: 'sent', 29: 'sent' };
      t.ok(Object.entries(want).every(([i, end]) => all[i] === end), 'Auto: every fitting job is begun, and each ends with its own reason', Object.entries(want).filter(([i, end]) => all[i] !== end).map(([i, end]) => [i, end, all[i]]));
      t.ok([3, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23].every((i) => all[i] === undefined), 'never begun: twice at one company, pay or shift not named, low pay, nights, part time, too far, too senior, a company to avoid, a weak match, another system, a similar title, applied before', all);
      t.ok(log.sent.every((each) => each.state === 'sent' && /thank you/i.test(each.proof) && each.copy) && log.yours.every((each) => each.say && each.url && ['answer', 'open'].includes(each.can)), 'the record has proof and a copy for each one sent, and a sentence for each one left', log.sent[0]);
      const ben = await w.ended(BEN, (now) => idle(now) && now.sent.length === 2 && now.asks.length >= 9), bens = reasons(w, BEN); t.ok(bens[1] === 'sent' && bens[2] === 'sent' && Object.values(bens).filter((end) => end === 'sent').length === 2, 'Hybrid: 96 and up go by themselves, two a day', bens);
      t.ok(ben.asks.find(({ url }) => url.endsWith(N(12)))?.why === 'They do not say the pay.' && /shift/.test(ben.asks.find(({ url }) => url.endsWith(N(13)))?.why || '') && ben.asks.find(({ url }) => url.endsWith(N(11)))?.why === '88% match, below your 96%.', 'the others wait for a tap, each with its reason', ben.asks.map(({ url, why }) => [url.slice(-2), why]));
      const cat = await w.ended(CAT, (now) => now.asks.length === 10), pick = cat.asks.find(({ url }) => url.endsWith(N(11))); t.ok(!cat.sent.length && cat.asks.length === 10, 'Review: nothing goes out, ten questions');
      const before = w.got(11), yes = await w.call(CAT, 'POST', 'autopilot/yes', { ids: [pick.id] }), foreign = await w.call(BEN, 'POST', 'autopilot/yes', { ids: [cat.asks[0].id] }); const after = await w.ended(CAT, (now) => idle(now) && now.sent.length === 1, 60000); t.ok(yes.ok && !foreign.ok && num(after, 'asks').length >= 9 && w.got(11) === before + 1, 'one tap sends exactly that one, and only for her own jobs', [yes, foreign, before, w.got(11)]);
      // a day later
      const ask = ben.asks.find(({ url }) => url.endsWith(N(12))); await w.call(BEN, 'POST', 'autopilot/yes', { ids: [ask.id] }); await sleep(4000); t.ok(w.got(12) === 0, 'a tap after the ceiling waits for the next day'); w.tomorrow(); await w.ended(BEN, () => w.got(12) === 1, 60000); t.ok(w.got(12) === 1, 'and goes out then');
      clearInterval(wake); const count = Object.fromEntries(w.all()); t.ok(count[1] === 2 && count[2] === 2 && Object.values(count).every((n) => n <= 3) && w.store.all('select person, key, count(*) n from claims group by person, key having n > 1').length === 0, 'nobody sent the same job twice', count);
      const gone = await w.call(ANN, 'DELETE', 'me'); t.ok(gone.ok && ['riders', 'kits', 'consents', 'picks', 'outs', 'accounts'].every((name) => !w.pilot.get(`select 1 from ${name} where person = ?`, ANN)) && !w.store.get('select 1 from jobs where person = ?', ANN) && w.pilot.rider(BEN), 'delete everything: Ann is gone from both, Ben is not');
      t.ok(!w.errors.length, 'no errors', w.errors.slice(0, 3));
    } finally { await w.shut(); }
  },
  async 'standard form'() {   // the rules for private questions and for boxes, on the form as most companies have it
    const w = await practice({ whole: true }); try {
      const wake = setInterval(() => w.pilot.wake('greenhouse'), 300); w.jobs(rows([31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42]));
      const { gender, race, veteran, disability, hispanic, ...own } = FACTS; await w.begin(ANN, { most: 20 }, { ...FACTS }); await w.begin(BEN, { most: 20 }, { ...own, gender: 'decline', veteran: 'decline' }, true);
      const log = await w.ended(ANN, (now) => idle(now) && now.sent.length + now.yours.length + now.skipped.length >= 12), ann = reasons(w, ANN); await w.ended(BEN, (now) => idle(now) && now.sent.length + now.yours.length + now.skipped.length >= 12); const ben = reasons(w, BEN); clearInterval(wake); console.log('  Ann ' + JSON.stringify(ann) + '\n  Ben ' + JSON.stringify(ben));
      const copy = async (person, i) => JSON.stringify((await w.call(person, 'GET', `jobs/${w.pilot.picks(person, 'sent').find(({ job }) => +job.feed === N(i))?.id}/copy`)) || {}); const a = await copy(ANN, 31), b = await copy(BEN, 31), tick = await copy(ANN, 33); console.log('  ' + a.slice(0, 1200)); console.log('  box ' + JSON.stringify((await w.call(ANN, 'GET', 'jobs')).jobs?.filter(({ company }) => / 33$/.test(company)).map(({ agrees, asks, consentStop, why, code }) => ({ agrees, asks, consentStop, why, code }))));
      t.ok(ann[31] === 'sent' && JSON.parse(a).answers?.length !== 0 && JSON.parse(a).ok !== false && !/declin|wish to answer/i.test(a) && w.got(31) === 2, 'optional private questions without a choice stay empty, and it is sent', a.slice(0, 900));
      t.ok(ann[32] === 'yours about-you', 'a required one without a choice waits for them', ann[32]);
      t.ok(ben[31] === 'sent' && /declin/i.test(b) && ben[32] === 'sent', 'a choice they saved is filled in, also a required one', [ben[31], ben[32], b.slice(0, 900)]);
      t.ok(ann[33] === 'sent' && /true and complete/.test(tick), 'a box that says no more than "my information is true": ticked, as the permission says, and in the copy', [ann[33], tick.slice(0, 900)]);
      for (const [i, what] of [[34, 'a mixed box'], [35, 'a typed name as signature'], [36, 'a background check'], [37, 'at-will'], [38, 'arbitration'], [39, 'legal terms'], [41, 'a long box with an agreement at its end'], [42, 'a truth box with a link in it']]) t.ok(/^yours (sign|about-you)$/.test(ann[i]) && /^yours (sign|about-you)$/.test(ben[i]) && !w.got(i), `${what}: waits for them`, [ann[i], ben[i]]);
      t.ok(/^yours (about-you|look)$/.test(ann[40]) && !w.got(40), 'not certain that a private question is optional: it counts as required', ann[40]); t.ok(!w.errors.length, 'no errors', w.errors.slice(0, 3));
    } finally { await w.shut(); }
  },
  async 'private questions'() {   // read from what the company's server received, not from our own copy
    const w = await practice({ slots: 2 }); try {
      const wake = setInterval(() => w.pilot.wake('greenhouse'), 300), ASKED = ['gender', 'hispanic_ethnicity', 'veteran_status', 'race', 'disability_status'], { gender, race, veteran, disability, hispanic, ...own } = FACTS;
      const facts = (person, said, picked = true) => w.call(person, 'PUT', 'me', { me: { profile: {}, facts: { ...own, ...said }, picked } }), only_ = (all) => all && Object.fromEntries(ASKED.map((id) => [id, all[id]])), empty = (all) => !!all && ASKED.every((id) => all[id] === '') && !all.question_4160366009;
      const turn = async (person, i, begin) => { const before = w.got(i), had = w.pilot.picks(person, 'sent', 'yours', 'skipped', 'unsure').length; w.jobs(rows([i])); w.pilot.found.clear(); await begin?.(); w.pilot.run('update riders set next_at = 0'); await until(() => w.pilot.picks(person, 'sent', 'yours', 'skipped', 'unsure').length > had, 90000); return { end: reasons(w, person)[i], came: w.got(i) - before, form: w.received(i).at(-1) }; };
      const rules = { most: 20 }, SAID = { gender: 'woman', race: ['asian'], veteran: 'never', disability: 'no' };
      const none = await turn(ANN, 50, () => w.begin(ANN, rules, own)); t.ok(none.end === 'sent' && none.came === 1 && none.form.first_name && empty(none.form), 'nothing chosen: the form arrived, and every private question in it is empty', [none.end, none.came, only_(none.form)]);
      const old = await turn(ANN, 52, () => facts(ANN, { gender: 'decline', race: 'decline', veteran: 'decline', disability: 'decline', hispanic: 'decline' }, false)); t.ok(old.end === 'sent' && old.came === 1 && empty(old.form), 'an old "decline" nobody chose: empty as well', [old.end, only_(old.form)]);
      const must = await turn(ANN, 51); t.ok(must.end === 'yours about-you' && must.came === 0, 'required and nothing chosen: it stops, and nothing arrived', [must.end, must.came]);
      await w.call(ANN, 'POST', 'autopilot/pause');
      const chosen = await turn(BEN, 50, () => w.begin(BEN, rules, { ...own, ...SAID }, true)); t.ok(chosen.end === 'sent' && chosen.came === 1 && chosen.form.gender === 'Female' && /not a protected/.test(chosen.form.veteran_status) && chosen.form.race === 'Asian' && chosen.form.hispanic_ethnicity === 'No' && /^No, I do not have/.test(chosen.form.disability_status), 'choices they saved: each stands in the form as chosen', [chosen.end, only_(chosen.form)]);
      const needed = await turn(BEN, 51); t.ok(needed.end === 'sent' && needed.came === 1 && needed.form.gender === 'Female' && needed.form.race === 'Asian', 'the same choices when the form insists', [needed.end, only_(needed.form)]);
      await facts(BEN, { ...SAID, gender: '', race: '', veteran: '', disability: '', hispanic: '' }); const gone = await turn(BEN, 52); t.ok(gone.end === 'sent' && gone.came === 1 && empty(gone.form), 'the same person emptied them: the next form has them empty', [gone.end, only_(gone.form)]);
      await w.call(BEN, 'POST', 'autopilot/pause'); const part = await turn(CAT, 50, () => w.begin(CAT, rules, { ...own, gender: 'decline', veteran: '' }, true)); t.ok(part.end === 'sent' && part.form?.gender === 'Decline To Self Identify' && ASKED.slice(1).every((id) => part.form[id] === ''), '"I do not want to answer" chosen for one: exactly that one, the others empty', [part.end, only_(part.form)]);
      const cat = await turn(CAT, 51); t.ok(cat.end === 'yours about-you' && cat.came === 0, 'one choice does not answer the other required ones: it stops', [cat.end, cat.came]);
      clearInterval(wake); t.ok(!w.errors.length, 'no errors', w.errors.slice(0, 3));
    } finally { await w.shut(); }
  },
  'truth box one': () => truths(0), 'truth box two': () => truths(1), 'truth box three': () => truths(2),   // three parts, so they can run side by side
  async 'real line'() {   // what the stand-in could hide
    const w = await practice({ every: 0, slots: 1 }); try {
      w.look = async () => ({ ok: true, letter: '' });   // this part is about the line. The look at the form has parts of its own (autopilot-needs.test.mjs)
      w.jobs(rows([1])); await w.begin(ANN); const later = () => w.pilot.run('update riders set next_at = 0'), line = () => w.store.all('select id, step, code from jobs where person = ?', ANN);
      // a. rule-made jobs in the line, and a restart without Autopilot
      w.runner.restUntil = Date.now() + 3000; await w.pilot.tick(); await w.kill({ autopilot: false }); await until(() => line().every(({ step }) => !['queued', 'opening', 'filling'].includes(step)), 60000); t.ok(line().length === 1 && line()[0].code === 'rules-off' && !w.got(1) && !w.company.log.some(({ path }) => /\/jobs\//.test(path)), 'a restart without Autopilot: what it had put in the line does not go out, and the company\'s page was never opened', [line(), w.company.log.length]);   // "rules-off" since the line of 1a2bf5fc, which keeps "stopped" for the person's own Stop
      await w.kill(); await w.pilot.tick(); later(); await w.pilot.tick(); await w.ended(ANN, (now) => now.sent.length === 1, 60000); t.ok(w.got(1) === 1 && line().length === 2, 'with it again: the record proves that nothing went out, so it goes back in line as a new try, sent once', [w.got(1), line()]);
      // b. the mark of what was sent: card taken out, record of Autopilot gone, also from the other file
      await w.call(ANN, 'DELETE', `jobs/${w.pilot.picks(ANN, 'sent')[0].id}`); w.pilot.run('delete from picks'); w.pilot.run('delete from orders'); w.store.run('delete from applied'); w.pilot.found.clear(); later(); await w.pilot.tick(); const twice = await w.ended(ANN, (now) => now.skipped.length === 1, 60000); t.ok(twice?.skipped[0].reason === 'before' && w.got(1) === 1, 'sent before, with every other trace of it gone: the mark in the line stops it', [twice?.skipped, w.got(1)]);
      // c. a stop at every moment: while the form is filled in, right before the claim, and at the emailed code
      for (const [i, hook, how] of [[2, 'looking', 'pause'], [11, 'looking', 'withdraw'], [27, 'submitting', 'pause']]) {
        w.jobs(rows([i])); w.pilot.run('delete from picks'); w.pilot.found.clear(); if (!w.pilot.agreed(ANN)) await w.begin(ANN); else await w.call(ANN, 'POST', 'autopilot/resume'); later(); let done;
        w.runner.hooks[hook] = async () => { w.runner.hooks[hook] = null; done = w.call(ANN, 'POST', 'autopilot/' + how); await sleep(400); }; await w.pilot.tick(); await until(() => done, 60000); await done; await until(() => line().every(({ step }) => !['queued', 'opening', 'filling', 'SUBMITTING'].includes(step)), 40000); await sleep(500);
        const got = await w.log(ANN); t.ok(!w.got(i) && got.skipped.some(({ reason }) => reason === 'stopped'), `${how} ${hook === 'looking' ? 'while it looks at the finished form' : 'between the yes and the click'}: it does not go out`, [w.got(i), got.skipped, line().at(-1)]);
      }
      w.jobs(rows([8])); w.pilot.run('delete from picks'); w.pilot.found.clear(); await w.call(ANN, 'POST', 'autopilot/resume'); later(); await w.pilot.tick(); const code = await w.ended(ANN, (now) => now.yours.length === 1, 60000); t.ok(code?.yours[0].reason === 'code' && !w.got(8) && !w.runner.sessions.size, 'a code is asked: nobody is waited for, nothing is sent, no page stays open', code?.yours);
      // killed in the middle, with the real recover
      for (const [i, hook] of [[28, 'looking'], [29, 'submitting']]) { w.jobs(rows([i])); w.pilot.run('delete from picks'); w.pilot.found.clear(); await w.call(ANN, 'POST', 'autopilot/resume'); later(); let hit; w.runner.hooks[hook] = async () => { w.runner.hooks[hook] = null; hit = true; await new Promise(() => {}); }; await w.pilot.tick(); await until(() => hit, 60000); await w.kill(); await w.pilot.tick(); const now = await w.ended(ANN, (log) => idle(log) && log.sent.length + log.yours.length === 1, 60000); t.ok(hook === 'looking' ? now?.sent[0].state === 'sent' && w.got(i) === 1 : now?.yours[0]?.reason === 'unsure' && w.got(i) === 0, `killed ${hook === 'looking' ? 'while the form is filled in: sent once' : 'right after it wrote "submitting": not confirmed, never again'}`, [now?.sent, now?.yours, w.got(i)]); }
      const bad = w.errors.filter((each) => !/closed|lost|killed/i.test(each)); t.ok(!bad.length, 'no errors', bad.slice(0, 3));
    } finally { await w.shut(); }
  },
  async 'refused'() {   // the system says no: it is left alone by itself
    const w = await practice({ slots: 1 }); try {
      w.jobs(rows([30, 1, 2, 11, 27, 28])); await w.begin(ANN); const log = await w.ended(ANN, (now) => idle(now) && now.yours.length >= 3, 90000); await sleep(4000); const state = await w.call(ANN, 'GET', 'autopilot'), end = await w.log(ANN);
      t.ok(log?.yours.every(({ reason }) => reason === 'by-hand') && end.yours.length === 3 && w.all().length === 0 && /We take a break/.test(state.note), 'a refusal: nothing is pushed, after three the system rests, and the person reads why', [end.yours.map(({ reason }) => reason), w.all(), state.note]);
      const asked = w.company.log.filter(({ path }) => /jobs/.test(path)).length; t.ok(asked <= 3, 'the company\'s server was asked once and not again', asked);
    } finally { await w.shut(); }
  },
  async 'plan'() {
    const w = await practice({ slots: 1 }); try {
      w.accounts = { plan: false, locked: false, mark: true }; w.jobs(rows([1, 2])); const no = await w.begin(ANN); t.ok(no.start.reason === 'plan', 'no plan, no start', no.start); w.accounts = { plan: true, locked: false, mark: true }; const a = await w.begin(ANN); t.ok(a.start.ok, 'with it: start'); let held; w.runner.hooks.looking = async () => { w.runner.hooks.looking = null; w.accounts = { plan: false, locked: false, mark: true }; held = true; await sleep(3500); };
      await until(() => held, 60000); await sleep(9000); const state = await w.call(ANN, 'GET', 'autopilot'); t.ok(w.all().length === 0 && state.state === 'paused' && /plan has ended/.test(state.note), 'the plan ends while a form is being filled in: it does not go out', [w.all(), state.state, state.note]);
      w.accounts = { plan: true, locked: false, mark: true }; w.switch({ on: true, systems: { greenhouse: true }, people: [] }); t.ok((await w.call(ANN, 'GET', 'status')).autopilot === false && (await w.call(ANN, 'POST', 'autopilot/resume')).reason === 'off', 'an empty list of people: nobody');
    } finally { await w.shut(); }
  },
};
for (const [name, run] of Object.entries(cases)) if (!only || only.some((each) => name.includes(each))) { console.log(name); try { await run(); } catch (error) { t.ok(false, name + ' broke', String(error.stack)); } }
process.exit(t.end() ? 1 : 0);
