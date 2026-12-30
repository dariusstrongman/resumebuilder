import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { aboutThem } from './apply-sends.mjs';
import { firm, flat, misses, readRules } from './autopilot-rules.mjs';

// Autopilot: the person sets rules once and gives one consent. From then on it picks jobs that fit, one after the other, and puts them in the line of the
// apply server. It has no form, no page and no Submit of its own: what may go out is decided there (store.mjs, apply-sends.mjs), and right before Submit
// the store asks mayGo() below once more. What needs the person is skipped with its reason and never held against them.
// Its own file on disk, locked per person like everything else. In the clear: whose it is (a number), the system, the step, times.

// A changed word is a new version, and nobody's old yes counts for it
export const WORDS = 'I authorize ATSHack to find and submit applications that meet my saved requirements, using my approved profile, documents and answers. I understand that matching applications can be sent without another tap. ATSHack will skip applications that require information I have not supplied or actions I must take myself. I can pause future submissions at any time and review what was sent.';
export const VERSION = '2026-12-30';

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, KEEP = 365 * DAY;
const PACE = 3 * MINUTE;              // the shortest time between two of one person's
const AGAIN = 2 * HOUR;               // nothing fits: look again then
const TRIES = (most) => most * 4 + 4; // so many are begun a day at most, also when each of them stops at the person
const REFUSED = ['check', 'by-hand', 'code'], LAST = 10, TOO_MANY = 3;   // 3 of a system's last 10 in a day refused us or checked who we are: we leave it alone
const PAGES = 3;
export const SAY = {
  question: 'It asks something only you can answer.', sign: 'It wants your signature or your yes to something.', 'about-you': 'It asks about you: a criminal record, your health or who you are.',
  code: 'The company emails you a code first.', check: 'It checks if a person is there.', account: 'The company wants you to sign in or open an account.', 'by-hand': 'This company takes no applications from our server.', look: 'We could not be sure about everything on the form.',
  closed: 'The job is closed.', before: 'You applied there before.', twice: 'The same job at the same company again.', rules: 'It no longer fits your rules.', system: 'We do not send to that hiring system right now.', stopped: 'Stopped before it went out.', trouble: 'Our own problem. Nothing was sent.' };
const YOURS = ['question', 'sign', 'about-you', 'code', 'check', 'account', 'by-hand', 'look'];
const NAMES = { greenhouse: 'Greenhouse', lever: 'Lever' };

const sha = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex'), text = (value, most) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '';
const day = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(at);
const link = (url) => { try { const { protocol, hostname, pathname } = new URL(url); return protocol === 'https:' ? hostname.replace(/^www\./, '') + pathname.replace(/\/+$/, '') : ''; } catch (_) { return ''; } };

const PERSONAL = ['riders', 'kits', 'consents', 'picks', 'outs'];
// the same for a file nobody works with right now
export function wipe(file, person) {
  const db = new DatabaseSync(file);
  try { db.exec('pragma busy_timeout = 10000; pragma secure_delete = on'); const there = new Set(db.prepare("select name from sqlite_master where type = 'table'").all().map(({ name }) => name)); for (const table of PERSONAL) if (there.has(table)) db.prepare(`delete from ${table} where person = ?`).run(person); db.exec('pragma wal_checkpoint(truncate)'); } finally { db.close(); }
}

