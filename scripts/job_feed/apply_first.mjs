// apply_first.mjs (12-30): our real apply server, whole: door, dashboard part, the browser that fills in, and an invented company at Greenhouse's own names on this machine (nothing goes
// out). For scripts/test-apply-page.mjs. The page's own application is swapped for the invented company's form; everything after that is real. APPLY_SERVER = a checkout of the
// server's branch, built for tests, with a browser for its own Playwright.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// o.facts: what their setup knows, less of it makes the form ask more; ran: how often each job reached the company, got: what it got, when and files: at what time an application and a resume file got there
export async function applyFirst(root, person, o = {}) {
  const src = (name) => import(pathToFileURL(path.join(root, 'apply-runner', name)).href), [{ application, chromium, fake, FACTS }, { Box }, { dashboard }, { door, supabase }, { loadEngine }, { Runner }, { Store }] = await Promise.all(['test/kit.mjs', 'src/box.mjs', 'src/dashboard.mjs', 'src/door.mjs', 'src/engine.mjs', 'src/runner.mjs', 'src/store.mjs'].map(src));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'first-')), secret = randomBytes(32).toString('hex'), socket = path.join(dir, 's.sock'), ways = new Map(), lane = path.join(dir, 'lane.json'), company = await fake.start(), engine = await loadEngine(fake.ENGINE), numbers = new Map(), errors = [];
  const store = new Store(path.join(dir, 'queue.db'), new Box(randomBytes(32).toString('hex')), engine, { switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } }, stopFile: path.join(dir, 'STOP'), laneFile: lane }); if (o.lane) fs.writeFileSync(lane, JSON.stringify({ systems: ['greenhouse'] }));
  const runner = new Runner({ store, engine, chromium, ways: (id) => ways.get(id) || null, trust: 'fake', name: 'page', slots: o.slots || 1, perHost: o.slots || 1, mostWaiting: o.most || 2, holdMs: 45000, temp: path.join(dir, 'temp'), sandbox: process.getuid() !== 0, hooks: { error: (x) => errors.push(String(x.stack || x)) } });
  const web = dashboard({ store, runner, secret, ways, real: true, ...(o.limit ? { limit: o.limit } : {}) }); await web.listen(socket); runner.start();
  const token = ['e30', Buffer.from(JSON.stringify({ sub: person, exp: Date.now() / 1000 + 86400 })).toString('base64url'), 'sig'].join('.'), get = async (url) => Response.json(url.includes('/subscriptions?') ? [{ plan: 'pro_monthly', status: 'active' }] : { id: person, app_metadata: { apply: true } });
  const front = door({ who: supabase({ url: 'https://supabase.example', key: 'public', get, keep: 0 }), runner: socket, secret, real: true, only: null, ports: true, folder: dir, minutes: o.minutes || 20, dial: async () => net.connect(company.port, '127.0.0.1') }); await front.listen(0); const port = front.server.address().port;
  let next = o.from || 720001;
  const S = { log: [], real: true, errors, jobs: new Map(), ran: () => [...numbers.values()].map((n) => company.count(n)), got: () => [...numbers.values()].map((n) => (company.got[n] || []).at(-1)), when: () => company.log.filter((x) => x.method === 'POST' && /\/submit$/.test(x.path)).map((x) => x.at), files: () => company.uploads.map((x) => x.at), over: () => { for (const s of runner.sessions.values()) s.way.until = Date.now() + 300; },
    answer: async (method, at, body) => { const a = await S.take(method, at, body); return S.lose && S.lose(method, at) ? { status: 500, body: {} } : a; },      // S.lose: it is taken, the answer gets lost
    take: (method, at, body) => { S.log.push([method, at, body]); const no = S.fail && S.fail(method, at); if (no) return { status: no, body: {} };
      if (method === 'POST' && at === 'jobs') { const mine = body.applications[0], which = o.byUrl ? mine.url : mine.id, n = numbers.get(which) || next++; numbers.set(which, n);      // byUrl: one job of the company under two numbers of ours stays one job
        company.plan[n] = { code: '12AB34CD', ...o.plan }; const { match, place, ...raw } = application('greenhouse', n); body = { facts: o.facts || FACTS, applications: [{ ...raw, id: mine.id, show: { place: 'Dallas, TX', pay: '$22', feed: mine.show ? mine.show.feed : n }, mode: 'review', ...(mine.consent ? { consent: { ...mine.consent, words: mine.consent.words.replace(mine.company, raw.company) } } : {}) }] }; }
      return new Promise((done, fail) => { const data = body === undefined ? null : Buffer.from(JSON.stringify(body)), to = http.request({ host: '127.0.0.1', port, path: '/apply/' + at, method, headers: { authorization: 'Bearer ' + token, origin: 'https://www.atshack.com', 'x-forwarded-for': '9.9.9.9', ...(data ? { 'content-length': data.length } : {}) } }, async (r) => { const all = []; for await (const c of r) all.push(c); const raw = Buffer.concat(all); if (/pdf|image/.test(r.headers['content-type'])) return done({ pdf: raw }); let v = {}; try { v = JSON.parse(raw); } catch (_) { /* no answer in it */ } done({ status: r.statusCode, body: v }); }); to.on('error', fail); to.end(data); }); },
    async stop() { await runner.stop(); web.stop(); front.stop(); company.stop(); store.db.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
  return S;
}
