// The first real try, against the fake company at Greenhouse's own names: the door, the way to one job, and what the dashboard gets.
//   node first-try.test.mjs [parts of names, with commas]
import { CONSENT, TRUTH, wordsFor } from '../src/apply-sends.mjs';
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import tls from 'node:tls';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, fake, application, FACTS, report, sleep, until, uuid } from './kit.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { door, supabase } from '../src/door.mjs';
import { loadEngine } from '../src/engine.mjs';
import { dialPublic, isPublic, nameOf, openGate } from '../src/gate.mjs';
import { Runner } from '../src/runner.mjs';
import { STANDING_WORDS, standard } from '../src/standing.mjs';
import { Store } from '../src/store.mjs';
import { jobOf, mayGo } from '../src/way.mjs';
const only = process.argv[2]?.split(','), t = report('first try ' + (only || '')), SITE = 'https://www.atshack.com', BASE = '/apply', errors = [];
const ANN = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222', EVE = '33333333-3333-4333-8333-333333333333';
const token = (id, ends = Date.now() / 1000 + 3600) => ['e30', Buffer.from(JSON.stringify({ sub: id, exp: ends })).toString('base64url'), 'sig' + id.slice(0, 4)].join('.');
const users = { [token(ANN)]: { id: ANN, app_metadata: { apply: true } }, [token(BEN)]: { id: BEN, app_metadata: { apply: true } }, [token(EVE)]: { id: EVE, app_metadata: { apply: 'true' }, user_metadata: { apply: true }, apply: true } }, TOKEN = Object.fromEntries(Object.entries(users).map(([key, { id }]) => [id, key]));
const temp = (name) => path.join(os.tmpdir(), `${name}-${randomBytes(4).toString('hex')}`);

