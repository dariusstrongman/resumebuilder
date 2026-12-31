import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fake, application, OPEN } from './kit.mjs';
import { Autopilot, VERSION, WORDS } from '../src/autopilot.mjs';
import { madeUp } from '../src/autopilot-maker.mjs';
import { queueOf } from '../src/autopilot-queue.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Store } from '../src/store.mjs';
import { PEOPLE, RULES, job } from './autopilot-stand.mjs';

// Autopilot on the real line (store.mjs) and its real gate, without a browser: this file does what the runner does, step by step, so it can be stopped, killed or changed between any two of them.
// "Arrived" is what would have been clicked. Invented people and companies, nothing leaves this machine.
let good = 0, bad = 0; const [A] = PEOPLE, DAY = 86400000, MIN = 60000, engine = await loadEngine(fake.ENGINE);
const ok = (test, what, more) => { if (test) { good++; console.log('  ok   ' + what); } else { bad++; console.log('  FAIL ' + what + (more === undefined ? '' : ' ' + JSON.stringify(more).slice(0, 900))); } };
const parts = {}, part = (name, work) => { parts[name] = work; }, { resume, resumeText, country } = application('greenhouse', 1), KIT = { profile: { firstName: 'Sam', lastName: 'Sample', email: 'sam@example.com' }, resume, resumeText, country, tz: 'America/Chicago' };
const real = (n, more = {}) => job(n, { id: 760000 + n, url: `https://job-boards.greenhouse.io/acme${n}/jobs/${760000 + n}`, ...more });

function place({ jobs, modes = { review: { open: true } }, rulesDaily = 25, start = Date.now() }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-line-')), file = (name) => path.join(dir, name), box = new Box(randomBytes(32).toString('hex')), w = { dir, at: start, jobs, arrived: [], errors: [], maker: madeUp() };
  w.switch = (on) => fs.writeFileSync(file('autopilot.json'), JSON.stringify({ on, systems: { greenhouse: true }, people: PEOPLE })); w.lane = (systems) => fs.writeFileSync(file('lane.json'), JSON.stringify({ systems })); w.stop = (on) => on ? fs.writeFileSync(file('STOP'), '') : fs.rmSync(file('STOP'), { force: true }); w.switch(true); w.lane(['greenhouse']);
  w.server = () => {
    const s = { name: 'r' + randomBytes(3).toString('hex') }, now = () => w.at; s.store = new Store(file('queue.db'), box, engine, { switches: { greenhouse: { server: 'on', why: 'practice' } }, modes, now, stopFile: file('STOP'), laneFile: file('lane.json'), lease: 30000, rulesDaily });
    s.pilot = new Autopilot({ file: file('autopilot.db'), box, queue: queueOf(s.store, null, (person) => s.web.cards(person)), form: async () => ({ ok: true, letter: '' }), maker: w.maker, search: async (ask) => w.answer?.(ask) || { ok: true, jobs: ask.page ? [] : w.jobs, more: false }, switchFile: file('autopilot.json'), maxDay: 25, now, error: (error) => w.errors.push(error.message) }); s.store.mayGo = (person, id) => s.pilot.mayGo(person, id);
    s.web = dashboard({ store: s.store, pilot: s.pilot, runner: { sessions: new Map() }, secret: 's'.repeat(40) }); s.close = () => { s.pilot.db.close(); s.store.db.close(); }; return s;
  };
  // the runner's own order: take, fill in, the gate, one look back, the click, the receipt. at(moment) may change anything, or end the server by throwing
  w.work = async (s, at = async () => {}, applies = true) => {
    const { store } = s, held = store.take(s.name, 50); if (!held) return 'nothing'; await at('taken', held);
    engine.begin(held.job); held.job.step = 'filling'; store.write(s.name, held); await at('filling', held);
    if (store.get('select stop from jobs where id = ?', held.job.id)?.stop) { engine.finish(held.job, 'needs', 'stopped'); store.write(s.name, held); return 'stopped'; }
    const yes = await store.claim(held, { plan: [['Email', 'sam@example.com']], files: [] }, { runner: 'test' }, applies); await at('claimed', held, yes);
    if (!yes.ok) { engine.finish(held.job, 'needs', yes.reason); store.write(s.name, held, yes.reason === 'review' ? { wait: 'review' } : {}); return yes.reason; }
    const back = store.cancel(held); if (back) { engine.finish(held.job, 'needs', back); store.write(s.name, held); return back; }
    w.judge?.(held); w.arrived.push({ id: held.job.id, person: held.row.person, url: held.job.site.form, at: w.at }); await at('clicked', held);
    engine.finish(held.job, 'sent', '', { proof: 'Thank you for applying' }); store.write(s.name, held); await at('sent', held); return 'sent';
  };
  w.fine = { plan: true, locked: false, mark: true };
  w.ready = async (s, rules = {}) => { s.pilot.account(A, w.fine); await s.pilot.put(A, { rules: { ...RULES, ...rules }, kit: KIT }); await s.pilot.first(A); return s.pilot.start(A, { words: WORDS, version: VERSION }); };
  w.end = (...all) => { for (const s of all) try { s.close(); } catch (_) { /* killed */ } fs.rmSync(dir, { recursive: true, force: true }); };
  return w;
}
const ends = { pause: (w, s) => s.pilot.pause(A), withdraw: (w, s) => s.pilot.withdraw(A), 'the plan ended': (w, s) => s.pilot.account(A, { ...w.fine, plan: false }), locked: (w, s) => s.pilot.account(A, { ...w.fine, locked: true }), 'the mark is gone': (w, s) => s.pilot.account(A, { ...w.fine, mark: false }), 'deleted': (w, s) => s.pilot.forget(A), 'switched off by us': (w) => w.switch(false), 'the stop file': (w) => w.stop(true), 'the way switched off': (w) => w.lane([]), 'the pay raised': (w, s) => s.pilot.put(A, { rules: { ...RULES, pay: 60 } }) };

