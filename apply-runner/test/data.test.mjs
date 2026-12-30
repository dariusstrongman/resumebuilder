// People's data: locked on the disk, apart from each other, gone on time.
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import { Box } from '../src/box.mjs';
import { Store } from '../src/store.mjs';
import { report, uuid, world, fake, ON } from './kit.mjs';
let clock = 0;
const t = report('data'), w = await world({ slots: 2, now: () => Date.now() + clock }), { store, company } = w, DAY = 86400000;
const disk = () => { let all = ''; for (const file of ['', '-wal', '-shm']) if (fs.existsSync(w.file + file)) all += fs.readFileSync(w.file + file, 'latin1'); return all; };
w.person('ann', { skip: ['Secret Employer'] }); w.person('bob');
await w.add('ann', 'greenhouse', 401); company.plan[402] = { one: true, ask: 'What is your favorite forklift?' }; await w.add('bob', 'steps', 402);
const WORDS = ['Robin', 'Vale', 'Tacoma', 'robin.vale', 'Harbor', 'Dispatch', 'greenhouse.io', 'forklift', 'Secret Employer', 'JVBERi', 'Thank you'];
t.ok(!WORDS.some((word) => disk().includes(word)), 'before the run: no name, link, answer or file can be read on the disk', WORDS.filter((word) => disk().includes(word)));
// companies they never want to hear about them: refused at the door, nothing is opened, nothing is kept
const never = async (names, company, extra = {}) => (await w.add('bob', 'greenhouse', 490, { company, ...extra }, { facts: { neverApply: names } })).reason;
t.ok(await never(['Harbor Foods'], 'Harbor Foods, LLC') === 'never-apply' && await never(['the harbor'], 'Harbor Foods') === 'never-apply' && await never(['Harbor Foods Inc.'], 'HARBOR') === 'never-apply', 'a company they ruled out is refused, however it is written');
t.ok((await w.add('ann', 'greenhouse', 490, { company: 'Secret Employer' })).reason === 'never-apply', 'also one from their account');
t.ok(!store.get("select 1 from jobs where id = ?", uuid(490)), 'and no job was made');
await w.runner(); const s = await w.settled(401), q = await w.settled(402);
t.ok(s.step === 'sent' && q.wait === 'review', 'both ran', [s, q]);
t.ok(!WORDS.some((word) => disk().includes(word)), 'after the run neither, with the proof and the open question in there', WORDS.filter((word) => disk().includes(word)));
const row = (n) => store.get('select * from jobs where id = ?', uuid(n));
t.ok(row(401).packet === null && row(402).packet, 'the resume and the answers are deleted the moment a job ends. A job that waits for the person keeps them');
// a row moved to another person or job does not open, nor with another key
const fails = (work) => { try { work(); return false; } catch (_) { return true; } }, one = row(402);
t.ok(fails(() => store.read({ ...one, person: 'ann' })) && fails(() => store.read({ ...one, id: uuid(401) })) && fails(() => store.read({ ...one, state: row(401).state })), 'one person\'s row never opens as another\'s');
t.ok(fails(() => new Store(w.file, new Box(randomBytes(32)), w.engine, { switches: ON }).one(uuid(402))), 'and nothing opens without the master key');
t.ok(fails(() => new Box('')) && fails(() => new Box('1234')), 'no start without a proper key');
const [a, b] = ['ann', 'bob'].map((person) => store.box.mark(person, '401')); t.ok(a !== b, 'the list of sent jobs can\'t be compared between people');
// time goes by
clock = 6 * DAY; store.purge(); t.ok(row(401) && row(402), 'after 6 days: still there for the person to look at');
clock = 7 * DAY + 60000; store.purge(); t.ok(!row(401) && !row(402), 'after 7 days: gone, also the one that nobody answered');
t.ok(store.all('select * from claims where person = ?', 'ann').length === 1, 'only a mark stays, so the same job is never sent twice');
clock = 0; await w.add('ann', 'greenhouse', 401, { id: uuid(9401) }); const again = await w.settled(9401); t.ok(again.code === 'duplicate' && company.count(401) === 1, 'and it works', again);
const said = await w.api(store.link('ann'), 'DELETE', 'me');
t.ok(said.ok && !store.get('select 1 from jobs where person = ?', 'ann') && !store.get('select 1 from claims where person = ?', 'ann') && !store.get('select 1 from people where id = ?', 'ann'), '"Delete everything about me" does that', said);
t.ok(!store.all('select what from events').some(({ what }) => WORDS.some((word) => what.includes(word))), 'the log holds steps and codes, no words');
const { Runner } = await import('../src/runner.mjs'); t.ok(fails(() => new Runner({ store, engine: w.engine, temp: w.dir })), 'the prototype does not start without the fake company server');
// a server that is not ours answers: nothing is opened
const http = (await import('node:https')).createServer({}, () => {}).listen(0, '127.0.0.1'); await new Promise((done) => http.on('listening', done));
w.person('cat'); await w.runners[0].runner.stop(); await w.add('cat', 'greenhouse', 403);
await w.runner({ local: http.address().port }); const c = await w.settled(403, 30000);
t.ok(c.step === 'needs' && w.errors.length && w.errors.every((each) => /does not reach the fake company server/.test(each)) && !company.count(403), 'nor when something else answers in its place', [c, w.errors]);
http.close(); await w.shut(); process.exit(t.end() ? 1 : 0);