async function setup({ minutes = 20, only = null, lease, slots = 1, gaps, limit = 3, lane = false } = {}) {
  const company = await fake.start(), engine = await loadEngine(fake.ENGINE), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dash-')), secret = randomBytes(32).toString('hex'), notes = [], asked = [];
  const store = new Store(path.join(dir, 'queue.db'), new Box(randomBytes(32).toString('hex')), engine, { switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } }, stopFile: path.join(dir, 'STOP'), ...(lease ? { lease } : {}), ...(gaps ? { gaps } : {}), perPerson: slots, ...(lane ? { laneFile: path.join(dir, 'lane.json') } : {}) });
  if (lane) fs.writeFileSync(path.join(dir, 'lane.json'), '{"systems":["greenhouse"]}');
  let ways, runner, web; const inner = temp('in') + '.sock';
  const other = new Store(path.join(dir, 'other.db'), store.box, engine);
  const boot = async () => { ways = new Map(); const mine = ways; runner = new Runner({ store, engine, chromium, ways: (id) => mine.get(id) || null, trust: 'fake', name: 'dash', slots, perHost: slots, mostWaiting: 2, holdMs: 45000, temp: path.join(dir, 'temp'), sandbox: process.getuid() !== 0, hooks: { error: (error) => errors.push(String(error.stack || error)) } }); web = dashboard({ store, beside: other, runner, secret, ways, limit }); fs.rmSync(inner, { force: true }); await web.listen(inner); runner.start(); };
  await boot();
  // the server is killed: nobody says goodbye to the database, the browsers are gone, and a new one starts on the same files
  const kill = async () => { runner.going = false; clearInterval(runner.beat); const open = [...runner.sessions.values()]; for (const each of open) { each.gone = 'killed'; clearInterval(each.clock); } web.stop(); await Promise.all(open.map((each) => each.browser?.close().catch(() => {}))); await boot(); };
  const get = async (url, { headers }) => { asked.push(url); const user = users[headers.Authorization.slice(7)]; return user ? Response.json(url.includes('/subscriptions?') ? [{ plan: 'pro_monthly', status: 'active' }] : user) : new Response('{}', { status: 401 }); };
  const front = door({ who: supabase({ url: 'https://supabase.example', key: 'public', get, keep: 0 }), runner: inner, secret, real: true, only, ports: true, folder: dir, minutes, dial: async () => net.connect(company.port, '127.0.0.1'), note: (what) => notes.push(what) });
  await front.listen(0); const port = front.server.address().port;
  const call = (who, method, at, body, more = {}) => new Promise((done, no) => { const data = body === undefined ? null : Buffer.from(JSON.stringify(body)); const to = http.request({ host: '127.0.0.1', port, path: BASE + '/' + at, method, headers: { ...(who ? { authorization: who.includes(' ') ? who : 'Bearer ' + (TOKEN[who] || who) } : {}), origin: SITE, 'x-forwarded-for': '9.9.9.9', ...(data ? { 'content-length': data.length } : {}), ...more } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); const raw = Buffer.concat(all); let value = {}; try { value = JSON.parse(raw); } catch (_) { /* a file */ } done({ status: reply.statusCode, headers: reply.headers, raw, ...value }); }); to.on('error', no); to.end(data); });
  const apply = (who, n, more = {}) => { const { match, place, ...raw } = application('greenhouse', n); return call(who, 'POST', 'jobs', { facts: FACTS, applications: [{ ...raw, show: { place: 'Dallas, TX', pay: '$22', feed: 'f' + n }, mode: 'review', ...more }] }); };
  const card = async (who, n) => (await call(who, 'GET', 'jobs')).jobs?.find((each) => each.id === uuid(n)), comes = (who, n, states, ms = 45000) => until(async () => { await sleep(700); const now = await card(who, n); return now && states.includes(now.state) && (now.state !== 'needs you' || now.live || now.why) && now; }, ms);
  const send = async (who, n, more = {}) => { const now = await card(who, n); return call(who, 'POST', `jobs/${uuid(n)}/send`, { seen: now.seen, answers: Object.fromEntries(now.asks.map(({ ask, options, kind }) => [ask, kind === 'many' ? [options[0]] : options[0] || 'Yes'])), agreed: Object.fromEntries(now.agrees.map(({ id, kind, options }) => [id, kind === 'tick' ? true : kind === 'sign' ? 'Robin Vale' : options[0]])), ...more }); };
  return { at: `http://127.0.0.1:${port}`, company, store, other, dir, kill, get runner() { return runner; }, get ways() { return ways; }, front, notes, asked, dir, inner, secret, call, apply, card, comes, send, async shut() { await runner.stop(); web.stop(); front.stop(); company.stop(); store.db.close(); other.db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
const WITHOUT = { answers: application('greenhouse', 5000).answers.filter(({ ask }) => !/sponsorship/.test(ask)) };   // one question stays open

const cases = {
  async 'addresses'() {
    const good = ['https://job-boards.greenhouse.io/acme/jobs/5001', 'https://boards.greenhouse.io/acme/jobs/5001/', 'https://job-boards.greenhouse.io/acme/jobs/5001?gh_src=x'], bad = ['http://job-boards.greenhouse.io/acme/jobs/5001', 'https://job-boards.greenhouse.io/acme', 'https://job-boards.greenhouse.io:8443/acme/jobs/5001', 'https://a@job-boards.greenhouse.io/acme/jobs/5001', 'https://job-boards.greenhouse.io.evil.example/acme/jobs/5001', 'https://evil.example/https://job-boards.greenhouse.io/acme/jobs/5001', 'https://job-boards.greenhouse.io/acme/jobs/5001/../5002x', 'https://127.0.0.1/acme/jobs/5001', 'https://my.greenhouse.io/acme/jobs/5001', 'javascript:1', '', null];
    t.ok(good.every(jobOf) && !bad.some(jobOf), 'only a full job address at Greenhouse counts', [good.map(jobOf), bad.filter(jobOf)]);
    const way = { system: 'greenhouse', path: '/acme/jobs/5001' }, H = 'https://job-boards.greenhouse.io';
    t.ok(['/acme/jobs/5001', '/acme/jobs/5001/confirmation', '/robots.txt', '/acme/jobs/5001?x=1'].every((at) => mayGo(way, H + at, true)), 'this job\'s own pages open');
    t.ok(!['/acme/jobs/5002', '/acme/jobs/50012', '/acme', '/other/jobs/5001', '/'].some((at) => mayGo(way, H + at, true)) && !mayGo(way, 'https://www.google.com/recaptcha/x', true) && !mayGo(way, 'https://www.google.com/search') && !mayGo(way, 'https://tracker.example/') && !mayGo(way, 'http://job-boards.greenhouse.io/acme/jobs/5001') && mayGo(way, 'https://www.recaptcha.net/recaptcha/enterprise.js'), 'no other job, no other page, no other name');
    const s3 = 'https://grnhse-prod-jben-us-east-1.s3.amazonaws.com/'; t.ok(!mayGo(way, s3) && mayGo({ ...way, file: true }, s3), 'the place for files is no name of this form before Send');
    t.ok(['10.0.0.5', '127.0.0.1', '169.254.169.254', '192.168.1.1', '172.17.0.1', '100.100.1.1', '0.0.0.0', '224.0.0.1', '::1'].every((each) => !isPublic(each)) && isPublic('104.18.1.1'), 'the gate never dials into our own network');
    t.ok(await dialPublic('localhost').then((to) => { to.destroy(); return false; }, () => true), 'also not when a name points there');
  },
  async 'gate'() {
    const company = await fake.start(), dialed = []; const gate = await openGate({ hosts: ['good.example'], until: Date.now() + 4000, dial: async (name) => { dialed.push(name); return net.connect(company.port, '127.0.0.1'); } });
    const go = (servername) => new Promise((done) => { const to = tls.connect({ port: gate.port, host: '127.0.0.1', servername, rejectUnauthorized: false }, () => { done(true); }); to.on('error', () => done(false)); to.on('close', () => done(false)); }), held = tls.connect({ port: gate.port, host: '127.0.0.1', servername: 'good.example', rejectUnauthorized: false }); held.on('error', () => {});
    t.ok(await go('good.example') && !await go('evil.example') && !await go('good.example.evil.example') && !await go(undefined) && dialed.every((name) => name === 'good.example'), 'only the names on the list get a connection', [dialed, gate.seen]);
    const raw = await new Promise((done) => { const to = net.connect(gate.port, '127.0.0.1', () => to.write('GET / HTTP/1.1\r\nHost: good.example\r\n\r\n')); let got = ''; to.on('data', (part) => { got += part; }); to.on('close', () => done(got)); to.on('error', () => {}); });
    t.ok(raw === '' && nameOf(Buffer.from('GET /')) === '' && nameOf(Buffer.from([22, 3, 1])) === null, 'what is no TLS gets nothing');
    const cut = new Promise((done) => held.on('close', () => done(Date.now()))); const at = await cut;
    t.ok(at >= gate.until - 50 && at < gate.until + 1500 && !await go('good.example') && !gate.open, 'after its time it closes by itself, open connections too');
    company.stop();
  },
  async 'sign-in'() {
    const w = await setup(); try {
      const kinds = await Promise.all([['no sign-in', ''], ['nonsense', 'Bearer x'], ['somebody unknown', token('44444444-4444-4444-8444-444444444444')], ['an old one', token(ANN, Date.now() / 1000 - 5)]].map(async ([, who]) => (await w.call(who, 'GET', 'jobs')).status));
      t.ok(kinds.every((each) => each === 401), 'without a good sign-in: 401', kinds);
      const off = [await w.call(EVE, 'GET', 'status'), await w.call(EVE, 'GET', 'jobs'), await w.apply(EVE, 5101)];
      t.ok(off[0].on === false && off[1].status === 403 && off[1].reason === 'off' && off[2].status === 403 && !w.ways.size && !w.front.ways.size, 'a member without the mark, also one who wrote it into their own data: off', off.map(({ status }) => status));
      const removed = await w.call(EVE, 'DELETE', 'replies/55555555-5555-4555-8555-555555555555'), closed = await w.call(EVE, 'GET', 'replies'); t.ok(removed.status === 200 && removed.ok === true && removed.reason === 'gone' && closed.status === 403, 'but they can still remove one application', [removed.status, closed.status]);
      t.ok((({ on, only }) => on === true && only === null)(await w.call(ANN, 'GET', 'status')), 'the chosen member: on, for every job');
      const other = await w.call(ANN, 'GET', 'status', undefined, { origin: 'https://evil.example' }), pre = await w.call('', 'OPTIONS', 'jobs');
      t.ok(other.status === 403 && !other.headers['access-control-allow-origin'] && pre.status === 200 && pre.headers['access-control-allow-origin'] === SITE, 'only our own site may ask');
      const straight = await new Promise((done) => http.get({ socketPath: w.inner, path: '/jobs', headers: { 'x-person': ANN, 'x-door': 'x'.repeat(64) } }, (reply) => { reply.resume(); done(reply.statusCode); })), pretend = await w.call(EVE, 'GET', 'jobs', undefined, { 'x-person': ANN, 'x-door': w.secret });
      t.ok(straight === 404 && pretend.status === 403, 'nobody gets past the door, and nobody says who they are by themselves', [straight, pretend.status]);
      let last; for (let i = 0; i < 30; i++) last = await w.call('Bearer x', 'GET', 'jobs', undefined, { 'x-forwarded-for': '8.8.8.8' });
      t.ok(last.status === 429, 'too many bad sign-ins from one address: later');
    } finally { await w.shut(); }
  },
  async 'one job'() {
    const w = await setup(); try {
      w.company.plan[5201] = { tail: '<script>addEventListener("load", () => { const a = document.createElement("iframe"); a.src = "https://evil.example/x"; document.body.append(a); });</script>' };
      const taken = await w.apply(ANN, 5201, WITHOUT);
      t.ok(taken.ok && taken.jobs[0].feed === 'f5201' && !w.front.ways.size && await until(() => w.front.ways.size === 1, 5000), 'Apply takes the job at once, and its way opens when its turn comes', taken);
      let now = await w.comes(ANN, 5201, ['check']);
      t.ok(now && now.asks.length === 1 && /sponsorship/.test(now.asks[0].ask) && now.fileOut === 0 && !w.company.uploads.length && now.rows.some(([, value]) => value === now.resume) && now.rows.some(([, value]) => /@/.test(value)), 'the card comes: everything that goes out, one open question, and the resume is still here', now && [now.asks, now.rows, now.fileOut, w.company.uploads]);
      const picture = await w.call(ANN, 'GET', `jobs/${uuid(5201)}/picture`);
      t.ok(picture.headers['content-type'] === 'image/jpeg' && picture.raw[0] === 0xff && picture.raw.length > 5000, 'and a picture of the filled-in form');
      t.ok((await w.call(BEN, 'GET', `jobs/${uuid(5201)}/picture`)).status === 404 && (await w.call(BEN, 'POST', `jobs/${uuid(5201)}/send`, {})).status === 404 && !(await w.call(BEN, 'GET', 'jobs')).jobs.length, 'another member sees nothing of it and can\'t send it');
      t.ok(await until(() => !w.front.ways.size, 25000), 'nothing to do on the page any more: the way closes before its time');
      t.ok((await w.send(ANN, 5201, { answers: {} })).reason === 'questions' && (await w.send(ANN, 5201, { seen: 'x' })).reason === 'changed' && !w.company.count(5201), 'no Send with an open question, or for something else than they saw');
      const id = uuid(5201), { ask, options } = now.asks[0], wrong = await w.call(ANN, 'POST', `jobs/${id}/answer`, { ask, answer: 'Perhaps' }), right = await w.call(ANN, 'POST', `jobs/${id}/answer`, { ask, answer: options[0], remember: true }), then = await w.call(ANN, 'POST', `jobs/${id}/answer`, { ask, answer: 'No' });
      t.ok(!wrong.ok && right.ok && !right.job.asks.length && then.job.rows.some(([name, value]) => name === ask && value === 'No') && then.job.rows.filter(([name]) => name === ask).length === 1 && (await w.call(ANN, 'GET', 'answers')).answers[0].answer === options[0] && !w.company.count(5201), 'an answer is kept at once, can be changed, is remembered if they want it, and sends nothing', [wrong, right.job?.rows, then.job?.rows]);
      const sent = await w.send(ANN, 5201); now = await w.comes(ANN, 5201, ['sent', 'not confirmed', 'needs you', 'check'], 60000);
      t.ok(sent.ok && now?.state === 'sent' && /thank you/i.test(now.proof) && w.company.count(5201) === 1 && w.company.uploads.length === 2 && w.company.uploads.every(({ at }) => at >= now.fileOut) && now.copy, 'one press on Send: the resume goes, it is sent once, and the receipt is read', [sent, now?.state, now?.why, now?.rows, w.company.count(5201), w.company.uploads, errors]);
      const copy = await w.call(ANN, 'GET', `jobs/${uuid(5201)}/copy`);
      t.ok(copy.files?.length >= 1 && copy.answers.some(([ask, answer]) => /sponsorship/.test(ask) && answer === 'No'), 'the person gets a copy of every answer and file', copy.files?.length);
      const names = w.company.log.map(({ host, path: at }) => host + at), out = w.store.get('select * from efforts');
      t.ok(!names.some((each) => /tracker|evil/.test(each)) && /tracker\.example/.test(out.outside) && /sent/.test(out.stops), 'names the form does not need were never reached, and the log says so', [names, out]);
      t.ok(!/Robin|Vale|greenhouse\.io\/|sponsor|@/.test(JSON.stringify([out, w.notes])), 'the log holds nothing about the person or the job', [out, w.notes]);
      const twice = [await w.apply(ANN, 5201), await w.apply(ANN, 5201, { id: uuid(95201) })]; now = await w.comes(ANN, 95201, ['needs you']);
      t.ok(twice[0].refused[0].reason === 'busy' && /already/i.test(now?.why || '') && w.company.count(5201) === 1, 'the same job again: never sent twice', [twice, now]);
    } finally { await w.shut(); }
  },
  async 'other address'() {
    const w = await setup(); try {
      const say = [];
      for (const url of ['https://jobs.lever.co/acme/' + uuid(1), 'https://job-boards.greenhouse.io/acme', 'https://evil.example/acme/jobs/5001', 'https://steps.example/job/1']) say.push((await w.apply(ANN, 5301, { url })).refused?.[0]?.reason);
      t.ok(say.every((each) => each === 'site') && !w.front.ways.size && !w.company.log.length, 'any other address: refused, and no way opens', say);
      const clock = await w.apply(ANN, 5304, { approvedAt: Date.now() + 600000 }), out = await w.call(ANN, 'DELETE', `jobs/${uuid(5304)}`); await until(async () => { const gone = await w.call(ANN, 'DELETE', `jobs/${uuid(5304)}`); return gone.status === 404 || gone.ok; }, 40000); const back = await w.apply(ANN, 5304);
      t.ok(clock.ok && back.ok, 'a computer whose clock is wrong can apply, and taken out means it can start again at once', [clock, out, back]); await w.call(ANN, 'POST', 'stop', {}); await until(() => !w.front.ways.size, 25000);
      const pair = await Promise.all([w.apply(ANN, 5303), w.apply(ANN, 5303)]); t.ok(pair.filter(({ ok }) => ok).length === 1 && await until(() => w.front.ways.size === 1, 5000), 'two presses in the same moment: one way, one job', pair.map(({ ok, refused }) => [ok, refused])); await w.call(ANN, 'POST', 'stop', {}); await until(() => !w.front.ways.size, 25000);
      w.company.plan[5302] = { tail: '<script>addEventListener("load", () => setTimeout(() => { location.href = "/acme/jobs/5399"; }, 50));</script>' };
      await w.apply(ANN, 5302); const now = await w.comes(ANN, 5302, ['needs you', 'check'], 40000);
      t.ok(now?.state === 'needs you' && !w.company.log.some(({ path: at }) => /5399/.test(at)) && !w.company.uploads.length, 'a page that goes on to another job: that one never opens, and it ends there', [now?.state, now?.code, now?.why]);
    } finally { await w.shut(); }
  },
  async 'stops after Send'() {
    const w = await setup(); try {
      const go = async (n) => { await w.apply(ANN, n); await w.comes(ANN, n, ['check']); return n; };
      w.company.plan[await go(5901)] = { tail: '<script>addEventListener("load", () => setTimeout(() => { location.href = "/acme/jobs/5999"; }, 50));</script>' }; await w.send(ANN, 5901);
      const lost = await w.comes(ANN, 5901, ['needs you', 'not confirmed', 'sent']); await sleep(6000);
      t.ok(lost?.state === 'needs you' && lost.why.endsWith('Your application was not submitted. The company may already have your resume file.') && !/nothing was sent/i.test(lost.why) && !w.company.count(5901) && (await w.card(ANN, 5901)).state === 'needs you', 'stopped before the click: it says not submitted, says where the file may be, and does not start by itself', [lost?.state, lost?.why, w.company.count(5901)]);
      await go(5902); w.runner.hooks.submitting = async (session) => { w.runner.hooks.submitting = null; await session.browser.close(); }; await w.send(ANN, 5902);
      const cut = await w.comes(ANN, 5902, ['needs you', 'not confirmed', 'sent']); await sleep(6000);
      const more = await w.call(ANN, 'POST', `jobs/${uuid(5902)}/send`, { seen: 'x', answers: {}, agreed: {} }), twice = await w.apply(ANN, 5902, { id: uuid(95902) }), end = await w.comes(ANN, 95902, ['needs you', 'check', 'sent']);
      t.ok(cut?.state === 'not confirmed' && !/not submitted|nothing was sent/i.test(cut.why) && !more.ok && end?.code === 'duplicate' && !w.company.count(5902), 'the browser dies after "submitting" is written down and before the click: unclear, and never a second time', [cut?.state, cut?.why, more, twice.refused, end?.code]);
    } finally { await w.shut(); }
  },
  async 'taken out'() {   // in every state: it stops first, then nothing that names it is left in either file, and what was sent is never sent twice
    const w = await setup(); try { let n = 700000; const halt = path.join(w.dir, 'STOP');
      const step = (n) => w.store.get('select step, wait, live from jobs where id = ?', uuid(n)), at = (n, want) => until(() => step(n)?.step === want, 20000);
      const files = [['queue', w.store], ['other', w.other]], left = (n) => files.flatMap(([name, { db }]) => db.prepare("select name from sqlite_master where type = 'table'").all().flatMap(({ name: table }) => { const cols = db.prepare('select name from pragma_table_info(?)').all(table).map((each) => each.name).filter((each) => /^(id|job)$/.test(each)); return cols.filter((col) => db.prepare(`select 1 from ${table} where ${col} = ?`).get(uuid(n))).map((col) => `${name}.${table}.${col}`); })).filter((each) => !/events/.test(each));
      const answers = {}, check = (moment, got, want, sends) => { answers[moment] = got; const now = left(n); t.ok(got.ok === true && (want instanceof RegExp ? want.test(got.sent) : got.sent === want) && !now.length && w.company.count(n) === sends && !w.runner.sessions.has(uuid(n)), `taken out: ${moment}`, [{ ok: got.ok, reason: got.reason, sent: got.sent, file: got.file }, now, w.company.count(n)]); };
      for (const moment of ['queued', 'opening', 'filling', 'waiting for answers', 'stopped', 'its page open for them', 'Send pressed, queued', 'Send pressed, filling', 'the moment before the click', 'the company has it', 'unconfirmed', 'sent']) {
        n += 1; let got; const go = async () => { got = await w.call(ANN, 'DELETE', 'replies/' + uuid(n)); }; w.store.run('delete from claims'); w.store.run('update people set day_limit = 100');
        if (/queued/.test(moment) && !/Send/.test(moment)) fs.writeFileSync(halt, '');
        if (moment === 'its page open for them') w.company.plan[n] = { go: 'thanks', tail: '<iframe title="checkbox" src="https://www.recaptcha.net/recaptcha/enterprise/anchor?x=1" width="300" height="90"></iframe>' };
        await w.apply(ANN, n); w.other.replies.add(ANN, { id: uuid(n), title: 'Cook', company: 'Rosa' }, 'person');
        if (moment === 'queued') { await go(); fs.rmSync(halt); check(moment, got, '', 0); continue; }
        if (/^(opening|filling)$/.test(moment)) { await at(n, moment); await go(); await sleep(3000); check(moment, got, '', 0); continue; }
        if (moment === 'its page open for them') { await until(() => step(n)?.live, 30000); const was = step(n); await go(); await sleep(1500); check(moment + (was?.live ? '' : ' (it never opened)'), was?.live ? got : {}, '', 0); continue; }
        if (moment === 'stopped') { await at(n, 'filling'); await w.call(ANN, 'POST', 'stop'); await at(n, 'needs'); await go(); check(moment, got, '', 0); continue; }
        await w.comes(ANN, n, ['check']); if (moment === 'waiting for answers') { await go(); check(moment, got, '', 0); continue; }
        if (moment === 'Send pressed, queued') fs.writeFileSync(halt, '');
        let done; const over = new Promise((yes) => { done = yes; });
        if (moment === 'the moment before the click') w.runner.hooks.submitting = async () => { w.runner.hooks.submitting = null; const going = go().then(done); await sleep(300); void going; };
        if (moment === 'the company has it') w.company.onPost = async () => { w.company.onPost = null; go().then(done); await sleep(300); };
        if (moment === 'unconfirmed') w.runner.hooks.submitting = async (session) => { w.runner.hooks.submitting = null; await session.browser.close(); };
        await w.send(ANN, n);
        if (moment === 'Send pressed, queued') { await go(); fs.rmSync(halt); await sleep(3000); check(moment, got, '', 0); }
        if (moment === 'Send pressed, filling') { await at(n, 'filling'); await go(); await sleep(3000); check(moment, got, '', 0); }
        if (moment === 'the moment before the click') { await over; await sleep(2000); check(moment, got, '', 0); }
        if (moment === 'the company has it') { await over; check(moment, got, /yes|maybe/, 1); }
        if (moment === 'unconfirmed') { await w.comes(ANN, n, ['not confirmed']); await go(); check(moment, got, 'maybe', 0); }
        if (moment === 'sent') { await w.comes(ANN, n, ['sent']); await go(); check(moment, got, 'yes', 1); }
        if (/the company has it|unconfirmed|^sent/.test(moment)) { const before = w.company.count(n); await w.apply(ANN, n, { id: uuid(n + 90000) }); const end = await w.comes(ANN, n + 90000, ['needs you', 'check', 'sent']); t.ok(end?.code === 'duplicate' && w.company.count(n) === before, `${moment}: taken out, and never sent a second time`, [end?.state, end?.code]); await w.call(ANN, 'DELETE', 'replies/' + uuid(n + 90000)); }
      }
    } finally { await w.shut(); }
  },
  async 'a code after Send'() {   // the company emails a code once it has the form. The person types it on our page
    const w = await setup(); try {
      const CODE = '12AB34CD', type = (n, code) => w.call(ANN, 'POST', `jobs/${uuid(n)}/code`, { code }), go = async (n, plan = {}) => { w.company.plan[n] = { code: CODE, ...plan }; await until(() => w.front.ways.size < 2, 40000); await w.apply(ANN, n); await w.comes(ANN, n, ['check']); await w.send(ANN, n); const start = Date.now(), now = await until(async () => { await sleep(700); const each = await w.card(ANN, n); return each?.code === 'emailed' && each; }, 30000); return { ...now, after: Date.now() - start }; };
      const tried = (n, tries) => until(async () => { await sleep(700); const now = await w.card(ANN, n); return now?.state === 'confirm with employer' && now.codeTries === tries && now; }, 20000), end = (n) => w.comes(ANN, n, ['sent', 'not confirmed', 'needs you'], 70000), clean = () => { w.store.run('delete from claims'); w.store.run('update people set day_limit = 100'); };
      let now = await go(710001), was = Date.now(); t.ok(now.state === 'confirm with employer' && now.live && now.codeSentTo === 'robin.vale@example.com' && now.codeKind.length === 8 && now.codeKind.letters && now.codeTries === 0 && now.codeTill - Date.now() > 15 * 60000 && now.codeAgain && /emailed you a code/.test(now.why) && !w.company.count(710001), 'the card asks for the code at once, says where it went and until when', now);
      let got = await type(710001, '12ab-34CD'.replace('ab', 'AB')); const twice = await type(710001, CODE); t.ok(got.ok && twice.reason === 'busy' && (await w.card(ANN, 710001)).state === 'checking', 'the right code goes in once', [got, twice]);
      now = await end(710001); t.ok(now.state === 'sent' && /thank you for applying/i.test(now.proof) && now.picture && w.company.count(710001) === 1 && Date.now() - was < 15000, 'the real thank-you page, "Sign in to keep tabs" on it: sent, within seconds, with a picture of the end', [now.state, now.code, now.why, now.proof, now.picture, Date.now() - was]); clean();
      now = await go(710002); const bad = [await type(710002, ''), await type(710002, 'x'.repeat(30)), await type(710002, '<b>'), await type(710002, '12AB')]; await type(710002, 'WRONG123'); now = await tried(710002, 1); t.ok(bad.every(({ reason }) => reason === 'fields') && now?.live && now.codeAgain && /incorrect/.test(now.codeSays) && !w.company.count(710002), 'a wrong code: they are told in the company\'s words, and can try again', [bad, now?.state, now?.codeTries, now?.codeSays]);
      const again = (n, who = ANN) => w.call(who, 'POST', `jobs/${uuid(n)}/again`, {}), asked = (n, times) => until(async () => { await sleep(700); const each = await w.card(ANN, n); return each?.code === 'emailed' && each.codeNew === times && each; }, 40000);
      const fresh = await again(710002); now = await asked(710002, 1); t.ok(fresh.ok && now?.codeTries === 0 && now.codeTill > Date.now() && !w.company.count(710002), 'a new code: the form is submitted afresh, nothing has arrived yet', [fresh, now?.codeNew]); await type(710002, CODE); now = await end(710002); t.ok(now.state === 'sent' && w.company.count(710002) === 1 && !(await again(710002)).ok, 'then the right one: sent, arrived once, and never again after that', [now.state, now.why]); clean();
      await go(710003, { codeReload: true }); await type(710003, 'WRONG123'); await sleep(4000); now = await until(async () => { await sleep(700); const each = await w.card(ANN, 710003); return each?.state === 'confirm with employer' && each; }, 20000); await type(710003, CODE); const last = await end(710003); t.ok(now?.live && last.state === 'sent' && w.company.count(710003) === 1, 'a code page that loads anew: still asked, then sent', [now?.state, now?.codeTries, last.state, last.why]); clean();
      // "I'm done" in the live view, before and after the company's own Submit was pressed there
      await go(710004, { codeSlow: 1500 }); const self = { origin: 'https://api.atshack.com' }, key = 'Ticket ' + (await w.call(ANN, 'POST', `jobs/${uuid(710004)}/live`, {})).url.split('#')[1], done = async () => { const start = Date.now(), said = await w.call(key, 'POST', 'live/done', {}, self); return { status: said.status, ok: said.ok, reason: said.reason, state: said.state, ms: Date.now() - start }; }; await w.call(key, 'POST', 'live/open', { width: 390, height: 700 }, self);
      const early = await done(), { page } = w.runner.sessions.get(uuid(710004)); for (let i = 0; i < 8; i++) await page.fill('#security-input-' + i, CODE[i]); await page.click('form button[type=submit]'); const during = await done(); now = await end(710004); const late = await done();
      t.ok(early.reason === 'not yet' && early.ms < 3500 && during.ms < 3500 && (during.ok || during.reason === 'not yet') && now.state === 'sent' && [409, 401].includes(late.status) && w.company.count(710004) === 1, '"I\'m done" before, during and after: an answer within three seconds, and it ends as sent', [early, during, late, now.state]); clean();
      await go(710005); w.runner.sessions.get(uuid(710005)).way.until = Date.now() + 500; now = await end(710005); const over = await type(710005, CODE); t.ok(now.state === 'needs you' && now.code === 'nocode' && now.canAgain && /^Not sent\. The code was not entered in time/.test(now.why) && !/may already/.test(now.why) && over.reason === 'closed' && !w.company.count(710005), 'too late: not sent, and it says so', [now.state, now.code, now.why, over]);
      const other_ = await again(710005, BEN), more = await again(710005); now = await asked(710005, 1); await type(710005, CODE); now = await end(710005); t.ok(other_.ok !== true && more.ok && now.state === 'sent' && w.company.count(710005) === 1, '"Start again": the same answers, a new code, sent once', [other_.status, more, now.state, now.why]); clean();
      await go(710008, { codeHold: 25000 }); await type(710008, CODE); await sleep(15000); now = await w.card(ANN, 710008); const busy = [await again(710008), await type(710008, CODE)]; t.ok(now.state === 'checking' && now.codeTries === 0 && busy.every(({ reason }) => reason === 'busy'), 'no answer yet is not a wrong code: still checking, no new code, no second try', [now.state, now.codeTries, busy]); now = await end(710008); t.ok(now.state === 'sent' && w.company.count(710008) === 1, 'a slow page after the right code: sent once', [now.state, now.why, w.company.count(710008)]); clean();
      await go(710009, { codeHold: 60000 }); await type(710009, CODE); await sleep(3000); w.runner.sessions.get(uuid(710009)).way.until = Date.now() + 500; now = await end(710009); t.ok(now.state === 'not confirmed' && !now.canAgain && !(await again(710009)).ok && w.company.count(710009) === 1, 'the time is over before the page answers: not sure, never again', [now.state, now.code, now.canAgain]); clean();
      await go(710010, { codeHold: 1500, codeSelf: true }); await type(710010, CODE); now = await end(710010); t.ok(now.state === 'sent' && w.company.count(710010) === 1, 'a page that sends by itself after the last letter: we do not press as well', [now.state, w.company.count(710010)]); clean();
      await go(710011); await type(710011, 'WRONG123'); await tried(710011, 1); await type(710011, 'WRONG123'); now = await tried(710011, 2); await type(710011, CODE); const third = await end(710011); t.ok(now?.codeTries === 2 && third.state === 'sent' && w.company.count(710011) === 1, 'wrong twice in the same words, then right', [now?.codeTries, third.state]); clean();
      await go(710013, { codeLost: true }); await type(710013, CODE); await sleep(5000); now = await w.card(ANN, 710013); const cut = (await again(710013)).reason; w.runner.sessions.get(uuid(710013)).way.until = Date.now() + 500; const lost = await end(710013); t.ok(now.state === 'checking' && cut === 'busy' && lost.state === 'not confirmed' && !lost.canAgain && !(await again(710013)).ok && w.company.count(710013) === 1, 'the line is cut right after the submit: not sure, never again', [now.state, cut, lost.state, w.company.count(710013)]); clean();
      await go(710012, { codeHold: 60000 }); { const key = 'Ticket ' + (await w.call(ANN, 'POST', `jobs/${uuid(710012)}/live`, {})).url.split('#')[1], { page } = w.runner.sessions.get(uuid(710012)); await w.call(key, 'POST', 'live/open', { width: 390, height: 700 }, self); await w.call(key, 'POST', 'live/input', { kind: 'text', text: 'x' }, self); for (let i = 0; i < 8; i++) await page.fill('#security-input-' + i, CODE[i]); await page.click('form button[type=submit]'); await sleep(1500); const hand = await again(710012); w.runner.sessions.get(uuid(710012)).way.until = Date.now() + 500; now = await end(710012); t.ok(!hand.ok && now.state === 'not confirmed' && w.company.count(710012) === 1, 'typed by hand and the page hangs: no new code, not sure', [hand, now.state, now.code, w.company.count(710012)]); clean(); }
      await go(710007); const times = []; for (let i = 1; i <= 4; i++) { const got = await again(710007); times.push(got.ok ? !!(await asked(710007, i)) : got.reason); clean(); } t.ok(JSON.stringify(times) === '[true,true,true,"closed"]' && !(await w.card(ANN, 710007)).codeAgain && !w.company.count(710007), 'a new code three times, not a fourth', times); await w.call(ANN, 'DELETE', 'replies/' + uuid(710007));
      await go(710006); const other = await w.call(BEN, 'POST', `jobs/${uuid(710006)}/code`, { code: CODE }); got = await w.call(ANN, 'DELETE', 'replies/' + uuid(710006)); t.ok(other.ok !== true && got.ok && !w.company.count(710006) && !w.store.one(uuid(710006)), 'nobody else can type it, and taken out while the code is asked: gone, not sent', [other.status, other.reason, got]);
    } finally { await w.shut(); }
  },
  async 'slow right'() {   // the company answers late. However long it takes: one application, or none
    const w = await setup(); try {
      const CODE = '12AB34CD', type = (n, code) => w.call(ANN, 'POST', `jobs/${uuid(n)}/code`, { code }), go = async (n, plan = {}) => { w.company.plan[n] = { code: CODE, ...plan }; await until(() => w.front.ways.size < 2, 40000); await w.apply(ANN, n); await w.comes(ANN, n, ['check']); await w.send(ANN, n); const start = Date.now(), now = await until(async () => { await sleep(700); const each = await w.card(ANN, n); return each?.code === 'emailed' && each; }, 30000); return { ...now, after: Date.now() - start }; };
      const tried = (n, tries) => until(async () => { await sleep(700); const now = await w.card(ANN, n); return now?.state === 'confirm with employer' && now.codeTries === tries && now; }, 20000), end = (n) => w.comes(ANN, n, ['sent', 'not confirmed', 'needs you'], 70000), clean = () => { w.store.run('delete from claims'); w.store.run('update people set day_limit = 100'); };
      const again = (n, who = ANN) => w.call(who, 'POST', `jobs/${uuid(n)}/again`, {}); let now;
      for (const [n, seconds] of [[711010, 5], [711011, 15], [711012, 40], [711013, 90]]) {
        await go(n, { codeHold: seconds * 1000 }); await type(n, CODE); await sleep(seconds * 700); now = await w.card(ANN, n); const mid = [now.state, (await again(n)).reason, (await type(n, CODE)).reason];
        now = await until(async () => { await sleep(1000); const each = await w.card(ANN, n); return each?.state === 'sent' && each; }, seconds * 1000 + 30000); t.ok(JSON.stringify(mid) === '["checking","busy","busy"]' && now?.state === 'sent' && w.company.count(n) === 1, `the right code, an answer after ${seconds} s: checking, then sent once`, [mid, now?.state, w.company.count(n)]);
        clean();
      }
    } finally { await w.shut(); }
  },
  async 'slow wrong'() {   // the company answers late. However long it takes: one application, or none
    const w = await setup(); try {
      const CODE = '12AB34CD', type = (n, code) => w.call(ANN, 'POST', `jobs/${uuid(n)}/code`, { code }), go = async (n, plan = {}) => { w.company.plan[n] = { code: CODE, ...plan }; await until(() => w.front.ways.size < 2, 40000); await w.apply(ANN, n); await w.comes(ANN, n, ['check']); await w.send(ANN, n); const start = Date.now(), now = await until(async () => { await sleep(700); const each = await w.card(ANN, n); return each?.code === 'emailed' && each; }, 30000); return { ...now, after: Date.now() - start }; };
      const tried = (n, tries) => until(async () => { await sleep(700); const now = await w.card(ANN, n); return now?.state === 'confirm with employer' && now.codeTries === tries && now; }, 20000), end = (n) => w.comes(ANN, n, ['sent', 'not confirmed', 'needs you'], 70000), clean = () => { w.store.run('delete from claims'); w.store.run('update people set day_limit = 100'); };
      const again = (n, who = ANN) => w.call(who, 'POST', `jobs/${uuid(n)}/again`, {}); let now;
      for (const [n, seconds] of [[711020, 5], [711021, 15], [711022, 40], [711023, 90]]) {
        await go(n, { codeHold: seconds * 1000 }); await type(n, 'WRONG123'); await sleep(seconds * 700); now = await w.card(ANN, n); const mid = [now.state, (await again(n)).reason, (await type(n, CODE)).reason];
        now = await until(async () => { await sleep(1000); const each = await w.card(ANN, n); return each?.codeTries === 1 && each; }, seconds * 1000 + 30000); w.runner.sessions.get(uuid(n)).way.until = Date.now() + 500; const over = await end(n); t.ok(JSON.stringify(mid) === '["checking","busy","busy"]' && now?.state === 'confirm with employer' && over.code === 'nocode' && over.canAgain && w.company.count(n) === 0, `a wrong code, an answer after ${seconds} s: checking, then wrong, and at the end not sent`, [mid, now?.state, over.state, over.code, w.company.count(n)]);
        clean();
      }
    } finally { await w.shut(); }
  },
  async 'killed'() {   // the server is killed in the middle, and starts again. Every step has one clear end, and nothing is ever sent twice
    const w = await setup({ lease: 4000 }); try {
      const CODE = '12AB34CD', step = (n) => w.store.get('select step, code, wait from jobs where id = ?', uuid(n)), at = (n, ...want) => until(() => want.includes(step(n)?.step), 30000), over = (n) => w.comes(ANN, n, ['sent', 'not confirmed', 'needs you'], 90000), code = async (n, times = 0) => until(async () => { await sleep(700); const each = await w.card(ANN, n); return each?.code === 'emailed' && each.codeNew === times && each; }, 40000), clean = async () => { w.store.run('delete from claims'); await until(() => !w.front.ways.size, 40000); };
      await w.apply(ANN, 720001); await at(720001, 'filling'); await w.kill(); let now = await w.comes(ANN, 720001, ['check', 'needs you'], 90000); t.ok(now?.state === 'check' && !w.company.count(720001), 'before Send: it goes on by itself up to the check', [now?.state, now?.code, now?.why]);
      await w.kill(); await sleep(6000); now = await w.card(ANN, 720001); t.ok(now?.state === 'check', 'while the card waits: it still does', now?.state);
      await w.send(ANN, 720001); await at(720001, 'filling'); await w.kill(); now = await over(720001); t.ok(now?.state === 'sent' && w.company.count(720001) === 1, 'after Send, before Submit: it goes on with the same answers, sent once', [now?.state, now?.code, now?.why, w.company.count(720001)]); await clean();
      w.company.plan[720002] = { code: CODE }; await w.apply(ANN, 720002); await w.comes(ANN, 720002, ['check']); await w.send(ANN, 720002); await code(720002); await w.kill(); now = await over(720002);
      t.ok(now?.state === 'needs you' && now.code === 'nocode' && now.canAgain && !w.company.count(720002), 'at the code step, none entered: not sent, it can start again', [now?.state, now?.code, now?.canAgain]);
      w.company.plan[720002].codeSlow = 9000; await w.call(ANN, 'POST', `jobs/${uuid(720002)}/again`, {}); await code(720002, 1); await w.call(ANN, 'POST', `jobs/${uuid(720002)}/code`, { code: CODE }); await sleep(1500); await w.kill(); now = await over(720002); const again = await w.call(ANN, 'POST', `jobs/${uuid(720002)}/again`, {}), once = await w.apply(ANN, 720002, { id: uuid(92002) }), twin = await w.comes(ANN, 92002, ['needs you', 'check', 'sent']);
      t.ok(now?.state === 'not confirmed' && !again.ok && twin?.code === 'duplicate' && w.company.count(720002) <= 1, 'a code went in and the end is not known: not sure, and never again', [now?.state, now?.code, again.reason, twin?.code, once.refused]); await clean();
      await w.apply(ANN, 720003); await w.comes(ANN, 720003, ['check']); w.company.onPost = async () => { w.company.onPost = null; void w.kill(); await sleep(1500); }; await w.send(ANN, 720003); await sleep(4000); now = await over(720003); t.ok(['not confirmed', 'sent'].includes(now?.state) && w.company.count(720003) === 1, 'after Submit: sent or not sure, once', [now?.state, w.company.count(720003)]);
    } finally { await w.shut(); }
  },
  async 'two tabs'() {   // one job, handed over by two open pages under two names: it arrives once
    const w = await setup({ slots: 2, lane: true, limit: 50 }); try {
      const n = 745001, over = ['sent', 'needs you', 'not confirmed']; await Promise.all([w.apply(ANN, n), w.apply(ANN, n, { id: uuid(n + 90000) })]);
      const first = await Promise.race([n, n + 90000].map(async (each) => { await w.comes(ANN, each, ['check']); return each; })), other = first === n ? n + 90000 : n; await w.send(ANN, first);
      const sent = await w.comes(ANN, first, over); let late = await w.comes(ANN, other, ['check', ...over]); if (late?.state === 'check') { await w.send(ANN, other); late = await w.comes(ANN, other, over); }
      t.ok(sent?.state === 'sent' && late?.state === 'needs you' && /^(duplicate|twin)$/.test(late.code) && w.company.count(n) + w.company.count(n + 90000) === 1, 'the second one is refused, and the job arrives once', [sent?.state, late?.state, late?.code, w.company.count(n)]);
    } finally { await w.shut(); }
  },
  async 'boxes'() {   // one box in the form: which ones the consent covers, and which stay with the person
    const w = await setup({ slots: 2, lane: true, limit: 50 }); try {
      const consent = (company, more = {}) => ({ version: CONSENT.version, words: wordsFor(company), kind: 'job', ...more }), firm = (n) => application('greenhouse', n).company, end = (n) => w.comes(ANN, n, ['sent', 'check', 'needs you', 'not confirmed', 'confirm with employer'], 60000), clean = () => w.store.run('delete from claims');
      const PLAIN = { authorized: 'yes', sponsor: 'no', texts: 'no', referred: 'no' }, chosen = async (n, facts, clean_ = true) => { const { match, place, ...raw } = application('greenhouse', n); await w.call(ANN, 'POST', 'jobs', { facts: { ...PLAIN, ...facts }, picked: !facts.old, applications: [{ ...raw, show: {}, mode: 'review', consent: consent(firm(n)) }] }); const now = await end(n); if (clean_) clean(); return [now, (await w.call(ANN, 'GET', `jobs/${uuid(n)}/copy`)).answers || []]; };
      // a box in the form. Which ones the consent covers, and which never
      const boxed = (label, kind = 'checkbox') => ({ tail: `<script>addEventListener("load", () => { document.querySelector("form").insertAdjacentHTML("afterbegin", ${JSON.stringify(kind === 'checkbox' ? `<div><input type="checkbox" id="bx" required aria-required="true"><label for="bx">${label}*</label></div>` : `<label for="bx">${label}*</label><input id="bx" required aria-required="true">`)}); });</script>` }), TRUE_BOX = 'I certify that the information provided is true and complete.';
      w.company.plan[740030] = boxed(TRUE_BOX); const [truth, truthRows] = await chosen(740030, {}); t.ok(truth?.state === 'sent' && w.company.count(740030) === 1, 'a box that says "my information is true": ticked under the consent, sent once', [truth?.state, truth?.code, truth?.why, truth?.consentStop, truth?.agrees, truth?.asks, truthRows.slice(-3)]);
      const never = { 740031: TRUE_BOX.slice(0, -1) + ' and I agree to binding arbitration.', 740036: TRUE_BOX.replace('information', '<a href="/policy">information</a>'), 740032: 'I authorize a background check', 740033: 'I understand that employment is at will', 740034: 'I agree to the terms and conditions', 740035: ['Type your full name as your signature', 'text'] }; const kept_ = [];
      for (const [n, box] of Object.entries(never)) { w.company.plan[n] = boxed(...[].concat(box)); const [now] = await chosen(+n, {}); kept_.push([n, now?.state, w.company.count(+n)]); } t.ok(kept_.every(([, state, count]) => ['check', 'needs you'].includes(state) && !count), 'a mixed box, a background check, at will, terms, a typed name: always the person', kept_);
      const person = w.store.one(uuid(740030)).row.person, rules = (n, words = 'Autopilot applies for me by these rules.') => w.store.add(person, { ...(({ match, place, ...raw }) => raw)(application('greenhouse', n)), id: uuid(n), approvedAt: Date.now(), consent: { kind: 'rules', version: '1', words, rules: { most: 5 } } }, { facts: FACTS, own: true });
      w.store.mayGo = () => '';
      w.company.plan[740040] = boxed(TRUE_BOX); w.company.plan[740041] = boxed(TRUE_BOX); await rules(740040); const without = await end(740040); await rules(740041, 'Autopilot applies for me by these rules. ' + TRUTH); const with_ = await end(740041); clean(); t.ok(['check', 'needs you'].includes(without?.state) && !w.company.count(740040) && with_?.state === 'sent' && w.company.count(740041) === 1, 'Autopilot ticks that box only when its words say so', [without?.state, with_?.state, with_?.code, with_?.consentStop]);
    } finally { await w.shut(); }
  },
  async 'consent'() {   // one box, and it goes to its end without Check and Send. Every doubt still stops at the person
    const w = await setup({ slots: 2, lane: true, limit: 50 }); try {
      const consent = (company, more = {}) => ({ version: CONSENT.version, words: wordsFor(company), kind: 'job', ...more }), firm = (n) => application('greenhouse', n).company, end = (n) => w.comes(ANN, n, ['sent', 'check', 'needs you', 'not confirmed', 'confirm with employer'], 60000), clean = () => w.store.run('delete from claims');
      const says = (await w.call(ANN, 'GET', 'jobs')).consent; t.ok(says.on && says.words.includes('<company>') && says.version === CONSENT.version, 'the words come from the server', says);
      const bad = [await w.apply(ANN, 740001, { consent: consent(firm(740001), { words: 'I agree to nothing' }) }), await w.apply(ANN, 740001, { consent: consent('Another Co') }), await w.apply(ANN, 740001, { consent: consent(firm(740001), { kind: 'rules' }) })]; t.ok(bad.every(({ refused }) => refused?.[0]?.reason === 'fields'), 'other words, another company, or a kind only our own code may say: refused', bad.map((each) => each.refused));
      const PLAIN = { authorized: 'yes', sponsor: 'no', texts: 'no', referred: 'no' }, chosen = async (n, facts, clean_ = true) => { const { match, place, ...raw } = application('greenhouse', n); await w.call(ANN, 'POST', 'jobs', { facts: { ...PLAIN, ...facts }, picked: !facts.old, applications: [{ ...raw, show: {}, mode: 'review', consent: consent(firm(n)) }] }); const now = await end(n); if (clean_) clean(); return [now, (await w.call(ANN, 'GET', `jobs/${uuid(n)}/copy`)).answers || []]; };
      await chosen(740001, {}, false); let now = await end(740001); const note = w.store.pressed(uuid(740001), w.store.one(uuid(740001)).row.person);
      t.ok(now?.state === 'sent' && w.company.count(740001) === 1 && now.consent?.kind === 'job' && note?.words === wordsFor(firm(740001)) && note.sent && note.consent.version === CONSENT.version && (await w.call(ANN, 'GET', `jobs/${uuid(740001)}/copy`)).status === 200, 'everything known: sent once without another press, with the words, the time and the full copy kept', [now?.state, now?.code, now?.why, now?.consentStop, note]); clean();
      // the standard form asks for gender, race, veteran status, disability and accommodations, all of them optional
      const what = await w.call(ANN, 'GET', `jobs/${uuid(740001)}/copy`), PRIVATE = /gender|hispanic|veteran|disab|accommodat/i; t.ok(what.leftEmpty.filter((each) => PRIVATE.test(each)).length >= 4 && !what.answers.some(([ask, value]) => PRIVATE.test(ask) && value), 'nothing chosen for the private questions: they stay empty, and the copy says so', [what.leftEmpty, what.answers.filter(([ask]) => PRIVATE.test(ask))]);
      const [own, ownRows] = await chosen(740020, { gender: 'woman', veteran: 'decline' }); t.ok(own?.state === 'sent' && ownRows.some(([ask, value]) => /gender/i.test(ask) && /female|woman/i.test(value)) && ownRows.some(([ask, value]) => /veteran/i.test(ask) && /(don.t|not) (wish|want)|decline|prefer/i.test(value)) && w.company.count(740020) === 1, 'what they chose goes in exactly, "I do not want to answer" included', [own?.state, own?.consentStop, ownRows.filter(([ask]) => PRIVATE.test(ask))]);
      w.company.plan[740021] = { shape: (() => { const shape = JSON.parse(fs.readFileSync(new URL('../../extension/tests/apply/sites/greenhouse/shapes.json', import.meta.url)))['greenhouse-19']; const hit = shape.fields.find((each) => /gender/i.test(each.label)); hit.required = true; return shape; })() }; const [must] = await chosen(740021, {}); t.ok(must?.state === 'check' && !w.company.count(740021), 'one of them required and nothing chosen: it stops and asks', [must?.state, must?.asks, must?.consentStop]);
      const [old, oldRows] = await chosen(740022, { veteran: 'decline', gender: 'decline', old: 'x' }); t.ok(old?.state === 'sent' && !oldRows.some(([ask, value]) => PRIVATE.test(ask) && value), 'an old "decline" that nobody picked counts as not chosen: empty', [old?.state, oldRows.filter(([ask]) => PRIVATE.test(ask))]);
      await w.apply(ANN, 740002, { ...WITHOUT, consent: consent(firm(740002)) }); now = await end(740002); t.ok(now?.state === 'check' && now.asks.length === 1 && !w.company.count(740002), 'one answer unknown: it stops at the person', [now?.state, now?.code, now?.asks]);
      w.company.plan[740003] = { tail: '<script>addEventListener("load", () => { const f = document.querySelector("form"), b = f.querySelector("button[type=submit]"); b.insertAdjacentHTML("beforebegin", "<label for=sg>Signature*</label><input id=sg required>"); });</script>' };
      await w.apply(ANN, 740003, { consent: consent(firm(740003)) }); now = await end(740003); t.ok(['check', 'needs you'].includes(now?.state) && !w.company.count(740003), 'a signature: it stops at the person', [now?.state, now?.code, now?.why, now?.consentStop]);
      w.company.plan[740004] = { code: '12AB34CD' }; await w.apply(ANN, 740004, { consent: consent(firm(740004)) }); now = await end(740004); t.ok(now?.state === 'confirm with employer' && !w.company.count(740004), 'a code: the person types it', [now?.state, now?.code]); await w.call(ANN, 'POST', `jobs/${uuid(740004)}/code`, { code: '12AB34CD' }); now = await w.comes(ANN, 740004, ['sent', 'needs you'], 60000); t.ok(now?.state === 'sent' && w.company.count(740004) === 1, 'and then it is sent', now?.state); clean();
      // taken back while it stands in the line
      let files = w.company.uploads.length; w.runner.restUntil = Date.now() + 6000; await w.apply(ANN, 740005, { consent: consent(firm(740005)) }); const back = await w.call(ANN, 'DELETE', `jobs/${uuid(740005)}/consent`); now = await end(740005); t.ok(back.ok && !w.store.one(uuid(740005)).job.fileOut && w.company.uploads.length === files && now?.state === 'needs you' && now.code === 'stopped' && now.canAgain && !now.consent && !w.company.log.some(({ path: at }) => at.includes('740005')) && !w.company.count(740005), 'taken back in the line: the page is not opened, and one press goes on', [back, now?.state, now?.code, now?.consent]);
      await w.call(ANN, 'POST', `jobs/${uuid(740005)}/again`, {}); now = await w.comes(ANN, 740005, ['check', 'sent', 'not confirmed']); t.ok(now?.state === 'check' && !now.consent && w.company.uploads.length === files && !w.company.count(740005), 'after that press it waits at Check', [now?.state, now?.consent]);
      const foreign = await w.call(BEN, 'DELETE', `jobs/${uuid(740005)}/consent`), late = await w.call(ANN, 'DELETE', `jobs/${uuid(740004)}/consent`); t.ok(foreign.status === 404 && late.reason === 'closed', 'not by somebody else, and not after it is sent', [foreign.status, late]);
      // an older saved choice never comes back through a question they left empty this time
      await w.call(ANN, 'PUT', 'me', { me: { profile: {}, facts: { gender: 'woman' }, picked: true } }); const [blank, blankRows] = await chosen(740023, { gender: '' }); await w.call(ANN, 'PUT', 'me', { me: { profile: {}, facts: {} } });
      t.ok(blank?.state === 'sent' && !blankRows.some(([ask, value]) => /gender/i.test(ask) && value), 'emptied this time: it stays empty, whatever was saved before', [blank?.state, blankRows.filter(([ask]) => PRIVATE.test(ask))]);
      // for all jobs, and off again
      const all = await w.call(ANN, 'PUT', 'consent', { all: true, version: CONSENT.version, words: CONSENT.words }); await w.apply(ANN, 740006); now = await end(740006); t.ok(all.ok && now?.state === 'sent' && now.consent?.kind === 'all', 'kept for all jobs: the next one goes out too', [all, now?.state, now?.code]); clean();
      w.runner.restUntil = Date.now() + 6000; await w.apply(ANN, 740007); await w.call(ANN, 'DELETE', 'consent'); now = await end(740007); t.ok(now?.state === 'needs you' && now.code === 'stopped' && now.canAgain && !w.company.count(740007) && (await w.call(ANN, 'GET', 'jobs')).consent.all === null, 'switched off: also what stood in the line does not go', now?.state);
      // Autopilot's own kind: nobody there to ask is a no; asked at the last moment
      const person = w.store.one(uuid(740007)).row.person, rules = (n, words = 'Autopilot applies for me by these rules.') => w.store.add(person, { ...(({ match, place, ...raw }) => raw)(application('greenhouse', n)), id: uuid(n), approvedAt: Date.now(), consent: { kind: 'rules', version: '1', words, rules: { most: 5 } } }, { facts: FACTS, own: true });
      files = w.company.uploads.length; const r1 = await rules(740008); now = await end(740008); t.ok(r1.ok && now?.state === 'needs you' && now.code === 'rules-off' && /^Autopilot is off/.test(now.why) && !w.store.one(uuid(740008)).job.fileOut && w.company.uploads.length === files && !w.company.count(740008), 'Autopilot is not there to ask: nothing goes out', [r1, now?.state, now?.code]);
      let asked = 0; w.store.mayGo = () => { asked++; return ''; }; const r2 = await rules(740009); now = await end(740009); t.ok(r2.ok && asked >= 3 && now?.state === 'sent' && w.company.count(740009) === 1, 'it says yes: sent once', [r2, asked, now?.state, now?.code]); clean();
      w.company.plan[740010] = { code: '12AB34CD' }; await rules(740010); now = await end(740010); t.ok(now?.state === 'needs you' && now.code === 'nocode' && now.canAgain && !now.live && !w.company.count(740010), 'a code comes while nobody is there: not sent, no page kept open', [now?.state, now?.code]);
      fs.writeFileSync(path.join(w.dir, 'lane.json'), '{}'); const off = await w.apply(ANN, 740011, { consent: consent(firm(740011)) }); await w.apply(ANN, 740012); now = await end(740012); t.ok(off.refused?.[0]?.reason === 'off' && now?.state === 'check' && (await w.call(ANN, 'GET', 'jobs')).consent.on === false, 'our switch is off: no consent is taken, Check and Send as before', [off.refused, now?.state]);
    } finally { await w.shut(); }
  },
  async 'the day'() {   // so many a day, on the person's own clock. What is over it waits for tomorrow only if they say so
    const w = await setup({ slots: 2, limit: 2 }); try {
      const post = async (n, more = {}) => { const { match, place, ...raw } = application('greenhouse', n); return w.call(ANN, 'POST', 'jobs', { facts: FACTS, tz: 'Pacific/Kiritimati', ...more, applications: [{ ...raw, show: {}, mode: 'review' }] }); }, there = (at) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Pacific/Kiritimati', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(at);
      await post(750001); await post(750002); const over = await post(750003), day = (await w.call(ANN, 'GET', 'jobs')).day;
      t.ok(over.refused?.[0]?.reason === 'daily' && over.next > Date.now() && there(over.next) === '00:00:00' && day.used === 2 && day.limit === 2 && day.next === over.next, 'the third is refused, and says when their own next day begins', [over.refused, over.next && there(over.next), day]);
      const kept = await post(750003, { tomorrow: true }), waits = (await w.call(ANN, 'GET', 'jobs')); await sleep(3000); let now = await w.card(ANN, 750003);
      t.ok(kept.ok && now.state === 'queued' && now.from === over.next && !now.line && waits.day.used === 2 && !w.company.count(750003), 'kept for tomorrow because they said so: nothing is opened today, and it does not count', [kept.ok, now?.state, now?.from, waits.day]);
      w.store.run('update jobs set after = ? where id = ?', Date.now() - 1, uuid(750003)); now = await w.comes(ANN, 750003, ['check'], 60000); t.ok(now?.state === 'check', 'when the day comes it goes on by itself', now?.state);
      for (const n of [750001, 750002]) { await w.comes(ANN, n, ['check']); await w.send(ANN, n); await w.comes(ANN, n, ['sent']); }
      now = await w.card(ANN, 750003); const press = { seen: now.seen, answers: Object.fromEntries(now.asks.map((q) => [q.ask, q.options?.length ? q.options[0] : 'Robin Vale'])), agreed: Object.fromEntries(now.agrees.map((g) => [g.id, g.kind === 'sign' ? 'Robin Vale' : g.kind === 'tick' ? true : g.options[0]])) };
      const no = await w.call(ANN, 'POST', `jobs/${uuid(750003)}/send`, press), yes = await w.call(ANN, 'POST', `jobs/${uuid(750003)}/send`, { ...press, tomorrow: true }); await sleep(3000); now = await w.card(ANN, 750003);
      t.ok(no.reason === 'daily' && no.next && yes.ok && yes.from === no.next && now.state === 'sending' && now.from === no.next && !w.company.count(750003), 'Send over the limit: refused, or tomorrow if they say so', [no.reason, yes, now.state, now.from]);
      const stop = await w.call(ANN, 'POST', `jobs/${uuid(750003)}/stop`, {}); t.ok(stop.ok && !w.company.count(750003), 'and it can be stopped until then', stop);
      // one switch for the whole machine: nothing new while it is tight
      await w.call(ANN, 'DELETE', 'me'); w.runner.hooks.room = () => 0; const ben = await w.apply(BEN, 750010); await sleep(4000); const held = await w.card(BEN, 750010); w.runner.hooks.room = () => 1; now = await w.comes(BEN, 750010, ['check'], 60000); t.ok(ben.ok && held.state === 'queued' && held.line === 1 && now?.state === 'check', 'while the machine is tight nothing new is begun, and nobody is refused', [held.state, now?.state]);
    } finally { await w.shut(); }
  },
  async 'the line'() {   // many jobs of several people: in order, fair, a few at once, never two at one company, and nothing twice
    const w = await setup({ slots: 3, gaps: { company: 1500, system: 200 }, lease: 4000, limit: 50 }); try {
      const at = (n, board) => ({ url: `https://job-boards.greenhouse.io/${board}/jobs/${n}`, company: board }), state = async (who) => { await sleep(700); return (await w.call(who, 'GET', 'jobs')).jobs || []; }, rows = () => w.store.all("select id, person, board, step, began from jobs where step in ('opening','filling','SUBMITTING') and wait = ''");
      let most = 0, clash = 0; const watch = setInterval(() => { try { const now = rows(); most = Math.max(most, now.length); if (new Set(now.map((each) => each.board)).size !== now.length) clash++; } catch (_) { /* restarting */ } }, 60);
      // Ann presses eight times, two of them at one company. Ben presses once, last
      const ann = [0, 1, 2, 3, 4, 5, 6].map((i) => 730001 + i), took = []; for (const [i, n] of ann.entries()) took.push((await w.apply(ANN, n, at(n, 'firm' + (i === 1 ? 0 : i)))).ok); const last = await w.apply(BEN, 730101, at(730101, 'firm9'));
      const seen = await state(ANN), inLine = seen.filter((each) => each.state === 'queued').sort((a, b) => a.line - b.line);
      t.ok(took.every(Boolean) && last.ok && inLine.length >= 3 && inLine.every((each) => each.line >= 1 && each.waitTo >= each.waitFrom && /^(turn|company)$/.test(each.waits)), 'all are taken at once, and each says its place and about how long', inLine.map(({ line, waitFrom, waitTo, waits }) => [line, waitFrom, waitTo, waits]));
      const stopped = inLine.at(-1), stop = await w.call(ANN, 'POST', `jobs/${stopped.id}/stop`, {}); t.ok(stop.ok && w.store.one(stopped.id).row.step === 'needs' && !w.store.one(stopped.id).job.fileOut, 'one is stopped in the line: the others go on', stop);
      const ben = await until(async () => (await state(BEN)).find((each) => each.state === 'check'), 60000), open = w.store.all("select count(*) n from jobs where person = (select person from jobs where id = ?) and step = 'queued'", ann.map(uuid)[6])[0].n; t.ok(!!ben, 'the one press of the other person does not wait for all of the first', open);
      await w.kill();   // the server is killed in the middle of it
      const all = await until(async () => { const now = await state(ANN); return now.filter((each) => each.state === 'check').length === ann.length - 1 && now; }, 150000);
      t.ok(all && most > 1 && most <= 3 && !clash, 'after a restart in the middle every one of them comes to the check, up to three at once, never two at one company', [most, clash, (await state(ANN)).map((each) => [each.state, each.code])]);
      const sends = ann.filter((n) => uuid(n) !== stopped.id); await Promise.all(sends.map(async (n) => { const now = await w.card(ANN, n); return w.call(ANN, 'POST', `jobs/${uuid(n)}/send`, w.press ? w.press(now) : { seen: now.seen, answers: Object.fromEntries(now.asks.map((q) => [q.ask, q.options?.length ? (q.options.includes('No') ? 'No' : q.options[0]) : 'Robin Vale'])), agreed: Object.fromEntries(now.agrees.map((g) => [g.id, g.kind === 'sign' ? 'Robin Vale' : g.kind === 'tick' ? true : g.options[0]])) }); }));
      const sent = await until(async () => { const now = await state(ANN); return now.filter((each) => each.state === 'sent').length === sends.length && now; }, 150000); t.ok(sent && sends.every((n) => w.company.count(n) === 1) && !w.company.count(+stopped.link.split('/').at(-1)) && !clash && most <= 3, 'Send on all of them at once: each goes out once, the stopped one never', [sends.map((n) => w.company.count(n)), (await state(ANN)).map((each) => [each.state, each.code, each.why])]);
      w.runner.going = false; await sleep(400); const more = []; for (let i = 0; i < 12; i++) { const got = await w.apply(BEN, 730201 + i, at(730201 + i, 'more' + i)); more.push(got.ok ? 'ok' : got.refused?.[0]?.reason); } t.ok(more.slice(0, 10).every((each) => each === 'ok') && more[10] === 'line-full', 'ten in the line for one person, not eleven', more);
      clearInterval(watch);
    } finally { await w.shut(); }
  },
  async 'two presses and a long answer'() {
    const w = await setup(); try {
      const long = 'Any shift, nights too.\nMonday to Saturday.\nNo constraints.', once = (from, name, work) => { from[name] = async () => { from[name] = null; await work(); }; };
      for (const [n, moment] of [[900001, 'at once'], [950001, 'filling in again'], [900002, 'submitting'], [950002, 'the company has it']]) {
        await w.apply(ANN, n); let now = await w.comes(ANN, n, ['check']);
        const q = now?.asks.find(({ ask }) => /24\/7/.test(ask)), kept = await w.call(ANN, 'POST', `jobs/${uuid(n)}/answer`, { ask: q?.ask, answer: long, remember: true }), again = []; now = kept.job;
        const press = () => w.call(ANN, 'POST', `jobs/${uuid(n)}/send`, { seen: now.seen, answers: {}, agreed: {} }), second = async () => { const { step } = w.store.get('select step from jobs where id = ?', uuid(n)); again.push([step, (await press()).ok]); };
        if (moment === 'submitting') once(w.runner.hooks, 'submitting', second); if (moment === 'the company has it') once(w.company, 'onPost', second);
        const first = press(); if (moment === 'at once') await second(); await first; if (moment === 'filling in again') { await until(() => w.store.get('select step from jobs where id = ?', uuid(n)).step === 'filling', 20000); await second(); }
        const end = await w.comes(ANN, n, ['sent', 'not confirmed', 'needs you', 'check'], 60000), got = JSON.stringify(w.company.got[n] || []), came = got.match(/Any shift[^"]*/)?.[0];
        console.log('PRESS', moment, JSON.stringify(again), 'FIELD', fake.SHIFT(String(n)), 'CAME', came);
        t.ok(kept.ok && [again[0]?.[1], (await first).ok].filter(Boolean).length === 1 && end?.state === 'sent' && w.company.count(n) === 1, `a second press on Send, ${moment}: one application`, [again, (await first).reason, end?.state, end?.code, end?.why, end?.asks, w.company.count(n)]);
        t.ok(came === (fake.SHIFT(String(n)) === 'textarea' ? long.replace(/\n/g, '\\n') : long.replace(/\n/g, ' ')), 'a long answer with line breaks: as it was written, or in one line with a space between', came);
        await w.call(ANN, 'DELETE', 'me');
      }
    } finally { await w.shut(); }
  },
  async 'the stand-in'() {
    const w = await setup(), stand = temp('stand') + '.sock', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gates-')); let calls = 0; const net_ = net.createServer((from) => { calls++; from.destroy(); }); await new Promise((done) => net_.listen(stand, done));
    const make = async (more) => { const one = door({ who: async () => ({ id: users[TOKEN[ANN]]?.id || 'x', chosen: true, pro: true }), named: () => [ANN], runner: w.inner, secret: w.secret, folder: dir, ports: true, ...more }); await one.listen(0); return one; };
    const press = (one, n) => { const { match, place, ...raw } = application('greenhouse', n), data = Buffer.from(JSON.stringify({ facts: FACTS, applications: [{ ...raw, mode: 'review', show: {} }] })); return new Promise((done, no) => { const to = http.request({ host: '127.0.0.1', port: one.server.address().port, path: BASE + '/jobs', method: 'POST', headers: { authorization: 'Bearer x', origin: SITE, 'content-length': data.length } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); done(JSON.parse(Buffer.concat(all))); }); to.on('error', no); to.end(data); }); };
    const none = await make({}), here = await make({ stand });
    try {
      const no = await press(none, 5851); t.ok(no.refused?.[0]?.reason === 'server-off' && !none.ways.size, 'locked, and no stand-in: no way opens', no);
      const yes = await press(here, 5852), one = await until(() => [...here.ways.values()][0], 8000); await until(() => calls > 0, 20000);
      t.ok(yes.ok && one?.gate && calls > 0, 'locked: the way is opened by the same code, and the stand-in picks up', [yes, calls]);
    } finally { none.stop(); here.stop(); net_.close(); await w.shut(); }
  },
  async 'only one'() {
    const w = await setup({ only: jobOf('https://job-boards.greenhouse.io/acme/jobs/5801') }); try {
      const say = [await w.apply(ANN, 5802), await w.apply(ANN, 58011), await w.apply(ANN, 5801, { url: 'https://job-boards.greenhouse.io/other/jobs/5801' })].map(({ refused }) => refused?.[0]?.reason);
      t.ok(say.every((each) => each === 'server-off') && !w.front.ways.size && !w.company.log.length, 'open for one job: every other job is refused and no way opens', say);
      const told = [await w.call(ANN, 'GET', 'status'), await w.call(EVE, 'GET', 'status')]; t.ok(told[0].only === 'https://job-boards.greenhouse.io/acme/jobs/5801' && told[1].on === false && told[1].only === null, 'the page is told which job, a member who is not chosen is not', told.map(({ on, only }) => [on, only]));
      await w.apply(ANN, 5801); const now = await w.comes(ANN, 5801, ['check']); await w.send(ANN, 5801); const end = await w.comes(ANN, 5801, ['sent']);
      t.ok(now?.state === 'check' && end?.state === 'sent' && w.company.count(5801) === 1, 'that one job goes through, once', [now?.state, end?.state]);
    } finally { await w.shut(); }
    // the program itself, as on the server: open, but without the job written down, it does not start
    const { spawnSync } = await import('node:child_process'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'only-')); fs.writeFileSync(path.join(dir, 'secret'), 'x');
    const start = (more) => spawnSync(process.execPath, ['--no-warnings', new URL('../src/door.mjs', import.meta.url).pathname], { env: { PATH: process.env.PATH, CREDENTIALS_DIRECTORY: dir, APPLY_REAL: 'yes', ...more }, encoding: 'utf8', timeout: 10000 }), ends = [{}, { APPLY_ONLY: '' }, { APPLY_ONLY: 'none' }, { APPLY_ONLY: 'https://evil.example/acme/jobs/5801' }].map(start);
    t.ok(ends.every(({ status, stderr }) => status === 2 && /APPLY_ONLY is no job/.test(stderr)), 'open without a job written down: the door does not start', ends.map(({ status, stderr }) => [status, stderr])); fs.rmSync(dir, { recursive: true, force: true });
  },
  async 'late'() {
    const w = await setup({ minutes: 0.35 }); try {
      w.company.plan[5401] = { slow: 4000 };
      await w.apply(ANN, 5401); let now = await w.comes(ANN, 5401, ['check', 'needs you'], 40000);
      if (now?.state === 'check') { await until(() => !w.front.ways.size, 30000); t.ok(!w.front.ways.size, 'the way is closed after its time'); } else t.ok(now?.code === 'late', 'the time ran out while filling in: nothing sent', now);
      w.company.plan[5401] = { slow: 30000 }; await w.send(ANN, 5401); now = await w.comes(ANN, 5401, ['needs you', 'failed', 'not confirmed', 'sent'], 45000);
      t.ok(now?.state === 'needs you' && !w.company.count(5401), 'a page that is not ready in time: it closes, nothing was sent', [now?.state, now?.code, now?.why]);
      const past = await w.call(ANN, 'POST', `jobs/${uuid(5401)}/send`, { seen: 'x', answers: {}, agreed: {} }); await sleep(1000);
      t.ok(past.ok === false && !w.company.count(5401), 'a press after that is refused', past);
    } finally { await w.shut(); }
  },
  async 'unclear end'() {
    const w = await setup(); try {
      w.company.plan[5501] = { go: 'error' }; await w.apply(ANN, 5501); await w.comes(ANN, 5501, ['check']); w.company.plan[5501] = { thanks: '<h1>Hello</h1>' }; await w.send(ANN, 5501);
      const now = await w.comes(ANN, 5501, ['not confirmed', 'sent', 'needs you', 'check'], 110000);
      t.ok(now?.state === 'not confirmed' && w.company.count(5501) === 1, 'no clear receipt: not confirmed', [now?.state, now?.why]);
      await sleep(30000); const again = await w.call(ANN, 'POST', `jobs/${uuid(5501)}/send`, { seen: 'x', answers: {}, agreed: {} }), other = await w.apply(ANN, 5501, { id: uuid(95501) }); await sleep(8000);
      t.ok(!again.ok && w.company.count(5501) === 1, 'and never a second try', [again, other]);
    } finally { await w.shut(); }
  },
  async 'limits and settings'() {
    const w = await setup(); try {
      const words = [['I certify that the information provided is true and complete.', 1], ['I have read the Privacy Notice.', 0], ['I certify that my information is true and that I have read the privacy notice.', 0], ['I certify that the information I have provided in this application is accurate.', 1], ['I am able to complete overnight shifts', 0], ['I have the correct license for this role', 0], ['I consent to the processing of my personal data for this application', 0], ['I have read and agree to the privacy policy', 0], ['I confirm I am at least 18 and my information is true', 0], ['I certify that this is true and agree to binding arbitration of any claim.', 0], ['I authorize a background check and certify my answers are true.', 0], ['I certify this is true. False statements may lead to termination.', 0], ['I agree to receive text messages. See our privacy policy.', 0], ['I waive my right to a jury trial', 0], ['I agree', 0]];
      t.ok(words.every(([text, yes]) => standard({ kind: 'tick', text, ask: '' }) === !!yes) && !standard({ kind: 'sign', text: words[0][0], ask: '' }), 'only "my information is true", never a privacy box, a waiver, a check, a signature or text messages', words.filter(([text, yes]) => standard({ kind: 'tick', text, ask: '' }) !== !!yes));
      const more = ['I confirm that my application details are correct and I live within 30 miles', 'I certify the information is true and that I was never fired', "I certify my answers are true and I'm legally able to work nights", 'I certify that my information is true and I do not have any non-disclosure obligations', 'I confirm the details are correct and that I speak fluent Spanish', 'I declare the information is true. My license is current and valid', 'I certify that my information is true and I understand that false statements may lead to disqualification', 'I certify that my information is true and that interviews may be recorded'];
      t.ok(!more.some((text) => standard({ kind: 'tick', text, ask: '' })), 'anything said after "my information is true" goes to the person', more.filter((text) => standard({ kind: 'tick', text, ask: '' })));
      const plain = 'I certify that my information is true and complete.', named = (ask) => standard({ kind: 'tick', text: plain, ask });
      t.ok(named('Certification') && named(plain) && !named('Arbitration agreement') && !named('Background check') && !named('Do you live in Texas?') && !named('I have never been fired') && !named('Drug free workplace') && !named('At will employment') && !named('Criminal history') && !named('Over 18') && named('Applicant Statement'), 'the words above the box count too');
      const first = await w.call(ANN, 'GET', 'me'), wrong = await w.call(ANN, 'PUT', 'me', { me: { profile: {}, facts: {}, yes: { words: 'Agree to everything' } } });
      t.ok(first.me === null && first.yesWords === STANDING_WORDS && wrong.status === 400, 'a standing yes under other words is no yes');
      await w.call(ANN, 'PUT', 'me', { me: { profile: { firstName: 'Robin' }, facts: { gender: 'woman', veteran: 'ask' }, approved: 1700000000000, yes: { words: STANDING_WORDS } } }); const mine = (await w.call(ANN, 'GET', 'me')).me;
      t.ok(mine.facts.gender === 'woman' && mine.facts.race === undefined && mine.facts.veteran === 'ask' && mine.yes.words === STANDING_WORDS && mine.yes.at > 0 && mine.approved === 1700000000000 && (await w.call(BEN, 'GET', 'me')).me === null, 'their own choices are kept, nothing is chosen for them, and nobody else sees it', mine);
      const got = []; for (const n of [5601, 5602, 5603, 5604]) got.push((await w.apply(ANN, n)).refused?.[0]?.reason || 'taken');
      t.ok(got.join() === 'taken,taken,taken,daily', 'three a day', got);
      await w.comes(ANN, 5601, ['check'], 60000); w.company.log.length = 0;
      t.ok((await w.call(ANN, 'DELETE', 'me')).ok && !(await w.call(ANN, 'GET', 'jobs')).jobs.length && (await w.call(ANN, 'GET', 'me')).me === null, 'delete everything');
      await sleep(1500); w.store.db.exec('pragma wal_checkpoint(truncate)');
      const left = ['jobs', 'claims', 'presses', 'kept', 'shots', 'efforts'].map((table) => w.store.get(`select count(*) as n from ${table}`).n);
      t.ok(left.every((each) => !each) && !fs.readFileSync(path.join(w.dir, 'queue.db')).includes('Robin') && fs.readdirSync(w.runner.folder).join() === 'pid', 'and nothing of them is left', left);
    } finally { await w.shut(); }
  },
  async 'live'() {
    const w = await setup(); try {
      w.company.plan[5701] = { go: 'thanks', tail: '<script>addEventListener("message", (event) => { if (event.data === "person") document.getElementById("check").remove(); });</script><iframe id="check" title="checkbox" src="https://www.recaptcha.net/recaptcha/enterprise/anchor?x=1" width="300" height="90"></iframe>' };
      await w.apply(ANN, 5701); const now = await w.comes(ANN, 5701, ['needs you', 'check'], 40000);
      t.ok(now?.live && now.code === 'captcha', 'a human check waits for the person', [now?.state, now?.code, now?.live]);
      const said = await w.call(ANN, 'POST', `jobs/${uuid(5701)}/live`, {}), key = 'Ticket ' + said.url?.split('#')[1], self = { origin: 'https://api.atshack.com' };
      t.ok(/^https:\/\/api\.atshack\.com\/apply\/live#[\w-]{43}$/.test(said.url) && !(await w.call(BEN, 'POST', `jobs/${uuid(5701)}/live`, {})).ok, 'its owner gets a key, nobody else');
      const page = await w.call('', 'GET', 'live', undefined, { origin: '' }); t.ok(page.status === 200 && /frame-ancestors https:\/\/www\.atshack\.com/.test(page.headers['content-security-policy']), 'the page may only stand inside our own site');
      t.ok((await w.call(key, 'POST', 'live/open', { width: 390, height: 700 }, self)).ok && (await w.call(key, 'POST', 'live/input', { kind: 'scroll', x: 5, y: 5, dy: 10 }, self)).host === 'job-boards.greenhouse.io', 'with the key the page opens');
      t.ok((await w.call('Ticket ' + 'x'.repeat(43), 'POST', 'live/open', {}, self)).status === 401 && (await w.call(key, 'POST', 'live/open', {})).status === 403 && (await w.call(key, 'GET', 'jobs')).status === 401, 'another key, another site, or the key anywhere else: no');
      // the whole of it on a phone, with a finger: the check is answered, the form is filled in, the card comes
      const phone = await browser.newPage({ viewport: { width: 390, height: 780 } }), at = (await w.call(ANN, 'POST', `jobs/${uuid(5701)}/live`, {})).url.split('#')[1];
      await phone.route('**/*', async (route) => { const url = new URL(route.request().url()), how = route.request(); if (url.pathname.endsWith('/stream')) return route.continue({ url: w.at + url.pathname, headers: { ...how.headers(), origin: self.origin } }); const got = await w.call(how.headers().authorization || '', how.method(), url.pathname.replace(BASE + '/', ''), how.postData() ? JSON.parse(how.postData()) : undefined, self); return route.fulfill({ status: got.status, headers: { 'content-type': got.headers['content-type'], ...(got.headers['content-security-policy'] ? { 'content-security-policy': got.headers['content-security-policy'] } : {}) }, body: got.raw }); });
      await phone.goto(w.at + BASE + '/live#' + at); const shown = await phone.waitForSelector('#picture:not([hidden])', { timeout: 15000 }).then(() => true, () => false);
      const page_ = [...w.runner.sessions.values()][0].page, find = page_.locator('#check'); await find.evaluate((el) => el.scrollIntoView({ block: 'center' })); await sleep(1200); const box = await find.boundingBox(), pic = await phone.locator('#picture').boundingBox(), view = page_.viewportSize();
      await phone.mouse.click(pic.x + (box.x + 60) / view.width * pic.width, pic.y + (box.y + 35) / view.height * pic.height);
      const after = await w.comes(ANN, 5701, ['check'], 30000); t.ok(shown && !(await phone.evaluate(() => location.hash)) && after?.state === 'check' && !w.company.uploads.length, 'the person answers the check with one tap, and it goes on by itself', [shown, after?.state, (await w.card(ANN, 5701))?.code]); await phone.close();
      await w.call(ANN, 'DELETE', `jobs/${uuid(5701)}`); await w.apply(ANN, 5701, { id: uuid(95701) }); const more = await w.comes(ANN, 95701, ['needs you']); t.ok(more?.live, 'a second one waits as well', more);
      const second = await w.call(ANN, 'POST', `jobs/${uuid(95701)}/live`, {}); t.ok(second.ok && (await w.call(key, 'POST', 'live/open', {}, self)).status === 401, 'a new key ends the old one');
      await w.call(ANN, 'POST', 'stop', {}); t.ok(await until(async () => (await w.card(ANN, 95701)).code === 'stopped', 10000) && !w.company.uploads.length, 'Stop ends it, and the resume never left');
    } finally { await w.shut(); }
  }
};
const browser = await chromium.launch({ args: ['--no-proxy-server'] });
for (const [name, work] of Object.entries(cases)) if (!only || only.includes(name)) { console.log(name); try { await work(); } catch (error) { t.ok(false, name, String(error.stack)); } }
t.ok(!errors.length, 'no errors', errors);
process.exit(t.end() ? 1 : 0);
