// "Did they get back to you?": when it is asked, when it stops, who said it, and that nothing is guessed.   node replies.test.mjs
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { application, fake, FACTS, report, uuid } from './kit.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Store } from '../src/store.mjs';
import { numbers } from '../src/track.mjs';
const t = report('replies'), ANN = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222', DAY = 86400000, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'replies-')), file = path.join(dir, 'queue.db');
let now = Date.parse('2026-12-30T18:00:00Z'); const secret = randomBytes(32).toString('hex'), socket = path.join(dir, 's.sock');
const store = new Store(file, new Box(randomBytes(32).toString('hex')), await loadEngine(fake.ENGINE), { now: () => now, switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } } });
const web = dashboard({ store, runner: { sessions: new Map() }, secret, ways: new Map() }); await web.listen(socket);
const call = (who, method, at, body) => new Promise((done, no) => { const to = http.request({ socketPath: socket, path: at, method, headers: { 'x-door': secret, 'x-person': who } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); done({ status: reply.statusCode, ...JSON.parse(Buffer.concat(all)) }); }); to.on('error', no); to.end(body ? JSON.stringify(body) : undefined); });
const list = async (who = ANN) => (await call(who, 'GET', '/replies')).jobs, one = async (n, who) => (await list(who)).find(({ id }) => id === uuid(n)), say = (n, status, who = ANN) => call(who, 'POST', '/replies/' + uuid(n), { status });
const run = async (n, ...steps) => { store.person(ANN, {}); const got = await store.add(ANN, { ...application('greenhouse', n), approvedAt: now }, { facts: FACTS }); if (!got.ok) throw new Error(JSON.stringify(got)); const held = store.take('r'); for (const [step, code = ''] of steps) { Object.assign(held.job, { step, code }); store.write('', held); } };

await run(1, ['filling'], ['SUBMITTING'], ['sent']); await run(2, ['filling'], ['SUBMITTING'], ['unconfirmed', 'cut']); await run(3, ['filling'], ['needs', 'lost']);
let all = await list(); t.ok(all.length === 1 && all[0].id === uuid(1) && all[0].by === 'server' && all[0].company && all[0].status === '' && !all[0].ask, 'only what was confirmed as sent is on the list, and it is not asked yet', all);
now += 7 * DAY - 1000; t.ok(!(await one(1)).ask, 'not before 7 days'); now += 1000; t.ok((await one(1)).ask, 'after 7 days it is asked');
let got = await say(1, 'nothing'); t.ok(got.ok && !got.job.ask && got.job.statusBy === 'person', '"Nothing yet": not asked any more for now'); now += 10 * DAY - 1000; t.ok(!(await one(1)).ask, 'not before 10 more days'); now += 1000; t.ok((await one(1)).ask, 'then a second time');
await say(1, 'nothing'); now += 14 * DAY; t.ok((await one(1)).ask, 'and a third'); await say(1, 'nothing'); let asked = 0; for (let i = 0; i < 120; i++) { now += DAY; if ((await one(1)).ask) asked++; } t.ok(!asked && (await one(1)).status === 'nothing', 'never a fourth time, and silence is not turned into a no');
{ const id = uuid(70), post = () => call(ANN, 'POST', '/replies', { id, title: 'Baker', company: 'Loaf' }); await post(); await say(70, 'nothing'); const twice = await say(70, 'nothing'); const back = await call(ANN, 'POST', '/replies/' + id, { undo: true }); t.ok(twice.ok && twice.job.again && back.job.status === '' && !back.job.undo, 'the same answer twice is one step for Undo'); const start = now;
  await say(70, 'interview'); const same = await post(); t.ok(same.ok && same.job.status === 'interview' && (await list()).filter((each) => each.id === id).length === 1, 'the same job sent again (two open tabs) changes nothing', same); await call(ANN, 'POST', '/replies/' + id, { undo: true });
  const seen = []; for (const days of [7, 10, 14]) { now += days * DAY; seen.push((await one(70)).ask, (await say(70, 'nothing')).job.again, (await say(70, 'nothing')).job.again); } t.ok(seen.join() === 'true,true,true,true,true,true,true,false,false', '"again" says if another question comes: not after the third', seen); await call(ANN, 'DELETE', '/replies/' + id); now = start; store.run("delete from tallies where system = 'replies'"); }
