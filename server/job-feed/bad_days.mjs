// bad_days.mjs (12-30): days on which the list is broken, played through with the real refresh.mjs, a real Postgres of its own and invented jobs.
// After each one the live list must be exactly what it was. Nothing real is touched: everything is in a new folder under /tmp, which goes away at the end.
//   node server/job-feed/bad_days.mjs       needs: postgres (initdb), python with duckdb and pytz, `npm ci` here.  exit 1 on any failure
import { createServer } from 'node:http';
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { chmodSync, chownSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { schema } from './schema.mjs';
import { says } from './health.mjs';
const at = (p) => fileURLToPath(new URL(p, import.meta.url)), T = mkdtempSync('/tmp/bad-days-'), HOME = T + '/home', LIST = T + '/list', SOCK = T + '/sock', PORT = 8790, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, n = 0; const ok = (name, good, got) => { n++; console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(got ?? '').slice(0, 600)); if (!good) bad++; };
const BIN = [process.env.PGBIN, ...(existsSync('/usr/lib/postgresql') ? readdirSync('/usr/lib/postgresql').sort((a, b) => b - a).map((v) => `/usr/lib/postgresql/${v}/bin`) : [])].find((d) => d && existsSync(d + '/initdb')); if (!BIN) { console.error('no initdb: set PGBIN'); process.exit(2); }
const who = process.getuid() === 0 ? { uid: +execFileSync('id', ['-u', 'postgres']), gid: +execFileSync('id', ['-g', 'postgres']) } : {};
for (const d of [HOME, LIST, SOCK, HOME + '/work', HOME + '/state']) mkdirSync(d); chmodSync(T, 0o755); if (who.uid) chownSync(SOCK, who.uid, who.gid); mkdirSync(T + '/pg'); if (who.uid) chownSync(T + '/pg', who.uid, who.gid);
execFileSync(BIN + '/initdb', ['-D', T + '/pg/db', '-U', 'postgres', '-A', 'trust', '--no-sync'], { ...who, stdio: 'ignore' });
let base; const up = async () => { base = spawn(BIN + '/postgres', ['-D', T + '/pg/db', '-k', SOCK, '-c', 'listen_addresses=', '-c', 'wal_level=minimal', '-c', 'max_wal_senders=0', '-c', 'maintenance_work_mem=64MB'], { ...who, stdio: 'ignore' }); for (let i = 0; i < 100; i++) { const c = new pg.Client({ host: SOCK, user: 'postgres', database: 'postgres' }); c.on('error', () => {}); try { await c.connect(); await c.end(); return; } catch { await wait(100); } } throw new Error('postgres did not start'); };
const sql = async (q, db = 'feed') => { const c = new pg.Client({ host: SOCK, user: 'postgres', database: db }); c.on('error', () => {}); await c.connect(); try { const r = await c.query(q); return r.rows; } finally { await c.end(); } };

