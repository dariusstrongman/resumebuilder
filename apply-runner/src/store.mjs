import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';

// The queue and everything that is known about a job, on disk after every step. SQLite here; the same few steps fit Postgres (one row lock per take).
// In the clear: the system, the step, times, counts. Locked: names, links, answers, resume, proof (box.mjs).
const LEASE_MS = 30000;                              // a runner that says nothing for this long has lost its jobs
export const KEEP_MS = 7 * 24 * 60 * 60 * 1000;      // what was sent and its proof, and a job that waits for the person
const LIVE = "('opening','filling','SUBMITTING')", DAY = 86400000;
const sha = (text) => createHash('sha256').update(text).digest('hex');

export class Store {
  constructor(file, box, engine, { switches = {}, modes = {}, now = Date.now, lease = LEASE_MS } = {}) {
    Object.assign(this, { box, engine, now, lease, modes });
    this.db = new DatabaseSync(file);
    this.db.exec(`pragma busy_timeout = 10000; pragma journal_mode = wal; pragma synchronous = full; pragma secure_delete = on;
      create table if not exists people (id text primary key, tz text not null default 'America/New_York', day_limit integer not null default 10, skip blob, link text, link_until integer);
      create table if not exists jobs (id text primary key, person text not null, system text not null, host text not null, step text not null, code text not null default '', wait text not null default '',
        wrapped blob not null, packet blob, state blob not null, tries integer not null default 0, runner text not null default '', lease integer not null default 0, live text not null default '', stop integer not null default 0,
        queued_at integer not null, ended_at integer, purge_at integer);
      create index if not exists jobs_step on jobs (step, queued_at);
      create index if not exists jobs_person on jobs (person);
      create table if not exists claims (person text not null, key text not null, company text not null, at integer not null, by text not null, primary key (person, key));
      create table if not exists switches (name text primary key, state text not null, why text not null, at integer not null);
      create table if not exists events (at integer not null, job text not null, what text not null);`);
    for (const [name, { server, why }] of Object.entries(switches)) this.run('insert or ignore into switches values (?, ?, ?, ?)', name, server, why, now());
  }
  run(sql, ...values) { return this.db.prepare(sql).run(...values); }
  get(sql, ...values) { return this.db.prepare(sql).get(...values); }
  all(sql, ...values) { return this.db.prepare(sql).all(...values); }
  // all of it or nothing, and nobody else writes in between
  step(work) {
    this.db.exec('begin immediate');
    try { const out = work(); this.db.exec('commit'); return out; } catch (error) { this.db.exec('rollback'); throw error; }
  }
  event(job, what) { this.run('insert into events values (?, ?, ?)', this.now(), job, what); }   // only ids, steps and codes, never words of a person or a page

  // ---- people ----
  person(id, { tz, limit, skip } = {}) {
    this.run('insert or ignore into people (id) values (?)', id);
    if (tz) { new Intl.DateTimeFormat('en-US', { timeZone: tz }); this.run('update people set tz = ? where id = ?', tz, id); }
    if (limit) this.run('update people set day_limit = ? where id = ?', Math.max(1, Math.min(this.engine.HARD_DAILY, Math.floor(limit))), id);
    if (skip) this.run('update people set skip = ? where id = ?', this.box.seal(this.box.key('person', id), 'skip|' + id, skip), id);
  }
  // the link for the phone. Only its hash is kept, it ends after a day, and a new one ends the old one
  link(id) { const token = randomBytes(32).toString('base64url'); this.run('update people set link = ?, link_until = ? where id = ?', sha(token), this.now() + DAY, id); return token; }
  who(token) { return this.get('select id from people where link = ? and link_until > ?', sha(String(token)), this.now())?.id || ''; }
  // "Delete everything about me", also the list that keeps us from sending twice
  forget(id) {
    this.step(() => { for (const table of ['jobs', 'claims']) this.run(`delete from ${table} where person = ?`, id); this.run('delete from people where id = ?', id); });
    this.db.exec('pragma wal_checkpoint(truncate)');
  }

