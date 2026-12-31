// While the door is closed (practice), or real for named people only: who gets in, what everybody else can still do, and that nothing they stopped goes out later. Then: Pro is asked for by the server.
//   sh no-way-out.sh node closed-door.test.mjs [parts of names, with commas]
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium, fake, application, FACTS, report, sleep, until, uuid } from './kit.mjs';
import { CONSENT, wordsFor } from '../src/apply-sends.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { door, supabase } from '../src/door.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Runner } from '../src/runner.mjs';
import { STANDING_WORDS } from '../src/standing.mjs';
import { Store } from '../src/store.mjs';
const only = process.argv[2]?.split(','), t = report('closed door ' + (only || '')), SITE = 'https://www.atshack.com';
const ANN = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222';   // Ann is named on the server, Ben is not
const token = (id) => ['e30', Buffer.from(JSON.stringify({ sub: id, exp: Date.now() / 1000 + 3600 })).toString('base64url'), 'sig' + id.slice(0, 4)].join('.'), TOKEN = { [ANN]: token(ANN), [BEN]: token(BEN) }, WHO = Object.fromEntries(Object.entries(TOKEN).map(([id, key]) => ['Bearer ' + key, id]));
const PRO = [{ plan: 'pro_monthly', status: 'active' }];
const talk = (where) => (who, method, at, body) => new Promise((done, no) => { const data = body === undefined ? null : Buffer.from(JSON.stringify(body)), to = http.request({ ...where, path: '/apply/' + at, method, headers: { authorization: 'Bearer ' + TOKEN[who], origin: SITE, 'x-forwarded-for': '9.9.9.' + who[0], ...(data ? { 'content-length': data.length } : {}) } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); let value = {}; try { value = JSON.parse(Buffer.concat(all)); } catch (_) { /* a file */ } done({ http: reply.statusCode, ...value }); }); to.on('error', no); to.end(data); });

