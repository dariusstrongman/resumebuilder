// The record of an application: what it holds, what it never holds, what is left after "delete", and the message with the day counts.
//   node track.test.mjs
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { application, fake, FACTS, report, uuid } from './kit.mjs';
import { ask, send, sign } from '../deploy/numbers.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Store } from '../src/store.mjs';
import { costOf, endOf, numbers } from '../src/track.mjs';
const t = report('track'), ANN = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'track-')), file = path.join(dir, 'queue.db');
let now = Date.parse('2026-12-28T18:00:00Z'); const engine = await loadEngine(fake.ENGINE), box = new Box(randomBytes(32).toString('hex'));
// a file from before: its records stay
{ const old = new DatabaseSync(file); old.exec("create table efforts (job text primary key, person text not null, system text not null, at integer not null, seconds integer not null default 0, taps integer not null default 0, ours integer not null default 0, stops text not null default '', outside text not null default ''); insert into efforts values ('old', 'x', 'greenhouse', 1798480000000, 40, 5, 17, 'sent', '')"); old.close(); }
const open = () => new Store(file, box, engine, { now: () => now, switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } } });
let store = open(); store.db.close(); store = open();   // twice: the second start finds the new columns
t.ok(store.get("select seconds, taps, ours, ended from efforts where job = 'old'").seconds === 40, 'a record from before the change is still there');
t.ok(numbers(store, { days: 400 }).total.applications === 0, 'a record from before we kept steps is no "waiting"'); t.ok(store.fold("job = 'old'") === 1 && !store.get('select count(*) n from tallies').n, 'and it goes without a count');

