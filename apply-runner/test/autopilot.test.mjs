import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { SAY, VERSION, WORDS, endOf, wipe } from '../src/autopilot.mjs';
import { autopilotCall } from '../src/autopilot-web.mjs';
import { chosenOnly } from '../src/standing.mjs';
import { TRUTH } from '../src/apply-sends.mjs';
import { accountsOf } from '../src/autopilot-accounts.mjs';
import { check, firm, levelOf, misses, readRules, silent, silentWords } from '../src/autopilot-rules.mjs';
import { KIT, PEOPLE, RULES, job, world } from './autopilot-stand.mjs';

// Autopilot against a stand-in for the line and for the companies: no form, no page, no network, invented people only.
let good = 0, bad = 0; const [A, B, C] = PEOPLE;
const ok = (test, what, more) => { if (test) { good++; console.log('  ok   ' + what); } else { bad++; console.log('  FAIL ' + what + (more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 900))); } };
const parts = {}, part = (name, work) => { parts[name] = work; }, rules = (more = {}) => readRules({ ...RULES, ...more }, 25).rules, no = (more, one) => misses(rules(more), job(1, one));
const steps = async (w, person) => { const { sent, yours: all, skipped, going } = await w.p.log(person), yours = all.filter(({ reason }) => reason !== 'unsure'); return { sent: sent.length, unsure: all.length - yours.length, yours: yours.map(({ reason }) => reason), skipped: skipped.map(({ reason }) => reason), going: going.length }; };

part('rules', async () => {
  ok(no() === '', 'a job that fits, fits', check(rules(), job(1)));
  for (const [what, want, one, more] of [
    ['pay below the lowest', 'pay', { pay_min: 15, pay_max: 21 }], ['pay by the year is compared too', 'pay', { pay_min: 38000, pay_max: 45000, pay_unit: 'year' }], ['no pay named', 'pay', { pay_min: null, pay_max: null, pay_unit: null }], ['a pay without its unit', 'pay', { pay_unit: null }],
    ['the wrong shift', 'shift', { shift: 'Nights' }], ['a rotating shift is also nights', 'shift', { shift: 'Rotating' }], ['no shift named', 'shift', { shift: null }],
    ['part time', 'hours', { kind: 'Part time' }], ['a contract is not full time', 'hours', { kind: 'Contract' }], ['no hours named', 'hours', { kind: null }],
    ['too far', 'distance', { miles: 26 }], ['distance not known', 'distance', { miles: null }], ['remote not wanted', 'remote', { remote: true, miles: null }, { remote: 'no' }], ['only remote wanted', 'remote', {}, { remote: 'only' }],
    ['a company to avoid', 'company', { company: 'Example Hosting 1, Inc.' }, { skip: ['example hosting 1 LLC'] }], ['its other names too', 'company', { company: 'Amazon Web Services' }, { skip: ['Amazon.com, Inc.'] }],
    ['the search does not say how near the title is', 'exact', { step: undefined }], ['match too low', 'match', { pct: 59 }], ['no match number', 'match', { pct: null }], ['a similar title', 'exact', { step: 2 }], ['farther away than asked', 'exact', { step: 3 }],
    ['too senior', 'level', { title: 'Senior Data Center Technician' }, { titles: [{ title: 'data center technician', level: 'entry' }] }], ['too junior', 'level', { title: 'Data Center Intern' }, { titles: [{ title: 'data center', level: 'lead' }] }], ['no level in the title is no yes for a manager', 'level', { title: 'Data Center Operations' }, { titles: [{ title: 'data center', level: 'manager' }] }],
  ]) ok(no(more, one) === want, `${what}: does not fit`, no(more, one));
  const NOPAY = { pay_min: null, pay_max: null, pay_unit: null }; ok([NOPAY, { shift: null }, { kind: null }, { ...NOPAY, shift: null, kind: null }].every((one) => no({ unsaid: 'apply' }, one) === ''), 'pay, shift, hours not named: "apply anyway" covers all three, also in Auto');
  ok(['hybrid', 'review', 'auto'].every((mode) => no({ mode, unsaid: 'skip' }, NOPAY) === 'pay') && no({ mode: 'auto' }, NOPAY) === 'pay', '"leave it out" is a no in every mode, and Auto asks nobody');
  ok(['hybrid', 'review'].every((mode) => no({ mode }, { ...NOPAY, shift: null, kind: null }) === '' && silent(rules({ mode }), job(1, { ...NOPAY, shift: null })).join() === 'pay,shift') && no({ mode: 'hybrid' }, { ...NOPAY, shift: 'Nights' }) === 'shift' && no({ mode: 'hybrid' }, { pct: null }) === 'match' && no({ mode: 'hybrid' }, { miles: null }) === 'distance', 'in Hybrid only what is not named waits; a named one that breaks a rule, or no distance, is still a no');
  ok(silentWords(['pay']) === 'They do not say the pay.' && silentWords(['pay', 'hours', 'shift']) === 'They do not say the pay, the hours or the shift.', 'and the reason in plain words');
  ok(no({ unsaid: 'apply' }, { pay_max: 20, pay_min: 18 }) === 'pay' && no({ unsaid: 'apply' }, { shift: 'Nights' }) === 'shift', 'allowing unknown does not allow wrong');
  ok(no({ pay: 24, pay_unit: 'hour' }, { pay_min: 50000, pay_max: 60000, pay_unit: 'year' }) === '' && no({ remote: 'only', place: '' }, { remote: true, miles: null }) === '' && no({ skip: ['Exam'] }) === '', 'year against hour, remote only, half a company name is another company');
  ok(no({ titles: [{ title: 'data center technician', level: 'entry' }] }) === '' && levelOf('Jr. Systems Admin') === 1 && levelOf('Regional Manager') === 4 && levelOf('Project Manager') === null, 'levels');
  for (const [field, value] of [['titles', []], ['titles', [{ title: 'x y', level: 'boss' }]], ['titles', Array(6).fill('cook')], ['place', ''], ['miles', 7], ['remote', 'maybe'], ['pay', -1], ['pay', '22'], ['pay_unit', 'day'], ['shifts', ['noon']], ['hours', 'full'], ['skip', ['!!!']], ['match', 96], ['match', 1.5], ['mode', 'wild'], ['alone', 59], ['alone', 101], ['miles', 5], ['most', 0], ['most', 26], ['unsaid', 'yes']]) ok(readRules({ ...RULES, [field]: value }, 25).field === field, `a wrong ${field} is named`, readRules({ ...RULES, [field]: value }, 25));
  ok(readRules(null).field === 'rules' && firm('The Home Depot, Inc.') === firm('Home Depot'), 'nothing at all, and company names');
});