  // ---- jobs ----
  switchOf(system, host) { return this.get('select state, why from switches where name = ?', 'host:' + this.box.mark('', host)) || this.get('select state, why from switches where name = ?', system) || { state: 'off', why: '' }; }
  open() { return this.all("select name from switches where state = 'on' and name not like 'host:%'").map(({ name }) => name); }
  setSwitch(name, state, why) { this.run('insert into switches values (?, ?, ?, ?) on conflict (name) do update set state = excluded.state, why = excluded.why, at = excluded.at', name, state, why, this.now()); }
  // mode: "review" waits for the person every time. "hybrid" lets a strong match with nothing open go by itself, "auto" every job with nothing open.
  // Both are locked: without modes: { hybrid: true } or { auto: true } from the owner's own start file they are "review". Anything open, a promise, a
  // signature, a check or a sign-in goes to the person in all three
  alone(mode, strong) { return mode === 'auto' && this.modes.auto === true || mode === 'hybrid' && this.modes.hybrid === true && strong === true; }
  // raw: the application as the dashboard hands it to the extension (HANDOVER-DASHBOARD.md), with "approvedAt" and the standing answers in "facts"
  async add(person, raw, { facts = {}, limit = 0, check = false, mode = '', strong = false } = {}) {
    const packet = this.engine.packetOf(raw);
    if (packet.reason) return { ok: false, reason: packet.reason };
    if (!(raw.approvedAt > this.now() - DAY && raw.approvedAt <= this.now() + 60000)) return { ok: false, reason: 'approval' };
    const site = { ...packet.site }, { state } = this.switchOf(site.id, site.host);
    if (state !== 'on') return { ok: false, reason: state === 'chrome' ? 'chrome-only' : 'server-off' };
    const { key, wrapped } = this.box.newJob(person, packet.id);
    const job = { id: packet.id, title: packet.title, company: packet.company, site, step: 'queued', code: '', tries: 0, limit, approved: await this.engine.approvalOf(packet, raw.approvedAt), resume: packet.resume.name, ...(check || mode ? { check: true, ...(this.alone(mode, strong) ? { alone: true } : {}) } : {}),
      place: String(raw.show?.place ?? '').slice(0, 100), pay: String(raw.show?.pay ?? '').slice(0, 100) };
    delete packet.site;
    try {
      this.run('insert into jobs (id, person, system, host, step, wrapped, packet, state, queued_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?)', packet.id, person, site.id, this.box.mark('', site.host), 'queued', wrapped,
        this.box.seal(key, 'packet|' + packet.id, { ...packet, facts }), this.box.seal(key, 'state|' + packet.id, job), this.now());
    } catch (error) { if (/UNIQUE/.test(error.message)) return { ok: false, reason: 'busy' }; throw error; }
    return { ok: true, id: packet.id };
  }
  read(row) {   // -> { row, key, job, packet() }
    const key = this.box.jobKey(row.person, row.id, row.wrapped);
    return { row, key, job: this.box.open(key, 'state|' + row.id, row.state), packet: () => row.packet && this.box.open(key, 'packet|' + row.id, row.packet) };
  }
  one(id, person) { const row = this.get('select * from jobs where id = ?' + (person === undefined ? '' : ' and person = ?'), ...(person === undefined ? [id] : [id, person])); return row ? this.read(row) : null; }

  // One job for this runner. Two runners can ask at the same moment: the write lock lets one of them look first.
  // One at a time per person, and no more than perHost at once on one address of a job site
  take(runner, perHost = 2) {
    return this.step(() => {
      const row = this.get(`select j.id from jobs j where j.step = 'queued' and j.stop = 0
        and not exists (select 1 from jobs b where b.person = j.person and b.wait = '' and b.step in ${LIVE})
        and (select count(*) from jobs b where b.host = j.host and b.step in ${LIVE}) < ?
        order by j.queued_at, j.rowid limit 1`, perHost);
      if (!row) return null;
      this.run("update jobs set step = 'opening', runner = ?, lease = ?, wait = '', live = '' where id = ?", runner, this.now() + this.lease, row.id);
      this.event(row.id, 'opening');
      return this.one(row.id);
    });
  }
  beat(runner, ids) { return ids.filter((id) => this.run(`update jobs set lease = ? where id = ? and runner = ? and lease > ?`, this.now() + this.lease, id, runner, this.now()).changes === 1); }
  // Every step goes through here. A runner that lost the job writes nothing any more. Answers and the resume are gone the moment nobody needs them
  write(runner, held, { wait = '', live = '', free = false } = {}) {
    const { job, key } = held, over = this.engine.DONE.has(job.step);
    const done = this.run(`update jobs set step = ?, code = ?, wait = ?, live = ?, tries = ?, state = ?, packet = case when ? then null else packet end, ended_at = ?, purge_at = ?, runner = case when ? then '' else runner end
      where id = ? and runner = ? and lease > ?`, job.step, job.code || '', wait, live, job.tries || 0, this.box.seal(key, 'state|' + job.id, job), over && !wait ? 1 : 0, over ? this.now() : null, over ? this.now() + KEEP_MS : null,
      over && !live || free ? 1 : 0, job.id, runner, this.now());
    if (done.changes !== 1) throw new Error('lost');
    this.event(job.id, [job.step, job.code, wait].filter(Boolean).join(' '));
  }
  back(runner, held) { held.job.step = 'queued'; this.write(runner, held, { free: true }); }

