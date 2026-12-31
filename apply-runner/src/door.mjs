import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { accountsOf } from './autopilot-accounts.mjs';
import { AUTOPILOT_CALLS } from './autopilot-web.mjs';
import { openGate } from './gate.mjs';
import { hostsOf, jobOf } from './way.mjs';

// The only part with a network. Caddy passes https://api.atshack.com/apply here over a local socket. It checks who is asking, and it opens the way to
// one real job when that person presses Apply, presses Send or opens the page, for some minutes. It holds no key to anybody's data and logs no bodies.
const MARK = 'apply', UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const limiter = (perMinute, now = Date.now) => { const seen = new Map(); return (key, look = false) => { const at = now(), one = seen.get(key) || { left: perMinute, at }; one.left = Math.min(perMinute, one.left + (at - one.at) * perMinute / 60000); one.at = at; const good = one.left >= 1; if (good && !look) one.left--; seen.delete(key); seen.set(key, one); if (seen.size > 20000) seen.delete(seen.keys().next().value); return good; }; };

// Who is it? Supabase says so, asked with the visitor's own sign-in. Chosen: the mark in app_metadata, which only our service key can write
export function supabase({ url, key, get = fetch, now = Date.now, keep = 30000 }) {
  const known = new Map(), ask = (at, token) => get(url + at, { headers: { apikey: key, Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(8000), redirect: 'error' });
  const who = async (token) => {
    if (!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token) || token.length > 6000) return null;
    let ends; try { ends = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).exp * 1000; } catch (_) { return null; }
    if (!(ends > now())) return null;
    const mark = createHash('sha256').update(token).digest('base64'), was = known.get(mark);
    if (was && was.till > now()) return was;
    known.delete(mark);
    const reply = await ask('/auth/v1/user', token);
    if (reply.status === 401 || reply.status === 403) return null;
    if (!reply.ok) throw new Error('supabase');
    const user = await reply.json();
    if (!UUID.test(user?.id || '')) return null;
    const one = { id: user.id.toLowerCase(), chosen: user.app_metadata?.[MARK] === true, till: Math.min(ends, now() + keep) };
    known.set(mark, one); if (known.size > 2000) known.delete(known.keys().next().value);
    return one;
  };
  // Is their Pro paid? Their own newest row, read with their own sign-in: the same rule as the page (account.html, proOf) and the job server (server/job-feed/person.mjs). Only a yes is remembered, and as long as the
  // sign-in is. No clear answer is an error, never a yes
  who.pro = async (me, token) => {
    if (me.paid > now()) return true;
    const reply = await ask(`/rest/v1/subscriptions?select=plan,status&user_id=eq.${me.id}&order=created_at.desc&limit=1`, token), rows = reply.ok ? await reply.json() : null;
    if (!Array.isArray(rows)) throw new Error('plan');
    const good = ['pro_monthly', 'pro_yearly'].includes(rows[0]?.plan) && rows[0].status === 'active'; if (good) me.paid = now() + keep;
    return good;
  };
  return who;
}

// The people named on the server, one account id per line (dash.sh testers), read anew each time. No file, or nothing in it: nobody
export const namedIn = (file) => () => { try { return fs.readFileSync(file, 'utf8').split('\n').map((line) => line.trim().toLowerCase()).filter((line) => UUID.test(line)); } catch (_) { return []; } };

// what may be asked at all: [method, path, most bytes]
const ONE = '/jobs/([0-9a-f-]{36})', ASK = [...AUTOPILOT_CALLS, ['GET', '/jobs', 0], ['POST', '/jobs', 8e6], ['GET', '/me', 0], ['PUT', '/me', 60000], ['DELETE', '/me', 100], ['GET', '/answers', 0], ['PUT', '/answers', 300000], ['DELETE', '/answers', 5000], ['POST', '/stop', 100],
  ['GET', '/replies', 0], ['POST', '/replies', 3000], ['POST', '/replies/([0-9a-f-]{36})', 500], ['DELETE', '/replies/([0-9a-f-]{36})', 100],
  ['PUT', '/consent', 5000], ['DELETE', '/consent', 100], ['DELETE', ONE + '/(consent)', 100], ['DELETE', ONE, 100], ['POST', ONE + '/(send)', 300000], ['POST', ONE + '/(live|again|stop)', 100], ['POST', ONE + '/(code)', 300], ['POST', ONE + '/(later|effort)', 2000], ['POST', ONE + '/(answer)', 60000], ['GET', ONE + '/(resume|picture|copy)', 0]].map(([method, at, most]) => ({ method, at: new RegExp(`^${at}$`, 'i'), most }));