// queue: { add, stop, list, kept, applied, halted }, the edge to store.mjs (autopilot-queue.mjs). search: one question to the job server.
// switchFile: { "on": true, "systems": { "greenhouse": true }, "people": [ids] }. No file, a broken one or a missing name = off. people is optional: only these
export class Autopilot {
  constructor({ file, box, queue, search, switchFile = '', maxDay = 3, now = Date.now, pace = PACE, error = () => {} }) {
    Object.assign(this, { box, queue, search, switchFile, maxDay, now, pace, error, lines: new Map(), found: new Map(), counting: new Set() });
    this.db = new DatabaseSync(file);
    this.db.exec(`pragma busy_timeout = 10000; pragma journal_mode = wal; pragma synchronous = full; pragma secure_delete = on;
      create table if not exists riders (person text primary key, state text not null default 'new', turn_at integer not null default 0, next_at integer not null default 0, what blob not null);
      create table if not exists kits (person text primary key, what blob not null);
      create table if not exists consents (n integer primary key autoincrement, person text not null, at integer not null, ended_at integer, what blob not null);
      create table if not exists picks (n integer primary key autoincrement, id text not null unique, person text not null, job text not null, same text not null, system text not null, step text not null, reason text not null default '',
        at integer not null, ended_at integer, what blob not null, unique (person, job), unique (person, same));
      create index if not exists picks_open on picks (person, step);
      create table if not exists outs (person text not null, job text not null, primary key (person, job));
      create table if not exists rests (system text primary key, at integer not null, why text not null);`);
  }
  run(sql, ...values) { return this.db.prepare(sql).run(...values); }
  get(sql, ...values) { return this.db.prepare(sql).get(...values); }
  all(sql, ...values) { return this.db.prepare(sql).all(...values); }
  step(work) { this.db.exec('begin immediate'); try { const out = work(); this.db.exec('commit'); return out; } catch (error) { try { this.db.exec('rollback'); } catch (_) { /* already */ } throw error; } }
  seal(person, what, value) { return this.box.seal(this.box.key('person', person), 'autopilot ' + what, value); }
  read(person, what, blob) { return this.box.open(this.box.key('person', person), 'autopilot ' + what, blob); }
  // one thing after the other for each person. Two people never wait for each other
  line(person, work) {
    const mine = (this.lines.get(person) || Promise.resolve()).then(work, work), quiet = mine.catch(() => {});
    this.lines.set(person, quiet); quiet.then(() => { if (this.lines.get(person) === quiet) this.lines.delete(person); });
    return mine;
  }

  // ---- our two switches ----
  switches() { try { const said = JSON.parse(fs.readFileSync(this.switchFile, 'utf8')); return said && said.on === true ? said : null; } catch (_) { return null; } }
  on(person) { const all = this.switches(); return !!all && (all.people === undefined || Array.isArray(all.people) && all.people.includes(person)); }
  open(person) { const all = this.on(person) && this.switches(); return all ? Object.keys(all.systems || {}).filter((name) => all.systems[name] === true && !this.get('select 1 from rests where system = ?', name)) : []; }
  wake(system) { return this.run('delete from rests where system = ?', String(system)).changes === 1; }   // only by us, after we have looked why
  tired(system) {
    if (this.get('select 1 from rests where system = ?', system)) return;
    const last = this.all("select reason from picks where system = ? and step in ('sent','unsure','yours') and ended_at > ? order by ended_at desc, n desc limit ?", system, this.now() - DAY, LAST), bad = last.filter(({ reason }) => REFUSED.includes(reason)).length;
    if (bad >= TOO_MANY) this.run('insert or ignore into rests values (?, ?, ?)', system, this.now(), `${bad} of the last ${last.length} refused or checked us`);
  }

