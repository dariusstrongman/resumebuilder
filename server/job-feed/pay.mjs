// pay.mjs (12-31): the small table behind "our estimate" (supabase/functions/_shared/job-feed/pay_guess.mjs), made again after every daily load. One row; nothing about a company or a person in it.
//   makePay(db)     after swap(): reads the jobs that list their pay, builds and tests the table, keeps it in job_feed_pay. Never throws: without it, or with an old one, the list works as before
//   payTable(db)    what the worker reads: the table, or null
//   node server/job-feed/pay.mjs     the same by hand
import { pathToFileURL } from 'node:url';
import { build } from '../../supabase/functions/_shared/job-feed/pay_guess.mjs';
export const GOOD = .7;      // the day's own test: fewer hidden companies than this in or within 10 percent of the range, and the day shows no estimates at all
export async function makePay(db, log = () => {}) {
  try {
    const rows = (await db.query('select title, firm, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family from job_feed_jobs where pay_unit is not null and closed_at is null')).rows;
    const cities = (await db.query("select city as name, state, avg(lat)::real as lat, avg(lon)::real as lon, count(*)::int as n from job_feed_jobs where city <> '' and lat is not null group by 1, 2 having count(*) >= 300")).rows;
    const t = build(rows, cities), share = t.test.jobs ? t.test.good / t.test.jobs : 0, ok = t.test.jobs >= 500 && share >= GOOD, { test, ...table } = t;
    await db.query('create table if not exists job_feed_pay (one boolean primary key default true check (one), made timestamptz not null default now(), share real not null, data jsonb)'); await db.query('alter table job_feed_pay enable row level security');
    await db.query("do $$ begin if exists (select 1 from pg_roles where rolname = 'feed_app') then grant select on job_feed_pay to feed_app; if not exists (select 1 from pg_policies where tablename = 'job_feed_pay') then create policy job_feed_pay_read on job_feed_pay for select to feed_app using (true); end if; end if; end $$");
    await db.query('insert into job_feed_pay (one, made, share, data) values (true, now(), $1, $2) on conflict (one) do update set made = excluded.made, share = excluded.share, data = excluded.data', [share, ok ? JSON.stringify(table) : null]);
    log(`pay estimates: ${Object.keys(table.groups).length} groups, ${Math.round(share * 100)} percent of ${test.jobs} hidden jobs in or within 10 percent${ok ? '' : ': TOO FEW, none are shown today'}, off: ${table.off.join(' ') || 'none'}`); return { groups: Object.keys(table.groups).length, share, ok };
  } catch (e) { log('pay estimates: not made (' + (e.code || e.message) + '), the old ones stay'); return { ok: false }; }
}
export const payTable = async (db) => { try { return (await db.query("select data from job_feed_pay where made > now() - interval '7 days'")).rows[0]?.data || null; } catch { return null; } };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { const { connect } = await import('./load.mjs'), db = await connect(); const r = await makePay(db, console.log); await db.end(); process.exit(r.ok ? 0 : 1); }