part('way', async () => {
  const w = place({ jobs: [real(1), real(2)] }), s = w.server(); ok((await w.ready(s)).ok, 'the real line takes Autopilot'); await s.pilot.tick(); ok(await w.work(s) === 'sent' && w.arrived.length === 1, 'and a job goes out', w.errors); await s.pilot.tick(); ok(s.pilot.state(A).today.sent === 1, 'it stands in the record'); w.end(s);
});

// every way to say no, at every moment, in each mode of Autopilot, and with every mode of the dashboard open or locked
part('no', async () => {
  for (const [how, act] of Object.entries(ends)) for (const moment of ['added', 'taken', 'filling', 'claimed']) for (const mode of ['auto', 'hybrid', 'review']) for (const open of [false, true]) {
    const w = place({ jobs: [real(1)], modes: open ? OPEN : undefined }), s = w.server(); if (open) s.store.person(A, { mode: 'auto' }); await w.ready(s, { mode }); await s.pilot.tick();
    if (mode === 'review') { const { asks } = await s.pilot.log(A); s.pilot.yes(A, { ids: asks.map(({ id }) => id) }); await s.pilot.tick(); } const waited = s.store.all('select 1 from jobs').length; if (moment === 'added') await act(w, s);
    const end = await w.work(s, async (at) => { if (at === moment) await act(w, s); }).catch((error) => 'broke ' + error.message); await s.pilot.tick();
    ok(waited === 1 && w.arrived.length === 0, `${how}, ${moment}, ${mode}${open ? ', the dashboard on "auto"' : ''}: nothing goes out`, [waited, end]); w.end(s);
  }
});

