import { DatabaseSync } from 'node:sqlite';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { madeUp } from '../src/autopilot-maker.mjs';
import { Autopilot, VERSION, WORDS } from '../src/autopilot.mjs';
import { Box } from '../src/box.mjs';

// A stand-in for the line of the apply server and for the companies behind it, on disk, so that it also survives a killed server. It keeps to the agreed edge:
// add, stop, list, and mayGo asked in the same moment as the claim. Every application a company gets is one row in "arrived"
export function line(file, { crash = () => {} } = {}) {
  const db = new DatabaseSync(file), run = (sql, ...v) => db.prepare(sql).run(...v), all = (sql, ...v) => db.prepare(sql).all(...v);
  db.exec(`pragma busy_timeout = 5000; create table if not exists jobs (id text primary key, person text, url text, state text, code text default '', asks text default '[]', agrees text default '[]', proof text default '', step text default '', raw text, go integer default 0, hand integer default 0);
    create table if not exists claims (person text, url text, primary key (person, url)); create table if not exists arrived (n integer primary key, person text, url text, id text); create table if not exists kept (person text primary key, what text); create table if not exists hand (person text, title text, company text);`);
  const q = {
    halted: false, mayGo: null, marks: true, does: {}, refuse: null, adds: 0, db,
    async add(person, raw) {
      q.adds++;
      if (q.refuse) return { ok: false, reason: q.refuse };
      if (raw.consent?.kind !== 'rules' || !raw.consent.words || !raw.consent.version || !raw.consent.rules) return { ok: false, reason: 'consent' };
      if (all('select 1 from jobs where id = ?', raw.id).length) return { ok: false, reason: 'busy' };
      if (all("select 1 from jobs where person = ? and url = ? and (state != 'needs you' or code in ('twin', 'gone', 'something new'))", person, raw.url).length) return { ok: false, reason: 'duplicate' };
      if (q.marks && all('select 1 from claims where person = ? and url = ?', person, raw.url).length) return { ok: false, reason: 'duplicate' };
      run("insert into jobs (id, person, url, state, raw) values (?, ?, ?, 'queued', ?)", raw.id, person, raw.url, JSON.stringify(raw)); crash('added');
      return { ok: true, id: raw.id };
    },
    async stop(person, id) { return { ok: run("update jobs set state = 'needs you', hand = 1, code = 'stopped' where id = ? and person = ? and (state in ('queued','filling') and step != 'submit' or code = 'emailed')", id, person).changes === 1 }; },
    how: (person, id) => { const [row] = all('select hand, url from jobs where person = ? and id = ?', person, id); return { byHand: !!row?.hand, unsent: !row || !q.marks || !all('select 1 from claims where person = ? and url = ?', person, row.url).length }; },
    async list(person) { return all('select * from jobs where person = ?', person).map(({ raw, asks, agrees, ...row }) => ({ ...row, asks: JSON.parse(asks), agrees: JSON.parse(agrees), canAgain: ['nocode', 'late'].includes(row.code), copy: row.state === 'sent', picture: false })); },
    kept: (person) => { const row = all('select what from kept where person = ?', person)[0]; return { me: null, facts: {}, answers: [], standing: false, ...(row ? JSON.parse(row.what) : {}) }; },
    applied: (person) => all('select title, company from hand where person = ?', person),
    // the person looks at the card and presses Send, or "go on". That is their own yes for this one job
    send(person, id) { run("update jobs set go = 1, state = 'queued', code = '' where id = ? and person = ? and (state = 'check' or code in ('nocode','late'))", id, person); },
    // what the runner does with everything in the line. does: what the company's form turns out to be, by address
    async work(between = async () => {}) {
      for (const { id, person, url, go } of all("select * from jobs where state = 'queued' order by rowid")) {
        run("update jobs set state = 'filling' where id = ?", id); await between(id, person);
        const end = !go && q.does[url];
        if (end) { run('update jobs set state = ?, code = ?, asks = ?, agrees = ?, step = ? where id = ?', end.state || 'needs you', end.code || '', JSON.stringify((end.asks || []).map((ask) => ({ ask }))), JSON.stringify(end.agrees || []), end.step || '', id); continue; }
        // the claim: one step on disk, with the question in it
        const no = !go && (!q.mayGo || q.mayGo(person, id)) || all('select state from jobs where id = ?', id)[0]?.state !== 'filling';
        if (no) { run("update jobs set state = 'needs you', code = 'stopped' where id = ? and state = 'filling'", id); continue; }
        run("update jobs set step = 'submit' where id = ?", id); run('insert or ignore into claims values (?, ?)', person, url); crash('claimed');
        run('insert into arrived (person, url, id) values (?, ?, ?)', person, url, id); crash('submitted');
        run("update jobs set state = 'sent', step = '', proof = 'Thank you for applying' where id = ?", id);
      }
    },
    // after a crash: what said "submit" is never opened again, the rest starts over (store.recover)
    recover() { run("update jobs set state = 'not confirmed', step = '' where step = 'submit'"); run("update jobs set state = 'queued' where state = 'filling'"); },
    arrived: (person) => all('select * from arrived where person = ? order by n', person), rows: (sql, ...v) => all(sql, ...v), run,
  };
  return q;
}

