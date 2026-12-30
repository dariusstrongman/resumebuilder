// local.mjs (12-30): a real Postgres inside node (PGlite) with migrations/job_feed.sql in it, and the same server code the Supabase function runs.
// Used by the preview and the tests, so the limits are tested as SQL, not as a copy. One-time setup: npm i --prefix .job-feed @electric-sql/pglite
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import '../../supabase/functions/_shared/job-feed/stub.mjs';
import { answer } from '../../supabase/functions/_shared/job-feed/core.mjs';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs';
import { stillOpen } from '../../supabase/functions/_shared/job-feed/open.mjs';
export const at = (p) => fileURLToPath(new URL('../../' + p, import.meta.url));
vm.runInThisContext(readFileSync(at('assets/posting-match.js'), 'utf8'));
export const check = globalThis.ATSPosting.check; delete globalThis.document;   // only the check needed the stand-in page

/** o.dir: keep it on disk; o.jobs: an ndjson file from 2_trim.mjs; o.only: (job) -> keep it */
export async function database(o = {}) {
  const { PGlite } = await import(pathToFileURL(at('.job-feed/node_modules/@electric-sql/pglite/dist/index.js')).href), db = await PGlite.create(o.dir || undefined);
  const sql = (q, v) => db.query(q, v).then((r) => r.rows);
  if (!(await sql("select 1 from pg_tables where tablename = 'job_feed_jobs'")).length) {
    // the parts of the live database this feature reads, by the same names (migrations/subscriptions.sql, profiles_unified.sql)
    await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users (id uuid primary key);
      create table public.resumes (id uuid primary key, user_id uuid, tailored_resume_text text, created_at timestamptz default now());
      create table public.subscriptions (id uuid default gen_random_uuid(), user_id uuid, plan text, status text, created_at timestamptz default now());
      create table public.profiles (id uuid primary key, target_role text, target_location text, target_salary_min int);`);
    await db.exec(readFileSync(at('migrations/job_feed.sql'), 'utf8'));
    await db.query("copy public.job_feed_places from '/dev/blob' with (format csv, header true)", [], { blob: new Blob([readFileSync(at('supabase/seed/us_places.csv'))]) });
  }
  const rpc = async (name, args) => { const k = Object.keys(args), r = await db.query(`select public.${name}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')}) as v`, k.map((x) => args[x])); return r.rows[0].v; };
  if (o.jobs && existsSync(o.jobs) && !(await sql('select 1 from job_feed_jobs limit 1')).length) {
    let part = [];
    for await (const l of createInterface({ input: createReadStream(o.jobs) })) { const j = JSON.parse(l); if (o.only && !o.only(j)) continue; j.firm ??= firm(j.company); part.push(j); if (part.length === 500) { await rpc('job_feed_put', { p: part }); part = []; } }
    if (part.length) await rpc('job_feed_put', { p: part }); await rpc('job_feed_loaded', {}); await db.exec('analyze');
  }
  /** Put one invented person in: { id, pro, resumes: [{ id, user_id, tailored_resume_text, created_at }], profile } */
  async function person(p) {
    await sql('insert into auth.users values ($1) on conflict do nothing', [p.id]); await sql('delete from resumes where user_id = $1', [p.id]); await sql('delete from subscriptions where user_id = $1', [p.id]);
    if (p.pro) await sql("insert into subscriptions (user_id, plan, status) values ($1, 'pro_monthly', 'active')", [p.id]);
    await sql('insert into profiles values ($1, $2, $3, $4) on conflict (id) do update set target_role = excluded.target_role, target_location = excluded.target_location, target_salary_min = excluded.target_salary_min', [p.id, p.profile?.target_role ?? null, p.profile?.target_location ?? null, p.profile?.target_salary_min ?? null]);
    for (const r of p.resumes || []) await sql('insert into resumes values ($1, $2, $3, $4)', [r.id, p.id, r.tailored_resume_text, r.created_at || new Date().toISOString()]);
  }
  const on = (yes) => sql('update job_feed_settings set enabled = $1', [yes]);
  const ask = (user, body, more = {}) => answer({ rpc, check, stillOpen: o.stillOpen || stillOpen, clock: () => performance.now(), ...more }, user, body);
  return { db, sql, rpc, person, on, ask, close: () => db.close() };
}