// the server dies between any two steps and starts again
part('restart', async () => {
  for (const mode of ['auto', 'hybrid', 'review']) for (const moment of ['taken', 'filling', 'claimed', 'clicked', 'sent']) for (const paused of [false, true]) {
    const w = place({ jobs: [real(1)] }), one = w.server(); await w.ready(one, { mode }); await one.pilot.tick(); if (mode === 'review') { const { asks } = await one.pilot.log(A); one.pilot.yes(A, { ids: asks.map(({ id }) => id) }); await one.pilot.tick(); }
    await w.work(one, async (at) => { if (at === moment) throw new Error('killed'); }).catch(() => {}); one.close(); const two = w.server(); if (paused) await two.pilot.pause(A); w.at += 60000; two.store.recover(); two.pilot.account(A, w.fine); const before = w.arrived.length;
    for (let i = 0; i < 6; i++) { await two.pilot.tick(); await w.work(two); w.at += 4 * MIN; } for (let i = 0; i < 6; i++) { two.pilot.account(A, w.fine); two.pilot.found.clear(); w.at += 5 * 3600000; await two.pilot.tick(); await w.work(two); }
    ok(w.arrived.length <= 1 && (!paused || w.arrived.length === before), `${mode}, killed when ${moment}${paused ? ', and Pause right after the start' : ''}: ${paused ? 'nothing more goes out' : 'once at most'}`, w.arrived.length); w.end(two);
  }
});

// two servers by mistake, on the same files, at the same time
// noon in the person's zone: started within 32 minutes of their midnight, the 8 rounds reach into the next day, and that day has its own number
const NOON = Math.floor((Date.now() - 6 * 3600000) / 86400000) * 86400000 + 18 * 3600000;
part('two', async () => {
  for (const most of [1, 3]) for (const mode of ['auto', 'hybrid']) {
    const w = place({ jobs: Array.from({ length: 8 }, (_, i) => real(i + 1)), start: NOON }), one = w.server(), two = w.server(); await w.ready(one, { most, mode, alone: 60 });
    for (let i = 0; i < 8; i++) { await Promise.all([one.pilot.tick(), two.pilot.tick()]); await Promise.all([w.work(one), w.work(two)]); w.at += 4 * MIN; } const urls = w.arrived.map(({ url }) => url);
    ok(urls.length === most && new Set(urls).size === most, `two servers, ${mode}, ${most} a day: exactly ${most}, none twice`, urls);
    await one.pilot.pause(A); for (let i = 0; i < 3; i++) { await two.pilot.tick(); await w.work(two); w.at += DAY; two.pilot.account(A, w.fine); } ok(w.arrived.length === most, 'Pause on one stops the other', w.arrived.length); w.end(one, two);
  }
});

// one posting under another address and another spelling of the company
part('twice', async () => {
  const w = place({ jobs: [real(1), real(1, { id: 999001, url: 'https://boards.greenhouse.io/acme1/jobs/760001?gh_src=x', company: 'Something Else GmbH', title: 'Data Center Technician (Days)', pct: 80 }), real(1, { id: 999002, url: 'https://boards.greenhouse.io/embed/job_app?for=acme1&token=760001', company: 'A Staffing Name', title: 'Data Center Technician, Plano', pct: 79 })] }), s = w.server(); await w.ready(s, { most: 25 });
  for (let i = 0; i < 8; i++) { s.pilot.found.clear(); s.pilot.run('update riders set next_at = 0'); s.pilot.account(A, w.fine); await s.pilot.tick(); await w.work(s); w.at += 4 * MIN; } ok(w.arrived.length === 1, 'one posting, three addresses, three names of the company: once', w.arrived.map(({ url }) => url)); w.end(s);
});

// "One press goes on with the same answers": what the page promises for a job that ran out of time
part('again', async () => {
  const w = place({ jobs: [real(1)] }), s = w.server(); await w.ready(s); await s.pilot.tick(); const held = s.store.take(s.name, 50); engine.begin(held.job); held.job.step = 'filling'; s.store.write(s.name, held); engine.finish(held.job, 'needs', 'late'); s.store.write(s.name, held, { wait: 'again' }); await s.pilot.tick(); const { yours: [one] } = await s.pilot.log(A);
  await s.pilot.pause(A); const press = await s.store.restart(A, held.job.id), end = await w.work(s); await s.pilot.tick(); ok(one?.can === 'answer' && press.ok && end === 'review' && w.arrived.length === 0 && s.web.cards, 'their press on "go on": the form comes back to them to check, it is not thrown away as "stopped"', [one, press, end]);
  const card = s.store.one(held.job.id, A); ok(card.row.wait === 'review', 'and it waits for their Send', card.row.wait); w.end(s);
});

