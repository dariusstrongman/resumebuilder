// A full disk, two launchers, a crash at every single step, and slow pages. Every job ends honestly and no company gets anything twice.
//   node bad-days.test.mjs [disk|steps|launchers]      "disk" needs a small file system of its own: FULL_DISK=/folder (run.sh makes one)
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { report, sleep, until, world, uuid } from './kit.mjs';
const only = process.argv[2], t = report('bad days ' + (only || ''));
const cases = {
  // The runner is taken down after its first, second, third ... write to the disk, until a run gets through without being hit. No moment is left out
  async 'steps'() {
    for (const site of (process.argv[3] || 'steps,greenhouse').split(',')) {
      const ends = {}, wrong = []; let all = 0;
      await Promise.all([1, 2, 3, 4].map(async (lane) => {   // four at a time, each with a queue and a company of its own
      const w = await world({ lease: 1500, slots: 1 }), { company } = w; let hits = 0;
      const start = async (stopAt) => {
        const runner = await w.runner({ slots: 1 }), { store } = runner, write = store.write.bind(store), claim = store.claim.bind(store); let n = 0;
        const die = () => { runner.dead = true; runner.going = false; clearInterval(runner.beat); for (const each of runner.sessions.values()) { each.gone = 'killed'; each.finished(false); each.leave?.('drop'); each.browser?.close().catch(() => {}); } };
        store.write = (...all) => { if (runner.dead) throw new Error('lost'); if (++n === stopAt) { hits++; if (stopAt % 2) write(...all); die(); throw new Error('lost'); } return write(...all); };   // odd: just after it was written, even: just before
        store.claim = (...all) => runner.dead ? { ok: false, reason: 'lost' } : claim(...all);
        return runner;
      };
      for (let at = lane; at <= 24; at += 4) {
        const n = 700 + at; company.plan[n] = {}; w.person('x' + n); const before = hits; const a = await start(at); await w.add('x' + n, site, n);
        await until(() => a.dead || w.engine.DONE.has(w.state(n).step), 30000); const hit = hits > before; await a.stop();
        const b = await start(0), s = await w.settled(n, 30000); await b.stop();
        const key = `${s.step}${s.code ? ' ' + s.code : ''}, company got ${company.count(n)}`; ends[key] = (ends[key] || 0) + 1;
        if (company.count(n) > 1 || s.step === 'sent' && company.count(n) !== 1 || !w.engine.DONE.has(s.step) || /^(needs|failed)$/.test(s.step)) wrong.push([at, key]);
        if (!hit) break;
      }
      all += hits; w.runners.length = 0; await w.shut();
      }));
      t.ok(!wrong.length && all >= 4, `${site}: taken down at each of its ${all} writes: ${JSON.stringify(ends)}`, wrong);
    }
  },
  async 'disk'() {
    const room = process.env.FULL_DISK; if (!room) return t.ok(false, 'FULL_DISK is missing');
    process.env.TMPDIR = room; const w = await world({ lease: 20000, slots: 2 }), { company } = w, filler = path.join(room, 'filler');
    const fill = () => { const file = fs.openSync(filler, 'a'); for (const size of [1 << 20, 4096, 512]) try { for (;;) fs.writeSync(file, Buffer.alloc(size, 1)); } catch (_) { /* full */ } fs.closeSync(file); }, free = () => fs.rmSync(filler, { force: true });
    for (let i = 0; i < 6; i++) { w.person('d' + i); await w.add('d' + i, 'steps', 720 + i); }
    // full just as an application has reached the company: its receipt has nowhere to go
    company.plan[720] = { one: true, wait: 1500 }; company.onReach = async (job) => { if (job === '720') { company.onReach = null; w.store.db.exec('pragma wal_checkpoint(truncate)'); fill(); } };
    const runner = await w.runner(); await until(() => fs.existsSync(filler), 40000); await sleep(7000);
    const during = Array.from({ length: 6 }, (_, i) => company.count(720 + i)); t.ok(w.errors.length && runner.going, 'the disk is full: errors are reported, the runner lives', w.errors.slice(0, 2));
    free(); const all = await Promise.all(Array.from({ length: 6 }, (_, i) => w.settled(720 + i, 60000)));
    t.ok(all.every((each, i) => each.step === 'sent' && company.count(720 + i) === 1) || all.every((each, i) => company.count(720 + i) <= 1 && /^(sent|unconfirmed)$/.test(each.step)), `room again: ${all.map((each) => each.step).join(', ')}; nothing twice, nothing handed back`, [during, all.map((each, i) => [each.step, each.code, company.count(720 + i)])]);
    t.ok(all[0].step === 'sent', 'the receipt that came while the disk was full is not lost', all[0]);
    // full from the start: nothing is opened, nobody is bothered
    fill(); w.errors.length = 0; let said = ''; try { w.person('late'); await w.add('late', 'steps', 730); said = 'taken'; } catch (error) { said = 'refused'; }
    t.ok(said === 'refused' && !w.state(730), 'a new job is refused out loud, not half taken', said);
    free(); w.person('late'); await w.add('late', 'steps', 730); t.ok((await w.settled(730, 40000)).step === 'sent', 'and everything works again afterwards', w.state(730));
    await w.shut();
  },
  async 'launchers'() {   // the launcher's own part, with a "docker" that only writes down what it is asked
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'launch-')), bin = path.join(dir, 'bin'), log = path.join(dir, 'log'); fs.mkdirSync(bin); fs.mkdirSync(path.join(dir, 'launch')); fs.mkdirSync(path.join(dir, 'company'));
    fs.writeFileSync(path.join(bin, 'docker'), `#!/bin/sh\necho "$1 $2" >> ${log}\n[ "$1" = run ] && cat >/dev/null\nexit 0\n`, { mode: 0o755 });
    const go = () => { const child = spawn('python3', [path.join(import.meta.dirname, '../deploy/launcher.py')], { env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, APPLY_RUN: dir }, stdio: ['ignore', 'pipe', 'pipe'] }); child.text = ''; for (const out of [child.stdout, child.stderr]) out.on('data', (part) => { child.text += part; }); return child; };
    const socket = path.join(dir, 'launch/launch.sock'), a = go(); await until(() => /ready/.test(a.text), 8000); const { ino } = fs.statSync(socket); fs.writeFileSync(log, '');
    const b = go(); await until(() => b.exitCode !== null, 8000);
    t.ok(b.exitCode === 1 && /Another launcher/.test(b.text) && fs.readFileSync(log, 'utf8') === '' && fs.statSync(socket).ino === ino && a.exitCode === null, 'a second launcher does nothing at all: no container removed, the socket stays the first one\'s', [b.exitCode, b.text]);
    a.kill('SIGKILL'); await until(() => a.signalCode, 5000); const c = go(); t.ok(await until(() => /ready/.test(c.text), 8000), 'after a kill the next one takes over at once', c.text);
    const bad = spawnSync('python3', ['-c', `import socket,sys\ns=socket.socket(socket.AF_UNIX);s.connect(${JSON.stringify(socket)})\ns.sendall(b'{"port":1,"company":"0123456789abcdef.sock","token":"${'a'.repeat(48)}","args":["--privileged"]}\\n')\nprint(s.recv(10))`], { encoding: 'utf8' });
    t.ok(bad.stdout.trim() === "b''" && !/^run/m.test(fs.readFileSync(log, 'utf8')), 'a caller can\'t slip an option in', bad.stdout); c.kill(); await sleep(500); fs.rmSync(dir, { recursive: true, force: true });
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only === name) { try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } }
process.exit(t.end() ? 1 : 0);
