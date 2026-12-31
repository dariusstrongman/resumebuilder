// Runners that die, freeze and meet. The company never gets an application twice, and every job has an honest end.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { report, sleep, until, world, ON, OPEN } from './kit.mjs';
const only = process.argv[2], w = await world({ lease: 4000 }), { company } = w, count = (n) => company.count(n), t = report('crash ' + (only || ''));
fs.writeFileSync(path.join(w.dir, 'switches.json'), JSON.stringify(ON)); fs.writeFileSync(path.join(w.dir, 'modes.json'), JSON.stringify(OPEN));
const alone = (name, more = {}) => new Promise((done) => {   // a runner in a process of its own, so it can be killed as when the power goes
  const child = spawn(process.execPath, [path.join(import.meta.dirname, '../src/main.mjs')], { env: { ...process.env, RUNNER_KEY: w.key, RUNNER_DB: w.file, RUNNER_ENGINE: w.engine.dir || process.env.BUILT, RUNNER_LOCAL: String(company.port), RUNNER_NAME: name, RUNNER_SLOTS: '1', RUNNER_LEASE: '4000', RUNNER_PER_HOST: '50',
    RUNNER_SWITCHES: path.join(w.dir, 'switches.json'), RUNNER_MODES: path.join(w.dir, 'modes.json'), RUNNER_TEMP: path.join(w.dir, 'temp'), RUNNER_SANDBOX: 'off', ...more }, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stderr.on('data', (part) => { if (!/ExperimentalWarning|trace-warnings/.test(part)) w.errors.push(String(part)); });
  child.stdout.once('data', () => done(child));
});
const cases = {
  async 'killed while filling in'() {
    w.person('ann'); await w.add('ann', 'steps', 201);
    const a = await alone('a'); await until(() => w.state(201).step === 'filling' && w.state(201).job.pages >= 1 && !w.state(201).job.turning, 20000); a.kill('SIGKILL');
    const b = await alone('b'), s = await w.settled(201, 40000);
    t.ok(s.step === 'sent' && count(201) === 1, 'killed while filling in: another runner starts over and sends it once', [s, count(201)]);
    b.kill();
  },
  // a "Next" that already sends the application, and a runner that dies before it can see that. Until December 30 the job was opened again and the company got it twice
  async 'killed after a "Next" that sends'() {
    w.person('amy'); await w.add('amy', 'steps', 205); company.plan[205] = { early: 'contact', lost: true };
    const a = await alone('a'); company.onReach = async (job) => { if (job === '205') { company.onReach = null; a.kill('SIGKILL'); } };
    await until(() => a.killed, 30000);
    const b = await alone('b'), s = await w.settled(205, 30000); await sleep(3000);
    t.ok(s.step === 'unconfirmed' && s.code === 'turned' && s.why && count(205) === 1, 'killed right after a "Next" that sends: never opened again', [s, count(205)]);
    await w.add('amy', 'steps', 205, { id: '00009205-2222-4333-8444-555555555555' }); const again = await w.settled(9205, 20000);
    t.ok(again.code === 'duplicate' && count(205) === 1, 'also not when it is put into the line once more', again);
    b.kill();
  },
  // the same on a system where nobody has seen yet that no "Next" sends: after any "Next" it is not opened a second time
  async 'killed on a system we do not know well'() {
    fs.writeFileSync(path.join(w.dir, 'switches.json'), JSON.stringify({ ...ON, steps: { ...ON.steps, restart: false } }));
    w.person('ada'); await w.add('ada', 'steps', 206);
    const a = await alone('a'); await until(() => w.state(206).job.pages >= 1 && !w.state(206).job.turning, 20000); a.kill('SIGKILL');
    const b = await alone('b'), s = await w.settled(206, 30000); fs.writeFileSync(path.join(w.dir, 'switches.json'), JSON.stringify(ON));
    t.ok(s.step === 'unconfirmed' && s.code === 'turned' && !count(206), 'killed after any "Next" on a system not marked as safe: the person looks', [s, count(206)]);
    b.kill();
  },
  async 'killed right after the click'() {
    w.person('bob'); await w.add('bob', 'greenhouse', 202); await w.add('bob', 'greenhouse', 203); company.plan[202] = { wait: 3000 };
    const a = await alone('a'); company.onReach = async (job) => { if (job === '202') a.kill('SIGKILL'); };
    await until(() => count(202) || a.killed, 40000); company.onReach = null;
    const b = await alone('b'), s = await w.settled(202, 20000), held = await w.settled(203, 20000);
    t.ok(s.step === 'unconfirmed' && s.code === 'cut' && count(202) <= 1, 'killed right after the click: not confirmed, never sent again', [s, count(202)]);
    t.ok(held.code === 'held' && !count(203), 'the next one of this person on that system waits', held);
    await sleep(6000); t.ok(count(202) === 1, 'and still only one after a while', count(202));
    b.kill();
  },
  async 'killed between the record and the click'() {
    w.person('cat'); await w.add('cat', 'greenhouse', 204);
    let runner; runner = await w.runner({ slots: 1, hooks: { submitting: async () => { runner.going = false; clearInterval(runner.beat); for (const each of runner.sessions.values()) await each.drop('killed'); } } });
    await until(() => w.state(204).step === 'SUBMITTING', 40000);
    const b = await alone('b'), s = await w.settled(204, 20000);
    t.ok(s.step === 'unconfirmed' && !count(204), 'killed between the record and the click: nothing went out, and we say we don\'t know', [s, count(204)]);
    b.kill();
  },
  async 'two runners, the same jobs'() {
    const jobs = Array.from({ length: 8 }, (_, i) => 210 + i);
    for (const n of jobs) { w.person('p' + n); await w.add('p' + n, 'steps', n, {}); company.plan[n] = { one: true }; }
    const both = await Promise.all([alone('a', { RUNNER_SLOTS: '2' }), alone('b', { RUNNER_SLOTS: '2' })]);
    for (const n of jobs) await w.settled(n, 60000);
    t.ok(jobs.every((n) => w.state(n).step === 'sent' && count(n) === 1), 'two runners at one queue: 8 jobs, each sent once', jobs.map((n) => [n, w.state(n).step, count(n)]));
    // Really at the same moment: two processes, one starting signal, a line with one job, 300 times. The two runners above are gone first. They used to be alive
    // here, took the job now and then between putting it back and asking for it, and the check then said "nobody got it" (found by naming the holder in that round)
    both.forEach((each) => each.kill('SIGKILL')); await sleep(300);
    const racers = ['x', 'y'].map((name) => spawn(process.execPath, ['--no-warnings', path.join(import.meta.dirname, 'racer.mjs')], { env: { ...process.env, RUNNER_KEY: w.key, RUNNER_DB: w.file, NAME: name }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] }));
    const heard = (each) => new Promise((done) => each.once('message', done)); await Promise.all(racers.map(heard));
    const took = [], who = {}, first = '00000210-2222-4333-8444-555555555555';
    for (let i = 0; i < 300; i++) {
      w.store.run("update jobs set step = 'queued', runner = '', tries = 0 where id = ?", first);
      const at = Date.now() + 3, got = await Promise.all(racers.map((each) => { const said = heard(each); each.send(at); return said; }));
      took.push(got.filter((id) => id === first).length); for (const [k, id] of got.entries()) if (id) who['xy'[k]] = (who['xy'[k]] || 0) + 1;
    }
    racers.forEach((each) => each.kill());
    t.ok(took.every((each) => each === 1) && who.x > 10 && who.y > 10, 'asked 300 times by two processes at once: always exactly one gets it, and each of them wins some', [took.filter((each) => each !== 1), who]);
    w.store.run("update jobs set step = 'sent' where id = ?", first);
  },
  async 'the same job twice in the queue, two runners'() {
    const { uuid } = await import('./kit.mjs');
    w.person('dan'); w.person('dan2'); await w.add('dan', 'steps', 220); company.plan[220] = { one: true, wait: 1500 };
    await w.add('dan', 'steps', 220, { id: uuid(9220) });
    const both = await Promise.all([alone('a'), alone('b')]);
    await w.settled(220); await w.settled(9220);
    const ends = [w.state(220), w.state(9220)];
    t.ok(count(220) === 1 && ends.filter((each) => each.step === 'sent').length === 1 && ends.some((each) => each.code === 'duplicate'), 'the same job twice in the line: sent once', ends);
    both.forEach((each) => each.kill());
  },
  async 'frozen, then back'() {   // stopped for longer than its lease, exactly when it is filling in. Somebody else sends it. Then it wakes up
    w.person('eli'); await w.add('eli', 'steps', 230);
    const a = await alone('a'); await until(() => w.state(230).job.pages >= 1 && !w.state(230).job.turning, 20000); a.kill('SIGSTOP');
    const b = await alone('b'), s = await w.settled(230, 40000); a.kill('SIGCONT'); await sleep(8000);
    t.ok(s.step === 'sent' && count(230) === 1 && w.state(230).step === 'sent', 'a runner that froze and came back sends nothing', [w.state(230), count(230)]);
    a.kill(); b.kill();
  },
  async 'the page crashes'() {
    w.person('fay'); w.person('gil'); await w.add('fay', 'greenhouse', 240); await w.add('gil', 'greenhouse', 241); company.plan[240] = { wait: 4000 };
    let first = true; const runner = await w.runner({ slots: 2 });
    company.onReach = async (job) => { if (job === '240') { company.onReach = null; [...runner.sessions.values()].find((each) => each.job.id.startsWith('00000240')).cdp.send('Page.crash').catch(() => {}); } };
    until(() => { const each = [...runner.sessions.values()].find((one) => one.job.id.startsWith('00000241')); if (first && each?.job.step === 'filling') { first = false; each.cdp.send('Page.crash').catch(() => {}); return true; } }, 20000);
    const s = await w.settled(240, 40000), other = await w.settled(241, 40000); await until(() => count(240), 8000); await sleep(2000);
    t.ok(s.step === 'unconfirmed' && count(240) === 1, 'the page crashes after the click: not confirmed', [s, count(240)]);
    t.ok(other.step === 'sent' && count(241) === 1 && other.job.tries === 2, 'the page crashes before it: once more from an empty form', [other, count(241)]);
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only.split(',').some((each) => name.includes(each))) { try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } }
t.ok(!w.errors.length, 'no errors', w.errors);
await sleep(1000);
const orphans = fs.readdirSync('/proc').filter((id) => /^\d+$/.test(id)).filter((id) => { try { return fs.readFileSync(`/proc/${id}/cmdline`, 'utf8').includes(path.join(w.dir, 'temp')); } catch (_) { return false; } });
t.ok(!orphans.length, 'no browser outlives its runner', orphans.length);
await w.runner({ name: 'last' });   // a new runner cleans up after the dead ones
const left = fs.existsSync(path.join(w.dir, 'temp')) ? fs.readdirSync(path.join(w.dir, 'temp')) : [];
t.ok(left.length === w.runners.length && left.every((each) => w.runners.some(({ runner }) => path.basename(runner.folder) === each)), 'nothing of a dead runner stays on the disk', left);
await w.shut();
process.exit(t.end() ? 1 : 0);
