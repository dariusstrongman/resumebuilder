import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { aboutThem } from './apply-sends.mjs';
import { readMade } from './autopilot-maker.mjs';
import { MODES, away, barOf, flat, goes, misses, oneFirm, readRules, silent, silentWords, sound } from './autopilot-rules.mjs';
import { jobOf as addressOf } from './way.mjs';

// Autopilot: the person sets rules once and gives one consent. From then on it picks jobs that fit, one after the other, and puts them in the line of the
// apply server. It has no form, no page and no Submit of its own: what may go out is decided there (store.mjs, apply-sends.mjs), and right before Submit
// the store asks mayGo() below once more. What needs the person is skipped with its reason and never held against them.
// Its own file on disk, locked per person like everything else. In the clear: whose it is (a number), the system, the step, times.

// A changed word is a new version, and nobody's old yes counts for it
export const WORDS = 'I authorize ATSHack to find and submit applications that meet my saved requirements, using my approved profile, documents and answers. I understand that matching applications can be sent without another tap. ATSHack will skip applications that require information I have not supplied or actions I must take myself. You may tick a box that says my information is true. I can pause future submissions at any time and review what was sent.';
export const VERSION = '2026-12-30.2';

const MINUTE = 60000, HOUR = 60 * MINUTE, DAY = 24 * HOUR, KEEP = 365 * DAY, ANSWER = 30 * MINUTE;   // ANSWER: how long the database's word about plan, lock and mark counts

const PACE = 3 * MINUTE;              // the shortest time between two of one person's
const AGAIN = 2 * HOUR;               // nothing fits: look again then
const TRIES = (most) => most * 4 + 4; // so many are begun a day at most, also when each of them stops at the person
const REFUSED = ['check', 'by-hand', 'code'], LAST = 10, TOO_MANY = 3;   // 3 of a system's last 10 in a day refused us or checked who we are: we leave it alone
const CUT = ['stuck', 'lost', 'held', 'off', 'server-off', 'slow', 'late', 'broken'];   // the line ended it for a reason of its own, before Submit
const STEPS = [10, 25, 50, 100];      // the only circles the job search knows. We ask for the next wider one and measure ourselves (the rule "distance")
const PATIENCE = 300, LATE = HOUR, LOOKS = 3;   // how long a round waits for a form or a resume before it goes on with the others, when a resume is late, and how often a form that can't be read is opened
const PAGES = 3, ASKS = 10;         // so many wait for a tap at once, each for a week
export const SAY = {
  question: 'It asks something only you can answer.', sign: 'It wants your signature or your yes to something.', 'about-you': 'It asks about you: a criminal record, your health or who you are.',
  code: 'The company emails you a code first.', check: 'It checks if a person is there.', account: 'The company wants you to sign in or open an account.', 'by-hand': 'This company takes no applications from our server.', look: 'We could not be sure about everything on the form.',
  cut: 'We stopped before sending.', unsure: 'Not sure it arrived. Look in your email before you apply there again.', again: 'We ran out of time before it was finished. Nothing was sent. One press goes on with the same answers.', closed: 'The job is closed.', before: 'You applied there before.', twice: 'The same job at the same company again.', rules: 'It no longer fits your rules.', system: 'We do not send to that hiring system right now.', stopped: 'Stopped before it went out.', taken: 'You took it out of the list.', full: 'Your day was full.', trouble: 'Our own problem. Nothing was sent.', resume: 'We have no resume made for this job. Nothing was sent.' };
// why a job still waits for its own resume. It stays in the queue meanwhile, and the others go on
export const WAIT = { form: 'We look at the company\'s form first.', maker: 'We can\'t make a resume for this job right now. We try again by ourselves.', limit: 'Today\'s resumes are used up. It goes on another day.', making: 'Your resume for this job is being made.', late: 'Your resume for this job takes longer than usual. We keep looking.',
  failed: 'We could not make a resume for this job.', wrong: 'The resume we got is not the right one for this job, so we did not use it.', old: 'Your resume has changed since we made the one for this job, so we did not use it.', turn: 'The resume for this job is ready. It waits for its turn.', full: 'Your day is full. It goes out on another day.' };
const STUCK = ['failed', 'wrong', 'old', 'late'];   // these hold no place in the day: another job may go in their stead
const WAITS = 'We can\'t check your plan right now. Nothing goes out until we can, then Autopilot goes on by itself.';
const PAUSED = { plan: 'Your plan has ended. Autopilot goes on after you renew it and press Resume.', locked: 'Your account is locked, so nothing is sent.', mark: 'Applying is not on for your account any more, so nothing is sent.', unchecked: 'We could not check your plan for more than a day, so we stopped. Press Resume to try again.', rules: 'Your rules were saved by an older version. Look at them, save them again and press Resume.', words: 'The text you agreed to has changed. Read it again and tick it to go on.' };
const YOURS = ['question', 'sign', 'about-you', 'code', 'check', 'account', 'by-hand', 'look', 'again', 'cut', 'resume'];

const sha = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex'), text = (value, most) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, most) : '';
const HOME = 'America/Chicago', isZone = (tz) => { try { new Intl.DateTimeFormat('en-CA', { timeZone: tz }); return typeof tz === 'string' && tz.length < 60; } catch (_) { return false; } };
// One job, however its address is written: http, www, capitals, the board's other name, the form instead of the job, the company's own page with the number of the job behind it
export const link = (url) => {
  try {
    const { protocol, hostname, pathname, searchParams } = new URL(url), host = hostname.replace(/^www\./, ''), path = pathname.replace(/\/+$/, '').toLowerCase(); if (!/^https?:$/.test(protocol)) return '';
    const greenhouse = /(^|\.)greenhouse\.io$/.test(host), number = searchParams.get('gh_jid') || greenhouse && (/\/jobs\/(\d{4,20})$/.exec(path)?.[1] || searchParams.get('token')); if (/^\d{4,20}$/.test(number || '')) return 'greenhouse|' + number;
    const known = addressOf('https://' + host + path); return known ? known.system + known.path : host + path;
  } catch (_) { return ''; }
};

const PERSONAL = ['riders', 'kits', 'consents', 'picks', 'outs', 'accounts', 'orders'];
// the same for a file nobody works with right now
export function wipe(file, person) {
  const db = new DatabaseSync(file);
  try { db.exec('pragma busy_timeout = 10000; pragma secure_delete = on'); const there = new Set(db.prepare("select name from sqlite_master where type = 'table'").all().map(({ name }) => name)); for (const table of PERSONAL) if (there.has(table)) db.prepare(`delete from ${table} where person = ?`).run(person); db.exec('pragma wal_checkpoint(truncate)'); } finally { db.close(); }
}

