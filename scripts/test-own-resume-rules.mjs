// test-own-resume-rules.mjs (12-31): migrations/own_resumes.sql in a real Postgres inside node: who may read, add, change and delete what, the limits, the account that goes, the undo.
//   node scripts/test-own-resume-rules.mjs      exit 1 on any failure. Needs .job-feed (see scripts/job_feed/local.mjs)
import { readFileSync } from 'node:fs';
import { PGlite } from '../.job-feed/node_modules/@electric-sql/pglite/dist/index.js';
const db = await PGlite.create(), file = (f) => readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'); let bad = 0;
const ok = (n, yes, got) => { if (!yes) bad++; console.log(yes ? 'PASS' : 'FAIL', n, yes ? '' : JSON.stringify(got)); };
const A = '00000000-0000-4000-8000-00000000000a', B = '00000000-0000-4000-8000-00000000000b', CV = 'Invented person, ten years in stores. '.repeat(5);
// as Supabase has it: the roles, auth.uid() from the sign-in, and its habit of giving new tables to everybody
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  grant usage on schema auth, public to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated, service_role; insert into auth.users values ('${A}'), ('${B}')`);
await db.exec(file('own_resumes.sql')); await db.exec(file('own_resumes.sql')); ok('the file can run twice', true);
async function as(role, uid, q, v) { await db.query("select set_config('request.uid', $1, false)", [uid || '']); await db.exec('set role ' + role); try { return { rows: (await db.query(q, v)).rows }; } catch (e) { return { code: e.code }; } finally { await db.exec('reset role'); } }
const put = (uid, owner, body = CV, name = 'cv.pdf') => as('authenticated', uid, 'insert into own_resumes (user_id, name, body, added_at) values ($1, $2, $3, now()) returning id', [owner, name, body]);
let r = await put(A, A); ok('a person adds their own', r.rows?.length === 1, r); const id = r.rows[0].id;
r = await put(A, A); ok('a second one is refused as a duplicate (the page then asks)', r.code === '23505', r);
r = await put(A, B); ok('nobody adds one for somebody else', r.code === '42501', r);
await put(B, B);
r = await as('authenticated', A, 'select user_id from own_resumes'); ok('a person sees only their own', r.rows?.length === 1 && r.rows[0].user_id === A, r);
r = await as('authenticated', B, 'update own_resumes set name = $1 where user_id = $2 returning id', ['x', A]); ok('nobody changes another one', r.rows?.length === 0, r);
r = await as('authenticated', B, 'delete from own_resumes where user_id = $1 returning id', [A]); ok('nobody deletes another one', r.rows?.length === 0, r);
r = await as('authenticated', A, 'update own_resumes set user_id = $1', [B]); ok('it cannot be handed to somebody else', r.code === '42501', r);
r = await as('authenticated', A, 'update own_resumes set name = $1, body = $2, added_at = now() where user_id = $3 returning id', ['new.docx', CV + 'x', A]); ok('replacing keeps its id', r.rows?.[0]?.id === id, r);
for (const q of ['select * from own_resumes', 'delete from own_resumes', "insert into own_resumes (user_id, name, body) values ('" + A + "', 'x', '" + CV + "')"]) { r = await as('anon', '', q); ok('signed out, refused: ' + q.split(' ')[0], r.code === '42501', r); }
r = await as('authenticated', '', 'select * from own_resumes'); ok('a sign-in without a person sees nothing', r.rows?.length === 0, r);
await as('authenticated', A, 'delete from own_resumes');
r = await as('authenticated', B, 'select 1 from own_resumes'); ok('delete without a filter takes only their own', r.rows?.length === 1, r);
for (const [n, body, name] of [['too long', 'x'.repeat(50001)], ['too short', 'x '.repeat(10)], ['only spaces', ' '.repeat(300)], ['a name over 120', CV, 'n'.repeat(121)]]) { r = await put(A, A, body, name); ok('refused: ' + n, r.code === '23514', r); }
r = await put(A, A, 'x'.repeat(50000)); ok('50,000 characters fit', r.rows?.length === 1, r);
await db.query('delete from auth.users where id = $1', [A]); ok('it goes with the account', (await db.query('select user_id from own_resumes')).rows.every((x) => x.user_id === B));
await db.exec(file('own_resumes_undo.sql')); await db.exec(file('own_resumes_undo.sql')); ok('the undo leaves nothing', !(await db.query("select 1 from pg_tables where tablename = 'own_resumes'")).rows.length);
console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