const add = async (person, n) => { store.person(person, {}); const got = await store.add(person, { ...application('greenhouse', n), approvedAt: now }, { facts: FACTS }); if (!got.ok) throw new Error(JSON.stringify(got)); return uuid(n); };
const walk = async (person, n, list) => { const id = await add(person, n); now += 1000; let held = store.take('r'); for (const [step, code, more = {}, after = 2000] of list) { now += after; if (step === 'SEND') { const { seal } = store.cardOf(store.one(id, person)), got = await store.send(person, id, { seal, answers: { 'Why Harbor Co?': 'Trucks' }, agreed: [true, true] }); if (!got.ok) throw new Error(JSON.stringify(got)); held = store.take('r'); continue; } const { card, fileOut, ...rest } = more; Object.assign(held.job, { step, code, ...(fileOut ? { fileOut } : {}), ...(card ? { card } : {}) }); store.write('', held, rest); } return id; };
const card = { plan: [['First Name', 'Robin'], ['Phone', '253-555-0142'], ['City', 'Tacoma']], asks: [{ ask: 'Why Harbor Co?', kind: 'text', options: [] }], agreements: [{ ask: 'I agree', text: 'I agree', kind: 'tick' }, { ask: 'True', text: 'My information is true', kind: 'tick', standing: true }], stops: [] };
const one = await walk(ANN, 1, [['filling', ''], ['filling', 'captcha', { wait: 'live', live: 'here' }], ['filling', ''], ['needs', 'review', { wait: 'review', card }], ['SEND'], ['filling', ''], ['SUBMITTING', '', { fileOut: 1 }], ['sent', '']]);
store.effort(ANN, one, { ours: 17, seconds: 30, taps: 6 }); store.effort(ANN, one, { cpu: 9.5, mb: 410 }); { const spots = () => store.get('select spots from efforts where job = ?', box.mark(ANN, 'effort|' + one)).spots; store.effort(ANN, one, { spot: 'live', taps: 0, seconds: 0 }); const none = spots(); store.effort(ANN, one, { spot: 'live' }); store.db.exec('begin'); store.effort(ANN, one, { spot: 'live', taps: 2 }); store.effort(ANN, one, { spot: 'live', taps: 1, seconds: 4 }); store.effort(ANN, one, { spot: 'nowhere', taps: 1 }); t.ok(none === '{}' && spots() === '{"live":[3,4]}', 'where the taps went', spots()); store.db.exec('rollback'); } store.effort(ANN, one, { cpu: 4.5, mb: 380 }); store.effort(ANN, one, { kb: 2048 });
await walk(ANN, 2, [['filling', ''], ['needs', 'lost']]); await walk(BEN, 3, [['filling', ''], ['SUBMITTING', '', { fileOut: 1 }], ['unconfirmed', 'cut']]); await walk(BEN, 4, [['needs', 'chrome-only']]);
const row = store.all('select * from efforts order by at')[0], steps = JSON.parse(row.steps);
t.ok(steps.map(([name]) => name).join() === 'queued,opening,filling,filling:captcha,filling,needs:review,send,opening,filling,SUBMITTING,sent' && steps[1][1] === 1 && steps.at(-1)[1] === 17, 'every step and its second', steps);
t.ok(row.ended === 'sent' && row.checks === 1 && row.asked === 2 && row.known === 3 && row.cpu === 14 && row.mb === 410 && row.kb === 2048, 'the end, the human check, what was asked and what was known, and what the browsers took', row);
const words = JSON.stringify([store.all('select * from efforts'), numbers(store)]);
t.ok(!/Robin|Vale|Tacoma|Harbor|253-|@|1111-|2222-|Dispatch|agree/i.test(words), 'nothing about the person, the job or the company in it', words.match(/.{20}(Robin|Vale|Tacoma|Harbor|253-|@|1111-|2222-|Dispatch|agree).{20}/i)?.[0]);
const said = numbers(store); t.ok(said.total.applications === 4 && said.total.ended.sent === 1 && said.total.ended['not submitted'] === 1 && said.total.ended['not confirmed'] === 1 && said.total.ended.refused === 1 && said.why.lost === 1 && said.by_system.greenhouse.applications === 4 && said.by_day['2026-12-28'].applications === 4, 'the counts', said);
t.ok(said.total.cost.usd_each === 0 && said.total.cost.measured === 1 && said.total.cost.share_of_server_day > 0 && said.total.average.their_taps === 6, 'free server: 0 dollars, with its share next to it. What was not measured is not counted as 0', said.total);
const cost = costOf({ cpu: 3600, mb: 1024, open: 3600 }); t.ok(Math.abs(cost.ifPaid - 0.0115) < 1e-9 && cost.usd === 0, 'the paid rates: one core and one GB for an hour', cost);
t.ok(endOf('needs', 'question', true) === 'form changed' && endOf('needs', 'question') === 'waiting' && endOf('filling', '') === '' && endOf('needs', 'stopped') === 'stopped by them' && endOf('held', 'employer') === 'human check', 'the other ends');

store.remove(ANN, uuid(2)); t.ok(store.get('select count(*) n from efforts').n === 3 && JSON.stringify(store.all('select * from tallies').map((each) => ({ ...each }))) === JSON.stringify([{ day: '2026-12-28', system: 'greenhouse', ended: 'not submitted', why: 'lost', n: 1 }]), 'one application taken out: its record goes, a bare count stays', store.all('select * from tallies'));
store.forget(ANN); const left = numbers(store); t.ok(!store.get('select count(*) n from efforts where person = ?', box.mark(ANN, 'effort')).n && left.total.applications === 4 && left.total.ended.sent === 1 && left.total.records === 2 && left.total.average.their_seconds === null, 'everything of one person deleted: only counts are left, no times', left.total);
now += 91 * 86400000; store.purge(); t.ok(!store.get('select count(*) n from efforts').n && store.get('select sum(n) n from tallies').n === 4, 'after 90 days the rest is folded as well'); now -= 91 * 86400000;
const bad = store.db.prepare.bind(store.db); store.db.prepare = (sql) => { if (/efforts/.test(sql)) throw new Error('broken'); return bad(sql); }; const id = await add(BEN, 9); store.db.prepare = bad; t.ok(store.one(id).row.step === 'queued', 'a record that can\'t be written stops no application');

