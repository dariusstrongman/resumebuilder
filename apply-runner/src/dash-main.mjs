// The runner behind "Jobs for you", in a container without a network. RUNNER_REAL=yes: jobs go out through the gates door.mjs opens, one per job.
// Without it a fake company in this container picks up at the end of every way the door opens. Everything else is the same, but for one thing: its certificate is its own (trust).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { Autopilot, wipe } from './autopilot.mjs';
import { madeUp } from './autopilot-maker.mjs';
import { formLook } from './form-look.mjs';
import { queueOf } from './autopilot-queue.mjs';
import { searchList, searchOver } from './autopilot-search.mjs';
import { Box } from './box.mjs';
import { browsers } from './boxes.mjs';
import { dashboard } from './dashboard.mjs';
import { loadEngine } from './engine.mjs';
import { Runner } from './runner.mjs';
import { Store } from './store.mjs';

const env = process.env, real = env.RUNNER_REAL === 'yes', systems = ['greenhouse'];
const fake = real ? null : createRequire(import.meta.url)('../test/fake-company.cjs'), company = await fake?.start();
const engine = await loadEngine(path.resolve(env.RUNNER_ENGINE || path.join(import.meta.dirname, '../../extension-build/unpacked-apply')));
const secret = fs.readFileSync(env.RUNNER_SECRET, 'utf8').trim(), box = new Box(fs.readFileSync(env.RUNNER_KEY_FILE, 'utf8').trim());
const store = new Store(env.RUNNER_DB, box, engine, { switches: Object.fromEntries(systems.map((id) => [id, { server: 'on', why: 'one job at a time, only for chosen members (door.mjs)' }])), modes: { review: { open: true } }, stopFile: env.RUNNER_STOP || '', gaps: { company: 20000, system: 3000 }, perPerson: 3, rulesDaily: +env.RUNNER_DAILY_RULES || 3, laneFile: env.RUNNER_LANE || '' });
// practice and real jobs each have their own file. "Delete everything" empties both, and what is past its time goes from both
const other = path.join(path.dirname(env.RUNNER_DB), path.basename(env.RUNNER_DB) === 'practice.db' ? 'queue.db' : 'practice.db'), beside = fs.existsSync(other) ? new Store(other, box, engine) : null;
if (beside) { const sweep = () => { try { beside.purge(); } catch (error) { console.error(JSON.stringify({ error: 'the other file: ' + String(error.message).slice(0, 80) })); } }; sweep(); setInterval(sweep, 3600000).unref(); }
const ways = new Map();
if (!real) {   // the door brings the way as for a real job, by the same code; only who picks up at its end is this one. It says what it got, for the public check
  company.onArrive = (which, count, body) => console.log(JSON.stringify({ arrived: which, count, ...(fake.SHIFT(which) ? { shift: JSON.stringify(body).match(/Any shift[^"]*/)?.[0] || null } : {}) }));
  const stand = path.join(path.dirname(env.RUNNER_SOCKET), 'company.sock'); fs.rmSync(stand, { force: true });
  await new Promise((done) => net.createServer((from) => { const to = net.connect(company.port, '127.0.0.1'); from.pipe(to).pipe(from); for (const end of [from, to]) end.on('error', () => { from.destroy(); to.destroy(); }); }).listen(stand, done)); fs.chmodSync(stand, 0o666);
}
// How many at once: the number in stop/slots, changed without a restart (dash.sh slots 4); 2 without one. None at all while the machine is tight: launcher.py writes down every few seconds
// how much memory is left, what all browsers take together, and how fast the job list answers
const room = () => {
  let want = 2; try { want = Math.max(1, Math.min(4, parseInt(fs.readFileSync('/stop/slots', 'utf8'), 10) || 2)); } catch (_) { /* no file: 2 */ }
  try { const now = JSON.parse(fs.readFileSync('/launch/room.json', 'utf8')); if (Date.now() - now.at * 1000 < 60000 && (now.free < 3000 || now.ours > 3200 || now.slow === true)) return 0; } catch (_) { /* nobody measures */ }
  return want;
};
const runner = new Runner({ store, engine, chromium: browsers(), ways: (id) => ways.get(id) || null, trust: real ? false : 'fake', name: 'dash', slots: +env.RUNNER_SLOTS || 4, perHost: +env.RUNNER_SLOTS || 4, mostWaiting: 2, holdMs: 15 * 60000, temp: env.RUNNER_TEMP || '/tmp/apply-runner', robots: true,
  hooks: { room, error: (error) => console.error(JSON.stringify({ error: String(error.message).split('\n')[0].replace(/https?:\S+/g, 'address').slice(0, 160) })) } });
// Autopilot: only with RUNNER_AUTOPILOT=yes, and then still off until the switch file says on and names the people. Practice picks from a list of invented jobs, never from the real search, and has a
// file of its own: a yes given in practice is no yes for real jobs. "Delete everything" empties both files, also when Autopilot does not run
const oops = (error) => console.error(JSON.stringify({ error: 'autopilot: ' + String(error.message).split('\n')[0].replace(/https?:\S+/g, 'address').slice(0, 120) }));
const pilots = ['autopilot.db', 'autopilot-practice.db'].map((name) => path.join(path.dirname(env.RUNNER_DB), name)), rulesDaily = +env.RUNNER_DAILY_RULES || 3;
// maker: nobody makes real resumes for it yet. Until there is one, a real job waits in the queue and nothing is sent. Practice gets a made-up one
const pilot = env.RUNNER_AUTOPILOT === 'yes' ? new Autopilot({ file: pilots[real ? 0 : 1], box, queue: queueOf(store, beside, (person) => web.cards(person)), search: real ? searchOver(env.RUNNER_SEARCH) : searchList(env.RUNNER_AUTOPILOT_JOBS), form: formLook(runner), maker: real ? null : madeUp(), switchFile: env.RUNNER_AUTOPILOT_ON || '', maxDay: rulesDaily, error: oops }) : null;
if (pilot) store.mayGo = (person, id) => pilot.mayGo(person, id);
const web = dashboard({ limit: +env.RUNNER_DAILY || 10, store, beside, pilot, forgetMore: (person) => { for (const file of pilots) if (fs.existsSync(file)) wipe(file, person); }, runner, secret, ways, systems, real });
fs.rmSync(env.RUNNER_SOCKET, { force: true });
await web.listen(env.RUNNER_SOCKET); fs.chmodSync(env.RUNNER_SOCKET, 0o666);
runner.start(); pilot?.begins();
console.log(JSON.stringify({ ready: true, real }));
for (const name of ['SIGTERM', 'SIGINT']) process.on(name, async () => { setTimeout(() => process.exit(1), 8000).unref(); pilot?.ends(); await runner.stop(); web.stop(); company?.stop(); process.exit(0); });