// ---- an invented list: three sources, 3,000 jobs
const make = (more) => { const r = spawnSync('python3', ['-I', '-c', `
import duckdb, hashlib, json, os, sys
o = json.loads(sys.argv[1]); d = o['dir']; os.makedirs(d, exist_ok=True); c = duckdb.connect(); m = {'generated_at': o['day'], 'by_ats': {}}
towns = [('Dallas','TX'),('Austin','TX'),('Chicago','IL'),('Denver','CO'),('Boise','ID'),('Miami','FL'),('Atlanta','GA'),('Seattle','WA')]; work = ['Store Manager','Registered Nurse','Warehouse Associate','Accountant']
body = 'Requirements:\\n* 2 years of retail experience\\n* Cash handling and inventory management\\n* Microsoft Excel\\n* Visual merchandising\\n* Valid driver\\'s license\\n'
for k, s in enumerate(['greenhouse', 'lever', 'paycor']):
    n = int(1000 * o.get('share', 1)); rows = []
    for i in range(n):
        t = towns[i % 8]; rows.append((f'{s}:{i}', work[i % 4] + ' ' + o.get('word', '') , f'Firm {s} {i}', s, f'{t[0]}, {t[1]}, US', 'US', False, 20.0, 24.0, 'USD', 'HOUR', o['age'] if o.get('age') else i % 20, f'https://jobs.example.com/{s}/{i}', 'FULL_TIME', '' if o.get('nobody') else body))
    c.execute('create or replace table j (global_id varchar, title varchar, company varchar, ats_type varchar, location varchar, country_iso varchar, is_remote boolean, salary_min double, salary_max double, salary_currency varchar, salary_period varchar, age int, url varchar, employment_type varchar, description varchar)')
    c.executemany('insert into j values (' + ','.join('?' * 15) + ')', rows); f = f'{d}/{s}.parquet'
    c.execute(f"copy (select * exclude (age, url, description), url ${more.nocol ? 'as link' : ''}, url as apply_url, description ${more.nocol ? 'as text' : ''}, cast(now() - to_days(age) as varchar) as posted_at, null::varchar as application_deadline, false as is_stale from j) to '{f}' (format parquet)")
    sha = hashlib.sha256(open(f, 'rb').read()).hexdigest()
    if o.get('cut'): open(f, 'r+b').truncate(os.path.getsize(f) // 2)
    m['by_ats'][s] = {'parquet': f'http://127.0.0.1:${PORT}/{s}.parquet', 'parquet_sha256': sha, 'rows': o.get('says', n)}
json.dump(m, open(d + '/manifest.json', 'w'))
`, JSON.stringify({ dir: LIST, day: new Date().toISOString(), ...more })], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); };
let away = false, slow = 0; createServer(async (q, s) => { if (slow) await wait(slow); const f = LIST + q.url; if (away || !existsSync(f)) { s.writeHead(away ? 503 : 404); return s.end(); } const all = readFileSync(f), m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || ''); if (!m) { s.writeHead(200, { 'Content-Length': all.length, 'Accept-Ranges': 'bytes' }); return s.end(q.method === 'HEAD' ? '' : all); } const a = +m[1], b = m[2] ? Math.min(+m[2], all.length - 1) : all.length - 1; s.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${all.length}`, 'Content-Length': b - a + 1, 'Accept-Ranges': 'bytes' }); s.end(q.method === 'HEAD' ? '' : all.subarray(a, b + 1)); }).listen(PORT, '127.0.0.1');
const env = { ...process.env, JOB_FEED_FIRST_GB: '2', FEED_HOME: HOME, PGHOST: SOCK, JOB_FEED_LIST: `http://127.0.0.1:${PORT}/`, http_proxy: '', HTTP_PROXY: '', https_proxy: '', HTTPS_PROXY: '', no_proxy: '*' };
// the unit would start `python` from its own folder; here a small stand-in points to python3
mkdirSync(T + '/bin'); writeFileSync(T + '/bin/python', '#!/bin/sh\nexec python3 "$@"\n', { mode: 0o755 }); env.PATH = T + '/bin:' + env.PATH;
const state = () => JSON.parse(readFileSync(HOME + '/state/refresh.json', 'utf8'));
function start(word = 'run') { if (word) writeFileSync(HOME + '/state/now', word); const c = spawn(process.execPath, [at('./refresh.mjs')], { env, stdio: ['ignore', 'pipe', 'pipe'] }); c.said = ''; c.stdout.on('data', (b) => { c.said += b; }); c.stderr.on('data', (b) => { c.said += b; }); c.done = new Promise((yes) => c.on('close', (code, sig) => yes(code ?? sig))); return c; }
const refresh = async (word) => { const c = start(word), code = await c.done; return { code, said: c.said.slice(-500), ...state() }; };
const live = async () => (await sql("select count(*)::int n, md5(string_agg(id || ':' || mark, ',' order by id)) as sum, (select loaded_at from job_feed_settings) as at from job_feed_jobs"))[0], words = async (last) => says({ db: true, loaded: (await live()).at, last }).text.split('\n')[1];
const half = async () => (await sql("select to_regclass('public.job_feed_jobs_next') is not null as x"))[0].x;

await up();
await sql('create role feed_load login; create role feed_app login;', 'postgres'); await sql('create database feed owner feed_load', 'postgres'); await sql('grant create, usage on schema public to feed_load'); await sql('set role feed_load;' + schema().replace('revoke all on schema public from public; grant usage on schema public to feed_app;', '')); await sql('grant usage on schema public to feed_app');
let r, was;
env.JOB_FEED_FIRST_GB = '999999'; r = await refresh(); ok('no room on the disk: it does not even start, and says so', r.code === 5 && /NOT ENOUGH ROOM/.test(r.why) && /NOT ENOUGH ROOM/.test(says({ db: true, loaded: null, last: r }).text) && !existsSync(HOME + '/work/raw'), r); env.JOB_FEED_FIRST_GB = '2';
away = true; r = await refresh(); ok('the very first day, and the list is away: an alarm, no list', r.code !== 0 && r.result === 'failed' && /first load failed/.test(await words(r)), r); away = false;
make({ cut: true }); r = await refresh(); ok('the very first day, and every file is cut off: not taken as the first list', r.code !== 0 && /could not be read/.test(r.why) && (await live()).n === 0, r);
make({}); r = await refresh(); was = await live(); ok('a good first day', r.code === 0 && was.n === 3000 && (await words(r)) === 'list up to date', [r, was]);
const same = async (name, r, good) => { const now = await live(); ok(name, good(r) && now.n === was.n && now.sum === was.sum && String(now.at) === String(was.at) && !(await half()), { r, now, was }); };
r = await refresh(null); ok('asked again by the timer after a good run: nothing is done', r.code === 0 && /nothing to do/.test(r.said), r);
away = true; await same('the list is away', await refresh(), (x) => x.code !== 0 && x.result === 'failed'); away = false;
make({ word: 'II', cut: true }); r = await refresh(); ok('every file cut off: yesterday\'s jobs stay, and somebody is told', (await live()).n === 3000 && (await live()).sum === was.sum && /not fresh/.test(await words(r)), r); was = await live();
make({ word: 'II', nocol: true }); r = await refresh(); ok('columns renamed: yesterday\'s jobs stay, and somebody is told', (await live()).sum === was.sum && /not fresh/.test(await words(r)), r); was = await live();
make({ word: 'II', says: 5000 }); r = await refresh(); ok('files with far fewer rows than the list says: the same', (await live()).sum === was.sum && /not fresh/.test(await words(r)), r); was = await live();
make({ word: 'II', nobody: true }); await same('the texts are empty', await refresh(), (x) => x.code === 4 && /it looks wrong/.test(x.why) && /refresh failed/.test(says({ db: true, loaded: was.at, last: x }).text));
make({ word: 'II', share: .3 }); r = await refresh(); await same('a third of the jobs, the day after empty texts: the list stays', r, (x) => x.code !== 0 && x.result === 'failed');
make({ word: 'III', share: .55 }); await same('every source a bit over half', await refresh(), (x) => x.code === 4 && /only \d+ jobs/.test(x.why));
r = await refresh('accept'); was = await live(); ok('the same, after a person looked', r.code === 0 && was.n === 1650, [r, was]);
await sql("update job_feed_jobs set closed_at = now(), checked_at = now() where id = (select min(id) from job_feed_jobs)"); r = await refresh(); ok('a job somebody found closed stays closed in the next list', r.code === 0 && (await sql('select count(*)::int n, min(id) = (select min(id) from job_feed_jobs) as same from job_feed_jobs where closed_at is not null'))[0].same === true, r); was = await live();
make({ word: 'IV' }); await same('twice as many as yesterday: copies?', await refresh(), (x) => x.code === 4 && /copies/.test(x.why)); r = await refresh('accept'); was = await live(); ok('and back to full size', was.n === 3000, r);
// ---- kills. A pause before the swap would make this easy; these are cut at whatever moment it is
const mid = async (name, when, kill) => { make({ word: name }); const c = start(); for (let i = 0; i < 400 && !(await when(c)); i++) await wait(20); await kill(c); const code = await c.done; return code; };
const ended = () => spawnSync(process.execPath, [at('./refresh.mjs'), '--ended'], { env: { ...env, SERVICE_RESULT: 'signal' } });
const loading = async () => (await sql("select 1 from pg_stat_activity where usename = 'feed_load'")).length > 0;
let code = await mid('V', async () => existsSync(HOME + '/work/jobs-0.part'), (c) => c.kill('SIGKILL')); ok('killed while trimming: said so afterwards', state().result === 'running' && !ended().status && /stopped in the middle/.test(state().why), state()); await same('  and the list is as before', state(), () => code === 'SIGKILL');
code = await mid('VI', loading, (c) => c.kill('SIGKILL')); await wait(500); ended(); await same('killed while loading', state(), (x) => code === 'SIGKILL' && x.result === 'failed');
code = await mid('VII', loading, async (c) => { c.kill('SIGTERM'); }); await wait(300); await same('stopped by the system while loading: it says so itself', state(), (x) => code === 5 && /stopped from outside/.test(x.why));
code = await mid('VIII', loading, async () => { base.kill('SIGKILL'); await wait(1500); rmSync(T + '/pg/db/postmaster.pid', { force: true }); await up(); }); await same('the database killed while loading, and started again', state(), (x) => code !== 0 && x.result === 'failed');
writeFileSync(HOME + '/work/state.json', '{"sources": {"lev'); r = await refresh(); was = await live(); ok('half a state file from a power cut does not stop the next day', r.code === 0 && was.n === 3000 && (await sql("select count(*)::int n from job_feed_jobs where title like '%VIII'"))[0].n === 3000, r);
r = readdirSync(HOME + '/work'); ok('nothing half made is left in the folder', !r.some((f) => /tmp|part|jobs-/.test(f)), r);
base.kill('SIGINT'); await wait(500); rmSync(T, { recursive: true, force: true }); console.log(bad ? `${bad} of ${n} failed` : `BAD DAYS: ALL ${n} PASS`); process.exit(bad ? 1 : 0);
