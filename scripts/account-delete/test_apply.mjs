// test_apply.mjs: apply_person.js against the apply server's own queue and its own "delete me" (store.mjs, dashboard.mjs), on this computer with invented people.
//   node test_apply.mjs FOLDER      a checkout of apply-runner (git archive origin/<its branch> apply-runner)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const from = path.resolve(process.argv[2]), home = pathToFileURL(from).href, load = (f) => import(`${home}/src/${f}.mjs`);
const { Box } = await load('box'), { Store } = await load('store'), { dashboard } = await load('dashboard');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gone-')), at = (f) => path.join(dir, f), KEY = 'ab'.repeat(32), SECRET = 's'.repeat(40), HERS = '11111111-1111-4111-8111-111111111111', HIS = '22222222-2222-4222-8222-222222222222';
fs.writeFileSync(at('key'), KEY); fs.writeFileSync(at('secret'), SECRET);
const socket = process.platform === 'win32' ? '\\\\.\\pipe\\gone-' + process.pid : at('s.sock'), box = new Box(KEY), store = new Store(at('queue.db'), box, { DONE: new Set(), STATE: {}, HARD_DAILY: 25 }, { modes: { review: { open: true } } }), dropped = [];
const session = (person) => ({ held: { row: { person } }, drop: async (why) => dropped.push([person, why]) });
const web = dashboard({ store, runner: { sessions: new Map([['a', session(HERS)], ['b', session(HIS)]]) }, secret: SECRET }); await web.listen(socket);
for (const [who, n] of [[HERS, 2], [HIS, 3]]) {
  store.person(who, {}); store.keep(who, { answers: [{ ask: 'When can you start?', answer: 'Soon' }] });
  for (let i = 0; i < n; i++) {
    const id = who.slice(0, 8) + i, sent = "values (?, ?, ?, ?, ?, ?, ?)";
    store.run('insert into jobs (id, person, system, host, step, wrapped, state, queued_at) values (?, ?, ?, ?, ?, ?, ?, 1)', id, who, 'greenhouse', 'h', 'queued', Buffer.from('x'), Buffer.from('x'));
    store.run('insert into claims (person, key, company, at, by) values (?, ?, ?, 1, ?)', who, id, 'c', id); store.run('insert into presses (job, person, key, at, got_at, words, what) values (?, ?, ?, 1, 1, ?, ?)', id, who, 'k', 'w', Buffer.from('x'));
    store.run('insert into shots values (?, ?)', id, Buffer.from('x')); store.run('insert into efforts (job, person, system, at) values (?, ?, ?, 1)', id, box.mark(who, 'effort'), 'greenhouse');
  }
}
const script = fs.readFileSync(path.join(import.meta.dirname, 'apply_person.js'), 'utf8');
const ask = (person, gone, env = {}) => new Promise((done) => { const p = spawn(process.execPath, ['--no-warnings', '-'], { env: { ...process.env, APPLY_HOME: home, RUNNER_KEY_FILE: at('key'), RUNNER_SECRET: at('secret'), RUNNER_SOCKET: socket, RUNNER_DB: at('queue.db'), ...env } }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => { let v = null; try { v = JSON.parse(out); } catch (_) {} done({ code, v, out }); }); p.stdin.end(script.replace('"@PERSON@"', JSON.stringify(person)).replace('"@DELETE@"', JSON.stringify(gone))); });
let bad = 0; const ok = (name, good, seen) => { console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen)?.slice(0, 400)); if (!good) bad++; }, sum = (v) => Object.values(v || {}).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
try {
  const hers = await ask(HERS, false), his = await ask(HIS, false);
  ok('counts everything of one person', hers.code === 0 && same(hers.v, { people: 1, jobs: 2, claims: 2, presses: 2, kept: 1, efforts: 2, shots: 2, now: { sending: 0, page: 0, others: 0 } }), hers);
  ok('counting changes nothing and closes nothing', same((await ask(HERS, false)).v, hers.v) && !dropped.length, dropped);
  store.run("update jobs set step = 'SUBMITTING' where id = ?", HERS.slice(0, 8) + '0'); ok('an application on its way out is seen', (await ask(HERS, false)).v.now.sending === 1 && (await ask(HIS, false)).v.now.others === 1);
  store.run("update jobs set live = 'here', wait = 'live' where id = ?", HERS.slice(0, 8) + '1'); ok('a page open with her on it is seen', (await ask(HERS, false)).v.now.page === 1); store.run("update jobs set live = '', wait = '' where person = ?", HERS); store.run("update jobs set step = 'queued' where person = ?", HERS);
  ok('a wrong secret: it fails, and says nothing', await (async () => { fs.writeFileSync(at('bad'), 'x'.repeat(40)); const r = await ask(HERS, true, { RUNNER_SECRET: at('bad') }); return r.code === 4 && r.out === ''; })());
  ok('the server is down: it fails, and says nothing', await (async () => { const r = await ask(HERS, true, { RUNNER_SOCKET: socket + 'x' }); return r.code === 3 && r.out === ''; })());
  const gone = await ask(HERS, true); ok('deleted: every count is 0', gone.code === 0 && sum(gone.v) === 0, gone);
  ok('only her open page was closed', same(dropped, [[HERS, 'forget']]), dropped);
  { const r = await ask(HERS, true); ok('again: no harm', r.code === 0 && sum(r.v) === 0, r); }
  ok('the other person lost nothing', same((await ask(HIS, false)).v, his.v) && sum(his.v) === 17, his);
  { store.db.exec('create table tallies (day text)'); store.db.exec(`vacuum into '${at('practice.db').replace(/'/g, "''")}'`); const r = await ask(HIS, true); ok('the practice queue: what is left there is reported', r.code === 0 && r.v.jobs === 0 && r.v['practice jobs'] === 3 && r.v['practice efforts'] === 3, r); }
  fs.writeFileSync(at('mail.db'), ''); { const r = await ask(HIS, false); ok('a second database, such as the mailbox: it stops', r.code === 5, r); } fs.rmSync(at('mail.db'));
  store.db.exec('create table later (person text)'); const r = await ask(HIS, false); ok('a table nobody decided about: it stops', r.code === 5, r);
} finally { web.stop(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? 'RESULT FAIL ' + bad : 'RESULT ALL PASS'); process.exit(bad ? 1 : 0);