  // ---- the gate: the extension's own decide(), with this person's list, inside one step. The claim and SUBMITTING are on disk together, or neither ----
  async claim(runner, held, message, versions) {
    const { engine, box } = this, { job, row } = held, packet = this.one(job.id)?.packet();
    if (!packet) return { ok: false, reason: 'approval' };
    const asked = await engine.question(job, packet, message, engine.placeOf(job.site), versions), mark = (text) => text && box.mark(row.person, text);
    const ask = { ...asked, jobKey: mark(asked.jobKey), place: mark(asked.place), company: mark(engine.flat(asked.company)) };
    return this.step(() => {
      const now = this.now(), mine = this.get("select stop from jobs where id = ? and runner = ? and lease > ? and step = 'filling'", job.id, runner, now);
      if (!mine) return { ok: false, reason: 'lost' };
      const { state } = this.switchOf(job.site.id, job.site.host), person = this.get('select * from people where id = ?', row.person);
      if (state !== 'on') return { ok: false, reason: state === 'chrome' ? 'chrome-only' : 'server-off' };
      const skip = person.skip ? box.open(box.key('person', row.person), 'skip|' + row.person, person.skip) : [];
      const day = (at) => new Intl.DateTimeFormat('en-CA', { timeZone: person.tz }).format(at);
      const claims = this.all('select key, company, at, by from claims where person = ?', row.person).map((each) => ({ ...each, v: 2 }));
      const reason = engine.decide({ claims, limit: person.day_limit, switches: { companies: skip.map((name) => mark(engine.flat(name))) } }, { state: mine.stop ? 'stopped' : 'running', limit: job.limit }, job, ask, now, (a, b) => day(a) === day(b));
      if (reason) return { ok: false, reason };
      this.run('insert into claims values (?, ?, ?, ?, ?)', row.person, engine.keyOf(ask), ask.company, now, 'runner');   // the primary key is the last word: a second one is refused by the database itself
      engine.submitting(job, message);
      this.write(runner, held);
      return { ok: true, token: randomBytes(16).toString('hex'), expiresAt: now + engine.TOKEN_MS };
    });
  }
  // Sent before, by any way we know of? Asked before the page is even opened: on some forms a "Next" already sends, and no gate stands in front of that
  known({ job, row }) {
    const { engine, box } = this, mark = (text) => text && box.mark(row.person, text);
    return !!this.get('select 1 from claims where person = ? and key = ?', row.person, engine.keyOf({ system: job.site.id, jobKey: mark(job.site.key), place: mark(engine.placeOf(job.site)) }));
  }
  // sent by the person's own hand in the live view, or by a "Next" that sent
  note(held, by) {
    const { engine, box } = this, { job, row } = held, mark = (text) => text && box.mark(row.person, text);
    const ask = { system: job.site.id, jobKey: mark(job.site.key), place: mark(engine.placeOf(job.site)) };
    this.run('insert or ignore into claims values (?, ?, ?, ?, ?)', row.person, engine.keyOf(ask), mark(engine.flat(job.company)), this.now(), by);
  }

