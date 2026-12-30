// How big and how fast, measured:   node apply-server/tests/size.mjs 10000     (people; each with a full month: 50 sent, 25 that needed the person)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { startPostgres, stopPostgres, runFile, Session, bench, top, repo, here } from './kit.mjs';
const people = +(process.argv[2] || 1000);
startPostgres(); process.on('exit', stopPostgres);
runFile(join(here, 'supabase-like.sql'), 'root_user');
for (const file of ['migrations/applications.sql', 'migrations/subscriptions.sql', 'apply-server/sql/01-apply.sql']) runFile(join(repo, file));
const db = new Session();
await db.sql(`select setseed(0.5); update apply.config set is_on = true; update apply.systems set is_on = true; update apply.plans set per_month = 1000;
insert into auth.users (id) select md5('u' || p)::uuid from generate_series(1, ${people}) p;
insert into auth.sessions (id, user_id) select md5('s' || p)::uuid, md5('u' || p)::uuid from generate_series(1, ${people}) p;
insert into public.subscriptions (user_id, plan, status, current_period_start, current_period_end) select md5('u' || p)::uuid, 'pro_monthly', 'active', now() - interval '29 days', now() + interval '1 day' from generate_series(1, ${people}) p;
insert into apply.people select md5('u' || p)::uuid from generate_series(1, ${people}) p;
insert into apply.runs (id, user_id, key_hash, session_id, started_at) select md5('r' || p || '-' || d)::uuid, md5('u' || p)::uuid, sha256(convert_to('k' || p || '-' || d, 'UTF8')), md5('s' || p)::uuid, now() - make_interval(days => d) from generate_series(1, ${people}) p, generate_series(0, 14) d;
insert into apply.jobs (user_id, run_id, application_id, system, job_key, tenant, company, answers_print, files_print, state, reason, approved_at, allowed_at, pressed_at, ended_at, proof)
  select md5('u' || p)::uuid, md5('r' || p || '-' || 1 + n % 14)::uuid, md5('a' || p || '-' || n)::uuid, 'greenhouse', (p::bigint * 1000 + n)::text, 'company' || n, 'company' || n, md5('x' || n) || md5('y' || p), md5('z' || n) || md5('w' || p),
    case when n <= 50 then 'sent' else 'needs you' end, case when n <= 50 then '' else 'question' end, t, t, case when n <= 50 then t end, t, case when n <= 50 then repeat('Thank you for applying. We will be in touch. ', 7) end
  from generate_series(1, ${people}) p, generate_series(1, 75) n, lateral (select now() - make_interval(days => 1 + n % 27) - interval '1 hour' as t) x;
insert into apply.jobs (user_id, run_id, application_id, system, job_key, tenant, company, answers_print, files_print)
  select md5('u' || p)::uuid, md5('r' || p || '-0')::uuid, md5('new' || p)::uuid, 'greenhouse', (p::bigint * 1000)::text, 'fresh', 'fresh', repeat('a', 64), repeat('b', 64) from generate_series(1, ${people}) p;
analyze`);
await db.sql('vacuum analyze apply.jobs'); 
const mb = (what) => db.sql(`select round((${what}) / 1048576.0, 1)`);
console.log(`${people} people, a full month: jobs ${await mb("pg_total_relation_size('apply.jobs')")} MB (indexes ${await mb("pg_indexes_size('apply.jobs')")} MB), runs ${await mb("pg_total_relation_size('apply.runs')")} MB, ${await db.sql('select count(*) from apply.jobs')} rows`);
const file = '/tmp/apply-bench-' + process.pid + '.sql', clients = 20, each = Math.min(400, Math.floor(people / clients));
writeFileSync(file, `\\set n :n + 1\n\\set p :client_id * ${each} + :n
select public.apply_claim('k' || :p || '-0', md5('new' || :p)::uuid, 'https://boards.greenhouse.io/fresh/jobs/' || (:p::bigint * 1000), repeat('a', 64), repeat('b', 64), '2.0.0') ->> 'permit' as permit \\gset
select public.apply_use('k' || :p || '-0', md5('new' || :p)::uuid, ':permit');
select public.apply_result('k' || :p || '-0', md5('new' || :p)::uuid, 'sent', '', 'Thank you for applying');\n`);
process.env.PGOPTIONS = '-c role=anon';
const said = bench(['-n', '-r', '-c', String(clients), '-j', '2', '-t', String(each), '-D', 'n=0', '-f', file]);
console.log(said.split('\n').filter((line) => /latency average|tps|select public|failed|processed/.test(line)).map((line) => line.trim().slice(0, 110)).join('\n'));
console.log('sent for real:', await db.sql(`select count(*) from apply.jobs where tenant = 'fresh' and state = 'sent'`), 'of', clients * each);
await db.sql(`update apply.jobs set approved_at = approved_at - interval '200 days', pressed_at = pressed_at - interval '200 days'`);
const t = Date.now(); await db.sql('select apply.sweep()'); console.log(`one clean-up, 20000 rows of each kind at most: ${Date.now() - t} ms`);
await db.sql(`delete from apply.jobs where state = 'needs you'; update apply.jobs set answers_print = null, files_print = null, tenant = '', company = '', proof = null`);
const t2 = Date.now(); await db.sql('select apply.sweep()'); console.log(`one clean-up with nothing to do: ${Date.now() - t2} ms`);
await db.sql('vacuum full apply.jobs'); console.log(`what stays for ever of that month: ${await mb("pg_total_relation_size('apply.jobs')")} MB`);
process.exit(0);
