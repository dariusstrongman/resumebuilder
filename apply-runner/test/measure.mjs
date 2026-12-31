// How many at once does this server carry? The whole path as it is live: door, gates, runner, a container for every browser; only the company is the stand-in. In the image, next to the live one:
//   node test/measure.mjs 1,2,3,4,5      per number: 3 rounds of that many people, each one application to the card and then Send. One line of JSON each
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { Box } from '../src/box.mjs';
import { browsers } from '../src/boxes.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { door } from '../src/door.mjs';
import { Runner } from '../src/runner.mjs';
import { Store } from '../src/store.mjs';
import { loadEngine } from '../src/engine.mjs';

const load = createRequire(import.meta.url), fake = load('./fake-company.cjs'), { application, uuid } = load('../../extension/tests/apply/world.cjs'), sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const company = await fake.start(), engine = await loadEngine(process.env.RUNNER_ENGINE || fake.ENGINE), folder = process.env.RUNNER_COMPANIES, secret = randomBytes(32).toString('hex');
const person = (i) => `${String(i).padStart(8, '0')}-1111-4111-8111-111111111111`, SITE = 'https://www.atshack.com', FACTS = { authorized: 'yes', sponsor: 'no', texts: 'no', referred: 'no' }, middle = (all) => [...all].sort((a, b) => a - b)[all.length >> 1];
let next = 760000;
for (const slots of (process.argv[2] || '1,2,3').split(',').map(Number)) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'measure-')), inner = path.join(dir, 'in.sock'), stand = path.join(dir, 'stand.sock'), ways = new Map(), errors = [];
  const stop = net.createServer((from) => { const to = net.connect(company.port, '127.0.0.1'); from.pipe(to).pipe(from); for (const end of [from, to]) end.on('error', () => { from.destroy(); to.destroy(); }); }); await new Promise((done) => stop.listen(stand, done));
  const store = new Store(path.join(dir, 'q.db'), new Box(randomBytes(32).toString('hex')), engine, { switches: { greenhouse: { server: 'on', why: 'measure' } }, modes: { review: { open: true } }, gaps: { company: 1, system: 0 }, perPerson: 3 });
  const runner = new Runner({ store, engine, chromium: browsers(), ways: (id) => ways.get(id) || null, trust: 'fake', name: 'measure', slots, perHost: slots, mostWaiting: 2, temp: path.join(dir, 't'), hooks: { error: (error) => errors.push(String(error.message).split('\n')[0].slice(0, 120)) } });
  const web = dashboard({ store, runner, secret, ways, limit: 50 }); await web.listen(inner); runner.start();
  const front = door({ who: async (token) => ({ id: token, chosen: true, pro: true }), named: () => Array.from({ length: 300 }, (_, i) => person(i)), runner: inner, secret, stand, folder, most: slots + 3 }); await front.listen(0);
  const call = (who, method, at, body) => new Promise((done, no) => { const data = body && Buffer.from(JSON.stringify(body)), to = http.request({ host: '127.0.0.1', port: front.server.address().port, path: '/apply/' + at, method, headers: { authorization: 'Bearer ' + who, origin: SITE, 'x-forwarded-for': who, ...(data ? { 'content-length': data.length } : {}) } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); try { done(JSON.parse(Buffer.concat(all))); } catch (error) { no(error); } }); to.on('error', no); to.end(data); });
  const until = async (who, id, want) => { for (const end = Date.now() + 240000; Date.now() < end; await sleep(1000)) { const one = (await call(who, 'GET', 'jobs')).jobs?.find((each) => each.id === id); if (want.includes(one?.state)) return one; } return null; };
  const start = Date.now(), card = [], sent = [], bad = [];
  await Promise.all(Array.from({ length: slots * 3 }, async (_, i) => {
    const n = next++, who = person(n), id = uuid(n), { match, place, ...raw } = application('greenhouse', n), url = `https://job-boards.greenhouse.io/firm${n}/jobs/${n}`;
    const took = await call(who, 'POST', 'jobs', { facts: FACTS, applications: [{ ...raw, url, show: {}, mode: 'review' }] }); if (!took.ok) return bad.push(JSON.stringify(took.refused));
    const now = await until(who, id, ['check', 'needs you', 'failed']); if (now?.state !== 'check') return bad.push(now?.code || 'none');
    card.push((Date.now() - start) / 1000); const pressed = Date.now();
    await call(who, 'POST', `jobs/${id}/send`, { seen: now.seen, answers: Object.fromEntries(now.asks.map((q) => [q.ask, q.options?.length ? (q.options.includes('No') ? 'No' : q.options[0]) : 'Robin Vale'])), agreed: Object.fromEntries(now.agrees.map((g) => [g.id, g.kind === 'sign' ? 'Robin Vale' : g.kind === 'tick' ? true : g.options[0]])) });
    const over = await until(who, id, ['sent', 'not confirmed', 'needs you', 'failed', 'check']); if (over?.state !== 'sent' || company.count(n) !== 1) return bad.push([over?.state, over?.code, company.count(n)].join(' ')); sent.push((Date.now() - pressed) / 1000);
  }));
  const seconds = (Date.now() - start) / 1000, ours = store.all('select ours from efforts').map((each) => each.ours);
  console.log(JSON.stringify({ slots, jobs: slots * 3, sent: sent.length, bad, errors: [...new Set(errors)].slice(0, 3), seconds: Math.round(seconds), perHour: Math.round(sent.length / seconds * 3600), workSecondsEach: Math.round(middle(ours) || 0), afterSendMiddle: Math.round(middle(sent) || 0) }));
  front.stop(); await runner.stop(); web.stop(); stop.close(); fs.rmSync(dir, { recursive: true, force: true });
}
process.exit(0);
