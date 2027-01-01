// pay.mjs (12-31): the small table behind "our estimate" (supabase/functions/_shared/job-feed/pay_guess.mjs), made again after every daily load. One row; nothing about a person in it, and a company only as the hash of its own listings.
//   makePay(db)     after swap(): reads the jobs that list their pay, builds and tests the table, keeps it in job_feed_pay. Never throws: without it, or with an old one, the list works as before
//   payTable(db)    what the worker reads: the table, or null
//   node server/job-feed/pay.mjs     the same by hand
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { build } from '../../supabase/functions/_shared/job-feed/pay_guess.mjs';
// what the same work pays in each metro and in the country parts of each state, against the US: one number a place, from the federal wage survey (scripts/job_feed/wages_table.py)
export const wages = JSON.parse(readFileSync(new URL('wages.json', import.meta.url), 'utf8'));
export const GOOD = .7;      // the day's own test: fewer hidden companies than this in or within 10 percent of the range, and the day shows no estimates at all
export async function makePay(db, log = () => {}) {
  try {
    const rows = (await db.query('select title, firm, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family, kind, shift from job_feed_jobs where pay_unit is not null and closed_at is null')).rows;
    const t = build(rows, wages), share = t.test.jobs ? t.test.good / t.test.jobs : 0, ok = t.test.jobs >= 500 && share >= GOOD, { test, wages: _, ...table } = t;
    await db.query('create table if not exists job_feed_pay (one boolean primary key default true check (one), made timestamptz not null default now(), share real not null, data jsonb)'); await db.query('alter table job_feed_pay enable row level security');
    await db.query("do $$ begin if exists (select 1 from pg_roles where rolname = 'feed_app') then grant select on job_feed_pay to feed_app; if not exists (select 1 from pg_policies where tablename = 'job_feed_pay') then create policy job_feed_pay_read on job_feed_pay for select to feed_app using (true); end if; end if; end $$");
    await db.query('insert into job_feed_pay (one, made, share, data) values (true, now(), $1, $2) on conflict (one) do update set made = excluded.made, share = excluded.share, data = excluded.data', [share, ok ? JSON.stringify(table) : null]);
    log(`pay estimates: ${Object.keys(table.groups).length} groups, ${Math.round(share * 100)} percent of ${test.jobs} hidden jobs in or within 10 percent${ok ? '' : ': TOO FEW, none are shown today'}, off: ${table.off.join(' ') || 'none'}`); return { groups: Object.keys(table.groups).length, share, ok };
  } catch (e) { log('pay estimates: not made (' + (e.code || e.message) + '), the old ones stay'); return { ok: false }; }
}
export const payTable = async (db) => { try { const data = (await db.query("select data from job_feed_pay where made > now() - interval '7 days'")).rows[0]?.data; return data ? { ...data, wages } : null; } catch { return null; } };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const { connect } = await import('./load.mjs'), db = await connect(); const r = await makePay(db, console.log); await db.end(); process.exit(r.ok ? 0 : 1); }