// Stop, take out, take a yes back, delete: open to everybody who is signed in, whatever their plan or mark says and also while the door is closed
const OUT = { DELETE: /^\/(me|answers|consent|jobs\/[0-9a-f-]{36}(\/consent)?|replies\/[0-9a-f-]{36})$/i, POST: /^\/(stop|jobs\/[0-9a-f-]{36}\/stop|autopilot\/(pause|withdraw))$/i };
// New work and Send: only with Pro
const PAID = /^\/jobs(\/[0-9a-f-]{36}\/(send|again))?$/i;
const LIVE = [['GET', '/live', 0], ['GET', '/live.js', 0], ['GET', '/live.css', 0], ['POST', '/live/open', 2000], ['POST', '/live/input', 20000], ['POST', '/live/done', 100], ['GET', '/live/stream', 0]];

// real: false = no way to a real job is ever opened. stand: the socket of the fake company; then every way is opened as for a real job, but ends there, whatever name was asked for
// only: the one job (jobOf) that a way may be opened to. null: any job of these systems
// named: who may come in while it is practice, or real for named people only (everyone: false). Everybody else is told to come back; they can still stop and delete (OUT)
export function door({ who, runner, secret, real = false, stand = '', only = null, named = () => [], everyone = true, systems = ['greenhouse'], folder, minutes = 20, most = 7, ports = false, site = 'https://www.atshack.com', self = 'https://api.atshack.com', accounts = null, accountsMs = 10 * 60000, base = '/apply', dial, note = () => {}, now = Date.now }) {
  const answers = real ? dial : stand ? async () => net.connect(stand) : null;   // who picks up at the end of a way. The only thing in here that differs
  const ways = new Map(), pending = new Set(), byAddress = limiter(300, now), byStranger = limiter(20, now), byPerson = limiter(120, now);
  const inside = (method, at, { headers = {}, body } = {}) => new Promise((done, no) => { const to = http.request({ socketPath: runner, path: at, method, headers: { ...headers, 'x-door': secret, ...(body ? { 'content-length': body.length, 'content-type': 'application/json' } : {}) } }, done); to.on('error', no); to.setTimeout(60000, () => to.destroy(new Error('slow'))); to.end(body); });
  const text = async (reply) => { const all = []; for await (const part of reply) all.push(part); return Buffer.concat(all); };
  const read = async (request, limit) => { const all = []; let size = 0; for await (const part of request) { if ((size += part.length) > limit) throw Object.assign(new Error('size'), { status: 413 }); all.push(part); } return Buffer.concat(all); };

  // the way to this one job. A second press gives the same way more time, never another address
  // file: they pressed Send. Then the place for files opens too, through a new gate
  const welcome = (id) => real && everyone || named().includes(id);   // practice is never for everybody
  const allowed = (job) => (real || !!answers) && systems.includes(job.system) && !(only && (job.system !== only.system || job.path !== only.path));
  async function open(id, person, link, file = false) {
    const job = jobOf(link);
    if (!job || !allowed(job) || !welcome(person)) return null;
    const until = now() + minutes * 60000, was = ways.get(id);
    if (was?.gate.open) { if (was.person !== person || was.job.path !== job.path) return null; if (was.file || !file) { was.since = now(); was.gate.extend(until); return was; } was.gate.close(); ways.delete(id); }
    if ([...ways.values()].filter(({ gate }) => gate.open).length >= most) return null;
    const socket = randomBytes(8).toString('hex') + '.sock';
    const gate = await openGate({ hosts: hostsOf(job.system, file), until, listen: ports ? 0 : path.join(folder, socket), dial: answers, now, note: (seen) => { note({ closed: job.system, names: seen }); setTimeout(() => used(id, seen), 500).unref(); } });   // the last connections add their bytes as they close
    const one = { person, job, socket, gate, file, since: now() }; ways.set(id, one); note({ opened: job.system, minutes });
    return one;
  }
  // how much went through, for the record of this application. A number less is no reason to stop anything
  const used = (id, seen) => { const kb = Object.values(seen).reduce((sum, { up, down }) => sum + up + down, 0) / 1024; if (kb) inside('POST', '/used', { body: Buffer.from(JSON.stringify({ id, kb })) }).then((reply) => reply.resume(), () => {}); };
  const told = (one) => one ? { 'x-way': JSON.stringify({ ...(one.gate.port ? { port: one.gate.port } : { socket: one.socket }), until: one.gate.until, system: one.job.system, path: one.job.path, file: one.file }) } : {};
  // nobody works on that job any more: its way closes at once, not after its minutes
  let asking = false; const watch = setInterval(async () => {
    if (asking) return; asking = true; try {
    for (const [id, one] of ways) if (!one.gate.open) ways.delete(id);
    let going, need = []; try { ({ ids: going, need = [] } = JSON.parse(await text(await inside('GET', '/going')))); } catch (_) { return; }
    // The runner took these out of its line. Each gets the way to its own job, and only if it is a job a way may be opened to: that is decided here, not there
    for (const { id, person, link, file } of need) {
      if (pending.has(id)) continue;
      pending.add(id); let one = null, full = false;
      try { full = !ways.has(id) && [...ways.values()].filter(({ gate }) => gate.open).length >= most; one = full ? null : await open(id, person, link, file === true); } catch (_) { /* it asks again */ full = true; } finally { pending.delete(id); }
      if (one || !full) await inside('POST', '/way', { headers: told(one), body: Buffer.from(JSON.stringify({ id, ...(one ? {} : { none: true }) })) }).then((reply) => reply.resume(), () => {});
    }
    for (const [id, one] of ways) if (now() - one.since > 15000 && !going.includes(id)) { one.gate.close(); if (ways.get(id) === one) ways.delete(id); }
    } finally { asking = false; }
  }, 1000); watch.unref();

  // Autopilot runs while its people are away: is their plan still paid, their account open, their mark there? Asked here, because the runner has no network. No answer = nothing is told, and after a day the runner stops them
  const look = async (ids) => { const people = await accounts(ids); await inside('POST', '/autopilot-accounts', { body: Buffer.from(JSON.stringify({ people })) }).then((reply) => reply.resume()); };
  const round = async () => { try { const { people } = JSON.parse(await text(await inside('GET', '/autopilot-riders'))); for (let i = 0; i < people.length; i += 50) await look(people.slice(i, i + 50)); } catch (error) { note({ accounts: String(error.message).slice(0, 40) }); } };
  const rounds = accounts && setInterval(round, accountsMs); rounds?.unref?.(); if (accounts) setTimeout(round, 2000).unref();

  const server = http.createServer({ requestTimeout: 60000, headersTimeout: 10000, maxHeaderSize: 16384 }, async (request, response) => {
    const from = request.headers.origin, head = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    if (from === site) Object.assign(head, { 'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Headers': 'authorization, content-type', 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE', 'Access-Control-Max-Age': '3600', 'Access-Control-Expose-Headers': 'Retry-After' });
    const say = (status, value, more) => { if (!response.headersSent) response.writeHead(status, { ...head, ...more }).end(JSON.stringify(value)); if (!request.complete) request.resume(); }, no = (status, reason, more) => say(status, { ok: false, reason }, more);
    const pass = async (reply, change) => {
      const more = { 'Content-Type': reply.headers['content-type'] || 'application/json', ...Object.fromEntries(['content-security-policy', 'referrer-policy'].filter((name) => reply.headers[name]).map((name) => [name, reply.headers[name]])) };
      if (change) { const value = change(JSON.parse(await text(reply))); return response.writeHead(reply.statusCode, { ...head, ...more }).end(JSON.stringify(value)); }
      response.writeHead(reply.statusCode, { ...head, ...more }); reply.pipe(response); response.on('close', () => reply.destroy());
    };
    try {
      const at = request.url.split('?')[0], { method } = request, address = String(request.headers['x-forwarded-for'] || '').split(',').at(-1).trim() || 'none';
      if (!at.startsWith(base + '/')) return no(404, 'path');
      const where = at.slice(base.length);
      if (!byAddress(address)) return no(429, 'often', { 'Retry-After': '20' });
      if (where === '/health' && method === 'GET') { const reply = await inside('GET', '/going').catch(() => null); reply?.resume(); return say(reply?.statusCode === 200 ? 200 : 503, { ok: reply?.statusCode === 200, real }); }
      // ---- the live view: its own page, with a key for one job that only its owner was given ----
      const live = LIVE.find(([how, path_]) => how === method && path_ === where);
      if (live) {
        if (from && from !== self) return no(403, 'origin');
        const key = /^Ticket [\w-]{43}$/.exec(request.headers.authorization || '')?.[0];
        if (where.startsWith('/live/') && !key) return no(401, 'link');
        return await pass(await inside(method, where, { headers: key ? { authorization: key } : {}, body: method === 'POST' ? await read(request, live[2]) : undefined }));
      }
      if (from && from !== site) return no(403, 'origin');
      if (method === 'OPTIONS') return say(200, {});
      const token = /^Bearer (.+)$/.exec(request.headers.authorization || '')?.[1] || '';
      if (!byStranger(address, true)) return no(429, 'often', { 'Retry-After': '20' });
      const me = token && await who(token);
      if (!me) { byStranger(address); return no(401, 'link'); }
      if (!byPerson(me.id)) return no(429, 'often', { 'Retry-After': '10' });
      const open_ = OUT[method]?.test(where), here = welcome(me.id), on = me.chosen && here;
      if (where === '/status' && method === 'GET') return say(200, { ok: true, on, ...(me.chosen && !here ? { closed: true } : {}), ...(on && !real ? { practice: true } : {}), autopilot: on && await inside('GET', '/autopilot/on', { headers: { 'x-person': me.id } }).then(text).then((said) => JSON.parse(said).on === true).catch(() => false), only: on && real && only ? only.link : null });
      if (!me.chosen && !open_) return no(403, 'off');   // whoever is not chosen any more can still stop, and have everything deleted
      if (!here && !open_) return no(503, 'closed', { 'Retry-After': '300' });
      const ask = ASK.find((each) => each.method === method && each.at.test(where));
      if (!ask) return no(404, 'path');
      const headers = { 'x-person': me.id }, body = ask.most ? await read(request, ask.most) : undefined, [, id = '', part = ''] = where.match(ask.at);
      const plan = method === 'POST' && PAID.test(where) ? await (who.pro ? who.pro(me, token) : Promise.resolve(me.pro === true)).then((yes) => yes === true ? '' : 'plan', (error) => { note({ plan: String(error.message).slice(0, 40) }); return 'server-off'; }) : '';   // not readable: nothing new starts, nothing is sent
      if (plan && where !== '/jobs') return no(200, plan);
      if (method === 'POST' && where === '/jobs') {
        let raw; try { [raw] = JSON.parse(body).applications; } catch (_) { return no(400, 'fields'); }
        const refuse = (reason) => say(200, { ok: false, jobs: [], refused: [{ id: String(raw?.id || ''), reason }] }), job = jobOf(raw?.url);
        if (!UUID.test(raw?.id || '')) return no(400, 'fields');
        if (plan) return refuse(plan);
        if (!job || !systems.includes(job.system)) return refuse('site');
        if (!allowed(job)) return refuse('server-off');
        return await pass(await inside(method, where, { headers, body }));   // into the line. Its way is opened when its turn comes
      }
      if (part === 'live' && ways.get(id)?.gate.open) {   // more time on the page that is open for them
        const reply = await inside('GET', `/jobs/${id}`, { headers }), value = JSON.parse(await text(reply));
        if (reply.statusCode !== 200) return no(404, 'closed');
        if (pending.has(id)) return no(200, 'busy');
        pending.add(id); let one; try { one = await open(id, me.id, value.link, value.card?.fileOut > 0); } finally { pending.delete(id); }
        if (!one) return no(200, 'server-off');
        return await pass(await inside(method, where, { headers: { ...headers, ...told(one) }, body }), (answer) => answer.key ? { ok: true, url: `${self}${base}/live#${answer.key}` } : answer);
      }
      if (method === 'DELETE' && id && !part) {   // taken out: its way closes now, so that "start again" finds nothing in its place
        const reply = await inside(method, where, { headers, body }), value = JSON.parse(await text(reply)), one = ways.get(id);
        if (value.ok === true && one?.person === me.id) { one.gate.close(); ways.delete(id); }
        return say(reply.statusCode, value);
      }
      if (accounts && method === 'POST' && /^\/autopilot\/(start|resume)$/.test(where)) await look([me.id]).catch((error) => note({ accounts: String(error.message).slice(0, 40) }));   // asked anew at the start, so nobody starts on yesterday's plan
      const before = where === '/autopilot/log' && /[?&]before=(\d{1,15})(&|$)/.exec(request.url)?.[1];
      return await pass(await inside(method, where + (before ? '?before=' + before : ''), { headers, body }));
    } catch (error) { note({ failed: String(error.code || error.status || error.message).slice(0, 40) }); if (response.headersSent) response.end(); else no(error.status || 502, error.status ? 'size' : 'server'); }
  });
  server.maxConnections = 300;
  return { server, ways, listen: (at) => new Promise((done, fail) => { if (typeof at === 'string') fs.rmSync(at, { force: true }); server.once('error', fail); server.listen(at, () => { if (typeof at === 'string') fs.chmodSync(at, 0o666); done(server); }); }), stop: () => { clearInterval(watch); clearInterval(rounds); for (const { gate } of ways.values()) gate.close(); ways.clear(); server.closeAllConnections(); server.close(); } };
}

// on the server: node door.mjs
if (process.argv[1] === import.meta.filename) {
  const env = process.env, need = (name) => env[name] || (console.error('missing ' + name), process.exit(2)), note = (what) => console.log(JSON.stringify({ t: new Date().toISOString(), ...what }));
  const secret = fs.readFileSync(path.join(need('CREDENTIALS_DIRECTORY'), 'secret'), 'utf8').trim(), real = env.APPLY_REAL === 'yes', only = jobOf(env.APPLY_ONLY || '');
  const keyFile = path.join(env.CREDENTIALS_DIRECTORY, 'accounts'), accountsKey = fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : '';   // without it Autopilot can't start for anybody
  if (real && !only && env.APPLY_ONLY !== 'any') { console.error('APPLY_ONLY is no job'); process.exit(2); }   // never open wider than somebody wrote down
  const one = door({ who: supabase({ url: need('SUPABASE_URL'), key: need('SUPABASE_KEY') }), runner: need('RUNNER_SOCKET'), secret, real, stand: real ? '' : path.join(path.dirname(need('RUNNER_SOCKET')), 'company.sock'), only, named: namedIn(env.APPLY_TESTERS || ''), everyone: env.APPLY_FOR === 'everyone', folder: need('GATES'), minutes: +(env.APPLY_MINUTES || 20), note, accounts: accountsKey ? accountsOf({ url: env.SUPABASE_URL, key: env.SUPABASE_KEY, secret: accountsKey }) : null });
  await one.listen(need('LISTEN')); note({ listening: true, real, one: Boolean(only), everyone: real && env.APPLY_FOR === 'everyone' });
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => { one.stop(); setTimeout(() => process.exit(0), 300); });
}