  // ---- after a crash ----
  // A job that said SUBMITTING is never opened again. Everything before that starts over from an empty form, twice at most
  recover() {
    return this.step(() => {
      const lost = this.all(`select * from jobs where (step in ${LIVE} or live != '') and lease < ?`, this.now());
      for (const row of lost) {
        const held = this.read(row), { job } = held, runner = 'recover';
        this.run('update jobs set runner = ?, lease = ? where id = ?', runner, this.now() + this.lease, row.id);
        if (row.step === 'SUBMITTING') { this.engine.finish(job, 'unconfirmed', 'cut'); this.write(runner, held); this.holdBack(held); }
        else if (this.engine.DONE.has(row.step)) { this.run("update jobs set live = '', runner = '' where id = ?", row.id); this.event(row.id, 'live view gone'); }
        else if (row.wait === 'live') { this.engine.finish(job, 'needs', row.code || job.code); this.write(runner, held, { wait: 'live' }); }   // it waited for the person. It still does
        else if ((job.tries || 0) >= this.engine.TRIES) { this.engine.finish(job, 'needs', 'stuck'); this.write(runner, held); }
        else this.back(runner, held);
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
    if (gone) this.db.exec('pragma wal_checkpoint(truncate)');
    return gone;
  }

  // ---- what the person may do from the phone ----
  // answers: { question: answer }, only to questions that are open, and only one of the form's own choices. Answering them is the approval for them
  async answer(person, id, answers) {
    const held = this.one(id, person), packet = held?.packet(), asks = held?.job.detail?.asks || [];
    if (!packet || held.row.step !== 'needs' || held.row.wait !== 'answer') return { ok: false, reason: 'closed' };
    const given = asks.map(({ ask, options, max }) => { const said = String(answers?.[ask] ?? '').trim().slice(0, max || 5000); return { ask, answer: options.length && !options.includes(said) ? '' : said }; });
    if (given.some(({ answer }) => !answer)) return { ok: false, reason: 'questions', left: given.filter(({ answer }) => !answer).map(({ ask }) => ask) };
    packet.given = [...packet.given.filter((each) => !given.some(({ ask }) => ask === each.ask)), ...given];
    return this.again(held, packet);
  }
  // The check screen: every open question answered, everything they agree to agreed by their own hand, and what they looked at is what we hold.
  // They may choose "No" or "I do not agree" where the form offers it. That is their answer, and it goes in as it is
  seenOf(job) { return job.detail ? sha(JSON.stringify([job.detail, job.resume])).slice(0, 24) : ''; }
  async send(person, id, { seen, answers, agreed } = {}) {
    const held = this.one(id, person), packet = held?.packet(), detail = held?.job.detail;
    if (!packet || !detail || held.row.step !== 'needs' || held.row.wait !== 'check') return { ok: false, reason: 'closed' };
    if (seen !== this.seenOf(held.job)) return { ok: false, reason: 'changed' };
    const text = (value, most) => typeof value === 'string' ? value.trim().slice(0, most) : '';
    const given = detail.asks.map(({ ask, kind, options, max }) => { if (kind === 'many') { const on = Array.isArray(answers?.[ask]) ? answers[ask] : []; return { ask, many: true, answer: on.length && on.every((each) => options.includes(each)) ? [...new Set(on)] : '' }; } const said = text(answers?.[ask], max || 5000); return { ask, answer: options.length && !options.includes(said) ? '' : said }; });
    const vows = detail.agrees.map((each, i) => { const said = agreed?.[i]; return { ask: each.ask, text: each.text, kind: each.kind, said: each.kind === 'tick' ? (said === true ? 'yes' : '') : each.kind === 'choice' ? (each.options.includes(said) ? said : '') : text(said, 200) }; });
    const left = [...given.filter(({ answer }) => !answer), ...vows.filter(({ said }) => !said)].map(({ ask }) => ask);
    if (left.length) return { ok: false, reason: 'questions', left };
    packet.given = [...packet.given.filter((each) => !given.some(({ ask }) => ask === each.ask)), ...given.map(({ ask, answer }) => ({ ask, answer }))];
    packet.agreed = [...(packet.agreed || []).filter((each) => each.kind === 'own' ? !given.some(({ ask }) => ask === each.ask) : !vows.some(({ text }) => text === each.text)), ...vows, ...given.map(({ ask, answer, many }) => ({ ask, kind: 'own', said: answer, ...(many ? { many } : {}) }))];
    const now = new Set(given.map(({ ask }) => ask));
    return this.again(held, packet, { seen: { rows: [...detail.rows.filter(([ask]) => !now.has(ask)), ...given.map(({ ask, answer }) => [ask, answer])], free: packet.agreed.filter((each) => each.kind !== 'own' || each.many).map(({ ask }) => ask) }, sentAt: this.now() });
  }
  // the page is opened again, for something the person does on it
  reopen(person, id) { const held = this.one(id, person), packet = held?.packet(); return packet && held.row.step === 'needs' && held.row.wait === 'live' && !held.row.live ? this.again(held, packet) : { ok: false, reason: 'closed' }; }
  async again({ row, key, job }, packet, more = {}) {
    const next = { id: job.id, title: job.title, company: job.company, site: job.site, limit: job.limit, step: 'queued', code: '', tries: 0, approved: await this.engine.approvalOf(packet, this.now()),
      resume: job.resume, place: job.place, pay: job.pay, ...(job.check ? { check: true, seen: job.seen } : {}), ...more };
    const done = this.run("update jobs set step = 'queued', code = '', wait = '', live = '', runner = '', stop = 0, ended_at = null, purge_at = null, tries = 0, packet = ?, state = ?, queued_at = ? where id = ? and step = 'needs' and packet is not null",
      this.box.seal(key, 'packet|' + row.id, packet), this.box.seal(key, 'state|' + row.id, next), row.queued_at, row.id);
    return done.changes ? { ok: true } : { ok: false, reason: 'closed' };
  }
  stopAll(person) {
    this.step(() => {
      this.run(`update jobs set stop = 1 where person = ? and step in ${LIVE}`, person);
      for (const row of this.all("select * from jobs where person = ? and step = 'queued'", person)) {
        const held = this.read(row);
        this.run("update jobs set runner = 'stop', lease = ? where id = ?", this.now() + this.lease, row.id);
        this.engine.finish(held.job, 'needs', 'stopped');
        this.write('stop', held);
      }
    });
  }
  later(person, id) { return this.run("update jobs set queued_at = ? where id = ? and person = ? and wait = 'check'", this.now(), id, person).changes === 1; }
  remove(person, id) { return this.run(`delete from jobs where id = ? and person = ? and step not in ${LIVE}`, id, person).changes === 1; }
}
