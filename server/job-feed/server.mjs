// server.mjs (12-30): the door of "Jobs for you" on our own server. Caddy passes https://api.atshack.com/job-feed here over a local socket.
//   POST /job-feed          the same questions and answers as the Supabase function (core.mjs), plus {action:'forget'}
//                           and {action:'read_link', link} (link_door.mjs), the one question that needs no sign-in
//   POST /search            only when INSIDE names a second local socket, and only there: our own Autopilot (inside.mjs)
//   GET  /job-feed/health   for the watcher: two plain lines, nothing about people
// This thread checks the sign-in and the limits; worker.mjs threads do the counting. Logged: a code and a time. Never a person, a search, a token or a resume.
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, readFileSync, unlinkSync } from 'node:fs';
import { createServer } from 'node:http';
import { Worker } from 'node:worker_threads';
import { address, limiter } from './limits.mjs';
import { supabase } from './person.mjs';
import { says } from './health.mjs';
import { BYTES, gate, read } from './inside.mjs';
import { linkDoor, list } from './link_door.mjs';
import pg from 'pg';

const env = process.env, need = (k) => env[k] || (console.error('missing ' + k), process.exit(2)), HOME = 'https://www.atshack.com', LISTEN = need('LISTEN');
const secret = env.CREDENTIALS_DIRECTORY ? readFileSync(env.CREDENTIALS_DIRECTORY + '/app', 'utf8').trim() : env.PGPASSWORD;
const DB = { host: need('PGHOST'), port: +(env.PGPORT || 5432), user: 'feed_app', database: 'feed', password: secret }, SUPA = need('SUPABASE_URL'), KEY = need('SUPABASE_KEY');
const LIMIT = { address: +(env.PER_ADDRESS || 300), strangers: +(env.PER_STRANGER || 20), person: +(env.PER_PERSON || 120), atOnce: 6, all: +(env.AT_ONCE || 240) };
const byAddress = limiter(LIMIT.address), byStranger = limiter(LIMIT.strangers), byPerson = limiter(LIMIT.person), busy = new Map(), counting = new Set(), people = supabase(SUPA, KEY), EVERYONE = env.JOB_FEED_FOR === 'everyone';      // anything else: chosen accounts only (person.mjs)
const note = (what) => console.log(JSON.stringify({ t: new Date().toISOString(), what }));

// ---- the threads that answer
const wait = new Map(), crew = []; let next = 1;
function hire(i) {
  const w = new Worker(new URL('./worker.mjs', import.meta.url), { workerData: { db: DB, supabase: SUPA, key: KEY }, resourceLimits: { maxOldGenerationSizeMb: 512 } }), me = { w, jobs: new Set() }; crew[i] = me;
  w.on('message', (m) => { if (m.n === undefined) return note(m.up ? 'thread up' : 'thread up, database not yet'); const done = wait.get(m.n); wait.delete(m.n); me.jobs.delete(m.n); done?.(m); });
  w.on('error', (e) => note('thread ended ' + (e.code || e.name)));
  w.on('exit', () => { for (const n of me.jobs) { wait.get(n)?.({ status: 500, body: { ok: false, why: 'server' }, code: 'thread-ended' }); wait.delete(n); } setTimeout(() => hire(i), 500); });
}
for (let i = 0; i < +(env.THREADS || 2); i++) hire(i);
const work = (job) => new Promise((yes) => { const n = next++, me = crew.reduce((a, b) => (b.jobs.size < a.jobs.size ? b : a)); wait.set(n, yes); me.jobs.add(n); me.w.postMessage({ n, ...job }); });

// ---- the sign-in: asked at Supabase, remembered for a minute at most, by a hash of the token
const known = new Map();
async function who(token) {
  if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) || token.length > 6000) return null;
  let ends; try { ends = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).exp * 1000; } catch { return null; } if (!(ends > Date.now())) return null;
  const k = createHash('sha256').update(token).digest('base64'), was = known.get(k); if (was && was.till > Date.now()) return was;
  const id = await people.user(token); known.delete(k); if (id) { known.set(k, { ...id, till: Math.min(ends, Date.now() + 60000) }); if (known.size > 5000) known.delete(known.keys().next().value); } return id;
}

