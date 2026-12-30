import { createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { APPLY_WORDS } from './apply-sends.mjs';
import { asksAboutUs } from './rules-server.mjs';

// The page on the phone, and what it may ask for. Whoever has the link sees one person's jobs and no other's. In production this sits behind the
// site's own sign-in; the link stands in for it here. Bodies are never logged: what is typed in the live view may be a password.
const WEB = path.join(import.meta.dirname, '../web'), FILES = { '/': ['index.html', 'text/html'], '/phone.js': ['phone.js', 'text/javascript'], '/copy.js': ['copy.js', 'text/javascript'], '/phone.css': ['phone.css', 'text/css'] };
const HEAD = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };
const body = (request, most = 65536) => new Promise((done, no) => { let text = ''; request.on('data', (part) => { text += part; if (text.length > most) { no(new Error('size')); request.destroy(); } }); request.on('end', () => { try { done(text ? JSON.parse(text) : {}); } catch (error) { no(error); } }); request.on('error', no); });

// mail: what the mailbox could not pass on to this person (mail-codes.mjs), or nothing
export function phone({ store, runner, port = 0, mail = async () => [] }) {
  const pass = createHmac('sha256', store.box.key('runners')).update('v1').digest();   // between our own runners only
  const reply = (response, status, value) => response.writeHead(status, { ...HEAD, 'Content-Type': 'application/json' }).end(JSON.stringify(value));
  const card = ({ row, job }) => ({ id: row.id, title: job.title, company: job.company, site: job.site.name, state: row.wait && row.step !== 'held' ? 'needs you' : store.engine.STATE[row.step] || 'working', wait: row.wait, code: row.code, live: !!row.live,
    pressed: row.step === 'SUBMITTING', why: job.why || '', proof: row.step === 'sent' ? job.proof || '' : '', at: row.ended_at || row.queued_at, until: row.purge_at || 0,
    copy: row.copy !== null, press: job.press || null, pay: job.pay || '', place: job.place || '', match: job.match ?? null, sending: row.go !== null && row.step !== 'sent', ...(row.wait === 'review' && !row.go ? { card: review(row, job) } : {}) });
  // everything the person decides about, in one piece
  const review = (row, job) => { const card = store.cardOf({ row, job }), { resume, letter } = store.read(row).packet() || {}; return { ...card, asks: card.asks.map((each) => ({ ...each, aboutUs: asksAboutUs(each.ask) })), resume: resume?.name || '', letter: letter?.name || '' }; };
  const server = http.createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://phone'), [, api, what, id, part, more] = url.pathname.split('/');
      if (request.method === 'GET' && Object.hasOwn(FILES, url.pathname)) { const [file, type] = FILES[url.pathname]; return response.writeHead(200, { ...HEAD, 'Content-Type': type + '; charset=utf-8' }).end(fs.readFileSync(path.join(WEB, file))); }
      if (api !== 'api') return reply(response, 404, {});
      const from = request.headers['x-runner'] ? Buffer.from(String(request.headers['x-runner']), 'hex') : null, inside = from?.length === pass.length && timingSafeEqual(from, pass);
      const person = inside ? String(request.headers['x-person']) : store.who((request.headers.authorization || '').replace(/^Bearer /, ''));
      if (!person) return reply(response, 401, { reason: 'link' });
      if (request.method === 'GET' && what === 'jobs' && !id) return reply(response, 200, { applySends: store.applySends, applyWords: APPLY_WORDS, sites: store.open(), mode: store.mode(person), modes: Object.entries(store.modes).map(([id, { open }]) => ({ id, open: open === true })), halted: store.halted, mail: await mail(person).catch(() => []), jobs: store.all('select * from jobs where person = ? order by queued_at desc, rowid desc limit 100', person).map((row) => card(store.read(row))) });
      // The jobs they picked, from their own dashboard. Each one is looked at by itself: a bad one does not hold up the others
      if (request.method === 'POST' && what === 'jobs' && !id) {
        const said = await body(request, 60e6), refused = [], taken = [], applies = {}, facts = said.facts && typeof said.facts === 'object' && !Array.isArray(said.facts) ? said.facts : {};
        if (!Array.isArray(said.applications) || !said.applications.length || said.applications.length > 25) return reply(response, 400, { ok: false, reason: 'fields' });
        for (const each of said.applications) { const got = await store.add(person, each, { facts }).catch(() => ({ reason: 'fields' })); if (got.ok) { taken.push(got.id); applies[got.id] = got.applies || got.applyReason; } else refused.push({ id: String(each?.id || ''), reason: got.reason }); }
        return reply(response, 200, { ok: taken.length > 0, jobs: taken.map((each) => ({ ...card(store.one(each, person)), applies: applies[each] === true, ...(applies[each] === true ? {} : { applyReason: applies[each] }) })), refused });
      }
      if (request.method === 'POST' && what === 'mode') return reply(response, 200, { ok: store.setMode(person, (await body(request)).mode) });
      if (request.method === 'DELETE' && what === 'me') {
        for (const each of runner?.sessions.values() || []) if (each.held.row.person === person) await each.drop('forget');
        store.forget(person);
        return reply(response, 200, { ok: true });
      }
      if (request.method === 'POST' && what === 'stop') { store.stopAll(person); return reply(response, 200, { ok: true }); }
      if (what !== 'jobs' || !id) return reply(response, 404, {});
      const row = store.get('select * from jobs where id = ? and person = ?', id, person);
      if (!row) return reply(response, 404, {});
      if (request.method === 'DELETE' && !part) return reply(response, 200, { ok: store.remove(person, id) });
      if (request.method === 'POST' && part === 'send') return reply(response, 200, await store.send(person, id, await body(request)));
      if (request.method === 'GET' && part === 'copy') { const copy = store.copyOf(id, person); return copy ? reply(response, 200, { ...copy, pressed: store.pressed(id, person) || null }) : reply(response, 404, {}); }
      // the very file that goes out, for the person it belongs to. Always as a download-type answer, never as a page of ours
      if (request.method === 'GET' && part === 'resume') { const { resume, text } = store.one(id, person).packet() || {}; return resume ? reply(response, 200, { name: resume.name, type: resume.type, base64: resume.base64, text }) : reply(response, 404, {}); }
      if (part !== 'live') return reply(response, 404, {});
      // ---- the live view. It lives in the runner that has the browser ----
      if (request.method === 'POST' && more === 'open' && !row.live) return reply(response, 200, { ...store.reopen(person, id), opening: true });
      if (row.live && runner && row.live !== runner.address && !inside) {
        const to = http.request(row.live + request.url, { method: request.method, headers: { 'x-runner': pass.toString('hex'), 'x-person': person, 'content-type': 'application/json' } }, (back) => { response.writeHead(back.statusCode, back.headers); back.pipe(response); });
        to.on('error', () => response.headersSent ? response.end() : reply(response, 502, { reason: 'closed' }));
        response.on('close', () => to.destroy());
        return request.pipe(to);
      }
      const session = runner?.sessions.get(id), live = session?.holding ? session.live : null;
      if (!live) return reply(response, 409, { reason: 'closed' });
      if (request.method === 'POST' && more === 'open') { const { width, height } = await body(request); await live.start(width, height); return reply(response, 200, { ok: true }); }
      if (request.method === 'POST' && more === 'input') { const ok = await live.input(await body(request)); return reply(response, 200, { ok, ...await live.where() }); }
      if (request.method === 'POST' && more === 'done') return reply(response, 200, { ok: await session.finishLive() });
      if (request.method === 'GET') {
        response.writeHead(200, { ...HEAD, 'Content-Type': 'application/x-ndjson' });
        const say = (value) => { if (response.writableLength < 2e6) response.write(JSON.stringify(value) + '\n'); if (value.end) response.end(); };   // a slow phone misses pictures, it does not fill our memory
        const off = await live.see(say), tick = setInterval(async () => say(await live.where()), 1500);
        say(await live.where());
        response.on('close', () => { clearInterval(tick); off(); });
        return;
      }
      reply(response, 404, {});
    } catch (_) { if (response.headersSent) response.end(); else reply(response, 400, { reason: 'fields' }); }
  });
  return new Promise((done) => server.listen(port, '127.0.0.1', () => { const address = `http://127.0.0.1:${server.address().port}`; if (runner) runner.address = address; done({ server, address, stop: () => { server.closeAllConnections(); server.close(); } }); }));
}