// the message
const secret = randomBytes(32).toString('hex'), socket = path.join(dir, 's.sock'), runner = { sessions: new Map() }, make = async (real) => { const web = dashboard({ store, runner, secret, ways: new Map(), real }); fs.rmSync(socket, { force: true }); await web.listen(socket); return web; };
{ const other = new Store(path.join(dir, 'other.db'), box, engine, { switches: { greenhouse: { server: 'on', why: 'test' } }, now: () => now }), CAT = '33333333-3333-4333-8333-333333333333', rows = (where) => ['people', 'jobs', 'applied', 'efforts'].map((table) => where.get(`select count(*) n from ${table} where ${table === 'people' ? 'id' : 'person'} = ?`, table === 'efforts' ? box.mark(CAT, 'effort') : CAT).n).join();
  for (const where of [store, other]) { where.person(CAT, {}); await where.add(CAT, { ...application('greenhouse', 70), approvedAt: where.now() }, { facts: FACTS }); where.replies.add(CAT, { id: uuid(71), title: 'Cook', company: 'Rosa' }, 'person'); }
  const before = [rows(store), rows(other)], both = dashboard({ store, beside: other, runner, secret, ways: new Map(), real: true }); fs.rmSync(socket, { force: true }); await both.listen(socket);
  const status = await new Promise((done) => http.request({ socketPath: socket, path: '/me', method: 'DELETE', headers: { 'x-door': secret, 'x-person': CAT } }, (reply) => { reply.resume(); reply.on('end', () => done(reply.statusCode)); }).end()); both.stop();
  t.ok(status === 200 && before.join('|') === '1,1,1,1|1,1,1,1' && rows(store) === '0,0,0,0' && rows(other) === '0,0,0,0', '"delete everything" empties the practice file and the real one', [status, before, rows(store), rows(other)]); other.db.close(); store.run('delete from tallies where n > 0 and day = (select max(day) from tallies)'); }
let web = await make(false), got = []; const get = async (url, how) => { got.push({ url, ...how }); return { ok: true, status: 200 }; }, go = (more = {}) => send({ socket, secret, token: 'test-token-not-a-real-one-0123456789', url: 'https://numbers.example/in', get, now: () => 1798500000000, ...more });
t.ok(await go() === 'practice: nothing is sent' && !got.length, 'practice sends no numbers'); web.stop(); web = await make(true);
t.ok(await go() === 'sent' && got[0].headers['X-CC-Signature'] === sign('test-token-not-a-real-one-0123456789', '1798500000000', got[0].body) && got[0].body.length < 8192 && !('real' in JSON.parse(got[0].body)), 'one signed message', got[0]?.body.length);
t.ok(sign('test-token-not-a-real-one-0123456789', '1798500000000', '{"v":1,"checks":[]}') === 'v1=f14be6d732d243ed4bbe9554cff3cb0f50060a471bd98ca9ac50ef34132d20e8', 'signed the way the Control Center already checks it');
const wrong = await Promise.all([go({ get: async () => ({ ok: false, status: 503 }) }), go({ get: async () => { throw new Error('down'); } }), ask(socket, 'x'.repeat(64))].map((each) => each.then(() => 'fine', (error) => error.message))); t.ok(wrong.join() === 'control center 503,down,runner 404', 'nobody at the other end, or no secret: an error in this program only', wrong);
const kb = await new Promise((done) => { const to = http.request({ socketPath: socket, path: '/used', method: 'POST', headers: { 'x-door': secret } }, (reply) => { reply.resume(); reply.on('end', () => done(store.get('select kb from efforts where job = ?', box.mark(BEN, 'effort|' + id))?.kb)); }); to.end(JSON.stringify({ id, kb: 77 })); }); t.ok(kb === 77, 'the traffic of a way finds its record', kb);
web.stop(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(t.end() ? 1 : 0);