// form: opens the company's form, reads if it has a place for a cover letter, fills in nothing (form-look.mjs). maker: makes the resume for one job (autopilot-maker.mjs). Without either of them nothing is sent: every job waits
// queue: { add, stop, list, kept, applied, halted }, the edge to store.mjs (autopilot-queue.mjs). search: one question to the job server.
// switchFile: { "on": true, "systems": { "greenhouse": true }, "people": [ids] }. No file, a broken one or a missing name = off. people: always needed, nobody else is on it, an empty list means nobody
export class Autopilot {
  constructor({ file, box, queue, search, form = null, maker = null, patience = PATIENCE, switchFile = '', maxDay = 3, now = Date.now, pace = PACE, error = () => {} }) {
    Object.assign(this, { form, maker, patience, busy: new Map(), rested: new Map(), box, queue, search, switchFile, maxDay, now, pace, error, lines: new Map(), found: new Map(), counting: new Set(), zones: new Map(), asked: new Map() });
    this.db = new DatabaseSync(file);
    this.db.exec(`pragma busy_timeout = 10000; pragma journal_mode = wal; pragma synchronous = full; pragma secure_delete = on;
      create table if not exists riders (person text primary key, state text not null default 'new', turn_at integer not null default 0, next_at integer not null default 0, what blob not null);
      create table if not exists kits (person text primary key, what blob not null);
      create table if not exists consents (n integer primary key autoincrement, person text not null, at integer not null, ended_at integer, what blob not null);
      create table if not exists picks (n integer primary key autoincrement, id text not null unique, person text not null, job text not null, same text not null, system text not null, step text not null, reason text not null default '',
        at integer not null, ended_at integer, free integer not null default 0, what blob not null, unique (person, job), unique (person, same));
      create index if not exists picks_open on picks (person, step);
      create table if not exists outs (person text not null, job text not null, primary key (person, job));
      create table if not exists accounts (person text primary key, at integer not null, plan integer not null, locked integer not null, mark integer not null);
      create table if not exists orders (id text not null unique, person text not null, job text not null, same text not null, state text not null, at integer not null, what blob not null, primary key (person, job), unique (person, same));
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
  on(person) { const all = this.switches(); return !!all && Array.isArray(all.people) && all.people.includes(person); }
  open(person) { const all = this.on(person) && this.switches(); return all ? Object.keys(all.systems || {}).filter((name) => all.systems[name] === true && !this.get('select 1 from rests where system = ?', name)) : []; }
  wake(system) { return this.run('delete from rests where system = ?', String(system)).changes === 1; }   // only by us, after we have looked why
  tired(system) {
    if (this.get('select 1 from rests where system = ?', system)) return;
    const last = this.all("select reason from picks where system = ? and step in ('sent','unsure','yours') and ended_at > ? order by ended_at desc, n desc limit ?", system, this.now() - DAY, LAST), bad = last.filter(({ reason }) => REFUSED.includes(reason)).length;
    if (bad >= TOO_MANY) this.run('insert or ignore into rests values (?, ?, ?)', system, this.now(), `${bad} of the last ${last.length} refused or checked us`);
  }

  // ---- one person ----
  rider(person) { const row = this.get('select * from riders where person = ?', person); if (!row) return null; const all = { ...row, ...this.read(person, 'rules', row.what) }; return !all.rules || sound(all.rules) ? all : { ...all, rules: null, unsound: all.rules }; }   // rules we can't check are no rules. They stay on the disk until new ones are saved
  save(person, { state = 'new', next_at = 0, rules = null, unsound = null, first = '', note = '', applied = [] }) {
    this.run('insert into riders (person, state, next_at, what) values (?, ?, ?, ?) on conflict (person) do update set state = excluded.state, next_at = excluded.next_at, what = excluded.what', person, state, next_at, this.seal(person, 'rules', { rules: rules ?? unsound, first, note, applied }));
  }
  change(person, more) { this.step(() => { const rider = this.rider(person); if (rider) this.save(person, { ...rider, ...more }); }); }   // never brings back somebody who was just deleted
  kit(person) { const row = this.get('select what from kits where person = ?', person); return row ? this.read(person, 'kit', row.what) : null; }
  consent(person) { const row = this.get('select * from consents where person = ? and ended_at is null order by n desc limit 1', person); return row ? { at: row.at, n: row.n, ...this.read(person, 'consent', row.what) } : null; }
  // the record of every yes, also the ones taken back
  consents(person) { return this.all('select * from consents where person = ? order by n', person).map((row) => ({ at: row.at, ended: row.ended_at, ...this.read(person, 'consent', row.what) })); }
  agreed(person) { const yes = this.consent(person); return yes && yes.words === WORDS && yes.version === VERSION && yes.rules ? yes : null; }
  pick(row) { return { ...row, ...this.read(row.person, 'pick|' + row.id, row.what) }; }
  file(pick, step, reason = '', more = {}) {   // how it ended, or that it moved on
    const { job, rules, version, proof, stop, can, tap, cut, form, looks, wait, free = 0 } = { ...pick, ...more }, over = !['make', 'new', 'line', 'ask'].includes(step);
    this.run('update picks set step = ?, reason = ?, free = ?, ended_at = ?, what = ? where id = ? and person = ?', step, reason, +free, over ? pick.ended_at && pick.step !== 'make' && pick.step !== 'new' && pick.step !== 'line' && step === pick.step ? pick.ended_at : this.now() : null, this.seal(pick.person, 'pick|' + pick.id, { job, rules, version, proof, stop, can, tap, cut, form, looks, wait }), pick.id, pick.person);
    if (step === 'sent' || step === 'unsure') this.spent(pick.person, job);
    if (over && REFUSED.includes(reason)) this.tired(pick.system);
  }
  // The line itself says that it was stopped before anything went out. By us (a pause, a switch, the plan): the job is free again for later. By the person's own hand on this one job: they do not want it
  halt(pick, reason) {
    const ours = pick.stop || this.mayGo(pick.person, pick.id);
    const { byHand, unsent } = this.queue.how(pick.person, pick.id);
    if (!unsent) return this.file(pick, 'unsure');   // the record does not prove that Submit was never pressed
    if (!ours && !byHand) return this.cut(pick);
    if (!ours) this.leaveOut(pick.person, [pick.job.feed], [pick.job]);
    if (ours !== 'tap') return this.file(pick, 'skipped', ours || reason, { free: !!ours && (ours !== 'rules' || !!pick.tap || this.moved(this.rider(pick.person)?.rules, pick)) });   // measured from another place, or tapped under other rules: it may be asked about again
    this.step(() => {   // back among the questions, under a new number: the line has used up the old one
      const id = randomUUID(), { person, job, rules, version } = pick;
      this.run('delete from picks where id = ?', pick.id);
      this.run('insert into picks (id, person, job, same, system, step, at, what) values (?, ?, ?, ?, ?, ?, ?, ?)', id, person, this.box.mark(person, 'job ' + job.feed), this.same(person, job), job.system, 'ask', this.now(), this.seal(person, 'pick|' + id, { job, rules, version }));
    });
  }
  // Neither the person nor Autopilot stopped it (a restart, a switch of the line), and the record proves that nothing went out: one new try by itself, under a new number. Then it is theirs to finish. Never lost without a word
  cut(pick, reason = 'stopped') { if (pick.cut) this.file(pick, 'yours', 'cut', { can: 'open' }); else this.file(pick, 'skipped', reason, { free: true, cut: 1 }); }
  picks(person, ...steps) { return this.all(`select * from picks where person = ? and step in (${steps.map(() => '?').join()}) order by n`, person, ...steps).map((row) => this.pick(row)); }
  // the person's own day, which turns at midnight where they live. The page says where (kit.tz)
  dayOf(person) { const clock = new Intl.DateTimeFormat('en-CA', { timeZone: this.zone(person) }); return (at) => clock.format(at); }
  zone(person) { if (!this.zones.has(person)) this.zones.set(person, this.kit(person)?.tz || HOME); return this.zones.get(person); }
  // what counts for today: what went out, what may have gone out (also one they took out of the list before we saw how it ended), and what is on its way
  used(person, but = '') { const day = this.dayOf(person), today = day(this.now()); return this.all("select id, step, ended_at from picks where person = ? and id != ? and (step in ('new','line') or (step in ('sent','unsure') or reason = 'taken') and ended_at > ?)", person, but, this.now() - 2 * DAY).filter(({ step, ended_at }) => step === 'new' || step === 'line' || day(ended_at) === today).length; }
  tried(person) { const day = this.dayOf(person), today = day(this.now()); return this.all("select at from picks where person = ? and at > ? and step != 'ask'", person, this.now() - 2 * DAY).filter(({ at }) => day(at) === today).length; }

  // ---- the account: is the plan still paid, is it locked, is the apply mark still there ----
  // The person is away and this server knows none of it, so the door brings it (autopilot-accounts.mjs), every few minutes for everybody who runs
  riders() { return this.all("select person from riders where state = 'running'").map(({ person }) => person); }
  account(person, { plan, locked, mark }) { this.run('insert into accounts values (?, ?, ?, ?, ?) on conflict (person) do update set at = excluded.at, plan = excluded.plan, locked = excluded.locked, mark = excluded.mark', person, this.now(), +(plan === true), +(locked !== false), +(mark === true)); }
  // '' = all is well. A no counts until there is another answer. A yes counts for 30 minutes: when nobody could look since, nothing goes out (unchecked)
  barred(person) { const row = this.get('select * from accounts where person = ?', person); if (!row) return 'unchecked'; const age = this.now() - row.at, no = row.locked ? 'locked' : !row.mark ? 'mark' : !row.plan ? 'plan' : ''; return no && age <= DAY ? no : age <= ANSWER && age >= -MINUTE ? '' : 'unchecked'; }
  // It waits for the database, up to a day, and goes on by itself as soon as there is a good answer. After a day it pauses and says so
  waits(person) { const row = this.get('select at from accounts where person = ?', person); return !!row && this.now() - row.at <= DAY && this.barred(person) === 'unchecked'; }

  // Who is asked: what the rules say now, but never freer than what they agreed to. A freer mode waits for a new yes, a stricter one counts at once
  bar(person, rules) { const yes = this.agreed(person); return yes ? Math.max(barOf(rules), barOf(yes.rules)) : 101; }
  // the same for "apply anyway" when a posting leaves something out: it counts once they have agreed to it
  rulesNow(person, rules) { return rules.unsaid === 'apply' && this.agreed(person)?.rules.unsaid !== 'apply' ? { ...rules, unsaid: 'ask' } : rules; }
  // does this pick still fit? A tap was their yes to what the posting leaves out, whatever the mode is now. Nobody's tap = nothing may be left out
  // rules in the pick: those it was found with. The miles were measured from the place in them, and the card they tapped showed what was left out for them, no more
  gone(person, rules, pick) {
    const { job, tap } = pick, now = this.rulesNow(person, rules), want = this.want(rules, job);
    if (this.moved(rules, pick)) return 'distance';
    if (tap) { const shown = silent({ ...pick.rules, unsaid: 'ask' }, job, want), more = silent({ ...now, unsaid: 'ask' }, job, want).find((rule) => !shown.includes(rule)); if (more) return more; }
    return misses(tap ? { ...now, unsaid: 'apply' } : now, job, want);
  }
  moved(rules, pick) { return !!rules && !away(pick.job) && flat(rules.place) !== flat(pick.rules?.place); }
  asks(person) { return this.picks(person, 'ask'); }
  // one tap for one job, or for several. Their yes for exactly these; the day's ceiling and the pace still hold
  yes(person, { ids } = {}) {
    const no = this.ready(person) || this.barred(person) || (this.rider(person).state !== 'running' ? 'paused' : ''); if (no) return { ok: false, reason: no };
    const all = this.asks(person).filter(({ id }) => Array.isArray(ids) && ids.includes(id));
    for (const { id } of all) this.run("update picks set reason = 'yes' where id = ? and step = 'ask'", id);
    return { ok: all.length > 0, ids: all.map(({ id }) => id), ...(all.length ? {} : { reason: 'gone' }) };
  }
  no(person, { ids } = {}) {
    const all = this.asks(person).filter(({ id }) => Array.isArray(ids) && ids.includes(id));
    for (const { id, job } of all) { this.leaveOut(person, [job.feed], [job]); this.run("delete from picks where id = ? and step = 'ask'", id); }
    return { ok: all.length > 0, ids: all.map(({ id }) => id), ...(all.length ? {} : { reason: 'gone' }) };
  }

  // The store asks this in the same step in which it writes down "submitting". '' = go. So a pause, a withdrawal or a changed rule always comes before a Submit
  mayGo(person, id) {
    const row = this.get('select * from picks where id = ? and person = ?', id, person);
    return row && ['new', 'line'].includes(row.step) ? this.refuses(row) : 'stopped';
  }
  // the same question for one that still waits for its resume
  refuses(row) {
    const { person, id } = row, rider = this.rider(person); if (!rider) return 'stopped';
    if (rider.state !== 'running' || !rider.rules || !this.agreed(person) || this.barred(person)) return 'stopped';
    if (this.queue.halted || !this.open(person).includes(row.system)) return 'system';
    const pick = this.pick(row);
    if (this.gone(person, rider.rules, pick)) return 'rules';
    if (this.used(person, id) >= rider.rules.most) return 'full';
    if (!pick.tap && (!goes(this.bar(person, rider.rules), pick.job) || silent(this.rulesNow(person, rider.rules), pick.job, this.want(rider.rules, pick.job)).length)) return 'tap';   // stricter than when it was put in: now it waits for them
    return '';
  }
  // the wish it was found with. Gone from the list = no wish asks for it any more
  want(rules, job) { const same = rules.titles.filter((each) => flat(each.title) === flat(job.want?.title)); return same.find(({ level }) => level === job.want?.level) || same[0] || { level: 'gone' }; }

  // ---- what the page asks for ----
  state(person) {
    const rider = this.rider(person) || {}, kit = this.kit(person), yes = this.consent(person), day = this.dayOf(person), today = day(this.now()), ended = this.all("select step, ended_at from picks where person = ? and ended_at > ?", person, this.now() - 2 * DAY).filter(({ ended_at }) => day(ended_at) === today);
    const all = this.switches(), resting = Object.keys(all?.systems || {}).filter((name) => this.get('select 1 from rests where system = ?', name));
    return { ok: true, state: rider.state || 'new', rules: rider.rules || null, start: this.begin(person), maxDay: this.maxDay, kit: kit ? { resume: kit.resume.name, at: kit.at } : null, words: WORDS, version: VERSION, modes: MODES, agreed: yes ? { version: yes.version, at: yes.at, mode: yes.rules.mode, alone: yes.rules.alone, unsaid: yes.rules.unsaid } : null, agree: !!yes && !!rider.rules && (!this.agreed(person) || barOf(rider.rules) < barOf(yes.rules) || this.rulesNow(person, rider.rules) !== rider.rules),
      today: { asking: this.asks(person).filter(({ reason }) => !reason).length, sent: ended.filter(({ step }) => step === 'sent').length, waiting: this.get("select count(*) n from picks where person = ? and step in ('make','new','line')", person).n, skipped: ended.filter(({ step }) => step === 'skipped').length, yours: ended.filter(({ step }) => step === 'yours' || step === 'unsure').length },
      note: rider.note || (rider.state === 'running' && this.waits(person) ? WAITS : '') || (resting.length ? 'We take a break with some companies today. Their pages asked too often if we are a person, or took nothing from our server.' : '') };
  }
  begin(person) {
    const { profile = {} } = this.queue.kept(person).me || {}, city = text(profile.city, 60), state = text(profile.state, 40);
    return { titles: [], place: [city, state].filter(Boolean).join(', '), miles: 25, remote: 'also', pay: null, pay_unit: 'hour', shifts: [], hours: [], unsaid: 'ask', skip: [], match: 60, mode: 'hybrid', alone: 85, most: Math.min(3, this.maxDay) };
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
    this.found.delete(person); this.zones.delete(person); this.asked.delete(person);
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
      // counted the same way whatever the mode is: a job that leaves something out fits (unless they said skip), and the mode decides what becomes of it
      const base = { ...got.rules, mode: 'hybrid' }, all = await this.look(person, base), known = this.known(person), open = this.open(person);
      const once = new Set(), can = all.list.filter((job) => { const same = this.same(person, job), at = link(job.url); if (!open.includes(job.system) || known(job) || once.has(same) || once.has(at)) return false; once.add(same).add(at); return true; });   // one job that stands there twice goes out once
      const left = Math.max(0, base.most - this.used(person) - this.reserved(person) - this.asks(person).filter(({ reason }) => reason === 'yes').length), room = Math.max(0, ASKS - this.asks(person).length);
      // every job we can send is in exactly one of the four: today by itself, today a question, left out, later. So they always add up to "sendable"
      const modes = Object.fromEntries(Object.keys(MODES).map((mode) => {
        const rules = { ...got.rules, mode }, fit = can.filter((job) => !misses(rules, job, job.want)), own = fit.filter((job) => goes(barOf(rules), job) && !silent(rules, job, job.want).length).length;
        const alone = Math.min(own, left), ask = Math.min(fit.length - own, room), out = can.length - fit.length; return [mode, { alone, ask, out, later: can.length - alone - ask - out }];
      }));
      return { ok: true, fits: all.list.length, sendable: can.length, unsaid: all.list.filter((job) => silent(base, job, job.want).length).length, modes, capped: all.more, out: Object.entries(all.out).map(([rule, count]) => ({ rule, count })).sort((a, b) => b.count - a.count) };
    } finally { this.counting.delete(person); }
  }
  // the number of a job in the search, and its address: the same posting can stand there under two numbers
  leaveOut(person, ids, jobs = this.found.get(person)?.all || []) {
    for (const job of jobs) if (Array.isArray(ids) && ids.map(String).includes(job.feed)) this.run('insert or ignore into outs values (?, ?)', person, this.box.mark(person, 'link ' + link(job.url)));
    for (const id of Array.isArray(ids) ? ids.slice(0, 200) : []) if (/^[\w-]{1,40}$/.test(String(id))) this.run('insert or ignore into outs values (?, ?)', person, this.box.mark(person, 'job ' + id));
  }
  async first(person, { out } = {}) {
    const no = this.ready(person); if (no) return { ok: false, reason: no };
    this.leaveOut(person, out); const saved = sha(this.rider(person).rules);
    const rules = this.rulesNow(person, this.rider(person).rules), all = await this.candidates(person, true), known = this.known(person), jobs = all.filter((job) => !known(job)).slice(0, 5);
    if (saved === sha(this.rider(person)?.rules || null)) this.change(person, { first: saved });
    return { ok: true, jobs: jobs.map(({ want, step, system, feed, title, company, place, miles, remote, pay_min, pay_max, pay_unit, shift, kind, pct, url }) => { const left = silent(rules, { title, company, miles, remote, pay_min, pay_max, pay_unit, shift, kind, pct, step }, want); return { alone: goes(barOf(rules), { pct }) && !left.length, why: this.whyAsk(rules, { pct }, left), id: feed, title, company, place, miles, remote, pay_min, pay_max, pay_unit, shift, hours: kind, pct, url }; }) };
  }
  // why it waits for a tap, in plain words
  whyAsk(rules, job, left) { return silentWords(left) || (rules.mode === 'hybrid' && !goes(rules.alone, job) ? Number.isFinite(job.pct) ? `${job.pct}% match, below your ${rules.alone}%.` : 'We have no match number for it.' : ''); }
  start(person, { words, version, out } = {}) {
    const no = this.ready(person) || this.barred(person); if (no) return { ok: false, reason: no };
    if (words !== WORDS || version !== VERSION) return { ok: false, reason: 'words' };
    const rider = this.rider(person);
    if (!this.consent(person) && rider.first !== sha(rider.rules)) return { ok: false, reason: 'first' };   // a new yes for a freer mode needs no new list
    this.leaveOut(person, out);
    this.step(() => {
      this.run('update consents set ended_at = ? where person = ? and ended_at is null', this.now(), person);
      this.run('insert into consents (person, at, what) values (?, ?, ?)', person, this.now(), this.seal(person, 'consent', { words, version, rules: rider.rules }));
      this.save(person, { ...rider, state: 'running', next_at: this.now(), note: '' });
    });
    return { ok: true, state: 'running' };
  }
  resume(person) {
    const no = this.ready(person) || this.barred(person); if (no) return { ok: false, reason: no };
    if (!this.agreed(person)) return { ok: false, reason: 'agree' };
    this.change(person, { state: 'running', note: '', next_at: this.now() });
    return { ok: true, state: 'running' };
  }
  // On disk before anything else, so nothing that is not submitted yet can still go (mayGo). Then the line is cleared
  async pause(person, note = '') { const rider = this.rider(person); if (rider?.state === 'running') this.change(person, { state: 'paused', note }); return { ok: true, state: this.rider(person)?.state || 'new', sending: await this.line(person, () => this.settle(person)) }; }
  async withdraw(person) {
    if (this.rider(person)) this.step(() => { this.run('update consents set ended_at = ? where person = ? and ended_at is null', this.now(), person); this.run("delete from picks where person = ? and step = 'ask'", person); this.save(person, { ...this.rider(person), state: 'new', first: '', note: '' }); });
    return { ok: true, state: 'new', sending: await this.line(person, () => this.settle(person)) };
  }
  // "Delete everything about me". After it there is no rule, no consent and no pick, so mayGo says no to whatever is still running
  // The caller empties the line after it (store.forget): by then nothing of ours is on its way there any more
  async forget(person) {
    const all = () => { this.step(() => { for (const table of PERSONAL) this.run(`delete from ${table} where person = ?`, person); }); for (const kept of [this.found, this.zones, this.asked]) kept.delete(person); };
    all(); await this.line(person, all); this.db.exec('pragma wal_checkpoint(truncate)');
  }
  async log(person, before = 0) {
    await this.line(person, () => this.settle(person));
    const rows = this.all("select * from picks where person = ? and n < ? and step != 'ask' order by n desc limit 51", person, before > 0 ? before : Number.MAX_SAFE_INTEGER), page = rows.slice(0, 50).map((row) => this.pick(row)), cards = new Map((await this.queue.list(person)).map((each) => [each.id, each]));
    const of = ({ id, job, ended_at, at }) => ({ id, title: job.title, company: job.company, place: job.place, at: ended_at || at }), take = (steps, more) => page.filter(({ step }) => steps.includes(step)).map((each) => ({ ...of(each), ...more(each, cards.get(each.id)) }));
    return { ok: true, sent: take(['sent'], ({ proof }, card) => ({ state: 'sent', proof: proof || '', copy: !!card?.copy, picture: !!card?.picture })),
      yours: take(['yours', 'unsure'], ({ step, reason, job, can }, card) => ({ reason: step === 'unsure' ? 'unsure' : reason, say: SAY[step === 'unsure' ? 'unsure' : reason], url: job.url, can: can === 'answer' && card ? 'answer' : 'open' })), skipped: take(['skipped'], ({ reason }) => ({ reason, say: SAY[reason] })),
      asks: before > 0 ? [] : this.asks(person).map(({ id, job, reason, at, rules }) => ({ unsaid: silent({ ...rules, unsaid: 'ask' }, job, job.want), why: this.whyAsk(rules, job, silent({ ...rules, unsaid: 'ask' }, job, job.want)), id, title: job.title, company: job.company, place: job.place, miles: job.miles, remote: job.remote, pay_min: job.pay_min, pay_max: job.pay_max, pay_unit: job.pay_unit, shift: job.shift, hours: job.kind, pct: job.pct, url: job.url, at, till: at + 7 * DAY, yes: reason === 'yes' })),
      going: take(['make', 'new', 'line'], ({ step, wait }, card) => ({ state: card?.state || 'queued', ...(step === 'make' ? { say: WAIT[wait] || WAIT.form } : {}) })), more: rows.length > 50 ? page.at(-1).n : null };
  }

  // ---- finding ----
  async look(person, rules) {
    const systems = Object.keys(this.switches()?.systems || {}), { applied = [] } = this.rider(person) || {}, resume = this.kit(person)?.resumeText || '', seen = new Map(), out = {}; let more = false, all = 0;
    for (const want of rules.titles) for (let page = 0; page < PAGES; page++) {
      const got = await this.search({ person: this.box.mark(person, 'search'), title: want.title, place: rules.place, miles: STEPS.find((each) => each >= rules.miles) ?? STEPS.at(-1), remote: rules.remote, pay: rules.pay, pay_unit: rules.pay_unit, exact: true, systems, applied: applied.slice(0, 1000), resume, page });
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
    const best = [...seen.values()].sort((a, b) => (b.job.pct ?? -1) - (a.job.pct ?? -1) || a.at - b.at);
    return { list: best.filter(({ no }) => !no).map(({ job }) => job), all: best.map(({ job }) => job), out, more };
  }
  async candidates(person, fresh = false) {
    const saved = this.rider(person)?.rules, rules = saved && this.rulesNow(person, saved), key = sha(rules), old = this.found.get(person);
    if (!rules) return [];
    if (!fresh && old?.key === key && this.now() - old.at < HOUR / 2 && old.list.length) return old.list;
    const { list, all } = await this.look(person, rules);
    this.found.set(person, { key, at: this.now(), list, all });
    return list;
  }
  same(person, { company, title }) { return this.box.mark(person, `same ${oneFirm(company)}|${flat(title)}`); }
  // -> a question: did they have this one, by us, by hand or as "closed"? 'out' | 'before' | 'twice' | ''
  known(person, but = '') {   // but: the pick that asks, which is no reason against itself
    const mark = (job) => this.box.mark(person, 'job ' + job.feed), rows = [...(this.rider(person)?.applied || []), ...this.queue.applied(person)], links = new Set(rows.map(({ url }) => link(url)).filter(Boolean)), sames = new Set(rows.filter(({ company, title }) => company && title).map((each) => this.same(person, each)));
    return (job) => this.get('select 1 from outs where person = ? and job in (?, ?)', person, mark(job), this.box.mark(person, 'link ' + link(job.url))) ? 'out' : this.get('select 1 from picks where person = ? and job = ? and free = 0 and id != ?', person, mark(job), but) || links.has(link(job.url)) ? 'before' : sames.has(this.same(person, job)) || this.get('select 1 from picks where person = ? and same = ? and free = 0 and id != ?', person, this.same(person, job), but) ? 'twice' : '';
  }

  // ---- the work, one small step per person and round ----
  async tick() {
    if (this.ticking) return; this.ticking = true;
    try {
      this.purge();
      for (const { person } of this.all("select person from riders where state = 'running' or person in (select person from picks where step in ('make','new','line')) order by turn_at, person")) {
        try { await this.turn(person); } catch (error) { this.error(error); this.run('update riders set next_at = ? where person = ?', this.now() + 15 * MINUTE, person); }   // the search or the disk has trouble: this one waits, the others go on
        this.run('update riders set turn_at = ? where person = ?', this.now(), person);
      }
    } finally { this.ticking = false; }
  }
  async turn(person) {
    const waits = this.waits(person), why = this.rider(person)?.state === 'running' && (!waits && this.barred(person) || !this.agreed(person) && 'words' || !this.rider(person).rules && 'rules');
    if (why) this.change(person, { state: 'paused', note: PAUSED[why] });   // it does not wake up by itself when the plan is back: they press "go on"
    await this.line(person, () => this.settle(person));
    if (!waits) await this.makes(person);
    if (waits) return;   // what stood in the line was stopped by that, and is free again for later. Nothing new is looked for or handed over
    const due = (tap = false) => {
      const rider = this.rider(person);
      return rider?.state === 'running' && rider.rules && this.agreed(person) && !this.queue.halted && this.open(person).length && this.kit(person) && (tap || rider.next_at <= this.now()) && this.used(person) + this.reserved(person) < rider.rules.most && this.tried(person) < TRIES(rider.rules.most)
        && !this.get("select 1 from picks where person = ? and step in ('new','line')", person) ? rider : null;   // one at a time: a pause then never has more than one to stop
    };
    // what they tapped goes first
    const tapped = () => due(true) && this.asks(person).find(({ reason, system }) => reason === 'yes' && this.open(person).includes(system));
    if (tapped()) await this.candidates(person);   // days may lie between the question and the tap: the posting is looked at once more
    if (tapped()) { await this.line(person, () => { this.renew(person); const pick = tapped(); if (!pick) return; this.step(() => { this.run("update picks set step = 'make', reason = '', at = ? where id = ?", this.now(), pick.id); this.run('update riders set next_at = ? where person = ?', this.now() + this.pace, person); }); const row = this.pick(this.get('select * from picks where id = ?', pick.id)); this.file(row, 'make', '', { tap: this.now() }); }); return this.makes(person); }
    // questions are asked also when today's ceiling is used up: they can answer in the evening, and it goes out the next day
    const curious = () => {
      const rider = this.rider(person);
      return rider?.state === 'running' && rider.rules && this.agreed(person) && !this.queue.halted && this.open(person).length && this.kit(person) && this.bar(person, rider.rules) > 0 && this.asks(person).length < ASKS && (this.asked.get(person) || 0) <= this.now() ? rider : null;
    };
    if (!due() && !curious()) return;
    await this.candidates(person);   // outside of the line: a slow search holds up nobody's pause
    const begun = await this.line(person, () => {
      const found = this.found.get(person), now = this.rider(person); if (!found || !now?.rules || found.key !== sha(this.rulesNow(person, now.rules)) || !this.agreed(person)) return;
      const known = this.known(person), open = this.open(person), bar = this.bar(person, now.rules), rules = this.rulesNow(person, now.rules), fine = (job) => open.includes(job.system) && !known(job) && !misses(rules, job, job.want), alone = (job) => goes(bar, job) && !silent(rules, job, job.want).length;
      this.renew(person);
      if (curious()) {
        let room = ASKS - this.asks(person).length;
        for (const job of found.list) if (room > 0 && !alone(job) && fine(job)) { this.note(person, job, now.rules, 'ask'); room--; }
        this.asked.set(person, this.now() + (room ? AGAIN : HOUR / 2));
      }
      if (!due()) return;
      while (found.list.length) {
        const job = found.list.shift(); if (!alone(job) || !fine(job)) continue;
        return this.note(person, job, now.rules, 'make');   // it waits for its own resume. On disk with its number before anybody hears of it
      }
      this.found.delete(person); this.run('update riders set next_at = ? where person = ?', this.now() + AGAIN, person);
    });
    if (begun) await this.makes(person);
  }

  // ---- a resume of its own for every job ----
  // One job, one order, for good: the row is on disk before the maker is called, its key is the posting, and nothing but "not taken" takes it away. So a crash, a second server, a pause or a new try find it there
  // state: 'asked', 'ready' (the resume is in it), 'sent' (or maybe sent) and 'used' (nobody needed it for a week): the resume is gone, the row stays
  posting(person, job) { return this.box.mark(person, 'order ' + link(job.url)); }
  order(person, job) { const row = this.get('select * from orders where person = ? and job = ?', person, this.posting(person, job)); return row ? { ...row, ...this.read(person, 'order|' + row.id, row.what) } : null; }
  write(person, id, state, what) { this.run('update orders set state = ?, what = ? where id = ? and person = ?', state, this.seal(person, 'order|' + id, what), id, person); }
  spent(person, job) { const order = this.order(person, job); if (order && order.state !== 'sent') this.write(person, order.id, 'sent', { feed: order.feed, base: order.base, form: order.form }); }
  base(kit) { return sha([kit.resume.base64, kit.resumeText]); }
  // the finished resume, only if it is this person's, for this job, and made from the resume they have now
  made(person, job) { const order = this.order(person, job), kit = this.kit(person); return order?.state === 'ready' && kit && order.doc.person === person && order.doc.id === order.id && order.doc.job === order.feed && order.base === this.base(kit) ? { ...order.doc, form: order.form } : null; }
  ordered(person) { const day = this.dayOf(person), today = day(this.now()); return this.all('select at from orders where person = ? and at > ?', person, this.now() - 2 * DAY).filter(({ at }) => day(at) === today).length; }
  // places of the day that are spoken for by jobs whose resume is on its way
  reserved(person) { return this.picks(person, 'make').filter(({ wait }) => !STUCK.includes(wait)).length; }
  // something new about one that waits. Nothing, when it was stopped or deleted meanwhile
  hold(person, id, more, step = 'make', reason = '') { this.step(() => { const row = this.get("select * from picks where id = ? and person = ? and step = 'make'", id, person), pick = row && this.pick(row); if (pick && (step !== 'make' || Object.keys(more).some((name) => JSON.stringify(more[name]) !== JSON.stringify(pick[name])))) this.file(pick, step, reason, more); }); }
  rest(id, ms) { this.rested.set(id, this.now() + ms); }
  // Everybody's form and resume at the same time, and never longer than a moment: what takes longer goes on by itself, and the next round looks again
  async makes(person) {
    const runs = this.picks(person, 'make').filter(({ id }) => !this.busy.has(id) && !(this.rested.get(id) > this.now())).map((pick) => { const { id } = pick, run = this.prepare(pick).catch((error) => { this.error(error); this.rest(id, 15 * MINUTE); }).finally(() => this.busy.delete(id)); this.busy.set(id, run); return run; });
    if (runs.length) { let clock; await Promise.race([Promise.all(runs), new Promise((done) => { clock = setTimeout(done, this.patience); })]); clearTimeout(clock); }
    if (this.picks(person, 'make').some((pick) => pick.at < this.now() - HOUR / 2 && this.made(person, pick.job))) await this.candidates(person).catch(this.error);   // it took a while: the posting is looked at once more
    return this.line(person, () => this.serve(person));
  }
  async prepare({ person, id, job, looks = 0 }) {
    const now = () => { const row = this.get("select * from picks where id = ? and person = ? and step = 'make'", id, person); return row && ['', 'full'].includes(this.refuses(row)) ? this.pick(row) : null; };
    const wait = (why, ms = 0) => { this.hold(person, id, { wait: why }); if (ms) this.rest(id, ms); };
    let pick = now(), order = this.order(person, job); if (!pick) return;
    if (!order) {
      if (!this.maker || !this.form) return wait('maker', 10 * MINUTE);
      if (this.ordered(person) >= this.maxDay) return wait('limit', 10 * MINUTE);   // before the company's page is opened for nothing
      if (!pick.form) {
        wait('form');
        const seen = await this.form({ id, person, url: job.url, system: job.system, still: () => !!now() });   // still: a stop also closes this page
        if (seen?.ok !== true) {
          const why = seen?.why, theirs = { refused: 'by-hand', check: 'check', account: 'account', code: 'code' };
          if (why === 'closed') return this.hold(person, id, {}, 'skipped', 'closed');
          if (Object.hasOwn(theirs, why)) return this.hold(person, id, { can: 'open' }, 'yours', theirs[why]);
          if (why === 'unread') { if (looks + 1 >= LOOKS) return this.hold(person, id, { can: 'open' }, 'yours', 'look'); this.hold(person, id, { looks: looks + 1 }); return this.rest(id, HOUR / 2); }
          return this.rest(id, MINUTE);   // no room for it right now. Nothing was opened
        }
        this.hold(person, id, { form: { letter: ['file', 'text'].includes(seen.letter) ? seen.letter : '', ask: text(seen.ask, 2000), max: Number.isInteger(seen.max) && seen.max > 0 ? seen.max : 0 } });
      }
      const ask = await this.line(person, () => this.place(person, id)); if (!ask) return;
      if (ask.wait) return wait(ask.wait, 10 * MINUTE);
      let said = null; try { said = await this.maker.order(ask); } catch (error) { this.error(error); }   // no answer: nobody knows if it arrived. So it counts as ordered, and we only look
      if (said?.ok === false) { this.run("delete from orders where id = ? and state = 'asked'", ask.id); return wait('maker', 10 * MINUTE); }
      order = this.order(person, job); if (!order) return;
    }
    if (order.state === 'sent') return this.hold(person, id, {}, 'skipped', 'before');
    if (order.state === 'asked') {
      const kit = this.kit(person); if (!kit) return;
      let said = null; try { said = await this.maker?.look({ id: order.id, person }); } catch (error) { this.error(error); }
      const { why, doc } = readMade(said, { id: order.id, person, job: order.feed, letter: letterOf(order.form), before: kit.resumeText, last: kit.profile.lastName });
      if (why) { const late = why === 'making' && order.at < this.now() - LATE; return wait(late ? 'late' : why, late || why !== 'making' ? 10 * MINUTE : 0); }
      this.step(() => { const still = this.order(person, job); if (still?.id === order.id && still.state === 'asked') this.write(person, order.id, 'ready', { feed: order.feed, base: order.base, form: order.form, doc }); });   // kept also when it was stopped meanwhile: it is made, and never ordered again
    }
    wait(this.made(person, job) ? 'turn' : 'old', 0);
  }
  // The order, on disk before the maker hears of it. -> what to ask for, { wait } or null. All of it in one step: two servers can't both do it, and a pause that came first wins
  place(person, id) {
    return this.step(() => {
      const row = this.get("select * from picks where id = ? and person = ? and step = 'make'", id, person), no = row ? this.refuses(row) : 'stopped', kit = this.kit(person);
      if (no || !kit) return no === 'full' ? { wait: 'full' } : null;
      const { job, form } = this.pick(row), key = this.posting(person, job); if (!form || this.get('select 1 from orders where person = ? and job = ?', person, key)) return null;
      if (this.ordered(person) >= this.maxDay) return { wait: 'limit' };
      const order = randomUUID(), what = { feed: job.feed, base: this.base(kit), form };
      if (this.run('insert or ignore into orders values (?, ?, ?, ?, ?, ?, ?)', order, person, key, this.same(person, job), 'asked', this.now(), this.seal(person, 'order|' + order, what)).changes !== 1) { this.file(this.pick(row), 'skipped', 'twice'); return null; }
      return { id: order, person, job: { id: job.feed, title: job.title, company: job.company, place: job.place, url: job.url }, resume: kit.resume, resumeText: kit.resumeText, letter: letterOf(form) };
    });
  }
  // One whose resume is ready goes to the line. Still one at a time, with the time between two of them, inside the day
  serve(person) {
    this.renew(person);
    for (const pick of this.picks(person, 'make').sort((a, b) => !!b.tap - !!a.tap)) {
      const { id, job, tap } = pick, row = this.get("select * from picks where id = ? and step = 'make'", id); if (!row || !this.order(person, job)?.doc) continue;
      const no = this.refuses(row); if (no && no !== 'full') continue;   // settle takes it out
      if (!this.made(person, job)) { this.hold(person, id, { wait: 'old' }); continue; }
      const had = this.known(person, id)(job); if (had) { this.file(pick, 'skipped', had === 'out' ? 'taken' : had); continue; }   // they applied there themselves meanwhile
      const last = this.get("select max(at) at from picks where person = ? and step not in ('ask','make')", person).at || 0, soon = !tap && last + this.pace > this.now();
      const mine = !no && !soon && this.step(() => !this.get("select 1 from picks where person = ? and step in ('new','line')", person) && this.run("update picks set step = 'new', at = ? where id = ? and step = 'make'", this.now(), id).changes === 1);
      if (mine) return this.hand({ ...pick, step: 'new' }, !!tap);
      this.hold(person, id, { wait: no || 'turn' });
    }
  }
  // what the posting says today about the ones that wait for a tap. The same for those that wait for their resume, but for the address: their order is filed under it. No longer theirs: the question goes away
  renew(person) {
    const all = new Map((this.found.get(person)?.all || []).map((job) => [job.feed, job])), { rules } = this.rider(person) || {}; if (!rules) return;
    for (const pick of this.picks(person, 'ask', 'make')) { const waits = pick.step === 'make', job = all.get(pick.job.feed); if (!job || JSON.stringify(job) === JSON.stringify(pick.job)) continue; if (waits) { this.file(pick, 'make', '', { job: { ...job, url: pick.job.url } }); continue; } if (this.gone(person, rules, { ...pick, job, tap: pick.reason === 'yes' })) this.run("delete from picks where id = ? and step = 'ask'", pick.id); else this.file(pick, 'ask', pick.reason, { job }); }
  }
  note(person, job, rules, step) {
    const id = randomUUID(), { version } = this.agreed(person), feed = this.box.mark(person, 'job ' + job.feed), same = this.same(person, job);
    const cut = this.all('select * from picks where person = ? and free = 1 and (job = ? or same = ?)', person, feed, same).some((row) => this.pick(row).cut) ? 1 : undefined;
    this.step(() => {
      this.run('delete from picks where person = ? and free = 1 and (job = ? or same = ?)', person, feed, same);
      this.run('insert into picks (id, person, job, same, system, step, at, what) values (?, ?, ?, ?, ?, ?, ?, ?)', id, person, feed, same, job.system, step, this.now(), this.seal(person, 'pick|' + id, { job, rules, version, cut }));
      if (step === 'make') this.run('update riders set next_at = ? where person = ?', this.now() + this.pace, person);
    });
    return this.pick(this.get('select * from picks where id = ?', id));
  }
  async hand(pick, tap = !!pick.tap) {
    const { person, id, job, rules } = pick, no = this.mayGo(person, id), kit = this.kit(person), yes = this.agreed(person);
    if (no || !kit) { if (pick.stop === undefined) pick.stop = no || 'stopped'; return this.halt(pick, 'stopped'); }   // it never reached the line
    const made = this.made(person, job); if (!made) return this.file(pick, 'make', '', { wait: 'old' });   // never the stored resume in its place
    const { form } = made, letter = made.letter && form.letter === 'file' ? { letter: made.letter } : {};
    const { facts, answers: saved, standing } = this.queue.kept(person), answers = made.letter && form.letter === 'text' ? [...saved.filter(({ ask }) => flat(ask) !== flat(form.ask)), { ask: form.ask, answer: made.letter.text }] : saved;
    const got = await this.queue.add(person, { id, url: job.url, title: job.title, company: job.company, profile: kit.profile, saved: kit.saved, country: kit.country, resume: made.resume, resumeText: made.resumeText, ...letter, answers, approvedAt: this.now(), ...(Number.isFinite(job.pct) ? { match: job.pct } : {}), show: { feed: job.feed, place: job.place }, consent: { kind: 'rules', words: yes.words, version: yes.version, rules, ...(pick.tap ? { tap: pick.tap } : {}) } }, { facts, limit: this.maxDay, standing, tz: this.zone(person) });
    const { reason } = got, drop = (wait) => { if (tap) this.run("update picks set step = 'ask', reason = 'yes' where id = ?", id); else this.run('delete from picks where id = ?', id); this.run('update riders set next_at = ? where person = ?', this.now() + wait, person); };
    if (got.ok || reason === 'busy') return this.file(pick, 'line');   // busy: the line has this number already, from before a crash
    if (/^(duplicate|twin)$/.test(reason)) return this.file(pick, 'skipped', 'before');
    if (/^(limit|daily)$/.test(reason)) return drop(HOUR);                              // their own presses used up the day
    if (/^(server-off|consent|off|review)$/.test(reason)) return drop(HOUR);            // a switch in the store is off. The job stays for later
    if (reason === 'never-apply') return this.file(pick, 'skipped', 'rules');
    if (reason === 'chrome-only') return this.file(pick, 'yours', 'by-hand', { can: 'open' });
    if (reason === 'resume') { this.file(pick, 'skipped', 'trouble'); this.change(person, { state: 'paused', note: 'Your resume or profile is missing something. Save it again, then go on.' }); return; }
    this.file(pick, 'skipped', reason === 'closed' ? 'closed' : 'trouble');
  }
  // What became of the ones in the line. Everything is read from there, nothing is remembered: after a crash the same round simply runs again. -> the one that is being submitted right now
  async settle(person) {
    let sending = null; const rider = this.rider(person);
    for (const { id, job, at, reason, rules } of this.asks(person)) if (!rider?.rules || at < this.now() - 7 * DAY || this.gone(person, rider.rules, { job, rules, tap: reason === 'yes' })) this.run("delete from picks where id = ? and step = 'ask'", id);   // too old, or the rules have moved on
    for (const pick of this.picks(person, 'make')) {   // still waits for its resume: nobody has anything of it yet, so it can simply go
      const no = this.refuses(pick);
      if (no && no !== 'full') { this.halt({ ...pick, stop: no }, 'stopped'); continue; }
      if (pick.at < this.now() - 7 * DAY) this.file(pick, 'yours', 'resume', { can: 'open' });
    }
    for (let round = 0; round < 2; round++) {
      const picks = this.picks(person, 'new', 'line', 'yours'); if (!picks.length) return null;
      const rows = new Map((await this.queue.list(person)).map((each) => [each.id, each])); let stopped = false; sending = null;
      for (const pick of picks) {
        if (!this.get('select 1 from picks where id = ?', pick.id)) continue;   // everything was deleted meanwhile
        const row = rows.get(pick.id);
        if (!row) { if (pick.step === 'new') await this.hand(pick); else if (pick.step === 'line') this.file(pick, 'skipped', 'taken');   // not there any more, and nobody can say if it was sent before that. So never again
          else if (pick.can === 'answer' && pick.ended_at < this.now() - 7 * DAY) this.file(pick, 'yours', pick.reason, { can: 'open' }); continue; }
        const [step, reason, can] = endOf(row);
        if (pick.step === 'yours') { if (step === 'sent' || step === 'unsure') this.file(pick, step, '', { proof: text(row.proof, 500) }); else if (step === 'yours' && (reason !== pick.reason || can !== pick.can)) this.file(pick, step, reason, { can }); continue; }   // they went on with it themselves. Their own Send is their own yes: mayGo is not asked for it
        if (reason === 'stopped') { this.halt(pick, reason); continue; }
        if (step === 'skipped' && CUT.includes(row.code)) { if (this.queue.how(person, pick.id).unsent) this.cut(pick, reason); else this.file(pick, 'unsure'); continue; }
        if (reason === 'full') { this.file(pick, 'skipped', reason, { free: true }); this.run('update riders set next_at = ? where person = ?', this.now() + HOUR, person); continue; }   // their own presses used up the day. The job stays for another one
        if (step) { this.file(pick, step, reason, { can, proof: step === 'sent' ? text(row.proof, 500) : '' }); continue; }
        if (pick.step === 'new') this.file(pick, 'line');
        const no = this.mayGo(person, pick.id);
        const code = row.code === 'emailed';   // turned down until a code comes: nothing is with the company, so it can still be stopped
        if (no && (row.step !== 'submit' || code)) { this.file(pick, 'line', '', { stop: no }); await this.queue.stop(person, pick.id); stopped = true; }
        else if (row.step === 'submit') {   // between its yes and the click the line can still take it back. After the click this changes nothing
          if (no && !pick.stop) { this.file(pick, 'line', '', { stop: no }); await this.queue.stop(person, pick.id); }
          sending = { id: pick.id, title: pick.job.title, company: pick.job.company };
        }
      }
      if (!stopped) break;
    }
    return sending;
  }
  purge() {
    if (this.now() - (this.purged || 0) < HOUR) return; this.purged = this.now();
    this.run("delete from picks where ended_at < ?", this.now() - KEEP); this.run('delete from consents where ended_at < ?', this.now() - KEEP); this.run('delete from orders where at < ?', this.now() - KEEP);
    for (const { person, id, what } of this.all("select * from orders where state = 'ready' and at < ?", this.now() - 8 * DAY)) { const { doc, ...rest } = this.read(person, 'order|' + id, what); this.write(person, id, 'used', rest); }   // nothing waits that long. The resume goes, the mark that it was ordered stays
    this.run('delete from accounts where at < ? and person not in (select person from riders)', this.now() - DAY);   // the door's answer about somebody who was deleted a moment before
  }
  begins(every = 20000) { this.clock = setInterval(() => this.tick().catch(this.error), every); this.clock.unref(); return this; }
  ends() { clearInterval(this.clock); }
}

const letterOf = (form) => form?.letter ? { as: form.letter, ...(form.max ? { max: form.max } : {}) } : null;

// a card of the line in our words: [step, reason, can], [] = still on its way
export function endOf(row) {
  const { state, code } = row, yours = (reason) => ['yours', reason, state === 'check' || row.canAgain ? 'answer' : 'open'];
  if (state === 'sent') return ['sent', ''];
  if (state === 'not confirmed') return ['unsure', ''];
  if (state === 'check') {
    if ((row.asks || []).some(({ ask }) => aboutThem(ask))) return yours('about-you');
    if (row.asks?.length) return yours('question');
    const why = String(row.consentStop || '');   // why nobody's look was not enough, in the words of apply-sends.mjs
    if (/^The form asks about your/.test(why)) return yours('about-you');
    if (/^One answer/.test(why)) return yours('question');
    if (/signature|agree/.test(why)) return yours('sign');
    return yours(row.agrees?.length || row.later?.length ? 'sign' : 'look');
  }
  if (code === 'emailed' && row.step === 'submit') return [];   // it stands at the code step. Autopilot types none: the line ends it, or a pause does
  if (['queued', 'filling', 'sending', 'checking', 'working'].includes(state)) return [];
  if (row.canAgain && !/code$/.test(code)) return yours('again');   // theirs to go on with, so it stays watched
  switch (code) {
    case 'question': return yours('question');
    case 'sign': return yours('sign');
    case 'signin': return yours('account');
    case 'code': case 'nocode': case 'emailed': case 'employer': return yours('code');
    case 'captcha': return yours('check');
    case 'chrome-only': case 'refused': return yours('by-hand');
    case 'honest': case 'review': case 'look': case 'once': case 'no-form': return yours('look');
    case 'duplicate': case 'twin': case 'company-limit': return ['skipped', 'before'];
    case 'closed-job': case 'gone': return ['skipped', 'closed'];
    case 'daily': case 'rules-day': return ['skipped', 'full'];
    case 'stopped': case 'rules-off': return ['skipped', 'stopped'];
    case 'off': case 'server-off': case 'held': case 'consent': return ['skipped', 'system'];
    default: return ['skipped', 'trouble'];
  }
}
function jobOf(raw, want) {
  const url = [raw?.apply_url, raw?.url].find((each) => /^https:/i.test(each) && link(each)), feed = String(raw?.id ?? ''), number = (value) => Number.isFinite(value) ? value : null, one = (value) => text(value, 40) || null;
  if (!url || !/^[\w-]{1,40}$/.test(feed) || !text(raw.title, 200) || !text(raw.company, 200)) return null;
  return { feed, title: text(raw.title, 200), company: text(raw.company, 200), place: text(raw.place, 100), remote: raw.remote === true, miles: number(raw.miles), pay_min: number(raw.pay_min), pay_max: number(raw.pay_max), pay_unit: one(raw.pay_unit), kind: one(raw.kind), shift: one(raw.shift), pct: number(raw.pct), system: text(raw.system, 40), url, want, ...(raw.step === undefined ? {} : { step: raw.step }) };
}
function readKit(raw, now) {
  const { profile, resume, resumeText, saved } = raw && typeof raw === 'object' ? raw : {}, plain = (value) => value && typeof value === 'object' && !Array.isArray(value);
  if (!plain(profile) || JSON.stringify(profile).length > 20000) return { field: 'profile' };
  if (!plain(resume) || !text(resume.name, 200) || typeof resume.base64 !== 'string' || !resume.base64 || resume.base64.length > 7e6) return { field: 'resume' };
  if (typeof resumeText !== 'string' || resumeText.trim().length < 50 || resumeText.length > 50000) return { field: 'resumeText' };
  if (saved !== undefined && !(plain(saved) && JSON.stringify(saved).length < 20000)) return { field: 'saved' };
  return { profile, resume: { name: text(resume.name, 200), type: text(resume.type, 100), base64: resume.base64 }, resumeText, ...(saved ? { saved } : {}), country: raw.country === 'US' ? 'US' : '', tz: isZone(raw.tz) ? raw.tz : '', at: now };
}
const readApplied = (raw) => Array.isArray(raw) && raw.length <= 10000 && raw.every((each) => each && typeof each === 'object') ? raw.map(({ url, company, title }) => ({ url: text(url, 2000), company: text(company, 200), title: text(title, 200) })) : { field: 'applied' };