// Autopilot's own file breaks in the last moment
part('silent', async () => {
  for (const moment of ['filling', 'claimed']) for (const how of ['shut', 'emptied', 'broken']) { const w = place({ jobs: [real(1)] }), s = w.server(); await w.ready(s); await s.pilot.tick(); let end = '';
    try { end = await w.work(s, async (at) => { if (at === moment) { if (how === 'shut') s.pilot.db.close(); else if (how === 'emptied') for (const table of ['riders', 'picks', 'consents', 'accounts']) s.pilot.run('delete from ' + table); else s.pilot.run('update riders set what = ?', Buffer.from('xx')); } }); } catch (error) { end = 'threw ' + error.message; }
    ok(w.arrived.length === 0 && /^(stopped|rules-off)$/.test(end), `Autopilot's file is ${how} (${moment}): no answer is a no`, end); w.end(s); }
});

// Random days. Whatever happens, each click is judged here by rules written a second time, against what the person wants at exactly that moment
part('fuzz', async () => {
  const runs = +process.env.FUZZ || 60, first = +process.env.SEED || 1, wrong = []; let clicks = 0, steps = 0, noes = 0;
  for (let seed = first; seed < first + runs; seed++) {
    let n = seed * 7919; const rand = () => { n = Math.imul(n ^ n >>> 15, 2246822507) + 0x9e3779b9 | 0; return ((n ^ n >>> 13) >>> 0) / 4294967296; }, one = (list) => list[Math.floor(rand() * list.length)], often = (p) => rand() < p;
    const TOWNS = ['Plano, TX', 'Denver, CO'], NAMES = ['Example', 'Badger-Freight', 'Harbor', 'Wal-Mart'], all = Array.from({ length: 25 }, (_, i) => ({ n: i, title: one(['Data Center Technician', 'Data Center Technician', 'Night Nurse', 'Senior Data Center Technician']), firm: one(NAMES), town: one([TOWNS[0], ...TOWNS]), remote: often(0.1), pay: one([null, 15, 24, 30, 45]), yearly: often(0.3), shift: one([null, 'Days', 'Days', 'Nights', 'Rotating']), kind: one([null, 'Full time', 'Part time']), pct: 40 + Math.floor(rand() * 60) }));
    const row = (each, town, number = 760000 + each.n) => ({ id: number, title: each.title, company: each.firm + ' ' + each.n, place: each.town, remote: each.remote, miles: each.remote ? null : each.town === town ? 5 : 660, pay_min: null, pay_max: each.pay === null ? null : each.yearly ? each.pay * 2080 : each.pay, pay_unit: each.pay === null ? null : each.yearly ? 'year' : 'hour', kind: each.kind, shift: each.shift, pct: each.pct, system: 'greenhouse', step: 1, url: `https://${number > 800000 ? 'boards' : 'job-boards'}.greenhouse.io/acme${each.n}/jobs/${760000 + each.n}` });
    const w = place({ jobs: [], start: Date.parse('2026-12-31T18:00:00Z') + Math.floor(rand() * 300) * DAY }); w.answer = ({ title, place: town, page }) => ({ ok: true, more: false, jobs: page ? [] : [...all.map((each) => row(each, town)), ...all.filter(({ n: i }) => i % 5 === 0).map((each) => row(each, town, 860000 + each.n))].filter((each) => each.title.toLowerCase().includes(title)) });
    const me = { state: 'new', rules: null, yes: null, fine: true, on: true, lane: true, taps: new Set(), noes: new Set() }, wish = () => ({ titles: one([['data center technician'], ['nurse'], ['data center technician', 'nurse'], [{ title: 'data center technician', level: 'entry' }]]), place: one([TOWNS[0], TOWNS[0], ...TOWNS]), miles: 25, remote: one(['no', 'also', 'only', 'also']), pay: one([null, 20, 22, 44]), pay_unit: 'hour', shifts: one([[], ['day'], ['day', 'night']]), hours: one([[], ['full']]), skip: one([[], ['Badger Freight'], ['walmart', 'Harbor']]), match: one([0, 50, 70]), mode: one(['auto', 'auto', 'hybrid', 'review']), alone: one([75, 90]), most: one([1, 3, 10]), unsaid: one(['skip', 'ask', 'apply']) });
    const servers = [w.server()], s = () => one(servers), day = (time) => new Intl.DateTimeFormat('en-CA', { timeZone: KIT.tz }).format(time), rank = { auto: 0, hybrid: 1, review: 2 }, told = [];
    w.judge = (held) => { clicks++;
      const number = +held.job.site.form.split('/').at(-1) - 760000, it = all[number], r = me.rules, bad = [], tapped = me.taps.has(number), quiet = [], titles = r.titles.map((each) => each.title || each), level = r.titles[0].level === 'entry';
      if (me.state !== 'running') bad.push('state ' + me.state); if (!me.yes) bad.push('no permission'); if (!me.fine) bad.push('account'); if (!me.on || !me.lane) bad.push('switch');
      if (!titles.some((each) => it.title.toLowerCase().includes(each)) || level && /senior/i.test(it.title)) bad.push('title'); if (it.remote ? r.remote === 'no' : r.remote === 'only' || it.town !== r.place) bad.push('place');
      if (r.pay && it.pay === null) quiet.push('pay'); else if (r.pay && it.pay < r.pay) bad.push('pay'); if (r.shifts.length && !it.shift) quiet.push('shift'); else if (r.shifts.length && !(it.shift === 'Days' && r.shifts.includes('day') || it.shift === 'Nights' && r.shifts.includes('night'))) bad.push('shift'); if (r.hours.length && !it.kind) quiet.push('hours'); else if (r.hours.length && it.kind !== 'Full time') bad.push('hours');
      if (r.skip.some((each) => it.firm.toLowerCase().replace(/\W/g, '') === each.toLowerCase().replace(/\W/g, ''))) bad.push('company'); if (it.pct < r.match) bad.push('match'); if (me.noes.has(number)) bad.push('they said no');
      if (w.arrived.some(({ url }) => url === held.job.site.form)) bad.push('twice'); if (w.arrived.filter((each) => day(each.at) === day(w.at)).length >= r.most) bad.push('too many today');
      if (!tapped) { const mode = rank[r.mode] > rank[me.yes?.mode] ? r.mode : me.yes?.mode, bar = Math.max(r.mode === 'hybrid' ? r.alone : 0, me.yes?.mode === 'hybrid' ? me.yes.alone : 0); if (mode === 'review' || it.pct < bar) bad.push('nobody was asked'); if (quiet.length && !(r.unsaid === 'apply' && me.yes?.unsaid === 'apply')) bad.push('does not say ' + quiet); }
      if (bad.length) wrong.push({ seed, bad, number, it, rules: r, yes: me.yes, last: told.slice(-6) });
    };
    const acts = {
      async rules() { const r = wish(); const got = await s().pilot.put(A, { rules: r }); if (got.ok) me.rules = r; else throw new Error('put ' + JSON.stringify([got, r])); },
      async start() { const p = s().pilot; await p.first(A); const got = p.start(A, { words: WORDS, version: VERSION }); if (got.ok) { me.state = 'running'; me.yes = { mode: me.rules.mode, alone: me.rules.alone, unsaid: me.rules.unsaid }; } },
      async pause() { me.state = me.state === 'running' ? 'paused' : me.state; await s().pilot.pause(A); }, async withdraw() { me.state = 'new'; me.yes = null; me.taps.clear(); await s().pilot.withdraw(A); }, async resume() { if (s().pilot.resume(A).ok) me.state = 'running'; },
      async account() { me.fine = often(0.6); s().pilot.account(A, me.fine ? w.fine : one([{ ...w.fine, plan: false }, { ...w.fine, locked: true }, {}])); }, async switch() { me.on = often(0.7); w.switch(me.on); }, async lane() { me.lane = often(0.8); w.lane(me.lane ? ['greenhouse'] : []); },
      async tap() { const p = s().pilot, { asks } = await p.log(A), some = asks.filter(({ yes }) => !yes && often(0.5)), got = p.yes(A, { ids: some.map(({ id }) => id) }); for (const each of some) if (got.ids?.includes(each.id)) me.taps.add(+each.url.split('/').at(-1) - 760000); },
      async no() { const p = s().pilot, { asks } = await p.log(A), it = asks.length && one(asks); if (it && p.no(A, { ids: [it.id] }).ok) { noes++; me.noes.add(+it.url.split('/').at(-1) - 760000); } },
      async later() { w.at += one([MIN, 5 * MIN, 20 * MIN, 5 * 3600000, DAY]); }, async midnight() { while (day(w.at + 20000) === day(w.at)) w.at += 10 * MIN * (day(w.at + 10 * MIN) === day(w.at) ? 1 : 0.02); }, async numbers() { const { pilot } = s(), got = await pilot.fits(A, wish()); if (got.ok && Object.values(got.modes).some((m) => m.alone + m.ask + m.out + m.later !== got.sendable || Math.min(...Object.values(m)) < 0)) wrong.push({ seed, bad: ['numbers'], got }); },
      async restart() { const old = servers.pop(); old.close(); const next = w.server(); servers.push(next); w.at += 40000; next.store.recover(); }, async second() { if (servers.length < 2) servers.push(w.server()); else servers.pop().close(); }
    };
    // like the page's sums: a pause of our own (plan, switch) is a pause for the person too
    const same = () => { const state = servers[0].pilot.rider(A)?.state || 'new'; if (me.state === 'running' && state === 'paused') me.state = 'paused'; }, act = async (names) => { const name = one(names); told.push(name); await acts[name](); same(); };
    me.fine = true; servers[0].pilot.account(A, w.fine); await servers[0].pilot.put(A, { kit: KIT }); await acts.rules(); await acts.start(); const LIVE = ['rules', 'rules', 'pause', 'withdraw', 'account', 'switch', 'lane', 'later', 'tap', 'no', 'midnight'], ANY = [...LIVE, 'start', 'start', 'start', 'resume', 'resume', 'account', 'account', 'switch', 'lane', 'restart', 'second', 'numbers', 'tap', 'tap', 'later', 'later'];
    for (let i = 0; i < 80; i++) { steps++; if (often(0.5)) await act(ANY); if (often(0.4)) { me.fine = me.on = me.lane = true; w.switch(true); w.lane(['greenhouse']); s().pilot.account(A, w.fine); if (me.state !== 'running') await act(['start']); } const each = s(); if (me.fine && often(0.9)) each.pilot.account(A, w.fine); w.at += 4 * MIN; await Promise.all(servers.map(({ pilot }) => pilot.tick())); same(); const slip = often(0.35) && one(['taken', 'filling', 'claimed']); told.push('work ' + slip); try { await w.work(each, async (at) => { if (at === slip) await act(LIVE); }); } catch (error) { if (!/lost/.test(error.message)) throw Object.assign(error, { message: `seed ${seed}: ${error.message}` }); w.at += 40000; each.store.recover(); } }
    w.end(...servers); if (wrong.length > 5) break;
  }
  ok(!wrong.length, `${runs} random lives, ${steps} rounds, ${clicks} applications, ${noes} times "no": each one was allowed at the moment of the click`, wrong[0]); for (const each of wrong.slice(1, 6)) console.log('       ' + JSON.stringify(each).slice(0, 700)); ok(clicks > runs, 'and enough went out to mean something', clicks);
});

const wanted = process.argv[2]?.split(',') || Object.keys(parts);
for (const name of wanted) { console.log(name); try { await parts[name](); } catch (error) { bad++; console.log('  FAIL ' + name + ' broke: ' + error.stack); } }
console.log(`autopilot-break-line: ${good} good, ${bad} bad`); process.exit(bad ? 1 : 0);
