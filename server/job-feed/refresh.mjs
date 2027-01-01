// refresh.mjs (12-30): the whole daily run, on the server: read the free list (1_read.py), trim it (2_trim.mjs), build and swap (load.mjs).
// Started by job-feed-refresh.timer. A failed run is tried again by systemd an hour later, twice; the live list stays. The result is in state/refresh.json,
// which /job-feed/health turns into plain words for the watcher. guard.mjs watches the room all the time and stops the run when it gets short.
//   node server/job-feed/refresh.mjs             does nothing when the last good run is less than 12 hours old (the timer also fires after a restart of the machine)
//   state/now (made by `ctl.sh refresh`)         run anyway; with the word "accept" in it: a person looked, take the list although it looks wrong
//   node server/job-feed/refresh.mjs --ended     after every run: one that was killed cannot say so itself, this does it
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { connect, load } from './load.mjs';
import { makePay } from './pay.mjs';
import { seen, tight, watch } from './guard.mjs';
const HOME = process.env.FEED_HOME || '/srv/job-feed', DIR = HOME + '/work', FILE = HOME + '/state/refresh.json', NOW = HOME + '/state/now', at = (p) => fileURLToPath(new URL('../../' + p, import.meta.url)), DAYS = '30', GROWS = 5, started = Date.now();
let before = {}; try { before = JSON.parse(readFileSync(FILE, 'utf8')); } catch {}
const seconds = () => Math.round((Date.now() - started) / 1000);
const keep = (o) => { const t = JSON.stringify({ started: new Date(started).toISOString(), ...o, seconds: seconds() }, null, 1); try { writeFileSync(FILE + '.part', t, { mode: 0o644 }); renameSync(FILE + '.part', FILE); } catch (e) { console.error('the result could not be written: ' + e.code); } };

if (process.argv.includes('--ended')) {
  if (before.result === 'running') { writeFileSync(FILE, JSON.stringify({ ...before, result: 'failed', why: `stopped in the middle (${process.env.SERVICE_RESULT || 'killed'}${process.env.EXIT_STATUS ? ', ' + process.env.EXIT_STATUS : ''})` }, null, 1)); console.error('ALARM: the refresh was stopped in the middle. The live list was not changed.'); }
  process.exit(0);
}
let asked = null; try { asked = readFileSync(NOW, 'utf8'); rmSync(NOW); } catch {}
const accept = /accept/.test(asked || '') || process.argv.includes('--accept');
if (asked === null && !accept && before.result === 'good' && started - Date.parse(before.good) < 12 * 3600000) { console.log('the list is from ' + before.good + ': nothing to do'); process.exit(0); }

let kid = null, over = false;
const fail = (why, code = 1) => { if (over) return new Promise(() => {}); over = true; clean(); console.error('ALARM: ' + why + '. The live list was not changed.'); keep({ result: 'failed', why, good: before.good, kept: before.kept }); process.exit(code); };
const clean = () => { let all = []; try { all = readdirSync(DIR); } catch {} for (const f of all) if (/^tmp\d?$|^jobs-\d|^jobs\.part$/.test(f)) rmSync(DIR + '/' + f, { recursive: true, force: true }); };      // a gigabyte of half made files must not stand in the way of the next try
// a process group of its own, so that stopping it also stops the programs it started
const run = (cmd, args) => new Promise((yes) => { const c = kid = spawn(cmd, args, { cwd: HOME, stdio: ['ignore', 'inherit', 'inherit'], detached: true }); c.on('close', (code, sig) => { kid = null; yes(code ?? sig); }); c.on('error', (e) => { kid = null; yes(e.code); }); });
const stop = (why) => { if (kid) try { process.kill(-kid.pid, 'SIGKILL'); } catch {} return fail(why, 5); };   // the database rolls an unfinished table back when this process ends
process.on('SIGTERM', () => stop('stopped from outside'));

mkdirSync(DIR, { recursive: true }); keep({ result: 'running', good: before.good, kept: before.kept }); clean();
// The first day needs room for everything; a later day has the raw files already and makes room by dropping the list before the live one
const first = !existsSync(DIR + '/jobs.ndjson.gz'), least = { disk: +(process.env.JOB_FEED_FIRST_GB || (first ? 10 : 3)), root: 8.0, mem: 6 };
const short = tight(seen(HOME), least); if (short) await fail(short, 5);
watch(HOME, stop);

const read = await run('python', [at('scripts/job_feed/1_read.py'), '--dir', DIR, '--days', DAYS, ...(accept ? ['--accept'] : [])]); if (read !== 0 && read !== 3) await fail(`reading the list stopped (${read})`);
let state; try { state = JSON.parse(readFileSync(DIR + '/state.json', 'utf8')); } catch { await fail('reading the list left no result'); }
const read_s = seconds(); if (state.lost > state.wanted * .1 && !accept) await fail(`${Math.round(state.lost / state.wanted * 100)} percent of the list could not be read: ${(state.kept_old || []).slice(0, 3).join('; ')}`);
const trim = await run(process.execPath, ['--max-old-space-size=2500', at('scripts/job_feed/2_trim.mjs'), '--dir', DIR, '--days', DAYS, '--parts', '2', '--pack']); if (trim !== 0) await fail(`trimming the list stopped (${trim})`);
const trim_s = seconds() - read_s, packed = statSync(DIR + '/jobs.ndjson.gz').size / 1073741824; let r;
try { const db = await connect(); r = await load(db, DIR + '/jobs.ndjson.gz', { accept, log: console.log, room: () => { const why = tight(seen(HOME), { disk: packed * GROWS + 1, mem: 2 }); if (why) throw Object.assign(new Error(why), { room: true }); } }); r.pay = await makePay(db, console.log); await db.end(); } catch (e) { await fail(e.looks || e.room ? e.message : 'loading stopped: ' + (e.code || e.message), e.looks ? 4 : e.room ? 5 : 1); }
// A source that was kept from an earlier day is normal for a day; for 3 days, or a big one, somebody is told
const kept = {}; for (const k of state.kept_old || []) { const n = k.split(':')[0]; kept[n] = before.kept?.[n] || new Date().toISOString().slice(0, 10); }
const total = Object.values(state.sources).reduce((n, s) => n + s.us, 0), late = Object.entries(kept).filter(([n, since]) => !state.sources[n] ? !state.kept_old.includes(n + ': not in the list today') : state.sources[n].us > total * .05 || Date.now() - Date.parse(since) > 3 * 86400000).map(([n]) => n);
over = true; keep({ result: 'good', ...r, read_s, trim_s, source_made: state.generated_at, kept, attention: late.length ? 'some sources are not fresh: ' + late.join(', ') : undefined, good: new Date().toISOString() });
console.log('GOOD', JSON.stringify(r)); process.exit(0);
