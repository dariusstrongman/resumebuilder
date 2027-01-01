// test-applications-free.mjs (12-31): the table applications and migrations/applications_free.sql in a real Postgres inside node: a free account keeps its own list, sets no reminder and reaches nobody else's rows.
//   node scripts/test-applications-free.mjs      exit 1 on any failure. Needs .job-feed (see scripts/job_feed/local.mjs)
import { readFileSync } from 'node:fs';
import { PGlite } from '../.job-feed/node_modules/@electric-sql/pglite/dist/index.js';
const db = await PGlite.create(), file = (f) => readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'); let bad = 0;
const ok = (n, yes, got) => { if (!yes) bad++; console.log(yes ? 'PASS' : 'FAIL', n, yes ? '' : JSON.stringify(got)); };
const [FREE, PRO, LEFT] = ['a', 'b', 'c'].map((x) => '00000000-0000-4000-8000-00000000000' + x), DAY = '2027-01-08T12:00:00+00:00';
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated, service_role; insert into auth.users values ('${FREE}'), ('${PRO}'), ('${LEFT}'); create table public.resumes (id uuid primary key)`);
await db.exec(file('applications.sql')); await db.exec(file('subscriptions.sql'));
await db.exec(`insert into subscriptions (user_id, plan, status, created_at) values ('${PRO}', 'pro_monthly', 'canceled', now() - interval '9 days'), ('${PRO}', 'pro_yearly', 'active', now()), ('${LEFT}', 'pro_monthly', 'active', now() - interval '40 days')`);
async function as(role, uid, q, v) { await db.query("select set_config('request.uid', $1, false)", [uid || '']); await db.exec('set role ' + role); try { return { rows: (await db.query(q, v)).rows }; } catch (e) { return { code: e.code }; } finally { await db.exec('reset role'); } }
const me = (uid, q, v) => as('authenticated', uid, q, v), day = (r) => r.rows?.[0] && (r.rows[0].follow_up_at ? new Date(r.rows[0].follow_up_at).toISOString().slice(0, 10) : null);
const add = (uid, owner = uid, follow = null) => me(uid, "insert into applications (user_id, role, company, follow_up_at) values ($1, 'Store Manager', 'Made-Up Goods', $2) returning id, follow_up_at", [owner, follow]);
let r = await add(FREE); ok('before the change already: a free account adds its own job', r.rows?.length === 1, r);
const old = (await add(LEFT, LEFT, DAY)).rows[0].id;
await db.exec(file('applications_free.sql')); await db.exec(file('applications_free.sql')); ok('the file can run twice', true);

r = await add(FREE); const id = r.rows?.[0]?.id; ok('free: adds a job', !!id, r);
r = await me(FREE, "update applications set status = 'interview', notes = 'Call Dana' where id = $1 returning status", [id]); ok('free: changes the stage and the notes', r.rows?.[0]?.status === 'interview', r);
r = await add(FREE, FREE, DAY); ok('free: a job with a reminder is saved without the reminder', r.rows?.length === 1 && day(r) === null, r);
r = await me(FREE, 'update applications set follow_up_at = $1, notes = $2 where id = $3 returning follow_up_at, notes', [DAY, 'kept', id]); ok('free: no reminder is turned on, the note is saved', day(r) === null && r.rows[0].notes === 'kept', r);
r = await me(FREE, 'delete from applications where id = $1 returning *', [id]); ok('free: removes a job', r.rows?.length === 1, r);
r = await me(FREE, "insert into applications (id, user_id, role) values ($1, $2, 'Store Manager') returning id", [id, FREE]); ok('free: Undo brings it back under the same id', r.rows?.length === 1, r);

const other = (await add(PRO, PRO, DAY)).rows[0]; ok('Pro: a reminder is set', day({ rows: [other] }) === '2027-01-08', other);
r = await me(PRO, 'update applications set follow_up_at = $1 where id = $2 returning follow_up_at', ['2027-01-15T12:00:00Z', other.id]); ok('Pro: and moved', day(r) === '2027-01-15', r);

await db.exec(`update subscriptions set status = 'canceled' where user_id = '${LEFT}'`);
r = await me(LEFT, 'select id, follow_up_at from applications'); ok('left Pro: the whole list is there', r.rows?.length === 1 && day(r) === '2027-01-08', r);
r = await me(LEFT, "update applications set status = 'offer' where id = $1 returning status, follow_up_at", [old]); ok('left Pro: it can be changed, the old day does not stand in the way', r.rows?.[0]?.status === 'offer' && day(r) === '2027-01-08', r);
r = await me(LEFT, 'update applications set follow_up_at = $1 where id = $2 returning follow_up_at', ['2027-02-01T12:00:00Z', old]); ok('left Pro: no new day', day(r) === '2027-01-08', r);
r = await me(LEFT, 'update applications set follow_up_at = null where id = $1 returning follow_up_at', [old]); ok('left Pro: the old day can go', day(r) === null, r);

r = await me(FREE, 'select distinct user_id from applications'); ok('nobody sees another list', r.rows?.length === 1 && r.rows[0].user_id === FREE, r);
r = await me(FREE, 'select 1 from applications where id = $1', [other.id]); ok('nor one row of it by its id', r.rows?.length === 0, r);
r = await me(FREE, "update applications set status = 'offer' where id = $1 returning id", [other.id]); ok('nobody changes another row', r.rows?.length === 0, r);
r = await me(FREE, 'delete from applications where id = $1 returning id', [other.id]); ok('nobody deletes another row', r.rows?.length === 0, r);
r = await add(FREE, PRO); ok('nobody adds to another list', r.code === '42501', r);
r = await me(FREE, 'update applications set user_id = $1', [PRO]); ok('a row cannot be handed to somebody else', r.code === '42501', r);
r = await me(FREE, "insert into subscriptions (user_id, plan, status) values ($1, 'pro_monthly', 'active')", [FREE]); ok('nobody makes themselves Pro', r.code === '42501', r);
r = await me(FREE, 'truncate applications'); ok('nobody empties the table', r.code === '42501', r);
for (const q of ['select * from applications', 'delete from applications', `insert into applications (user_id) values ('${FREE}')`]) { r = await as('anon', '', q); ok('signed out, refused: ' + q.split(' ')[0], r.code === '42501', r); }
r = await as('service_role', '', "update applications set follow_up_at = now() where id = $1 returning follow_up_at", [other.id]); ok('our own server is not stopped', !!day(r), r);
await db.exec(file('applications_free_undo.sql')); await db.exec(file('applications_free_undo.sql')); ok('the undo leaves the list as it was', (await db.query('select 1 from applications')).rows.length >= 3 && !(await db.query("select 1 from pg_trigger where tgname = 'trg_applications_reminder_is_pro'")).rows.length);
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
