// The runner behind "Jobs for you", in a container without a network. RUNNER_REAL=yes: jobs go out through the gates door.mjs opens, one per job.
// Without it a fake company stands in the same container and answers for every address, so everything can be tried with nothing leaving.
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { Box } from './box.mjs';
import { browsers } from './boxes.mjs';
import { dashboard } from './dashboard.mjs';
import { loadEngine } from './engine.mjs';
import { openGate } from './gate.mjs';
import { Runner } from './runner.mjs';
import { Store } from './store.mjs';
import { hostsOf, jobOf } from './way.mjs';

const env = process.env, real = env.RUNNER_REAL === 'yes', systems = ['greenhouse'], companies = env.RUNNER_COMPANIES;
const fake = real ? null : createRequire(import.meta.url)('../test/fake-company.cjs'), company = await fake?.start();
const engine = await loadEngine(real ? path.resolve(env.RUNNER_ENGINE || path.join(import.meta.dirname, '../../extension-build/unpacked-apply')) : fake.ENGINE);
const secret = fs.readFileSync(env.RUNNER_SECRET, 'utf8').trim(), box = new Box(fs.readFileSync(env.RUNNER_KEY_FILE, 'utf8').trim());
const store = new Store(env.RUNNER_DB, box, engine, { switches: Object.fromEntries(systems.map((id) => [id, { server: 'on', why: 'one job at a time, only for chosen members (door.mjs)' }])), modes: { review: { open: true } }, stopFile: env.RUNNER_STOP || '' });
const ways = new Map();
if (!real) ways.make = async (id, link, file) => {   // the same way as a real one, only that every name ends at the fake company
  const job = jobOf(link), socket = randomBytes(8).toString('hex') + '.sock', until = Date.now() + 20 * 60000;
  if (!job) return;
  // the fake company says what it got, for the public check: a job number, how often, and the answer to its own shift question
  company.onArrive ||= (which, count, body) => console.log(JSON.stringify({ arrived: which, count, ...(fake.SHIFT(which) ? { shift: Object.entries(body.values || body.all || body).filter(([name]) => name.includes(fake.SHIFT_ID)).map(([, said]) => said)[0] ?? null } : {}) }));
  const number = job.path.match(/\d+$/)[0]; if (fake.SHIFT(number)) company.plan[number] ||= { shape: fake.shifts(fake.SHIFT(number)) };
  const was = ways.get(id); if (was?.gate.open && was.path === job.path && (was.file || !file)) { was.until = was.gate.extend(until); return; }   // as the door does it: a second press never takes the way from the first
  was?.gate.close();
  ways.set(id, { socket, until, system: job.system, path: job.path, file, gate: await openGate({ hosts: hostsOf(job.system, file), until, listen: path.join(companies, socket), dial: async () => net.connect(company.port, '127.0.0.1') }) });
};
const runner = new Runner({ store, engine, chromium: browsers(), ways: (id) => ways.get(id) || null, trust: real ? false : 'fake', name: 'dash', slots: 1, perHost: 1, mostWaiting: 2, holdMs: 15 * 60000, temp: env.RUNNER_TEMP || '/tmp/apply-runner', robots: true,
  hooks: { error: (error) => console.error(JSON.stringify({ error: String(error.message).split('\n')[0].replace(/https?:\S+/g, 'address').slice(0, 160) })) } });
const web = dashboard({ store, runner, secret, ways, systems });
fs.rmSync(env.RUNNER_SOCKET, { force: true });
await web.listen(env.RUNNER_SOCKET); fs.chmodSync(env.RUNNER_SOCKET, 0o666);
runner.start();
console.log(JSON.stringify({ ready: true, real }));
for (const name of ['SIGTERM', 'SIGINT']) process.on(name, async () => { setTimeout(() => process.exit(1), 8000).unref(); await runner.stop(); web.stop(); company?.stop(); process.exit(0); });