// the server as dash.sh starts it, again and again on the same two files. s: what Supabase says
async function machine({ names = [ANN] } = {}) {
  const company = await fake.start(), engine = await loadEngine(fake.ENGINE), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'closed-')), box = new Box(randomBytes(32).toString('hex')), secret = randomBytes(32).toString('hex'), lane = path.join(dir, 'lane.json'), errors = [];
  fs.writeFileSync(lane, '{"systems":["greenhouse"]}'); const m = { company, dir, STOP: path.join(dir, 'STOP'), plans: { [ANN]: PRO, [BEN]: PRO }, marks: { [ANN]: true, [BEN]: true }, down: false, asked: 0, errors }, stand = path.join(dir, 'company.sock');
  await new Promise((done) => net.createServer((from) => { const to = net.connect(company.port, '127.0.0.1'); from.pipe(to).pipe(from); for (const end of [from, to]) end.on('error', () => { from.destroy(); to.destroy(); }); }).listen(stand, done));
  const get = async (url, { headers }) => { const id = WHO[headers.Authorization]; if (url.includes('/rest/v1/subscriptions?')) { m.asked++; return m.down ? new Response('{}', { status: 500 }) : Response.json(url.includes('user_id=eq.' + id) ? m.plans[id] : []); } return Response.json({ id, app_metadata: { apply: m.marks[id] } }); };
  m.up = async (real, everyone = true) => {
    if (real) for (const end of ['', '-wal', '-shm']) fs.rmSync(path.join(dir, 'practice.db' + end), { force: true });
    const store = m.store = new Store(path.join(dir, real ? 'queue.db' : 'practice.db'), box, engine, { switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } }, stopFile: m.STOP, laneFile: lane, perPerson: 3 }), other = path.join(dir, real ? 'practice.db' : 'queue.db'), beside = m.beside = fs.existsSync(other) ? new Store(other, box, engine) : null, ways = new Map();
    const runner = new Runner({ store, engine, chromium, ways: (id) => ways.get(id) || null, trust: 'fake', name: 'dash', slots: 3, perHost: 3, mostWaiting: 2, holdMs: 45000, temp: path.join(dir, 'temp'), sandbox: process.getuid() !== 0, hooks: { error: (error) => errors.push(String(error.stack || error)) } });
    const web = dashboard({ store, beside, runner, secret, ways, real, limit: 50 }), inner = path.join(dir, 'in.sock'); fs.rmSync(inner, { force: true }); await web.listen(inner); runner.start();
    const front = m.front = door({ who: supabase({ url: 'https://supabase.example', key: 'public', get, keep: 0 }), runner: inner, secret, real, stand: real ? '' : stand, named: () => names, everyone, ports: true, folder: dir, dial: async () => net.connect(company.port, '127.0.0.1') }); await front.listen(0);
    m.call = talk({ host: '127.0.0.1', port: front.server.address().port }); m.down_ = async () => { await runner.stop(); web.stop(); front.stop(); store.db.close(); beside?.db.close(); };
  };
  m.apply = (who, n, more = {}) => { const { match, place, ...raw } = application('greenhouse', n); return m.call(who, 'POST', 'jobs', { facts: FACTS, applications: [{ ...raw, show: {}, mode: 'review', ...more }] }); };
  m.card = async (who, n) => (await m.call(who, 'GET', 'jobs')).jobs?.find((each) => each.id === uuid(n));
  m.comes = (who, n, states, ms = 60000) => until(async () => { const now = await m.card(who, n); return now && states.includes(now.state) && now; }, ms);
  m.send = async (who, n) => { const now = await m.card(who, n); return m.call(who, 'POST', `jobs/${uuid(n)}/send`, { seen: now.seen, answers: Object.fromEntries(now.asks.map(({ ask, options, kind }) => [ask, kind === 'many' ? [options[0]] : options[0] || 'Yes'])), agreed: Object.fromEntries(now.agrees.map(({ id, kind, options }) => [id, kind === 'tick' ? true : kind === 'sign' ? 'Robin Vale' : options[0]])) }); };
  m.shut = async () => { await m.down_(); company.stop(); fs.rmSync(dir, { recursive: true, force: true }); };
  return m;
}
const ALL = { all: true, version: CONSENT.version, words: CONSENT.words }, DONE = ['sent', 'not confirmed', 'needs you', 'failed'];