  // ---- one person ----
  rider(person) { const row = this.get('select * from riders where person = ?', person); return row ? { ...row, ...this.read(person, 'rules', row.what) } : null; }
  save(person, { state = 'new', next_at = 0, rules = null, first = '', note = '', applied = [] }) {
    this.run('insert into riders (person, state, next_at, what) values (?, ?, ?, ?) on conflict (person) do update set state = excluded.state, next_at = excluded.next_at, what = excluded.what', person, state, next_at, this.seal(person, 'rules', { rules, first, note, applied }));
  }
  change(person, more) { this.step(() => { const rider = this.rider(person); if (rider) this.save(person, { ...rider, ...more }); }); }   // never brings back somebody who was just deleted
  kit(person) { const row = this.get('select what from kits where person = ?', person); return row ? this.read(person, 'kit', row.what) : null; }
  consent(person) { const row = this.get('select * from consents where person = ? and ended_at is null order by n desc limit 1', person); return row ? { at: row.at, n: row.n, ...this.read(person, 'consent', row.what) } : null; }
  // the record of every yes, also the ones taken back
  consents(person) { return this.all('select * from consents where person = ? order by n', person).map((row) => ({ at: row.at, ended: row.ended_at, ...this.read(person, 'consent', row.what) })); }
  agreed(person) { const yes = this.consent(person); return yes && yes.words === WORDS && yes.version === VERSION ? yes : null; }
  pick(row) { return { ...row, ...this.read(row.person, 'pick|' + row.id, row.what) }; }
  file(pick, step, reason = '', more = {}) {   // how it ended, or that it moved on
    const { job, rules, version, proof, stop, can } = { ...pick, ...more }, over = !['new', 'line'].includes(step);
    this.run('update picks set step = ?, reason = ?, ended_at = ?, what = ? where id = ? and person = ?', step, reason, over ? pick.ended_at && pick.step !== 'new' && pick.step !== 'line' && step === pick.step ? pick.ended_at : this.now() : null, this.seal(pick.person, 'pick|' + pick.id, { job, rules, version, proof, stop, can }), pick.id, pick.person);
    if (over && REFUSED.includes(reason)) this.tired(pick.system);
  }
  picks(person, ...steps) { return this.all(`select * from picks where person = ? and step in (${steps.map(() => '?').join()}) order by n`, person, ...steps).map((row) => this.pick(row)); }
  // what counts for today: what went out, what may have gone out, and what is on its way
  used(person, but = '') { const today = day(this.now()); return this.all("select id, step, ended_at from picks where person = ? and id != ? and (step in ('new','line') or step in ('sent','unsure') and ended_at > ?)", person, but, this.now() - 2 * DAY).filter(({ step, ended_at }) => step === 'new' || step === 'line' || day(ended_at) === today).length; }
  tried(person) { const today = day(this.now()); return this.all('select at from picks where person = ? and at > ?', person, this.now() - 2 * DAY).filter(({ at }) => day(at) === today).length; }

  // The store asks this in the same step in which it writes down "submitting". '' = go. So a pause, a withdrawal or a changed rule always comes before a Submit
  mayGo(person, id) {
    const row = this.get('select * from picks where id = ? and person = ?', id, person), rider = row && this.rider(person);
    if (!rider || !['new', 'line'].includes(row.step)) return 'stopped';
    if (rider.state !== 'running' || !this.agreed(person)) return 'stopped';
    if (this.queue.halted || !this.open(person).includes(row.system)) return 'system';
    const { job } = this.pick(row);
    if (misses(rider.rules, job, this.want(rider.rules, job)) || this.used(person, id) >= rider.rules.most) return 'rules';
    return '';
  }
  // the wish it was found with. Gone from the list = no wish asks for it any more
  want(rules, job) { return rules.titles.find((each) => flat(each.title) === flat(job.want?.title) && each.level === job.want?.level) || { level: 'gone' }; }

