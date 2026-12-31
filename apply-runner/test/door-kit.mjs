// The whole server as in first-try.test.mjs (door, dashboard part, runner, fake company at Greenhouse's own names), for break.test.mjs. What is new here: the line between the page
// and the server can be cut or slowed (w.line), the company's too (w.dial), the clock can be moved (w.shift), and anybody can apply with their own profile and resume (w.apply more).
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium, fake, application, FACTS, sleep, until, uuid } from './kit.mjs';
import { Box } from '../src/box.mjs';
import { dashboard } from '../src/dashboard.mjs';
import { door, supabase } from '../src/door.mjs';
import { loadEngine } from '../src/engine.mjs';
import { Runner } from '../src/runner.mjs';
import { Store } from '../src/store.mjs';
const SITE = 'https://www.atshack.com', BASE = '/apply';
export const ANN = '11111111-1111-4111-8111-111111111111', BEN = '22222222-2222-4222-8222-222222222222';
export const token = (id, ends = Date.now() / 1000 + 3600) => ['e30', Buffer.from(JSON.stringify({ sub: id, exp: ends })).toString('base64url'), 'sig' + id.slice(0, 4)].join('.');
const TOKEN = { [ANN]: token(ANN), [BEN]: token(BEN) }, users = Object.fromEntries(Object.entries(TOKEN).map(([id, key]) => [key, { id, app_metadata: { apply: true } }]));

export async function setup({ minutes = 20, slots = 1, limit = 50, lane = false, lease, folder } = {}) {
  const company = await fake.start(), engine = await loadEngine(fake.ENGINE), dir = fs.mkdtempSync(path.join(folder || os.tmpdir(), 'break-')), secret = randomBytes(32).toString('hex'), errors = [], w = { company, dir, errors, shift: 0, dial: null, plan: [{ plan: 'pro_monthly', status: 'active' }] };
  const store = w.store = new Store(path.join(dir, 'queue.db'), new Box(randomBytes(32).toString('hex')), engine, { switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } }, stopFile: path.join(dir, 'STOP'), now: () => Date.now() + w.shift, perPerson: slots, laneFile: path.join(dir, 'lane.json'), ...(lease ? { lease } : {}) });
  if (lane) fs.writeFileSync(path.join(dir, 'lane.json'), '{"systems":["greenhouse"]}');
  const inner = path.join(os.tmpdir(), 'in-' + randomBytes(4).toString('hex') + '.sock'); let ways, web;
  const boot = async () => {
    ways = new Map(); const mine = ways;
    w.runner = new Runner({ store, engine, chromium, ways: (id) => mine.get(id) || null, trust: 'fake', name: 'dash', slots, perHost: slots, mostWaiting: 2, holdMs: 45000, temp: path.join(dir, 'temp'), sandbox: process.getuid() !== 0, hooks: { error: (error) => errors.push(String(error.stack || error)) } });
    web = dashboard({ store, runner: w.runner, secret, ways, limit }); fs.rmSync(inner, { force: true }); await web.listen(inner); w.runner.start();
  };
  await boot();
  // the server is killed: nobody says goodbye to the database, the browsers are gone, and a new one starts on the same files
  w.kill = async () => { w.runner.going = false; clearInterval(w.runner.beat); const open = [...w.runner.sessions.values()]; for (const each of open) { each.gone = 'killed'; clearInterval(each.clock); } web.stop(); await Promise.all(open.map((each) => each.browser?.close().catch(() => {}))); await boot(); };
  const front = w.front = door({ who: supabase({ url: 'https://supabase.example', key: 'public', keep: 0, get: async (url, { headers }) => { const user = users[headers.Authorization.slice(7)]; return user ? Response.json(url.includes('/subscriptions?') ? w.plan : user) : new Response('{}', { status: 401 }); } }), runner: inner, secret, real: true, only: null, ports: true, folder: dir, minutes,
    dial: async () => w.dial ? w.dial(company.port) : net.connect(company.port, '127.0.0.1') });
  await front.listen(0); const { port } = front.server.address();
  w.call = (who, method, at, body) => new Promise((done, no) => { const data = body === undefined ? null : Buffer.from(JSON.stringify(body)); const to = http.request({ host: '127.0.0.1', port, path: BASE + '/' + at, method, headers: { authorization: 'Bearer ' + TOKEN[who], origin: SITE, 'x-forwarded-for': '9.9.9.' + who[0], ...(data ? { 'content-length': data.length } : {}) } }, async (reply) => { const all = []; for await (const part of reply) all.push(part); const raw = Buffer.concat(all); let value = {}; try { value = JSON.parse(raw); } catch (_) { /* a file */ } done({ status: reply.statusCode, headers: reply.headers, raw, ...value }); }); to.on('error', no); to.end(data); });
  w.apply = (who, n, more = {}, top = {}) => { const { match, place, ...raw } = application('greenhouse', n); return w.call(who, 'POST', 'jobs', { facts: FACTS, ...top, applications: [{ ...raw, show: { place: 'Dallas, TX', pay: '$22', feed: 'f' + n }, mode: 'review', ...more }] }); };
  w.card = async (who, n) => (await w.call(who, 'GET', 'jobs')).jobs?.find((each) => each.id === uuid(n));
  w.comes = (who, n, states, ms = 45000) => until(async () => { await sleep(500); const now = await w.card(who, n); return now && states.includes(now.state) && (now.state !== 'needs you' || now.live || now.why) && now; }, ms).then(async (now) => now || w.card(who, n));
  w.END = ['sent', 'check', 'needs you', 'not confirmed', 'confirm with employer', 'failed'];
  w.press = (now) => ({ seen: now.seen, answers: Object.fromEntries(now.asks.map(({ ask, options, kind }) => [ask, kind === 'many' ? [options[0]] : options[0] || 'Yes'])), agreed: Object.fromEntries(now.agrees.map(({ id, kind, options }) => [id, kind === 'tick' ? true : kind === 'sign' ? 'Robin Vale' : options[0]])) });
  w.send = async (who, n, more = {}) => w.call(who, 'POST', `jobs/${uuid(n)}/send`, { ...w.press(await w.card(who, n)), ...more });
  // from the press on Apply to the end, with one Send in between
  w.whole = async (who, n, more, top) => { await w.apply(who, n, more, top); const card = await w.comes(who, n, w.END); if (card?.state !== 'check') return { card, now: card }; const sent = await w.send(who, n); return { card, sent, now: await w.comes(who, n, w.END.filter((each) => each !== 'check'), 100000) }; };
  w.shut = async () => { await w.runner.stop(); web.stop(); front.stop(); company.stop(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); };
  return w;
}
