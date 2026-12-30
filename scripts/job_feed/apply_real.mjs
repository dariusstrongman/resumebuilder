// apply_real.mjs (12-30): the same stand-in as apply_stub.mjs, but with our real apply server behind it: the door and the dashboard part of apply-runner/ in practice (nothing goes
// out, no company is asked), an invented person, a queue of its own in a temp folder. For scripts/test-apply-page.mjs. APPLY_SERVER = a checkout of the server's branch, built for tests.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export async function applyReal(root, person) {
  const src = (name) => import(pathToFileURL(path.join(root, 'apply-runner', name)).href), [{ application, fake, FACTS }, { Box }, { dashboard }, { door, supabase }, { loadEngine }, { Store }] = await Promise.all(['test/kit.mjs', 'src/box.mjs', 'src/dashboard.mjs', 'src/door.mjs', 'src/engine.mjs', 'src/store.mjs'].map(src));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'real-')), secret = randomBytes(32).toString('hex'), socket = path.join(dir, 's.sock'), ways = new Map(), noon = Date.parse('2026-12-30T18:00:00Z') - Date.now(); let days = 0, web = null;
  const store = new Store(path.join(dir, 'practice.db'), new Box(randomBytes(32).toString('hex')), await loadEngine(fake.ENGINE), { now: () => Date.now() + noon + days * 86400000, switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } } });
  const up = async () => { fs.rmSync(socket, { force: true }); web = dashboard({ store, runner: { sessions: new Map() }, secret, ways }); await web.listen(socket); }; await up();
  const token = ['e30', Buffer.from(JSON.stringify({ sub: person, exp: Date.now() / 1000 + 86400 })).toString('base64url'), 'sig'].join('.'), get = async () => Response.json({ id: person, app_metadata: { apply: true } });
  const front = door({ who: supabase({ url: 'https://supabase.example', key: 'public', get, keep: 0 }), runner: socket, secret, real: false, ports: true, folder: dir }); await front.listen(0); const port = front.server.address().port;
  const S = { log: [], real: true,
    answer: (method, at, body) => { S.log.push([method, at, body]); const no = S.fail && S.fail(method, at); if (no) return { status: no, body: {} }; return new Promise((done, fail) => { const data = body === undefined ? null : Buffer.from(JSON.stringify(body)), to = http.request({ host: '127.0.0.1', port, path: '/apply/' + at, method, headers: { authorization: 'Bearer ' + token, origin: 'https://www.atshack.com', 'x-forwarded-for': '9.9.9.9', ...(data ? { 'content-length': data.length } : {}) } }, async (r) => { const all = []; for await (const c of r) all.push(c); let v = {}; try { v = JSON.parse(Buffer.concat(all)); } catch (_) { /* a file */ } done({ status: r.statusCode, body: v }); }); to.on('error', fail); to.end(data); }); },
    // what a test puts in and looks up, straight in the server's own store
    news: { has: (id) => !!store.replies.row(person, id), get: (id) => { const r = store.replies.row(person, id); return r ? store.replies.card(r) : undefined; }, keys: () => store.replies.list(person).map((r) => r.id) },
    told: (j) => store.replies.add(person, { ...j, sentAt: Date.parse(j.sentAt) }, j.by), third: (id) => store.replies.save({ ...store.replies.row(person, id), asked: 2 }),
    listed: (id) => !!store.get('select id from jobs where id = ?', id),
    async applied(j, n, how) { store.person(person, {}); const { match, place, ...raw } = application('greenhouse', n), got = await store.add(person, { ...raw, id: j.id, title: j.title, company: j.company, approvedAt: store.now() }, { facts: FACTS }); if (!got.ok) throw new Error('not added: ' + JSON.stringify(got)); if (how === 'queued') return; const held = store.take('r'); for (const [step, code = ''] of { sent: [['filling'], ['SUBMITTING'], ['sent']], running: [['filling']], stopped: [['filling'], ['needs', 'stopped']] }[how]) { Object.assign(held.job, { step, code }); store.write('', held); } },
    down() { web.stop(); fs.rmSync(socket, { force: true }); }, up, stop() { try { web.stop(); } catch (_) { /* down already */ } front.stop(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
  return S;
}