  // ---- what the page asks for ----
  state(person) {
    const rider = this.rider(person) || {}, kit = this.kit(person), yes = this.consent(person), today = day(this.now()), ended = this.all("select step, ended_at from picks where person = ? and ended_at > ?", person, this.now() - 2 * DAY).filter(({ ended_at }) => day(ended_at) === today);
    const all = this.switches(), resting = Object.keys(all?.systems || {}).filter((name) => this.get('select 1 from rests where system = ?', name));
    return { ok: true, state: rider.state || 'new', rules: rider.rules || null, start: this.begin(person), maxDay: this.maxDay, kit: kit ? { resume: kit.resume.name, at: kit.at } : null, words: WORDS, version: VERSION, agreed: yes ? { version: yes.version, at: yes.at } : null,
      today: { sent: ended.filter(({ step }) => step === 'sent').length, waiting: this.get("select count(*) n from picks where person = ? and step in ('new','line')", person).n, skipped: ended.filter(({ step }) => step === 'skipped' || step === 'yours').length },
      note: rider.note || (resting.length ? `We rest ${resting.map((name) => NAMES[name] || name).join(' and ')} for now, because it asked too often who we are.` : '') };
  }
  begin(person) {
    const { profile = {} } = this.queue.kept(person).me || {}, city = text(profile.city, 60), state = text(profile.state, 40);
    return { titles: [], place: [city, state].filter(Boolean).join(', '), miles: 25, remote: 'also', pay: null, pay_unit: 'hour', pay_unknown: false, shifts: [], shift_unknown: false, hours: [], hours_unknown: false, skip: [], match: 60, most: Math.min(3, this.maxDay) };
  }
  async put(person, said = {}) {
    if (said.rules === undefined && said.kit === undefined && said.applied === undefined) return { ok: false, reason: 'fields' };
    const got = said.rules === undefined ? {} : readRules(said.rules, this.maxDay), kit = said.kit === undefined ? null : readKit(said.kit, this.now()), applied = said.applied === undefined ? null : readApplied(said.applied);
    if (got.field) return { ok: false, field: got.field, reason: 'fields' };
    if (kit?.field) return { ok: false, field: kit.field, reason: 'fields' };
    if (applied?.field) return { ok: false, field: 'applied', reason: 'fields' };
    this.step(() => {
      const rider = this.rider(person) || {}, { state, next_at = 0 } = rider;
      if (kit) this.run('insert into kits values (?, ?) on conflict (person) do update set what = excluded.what', person, this.seal(person, 'kit', kit));
      this.save(person, { ...rider, state, next_at: got.rules ? Math.min(next_at, this.now() + this.pace) : next_at, ...(got.rules ? { rules: got.rules } : {}), ...(applied ? { applied } : {}), note: state === 'running' ? '' : rider.note });
    });
    this.found.delete(person);
    if (this.rider(person).state === 'running') await this.line(person, () => this.settle(person));   // what waits in the line is looked at under the new rules
    return { ok: true, state: this.rider(person)?.state || 'new' };
  }
  ready(person) { const rider = this.rider(person); return !this.on(person) ? 'off' : !rider?.rules ? 'rules' : !this.kit(person) ? 'kit' : ''; }
  async fits(person, raw) {
    const got = readRules(raw, this.maxDay);
    if (got.field) return { ok: false, field: got.field, reason: 'fields' };
    if (this.counting.has(person)) return { ok: false, reason: 'often' };
    this.counting.add(person);
    try {
      const all = await this.look(person, got.rules), known = this.known(person), open = this.open(person);
      return { ok: true, fits: all.list.length, sendable: all.list.filter((job) => open.includes(job.system) && !known(job)).length, capped: all.more, out: Object.entries(all.out).map(([rule, count]) => ({ rule, count })).sort((a, b) => b.count - a.count) };
    } finally { this.counting.delete(person); }
  }
  leaveOut(person, ids) { for (const id of Array.isArray(ids) ? ids.slice(0, 200) : []) if (/^[\w-]{1,40}$/.test(String(id))) this.run('insert or ignore into outs values (?, ?)', person, this.box.mark(person, 'job ' + id)); }
  async first(person, { out } = {}) {
    const no = this.ready(person); if (no) return { ok: false, reason: no };
    this.leaveOut(person, out);
    const { rules } = this.rider(person), all = await this.candidates(person, true), known = this.known(person), jobs = all.filter((job) => !known(job)).slice(0, 5);
    if (this.rider(person)?.rules && sha(this.rider(person).rules) === sha(rules)) this.change(person, { first: sha(rules) });
    return { ok: true, jobs: jobs.map(({ feed, title, company, place, miles, remote, pay_min, pay_max, pay_unit, shift, kind, pct, url }) => ({ id: feed, title, company, place, miles, remote, pay_min, pay_max, pay_unit, shift, hours: kind, pct, url })) };
  }
  start(person, { words, version, out } = {}) {
    const no = this.ready(person); if (no) return { ok: false, reason: no };
    if (words !== WORDS || version !== VERSION) return { ok: false, reason: 'words' };
    const rider = this.rider(person);
    if (rider.first !== sha(rider.rules)) return { ok: false, reason: 'first' };
    this.leaveOut(person, out);
    this.step(() => {
      this.run('update consents set ended_at = ? where person = ? and ended_at is null', this.now(), person);
      this.run('insert into consents (person, at, what) values (?, ?, ?)', person, this.now(), this.seal(person, 'consent', { words, version, rules: rider.rules }));
      this.save(person, { ...rider, state: 'running', next_at: this.now(), note: '' });
    });
    return { ok: true, state: 'running' };
  }
  resume(person) {
    const no = this.ready(person); if (no) return { ok: false, reason: no };
    if (!this.agreed(person)) return { ok: false, reason: 'agree' };
    this.change(person, { state: 'running', note: '', next_at: this.now() });
    return { ok: true, state: 'running' };
  }
  // On disk before anything else, so nothing that is not submitted yet can still go (mayGo). Then the line is cleared
  async pause(person, note = '') { const rider = this.rider(person); if (rider?.state === 'running') this.change(person, { state: 'paused', note }); return { ok: true, state: this.rider(person)?.state || 'new', sending: await this.line(person, () => this.settle(person)) }; }
  async withdraw(person) {
    if (this.rider(person)) this.step(() => { this.run('update consents set ended_at = ? where person = ? and ended_at is null', this.now(), person); this.save(person, { ...this.rider(person), state: 'new', first: '', note: '' }); });
    return { ok: true, state: 'new', sending: await this.line(person, () => this.settle(person)) };
  }
  // "Delete everything about me". After it there is no rule, no consent and no pick, so mayGo says no to whatever is still running
  // The caller empties the line after it (store.forget): by then nothing of ours is on its way there any more
  async forget(person) {
    const all = () => { this.step(() => { for (const table of PERSONAL) this.run(`delete from ${table} where person = ?`, person); }); this.found.delete(person); };
    all(); await this.line(person, all); this.db.exec('pragma wal_checkpoint(truncate)');
  }
  async log(person, before = 0) {
    await this.line(person, () => this.settle(person));
    const rows = this.all('select * from picks where person = ? and n < ? order by n desc limit 51', person, before > 0 ? before : Number.MAX_SAFE_INTEGER), page = rows.slice(0, 50).map((row) => this.pick(row)), cards = new Map((await this.queue.list(person)).map((each) => [each.id, each]));
    const of = ({ id, job, ended_at, at }) => ({ id, title: job.title, company: job.company, place: job.place, at: ended_at || at }), take = (steps, more) => page.filter(({ step }) => steps.includes(step)).map((each) => ({ ...of(each), ...more(each, cards.get(each.id)) }));
    return { ok: true, sent: take(['sent', 'unsure'], ({ step, proof }, card) => ({ state: step === 'sent' ? 'sent' : 'not confirmed', proof: proof || '', copy: !!card?.copy, picture: !!card?.picture })),
      yours: take(['yours'], ({ reason, job, can }, card) => ({ reason, say: SAY[reason], url: job.url, can: can === 'answer' && card ? 'answer' : 'open' })), skipped: take(['skipped'], ({ reason }) => ({ reason, say: SAY[reason] })),
      going: take(['new', 'line'], (_, card) => ({ state: card?.state || 'queued' })), more: rows.length > 50 ? page.at(-1).n : null };
  }

