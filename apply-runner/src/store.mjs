import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';
import fs from 'node:fs';
import { truthIn, consentOf, laneOf, fresh, isOn, pressOf } from './apply-sends.mjs';
import { alone, covered, modeOf } from './modes.mjs';
import { WHY } from './rules-server.mjs';
import { KEEP, Replies } from './replies.mjs';
import { without } from './standing.mjs';
import { DAYS, dayOf, endOf } from './track.mjs';

// The queue and everything that is known about a job, on disk after every step. SQLite here; the same few steps fit Postgres (one row lock per take).
// In the clear: the system, the step, times, counts. Locked: names, links, answers, resume, proof (box.mjs).
const LEASE_MS = 30000;                              // a runner that says nothing for this long has lost its jobs
export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;      // what was sent and its proof, and a job that waits for the person
// The one rule for the emailed code: once a code has left us, or the person's own hand typed in the live view, the application is "maybe sent". Only the company's own words
// that the code was wrong open it again (codeRefused). codeOpen is the only thing that says "not sent", and takeBack, the only way to give up a claim, asks it. So a new code,
// start again, a restart, a second tab, the queue and whatever comes later can never send twice: while the claim is there, the database refuses a second Submit
export const codeOpen = (job) => job.code === 'code' && !!job.codeStep && !job.codeStep.trying && !job.codeStep.byHand;
// "/acme/jobs/1" and "/acme/jobs/2" are one company. An address without such a corner of its own stands for itself
const boardOf = (form) => { const parts = new URL(form).pathname.split('/').filter(Boolean); return parts.length > 1 ? '/' + parts[0].toLowerCase() : new URL(form).pathname; };
const INPUTS = ['tap', 'number', 'text', 'long'];
const SPOTS = ['questions', 'review', 'code', 'live'], LIVE = "('opening','filling','SUBMITTING')", DAY = 86400000, MOST_CUTS = 5;
export const ours = (error) => [5, 10, 13].includes(error?.errcode & 255);   // busy, disk trouble, disk full: our own problem, never the job's
const sha = (text) => createHash('sha256').update(text).digest('hex');

// What the company's field will hold: one of one line takes no line breaks, one of many has its own kind. What they approve has to be what goes out, or Send comes back to them for ever
const blank = (text) => !/[^\s\p{Cf}\u115f\u1160\u3164\uffa0]/u.test(text);   // spaces, and signs nobody can see: no answer
const asField = (kind, text) => blank(String(text ?? '')) ? '' : String(text).trim().replace(kind === 'text' ? /\s*[\r\n\u2028\u2029]+\s*/g : /\r\n?/g, kind === 'text' ? ' ' : '\n');
const ORDER = `(select count(*) from jobs b where b.person = j.person and b.step in ${LIVE} and b.wait = ''), (j.go is null), j.queued_at, j.rowid`, QUICK = 0.5, SLOW = 2;   // minutes for one application, measured on practice pages and the first real one

export class Store {
  constructor(file, box, engine, { switches = {}, modes = {}, now = Date.now, lease = LEASE_MS, stopFile = '', applyFile = '', laneFile = '', gaps = { company: 0, system: 0 }, perPerson = 1, rulesDaily = 3 } = {}) {
    Object.assign(this, { box, engine, now, lease, modes, stopFile, applyFile, laneFile, gaps, perPerson, rulesDaily, systems: switches });
    this.db = new DatabaseSync(file);
    this.db.exec(`pragma busy_timeout = 10000; pragma foreign_keys = on; pragma journal_mode = wal; pragma synchronous = full; pragma secure_delete = on;
      create table if not exists people (id text primary key, tz text not null default 'America/New_York', day_limit integer not null default 10, skip blob, link text, link_until integer, mode text not null default 'review');
      create table if not exists jobs (id text primary key, person text not null, system text not null, host text not null, step text not null, code text not null default '', wait text not null default '',
        wrapped blob not null, packet blob, state blob not null, tries integer not null default 0, runner text not null default '', lease integer not null default 0, live text not null default '', stop integer not null default 0,
        queued_at integer not null, ended_at integer, purge_at integer, go blob, copy blob);
      create index if not exists jobs_step on jobs (step, queued_at);
      create index if not exists jobs_person on jobs (person);
      create table if not exists claims (person text not null, key text not null, company text not null, at integer not null, by text not null, primary key (person, key));
      create table if not exists presses (job text primary key, person text not null, key text not null, at integer not null, got_at integer not null, words text not null, what blob not null, sent_at integer);
      create table if not exists shots (job text primary key references jobs (id) on delete cascade, what blob not null);
      create table if not exists kept (person text primary key, what blob not null);
      create table if not exists efforts (job text primary key, person text not null, system text not null, at integer not null, seconds integer not null default 0, taps integer not null default 0, ours integer not null default 0, stops text not null default '', outside text not null default '');
      create table if not exists tallies (day text not null, system text not null, ended text not null, why text not null, n integer not null, primary key (day, system, ended, why));
      create table if not exists switches (name text primary key, state text not null, why text not null, at integer not null);
      create table if not exists events (at integer not null, job text not null, what text not null);`);
    this.replies = new Replies(this);
    const own = new Set(this.all('select name from pragma_table_info(?)', 'jobs').map(({ name }) => name));   // board: the company's own corner of the system, as a mark. began: when its page was last asked for
    for (const each of ["board text not null default ''", 'began integer not null default 0', 'consent integer not null default 0', 'after integer not null default 0']) if (!own.has(each.split(' ')[0])) this.db.exec('alter table jobs add column ' + each);
    this.db.exec('create index if not exists jobs_board on jobs (board)');
    const has = new Set(this.all('select name from pragma_table_info(?)', 'efforts').map(({ name }) => name));   // records from before keep what they have
    for (const each of ["steps text not null default '[]'", "spots text not null default '{}'", "ended text not null default ''", "why text not null default ''", 'asked integer', 'known integer', 'checks integer not null default 0', 'cpu real not null default 0', 'mb integer not null default 0', 'kb integer not null default 0']) if (!has.has(each.split(' ')[0])) this.db.exec('alter table efforts add column ' + each);
    for (const [name, { server, why }] of Object.entries(switches)) {
      this.run('insert or ignore into switches values (?, ?, ?, ?)', name, server, why, now());
      if (server !== 'on') this.run("update switches set state = ?, why = ?, at = ? where name = ? and state = 'on'", server, why, now(), name);   // the file can always switch off. It never switches on what was switched off here
    }
  }
  run(sql, ...values) { return this.db.prepare(sql).run(...values); }
  get(sql, ...values) { return this.db.prepare(sql).get(...values); }
  all(sql, ...values) { return this.db.prepare(sql).all(...values); }
  // all of it or nothing, and nobody else writes in between
  step(work) {
    this.db.exec('begin immediate');
    try { const out = work(); this.db.exec('commit'); return out; } catch (error) { try { this.db.exec('rollback'); } catch (_) { /* a full disk has already done it */ } throw error; }
  }
  event(job, what) { this.run('insert into events values (?, ?, ?)', this.now(), job, what); }   // only ids, steps and codes, never words of a person or a page

  // The stop button for everything: while this file is there, no job is taken and nothing is sent. A file, so it also works when nothing else does
  get halted() { return !!this.stopFile && fs.existsSync(this.stopFile); }