got = await say(1, 'interview'); t.ok(got.job.status === 'interview', 'they can still answer at any time'); await say(1, 'no'); got = await call(ANN, 'POST', '/replies/' + uuid(1), { undo: true }); t.ok(got.job.status === 'interview' && got.job.undo, 'undo brings back the answer before'); 
for (let i = 0; i < 20; i++) got = await call(ANN, 'POST', '/replies/' + uuid(1), { undo: true }); t.ok(got.ok === false && (await one(1)).status === '', 'back to no answer at all');

const mine = await call(ANN, 'POST', '/replies', { id: uuid(50), title: 'Nurse', company: 'Mercy', appliedAt: now - 30 * DAY }); t.ok(mine.ok && mine.job.by === 'person' && !mine.job.ask, 'marked as applied by the person. One from long ago does not start with a question that is weeks late', mine);
await call(ANN, 'POST', '/replies', { id: uuid(51), title: 'Driver', company: 'Harbor', appliedAt: now - 8 * DAY }); await call(ANN, 'POST', '/replies', { id: uuid(52), title: 'Cook', company: 'Rosa', appliedAt: now - 9 * DAY }); all = await list(); t.ok(all.slice(0, 2).map(({ id }) => id).join() === [uuid(52), uuid(51)].join() && all[0].ask && !all[2].ask, 'the ones to ask about come first, the longest waiting on top', all.map(({ company, ask }) => [company, ask]));
got = await say(51, 'interview'); now += 5 * DAY; t.ok(!(await one(51)).ask, 'answered: not asked again'); await say(52, 'nothing'); const early = await call(ANN, 'POST', '/replies', { id: uuid(53), title: 'Clerk', company: 'Bay' }); await say(53, 'nothing'); now += 7 * DAY; t.ok(early.ok && (await one(53)).ask, '"Nothing yet" before the first question does not use one up');
now += 15 * DAY; t.ok(!(await one(53)).ask, 'a question nobody answers goes away after 14 days');

t.ok(store.replies.set(ANN, uuid(51), 'no', 'mail').reason === 'theirs' && (await one(51)).status === 'interview', 'a mail does not change what the person said'); t.ok(store.replies.set(ANN, uuid(53), 'interview', 'mail', 'invites you to an interview').ok && (await one(53)).statusBy === 'mail' && (await one(53)).reason, 'a mail can answer an open one, and it says so'); got = await say(53, 'no'); t.ok(got.job.statusBy === 'person' && got.job.reason === '', 'and the person can change it');
const bad = [await say(51, 'hired'), await say(51, 'no', BEN), await call(BEN, 'DELETE', '/replies/' + uuid(51)), await call(ANN, 'POST', '/replies', { id: 'x', company: 'A' }), await call(ANN, 'POST', '/replies', { id: uuid(60) })]; t.ok(bad.every(({ ok }) => ok === false) && (await one(51)).status === 'interview' && !(await list(BEN)).length, 'other words, other people, half a job: refused', bad);
t.ok(!/Mercy|Harbor|Nurse|Driver/.test(fs.readFileSync(file, 'latin1') + (fs.existsSync(file + '-wal') ? fs.readFileSync(file + '-wal', 'latin1') : '')), 'title and company are locked in the file');
const counts = numbers(store).replies; t.ok(counts.interview.person === 1 && counts.no.person === 1 && counts.nothing.person === 1 && !/Mercy|Harbor/.test(JSON.stringify(numbers(store))), 'the numbers tell who said it', counts);
t.ok((await call(ANN, 'DELETE', '/replies/' + uuid(50))).ok && !(await one(50)), 'one can be taken out'); await call(ANN, 'DELETE', '/me'); t.ok(!store.get('select count(*) n from applied').n && ['interview', 'no', 'nothing'].every((each) => numbers(store).replies[each].person === 1) && Object.keys(numbers(store).replies).length === 3 && numbers(store, { days: 400 }).total.applications === 3, 'everything deleted: only the counts are left', numbers(store).replies);
web.stop(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); process.exit(t.end() ? 1 : 0);
