// refresh.mjs (12-30): the whole daily run, on the server: read the free list (1_read.py), trim it (2_trim.mjs), build and swap (load.mjs).
// Started by job-feed-refresh.timer. A failed run is tried again by systemd an hour later, twice; the live list stays. The result is in state/refresh.json,
// which /job-feed/health turns into plain words for the watcher.      node server/job-feed/refresh.mjs [--accept]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connect, load } from './load.mjs';
const HOME = process.env.FEED_HOME || '/srv/job-feed', DIR = HOME + '/work', FILE = HOME + '/state/refresh.json', at = (p) => fileURLToPath(new URL('../../' + p, import.meta.url)), DAYS = '30', started = Date.now();
mkdirSync(DIR, { recursive: true });
const before = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}, seconds = () => Math.round((Date.now() - started) / 1000);
const keep = (o) => { writeFileSync(FILE + '.part', JSON.stringify({ started: new Date(started).toISOString(), ...o, seconds: seconds() }, null, 1), { mode: 0o644 }); renameSync(FILE + '.part', FILE); };
const run = (cmd, args) => new Promise((yes) => { const c = spawn(cmd, args, { cwd: HOME, stdio: ['ignore', 'inherit', 'inherit'] }); c.on('close', (code, sig) => yes(code ?? sig)); c.on('error', (e) => yes(e.code)); });
const fail = (why, code = 1) => { console.error('STOP: ' + why + '. The live list was not changed.'); keep({ result: 'failed', why, good: before.good }); process.exit(code); };

for (const d of ['tmp', 'tmp0', 'tmp1', 'tmp2', 'tmp3']) rmSync(DIR + '/' + d, { recursive: true, force: true });   // what a killed run left
const read = await run('python', [at('scripts/job_feed/1_read.py'), '--dir', DIR, '--days', DAYS]); if (read !== 0 && read !== 3) fail(`reading the list stopped (${read})`);
const state = JSON.parse(readFileSync(DIR + '/state.json', 'utf8')), read_s = seconds();
const trim = await run(process.execPath, ['--max-old-space-size=3000', at('scripts/job_feed/2_trim.mjs'), '--dir', DIR, '--days', DAYS, '--parts', '2', '--pack']); if (trim !== 0) fail(`trimming the list stopped (${trim})`);
const trim_s = seconds() - read_s; let r;
try { const db = await connect(); r = await load(db, DIR + '/jobs.ndjson.gz', { accept: process.argv.includes('--accept'), log: console.log }); await db.end(); } catch (e) { fail(e.looks ? e.message : 'loading stopped: ' + (e.code || e.message), e.looks ? 4 : 1); }
// A source that was kept from an earlier day is normal for a day; for 3 days, or a big one, somebody is told
const kept = {}; for (const k of state.kept_old || []) { const n = k.split(':')[0]; kept[n] = before.kept?.[n] || new Date().toISOString().slice(0, 10); }
const total = Object.values(state.sources).reduce((n, s) => n + s.us, 0), late = Object.entries(kept).filter(([n, since]) => state.sources[n] && ((state.sources[n].us > total * .05) || Date.now() - Date.parse(since) > 3 * 86400000)).map(([n]) => n);
keep({ result: 'good', ...r, read_s, trim_s, source_made: state.generated_at, kept, attention: late.length ? 'some sources are not fresh: ' + late.join(', ') : undefined, good: new Date().toISOString() });
console.log('GOOD', JSON.stringify(r)); process.exit(0);