  // Is a press on Apply enough to send? Off unless the owner's file says on (apply-sends.mjs)
  // the consent without Check and Send: on for these systems only
  lane(system) { return !!this.laneFile && laneOf(this.laneFile).includes(system); }
  get applySends() { return isOn(this.applyFile); }

  // ---- people ----
  person(id, { tz, limit, skip, mode } = {}) {
    this.run('insert or ignore into people (id) values (?)', id);
    if (tz) { new Intl.DateTimeFormat('en-US', { timeZone: tz }); this.run('update people set tz = ? where id = ?', tz, id); }
    if (limit) this.run('update people set day_limit = ? where id = ?', Math.max(1, Math.min(this.engine.HARD_DAILY, Math.floor(limit))), id);
    if (mode) this.setMode(id, mode);
    if (skip) this.run('update people set skip = ? where id = ?', this.box.seal(this.box.key('person', id), 'skip|' + id, skip), id);
  }
  setMode(id, mode) { if (modeOf(mode, this.modes) !== mode) return false; this.run('update people set mode = ? where id = ?', mode, id); return true; }
  mode(id) { return modeOf(this.get('select mode from people where id = ?', id)?.mode, this.modes); }
  // the link for the phone. Only its hash is kept, it ends after a day, and a new one ends the old one
  link(id) { const token = randomBytes(32).toString('base64url'); this.run('update people set link = ?, link_until = ? where id = ?', sha(token), this.now() + DAY, id); return token; }
  who(token) { return this.get('select id from people where link = ? and link_until > ?', sha(String(token)), this.now())?.id || ''; }
  // "Delete everything about me", also the list that keeps us from sending twice
  forget(id) {
    this.step(() => { for (const table of ['jobs', 'claims', 'presses', 'kept']) this.run(`delete from ${table} where person = ?`, id); this.fold('person = ?', this.box.mark(id, 'effort')); this.replies.forget(id); this.run('delete from people where id = ?', id); });
    this.db.exec('pragma wal_checkpoint(truncate)');
  }

