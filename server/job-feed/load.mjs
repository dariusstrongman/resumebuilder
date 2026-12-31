// load.mjs (12-30): today's file -> a new jobs table beside the live one -> checks -> one swap. Until the swap nobody sees any of it, and whatever
// goes wrong before it (a kill, a full disk, a bad list) leaves the live list as it was. The list from before stays as job_feed_jobs_old until the next run.
//   node server/job-feed/load.mjs FILE.ndjson.gz [--accept]      --accept: a person looked, load it although it looks wrong
//        --hold: only build the new table, --swap puts it live later; --reread: the file is older than the reading rules of hard.mjs, read them again on the way in
//   node server/job-feed/load.mjs --back                          the list from before is live again, in one step
import { readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { from as copyFrom } from 'pg-copy-streams';
import { lines } from '../../scripts/job_feed/lines.mjs';
import { asksOf } from '../../supabase/functions/_shared/job-feed/hard.mjs';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs';
const COLS = 'id mark title company firm city state lat lon remote pay_min pay_max pay_unit family system url posted needs posting kind shift hard'.split(' '), TEXT = new Set(['firm', 'city', 'state', 'system', 'needs', 'posting']);
const cell = (v) => (v === null || v === undefined ? '\\N' : typeof v === 'boolean' ? (v ? 't' : 'f') : (typeof v === 'object' ? JSON.stringify(v) : String(v)).replace(/\0/g, '').replace(/[\\\n\r\t]/g, (c) => ({ '\\': '\\\\', '\n': '\\n', '\r': '\\r', '\t': '\\t' })[c]));
export const line = (j) => COLS.map((c) => cell(c === 'firm' ? j.firm ?? firm(j.company) : j[c] ?? (TEXT.has(c) ? '' : null))).join('\t') + '\n';
async function* rows(file, reread) { let part = '', n = 0; for await (const l of lines(file)) { const j = JSON.parse(l); if (reread) j.hard = asksOf(j.title, j.posting); part += line(j); if (++n % 200 === 0) { yield part; part = ''; } } if (part) yield part; }

/** null when today's list is good, else the plain reason. was: the live list's numbers (n 0: the first load). */
export function wrong(now, was) {
  if (now.n < (was.n > 1000 ? was.n * .6 : 1)) return `only ${now.n} jobs, the live list has ${was.n}`;
  if (was.n > 1000 && now.n > was.n * 1.8) return `${now.n} jobs, the live list has ${was.n}: copies?`;
  const share = (x, k) => x[k] / x.n, words = { placed: 'have a place', needs: 'say what they ask for', family: 'have a kind of work', dated: 'have a date', texts: 'have the posting' };
  for (const [k, say] of Object.entries(words)) if (was.n > 1000 ? share(now, k) < share(was, k) * .8 : share(now, k) < .05) return `only ${Math.round(share(now, k) * 100)} percent ${say}${was.n > 1000 ? `, was ${Math.round(share(was, k) * 100)}` : ''}`;
  if (now.age === null || now.age > 4) return `the newest job is ${now.age ?? 'no'} days old`;
  if (was.n > 1000 && now.states < was.states - 3) return `jobs in ${now.states} states, was ${was.states}`;
  return null;
}
const NUMBERS = (t) => `select count(*)::int n, count(*) filter (where lat is not null or remote)::int placed, count(*) filter (where needs <> '')::int needs, count(family)::int family, count(posted)::int dated, count(*) filter (where posting <> '')::int texts, count(distinct state)::int states, current_date - max(posted) filter (where posted <= current_date + 1) as age from public.${t}`;

/** The whole load is build and swap. hold: only the new table, warm and checked, beside the live one; swap() later puts it live. */
export async function load(db, file, o = {}) { const made = await build(db, file, o); return o.hold ? made : { ...await swap(db, o), seconds: made.seconds }; }
export async function build(db, file, { accept = false, reread = false, log = () => {}, room = () => {} } = {}) {
  const q = (s, v) => db.query(s, v), t0 = Date.now(), took = () => Math.round((Date.now() - t0) / 1000);
  if (!(await q("select pg_try_advisory_lock(1230) as mine")).rows[0].mine) throw new Error('another load is running');
  await q('drop table if exists job_feed_jobs_next; drop table if exists job_feed_jobs_old');           // a run that was killed; and the list before the live one: room for the new one
  room();       // after the oldest list went, before the new one comes
  const was = (await q(NUMBERS('job_feed_jobs'))).rows[0], tag = Date.now().toString(36);
  await q("set maintenance_work_mem = '768MB'; set max_parallel_maintenance_workers = 0");      // one processor at most: the database has one and a half, and people search meanwhile (12-30: a search ran into its 8 seconds here)
  await q('begin');
  await q('create table job_feed_jobs_next (like job_feed_jobs including defaults including constraints); alter table job_feed_jobs_next add column if not exists hard jsonb');
  await pipeline(Readable.from(rows(file, reread)), db.query(copyFrom(`copy job_feed_jobs_next (${COLS.join(', ')}) from stdin with (freeze)`)));   // one transaction with the table: nothing goes to the log twice
  await q(`alter table job_feed_jobs_next add constraint job_feed_jobs_${tag}_key primary key (id)`);
  await q(`create index job_feed_jobs_${tag}_words on job_feed_jobs_next using gin (to_tsvector('english', title))`);
  await q(`create index job_feed_jobs_${tag}_firm on job_feed_jobs_next (firm text_pattern_ops)`);
  await q(`create index job_feed_jobs_${tag}_spot on job_feed_jobs_next (state, family, posted desc)`);
  await q(`create index job_feed_jobs_${tag}_url on job_feed_jobs_next using hash (url)`);      // a pasted link finds its job (link_door.mjs)
  await q('grant select on job_feed_jobs_next to feed_app; grant update (closed_at, checked_at, apply_url) on job_feed_jobs_next to feed_app'); await q('commit');
  await q('analyze job_feed_jobs_next'); log(`new table ready after ${took()} s`);
  const now = (await q(NUMBERS('job_feed_jobs_next'))).rows[0], why = wrong(now, was); if (why && !accept) { await q('drop table job_feed_jobs_next'); throw Object.assign(new Error('it looks wrong: ' + why), { looks: true }); }
  await warm(q, 'job_feed_jobs_next'); log(`warm after ${took()} s`); await q('select pg_advisory_unlock(1230)');
  return { jobs: now.n, before: was.n, seconds: took() };
}
/** The pages a search needs are read into memory before anybody asks: the indexes and the rows, not the long postings. */
async function warm(q, table) {
  try { await q('create extension if not exists pg_prewarm'); } catch { /* the owner made it, or it is not there: then plainly read once */ }
  try { for (const { name } of (await q(`select c.oid::regclass::text as name from pg_class c where c.oid = '${table}'::regclass or c.oid in (select indexrelid from pg_index where indrelid = '${table}'::regclass) order by c.relkind desc`)).rows) await q(`select pg_prewarm('${name}', '${name === table ? 'read' : 'buffer'}')`); }
  catch { await q(`select count(*), sum(length(needs)), sum(length(title)) from ${table}`); }
}
/** The held table goes live in one short step. */
export async function swap(db, { log = () => {}, before = async () => {} } = {}) {
  const q = (s, v) => db.query(s, v), t0 = Date.now(), took = () => Math.round((Date.now() - t0) / 1000);
  if (!(await q('select pg_try_advisory_lock(1230) as mine')).rows[0].mine) throw new Error('another load is running');
  if (!(await q("select to_regclass('public.job_feed_jobs_next') is not null as there")).rows[0].there) throw new Error('no new list is waiting');
  const was = (await q('select count(*)::int n from job_feed_jobs')).rows[0], now = (await q('select count(*)::int n from job_feed_jobs_next')).rows[0];
  if (now.n < (was.n > 1000 ? was.n * .6 : 1)) throw new Error(`the waiting list has only ${now.n} jobs, the live one ${was.n}`);
  await before();
  // what people's clicks taught us (closed, checked, where to apply) comes along; the lock is held for this and two renames
  const moved = `update job_feed_jobs_next n set closed_at = o.closed_at, checked_at = o.checked_at, apply_url = case when o.url = n.url then o.apply_url end from job_feed_jobs o
    where o.id = n.id and (o.checked_at is not null or o.closed_at is not null or o.apply_url is not null) and (n.checked_at, n.closed_at) is distinct from (o.checked_at, o.closed_at)`;
  await q(moved); let held;
  for (let go = 1; ; go++) {
    try {
      await q('begin'); await q("set local lock_timeout = '3s'"); await q('lock table job_feed_jobs in access exclusive mode'); held = Date.now(); await q(moved);
      await q('alter table job_feed_jobs rename to job_feed_jobs_old'); await q('alter table job_feed_jobs_next rename to job_feed_jobs');
      await q('update job_feed_settings set loaded_at = now()'); await q('commit'); held = Date.now() - held; break;
    } catch (e) { await q('rollback'); if (e.code !== '55P03' || go >= 10) throw e; await new Promise((ok) => setTimeout(ok, 2000)); }   // somebody's search is running: they go first
  }
  log(`live after ${took()} s, searches waited ${held} ms`);
  await q('delete from job_feed_scores s where not exists (select 1 from job_feed_jobs j where j.id = s.job_id)'); await q('delete from job_feed_days where day < current_date - 7');
  // a person not seen for 90 days: their search and scores go
  for (const t of ['job_feed_prefs', 'job_feed_scores']) await q(`delete from ${t} t using job_feed_seen_people p where p.user_id = t.user_id and p.day < current_date - 90`); await q('delete from job_feed_seen_people where day < current_date - 90');
  await q('select pg_advisory_unlock(1230)');
  return { jobs: now.n, before: was.n, seconds: took(), held_ms: held };
}
export async function back(db) {
  if (!(await db.query("select to_regclass('public.job_feed_jobs_old') is not null as there")).rows[0].there) throw new Error('there is no list from before');
  await db.query("begin; set local lock_timeout = '10s'; alter table job_feed_jobs rename to job_feed_jobs_bad; alter table job_feed_jobs_old rename to job_feed_jobs; alter table job_feed_jobs_bad rename to job_feed_jobs_old; commit");
  return { jobs: (await db.query('select count(*)::int n from job_feed_jobs')).rows[0].n };
}
export const connect = async () => { const db = new pg.Client({ host: process.env.PGHOST, port: +(process.env.PGPORT || 5432), user: 'feed_load', database: 'feed', password: process.env.CREDENTIALS_DIRECTORY ? readFileSync(process.env.CREDENTIALS_DIRECTORY + '/load', 'utf8').trim() : process.env.PGPASSWORD }); db.on('error', () => {}); await db.connect(); return db; };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = await connect();
  try { console.log(JSON.stringify(process.argv.includes('--back') ? await back(db) : process.argv.includes('--swap') ? await swap(db, { log: console.log }) : await load(db, process.argv[2], { hold: process.argv.includes('--hold'), reread: process.argv.includes('--reread'), accept: process.argv.includes('--accept'), log: console.log }))); await db.end(); }
  catch (e) { console.error('STOP: ' + e.message + '. The live list was not changed.'); process.exit(e.looks ? 4 : 1); }
}
