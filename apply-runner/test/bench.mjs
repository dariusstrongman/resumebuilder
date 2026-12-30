// How much one machine carries. N jobs of N people on Greenhouse copies, all in the line at once, for several numbers of browsers at a time.
//   node bench.mjs --jobs=200 --slots=16 [--mix] [--slow]      one line of JSON per run
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const flag = (name, or) => process.argv.find((each) => each.startsWith(`--${name}`))?.split('=')[1] ?? (process.argv.includes('--' + name) ? true : or);
const JOBS = +flag('jobs', 200), SLOTS = +flag('slots', 8), MIX = !!flag('mix'), SLOW = +flag('slow', 0), sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const line = (child) => new Promise((done) => { let text = ''; child.stdout.on('data', (part) => { text += part; const at = text.split('\n').find((each) => each.startsWith('{')); if (at) done(JSON.parse(at)); }); });
const company = spawn(process.execPath, [path.join(import.meta.dirname, 'fake-company.cjs')], { stdio: ['ignore', 'pipe', 'inherit'] }), { port, control, engine: ENGINE } = await line(company);
const { Box } = await import('../src/box.mjs'), { loadEngine } = await import('../src/engine.mjs'), { Store } = await import('../src/store.mjs');
process.env.BUILT = ENGINE;
// the invented people and links come from the extension's tests, without starting its server a second time
const { application, uuid } = createRequire(import.meta.url)('../../extension/tests/apply/world.cjs');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bench-')), key = randomBytes(32).toString('hex'), file = path.join(dir, 'queue.db'), systems = MIX ? ['greenhouse', 'lever', 'hireology', 'steps'] : ['greenhouse'];
const switches = Object.fromEntries(systems.map((id) => [id, { server: 'on', why: 'test' }])); const modes = { auto: { open: true } }; fs.writeFileSync(path.join(dir, 's.json'), JSON.stringify(switches)); fs.writeFileSync(path.join(dir, 'm.json'), JSON.stringify(modes));
const store = new Store(file, new Box(key), await loadEngine(ENGINE), { switches, modes });
if (SLOW) await fetch(`http://127.0.0.1:${control}`, { method: 'POST', body: JSON.stringify({ all: { slow: SLOW, wait: SLOW } }) });
const FACTS = { authorized: 'yes', sponsor: 'no', texts: 'no', referred: 'no', gender: 'decline', race: 'decline', veteran: 'decline', disability: 'decline', hispanic: 'decline' };
for (let i = 0; i < JOBS; i++) { store.person('p' + i, { mode: 'auto' }); const said = await store.add('p' + i, application(systems[i % systems.length], 5000 + i), { facts: FACTS }); if (!said.ok) throw new Error(said.reason); }
// ---- the runner and all its browsers, and nothing else: /proc of its whole family ----
const TICK = 100, stat = (id) => { try { const text = fs.readFileSync(`/proc/${id}/stat`, 'utf8'), part = text.slice(text.lastIndexOf(')') + 2).split(' '); return { parent: +part[1], cpu: +part[11] + +part[12], gone: +part[13] + +part[14] }; } catch (_) { return null; } };
const family = (root) => { const all = new Map(fs.readdirSync('/proc').filter((id) => /^\d+$/.test(id)).map((id) => [+id, stat(id)]).filter(([, each]) => each)), mine = new Set([root]); for (let more = true; more;) { more = false; for (const [id, { parent }] of all) if (!mine.has(id) && mine.has(parent)) { mine.add(id); more = true; } } return mine; };
const memory = (ids) => { let sum = 0; for (const id of ids) try { sum += +fs.readFileSync(`/proc/${id}/smaps_rollup`, 'utf8').match(/^Pss:\s+(\d+)/m)[1]; } catch (_) { /* gone */ } return sum / 1024; };
const machine = () => { const [, ...n] = fs.readFileSync('/proc/stat', 'utf8').split('\n')[0].split(/\s+/).map(Number); return { all: n.slice(0, 8).reduce((a, b) => a + b, 0), idle: n[3] + n[4] }; };
const began = Date.now(), before = machine();
const runner = spawn(process.execPath, [path.join(import.meta.dirname, '../src/main.mjs')], { env: { ...process.env, RUNNER_KEY: key, RUNNER_DB: file, RUNNER_ENGINE: ENGINE, RUNNER_LOCAL: String(port), RUNNER_SLOTS: String(SLOTS), RUNNER_PER_HOST: '1000', RUNNER_SANDBOX: process.getuid() ? 'on' : 'off', RUNNER_SWITCHES: path.join(dir, 's.json'), RUNNER_MODES: path.join(dir, 'm.json'), RUNNER_TEMP: path.join(dir, 'temp') }, stdio: ['ignore', 'pipe', 'inherit'] });
const sizes = [], cpu = new Map(); let least = Infinity;
const free = () => +fs.readFileSync('/proc/meminfo', 'utf8').match(/MemAvailable:\s+(\d+)/)[1] / 1024, start = free();
for (let turn = 0; ; turn++) {
  const ids = family(runner.pid);
  for (const id of ids) { const now = stat(id); if (now) cpu.set(id, now.cpu); }
  if (turn % 4 === 0) { sizes.push({ mb: memory(ids), open: store.get("select count(*) n from jobs where step in ('opening','filling','SUBMITTING')").n }); least = Math.min(least, free()); }
  if (!store.get("select count(*) n from jobs where step in ('queued','opening','filling','SUBMITTING')").n || Date.now() - began > 540000) break;
  await sleep(250);
}
const seconds = (Date.now() - began) / 1000, after = machine(), got = (await fetch(`http://127.0.0.1:${control}`).then((each) => each.json())).got;
const times = store.all('select id, state, wrapped, person, ended_at, step, code from jobs').map((row) => { const { job } = store.read({ ...row, packet: null }); return { ms: job.endedAt - job.startedAt, step: row.step, code: row.code, tries: job.tries }; }), took = times.filter((each) => each.step === 'sent').map((each) => each.ms).sort((a, b) => a - b);
const full = sizes.filter((each) => each.open >= Math.min(SLOTS, JOBS) * 0.9), mb = (full.length ? full : sizes).map((each) => each.mb).sort((a, b) => a - b), ends = {}; for (const each of times) ends[[each.step, each.code].filter(Boolean).join(' ')] = (ends[[each.step, each.code].filter(Boolean).join(' ')] || 0) + 1;
const cores = os.cpus().length, busy = ((after.all - after.idle) - (before.all - before.idle)) / TICK;
console.log(JSON.stringify({ jobs: JOBS, slots: SLOTS, mix: MIX, slow: SLOW, seconds: +seconds.toFixed(1), perMinute: +(JOBS / seconds * 60).toFixed(1), ends, companyGot: Object.values(got).reduce((a, b) => a + b, 0), twice: Object.values(got).filter((each) => each > 1).length, again: times.filter((each) => each.tries > 1).length,
  middleSeconds: +(took[took.length >> 1] / 1000).toFixed(1), slowestSeconds: +(took.at(-1) / 1000).toFixed(1), middleMB: Math.round(mb[mb.length >> 1]), mostMB: Math.round(mb.at(-1)), mbPerJob: Math.round(mb[mb.length >> 1] / Math.min(SLOTS, JOBS)), leastFreeMB: Math.round(least), freeAtStartMB: Math.round(start),
  machineCpuSecondsPerJob: +(busy / JOBS).toFixed(2), cpuBusy: Math.round(busy / (seconds * cores) * 100) }));
runner.kill(); company.kill(); await sleep(1500); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); process.exit();