part('start', async () => {
  const w = world({ jobs: Array.from({ length: 9 }, (_, i) => job(i + 1)) });
  ok(w.p.state(A).state === 'new' && w.p.state(A).words === WORDS && w.p.state(A).agreed === null, 'nobody has agreed to anything at the start');
  ok((await w.p.first(A)).reason === 'rules', 'no list without rules');
  await w.p.put(A, { rules: { ...RULES, most: 5 } }); ok((await w.p.first(A)).reason === 'kit', 'and none without a resume');
  await w.p.put(A, { kit: KIT }); w.fresh(); ok(w.p.start(A, { words: WORDS, version: VERSION }).reason === 'first', 'no start before the list of five was seen');
  const { jobs } = await w.p.first(A); ok(jobs.length === 5 && jobs[0].id === '1001' && jobs[0].pct === 89, 'five, best match first', jobs);
  await w.rounds(3); ok(w.q.adds === 0 && w.q.arrived(A).length === 0, 'seeing the list sends nothing, however long it lasts');
  const next = await w.p.first(A, { out: ['1001', '1003'] }); ok(next.jobs.map(({ id }) => id).join() === '1002,1004,1005,1006,1007', 'the ones left out are replaced', next);
  ok(w.p.start(A, { words: WORDS.replace('without another tap', 'with your tap'), version: VERSION }).reason === 'words' && w.p.start(A, { words: WORDS, version: '2025' }).reason === 'words', 'other words or an old version: no');
  ok(w.p.resume(A).reason === 'agree', 'resume is no way around the consent');
  await w.p.put(A, { rules: { ...RULES, most: 4 } }); ok(w.p.start(A, { words: WORDS, version: VERSION }).reason === 'first', 'after a changed rule the list comes first again');
  await w.p.first(A); ok(w.p.start(A, { words: WORDS, version: VERSION, out: ['1002'] }).ok && w.p.state(A).state === 'running', 'start');
  const [yes] = w.p.consents(A); ok(yes.words === WORDS && yes.version === VERSION && yes.at === w.at && yes.rules.most === 4 && yes.ended === null, 'kept: words, version, time and the rules of that moment', yes);
  await w.rounds(8); const sent = w.q.arrived(A).map(({ url }) => url.split('/').at(-1));
  ok(sent.join() === '1004,1005,1006,1007', 'only those that were not left out, best first, four a day and no more', sent);
  const { sent: log } = await w.p.log(A); ok(log.length === 4 && log.every((each) => each.state === 'sent' && each.proof === 'Thank you for applying' && each.copy) && w.p.state(A).today.sent === 4, 'the record: sent, with proof', log[0]);
  const raw = JSON.parse(w.q.rows('select raw from jobs')[0].raw); ok(raw.consent.kind === 'rules' && raw.consent.words === WORDS && raw.consent.rules.most === 4 && raw.resume.name === KIT.resume.name && raw.match === 86, 'what the line gets says under which consent');
  w.later(24 * 3600000); await w.rounds(3); ok(w.q.arrived(A).length === 6, 'the next day it goes on', w.q.arrived(A).length);
  await w.p.put(A, { rules: { ...RULES, most: 25 } }); await w.rounds(6); ok(w.q.arrived(A).length === 6 && new Set(w.q.arrived(A).map(({ url }) => url)).size === 6, 'and nothing goes twice when the jobs run out');
  ok(w.errors.length === 0, 'no errors', w.errors); w.end();
});

part('same', async () => {
  const w = world({ jobs: [job(1), job(2, { company: 'Example Hosting 1 Inc', url: 'https://boards.greenhouse.io/other/jobs/7' }), job(3), job(4), job(5), job(6), job(7, { title: 'Data Center Technician II' })] });
  await w.p.put(A, { applied: [{ url: 'https://boards.greenhouse.io/example3/jobs/1003?src=x', company: '', title: '' }, { url: '', company: 'Example Hosting 4, LLC', title: 'data center technician' }] });
  w.q.run('insert into hand values (?, ?, ?)', A, 'Data Center Technician', 'Example Hosting 5');
  const { first } = await w.ready(A, { most: 25 }); ok(first.jobs.map(({ id }) => id).join() === '1001,1002,1006,1007', 'applied before, closed by them, or sent by hand: not in the list', first);
  await w.rounds(8); const sent = w.q.arrived(A).map(({ url }) => url.split('/').at(-1)); ok(sent.join() === '1001,1006,1007', 'the same title at the same company goes once', sent);
  ok(w.asked.at(-1).applied.length === 2 && w.asked.at(-1).exact === true && w.asked.at(-1).resume === KIT.resumeText, 'the search is told what they applied to, and to stay exact');
  w.q.refuse = 'duplicate'; w.jobs.push(job(8)); w.later(24 * 3600000); await w.rounds(3); ok((await steps(w, A)).skipped.join() === 'before', 'the line knows better: skipped, applied before', await steps(w, A)); w.end();
});