const cases = {
  async 'stopped while closed'() {
    const m = await machine(); try {
      await m.up(true); await m.call(BEN, 'PUT', 'me', { me: { profile: {}, facts: { gender: 'woman' }, picked: true, yes: { words: STANDING_WORDS } } }); await m.call(ANN, 'PUT', 'me', { me: { profile: {}, facts: { gender: 'woman', veteran: 'no' }, picked: true, yes: { words: STANDING_WORDS } } });
      await m.call(BEN, 'PUT', 'answers', { answers: [{ ask: 'Why us?', answer: 'Close to home' }] }); await m.call(BEN, 'PUT', 'consent', ALL); await m.call(ANN, 'PUT', 'consent', ALL);
      for (const n of [6101, 6102, 6103, 6104]) await m.apply(BEN, n, { look: true }); for (const n of [6101, 6102, 6103, 6104]) await m.comes(BEN, n, ['check']);
      fs.writeFileSync(m.STOP, ''); const pressed = []; for (const n of [6101, 6102, 6103, 6104]) pressed.push((await m.send(BEN, n)).ok); t.ok(pressed.every(Boolean), 'Send is pressed while it is halted: they stand in the line', pressed);
      const lined = await m.apply(BEN, 6105, { consent: { kind: 'job', version: CONSENT.version, words: wordsFor(application('greenhouse', 6105).company) } }); t.ok(lined.ok, 'and one under a yes for this job', lined);
      await m.down_(); await m.up(false);
      const status = await m.call(BEN, 'GET', 'status'), shut = [await m.call(BEN, 'GET', 'jobs'), await m.apply(BEN, 6110), await m.call(BEN, 'PUT', 'me', { me: { profile: {}, facts: {} } }), await m.call(BEN, 'POST', `jobs/${uuid(6101)}/send`, {})].map((each) => each.http);
      t.ok(status.on === false && status.closed === true && !status.practice && shut.every((each) => each === 503), 'closed: a member who is not named is told to come back, and starts nothing', [status, shut]);
      t.ok(!m.store.get('select 1 from jobs where person = ?', BEN), 'and nothing of theirs is in the practice file');
      const said = [await m.call(BEN, 'POST', `jobs/${uuid(6101)}/stop`, {}), await m.call(BEN, 'DELETE', `jobs/${uuid(6102)}`), await m.call(BEN, 'DELETE', `replies/${uuid(6103)}`), await m.call(BEN, 'DELETE', `jobs/${uuid(6105)}/consent`), await m.call(BEN, 'DELETE', 'consent'), await m.call(BEN, 'DELETE', 'answers', { all: true })];
      t.ok(said.every((each) => each.http === 200 && each.ok), 'but Stop, take out, take the yes back and delete an answer work', said);
      t.ok((await m.call(ANN, 'POST', `jobs/${uuid(6104)}/stop`, {})).http === 404 && (await m.call(ANN, 'DELETE', `jobs/${uuid(6104)}`)).http === 404 && m.beside.one(uuid(6104), BEN)?.row.stop === 0, 'only for their own: another person finds nothing there');
      const all = await m.call(BEN, 'POST', 'stop', {}); t.ok(all.ok && m.beside.one(uuid(6104), BEN).row.step === 'needs', 'Stop for all of them too', all);
      // Ann is named. What she empties while she tries is empty for real jobs too, and a yes given in practice is none for real ones
      await m.call(ANN, 'DELETE', 'consent'); await m.call(ANN, 'PUT', 'consent', ALL); await m.call(ANN, 'PUT', 'me', { me: { profile: {}, facts: { veteran: 'no' }, picked: true } }); await m.call(ANN, 'PUT', 'me', { me: { profile: {}, facts: { veteran: 'no' }, picked: true, yes: { words: STANDING_WORDS } } });
      await m.down_(); fs.rmSync(m.STOP); await m.up(true);
      await sleep(15000); const cards = await m.call(BEN, 'GET', 'jobs'), arrived = [6101, 6102, 6103, 6104, 6105].map((n) => m.company.count(n));
      t.ok(arrived.every((each) => each === 0), 'open again: nothing of what they stopped arrives', arrived);
      t.ok(cards.jobs.map(({ id }) => id).sort().join() === [6101, 6104, 6105].map(uuid).sort().join() && cards.jobs.every(({ state, code }) => state === 'needs you' && code === 'stopped'), 'the taken out ones are gone, the stopped ones say so', cards.jobs.map(({ state, code }) => [state, code]));
      t.ok(cards.consent.all === null && !(await m.call(BEN, 'GET', 'answers')).answers.length, '"for all my jobs" stays off, the deleted answer stays deleted');
      const mine = (await m.call(ANN, 'GET', 'me')).me; t.ok(mine.facts.gender === undefined && mine.facts.veteran === 'no' && mine.yes === null && (await m.call(ANN, 'GET', 'jobs')).consent.all === null, 'emptied in practice is empty for real, and no yes from practice counts', mine);
    } finally { await m.shut(); }
  },
  async 'practice says so'() {
    const m = await machine(); try {
      await m.up(false); const status = await m.call(ANN, 'GET', 'status'); t.ok(status.on && status.practice === true && status.only === null, 'the page is told that this is practice', status);
      await m.apply(ANN, 6201); const card = await m.comes(ANN, 6201, ['check']); await m.send(ANN, 6201); const end = await m.comes(ANN, 6201, DONE, 90000), list = await m.call(ANN, 'GET', 'jobs');
      t.ok(card?.practice === true && end?.state === 'sent' && end.practice === true && list.practice === true, 'every card and the list say practice', [card?.practice, end?.state, end?.practice, list.practice]);
      await m.down_(); await m.up(true); await m.apply(ANN, 6202); const real = await m.comes(ANN, 6202, ['check']); t.ok(real && !('practice' in real) && !('practice' in await m.call(ANN, 'GET', 'jobs')) && !('practice' in await m.call(ANN, 'GET', 'status')), 'a real one never does');
    } finally { await m.shut(); }
  },
  async 'real for one person'() {
    const m = await machine(); try {
      await m.up(true); await m.apply(BEN, 6301); await m.comes(BEN, 6301, ['check']); fs.writeFileSync(m.STOP, ''); await m.send(BEN, 6301); await m.down_(); fs.rmSync(m.STOP); await m.up(true, false);
      const ben = [await m.call(BEN, 'GET', 'status'), await m.apply(BEN, 6302)]; t.ok(ben[0].on === false && ben[1].http === 503, 'real for named people: nobody else gets in', ben);
      await m.apply(ANN, 6303); await m.comes(ANN, 6303, ['check']); await m.send(ANN, 6303); const end = await m.comes(ANN, 6303, DONE, 90000); t.ok(end?.state === 'sent' && m.company.count(6303) === 1, 'the named person applies, once', end?.state);
      const { row } = m.store.one(uuid(6301), BEN); t.ok(m.company.count(6301) === 0 && row.step === 'needs', 'and no way opens for what somebody else left in the line: it says that it was not sent', [row.step, row.code]);
    } finally { await m.shut(); }
  },
  async 'Pro'() {
    const m = await machine(); try {
      await m.up(true); await m.apply(ANN, 6401); await m.comes(ANN, 6401, ['check']);
      const none = [[], [{ plan: 'pro_monthly', status: 'canceled' }], [{ plan: 'pack', status: 'active' }], [{}], [{ plan: 'pro_monthly', status: 'past_due' }]], got = [];
      for (const plan of none) { m.plans[ANN] = plan; got.push([(await m.apply(ANN, 6402)).refused?.[0]?.reason, (await m.send(ANN, 6401)).reason, (await m.call(ANN, 'POST', `jobs/${uuid(6401)}/again`, {})).reason].join()); }
      t.ok(got.every((each) => each === 'plan,plan,plan'), 'the mark without Pro: no new job, no Send, no new start', got);
      const odd = []; for (const how of [() => { m.down = true; }, () => { m.down = false; m.plans[ANN] = { message: 'no' }; }, () => { m.plans[ANN] = null; }]) { how(); odd.push([(await m.apply(ANN, 6402)).refused?.[0]?.reason, (await m.send(ANN, 6401)).reason].join()); }
      t.ok(odd.every((each) => each === 'server-off,server-off'), 'the plan can\'t be read: nothing starts and nothing is sent either', odd);
      await sleep(4000); t.ok(m.company.count(6401) === 0 && !(await m.card(ANN, 6402)) && (await m.card(ANN, 6401)).state === 'check', 'nothing arrived, and the card is still there');
      m.plans[ANN] = []; const open = [await m.call(ANN, 'POST', 'stop', {}), await m.call(ANN, 'DELETE', 'consent'), await m.call(ANN, 'DELETE', `jobs/${uuid(6401)}`)]; m.marks[ANN] = false; open.push(await m.call(ANN, 'POST', 'stop', {}), await m.call(ANN, 'DELETE', 'consent'), await m.call(ANN, 'DELETE', 'answers', { all: true }), await m.call(ANN, 'DELETE', 'me'));
      t.ok(open.every((each) => each.http === 200 && each.ok), 'without Pro, and without the mark: stop, take out and delete still work', open);
      m.marks[ANN] = true; m.plans[ANN] = [{ plan: 'pro_yearly', status: 'active' }]; await m.apply(ANN, 6403); await m.comes(ANN, 6403, ['check']); await m.send(ANN, 6403); t.ok((await m.comes(ANN, 6403, DONE, 90000))?.state === 'sent' && m.company.count(6403) === 1, 'with Pro it goes, once');
    } finally { await m.shut(); }
  },
  // the two programs, with the settings dash.sh and the unit give them
  async 'the programs'() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'programs-')), at = (name) => path.join(dir, name), src = (name) => path.join(import.meta.dirname, '../src', name), running = []; for (const [name, what] of [['secret', 'x'.repeat(64)], ['key', randomBytes(32).toString('hex')], ['lane.json', '{"systems":["greenhouse"]}']]) fs.writeFileSync(at(name), what);
    const people = http.createServer((request, response) => { const id = WHO[request.headers.authorization]; response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(request.url.includes('/subscriptions?') ? PRO : { id, app_metadata: { apply: true } })); }); await new Promise((done) => people.listen(0, '127.0.0.1', done));
    const start = (file, env) => { const one = spawn(process.execPath, ['--no-warnings', src(file)], { env: { PATH: process.env.PATH, HOME: dir, NODE_PATH: process.env.NODE_PATH || '', ...env }, stdio: ['ignore', 'pipe', 'inherit'] }); running.push(one); return new Promise((done) => { one.stdout.on('data', (part) => { if (/ready|listening/.test(part)) done(one); }); one.on('exit', () => done(null)); }); };
    const front = async (more) => { const one = await start('door.mjs', { CREDENTIALS_DIRECTORY: dir, SUPABASE_URL: `http://127.0.0.1:${people.address().port}`, SUPABASE_KEY: 'public', RUNNER_SOCKET: at('http.sock'), GATES: dir, LISTEN: at('door.sock'), ...more }); return { call: talk({ socketPath: at('door.sock') }), stop: () => new Promise((done) => { one.on('exit', done); one.kill(); }) }; };
    try {
      const ready = await start('dash-main.mjs', { RUNNER_REAL: 'no', RUNNER_DB: at('practice.db'), RUNNER_KEY_FILE: at('key'), RUNNER_SECRET: at('secret'), RUNNER_SOCKET: at('http.sock'), RUNNER_LANE: at('lane.json'), RUNNER_ENGINE: fake.ENGINE, RUNNER_TEMP: at('temp') }); t.ok(ready, 'the runner starts');
      let d = await front({ APPLY_REAL: 'no', APPLY_TESTERS: at('testers') }); const on = async () => [(await d.call(ANN, 'GET', 'status')).on, (await d.call(BEN, 'GET', 'status')).on].join();
      t.ok(await on() === 'false,false', 'closed, no list on the server: nobody gets in'); fs.writeFileSync(at('testers'), `# who\n${ANN.toUpperCase()}\r\nnobody\n`); t.ok(await on() === 'true,false', 'named in the file: at once, without a restart');
      const list = await d.call(ANN, 'GET', 'jobs'); t.ok(list.practice === true && list.consent.on === true, 'and "without asking again" can be tried in practice', list); await d.stop();
      for (const [more, want] of [[{}, 'true,false'], [{ APPLY_FOR: 'named' }, 'true,false'], [{ APPLY_FOR: 'all' }, 'true,false'], [{ APPLY_FOR: 'everyone' }, 'true,true']]) { d = await front({ APPLY_REAL: 'yes', APPLY_ONLY: 'any', APPLY_TESTERS: at('testers'), ...more }); const got = await on(); t.ok(got === want, 'real, APPLY_FOR ' + (more.APPLY_FOR || 'not written') + ': ' + want, got); await d.stop(); }
      d = await front({ APPLY_REAL: 'no', APPLY_FOR: 'everyone', APPLY_TESTERS: at('testers') }); t.ok(await on() === 'true,false', 'practice is never for everyone'); await d.stop();
    } finally { for (const one of running) one.kill('SIGKILL'); people.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  }
};
for (const [name, work] of Object.entries(cases)) if (!only || only.includes(name)) { console.log(name); try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } }
process.exit(t.end() ? 1 : 0);
