// The whole server as "Jobs for you" sees it: door, ways, line, runner, against the fake company at Greenhouse's own names. The same set-up as in first-try.test.mjs, for the tests that try to break it.
import { randomBytes } from 'node:crypto';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, fake, application, FACTS, sleep, until, uuid } from './kit.mjs';
import { CONSENT, TRUTH, wordsFor } from '../src/apply-sends.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { door, supabase } from '../src/door.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Runner } from '../src/runner.mjs';
import { Store } from '../src/store.mjs';
export const ANN = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222';
const SITE = 'https://www.atshack.com', token = (id) => ['e30', Buffer.from(JSON.stringify({ sub: id, exp: Date.now() / 1000 + 36000 })).toString('base64url'), 'sig' + id.slice(0, 4)].join('.');
const TOKEN = { [ANN]: token(ANN), [BEN]: token(BEN) }, users = Object.fromEntries([ANN, BEN].map((id) => [TOKEN[id], { id, app_metadata: { apply: true } }]));
// a company page that tells on us: every word that goes into a field is asked for as an address, so the fake company's log holds what reached the page and when
export const TELLS = '<script>for (const type of ["input", "change"]) addEventListener(type, (event) => { const el = event.target, said = el.type === "file" ? "FILE " + (el.files[0] || {}).name : el.value; if (said) fetch(location.pathname + "/typed/" + encodeURIComponent(said)).catch(() => {}); }, true);</script>';

export async function dash({ slots = 3, gaps, limit = 50, lease = 6000, minutes = 20, now, daily = 1000 } = {}) {
  const company = await fake.start(), engine = await loadEngine(fake.ENGINE), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hard-')), secret = randomBytes(32).toString('hex'), errors = [], laneFile = path.join(dir, 'lane.json');
  company.all = { tail: TELLS };
  const store = new Store(path.join(dir, 'queue.db'), new Box(randomBytes(32).toString('hex')), engine, { switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } }, stopFile: path.join(dir, 'STOP'), lease, ...(gaps ? { gaps } : {}), ...(now ? { now } : {}), perPerson: slots, rulesDaily: daily, laneFile });
  fs.writeFileSync(laneFile, '{"systems":["greenhouse"]}');
  let ways, runner, web; const inner = path.join(dir, 'in.sock');
  const boot = async () => { ways = new Map(); const mine = ways; runner = new Runner({ store, engine, chromium, ways: (id) => mine.get(id) || null, trust: 'fake', name: 'dash', slots, perHost: slots, mostWaiting: 2, holdMs: 45000, temp: path.join(dir, 'temp'), sandbox: process.getuid() !== 0, hooks: { error: (error) => errors.push(String(error.stack || error)) } }); web = dashboard({ store, runner, secret, ways, limit }); fs.rmSync(inner, { force: true }); await web.listen(inner); runner.start(); };
  await boot();
  // the server is killed: nobody says goodbye to the database, the browsers are gone, and a new one starts on the same files. before: what is different when it comes up
  const kill = async (before = () => {}) => { runner.going = false; clearInterval(runner.beat); const open = [...runner.sessions.values()]; for (const each of open) { each.gone = 'killed'; clearInterval(each.clock); } web.stop(); await Promise.all(open.map((each) => each.browser?.close().catch(() => {}))); before(); await boot(); };
  const get = async (url, { headers }) => { const user = users[headers.Authorization.slice(7)]; return user ? Response.json(url.includes('/subscriptions?') ? [{ plan: 'pro_monthly', status: 'active' }] : user) : new Response('{}', { status: 401 }); };
  const front = door({ who: supabase({ url: 'https://supabase.example', key: 'public', get, keep: 60000 }), runner: inner, secret, real: true, ports: true, folder: dir, minutes, most: 20, dial: async () => net.connect(company.port, '127.0.0.1') });
  await front.listen(0); const { port } = front.server.address(); let from = 0;
  const call = (who, method, at, body) => new Promise((done, no) => { const data = body === undefined ? null : Buffer.from(JSON.stringify(body)); const to = http.request({ host: '127.0.0.1', port, path: '/apply/' + at, method, headers: { authorization: 'Bearer ' + TOKEN[who], origin: SITE, 'x-forwarded-for': '9.9.' + (from++ >> 8 & 255) + '.' + (from & 255), ...(data ? { 'content-length': data.length } : {}) } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); let value = {}; try { value = JSON.parse(Buffer.concat(all)); } catch (_) { /* a file */ } done({ status: reply.statusCode, ...value }); }); to.on('error', no); to.end(data); });
  const raw = (n, more = {}) => { const { match, place, ...rest } = application('greenhouse', n); return { ...rest, show: {}, mode: 'review', ...more }; };
  const consent = (n, more = {}) => ({ version: CONSENT.version, words: wordsFor(application('greenhouse', n).company), kind: 'job', ...more });
  const apply = (who, n, more = {}, body = {}) => call(who, 'POST', 'jobs', { facts: FACTS, ...body, applications: [raw(n, more)] });
  // Autopilot's own way in: not through the door, with words of its own
  const rules = (who, n, more = {}) => { store.person(who, { limit }); return store.add(who, { ...raw(n), approvedAt: store.now(), consent: { kind: 'rules', version: '1', words: 'Autopilot applies for me by these rules. ' + TRUTH, rules: {} }, ...more }, { facts: FACTS, own: true }); };
  const row = (n) => { const held = store.one(uuid(n)); return held && { ...held.row, job: held.job, why: held.job.why }; };
  const over = (n, ms = 60000) => until(() => { const now = row(n); return now && (engine.DONE.has(now.step) || now.wait) && !runner.sessions.get(uuid(n)) && now; }, ms).then((now) => now || row(n));
  const card = async (who, n) => (await call(who, 'GET', 'jobs')).jobs?.find((each) => each.id === uuid(n));
  const send = async (who, n, more = {}) => { const now = await card(who, n); return call(who, 'POST', `jobs/${uuid(n)}/send`, { seen: now.seen, answers: Object.fromEntries(now.asks.map(({ ask, options, kind }) => [ask, kind === 'many' ? [options[0]] : options[0] || 'Yes'])), agreed: Object.fromEntries(now.agrees.map(({ id, kind, options }) => [id, kind === 'tick' ? true : kind === 'sign' ? 'Robin Vale' : options[0]])), ...more }); };
  const seen = (n) => company.log.filter(({ host, path: at }) => /greenhouse\.io$/.test(host) && at.includes('/jobs/' + n)), typed = (n) => seen(n).filter(({ path: at }) => at.includes('/typed/')).map(({ path: at, at: when }) => ({ said: decodeURIComponent(at.split('/typed/')[1]), at: when }));
  return { company, engine, store, dir, inner, secret, errors, laneFile, call, apply, raw, consent, rules, row, over, card, send, seen, typed, kill, front, get runner() { return runner; }, get uploads() { return company.uploads; }, async shut() { await runner.stop(); web.stop(); front.stop(); company.stop(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
}