part('reasons', async () => {
  const cases = [['question', { state: 'check', code: 'question', asks: ['How many racks have you built?'] }], ['about-you', { state: 'check', code: 'question', asks: ['Have you ever been convicted of a felony?'] }], ['sign', { state: 'check', code: 'question', agrees: [{ text: 'I release the company from any claim' }] }], ['sign', { code: 'sign' }], ['code', { code: 'nocode' }], ['code', { code: 'code' }], ['check', { code: 'captcha' }], ['account', { code: 'signin' }], ['by-hand', { code: 'chrome-only' }], ['look', { state: 'check', code: 'review' }], ['look', { code: 'honest' }], ['look', { code: 'no-form' }], ['look', { code: 'once' }], ['again', { code: 'late' }]];
  const skips = [['before', { code: 'twin' }], ['closed', { code: 'closed-job' }], ['closed', { code: 'gone' }], ['trouble', { code: 'something new' }]];
  for (const [reason, end] of [...cases, ...skips]) {
    const w = world({ jobs: [job(1), job(2)] }); w.q.does[job(1).url] = end; await w.ready(A); await w.rounds(3); const got = await steps(w, A), yours = cases.some(([, each]) => each === end);
    ok((yours ? got.yours : got.skipped).join() === reason && w.q.arrived(A).length === 1 && w.q.arrived(A)[0].url === job(2).url, `${end.code}${end.asks ? ' (' + end.asks + ')' : ''}: ${yours ? 'theirs' : 'skipped'}, "${reason}", and the next one goes out`, got);
    if (reason === 'question') { const { yours: [one] } = await w.p.log(A); ok(one.can === 'answer' && one.say === SAY.question && one.url === job(1).url, 'with the link and what is missing');
      ok(w.p.mayGo(A, one.id) === 'stopped', 'Autopilot itself never sends this one any more'); await w.p.pause(A); w.q.send(A, one.id); await w.q.work(); ok(w.q.arrived(A).length === 2, 'their own Send goes out, also while Autopilot is paused'); ok((await steps(w, A)).sent === 2 && (await steps(w, A)).yours.length === 0, 'when they finish it themselves it counts as sent'); }
    w.end();
  }
  for (const code of ['late', 'nocode']) { const w = world({ jobs: [job(1)] }); w.q.does[job(1).url] = { code }; await w.ready(A); await w.rounds(1); const { yours: [one] } = await w.p.log(A); w.q.send(A, one.id); await w.q.work(); const got = await steps(w, A); ok(one.can === 'answer' && got.sent === 1 && w.p.used(A) === 1 && w.q.arrived(A).length === 1, `${code}: theirs, one press goes on, and then it counts as sent`, [one, got]); w.end(); }
  { const w = world({ jobs: [job(1)] }); w.q.does[job(1).url] = { state: 'confirm with employer', code: 'emailed', step: 'submit' }; await w.ready(A); await w.p.tick(); await w.q.work(); ok((await steps(w, A)).going === 1, 'at the emailed code it is not over yet'); const { sending } = await w.p.pause(A); ok(sending === null && (await steps(w, A)).skipped.join() === 'stopped' && w.q.arrived(A).length === 0, 'and a pause stops it there'); w.end(); }
  ok(endOf({ state: 'needs you', code: 'nocode', canAgain: true })[2] === 'answer' && endOf({ state: 'queued', code: '' }).length === 0, 'one press goes on after a missing code; on its way is no end');
  // the line itself ended it before Submit, for a reason of its own (a restart, a switch, a jam): one new try, then it is shown to them and never sent again by itself
  for (const code of ['stopped', 'rules-off', 'stuck', 'lost', 'held', 'off', 'server-off', 'slow', 'broken']) {
    const one = world({ jobs: [job(1)] }); one.q.does[job(1).url] = { code }; await one.ready(A); await one.p.tick(); await one.q.work(); ok(one.q.adds === 1 && (await one.p.log(A)).skipped.length === 1 && one.p.state(A).today.skipped === 1, `${code}, nothing was sent: it stands in the record`, await one.p.log(A));
    delete one.q.does[job(1).url]; one.p.found.clear(); one.later(3 * 3600000); await one.rounds(3); ok(one.q.arrived(A).length === 1 && one.q.adds === 2 && one.q.rows('select distinct id from jobs').length === 2, `${code}: back in line as a new try, sent once`, one.q.adds); one.end();
    const two = world({ jobs: [job(1)] }); two.q.does[job(1).url] = { code }; await two.ready(A); for (let i = 0; i < 4; i++) { two.p.found.clear(); two.later(3 * 3600000); await two.rounds(2); } const { yours: [left], skipped } = await two.p.log(A);
    ok(two.q.adds === 2 && left?.reason === 'cut' && left.say === 'We stopped before sending.' && left.can === 'open' && left.url === job(1).url && !skipped.length && !two.q.arrived(A).length, `${code} again: "We stopped before sending", theirs to finish, never by itself`, { adds: two.q.adds, left }); two.end();
    const three = world({ jobs: [job(1)] }); three.q.does[job(1).url] = { code }; await three.ready(A); await three.p.tick(); await three.q.work(async () => three.q.run('insert into claims values (?, ?)', A, job(1).url)); for (let i = 0; i < 3; i++) { three.p.found.clear(); three.later(3 * 3600000); await three.rounds(2); } const { yours: [maybe] } = await three.p.log(A);
    ok(three.q.adds === 1 && maybe?.reason === 'unsure' && /^Not sure it arrived/.test(maybe.say) && !three.q.arrived(A).length, `${code}, and the record does not prove it: "Not sure it arrived", never again`, { adds: three.q.adds, maybe }); three.end();
  }
  ok(WORDS.includes(` ${TRUTH} `) && VERSION === '2026-12-30.2', 'the permission names the box, under a new version');
  ok(JSON.stringify(chosenOnly({ gender: 'decline', hispanic: 'decline', race: 'White', site: 'x' })) === '{"race":"White","site":"x"}' && chosenOnly({ gender: 'decline' }, true).gender === 'decline' && !('disability' in chosenOnly({}, true)), 'private questions: only what they chose, never a "decline" of ours');
  const w = world({ jobs: [job(1), job(2)] }); w.q.does[job(1).url] = { state: 'not confirmed' }; await w.ready(A); await w.rounds(3); w.later(24 * 3600000); await w.rounds(3);
  ok((await steps(w, A)).unsure === 1 && w.p.state(A).today.sent === 0 && w.q.adds === 2, 'not confirmed: never counted as sent, never tried again', await steps(w, A)); w.end();
});