export const PEOPLE = ['11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222222', '33333333-3333-4333-8333-333333333333'];
export const KIT = { profile: { firstName: 'Sam', lastName: 'Sample', email: 'sam@example.com', city: 'Plano', state: 'TX' }, resume: { name: 'Sam Sample.pdf', type: 'application/pdf', base64: 'JVBERi0xLjQ=' }, resumeText: 'Sam Sample. Data center technician. Racks, cabling, servers, tickets and night shifts for five years.' };
export const RULES = { titles: ['data center technician'], place: 'Plano, TX', miles: 25, remote: 'also', pay: 22, pay_unit: 'hour', shifts: ['day', 'evening'], hours: ['full'], skip: [], match: 60, mode: 'auto', most: 3 };
export const job = (n, more = {}) => ({ id: 1000 + n, title: 'Data Center Technician', company: 'Example Hosting ' + n, place: 'Plano, TX', remote: false, miles: 6, pay_min: 24, pay_max: 29, pay_unit: 'hour', kind: 'Full time', shift: 'Days', pct: 90 - n, system: 'greenhouse', step: 1, url: `https://boards.greenhouse.io/example${n}/jobs/${1000 + n}`, ...more });

export function world({ dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pilot-')), key, jobs = [], maxDay = 25, crash, start = Date.parse('2026-12-30T15:00:00Z') } = {}) {
  const keyFile = path.join(dir, 'key'); if (!fs.existsSync(keyFile)) fs.writeFileSync(keyFile, key || randomBytes(32).toString('hex'));
  const w = { dir, at: start, jobs, asked: [], errors: [], opened: [], maker: madeUp(), form: async () => ({ ok: true, letter: '' }), switchFile: path.join(dir, 'autopilot.json') };
  w.switch = (said) => fs.writeFileSync(w.switchFile, typeof said === 'string' ? said : JSON.stringify(said));
  if (!fs.existsSync(w.switchFile)) w.switch({ on: true, systems: { greenhouse: true, lever: true }, people: PEOPLE });
  w.q = line(path.join(dir, 'line.db'), { crash });
  w.search = async (ask) => { w.asked.push(ask); await w.slow?.(ask); return w.answer?.(ask) || { ok: true, jobs: w.jobs.slice(ask.page * 50, ask.page * 50 + 50), more: w.jobs.length > ask.page * 50 + 50 }; };
  w.make = () => { w.p = new Autopilot({ file: path.join(dir, 'autopilot.db'), box: new Box(fs.readFileSync(keyFile, 'utf8')), queue: w.q, search: (ask) => w.search(ask), form: async (ask) => { w.opened.push(ask); return w.form(ask); }, maker: w.maker && { order: (ask) => w.maker.order(ask), look: (ask) => w.maker.look(ask) }, switchFile: w.switchFile, maxDay, now: () => w.at, error: (error) => w.errors.push(error.message) }); w.q.mayGo = (person, id) => w.p.mayGo(person, id); return w.p; };
  w.make();
  w.later = (ms) => { w.at += ms; };
  // what the door brings every few minutes. A test that wants something else sets w.accounts
  w.accounts = { plan: true, locked: false, mark: true }; w.fresh = () => { if (w.accounts) for (const person of PEOPLE) w.p.account(person, w.accounts); };
  w.ready = async (person, rules = {}) => { w.fresh(); const put = await w.p.put(person, { rules: { ...RULES, ...rules }, kit: KIT }), first = await w.p.first(person); return { put, first, start: w.p.start(person, { words: WORDS, version: VERSION }) }; };
  // so many rounds: Autopilot puts one in, the line works, time goes on
  w.rounds = async (n = 1, between) => { for (let i = 0; i < n; i++) { w.fresh(); await w.p.tick(); await w.q.work(between); w.later(4 * 60000); } await w.p.tick(); };
  w.end = () => { w.p.db.close(); w.q.db.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return w;
}
