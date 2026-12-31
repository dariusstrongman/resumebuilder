// test_apply.mjs: apply_person.js against the apply server's own queue and its own "delete me" (store.mjs, dashboard.mjs), on this computer with invented people.
//   node test_apply.mjs FOLDER      a checkout of apply-runner (git archive origin/<its branch> apply-runner). Works with the server before and after the table "applied"
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const from = path.resolve(process.argv[2]), home = pathToFileURL(from).href, load = (f) => import(`${home}/src/${f}.mjs`);
const { Box } = await load('box'), { Store } = await load('store'), { dashboard } = await load('dashboard');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gone-')), at = (f) => path.join(dir, f), KEY = 'ab'.repeat(32), SECRET = 's'.repeat(40), HERS = '11111111-1111-4111-8111-111111111111', HIS = '22222222-2222-4222-8222-222222222222';
fs.writeFileSync(at('key'), KEY); fs.writeFileSync(at('secret'), SECRET);
const socket = process.platform === 'win32' ? '\\\\.\\pipe\\gone-' + process.pid : at('s.sock'), box = new Box(KEY), engine = { DONE: new Set(), STATE: {}, HARD_DAILY: 25 }, open = (f) => new Store(at(f), box, engine, { modes: { review: { open: true } } }), store = open('queue.db'), dropped = [];
const both = !!store.get("select 1 from sqlite_master where name = 'applied'"), beside = both ? open('practice.db') : null, more = both ? { applied: 2 } : {};
const session = (person) => ({ held: { row: { person } }, drop: async (why) => dropped.push([person, why]) });
// the server with Autopilot: rules, resume and consent of both people, in its two files
const ORDERS = fs.existsSync(path.join(from, 'src/autopilot-maker.mjs')), auto = fs.existsSync(path.join(from, 'src/autopilot.mjs')) ? await load('autopilot') : null, pilots = [];
if (auto) for (const name of ['autopilot.db', 'autopilot-practice.db']) {
  fs.writeFileSync(at('on.json'), '{"on":true,"systems":{"greenhouse":true},"people":["' + HERS + '","' + HIS + '"]}');
  const pilot = new auto.Autopilot({ file: at(name), box, switchFile: at('on.json'), search: async () => ({ ok: true, jobs: [] }), queue: { list: async () => [], kept: () => ({}), applied: () => [] } }); pilots.push(pilot);
  for (const who of [HERS, HIS]) {
    pilot.account?.(who, { plan: true, locked: false, mark: true });   // what the door told it about the plan: one row per person, so "delete me" has to take it too
    await pilot.put(who, { rules: { titles: ['cook'], place: 'Dallas, TX' }, kit: { profile: {}, resume: { name: 'a.pdf', type: 'application/pdf', base64: 'JVBE' }, resumeText: 'x'.repeat(80) } }); await pilot.first(who, { out: ['12'] }); pilot.start(who, { words: auto.WORDS, version: auto.VERSION });
    pilot.run("insert into picks (id, person, job, same, system, step, at, ended_at, what) values (?, ?, 'j', 's', 'greenhouse', 'sent', 1, 1, ?)", who, who, Buffer.from('x'));
    if (ORDERS) pilot.run("insert into orders values (?, ?, 'j', 's', 'ready', 1, ?)", who, who, Buffer.from('x'));   // a resume made for one job
  }
}
const web = dashboard({ store, beside, pilot: pilots[0] || null, forgetMore: (person) => { if (auto) for (const name of ['autopilot.db', 'autopilot-practice.db']) auto.wipe(at(name), person); }, runner: { sessions: new Map([['a', session(HERS)], ['b', session(HIS)]]) }, secret: SECRET }); await web.listen(socket);
const fill = (store, who, n) => {
  store.person(who, {}); store.keep(who, { answers: [{ ask: 'When can you start?', answer: 'Soon' }] });
  for (let i = 0; i < n; i++) {
    const id = who.slice(0, 8) + i, sent = "values (?, ?, ?, ?, ?, ?, ?)";
    store.run('insert into jobs (id, person, system, host, step, wrapped, state, queued_at) values (?, ?, ?, ?, ?, ?, ?, 1)', id, who, 'greenhouse', 'h', 'queued', Buffer.from('x'), Buffer.from('x'));
    store.run('insert into claims (person, key, company, at, by) values (?, ?, ?, 1, ?)', who, id, 'c', id); store.run('insert into presses (job, person, key, at, got_at, words, what) values (?, ?, ?, 1, 1, ?, ?)', id, who, 'k', 'w', Buffer.from('x'));
    store.run('insert into shots values (?, ?)', id, Buffer.from('x')); store.run('insert into efforts (job, person, system, at) values (?, ?, ?, 1)', id, box.mark(who, 'effort'), 'greenhouse');
    if (both) store.replies.add(who, { id, title: 'Store Manager', company: 'Northgate Home', place: 'Dallas, TX', sentAt: Date.now() }, 'server');
  }
};
for (const one of [store, beside]) if (one) { fill(one, HERS, 2); fill(one, HIS, 3); }
const script = fs.readFileSync(path.join(import.meta.dirname, 'apply_person.js'), 'utf8');
const ask = (person, gone, env = {}) => new Promise((done) => { const p = spawn(process.execPath, ['--no-warnings', '-'], { env: { ...process.env, APPLY_HOME: home, RUNNER_KEY_FILE: at('key'), RUNNER_SECRET: at('secret'), RUNNER_SOCKET: socket, RUNNER_DB: at('queue.db'), ...env } }); let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; }); p.on('close', (code) => { let v = null; try { v = JSON.parse(out); } catch (_) {} done({ code, v, out }); }); p.stdin.end(script.replace('"@PERSON@"', JSON.stringify(person)).replace('"@DELETE@"', JSON.stringify(gone))); });
let bad = 0; const ok = (name, good, seen) => { console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen)?.slice(0, 400)); if (!good) bad++; }, sum = (v) => Object.values(v || {}).reduce((a, b) => a + (typeof b === 'number' ? b : 0), 0);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
try {
  const hers = await ask(HERS, false), queueOnly = (v) => Object.fromEntries(Object.entries(v).filter(([k]) => !k.startsWith('autopilot'))), his = await ask(HIS, false);
  const { now, ...there } = hers.v || {}, want = { people: 1, jobs: 2, claims: 2, presses: 2, kept: 1, efforts: 2, shots: 2, ...more }, sorted = (o) => Object.fromEntries(Object.entries(o).sort());
  ok('counts everything of one person' + (both ? ', in both queues' : ''), hers.code === 0 && same(now, { sending: 0, page: 0, others: 0, both }) && same(sorted(queueOnly(there)), sorted({ ...want, ...(both ? Object.fromEntries(Object.entries(want).map(([k, n]) => ['beside ' + k, n])) : {}) })), hers);
  ok('counting changes nothing and closes nothing', same((await ask(HERS, false)).v, hers.v) && !dropped.length, dropped);
  store.run("update jobs set step = 'SUBMITTING' where id = ?", HERS.slice(0, 8) + '0'); ok('an application on its way out is seen', (await ask(HERS, false)).v.now.sending === 1 && (await ask(HIS, false)).v.now.others === 1);
  store.run("update jobs set live = 'here', wait = 'live' where id = ?", HERS.slice(0, 8) + '1'); ok('a page open with her on it is seen', (await ask(HERS, false)).v.now.page === 1); store.run("update jobs set live = '', wait = '' where person = ?", HERS); store.run("update jobs set step = 'queued' where person = ?", HERS);
  ok('a wrong secret: it fails, and says nothing', await (async () => { fs.writeFileSync(at('bad'), 'x'.repeat(40)); const r = await ask(HERS, true, { RUNNER_SECRET: at('bad') }); return r.code === 4 && r.out === ''; })());
  ok('the server is down: it fails, and says nothing', await (async () => { const r = await ask(HERS, true, { RUNNER_SOCKET: socket + 'x' }); return r.code === 3 && r.out === ''; })());
  const gone = await ask(HERS, true); ok('deleted: every count is 0', gone.code === 0 && sum(gone.v) === 0, gone);
  ok('only her open page was closed', same(dropped, [[HERS, 'forget']]), dropped);
  { const r = await ask(HERS, true); ok('again: no harm', r.code === 0 && sum(r.v) === 0, r); }
  if (both) { store.run('insert into applied (id, person, what) values (?, ?, ?)', 'broken', HERS, Buffer.from('x')); const r = await ask(HERS, true); ok('a damaged row in the list of applications does not block it', r.code === 0 && sum(r.v) === 0, r); }
  ok('the other person lost nothing', same((await ask(HIS, false)).v, his.v) && sum(queueOnly(his.v)) === (both ? 40 : 17), his);
  if (both) { const at2 = store.all('select * from tallies'); ok('what stays has nobody in it', !JSON.stringify(at2).includes(HERS) && !JSON.stringify(at2).includes(box.mark(HERS, 'effort')), at2); }
  else { store.db.exec(`vacuum into '${at('practice.db').replace(/'/g, "''")}'`); const r = await ask(HIS, true); ok('an older server leaves the second queue: that is reported', r.code === 0 && r.v.jobs === 0 && r.v['beside jobs'] === 3 && r.v['beside efforts'] === 3 && r.v.now.both === false, r); }
  { const r = await ask(HIS, false, { RUNNER_DB: at('practice.db') }); ok('in practice mode the two change places', r.code === 0 && 'beside jobs' in r.v, r); }
  if (auto) {
    const count = (v, word) => Object.entries(v || {}).filter(([k]) => k.startsWith(word)).reduce((a, [, n]) => a + n, 0), mine = (await ask(HIS, false)).v, all = (auto.Autopilot.prototype.account ? 12 : 10) + (ORDERS ? 2 : 0);   // seven tables with a person in them (six before "orders" came, five before "accounts"), in two files, one row each
    ok('Autopilot, both files: counted, and hers gone with "delete me"', count(hers.v, 'autopilot') === all && count(gone.v, 'autopilot') === 0 && Object.keys(gone.v).filter((k) => k.startsWith('autopilot')).length === all && count(mine, 'autopilot') === all && pilots.every((each) => each.state(HERS).state === 'new' && each.state(HIS).state === 'running'), [hers.v, gone.v, mine]);
  }
  fs.writeFileSync(at('mail.db'), ''); { const r = await ask(HIS, false); ok('a second database, such as the mailbox: it stops', r.code === 5, r); } fs.rmSync(at('mail.db'));
  store.db.exec('create table later (person text)'); const r = await ask(HIS, false); ok('a table nobody decided about: it stops', r.code === 5, r);
} finally { web.stop(); for (const each of pilots) each.db.close(); store.db.close(); beside?.db.close(); fs.rmSync(dir, { recursive: true, force: true }); }
console.log(bad ? 'RESULT FAIL ' + bad : 'RESULT ALL PASS'); process.exit(bad ? 1 : 0);