part('stop', async () => {
  for (const [how, act, reason] of [['pause', (w) => w.p.pause(A), 'stopped'], ['consent withdrawn', (w) => w.p.withdraw(A), 'stopped'], ['Autopilot switched off by us', (w) => w.switch({ on: false, systems: { greenhouse: true }, people: PEOPLE }), 'system'], ['that system switched off', (w) => w.switch({ on: true, systems: { greenhouse: false, lever: true }, people: PEOPLE }), 'system'], ['a broken switch file', (w) => w.switch('{"on": tr'), 'system'], ['not one of the chosen people any more', (w) => w.switch({ on: true, systems: { greenhouse: true }, people: [B] }), 'system'], ['an empty list of people', (w) => w.switch({ on: true, systems: { greenhouse: true }, people: [] }), 'system'], ['no list of people', (w) => w.switch({ on: true, systems: { greenhouse: true } }), 'system'],
    ['the plan ended', (w) => { w.accounts = { plan: false, locked: false, mark: true }; w.fresh(); }, 'stopped'], ['the account is locked', (w) => { w.accounts = { plan: true, locked: true, mark: true }; w.fresh(); }, 'stopped'], ['the apply mark is gone', (w) => { w.accounts = { plan: true, locked: false, mark: false }; w.fresh(); }, 'stopped'], ['nobody could check the plan for more than a day', (w) => { w.accounts = null; w.p.run('update accounts set at = at - 86400001'); }, 'stopped'], ['our consent words are newer', (w) => { const row = w.p.get('select * from consents'); w.p.run('update consents set what = ?', w.p.seal(A, 'consent', { ...w.p.read(A, 'consent', row.what), version: '2026-01-01' })); }, 'stopped'],
    ['the stop button for everything', (w) => { w.q.halted = true; }, 'system'], ['a rule that now says no', (w) => w.p.put(A, { rules: { ...RULES, pay: 40 } }), 'rules']]) {
    const w = world({ jobs: [job(1), job(2), job(3)] }); await w.ready(A);
    await w.p.tick(); await w.q.work(async () => { await act(w); }); const got = await steps(w, A);
    ok(w.q.arrived(A).length === 0 && got.skipped.join() === reason, `${how}, while the form is being filled in: it does not go out`, got);
    await w.rounds(5); ok(w.q.arrived(A).length === 0 && w.q.adds === 1, 'and nothing new is begun', w.q.adds); w.end();
  }
  const w = world({ jobs: Array.from({ length: 6 }, (_, i) => job(i + 1)) }); await w.ready(A, { most: 25 }); await w.p.tick(); await w.p.pause(A);
  ok(w.q.rows("select 1 from jobs where state = 'queued'").length === 0, 'pause takes out what still waits'); await w.p.put(A, { rules: { ...RULES, most: 25, match: 10 } }); await w.rounds(2); ok(w.p.state(A).state === 'paused' && w.q.adds === 1, 'a changed rule does not end a pause');
  ok(w.p.resume(A).ok, 'go on'); await w.rounds(2); ok(w.q.arrived(A).length === 2 && w.q.arrived(A)[0].url === job(1).url, 'and it goes on, with the one that was stopped first'); await w.q.stop(A, w.q.rows("select id from jobs where state = 'queued'")[0].id); w.p.found.clear(); await w.rounds(4); ok(w.q.arrived(A).length === 5 && !w.q.arrived(A).some(({ url }) => url === job(3).url), 'one they stopped by hand stays out', w.q.arrived(A).map(({ url }) => url));
  w.q.run("insert into jobs (id, person, url, state, step, raw) values ('x', ?, 'u', 'sending', 'submit', '{}')", A); w.p.run('update picks set id = ? , step = ? where id = ?', 'x2', 'sent', w.q.arrived(A)[0].id);
  await w.p.withdraw(A); ok(w.p.resume(A).reason === 'agree' && w.p.start(A, { words: WORDS, version: VERSION }).reason === 'first' && w.p.consents(A)[0].ended === w.at, 'after a withdrawal only a new yes helps, and the old one is kept with its end'); w.end();
  const v = world({ jobs: [job(1)] }); await v.ready(A); await v.p.tick(); v.q.run("update jobs set state = 'sending', step = 'submit'"); const { sending } = await v.p.pause(A);
  ok(sending?.title === 'Data Center Technician' && v.q.rows("select 1 from jobs where code = 'stopped'").length === 0, 'what is being submitted right now is named and left alone'); v.end();
  // the press comes at the worst moment: between the question of the store and nothing at all
  const u = world({ jobs: [job(1)] }); await u.ready(A); await u.p.tick(); const [{ id }] = u.q.rows('select id from jobs'); ok(u.p.mayGo(A, id) === '' && u.p.mayGo(B, id) === 'stopped' && u.p.mayGo(A, 'no-such') === 'stopped', 'the question before Submit: only for its own person and its own number');
  const wait = u.p.withdraw(A); ok(u.p.mayGo(A, id) === 'stopped', 'a withdrawal counts at once, before anything else has happened'); await wait; u.end();
  // sent, and its card taken out before Autopilot has looked. Then a pause and on again. With and without the line's own mark of what was sent
  for (const marks of [true, false]) { const x = world({ jobs: [job(1)] }); x.q.marks = marks; await x.ready(A); await x.p.tick(); await x.q.work(); x.q.run('delete from jobs'); await x.p.pause(A); x.p.resume(A); x.later(3 * 3600000); await x.rounds(4); ok(x.q.arrived(A).length === 1 && (await steps(x, A)).skipped.join() === 'taken', `a missing card is never begun again (${marks ? 'with' : 'without'} the mark)`, x.q.arrived(A).length); x.end(); }
  // it comes while the search is still looking
  const s = world({ jobs: [job(1)] }); await s.ready(A); s.p.found.clear(); let paused; s.slow = async () => { paused ||= s.p.pause(A); await paused; }; await s.p.tick(); ok(s.q.adds === 0, 'a pause during a slow search: nothing is put in'); s.end();
});

part('people', async () => {
  const w = world({ jobs: Array.from({ length: 12 }, (_, i) => job(i + 1)) }); await w.ready(A, { most: 25 }); await w.ready(B, { most: 25 }); await w.ready(C, { most: 2, titles: ['data center'], match: 0 });
  await w.p.tick(); ok(w.q.rows('select person from jobs').map(({ person }) => person).sort().join() === [A, B, C].sort().join(), 'each gets one turn before anybody gets a second');
  await w.q.work(); w.later(60000); await w.p.tick(); ok(w.q.adds === 3, 'and not the next one within three minutes'); w.later(3 * 60000);
  await w.rounds(3); ok(w.q.arrived(A).length === 4 && w.q.arrived(B).length === 4 && w.q.arrived(C).length === 2, 'the same job may go out for two people, each has an own ceiling', [A, B, C].map((each) => w.q.arrived(each).length));
  await w.p.pause(A); await w.rounds(2); ok(w.q.arrived(A).length === 4 && w.q.arrived(B).length === 6, 'one pauses, the other goes on');
  ok((await w.p.log(A)).sent.every(({ id }) => w.q.arrived(A).some((each) => each.id === id)) && !(await w.p.log(A)).sent.some(({ id }) => w.q.arrived(B).some((each) => each.id === id)), 'nobody sees the other one\'s record');
  await w.p.forget(A); ok(['riders', 'kits', 'consents', 'picks', 'outs', 'accounts'].every((table) => w.p.get(`select count(*) n from ${table} where person = ?`, A).n === 0) && w.p.state(A).state === 'new' && w.p.state(B).state === 'running', 'delete everything: nothing is left of one, the other keeps all'); wipe(path.join(w.dir, 'autopilot.db'), B); ok(w.p.state(B).state === 'new' && w.p.state(C).state === 'running', 'the same in a file nobody works with'); w.end();
  const v = world({ jobs: [job(1), job(2)] }); await v.ready(A); await v.ready(B); let broken = true; v.answer = ({ applied }) => broken ? { ok: false, why: 'busy' } : null; v.p.found.clear(); await v.p.tick(); ok(v.errors.length === 2 && v.q.adds === 0, 'the search is down: nothing happens'); broken = false; v.later(16 * 60000); await v.p.tick(); ok(v.q.adds === 2, 'and later it goes on'); v.end();
  // deleted while an application is on its way into the line
  const u = world({ jobs: [job(1)] }); await u.ready(A); const { add } = u.q; let gone; u.q.add = async (...all) => { gone = u.p.forget(A); return add(...all); }; await u.p.tick(); await gone; ok(u.p.get('select count(*) n from picks').n === 0 && u.p.get('select count(*) n from riders').n === 0, 'deleted in the middle of an add: nothing comes back'); await u.q.work(); ok(u.q.arrived(A).length === 0, 'and that one does not go out'); u.end();
});