const lookDb = new pg.Pool({ ...DB, max: 1, connectionTimeoutMillis: 3000 }); lookDb.on('error', () => {}); let healthy = { t: 0 };
const linkDb = new pg.Pool({ ...DB, max: 2, connectionTimeoutMillis: 1500, statement_timeout: 1000 }), readLink = linkDoor({ ours: list(linkDb), note }); linkDb.on('error', () => {});
async function health() {
  if (Date.now() - healthy.t < 10000) return healthy.v;
  let loaded = null, db = true; try { loaded = (await lookDb.query('select loaded_at from job_feed_settings')).rows[0]?.loaded_at; } catch { db = false; }
  let last = null; try { last = JSON.parse(readFileSync(env.REFRESH_STATE || '/srv/job-feed/state/refresh.json', 'utf8')); } catch (e) { if (e.code !== 'ENOENT') last = { result: 'failed', why: 'its result cannot be read' }; }
  healthy = { t: Date.now(), v: says({ db, loaded, last }) }; return healthy.v;
}

const server = createServer({ requestTimeout: 15000, headersTimeout: 10000, keepAliveTimeout: 60000, maxHeaderSize: 16384 }, async (q, s) => {
  const head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' }, from = q.headers.origin;
  if (from === HOME) Object.assign(head, { 'Access-Control-Allow-Origin': HOME, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Max-Age': '3600', 'Access-Control-Expose-Headers': 'Retry-After' });
  const say = (status, body, more) => { if (!s.headersSent) { s.writeHead(status, { ...head, ...more }); s.end(typeof body === 'string' ? body : JSON.stringify(body)); } if (!q.complete) q.resume(); }, no = (status, why, more) => say(status, { ok: false, why }, more);
  let user = '', counts = false;
  try {
    const path = q.url.split('?')[0], ip = address(q.headers['x-forwarded-for']?.split(',').at(-1));
    if (!byAddress(ip)) return no(429, 'often', { 'Retry-After': '20' });
    if (path === '/job-feed/health' && q.method === 'GET') { const h = await health(); return say(h.up ? 200 : 503, h.text, { 'Content-Type': 'text/plain; charset=utf-8' }); }
    if (path !== '/job-feed') return no(404, 'path');
    if (from && from !== HOME) return no(403, 'origin');
    if (q.method === 'OPTIONS') return say(200, 'ok');
    if (q.method !== 'POST') return no(405, 'method');
    const linked = async (link, id) => { const r = await readLink(link, id, ip); return say(r.status, r.body, r.wait && { 'Retry-After': String(r.wait) }); };
    if (!q.headers.authorization) {      // a visitor on the tailor's page: may have a job link read, nothing else
      if (!byStranger(ip, true)) return no(429, 'often', { 'Retry-After': '20' });
      let t = '', b = null; for await (const c of q) { t += c; if (t.length > 4000) { byStranger(ip); return no(401, 'sign-in', { Connection: 'close' }); } } try { b = JSON.parse(t); } catch { /* not a question */ }
      if (b?.action !== 'read_link') { byStranger(ip); return no(401, 'sign-in'); } return await linked(b.link, '');
    }
    const token = /^Bearer (.+)$/.exec(q.headers.authorization || '')?.[1] || '';
    if (!byStranger(ip, true)) return no(429, 'often', { 'Retry-After': '20' });      // too many bad sign-ins from here: Supabase is not asked again
    const me = token && await who(token), id = me?.id; if (!id) { byStranger(ip); return no(401, 'sign-in'); }
    if (!byPerson(id) || (busy.get(id) || 0) >= LIMIT.atOnce) return no(429, 'often', { 'Retry-After': '10' });
    if (wait.size >= LIMIT.all) return no(503, 'busy', { 'Retry-After': '5' });
    user = id; busy.set(id, (busy.get(id) || 0) + 1);
    const parts = []; let size = 0; for await (const c of q) { size += c.length; if (size > 64000) return no(413, 'size', { Connection: 'close' }); parts.push(c); }
    const raw = Buffer.concat(parts).toString('utf8'); if (raw.length > 16000) return no(413, 'size');
    let body; try { body = JSON.parse(raw); } catch { return no(400, 'body'); } if (!body || typeof body !== 'object' || Array.isArray(body)) return no(400, 'body');
    if (body.action === 'read_link') return await linked(body.link, id);
    if (!EVERYONE && !me.chosen && body.action !== 'forget') return body.action === 'status' ? say(200, { ok: true, on: false }) : no(403, 'off');      // not chosen: the same answers as when the switch is off
    if (body.action === 'count') { if (counting.has(id)) return no(429, 'often', { 'Retry-After': '1' }); counting.add(id); counts = true; }      // the open panel: one count at a time for each person, and it takes from the same 120 a minute
    const r = await work({ user: id, token, body }); if (r.code) note('failed ' + r.code); return say(r.status, r.body);
  } catch (e) { if (e.code !== 'ECONNRESET') note('failed ' + String(e.code || e.name).slice(0, 40)); return no(500, 'server'); }
  finally { if (counts) counting.delete(user); if (user) { const n = busy.get(user) - 1; if (n > 0) busy.set(user, n); else busy.delete(user); } }
});
server.maxConnections = 1000;
if (LISTEN.startsWith('/')) { if (existsSync(LISTEN)) unlinkSync(LISTEN); server.listen(LISTEN, () => { chmodSync(LISTEN, 0o666); note('listening'); }); }
else server.listen(+LISTEN.split(':')[1], LISTEN.split(':')[0], () => note('listening'));
// ---- the second door, for our own Autopilot: a socket in a folder that only one group may enter. Caddy is not in that group and the path above does not know "/search"
const within = env.INSIDE ? createServer({ requestTimeout: 15000, headersTimeout: 10000 }, async (q, s) => {
  const say = (status, body, more) => { if (!s.headersSent) { s.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...more }); s.end(JSON.stringify(body)); } if (!q.complete) q.resume(); }; let pass = {};
  try {
    if (q.url !== '/search') return say(404, { ok: false, why: 'path' }); if (q.method !== 'POST') return say(405, { ok: false, why: 'method' });
    const parts = []; let size = 0; for await (const c of q) { size += c.length; if (size > BYTES) return say(413, { ok: false, why: 'size' }, { Connection: 'close' }); parts.push(c); }
    let b; try { b = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { return say(400, { ok: false, why: 'body' }); }
    const ask = read(b); if (ask.why) return say(400, { ok: false, ...ask });
    pass = doors.in(b.person); if (!pass.out) return say(429, { ok: false, why: 'busy' }, { 'Retry-After': String(pass.wait) });
    if (wait.size >= LIMIT.all / 2) return say(503, { ok: false, why: 'busy' }, { 'Retry-After': '5' });      // the people on the page go first
    const r = await work({ inside: ask }); if (r.code) note('inside failed ' + r.code); return say(r.status, r.body);
  } catch (e) { if (e.code !== 'ECONNRESET') note('inside failed ' + String(e.code || e.name).slice(0, 40)); return say(500, { ok: false, why: 'server' }); }
  finally { pass.out?.(); }
}) : null, doors = gate();
if (within) { within.maxConnections = 20; if (!env.INSIDE.startsWith('/') || env.INSIDE === LISTEN) { console.error('INSIDE must be its own local socket'); process.exit(2); } if (existsSync(env.INSIDE)) unlinkSync(env.INSIDE); within.on('error', (e) => note('inside door failed ' + e.code)); within.listen(env.INSIDE, () => { chmodSync(env.INSIDE, 0o660); note('inside door open'); }); }
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => { within?.close(); within?.closeIdleConnections(); server.close(() => process.exit(0)); server.closeIdleConnections(); setTimeout(() => process.exit(0), 8000).unref(); });
