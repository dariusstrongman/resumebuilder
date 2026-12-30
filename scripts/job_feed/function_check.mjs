// function_check.mjs (12-30): the two Supabase functions exactly as they are deployed, run by Deno, against a real Postgres behind a stand-in of Supabase's
// own web address (sign-in and rpc). Needs deno.   node scripts/job_feed/function_check.mjs      exit 1 on any failure
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { at, database } from './local.mjs';
import { PEOPLE } from './people.mjs';
import { sync } from './3_send.mjs';
import { writeFileSync } from 'node:fs';
let bad = 0; const ok = (name, good, seen) => { console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen).slice(0, 300)); if (!good) bad++; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), SECRET = 'a-made-up-secret-for-this-test-only';
const d = await database(), p = PEOPLE.pro; await d.person(p);
createServer(async (q, s) => {
  let raw = ''; for await (const c of q) raw += c; const out = (code, b) => { s.writeHead(code, { 'Content-Type': 'application/json' }); s.end(b === undefined ? '' : JSON.stringify(b)); };
  if (q.url.startsWith('/auth/v1/user')) return /Bearer good/.test(q.headers.authorization) ? out(200, { id: p.id, aud: 'authenticated', email: p.email }) : out(401, { msg: 'bad token' });
  const m = /^\/rest\/v1\/rpc\/(job_feed_\w+)/.exec(q.url); if (!m || q.headers.apikey !== 'service') return out(403, {});
  try { const v = await d.rpc(m[1], JSON.parse(raw || '{}')); out(200, v === undefined || v === '' ? null : v); } catch (e) { out(400, { code: e.code, message: e.message }); }
}).listen(9901);
const run = (name, port) => spawn('deno', ['run', '-A', '--no-check', '--no-lock', at(`supabase/functions/${name}/index.ts`)], { env: { ...process.env, DENO_SERVE_ADDRESS: `tcp:127.0.0.1:${port}`, SUPABASE_URL: 'http://127.0.0.1:9901', SUPABASE_SERVICE_ROLE_KEY: 'service', JOB_FEED_LOAD_SECRET: SECRET }, stdio: 'inherit' });
const kids = [run('job-feed', 9902), run('job-feed-load', 9903)], up = async (port) => { for (let i = 0; i < 80; i++) { try { await fetch('http://127.0.0.1:' + port, { method: 'OPTIONS' }); return; } catch { await wait(500); } } throw new Error('not up ' + port); };
await up(9902); await up(9903);
const ask = async (body, token = 'good') => { const r = await fetch('http://127.0.0.1:9902', { method: 'POST', headers: { Authorization: 'Bearer ' + token }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return [r.status, await r.json(), r.headers.get('access-control-allow-origin')]; };
const send = async (body, secret = SECRET) => { const r = await fetch('http://127.0.0.1:9903', { method: 'POST', headers: { 'x-load-secret': secret }, body: JSON.stringify(body) }); if (!r.ok) throw new Error(String(r.status)); return (await r.json()).data; };
ok('the load door is shut without the secret', await send({ do: 'marks' }, 'wrong').then(() => false, (e) => e.message === '403')); ok('and does only its four things', await send({ do: 'constructor' }).then(() => false, (e) => e.message === '400'));
const file = at('.job-feed/fn.ndjson'); writeFileSync(file, Array.from({ length: 900 }, (_, i) => JSON.stringify({ id: i + 1, mark: i, size: 1, how: 1, title: 'Store Manager', company: 'Firm ' + i, city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: null, pay_max: null, pay_unit: null, family: 'store-manager', kind: null, shift: null, system: '', url: 'https://jobs.example.com/' + i, posted: '2026-12-20', needs: 'Requirements\n\u2022 Cash handling\n\u2022 Spanish\n\u2022 Forklift', posting: 'All the words' })).join('\n') + '\n');
const first = await sync(file, send, { log() {} }), second = await sync(file, send, { log() {} }); ok('a load through the function, then nothing left to send', first.changed === 900 && second.changed === 0, [first, second]);
ok('no sign-in, no answer', (await ask({ action: 'list' }, 'bad'))[0] === 401); ok('off means off', JSON.stringify((await ask({ action: 'status' }))[1]) === '{"ok":true,"on":false}'); await d.on(true);
ok('a search is saved', (await ask({ action: 'save', prefs: p.search }))[1].ok); let r, calls = 0, slow = 0; do { const t = performance.now(); r = (await ask({ action: 'list' }))[1]; slow = Math.max(slow, performance.now() - t); calls++; } while (r.checking);
ok(`the list: ${calls} calls, the slowest ${Math.round(slow)} ms`, r.total === 900 && r.jobs.length === 30 && r.jobs[0].total === 3 && r.jobs[0].have === 2, r.jobs?.[0]); const j = (await ask({ action: 'job', id: r.jobs[0].id })); ok('one job, and only for our own page', j[1].job.url.startsWith('https://jobs.example.com/') && j[2] === 'https://www.atshack.com', j);
ok('odd bodies', (await ask('{'))[0] === 400 && (await ask('x'.repeat(17000)))[0] === 413);
kids.forEach((k) => k.kill()); console.log(bad ? bad + ' failed' : 'FUNCTIONS PASS'); process.exit(bad ? 1 : 0);
