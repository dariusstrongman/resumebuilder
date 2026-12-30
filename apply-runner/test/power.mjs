// Many applications, while the runner is killed and started again and again. Every job must reach the company exactly once, or end honestly without a second send.
//   node power.mjs --jobs=200 --kills=6      The person who runs it may also kill the browser containers or the launcher
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { sleep, until, uuid, world, ON, OPEN } from './kit.mjs';
const flag = (name, or) => +(process.argv.find((each) => each.startsWith(`--${name}=`))?.split('=')[1] ?? or), JOBS = flag('jobs', 200), KILLS = flag('kills', 6), SLOTS = flag('slots', 6);
const w = await world({ lease: 6000 }), { company } = w, systems = ['greenhouse', 'lever', 'hireology', 'steps'], began = Date.now(); let runner, starts = 0;
fs.writeFileSync(path.join(w.dir, 'switches.json'), JSON.stringify(ON)); fs.writeFileSync(path.join(w.dir, 'modes.json'), JSON.stringify(OPEN));
const start = () => new Promise((done) => { runner = spawn(process.execPath, [path.join(import.meta.dirname, '../src/main.mjs')], { env: { ...process.env, RUNNER_KEY: w.key, RUNNER_DB: w.file, RUNNER_ENGINE: process.env.BUILT, RUNNER_LOCAL: String(company.port), RUNNER_NAME: 'p' + ++starts, RUNNER_SLOTS: String(SLOTS), RUNNER_LEASE: '6000', RUNNER_PER_HOST: '50', RUNNER_SWITCHES: path.join(w.dir, 'switches.json'), RUNNER_MODES: path.join(w.dir, 'modes.json'), RUNNER_TEMP: path.join(w.dir, 'temp') }, stdio: ['ignore', 'pipe', 'ignore'] }); runner.stdout.once('data', done); });
for (let n = 0; n < JOBS; n++) { w.person('p' + n); await w.add('p' + n, systems[n % 4], 1000 + n); }
const left = () => w.store.db.prepare("select count(*) n from jobs where step in ('queued','opening','filling','SUBMITTING')").get().n;
await start();
for (let kill = 1; kill <= KILLS; kill++) { await until(() => left() <= JOBS - Math.floor(JOBS * kill / (KILLS + 1)), JOBS * 6000); await sleep(Math.random() * 2000); runner.kill('SIGKILL'); await sleep(1500); await start(); }
await until(() => !left(), Math.max(300000, JOBS * 9000)); runner.kill(); await sleep(1500);
const ends = {}, wrong = [];
for (let n = 0; n < JOBS; n++) { const { step, code, job } = w.state(1000 + n), got = company.count(systems[n % 4] === 'lever' ? uuid(1000 + n) : 1000 + n), key = `${step}${code ? ' ' + code : ''}, company got ${got}`; ends[key] = (ends[key] || 0) + 1; if (got > 1 || step === 'sent' && got !== 1 || step === 'queued' || code === 'stuck' && job.tries < 2) wrong.push([n, step, code, got, job.tries]); }
console.log(JSON.stringify({ jobs: JOBS, killed: KILLS, seconds: Math.round((Date.now() - began) / 1000), ends, sentTwice: wrong.filter(([, , , got]) => got > 1).length, handedBack: Object.entries(ends).filter(([key]) => /^needs/.test(key)).reduce((sum, [, n]) => sum + n, 0), wrong: wrong.length, first: wrong.slice(0, 10) }));
process.exit(wrong.length ? 1 : 0);