  // ---- finding ----
  async look(person, rules) {
    const systems = Object.keys(this.switches()?.systems || {}), { applied = [] } = this.rider(person) || {}, resume = this.kit(person)?.resumeText || '', seen = new Map(), out = {}; let more = false, all = 0;
    for (const want of rules.titles) for (let page = 0; page < PAGES; page++) {
      const got = await this.search({ title: want.title, place: rules.place, miles: rules.miles, remote: rules.remote, pay: rules.pay, pay_unit: rules.pay_unit, exact: true, systems, applied, resume, page });
      if (!got || got.ok !== true || !Array.isArray(got.jobs)) throw Object.assign(new Error('search'), { why: got?.why });
      for (const raw of got.jobs) {
        const job = jobOf(raw, want); if (!job) continue;
        const no = misses(rules, job, want), old = seen.get(job.feed);
        if (!old || old.no && !no) seen.set(job.feed, { job, no, at: all++ });
      }
      if (!got.more) break;
      if (page === PAGES - 1) more = true;
    }
    for (const { no } of seen.values()) if (no) out[no] = (out[no] || 0) + 1;
    // best match first. Without a number they stand behind, in the order of the search
    return { list: [...seen.values()].filter(({ no }) => !no).sort((a, b) => (b.job.pct ?? -1) - (a.job.pct ?? -1) || a.at - b.at).map(({ job }) => job), out, more };
  }
  async candidates(person, fresh = false) {
    const { rules } = this.rider(person) || {}, key = sha(rules), old = this.found.get(person);
    if (!rules) return [];
    if (!fresh && old?.key === key && this.now() - old.at < HOUR / 2 && old.list.length) return old.list;
    const { list } = await this.look(person, rules);
    this.found.set(person, { key, at: this.now(), list });
    return list;
  }
  same(person, { company, title }) { return this.box.mark(person, `same ${firm(company)}|${flat(title)}`); }
  // -> a question: did they have this one, by us, by hand or as "closed"? 'out' | 'before' | 'twice' | ''
  known(person) {
    const mark = (job) => this.box.mark(person, 'job ' + job.feed), rows = [...(this.rider(person)?.applied || []), ...this.queue.applied(person)], links = new Set(rows.map(({ url }) => link(url)).filter(Boolean)), sames = new Set(rows.filter(({ company, title }) => company && title).map((each) => this.same(person, each)));
    return (job) => this.get('select 1 from outs where person = ? and job = ?', person, mark(job)) ? 'out' : this.get('select 1 from picks where person = ? and job = ?', person, mark(job)) || links.has(link(job.url)) ? 'before' : sames.has(this.same(person, job)) || this.get('select 1 from picks where person = ? and same = ?', person, this.same(person, job)) ? 'twice' : '';
  }

