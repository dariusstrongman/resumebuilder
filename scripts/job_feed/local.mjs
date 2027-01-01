// local.mjs (12-30): a real Postgres inside node (PGlite) with migrations/job_feed.sql in it, and the same server code the Supabase function runs.
// Used by the preview and the tests, so the limits are tested as SQL, not as a copy. One-time setup: npm i --prefix .job-feed @electric-sql/pglite
import { createReadStream, existsSync, readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';
import '../../supabase/functions/_shared/job-feed/stub.mjs';
import { answer } from '../../supabase/functions/_shared/job-feed/core.mjs';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs';
import { look } from '../../supabase/functions/_shared/job-feed/open.mjs';
const SERVER = process.env.JOB_FEED_HOME === 'server';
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
      create table public.resumes (id uuid primary key, user_id uuid, tailored_resume_text text, created_at timestamptz default now()); create table public.own_resumes (user_id uuid primary key, id uuid, body text); create table public.did_this (id uuid default gen_random_uuid(), user_id uuid, thing text, created_at timestamptz default now());
      create table public.subscriptions (id uuid default gen_random_uuid(), user_id uuid, plan text, status text, created_at timestamptz default now());
      create table public.profiles (id uuid primary key, target_role text, target_location text, target_salary_min int);
      create table public.applications (id uuid primary key default gen_random_uuid(), user_id uuid, company text, role text, status text, source_url text, notes text, created_at timestamptz default now());`);
    const sqlFile = readFileSync(at('migrations/job_feed.sql'), 'utf8').replace(/\r\n/g, '\n');
    if (SERVER) {      // JOB_FEED_HOME=server: the same rules on the database of our own server (server/job-feed/schema.mjs), with the row by row load kept for the tests' own jobs
      const { schema } = await import('../../server/job-feed/schema.mjs'); await db.exec('create role feed_app; create role feed_load;'); await db.exec(schema(sqlFile));
      for (const f of ['marks', 'put', 'drop', 'loaded']) await db.exec(new RegExp(`create or replace function public\\.job_feed_${f}\\([\\s\\S]*?\\n\\$\\$;`).exec(sqlFile)[0]);
    } else await db.exec(sqlFile);
    await db.query("copy public.job_feed_places (name, state, lat, lon, size) from '/dev/blob' with (format csv, header true)", [], { blob: new Blob([readFileSync(at('supabase/seed/us_places.csv'))]) });
  }
  const inside = async (name, args) => { const k = Object.keys(args), r = await db.query(`select public.${name}(${k.map((x, i) => `${x} => $${i + 1}`).join(', ')}) as v`, k.map((x) => args[x])); return r.rows[0].v; };
  const { withSaid } = await import('../../server/job-feed/person.mjs'), saidBy = async (user) => (await sql('select thing from did_this where user_id = $1 order by created_at desc limit 200', [user])).map((r) => r.thing).sort();
  let rpc = async (name, args) => { const r = await inside(name, args); return !r || name !== 'job_feed_person' && name !== 'job_feed_resume' ? r : name === 'job_feed_resume' ? withSaid([r], await saidBy(args.p_user))[0] : r.resumes && r.resumes.length ? { ...r, resumes: withSaid(r.resumes, await saidBy(args.p_user)) } : r; };      // what person.mjs does on our own server
  if (SERVER) {        // person.mjs with a stand-in for Supabase's web address: the three tables above, own rows only
    const { supabase } = await import('../../server/job-feed/person.mjs'), page = async (url, h) => {
      const u = new URL(url), me = h.headers.Authorization.slice(7), t = u.pathname.split('/').pop(), v = (k) => u.searchParams.get(k), id = v('id')?.slice(3), own = t === 'profiles' ? 'id' : 'user_id';
      const rows = await sql(`select ${v('select')} from public.${t} where ${own} = $1${id && own !== 'id' ? ' and id = $2' : ''}${v('status') ? " and status = '" + v('status').slice(3) + "'" : ''}${v('notes') ? " and notes like '" + v('notes').slice(5).replaceAll('*', '%') + "'" : ''}${v('tailored_resume_text') ? ' and tailored_resume_text is not null' : ''}${v('order') ? ' order by created_at desc' : ''} limit ${+(v('limit') || 100)} offset ${+(v('offset') || 0)}`, id && own !== 'id' ? [me, id] : [me]);
      return new Response(JSON.stringify(rows), { status: 200 });
    }, people = supabase('http://local.test', 'k', { get: page });
    rpc = async (name, args) => {
      if (name === 'job_feed_resume') return people.resume(args.p_user, args.p_user, args.p_id); if (name === 'job_feed_applications') return people.applications(args.p_user, args.p_user); if (name !== 'job_feed_person') return inside(name, args);
      const who = await inside('job_feed_who', { p_user: args.p_user }); if (!who.on) return { ...who, pro: false, start: null, resumes: [] };
      return { ...who, pro: await people.pro(args.p_user, args.p_user), start: who.prefs ? null : await people.start(args.p_user, args.p_user), resumes: args.p_resumes ? await people.resumes(args.p_user, args.p_user, args.p_resumes) : [] };
    };
  }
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
  const ask = (user, body, more = {}) => answer({ rpc, check, pay: o.pay, stillOpen: o.stillOpen || look, clock: () => performance.now(), ...more }, user, body);
  return { db, sql, rpc, person, on, ask, close: () => db.close() };
}