part('system', async () => {
  const jobs = [1, 2, 3, 4, 5].map((n) => job(n)).concat([6, 7].map((n) => job(n, { system: 'lever', url: `https://jobs.lever.co/example/${n}` }))), w = world({ jobs }); for (const n of [1, 2, 3]) w.q.does[job(n).url] = { code: n === 2 ? 'chrome-only' : 'captcha' };
  await w.ready(A, { most: 25 }); await w.rounds(9); const sent = w.q.arrived(A).map(({ url }) => url);
  ok(sent.length === 2 && sent.every((url) => url.includes('lever')), 'three refusals or checks: that system rests by itself, the other one goes on', sent); ok(/We take a break with some companies today/.test(w.p.state(A).note), 'the person is told', w.p.state(A).note);
  w.later(24 * 3600000); await w.rounds(3); ok(w.q.arrived(A).length === 2, 'it does not start again by itself'); w.p.wake('greenhouse'); w.later(2 * 3600000); await w.rounds(3); ok(w.q.arrived(A).length === 4, 'only we wake it');
  w.end(); const v = world({ jobs: [job(1), job(2, { system: 'workday' })] }); v.switch({ on: true, systems: { greenhouse: true }, people: PEOPLE }); await v.ready(A); await v.rounds(3); ok(v.q.arrived(A).length === 1, 'a system without a switch of its own is off'); const fits = await v.p.fits(A, RULES); ok(fits.fits === 2 && fits.sendable === 0, 'the live count: two fit, none can go any more', fits);
  const less = await v.p.fits(A, { ...RULES, pay: 35 }); ok(less.fits === 0 && less.out[0].rule === 'pay' && less.out[0].count === 2 && v.p.state(A).rules.pay === 22, 'which rule leaves out how many, and nothing is saved', less); ok((await v.p.fits(A, { ...RULES, miles: 1 })).field === 'miles', 'a wrong rule is named'); v.end();
  const u = world({ jobs: [job(1)] }); fs.rmSync(u.switchFile); ok(!u.p.on(A) && (await autopilotCall(u.p, { method: 'POST', part: 'start', person: A, read: async () => ({ words: WORDS, version: VERSION }) }))[1].reason === 'off', 'no switch file: off'); u.end();
  for (const reason of ['server-off', 'consent', 'limit']) { const x = world({ jobs: [job(1)] }); await x.ready(A); x.q.refuse = reason; await x.p.tick(); ok(x.p.get('select count(*) n from picks').n === 0, `${reason}: nothing is lost, the job is still there for later`); x.q.refuse = null; x.later(61 * 60000); x.p.found.clear(); await x.rounds(1); ok(x.q.arrived(A).length === 1, 'and goes out later'); x.end(); }
  const y = world({ jobs: [job(1)] }); await y.ready(A); y.q.refuse = 'resume'; await y.p.tick(); ok(y.p.state(A).state === 'paused' && /resume/.test(y.p.state(A).note), 'a resume the line does not take: paused, in plain words'); y.end();
});