  // ---- the work, one small step per person and round ----
  async tick() {
    if (this.ticking) return; this.ticking = true;
    try {
      this.purge();
      for (const { person } of this.all("select person from riders where state = 'running' or person in (select person from picks where step in ('new','line')) order by turn_at, person")) {
        try { await this.turn(person); } catch (error) { this.error(error); this.run('update riders set next_at = ? where person = ?', this.now() + 15 * MINUTE, person); }   // the search or the disk has trouble: this one waits, the others go on
        this.run('update riders set turn_at = ? where person = ?', this.now(), person);
      }
    } finally { this.ticking = false; }
  }
  async turn(person) {
    await this.line(person, () => this.settle(person));
    const due = () => {
      const rider = this.rider(person);
      return rider?.state === 'running' && this.agreed(person) && !this.queue.halted && this.open(person).length && this.kit(person) && rider.next_at <= this.now() && this.used(person) < rider.rules.most && this.tried(person) < TRIES(rider.rules.most)
        && !this.get("select 1 from picks where person = ? and step in ('new','line')", person) ? rider : null;   // one at a time: a pause then never has more than one to stop
    };
    if (!due()) return;
    await this.candidates(person);   // outside of the line: a slow search holds up nobody's pause
    await this.line(person, async () => {
      const rider = due(), found = this.found.get(person); if (!rider || !found || found.key !== sha(rider.rules)) return;
      const known = this.known(person), open = this.open(person);
      while (found.list.length) {
        const job = found.list.shift();
        if (!open.includes(job.system) || known(job) || misses(rider.rules, job, job.want)) continue;
        const id = randomUUID(), { version } = this.agreed(person);
        // on disk with its number before the line knows of it. After a crash the same number is asked for again, so it can never be there twice
        this.step(() => {
          this.run('insert into picks (id, person, job, same, system, step, at, what) values (?, ?, ?, ?, ?, ?, ?, ?)', id, person, this.box.mark(person, 'job ' + job.feed), this.same(person, job), job.system, 'new', this.now(), this.seal(person, 'pick|' + id, { job, rules: rider.rules, version }));
          this.run('update riders set next_at = ? where person = ?', this.now() + this.pace, person);
        });
        return this.hand(this.pick(this.get('select * from picks where id = ?', id)));
      }
      this.found.delete(person); this.run('update riders set next_at = ? where person = ?', this.now() + AGAIN, person);
    });
  }
  async hand(pick) {
    const { person, id, job, rules } = pick, no = this.mayGo(person, id), kit = this.kit(person), yes = this.agreed(person);
    if (no || !kit) return this.file(pick, 'skipped', no || 'stopped');
    const { facts, answers, standing } = this.queue.kept(person);
    const got = await this.queue.add(person, { id, url: job.url, title: job.title, company: job.company, profile: kit.profile, saved: kit.saved, country: kit.country, resume: kit.resume, resumeText: kit.resumeText, answers, approvedAt: this.now(), ...(Number.isFinite(job.pct) ? { match: job.pct } : {}), show: { feed: job.feed, place: job.place }, consent: { kind: 'rules', words: yes.words, version: yes.version, rules } }, { facts, limit: this.maxDay, standing });
    const { reason } = got, drop = (wait) => { this.run('delete from picks where id = ?', id); this.run('update riders set next_at = ? where person = ?', this.now() + wait, person); };
    if (got.ok || reason === 'busy') return this.file(pick, 'line');   // busy: the line has this number already, from before a crash
    if (/^(duplicate|twin)$/.test(reason)) return this.file(pick, 'skipped', 'before');
    if (/^(limit|daily)$/.test(reason)) return drop(HOUR);                              // their own presses used up the day
    if (/^(server-off|consent|off|review)$/.test(reason)) return drop(HOUR);            // a switch in the store is off. The job stays for later
    if (reason === 'chrome-only') return this.file(pick, 'yours', 'by-hand', { can: 'open' });
    if (/^(resume|fields)$/.test(reason)) { this.file(pick, 'skipped', 'trouble'); this.change(person, { state: 'paused', note: 'Your resume or profile is missing something. Save it again, then go on.' }); return; }
    this.file(pick, 'skipped', reason === 'closed' ? 'closed' : 'trouble');
  }
  // What became of the ones in the line. Everything is read from there, nothing is remembered: after a crash the same round simply runs again. -> the one that is being submitted right now
  async settle(person) {
    let sending = null;
    for (let round = 0; round < 2; round++) {
      const picks = this.picks(person, 'new', 'line', 'yours'); if (!picks.length) return null;
      const rows = new Map((await this.queue.list(person)).map((each) => [each.id, each])); let stopped = false; sending = null;
      for (const pick of picks) {
        if (!this.get('select 1 from picks where id = ?', pick.id)) continue;   // everything was deleted meanwhile
        const row = rows.get(pick.id);
        if (!row) { if (pick.step === 'new') await this.hand(pick); else if (pick.step === 'line') this.file(pick, 'skipped', pick.stop || this.mayGo(person, pick.id) || 'stopped'); else if (pick.can === 'answer' && pick.ended_at < this.now() - 7 * DAY) this.file(pick, 'yours', pick.reason, { can: 'open' }); continue; }
        const [step, reason, can] = endOf(row);
        if (pick.step === 'yours') { if (step === 'sent' || step === 'unsure') this.file(pick, step, '', { proof: text(row.proof, 500) }); continue; }   // they finished it themselves
        if (step) { this.file(pick, step, reason === 'stopped' ? pick.stop || this.mayGo(person, pick.id) || reason : reason, { can, proof: step === 'sent' ? text(row.proof, 500) : '' }); continue; }
        if (pick.step === 'new') this.file(pick, 'line');
        const no = this.mayGo(person, pick.id);
        if (no && row.step !== 'submit') { this.file(pick, 'line', '', { stop: no }); await this.queue.stop(person, pick.id); stopped = true; }
        else if (row.step === 'submit') sending = { id: pick.id, title: pick.job.title, company: pick.job.company };
      }
      if (!stopped) break;
    }
    return sending;
  }
  purge() {
    if (this.now() - (this.purged || 0) < HOUR) return; this.purged = this.now();
    this.run("delete from picks where ended_at < ?", this.now() - KEEP); this.run('delete from consents where ended_at < ?', this.now() - KEEP);
  }
  begins(every = 20000) { this.clock = setInterval(() => this.tick().catch(this.error), every); this.clock.unref(); return this; }
  ends() { clearInterval(this.clock); }
}