  // ---- jobs ----
  switchOf(system, host) { return this.get('select state, why from switches where name = ?', 'host:' + this.box.mark('', host)) || this.get('select state, why from switches where name = ?', system) || { state: 'off', why: '' }; }
  open() { return this.all("select name from switches where state = 'on' and name not like 'host:%'").map(({ name }) => name); }
  setSwitch(name, state, why) { this.run('insert into switches values (?, ?, ?, ?) on conflict (name) do update set state = excluded.state, why = excluded.why, at = excluded.at', name, state, why, this.now()); }
  // raw: the application as the dashboard hands it to the extension (HANDOVER-DASHBOARD.md), with "approvedAt" and the standing answers in "facts"
  async add(person, raw, { facts = {}, limit = 0, standing = false, own = false, after = 0, read = 0 } = {}) {
    const packet = this.engine.packetOf(raw);
    if (packet.reason) return { ok: false, reason: packet.reason };
    if (!(raw.approvedAt > this.now() - DAY && raw.approvedAt <= this.now() + 60000)) return { ok: false, reason: 'approval' };
    if (this.never(person, facts, packet.company, raw.url || packet.site.url)) return { ok: false, reason: 'never-apply' };
    const site = { ...packet.site }, { state } = this.switchOf(site.id, site.host);
    if (state !== 'on') return { ok: false, reason: state === 'chrome' ? 'chrome-only' : 'server-off' };
    const { key, wrapped } = this.box.newJob(person, packet.id);
    const job = { id: packet.id, title: packet.title, company: packet.company, site, step: 'queued', code: '', tries: 0, limit, approved: await this.engine.approvalOf(packet, Math.max(raw.approvedAt, after)),   // kept for their next day: the day their yes lasts begins there
     
      ...(Number.isFinite(raw.match) ? { match: raw.match } : {}), ...Object.fromEntries([['pay', raw.pay ?? raw.show?.pay], ['place', raw.show?.place]].filter(([, text]) => typeof text === 'string' && text.trim()).map(([name, text]) => [name, text.trim().slice(0, 100)])) };
    // A press made while the switch is off was made under other words, whatever it says. It does not wake up later
    const { press, reason = '' } = this.applySends ? pressOf(raw, this.now()) : { reason: 'off' };
    if (press) job.press = press;
    const consent = raw.consent ? consentOf(raw.consent, { company: job.company, own }) : null;
    if (raw.consent && !consent) return { ok: false, reason: 'fields' };
    if (consent && !this.lane(site.id)) return { ok: false, reason: 'off' };
    if (consent) { job.consent = { kind: consent.kind, version: consent.version, at: this.now(), truth: truthIn(consent) }; }
    if (read) job.read = read;   // when their settings were read for it
    if (/^[\w-]{1,40}$/.test(String(raw.show?.feed ?? ''))) job.feed = raw.show.feed;
    delete packet.site;
    try {
      this.step(() => {
      if (press) this.run('insert into presses values (?, ?, ?, ?, ?, ?, ?, null)', packet.id, person, this.keyOf(person, job), press.at, this.now(), press.words, this.box.seal(this.box.key('press', person), 'press|' + packet.id, { title: job.title, company: job.company, url: raw.url }));
      if (consent && !press) this.run('insert into presses values (?, ?, ?, ?, ?, ?, ?, null)', packet.id, person, this.keyOf(person, job), job.consent.at, this.now(), consent.words, this.box.seal(this.box.key('press', person), 'press|' + packet.id, { title: job.title, company: job.company, url: raw.url, consent }));
      this.run('insert into jobs (id, person, system, host, step, wrapped, packet, state, queued_at, board, consent, after) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', packet.id, person, site.id, this.box.mark('', site.host), 'queued', wrapped,
        this.box.seal(key, 'packet|' + packet.id, { ...packet, facts, ...(standing ? { standing } : {}) }), this.box.seal(key, 'state|' + packet.id, job), this.now(), this.box.mark('', site.host + boardOf(site.form)), consent ? 1 : 0, after);
      this.track({ id: packet.id, person, system: site.id }, 'queued');
      });
    } catch (error) { if (/UNIQUE/.test(error.message)) return { ok: false, reason: 'busy' }; throw error; }
    return { ok: true, id: packet.id, applies: !!press, ...(reason ? { applyReason: reason } : {}) };
  }
  // The companies they never want to apply to, from their setup or their account. Looked at before anything is opened, and rather one too many:
  // "Harbor" also stops "Harbor Foods LLC" and harborfoods' own page, because an employer that hears of a job hunt can't be made to forget it
  never(person, facts, company, url) {
    const row = this.get('select skip from people where id = ?', person), skip = row?.skip ? this.box.open(this.box.key('person', person), 'skip|' + person, row.skip) : [];
    const words = (text) => String(text || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f'\u2019]/g, '').replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const bare = (text) => words(text).replace(/^the /, '').replace(/( (inc|incorporated|llc|ltd|limited|corp|corporation|co|company|plc|lp|llp))+$/, '');
    const here = bare(company), parts = String(url || '').toLowerCase().split(/[^a-z0-9]+/);
    return [...skip, ...(Array.isArray(facts?.neverApply) ? facts.neverApply : [])].map(bare).filter(Boolean).some((name) => ` ${here} `.includes(` ${name} `) || !!here && here.length > 3 && ` ${name} `.includes(` ${here} `) || name.length > 3 && parts.some((part) => part === name.replace(/ /g, '')));
  }
  keyOf(person, job) { return this.engine.keyOf({ system: job.site.id, jobKey: this.box.mark(person, job.site.key), place: this.engine.placeOf(job.site) && this.box.mark(person, this.engine.placeOf(job.site)) }); }
  // who pressed Apply, when, on which job and under which words. Kept as long as the list of sent jobs
  pressed(id, person) { const row = this.get('select * from presses where job = ? and person = ?', id, person); return row && { who: row.person, at: row.at, got: row.got_at, words: row.words, sent: row.sent_at, ...this.box.open(this.box.key('press', person), 'press|' + id, row.what) }; }
  read(row) {   // -> { row, key, job, packet() }
    const key = this.box.jobKey(row.person, row.id, row.wrapped);
    return { row, key, job: this.box.open(key, 'state|' + row.id, row.state), packet: () => row.packet && this.box.open(key, 'packet|' + row.id, row.packet) };
  }
  one(id, person) { const row = this.get('select * from jobs where id = ?' + (person === undefined ? '' : ' and person = ?'), ...(person === undefined ? [id] : [id, person])); return row ? this.read(row) : null; }

  // ---- the line ----
  // One job for this runner. Two runners can ask at the same moment: the write lock lets one of them look first.
  // In the order of the presses, but whoever has less running goes first, so that ten jobs of one person never keep another person waiting. Never two at once at one company,
  // no more than perHost at once at one system, and a little time between two pages of the same company or system. A job somebody pressed Send on goes before one that is still to be filled in
  take(runner, perHost = 2) {
    if (this.halted) return null;
    return this.step(() => {
      const now = this.now(), row = this.get(`select j.id from jobs j where ${this.free} order by ${ORDER} limit 1`, ...this.pace(now, perHost));
      if (!row) return null;
      // A name of its own for every take. A runner that slept through its time, and even took the same job again since, can't write with the old one
      const owner = `${runner}:${randomBytes(8).toString('hex')}`;
      this.run("update jobs set step = 'opening', runner = ?, lease = ?, wait = '', live = '', began = ? where id = ?", owner, now + this.lease, now, row.id);
      this.event(row.id, 'opening'); this.track(this.get('select id, person, system from jobs where id = ?', row.id), 'opening');
      return Object.assign(this.one(row.id), { owner });
    });
  }
  // what may start now. The four numbers come from pace()
  // a page "asked for" in the future is a clock that was wrong and has been put right: it holds nobody up
  get free() { const soon = Math.round(this.now()) + 60000; return `j.step = 'queued' and j.stop = 0 and j.after <= ?
        and (select count(*) from jobs b where b.person = j.person and b.step in ${LIVE} and b.wait = '') < ${+this.perPerson || 1}
        and not exists (select 1 from jobs b where ${this.gaps.company ? "b.board != ''" : '0'} and b.board = j.board and b.id != j.id and (b.step in ${LIVE} or b.live != '' or b.began > ? and b.began <= ${soon}))
        and (select count(*) from jobs b where b.host = j.host and b.step in ${LIVE} and b.wait = '') < ?
        and not exists (select 1 from jobs b where b.host = j.host and b.id != j.id and b.began > ? and b.began <= ${soon})`; }
  pace(now, perHost) { return [now, now - this.gaps.company, perHost, now - this.gaps.system]; }
  // Where a job stands and about how long it takes, in whole minutes. Honest means wide: from "everybody before it is quick" to "everybody is slow"
  place(person, id, slots = 1) {
    const all = this.all(`select j.id, j.board from jobs j where j.step = 'queued' and j.stop = 0 and j.after <= ? order by ${ORDER}`, this.now()), at = all.findIndex((each) => each.id === id);
    if (at < 0) return null;
    const mine = all[at], running = this.get(`select count(*) n from jobs where step in ${LIVE} and wait = ''`).n, company = !!this.gaps.company && !!mine.board && !!this.get(`select 1 from jobs where board = ? and id != ? and (step in ${LIVE} or live != '')`, mine.board, id);
    const before = Math.max(0, at + running - slots + 1);
    return { line: at + 1, waits: company ? 'company' : 'turn', waitFrom: Math.floor(before / slots * QUICK), waitTo: Math.max(1, Math.ceil(before / slots * SLOW) + (company ? 2 : 0)) };
  }
  // ---- the day ----  It is the person's own, in their time zone. What they sent by hand themselves does not count
  dayOf(person, at = this.now()) { const { tz } = this.get('select tz from people where id = ?', person) || { tz: 'America/Chicago' }; return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(at); }
  usedToday(person, by = '') { const now = this.dayOf(person); return this.all("select at, by from claims where person = ? and at > ? and by != 'person'", person, this.now() - 2 * DAY).filter((each) => (!by || each.by === by) && this.dayOf(person, each.at) === now).length; }
  // when their next day begins
  nextDay(person) { const now = this.dayOf(person); let low = this.now(), high = low + 26 * 3600000; while (high - low > 1) { const mid = (low + high) / 2; if (this.dayOf(person, mid) === now) low = mid; else high = mid; } return Math.floor(high / 1000) * 1000; }
  // everything is said and done, but it goes out on their next day: they chose that
  later(person, id, at) {
    const held = this.one(id, person); if (held?.row.step !== 'queued') return false;
    held.job.approved.at = Math.max(held.job.approved.at, at);   // the day their yes lasts begins there
    return this.run("update jobs set after = ?, state = ? where person = ? and id = ? and step = 'queued'", at, this.box.seal(held.key, 'state|' + id, held.job), person, id).changes === 1;
  }
  waiting(person) { return this.get("select count(*) n from jobs where person = ? and step = 'queued'", person).n; }
  beat(all) { return all.filter(({ job, owner }) => this.run('update jobs set lease = ? where id = ? and runner = ? and lease > ?', this.now() + this.lease, job.id, owner, this.now()).changes === 1); }
  // Every step goes through here. A runner that lost the job writes nothing any more. Answers and the resume are gone the moment nobody needs them
  write(runner, held, { wait = '', live = '', free = false } = {}) {
    const { job, key } = held, over = this.engine.DONE.has(job.step);
    const done = this.run(`update jobs set step = ?, code = ?, wait = ?, live = ?, tries = ?, state = ?, packet = case when ? then null else packet end, go = case when ? then null else go end, ended_at = ?, purge_at = ?, runner = case when ? then '' else runner end
      where id = ? and runner = ? and lease > ?`, job.step, job.code || '', wait, live, job.tries || 0, this.box.seal(key, 'state|' + job.id, job), over && !wait ? 1 : 0, over && !wait || wait === 'review' ? 1 : 0, over ? this.now() : null, over ? this.now() + KEEP_MS : null,
      over && !live || free ? 1 : 0, job.id, held.owner || runner, this.now());
    if (done.changes !== 1) throw new Error('lost');
    if (held.copy && !held.copied) { this.run('update jobs set copy = ? where id = ?', this.box.seal(key, 'copy|' + job.id, held.copy), job.id); held.copied = !this.db.isTransaction; }
    this.event(job.id, [job.step, job.code, wait].filter(Boolean).join(' '));
    if (job.step === 'sent') try { this.replies.add(held.row.person, { id: job.id, title: job.title, company: job.company, place: job.place, sentAt: this.now() }, 'server'); } catch (_) { /* the application is sent, whatever happens to the question about it */ }
    this.track(held.row, [job.step, job.code].filter(Boolean).join(':'), { ended: endOf(job.step, job.code, !!job.fileOut), why: over ? job.code || '' : '', check: live !== '' && /^(captcha|signin|code|employer)$/.test(job.code), card: wait === 'review' ? job.card : null });
  }
  // what the person settled once: their answers, their choices, their standing yes
  kept(person) { const row = this.get('select what from kept where person = ?', person); return row ? this.box.open(this.box.key('person', person), 'kept|' + person, row.what) : {}; }
  keep(person, what) { this.run('insert or replace into kept values (?, ?)', person, this.box.seal(this.box.key('person', person), 'kept|' + person, what)); }
  // How much of a person's time one application took, how much of ours, where it stopped and which names the page asked for. No words, no name, no address
  effort(person, id, { seconds = 0, taps = 0, ours: mine = 0, stop = '', outside = null, cpu = 0, mb = 0, kb = 0, spot = '', input = '' } = {}) {
    const row = this.get('select system from jobs where id = ? and person = ?', id, person), whole = (value) => Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
    if (!row) return;
    const job = this.record({ id, person, system: row.system });
    if (cpu || mb || kb) this.run('update efforts set cpu = cpu + ?, mb = max(mb, ?), kb = kb + ? where job = ?', Math.max(0, +cpu || 0), whole(mb), whole(kb), job);
    this.run("update efforts set seconds = seconds + ?, taps = taps + ?, ours = ours + ?, stops = substr(trim(stops || ' ' || ?), 1, 400) where job = ?", whole(seconds), whole(taps), whole(mine), stop, job);
    if (SPOTS.includes(spot) && (whole(taps) || whole(seconds))) { const spots = JSON.parse(this.get('select spots from efforts where job = ?', job).spots), one = spots[spot] || [0, 0]; spots[spot] = [one[0] + whole(taps), one[1] + whole(seconds)]; this.run('update efforts set spots = ? where job = ?', JSON.stringify(spots), job); }   // where the person's taps and seconds went: { live: [taps, seconds] }
    if (INPUTS.includes(input)) { const spots = JSON.parse(this.get('select spots from efforts where job = ?', job).spots), one = spots['in ' + input] || [0, 0, 0]; spots['in ' + input] = [one[0] + whole(taps), one[1] + Math.round((Number(seconds) || 0) * 10) / 10, one[2] + 1]; this.run('update efforts set spots = ? where job = ?', JSON.stringify(spots), job); }   // one answered question: how long that kind takes. [taps, seconds, questions], never the text
    if (outside) { let all; try { all = Object.entries({ ...JSON.parse(this.get('select outside from efforts where job = ?', job).outside || '{}'), ...outside }); } catch (_) { all = Object.entries(outside); } while (JSON.stringify(Object.fromEntries(all)).length > 3000) all.pop(); this.run('update efforts set outside = ? where job = ?', JSON.stringify(Object.fromEntries(all)), job); }   // the look and the Send are two openings of the page: both count
  }
  // ---- the record of one application (track.mjs): steps and seconds, how it ended, how much was asked. Nothing here may stop an application ----
  record({ id, person, system }) {
    const job = this.box.mark(person, 'effort|' + id);
    this.run('insert or ignore into efforts (job, person, system, at) values (?, ?, ?, ?)', job, this.box.mark(person, 'effort'), system, this.now());
    return job;
  }
  track(row, step, { ended, why = '', check = false, card = null } = {}) {
    try {
      const job = this.record(row), old = this.get('select at, steps from efforts where job = ?', job), steps = JSON.parse(old.steps);
      if (steps.at(-1)?.[0] !== step && steps.length < 60) { steps.push([step, Math.round((this.now() - old.at) / 100) / 10]); if (check) this.run('update efforts set checks = checks + 1 where job = ?', job); }
      this.run('update efforts set steps = ? where job = ?', JSON.stringify(steps), job);
      if (ended !== undefined) this.run('update efforts set ended = ?, why = ? where job = ?', ended, why, job);
      if (card) this.run('update efforts set asked = ?, known = ? where job = ? and asked is null', card.asks.length + card.agreements.filter(({ standing }) => !standing).length + (card.stops || []).length, card.plan.length, job);   // the first card: what we did not know, and what we did
    } catch (_) { /* a number less */ }
  }
  // a record that goes leaves a bare count: the day, the system, how it ended. One without steps is from before we kept them: nobody knows how it ended, so it counts as nothing
  fold(where, ...values) {
    for (const { at, system, ended, why } of this.all('select at, system, ended, why from efforts where steps != \'[]\' and ' + where, ...values)) this.run('insert into tallies values (?, ?, ?, ?, 1) on conflict (day, system, ended, why) do update set n = n + 1', dayOf(at), system, ended || 'waiting', why);
    return this.run('delete from efforts where ' + where, ...values).changes;
  }
  // how the filled-in form looked, for the person. Locked like the rest, and gone with the job
  shot({ job, key }, picture) { this.run('insert or replace into shots values (?, ?)', job.id, this.box.seal(key, 'shot|' + job.id, picture)); }
  shotOf(id, person) { const held = this.one(id, person), row = held && this.get('select what from shots where job = ?', id); return row ? this.box.open(held.key, 'shot|' + id, row.what, true) : null; }
  back(runner, held) { if (this.get('select stop from jobs where id = ?', held.job.id)?.stop) return this.halt(runner, held); held.job.step = 'queued'; this.write(runner, held, { free: true }); }
  // stopped, or its consent taken back, while nobody had its page open: it ends here. Back in the line it would stand there for ever, because nobody takes a stopped one
  halt(runner, held) { const { more, wait } = this.whyStop(held); this.engine.finish(held.job, 'needs', 'stopped', more); this.write(runner, held, { wait }); }
  // Stop is one thing, "ask me first" another: the second keeps the answers, and one press fills it in for a look (restart)
  whyStop({ job, row }) {
    const now = this.get('select go, consent from jobs where id = ?', row.id), off = !!job.consent && !!now && !now.go && (now.consent !== 1 ? 'askfirst' : job.consent.kind !== 'rules' && !this.lane(job.site.id) ? 'laneoff' : '');
    if (off === 'laneoff') this.run('update jobs set consent = 2 where id = ?', row.id);   // we tell them that they look first. That holds, also when our switch comes on again
    return off ? { more: { why: WHY[off] }, wait: 'again' } : { more: undefined, wait: '' };
  }

  // ---- the gate: the extension's own decide(), with this person's list, inside one step. The claim and SUBMITTING are on disk together, or neither ----
  // applies: the runner looked at the whole form a moment ago and found nothing that is the person's (apply-sends.mjs). The press itself is checked here
  async claim(held, message, versions, applies = false) {
    const { engine, box } = this, { job, row } = held, packet = this.one(job.id)?.packet();
    if (!packet) return { ok: false, reason: 'approval' };
    const asked = await engine.question(job, packet, message, engine.placeOf(job.site), versions), mark = (text) => text && box.mark(row.person, text);
    const ask = { ...asked, jobKey: mark(asked.jobKey), place: mark(asked.place), company: mark(engine.flat(asked.company)) };
    return this.step(() => {
      const now = this.now(), mine = this.get("select stop, go, consent from jobs where id = ? and runner = ? and lease > ? and step = 'filling'", job.id, held.owner, now);
      if (!mine) return { ok: false, reason: 'lost' };
      if (this.halted) return { ok: false, reason: 'off' };
      const { state } = this.switchOf(job.site.id, job.site.host), person = this.get('select * from people where id = ?', row.person);
      if (state !== 'on') return { ok: false, reason: state === 'chrome' ? 'chrome-only' : 'server-off' };
      const skip = person.skip ? box.open(box.key('person', row.person), 'skip|' + row.person, person.skip) : [];
      const day = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: person.tz }).format(at);
      const claims = this.all('select key, company, at, by from claims where person = ?', row.person).map((each) => ({ ...each, v: 2 }));
      const reason = engine.decide({ claims, limit: person.day_limit, switches: { companies: skip.map((name) => mark(engine.flat(name))) } }, { state: mine.stop ? 'stopped' : 'running', limit: job.limit }, job, ask, now, (a, b) => day(a) === day(b));
      if (reason) return { ok: false, reason };
      const no = this.permit(held);
      if (no) return { ok: false, reason: no };   // the consent, and Autopilot, once more at the last moment
      // nobody pressed Send, but there is a consent for this one, it still holds, and the runner found nothing on the form that is the person's
      const lane = !mine.go && mine.consent === 1 && job.consent && this.lane(job.site.id), noted = lane && this.get('select 1 from presses where job = ? and person = ? and key = ? and at = ? and sent_at is null', job.id, row.person, this.keyOf(row.person, job), job.consent.at);
      if (!(applies && noted) && !covered(mine.go && box.open(held.key, 'go|' + job.id, mine.go), [...(job.earlier || []), ...message.plan]) && (job.consent?.kind === 'rules' || !alone(modeOf(person.mode, this.modes), job.match))   // what Autopilot brought goes out by Autopilot's yes or by the person's own Send, never by the mode of the dashboard
        && !(applies && !mine.go && this.applySends && fresh(job.press, now) && this.get('select 1 from presses where job = ? and person = ? and key = ? and at = ? and sent_at is null', job.id, row.person, this.keyOf(row.person, job), job.press.at))) return { ok: false, reason: 'review' };
      this.run('insert into claims values (?, ?, ?, ?, ?)', row.person, engine.keyOf(ask), ask.company, now, lane && job.consent.kind === 'rules' ? 'rules' : 'runner'); job.claimedAt = now;   // the primary key is the last word: a second one is refused by the database itself
      engine.submitting(job, message);
      this.run('update presses set sent_at = ? where job = ?', now, job.id);
      this.write('', held);
      return { ok: true, token: randomBytes(16).toString('hex'), expiresAt: now + engine.TOKEN_MS };
    });
  }
  // The consent as it stands this second: it may have been taken back since the job was read
  holds({ job, row }) { return !!job.consent && this.get('select consent from jobs where id = ?', row.id)?.consent === 1 && this.lane(job.site.id); }
  // May the resume go to the company's page? After their Send, or while the consent holds. Never on a consent that is gone
  fileMay(held, packet) { return packet?.give === true || this.holds(held); }
  // Autopilot's own jobs, asked before their page is opened and again before Submit. Nobody there to ask is a no
  rulesNo({ job, row }) { return this.pilotNo(row, job) ? 'rules-off' : this.usedToday(row.person, 'rules') >= this.rulesDaily ? 'rules-day' : ''; }
  // only a clear '' is a yes. One that can't answer right now is a no
  pilotNo(row, job) { try { return !this.mayGo || this.mayGo(row.person, job.id) !== ''; } catch (_) { return true; } }
  // May this one go on, as things stand this second? '' = yes. Asked before the company's page is opened, before anything of the person is handed to it, every second while it is open,
  // and by claim() right before Submit. Without a consent, or after their Send, only Stop counts: they pressed Apply to get a look at it, or they have had it
  permit(held) {
    const { job, row } = held, now = this.get('select stop, go, consent from jobs where id = ?', row.id);
    if (!now || now.stop) return 'stopped';
    if (now.go || !job.consent) return '';
    if (now.consent !== 1) return 'stopped';
    if (!this.lane(job.site.id)) return job.consent.kind === 'rules' ? 'rules-off' : 'stopped';
    return job.consent.kind === 'rules' ? this.rulesNo(held) : '';
  }
  // A job that goes out without another look is not even opened when the gate would say no at its end: their day is full, twice at that company, a yes from days ago. The gate asks all of it again
  early({ job, row }) {
    if (!row.go && !job.consent) return '';
    const { engine, box } = this, person = this.get('select * from people where id = ?', row.person), mark = (text) => text && box.mark(row.person, text), skip = person.skip ? box.open(box.key('person', row.person), 'skip|' + row.person, person.skip) : [];
    const ask = { system: job.site.id, jobKey: mark(job.site.key), place: mark(engine.placeOf(job.site)), company: mark(engine.flat(job.company)), answers: job.approved?.answers, resume: job.approved?.resume }, claims = this.all('select key, company, at, by from claims where person = ?', row.person).map((each) => ({ ...each, v: 2 }));
    return engine.decide({ claims, limit: person.day_limit, switches: { companies: skip.map((name) => mark(engine.flat(name))) } }, { state: 'running', limit: job.limit }, job, ask, this.now(), (a, b) => this.dayOf(row.person, a) === this.dayOf(row.person, b));
  }
  // what goes to the filler: never a private answer they have emptied since they pressed Apply or Send
  unfilled({ row, key, job }, packet) { const go = row.go && this.box.open(key, 'go|' + row.id, row.go); return without(packet, this.kept(row.person), go ? go.at : Math.min(job.read || row.queued_at, row.queued_at)); }
  // Stop, in the moment between the yes and the click. Nobody has pressed anything yet, so the yes is taken back as if it had never been
  cancel(held) {
    const { job, row } = held;
    return this.step(() => {
      const now = this.get("select stop, go, consent from jobs where id = ? and runner = ? and step = 'SUBMITTING'", job.id, held.owner);
      const off = !!now && !now.go && job.consent?.kind === 'rules' && (now.consent !== 1 || !this.lane(job.site.id) || this.pilotNo(row, job));   // the plan, the account, our switch: they set no "stop", so they are asked about once more
      if (!now || !now.stop && !this.halted && !off) return '';
      this.run("delete from claims where person = ? and key = ? and at = ? and by in ('runner', 'rules')", row.person, this.keyOf(row.person, job), job.claimedAt);
      this.run('update presses set sent_at = null where job = ?', job.id);
      this.run('update jobs set copy = null where id = ?', job.id);
      held.copy = null; held.copied = false;
      Object.assign(job, { step: 'filling', clickedAt: 0 }); delete job.plan;
      this.write('', held);
      return now.stop ? 'stopped' : off ? 'rules-off' : 'off';
    });
  }
  // everything that went out, for the person: every answer and every file. It goes with the job after 7 days
  copyOf(id, person) { const held = this.one(id, person); return held?.row.copy ? this.box.open(held.key, 'copy|' + id, held.row.copy) : null; }
  // Sent before, by any way we know of? Asked before the page is even opened: on some forms a "Next" already sends, and no gate stands in front of that
  known({ job, row }) {
    const { engine, box } = this, mark = (text) => text && box.mark(row.person, text);
    return !!this.get('select 1 from claims where person = ? and key = ?', row.person, engine.keyOf({ system: job.site.id, jobKey: mark(job.site.key), place: mark(engine.placeOf(job.site)) }));
  }
  // The same job under another id, with its page open right now and waiting for the person. Its "Next" may already have sent it, or may still do so, and no gate stands there
  twin({ job, row }) {
    const same = ({ job: other }) => other.site.id === job.site.id && other.site.key === job.site.key && this.engine.placeOf(other.site) === this.engine.placeOf(job.site);
    return this.all(`select * from jobs where person = ? and system = ? and id != ? and step in ${LIVE}`, row.person, row.system, row.id).some((each) => same(this.read(each)));
  }
  // sent by the person's own hand in the live view, or by a "Next" that sent
  note(held, by) {
    const { engine, box } = this, { job, row } = held, mark = (text) => text && box.mark(row.person, text);
    const ask = { system: job.site.id, jobKey: mark(job.site.key), place: mark(engine.placeOf(job.site)) };
    this.run('insert or ignore into claims values (?, ?, ?, ?, ?)', row.person, engine.keyOf(ask), mark(engine.flat(job.company)), this.now(), by);
  }

  // May this job start over from an empty form? Not when a "Next" was pressed and nothing after it showed that the form goes on: that "Next" may have sent it.
  // And after any "Next" only on systems where somebody has seen that none of them sends ("restart" in switches.json)
  mayRestart(job) { return !job.turning && (!job.nexted || this.systems[job.site.id]?.restart === true); }

  // a system that is filled in and never sent on: its file ends on the last page (endsHere), so no "Next" of it can have sent anything
  onlyFills(job) { return !!this.engine.SITES.find((each) => each.id === job.site.id)?.endsHere; }

  // ---- after a crash ----
  // A job that said SUBMITTING is never opened again. Everything before that starts over from an empty form, twice at most
  recover() {
    return this.step(() => {
      const lost = this.all(`select * from jobs where (step in ${LIVE} or live != '') and lease < ?`, this.now());
      for (const row of lost) {
        const held = this.read(row), { job } = held, runner = 'recover';
        this.run('update jobs set runner = ?, lease = ? where id = ?', runner, this.now() + this.lease, row.id);
        if (row.step === 'SUBMITTING' && this.takeBack(held)) { this.engine.finish(job, 'needs', 'nocode', { why: WHY.nocode }); this.write(runner, held, { wait: 'again' }); }   // it waited for the emailed code, and none ever went in
        else if (row.step === 'SUBMITTING') { this.engine.finish(job, 'unconfirmed', 'cut'); this.write(runner, held); this.holdBack(held); }
        else if (this.engine.DONE.has(row.step)) { this.run("update jobs set live = '', runner = '' where id = ?", row.id); this.event(row.id, 'live view gone'); }
        else if (!this.mayRestart(job) && this.onlyFills(job)) { this.engine.finish(job, 'needs', 'stuck', { why: WHY.stuck }); this.write(runner, held); }
        else if (!this.mayRestart(job)) { this.note(held, 'next'); this.engine.finish(job, 'unconfirmed', 'turned', { why: WHY.turned }); this.write(runner, held); this.holdBack(held); }
        else if (row.wait === 'review' && !row.go) { this.engine.finish(job, 'needs', 'review', { why: WHY.review }); this.write(runner, held, { wait: 'review' }); }
        else if (row.wait === 'live') { this.engine.finish(job, 'needs', row.code || job.code); this.write(runner, held, { wait: 'live' }); }   // it waited for the person. It still does
        else if (row.stop) this.halt(runner, held);   // stopped, and then the runner died
        // The runner died, not the page. That is no try of this job's, but one that takes a runner down every time has to end
        else if ((job.cuts = (job.cuts || 0) + 1) > MOST_CUTS) { this.engine.finish(job, 'needs', 'stuck'); this.write(runner, held); }
        else { job.tries = Math.max(0, (job.tries || 0) - 1); this.back(runner, held); }
      }
      return lost.length;
    });
  }
  // not confirmed: this person's other jobs on that system wait until they have looked, as in the extension
  holdBack({ row }) {
    for (const each of this.all("select * from jobs where person = ? and system = ? and step = 'queued'", row.person, row.system)) {
      const held = this.read(each);
      this.run("update jobs set runner = 'recover', lease = ? where id = ?", this.now() + this.lease, each.id);
      this.engine.finish(held.job, 'needs', 'held');
      this.write('recover', held);
    }
  }
  purge() {
    const gone = this.run('delete from jobs where purge_at < ?', this.now()).changes;
    this.run('delete from events where at < ?', this.now() - KEEP_MS);
    this.step(() => { this.fold('at < ?', this.now() - DAYS * DAY); if (!(this.now() - this.sweptAt < 3600000)) { this.sweptAt = this.now(); this.replies.old(); } });
    this.run('delete from presses where sent_at is null and got_at < ? or got_at < ?', this.now() - KEEP_MS - DAY, this.now() - KEEP);
    this.run("delete from people where skip is null and link is null and not exists (select 1 from jobs j where j.person = people.id) and not exists (select 1 from claims c where c.person = people.id) and not exists (select 1 from presses p where p.person = people.id) and not exists (select 1 from kept k where k.person = people.id) and not exists (select 1 from applied a where a.person = people.id)");   // somebody who only looked in, or whose open page asked once more after \"delete everything\"
    if (gone) this.db.exec('pragma wal_checkpoint(truncate)');
    return gone;
  }

  // ---- what the person may do from the phone ----
  // What the card on the phone shows. The seal is what they saw: a Send that was meant for something else does not count
  cardOf({ job }) { const card = job.card || { plan: [], asks: [], agreements: [] }; return { ...card, seal: sha(JSON.stringify([job.id, card])).slice(0, 32) }; }
  // Send. answers: { question: answer }, only to questions that are open, and only one of the form's own choices. agreed: one entry per agreement, in their order:
  // true for a tick, their name for a signature line, one of the choices otherwise
  async send(person, id, { seal, answers, agreed } = {}) {
    const held = this.one(id, person), packet = held?.packet(), card = held && this.cardOf(held);
    if (!packet || held.row.wait !== 'review' || held.row.go || !/^(needs|filling)$/.test(held.row.step)) return { ok: false, reason: 'closed' };
    if (seal !== card.seal) return { ok: false, reason: 'changed' };
    const given = card.asks.map(({ ask, kind, options, max }) => {
      if (kind === 'many') { const on = Array.isArray(answers?.[ask]) ? answers[ask] : []; return { ask, many: true, answer: on.length && on.every((each) => options.includes(each)) ? options.filter((each) => on.includes(each)) : '' }; }
      const said = asField(kind, answers?.[ask]); return { ask, answer: options.length && !options.includes(said) || said.length > (max || 5000) ? '' : said };   // too long is asked again, never cut behind their back
    });
    const signed = card.agreements.map((each, i) => { const said = agreed?.[i]; return { ...each, answer: each.kind === 'tick' ? said === true : each.kind === 'pick' ? each.options.find((option) => option === said) || '' : each.kind === 'day' ? /^\d{4}-\d\d-\d\d$/.test(said) ? said : '' : String(said ?? '').trim().slice(0, 200) }; });
    const left = [...given, ...signed].filter(({ answer }) => !answer).map(({ ask }) => ask);
    if (left.length) return { ok: false, reason: 'questions', left };
    const go = { at: this.now(), shown: [...card.plan.filter(([ask]) => !given.some((each) => each.ask === ask)), ...given.map(({ ask, answer }) => [ask, answer]), ...signed.filter(({ kind }) => kind !== 'tick').map(({ ask, answer }) => [ask, answer])], agreed: [...(packet.agreed || []), ...signed].filter(({ kind }) => kind === 'tick').map(({ ask }) => ask) };
    packet.give = true;   // they have seen everything and pressed Send: from now on the file may go to the page
    packet.given = [...packet.given.filter((each) => !given.some(({ ask }) => ask === each.ask)), ...given.map(({ ask, answer }) => ({ ask, answer: [].concat(answer).join(', ') }))];
    // kind "own": their answer to exactly this question, given while they looked at it. It also counts where a saved answer would not
    packet.agreed = [...(packet.agreed || []).filter((each) => each.kind === 'own' ? !given.some(({ ask }) => ask === each.ask) : !signed.some(({ ask, text }) => ask === each.ask && text === each.text)), ...signed, ...given.map(({ ask, answer, many }) => ({ ask, kind: 'own', said: answer, ...(many ? { many } : {}) }))];
    // the page is still open and only waits for this
    if (held.row.step === 'filling') return { ok: this.run("update jobs set go = ?, packet = ? where id = ? and step = 'filling' and wait = 'review' and go is null", this.box.seal(held.key, 'go|' + id, go), this.box.seal(held.key, 'packet|' + id, packet), id).changes === 1 };
    return this.again(held, packet, go);
  }
  // One answer, kept with the job the moment it is given: a closed page or a locked phone loses nothing. Nothing is sent by it, and it can be given again
  answer(person, id, { ask, answer, agree, value } = {}) {
    return this.step(() => {
      const held = this.one(id, person), card = held?.job.card;
      if (!card || held.row.wait !== 'review' || held.row.go || held.row.step !== 'needs') return { ok: false, reason: 'closed' };
      const open = ask !== undefined && card.asks.find((each) => each.ask === ask), box = Number.isInteger(agree) && card.agreements[agree], said = (text, most) => typeof text === 'string' ? text.trim().slice(0, most) : '';
      // emptied again: then the one from before is gone, and the question is open as it was
      const blank = open ? [].concat(answer ?? '').join('').trim() === '' : box && (value === false || value === ''), was = open ? card.said?.some(([name]) => name === ask) : box && card.vows?.some(([at]) => at === agree);
      if (blank && was) {
        if (open) card.said = card.said.filter(([name]) => name !== ask); else card.vows = card.vows.filter(([at]) => at !== agree);
        this.run('update jobs set state = ? where id = ?', this.box.seal(held.key, 'state|' + id, held.job), id);
        return { ok: true, emptied: true };
      }
      let good;
      if (open) good = open.kind === 'many' ? Array.isArray(answer) && answer.length && answer.every((each) => open.options.includes(each)) && open.options.filter((each) => answer.includes(each)) : (!open.options.length || open.options.includes(answer)) && typeof answer === 'string' && asField(open.kind, answer).length <= (open.max || 5000) && asField(open.kind, answer);
      else if (box) good = box.kind === 'tick' ? value === true : box.kind === 'pick' ? box.options.includes(value) && value : said(value, 200);
      if (!good) return { ok: false, reason: 'questions' };
      if (open) card.said = [...(card.said || []).filter(([name]) => name !== ask), [ask, good]]; else card.vows = [...(card.vows || []).filter(([at]) => at !== agree), [agree, good]];
      this.run('update jobs set state = ? where id = ?', this.box.seal(held.key, 'state|' + id, held.job), id);
      return { ok: true };
    });
  }
  // The company turned the form down until a code comes, and none went in: then it does not have the application (Greenhouse posts all of it a second time, with the code). The mark "sent" goes, as if nobody had pressed
  takeBack({ job, row }) {
    if (!codeOpen(job)) return false;
    this.run("delete from claims where person = ? and key = ? and at = ? and by in ('runner', 'rules')", row.person, this.keyOf(row.person, job), job.claimedAt); this.run('update presses set sent_at = null where job = ?', job.id); this.run('update jobs set copy = null where id = ?', job.id);
    return true;
  }
  // the yes was given and written down, but the button was never pressed and nothing left for the company: as if nobody had pressed
  unpressed({ job, row }) {
    this.step(() => { this.run("delete from claims where person = ? and key = ? and at = ? and by in ('runner', 'rules')", row.person, this.keyOf(row.person, job), job.claimedAt); this.run('update presses set sent_at = null where job = ?', job.id); this.run('update jobs set copy = null where id = ?', job.id); });
  }
  // the company said in its own words that the code was wrong: what was sent with it was turned down
  codeRefused({ job }, said) { if (!said || !job.codeStep) return false; Object.assign(job.codeStep, { trying: false, byHand: false }); return true; }
  // the same job once more, with every answer and the Send as they were. Only from an end that says so: no code was entered, or our time ran out before Submit
  canAgain(held) { const { row, job } = held; return row.step === 'needs' && row.wait === 'again' && !!row.packet && (job.codes || 0) < 6 && !this.get('select 1 from claims where person = ? and key = ?', row.person, this.keyOf(row.person, job)); }   // a claim that is still there means: maybe sent
  async restart(person, id, press = true) {
    const held = this.one(id, person); if (!held || !this.canAgain(held)) return { ok: false, reason: 'closed' };
    const go = held.row.go && this.box.open(held.key, 'go|' + id, held.row.go); if (go && press) go.at = this.now();
    if (held.job.code === 'nocode') held.job.codes = (held.job.codes || 0) + 1;
    const packet = this.unfilled(held, held.packet());   // before the new time of their Send counts
    this.lookFirst(held, go);
    return this.again(held, packet, go || null);
  }
  // the page is opened again, for something the person does on it
  reopen(person, id) { const held = this.one(id, person), packet = held?.packet(); if (packet) this.lookFirst(held, null); return packet && held.row.step === 'needs' && held.row.wait === 'live' && !held.row.live ? this.again(held, this.unfilled(held, packet)) : { ok: false, reason: 'closed' }; }
  // They are here and pressed. What was to go out by itself, and may not any more, is filled in for a look from now on. Autopilot's too: its yes was for when nobody is there
  lookFirst(held, go) { if (held.job.consent && !go && (held.job.consent.kind === 'rules' || !this.holds(held))) delete held.job.consent; }
  async again({ row, key, job }, packet, go = null) {
    const { id, title, company, site, limit, match, pay, place, nexted, turning, press, feed, fileOut, codes, consent } = job;
    // once they had the card, only what they saw there counts, never the press from before
    const next = { id, title, company, site, limit, match, pay, place, nexted, turning, ...(feed === undefined ? {} : { feed }), ...(fileOut ? { fileOut } : {}), ...(codes ? { codes } : {}), ...(consent ? { consent } : {}), ...(press && !go ? { press } : {}), step: 'queued', code: '', tries: 0, approved: await this.engine.approvalOf(packet, this.now()) };
    const done = this.run("update jobs set step = 'queued', code = '', wait = '', live = '', runner = '', stop = 0, ended_at = null, purge_at = null, tries = 0, packet = ?, state = ?, go = ?, queued_at = ?, consent = case when ? then consent else 0 end where id = ? and step = 'needs' and packet is not null",
      this.box.seal(key, 'packet|' + row.id, packet), this.box.seal(key, 'state|' + row.id, next), go && this.box.seal(key, 'go|' + row.id, go), row.queued_at, consent ? 1 : 0, row.id);
    if (done.changes) this.track(row, go ? 'send' : 'opened again', { ended: '' });
    return done.changes ? { ok: true } : { ok: false, reason: 'closed' };
  }
  // one, or all of them. What stands in the line ends now; what is open ends within seconds, and after Submit it is not stopped any more
  // boxes the consent covers are ticked in the next look at the page, exactly where they were read
  async tick(held, boxes) {
    const { row, key, job } = held, packet = this.one(job.id)?.packet(); if (!packet) return null;
    packet.agreed = [...(packet.agreed || []), ...boxes.map((each) => ({ ...each, answer: true }))]; job.approved = await this.engine.approvalOf(packet, this.now());
    return this.run('update jobs set packet = ? where id = ? and runner = ? and lease > ?', this.box.seal(key, 'packet|' + row.id, packet), row.id, held.owner, this.now()).changes === 1 ? packet : null;
  }
  // The consent is taken back: for one, or for all that the setting or Autopilot brought. From now on it needs Check and Send. Once Submit is pressed there is nothing to take back.
  // What was on its way under it stops, and nothing more of theirs goes to the company's page: one press (restart) fills it in for a look. A card that waits for them stays as it is
  consentOff(person, id = null) {
    return this.step(() => {
      const row = id && this.get('select step, consent from jobs where person = ? and id = ?', person, id);
      if (id && (!row || row.step === 'SUBMITTING' || this.engine.DONE.has(row.step) && row.step !== 'needs')) return { ok: false, reason: 'closed' };
      const mine = this.all("select * from jobs where person = ? and consent = 1 and (? is null or id = ?) and step in ('queued','opening','filling','needs')", person, id, id);
      for (const each of mine) {
        const goes = !each.go && each.wait !== 'review' && each.step !== 'needs';
        this.run('update jobs set consent = 2, stop = case when ? then max(stop, 1) else stop end where id = ?', goes ? 1 : 0, each.id);
        if (goes && each.step === 'queued') { this.run("update jobs set runner = 'stop', lease = ? where id = ?", this.now() + this.lease, each.id); this.halt('stop', this.one(each.id)); }
      }
      return { ok: true };
    });
  }
  stopAll(person) { this.stop(person); return { ok: true }; }
  stop(person, id = null) {
    return this.step(() => {
      const now = id && this.get('select step, live from jobs where person = ? and id = ?', person, id);
      if (id && (!now || !/^(queued|opening|filling|SUBMITTING)$/.test(now.step) && !(now.step === 'needs' && now.live))) return { ok: false, reason: 'closed' };
      this.run(`update jobs set stop = max(stop, 1) where person = ? and (? is null or id = ?) and (step in ${LIVE} or step = 'needs' and live != '')`, person, id, id);
      for (const row of this.all("select * from jobs where person = ? and (? is null or id = ?) and step = 'queued'", person, id, id)) {
        const held = this.read(row);
        this.run("update jobs set runner = 'stop', lease = ? where id = ?", this.now() + this.lease, row.id);
        this.engine.finish(held.job, 'needs', 'stopped');
        this.write('stop', held);
      }
      return { ok: true, state: this.get('select step from jobs where person = ? and id = ?', person, id || '')?.step || '' };
    });
  }
  remove(person, id) {
    if (this.run("update jobs set stop = 1 where id = ? and person = ? and step in ('opening','filling') and wait != ''", id, person).changes) return true;   // its page is still open for them: the runner closes it first
    return this.step(() => { const gone = this.run(`delete from jobs where id = ? and person = ? and step not in ${LIVE}`, id, person).changes === 1; if (gone) this.fold('job = ?', this.box.mark(person, 'effort|' + id)); return gone; });
  }
  // ---- one application taken out by the person ----
  // It stops first, whatever it is doing, and goes only when nobody works on it any more. stop = 2 stays with the row until then, so it also goes after a crash or when nobody waits for it
  takeOut(person, id) {
    return this.step(() => {
      this.run(`update jobs set stop = 2 where id = ? and person = ? and (step in ${LIVE} or live != '')`, id, person);
      return !this.get('select 1 from jobs where id = ? and person = ? and stop = 2', id, person);   // true: nothing is running
    });
  }
  // everything that names it: the job with its files and answers, the press, and (all) the line in "Did they get back to you?". A bare count stays, and the mark that keeps us from sending the same job twice.
  // sent: what can't be taken back. 'yes', 'maybe' (nobody saw the company's confirmation) or ''
  clear(person, id, all = true) {
    return this.step(() => {
      const row = this.get('select step, live from jobs where id = ? and person = ?', id, person), line = this.replies.row(person, id);
      if (row && (row.live || /^(opening|filling|SUBMITTING)$/.test(row.step))) return { ok: false, reason: 'closing' };
      const sent = /^(sent|held)$/.test(row?.step) || line?.by === 'server' ? 'yes' : row?.step === 'unconfirmed' || row && this.pressedFor(person, id) ? 'maybe' : '';
      let file = false; try { file = !!row && !!this.one(id, person)?.job.fileOut; } catch (_) { /* it goes anyway */ }   // the company may have the resume although nothing was sent
      const mine = all && this.replies.remove(person, id), job = this.run('delete from jobs where id = ? and person = ?', id, person).changes;
      const press = all || !line ? this.run('delete from presses where job = ? and person = ?', id, person).changes : 0;
      if (job) this.fold('job = ?', this.box.mark(person, 'effort|' + id));
      return mine || job || press ? { ok: true, sent, file } : { ok: true, sent, file, reason: 'gone' };   // not here, or the second time: gone is gone
    });
  }
  // Submit was pressed for it and nothing took that back: whatever else the card says, the company may have it
  pressedFor(person, id) { try { const { job } = this.one(id, person); return !!job.claimedAt && !!this.get('select 1 from claims where person = ? and key = ? and at = ?', person, this.keyOf(person, job), job.claimedAt); } catch (_) { return false; } }
  stopped(person, id) { return !this.get(`select 1 from jobs where id = ? and person = ? and (step in ${LIVE} or live != '')`, id, person); }
  // the ones that had to stop first and have stopped now
  clearStopped() { for (const { id, person } of this.all(`select id, person from jobs where stop = 2 and step not in ${LIVE} and live = ''`)) this.clear(person, id); }
}