part('modes', async () => {
  const jobs = [95, 90, 85, 80, 70, 65].map((pct, i) => job(i + 1, { pct })), at = (w, person = A) => w.q.arrived(person).map(({ url }) => +url.split('/').at(-1) - 1000).join(), asks = async (w) => (await w.p.log(A)).asks;
  ok(rules({ mode: undefined }).mode === 'hybrid' && rules({ mode: undefined }).alone === 85, 'hybrid when nobody says anything');
  { const w = world({ jobs: [...jobs] }); await w.ready(A, { mode: 'auto', most: 25 }); await w.rounds(8); ok(at(w) === '1,2,3,4,5,6' && (await asks(w)).length === 0, 'auto: every job that fits goes out', at(w)); w.end(); }
  { const w = world({ jobs: [...jobs] }); await w.ready(A, { mode: 'review', most: 25 }); await w.rounds(5); const list = await asks(w); ok(at(w) === '' && w.q.adds === 0 && list.length === 6 && w.p.state(A).today.asking === 6, 'review: none goes out, each one waits', list.length);
    ok(w.p.yes(A, { ids: [list.find(({ pct }) => pct === 70).id, 'nobody'] }).ids.length === 1 && w.p.yes(B, { ids: [list[0].id] }).ok === false, 'one tap, only for the own job'); await w.rounds(3); ok(at(w) === '5', 'then exactly that one goes', at(w)); ok(w.p.no(A, { ids: [list[0].id] }).ok, 'not interested'); w.later(3 * 3600000); await w.rounds(3); ok(at(w) === '5' && (await asks(w)).length === 4, 'and it never comes back'); w.end(); }
  { const w = world({ jobs: [...jobs] }); await w.ready(A, { mode: 'hybrid', alone: 85, most: 5 }); await w.rounds(6); const list = await asks(w); ok(at(w) === '1,2,3' && list.map(({ pct }) => pct).join() === '80,70,65', 'hybrid: 85 and up go, below it they wait', [at(w), list.map(({ pct }) => pct)]);
    w.p.yes(A, { ids: list.map(({ id }) => id) }); await w.rounds(6); ok(at(w) === '1,2,3,4,5' && (await asks(w)).length === 1, 'the ceiling of the day holds for taps too'); w.later(24 * 3600000); await w.rounds(2); ok(at(w) === '1,2,3,4,5,6', 'the last tap goes the next day'); w.end(); }
  { const w = world({ jobs: [job(1, { pct: null }), job(2, { pct: 85 })] }); await w.ready(A, { mode: 'hybrid', match: 0, alone: 85 }); await w.rounds(3); ok(at(w) === '2' && (await asks(w)).length === 1, 'no match number: never by itself in hybrid'); w.end(); }
  // switching while it runs
  { const w = world({ jobs: [...jobs] }), put = (more) => w.p.put(A, { rules: { ...RULES, most: 25, ...more } }); await w.ready(A, { mode: 'auto', most: 25 }); await w.p.tick(); await w.q.work(); w.later(4 * 60000); await w.p.tick(); await put({ mode: 'review' }); await w.q.work(); ok(at(w) === '1' && w.p.state(A).state === 'running' && !w.p.state(A).agree && (await asks(w)).map(({ url }) => url).join() === jobs[1].url, 'auto to review: no new consent needed, and the one in the line goes back to a question'); w.later(4 * 60000); await w.rounds(4); const five = await asks(w); ok(at(w) === '1' && five.length === 5, 'every next one waits'); w.p.yes(A, { ids: [five[0].id] }); await w.rounds(1); ok(at(w) === '1,2' && JSON.parse(w.q.rows('select raw from jobs order by rowid desc')[0].raw).consent.tap > 0, 'and goes with one tap, which stands in its record');
    await put({ mode: 'hybrid' }); await w.rounds(3); ok(at(w) === '1,2' && !w.p.state(A).agree, 'back within what they agreed to: no consent, and what waits still waits'); w.p.no(A, { ids: [] }); w.end(); }
  { const w = world({ jobs: [...jobs] }), put = (more) => w.p.put(A, { rules: { ...RULES, most: 25, ...more } }); await w.ready(A, { mode: 'review', most: 25 }); w.jobs.splice(3); w.p.found.clear(); await w.rounds(1); await put({ mode: 'auto' }); w.jobs.push(job(7, { pct: 99 })); w.p.found.clear(); await w.rounds(3); ok(at(w) === '' && w.p.state(A).agree && w.p.state(A).state === 'running' && (await asks(w)).some(({ pct }) => pct === 99), 'review to auto without a new yes: still nothing goes by itself');
    w.fresh(); ok(w.p.start(A, { words: WORDS, version: VERSION }).ok && !w.p.state(A).agree && w.p.consents(A).length === 2 && w.p.consents(A)[1].rules.mode === 'auto', 'the new yes is kept beside the old one'); w.jobs.push(job(8, { pct: 98 })); w.p.found.clear(); await w.rounds(3); ok(at(w) === '8', 'from then on the next one goes by itself', at(w)); w.end(); }
  { const w = world({ jobs: [...jobs] }); await w.ready(A, { mode: 'hybrid', alone: 85 }); await w.p.tick(); await w.q.work(async () => { await w.p.put(A, { rules: { ...RULES, mode: 'hybrid', alone: 96 } }); }); ok(at(w) === '' && (await asks(w)).some(({ url }) => url === jobs[0].url), 'the percent raised while the form is filled in: it waits for a tap'); w.end(); }
  { const w = world({ jobs: [...jobs] }), put = (more) => w.p.put(A, { rules: { ...RULES, most: 25, ...more } }); await w.ready(A, { mode: 'hybrid', alone: 90, most: 25 }); await put({ mode: 'hybrid', alone: 60 }); await w.rounds(6); ok(at(w) === '1,2' && w.p.state(A).agree, 'a lower "send by itself" percent is freer too'); await put({ mode: 'hybrid', alone: 95 }); ok(!w.p.state(A).agree, 'a higher one is not'); w.end(); }
  // the posting leaves something out
  const quiet = (n, more = {}) => job(n, { pct: 95, pay_min: null, pay_max: null, pay_unit: null, ...more }), some = () => [quiet(1), job(2, { pct: 95 }), quiet(3, { shift: null }), quiet(4, { shift: 'Nights' })];
  { const w = world({ jobs: some() }), put = (more) => w.p.put(A, { rules: { ...RULES, most: 25, ...more } }); await w.ready(A, { mode: 'hybrid', most: 25 }); await w.rounds(4); const list = await asks(w); ok(at(w) === '2' && list.map(({ why }) => why).join('|') === 'They do not say the pay.|They do not say the pay or the shift.' && list[0].unsaid.join() === 'pay', 'hybrid: 95% but no pay named waits for a tap and says why, the wrong shift is dropped', list);
    w.p.yes(A, { ids: [list[0].id] }); await w.p.tick(); await put({ mode: 'auto' }); await w.q.work(); ok(at(w) === '2,1' , 'their tap is a yes to what is not named, also when the mode changes right after', at(w)); await w.rounds(2); ok((await asks(w)).length === 0 && at(w) === '2,1', 'in Auto the others are left out'); w.end(); }
  { const w = world({ jobs: some() }), put = (more) => w.p.put(A, { rules: { ...RULES, most: 25, ...more } }); await w.ready(A, { mode: 'auto', most: 25 }); await w.rounds(3); ok(at(w) === '2' && (await asks(w)).length === 0, 'auto leaves it out'); await put({ mode: 'auto', unsaid: 'apply' }); w.later(3 * 3600000); await w.rounds(3); ok(at(w) === '2' && w.p.state(A).agree, '"apply anyway" later is freer: not before a new yes'); w.fresh(); w.p.start(A, { words: WORDS, version: VERSION }); await w.rounds(4); ok(at(w) === '2,1,3' && !w.p.state(A).agree, 'then they go by themselves, the wrong shift never', at(w)); w.end(); }
  { const w = world({ jobs: some() }), put = (more) => w.p.put(A, { rules: { ...RULES, most: 25, ...more } }); await w.ready(A, { mode: 'hybrid', unsaid: 'apply', most: 25 }); await w.p.tick(); await put({ mode: 'hybrid', unsaid: 'ask' }); await w.q.work(); ok(at(w) === '' && w.q.adds === 1, '"apply anyway" taken back while the form is filled in: it does not go out'); w.end(); }
  { const w = world({ jobs: some() }); await w.ready(A, { mode: 'hybrid', most: 25 }); const got = await w.p.fits(A, { ...RULES, mode: 'hybrid', alone: 85, most: 25 }), { jobs: five } = await w.p.first(A); ok(JSON.stringify(got.modes) === JSON.stringify({ auto: { alone: 1, ask: 0, out: 2, later: 0 }, hybrid: { alone: 1, ask: 2, out: 0, later: 0 }, review: { alone: 0, ask: 3, out: 0, later: 0 } }) && got.unsaid === 2 && got.out[0].rule === 'shift', 'the count for each mode knows it too', got); ok(five.map(({ alone, why }) => alone + why).join() === 'falseThey do not say the pay.,true,falseThey do not say the pay or the shift.', 'and the first five say it', five); w.end(); }
  { const w = world({ jobs: Array.from({ length: 20 }, (_, i) => job(i + 1, { pct: 99 - i })) }); await w.ready(A, { mode: 'hybrid', alone: 95, most: 3 }); const { modes } = await w.p.fits(A, { ...RULES, mode: 'hybrid', alone: 95, most: 3 }); await w.rounds(6); const list = await asks(w); ok(at(w) === '1,2,3' && list.length === 10 && modes.hybrid.ask === 10, 'the ceiling is used up, and the questions are asked all the same', [at(w), list.length]);
    w.p.yes(A, { ids: list.slice(0, 2).map(({ id }) => id) }); await w.rounds(3); ok(at(w) === '1,2,3', 'a tap in the evening waits'); w.later(24 * 3600000); await w.rounds(4); ok(at(w) === '1,2,3,6,7,4' || w.q.arrived(A).length === 6, 'and goes out the next day', at(w)); w.end(); }
  // the day turns at midnight where they live. 8:00 in the evening in Dallas is 4:00 in the afternoon in Honolulu and already tomorrow in Berlin
  for (const [tz, hours, sent] of [['Pacific/Honolulu', 5, 2], ['America/Chicago', 5, 4], ['Not/AZone', 5, 4]]) { const w = world({ jobs: [...jobs], start: Date.parse('2026-12-31T02:00:00Z') }); await w.p.put(A, { kit: { ...KIT, tz } }); w.ready = null; w.fresh(); await w.p.put(A, { rules: { ...RULES, most: 2 } }); await w.p.first(A); w.p.start(A, { words: WORDS, version: VERSION }); await w.rounds(4); w.later(hours * 3600000); await w.rounds(4); ok(w.q.arrived(A).length === sent, `${tz}: ${sent} after ${hours} more hours`, w.q.arrived(A).length); w.end(); }
  // the numbers add up, whatever the rules, the systems and the day are
  { const mixed = Array.from({ length: 40 }, (_, i) => job(i + 1, { pct: 99 - i, ...(i % 3 ? {} : { pay_min: null, pay_max: null, pay_unit: null }), ...(i % 4 ? {} : { shift: null }), ...(i % 5 ? {} : { system: 'workday' }), ...(i % 7 ? {} : { shift: 'Nights' }) })), w = world({ jobs: mixed }); await w.ready(A, { mode: 'hybrid', most: 5 }); let bad = [], seen = new Set();
    for (let day = 0; day < 3; day++) { for (const mode of ['auto', 'hybrid', 'review']) for (const unsaid of ['skip', 'ask', 'apply']) for (const most of [1, 25]) for (const alone of [60, 85]) { const got = await w.p.fits(A, { ...RULES, mode, unsaid, most, alone }), sums = Object.values(got.modes); if (!(got.sendable <= got.fits && sums.every((m) => m.alone + m.ask + m.out + m.later === got.sendable && Object.values(m).every((n) => n >= 0)))) bad.push([mode, unsaid, got]); seen.add([day, unsaid, got.fits, got.sendable].join()); } await w.rounds(2); }
    ok(bad.length === 0 && seen.size === 9, 'alone + ask + out + later is always what we can send, and the mode changes neither "fits" nor "sendable"', [bad[0], [...seen]]); w.end(); }
  // what counts for the day
  { const w = world({ jobs: [...jobs] }); w.q.does[jobs[0].url] = { code: 'gone' }; w.q.does[jobs[1].url] = { code: 'signin' }; w.q.does[jobs[2].url] = { state: 'not confirmed' }; await w.ready(A, { mode: 'auto', most: 2 }); await w.rounds(8); ok(at(w) === '4' && w.p.used(A) === 2, 'two a day: skipped and theirs do not count, "not sure" does', at(w)); w.end(); }
  { const w = world({ jobs: [...jobs] }); await w.ready(A, { mode: 'review', most: 2 }); const { modes } = await w.p.fits(A, { ...RULES, mode: 'review', alone: 85, most: 2 }); ok(JSON.stringify(modes) === JSON.stringify({ auto: { alone: 2, ask: 0, out: 0, later: 4 }, hybrid: { alone: 2, ask: 3, out: 0, later: 1 }, review: { alone: 0, ask: 6, out: 0, later: 0 } }), 'what each mode would do today', modes);
    await w.rounds(2); await w.p.pause(A); const [one] = await asks(w); ok(w.p.yes(A, { ids: [one.id] }).reason === 'paused', 'no tap while it is paused'); w.later(8 * 24 * 3600000); w.fresh(); w.p.resume(A); w.jobs.length = 0; w.p.found.clear(); await w.rounds(1); ok((await asks(w)).length === 0, 'after a week a question goes away'); w.end(); }
  { const w = world({ jobs: [...jobs] }); await w.ready(A, { mode: 'review' }); await w.rounds(1); await w.p.put(A, { rules: { ...RULES, mode: 'review', match: 75 } }); ok((await asks(w)).length === 4, 'a changed rule clears what no longer fits'); await w.p.withdraw(A); ok((await asks(w)).length === 0, 'a withdrawal clears them all'); w.end(); }
});