// a card of the line in our words: [step, reason, can], [] = still on its way
export function endOf(row) {
  const { state, code } = row, yours = (reason) => ['yours', reason, state === 'check' || row.canAgain ? 'answer' : 'open'];
  if (state === 'sent') return ['sent', ''];
  if (state === 'not confirmed') return ['unsure', ''];
  if (state === 'check') {
    if ((row.asks || []).some(({ ask }) => aboutThem(ask))) return yours('about-you');
    if (row.asks?.length) return yours('question');
    return yours(row.agrees?.length || row.later?.length ? 'sign' : 'look');
  }
  if (['queued', 'filling', 'sending', 'checking', 'working'].includes(state)) return [];
  switch (code) {
    case 'question': return yours('question');
    case 'sign': return yours('sign');
    case 'signin': return yours('account');
    case 'code': case 'nocode': case 'emailed': case 'employer': return yours('code');
    case 'captcha': return yours('check');
    case 'chrome-only': case 'refused': return yours('by-hand');
    case 'honest': case 'review': case 'look': return yours('look');
    case 'duplicate': case 'twin': return ['skipped', 'before'];
    case 'closed': case 'gone': case 'no-form': return ['skipped', 'closed'];
    case 'stopped': return ['skipped', 'stopped'];
    case 'off': case 'server-off': case 'held': case 'daily': case 'consent': return ['skipped', 'system'];
    default: return ['skipped', 'trouble'];
  }
}
function jobOf(raw, want) {
  const url = [raw?.apply_url, raw?.url].find((each) => link(each)), feed = String(raw?.id ?? ''), number = (value) => Number.isFinite(value) ? value : null, one = (value) => text(value, 40) || null;
  if (!url || !/^[\w-]{1,40}$/.test(feed) || !text(raw.title, 200) || !text(raw.company, 200)) return null;
  return { feed, title: text(raw.title, 200), company: text(raw.company, 200), place: text(raw.place, 100), remote: raw.remote === true, miles: number(raw.miles), pay_min: number(raw.pay_min), pay_max: number(raw.pay_max), pay_unit: one(raw.pay_unit), kind: one(raw.kind), shift: one(raw.shift), pct: number(raw.pct), system: text(raw.system, 40), url, want, ...(raw.step === undefined ? {} : { step: raw.step }) };
}
function readKit(raw, now) {
  const { profile, resume, resumeText, saved } = raw && typeof raw === 'object' ? raw : {}, plain = (value) => value && typeof value === 'object' && !Array.isArray(value);
  if (!plain(profile) || JSON.stringify(profile).length > 20000) return { field: 'profile' };
  if (!plain(resume) || !text(resume.name, 200) || typeof resume.base64 !== 'string' || !resume.base64 || resume.base64.length > 7e6) return { field: 'resume' };
  if (typeof resumeText !== 'string' || resumeText.trim().length < 50 || resumeText.length > 50000) return { field: 'resumeText' };
  if (saved !== undefined && !(plain(saved) && JSON.stringify(saved).length < 20000)) return { field: 'saved' };
  return { profile, resume: { name: text(resume.name, 200), type: text(resume.type, 100), base64: resume.base64 }, resumeText, ...(saved ? { saved } : {}), country: raw.country === 'US' ? 'US' : '', at: now };
}
const readApplied = (raw) => Array.isArray(raw) && raw.length <= 1000 && raw.every((each) => each && typeof each === 'object') ? raw.map(({ url, company, title }) => ({ url: text(url, 2000), company: text(company, 200), title: text(title, 200) })) : { field: 'applied' };