part('account', async () => {
  for (const [why, facts, words] of [['plan', { plan: false, locked: false, mark: true }, /plan has ended/], ['locked', { plan: true, locked: true, mark: true }, /locked/], ['mark', { plan: true, locked: false, mark: false }, /not on for your account/], ['locked', {}, /locked/]]) {
    const w = world({ jobs: [job(1), job(2), job(3)] }); await w.ready(A); await w.rounds(1); w.accounts = facts; await w.rounds(3);
    ok(w.q.arrived(A).length === 1 && w.p.state(A).state === 'paused' && words.test(w.p.state(A).note), `${why}: it stops and says why`, w.p.state(A)); ok(w.p.resume(A).reason === why && w.p.start(A, { words: WORDS, version: VERSION }).reason === why, 'and no start and no resume helps');
    w.accounts = { plan: true, locked: false, mark: true }; await w.rounds(3); ok(w.q.arrived(A).length === 1, 'when it is well again it does not start by itself'); ok(w.p.resume(A).ok, 'but the person can'); await w.rounds(2); ok(w.q.arrived(A).length === 3, 'and it goes on'); w.end();
  }
  const w = world({ jobs: [job(1), job(2), job(3)] }); await w.ready(A); await w.rounds(1); w.accounts = null; w.later(20 * 60000); await w.rounds(1); ok(w.q.arrived(A).length === 2, 'the plan can\'t be checked for 20 minutes: it goes on'); w.later(20 * 60000); await w.rounds(2); ok(w.q.arrived(A).length === 2 && w.p.state(A).state === 'running' && /can't check your plan/.test(w.p.state(A).note) && w.p.state(A).today.waiting === 0, 'for more than 30 minutes: it waits, says so, and nothing goes out', w.p.state(A)); w.later(24 * 3600000); await w.rounds(2); ok(w.q.arrived(A).length === 2 && w.p.state(A).state === 'paused' && /more than a day/.test(w.p.state(A).note) && w.p.resume(A).reason === 'unchecked', 'for more than a day: it stops'); w.end();
  { const v = world({ jobs: [job(1), job(2), job(3)] }), good = v.accounts; await v.ready(A); await v.rounds(1); v.accounts = null; v.later(3 * 3600000); await v.rounds(3); ok(v.q.arrived(A).length === 1 && v.p.resume(A).reason === 'unchecked', 'it waited 3 hours'); v.accounts = good; await v.rounds(2); ok(v.q.arrived(A).length === 3 && v.p.state(A).state === 'running' && !v.p.state(A).note, 'the database is back: it goes on by itself, and nothing is lost', [v.q.arrived(A).length, v.p.state(A).note]); v.end(); }
  { const v = world({ jobs: [job(1)] }); await v.ready(A); await v.p.tick(); v.accounts = null; v.later(31 * 60000); await v.q.work(); ok(v.q.arrived(A).length === 0, 'in the line when the 30 minutes are over: the last question before Send is a no'); v.accounts = { plan: true, locked: false, mark: true }; await v.rounds(3); ok(v.q.arrived(A).length === 1, 'and it goes out once when there is an answer again', v.q.arrived(A).length); v.end(); }
  const v = world({ jobs: [job(1)] }); v.accounts = null; const { start } = await v.ready(A); ok(start.reason === 'unchecked', 'never checked: no start'); v.end();
  const asked = [], ask = accountsOf({ url: 'https://x.example', key: 'public', secret: 'z'.repeat(40), get: async (url, how) => { asked.push([url, JSON.parse(how.body)]); return { ok: true, json: async () => [{ id: A, plan: true, locked: false, mark: true }] }; } }), said = await ask([A, B]);
  ok(said[A].plan && !said[A].locked && said[B].locked && !said[B].plan && asked[0][1].p_ids.length === 2, 'the question to the database: whoever is not in the answer counts as locked', said); ok(await accountsOf({ url: 'u', key: 'k', secret: 's', get: async () => ({ ok: false, status: 500 }) })([A]).then(() => false, () => true), 'a failed question is no answer');
});

part('web', async () => {
  const w = world({ jobs: [job(1), job(2)] }), call = (method, part, said, before) => autopilotCall(w.p, { method, part, person: A, read: async () => said, before });
  w.fresh(); ok((await call('PUT', '', { rules: { ...RULES, miles: 3 }, kit: KIT }))[1].field === 'miles' && w.p.state(A).kit === null, 'half a save is no save'); ok((await call('PUT', '', { kit: { ...KIT, resumeText: 'short' } }))[1].field === 'resumeText' && (await call('PUT', '', {}))[1].reason === 'fields', 'a wrong kit is named');
  ok((await call('PUT', '', { rules: RULES, kit: KIT }))[1].ok, 'saved'); ok((await call('POST', 'first', {}))[1].jobs.length === 2 && (await call('POST', 'start', { words: WORDS, version: VERSION }))[1].state === 'running', 'first and start'); await w.rounds(2);
  const [, log] = await call('GET', 'log'); ok(log.sent.length === 2 && log.more === null, 'the record'); ok((await call('GET', ''))[1].kit.resume === 'Sam Sample.pdf', 'the state never carries the resume itself'); w.answer = () => ({ ok: false, why: 'place' }); ok((await call('POST', 'fits', { rules: RULES }))[1].why === 'place', 'a place nobody knows');
  w.switch({ on: false }); ok((await call('POST', 'pause'))[1].state === 'paused' && (await call('POST', 'withdraw'))[1].state === 'new' && (await call('POST', 'resume', {}))[1].reason === 'off', 'pause and withdraw work also when we have switched off'); w.switch({ on: true, systems: {}, people: PEOPLE }); ok((await call('DELETE', 'log', {}))[0] === 404, 'a call that does not exist'); w.switch({ on: false }); ok((await autopilotCall(null, { method: 'GET', person: A }))[0] === 404, 'a server without Autopilot');
  const disk = fs.readFileSync(path.join(w.dir, 'autopilot.db')).toString('latin1') + (fs.existsSync(path.join(w.dir, 'autopilot.db-wal')) ? fs.readFileSync(path.join(w.dir, 'autopilot.db-wal')).toString('latin1') : ''); ok(!/Sam Sample|sam@|Example Hosting|Technician|Plano|boards\.greenhouse/i.test(disk), 'no name, job, company or place stands readable on the disk'); w.end();
});

// the server is killed (no goodbye) at each moment, and starts again. Every company gets one application or none, never two
part('killed', async () => {
  for (const [moment, sent, unsure] of [['picked', 1, 0], ['added', 1, 0], ['claimed', 0, 1], ['submitted', 0, 1], ['withdrawn', 0, 0]]) {
    const w = world({ jobs: [job(1)] }); await w.ready(A); w.p.db.close(); w.q.db.close();
    const child = spawn(process.execPath, ['--no-warnings', import.meta.filename, 'child', moment, w.dir], { stdio: ['ignore', 'inherit', 'inherit'] }), code = await new Promise((done) => child.on('exit', (number, signal) => done(signal || number)));
    const v = world({ dir: w.dir, jobs: [job(1)], start: w.at + 60000 }); v.fresh(); v.q.recover(); await v.rounds(4); v.later(24 * 3600000); await v.rounds(3); const got = await steps(v, A), arrived = v.q.arrived(A).length;
    ok(code !== 0 && got.sent === sent && got.unsure === unsure && arrived === (moment === 'submitted' ? 1 : sent), `killed when it was ${moment}: ${sent ? 'sent once' : unsure ? 'not confirmed, never again' : 'nothing goes out'}`, { code, got, arrived }); v.end();
  }
});
if (process.argv[2] === 'child') {
  const [, , , moment, dir] = process.argv, die = () => process.kill(process.pid, 'SIGKILL'), w = world({ dir, jobs: [job(1)], crash: (at) => { if (at === moment) die(); } });
  if (moment === 'picked') w.q.add = async () => { die(); await new Promise(() => {}); };
  await w.p.tick();
  if (moment === 'withdrawn') { w.q.stop = async () => { die(); await new Promise(() => {}); }; await w.p.withdraw(A); }
  await w.q.work(); process.exit(0);
}

const wanted = process.argv[2]?.split(',') || Object.keys(parts);
for (const name of wanted) { console.log(name); try { await parts[name](); } catch (error) { bad++; console.log('  FAIL ' + name + ' broke: ' + error.stack); } }
console.log(`autopilot: ${good} good, ${bad} bad`); process.exit(bad ? 1 : 0);
