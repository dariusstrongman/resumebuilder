// live_check.mjs (12-30): the door and the speed, on the server itself, against the real list. A stand-in answers for Supabase (invented people, no real
// account is touched) and a second copy of the service listens on 127.0.0.1:8111. Run it with `ctl.sh check [people]`; it cleans its people up again.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PEOPLE } from '../../scripts/job_feed/people.mjs';
const MANY = +(process.argv[2] || 100), HOME = 'https://www.atshack.com', at = 'http://127.0.0.1:8111/job-feed', uid = (i) => '00000000-0000-4000-9000-' + String(i).padStart(12, '0');
let bad = 0; const ok = (name, good, seen) => { console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 300)); if (!good) bad++; }, pct = (a, p) => Math.round(a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]);
const token = (id, exp = Date.now() / 1000 + 3600) => ['{}', JSON.stringify({ sub: id, exp }), 'made-up'].map((x) => Buffer.from(x).toString('base64url')).join('.');
const TOWNS = ['Dallas, TX', 'New York, NY', 'Los Angeles, CA', 'Chicago, IL', 'Houston, TX', 'Phoenix, AZ', 'Atlanta, GA', 'Miami, FL', 'Seattle, WA', 'Denver, CO', 'Columbus, OH', 'Boise, ID'], WORK = ['store manager', 'registered nurse', 'warehouse associate', 'software engineer', 'accountant', 'customer service representative', 'truck driver', 'project manager', 'medical assistant', 'data analyst'];
const proOf = new Set(), resumes = [...PEOPLE.pro.resumes, ...PEOPLE.nurse.resumes];
createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), id = JSON.parse(Buffer.from((q.headers.authorization || '').split('.')[1] || 'e30', 'base64url')).sub, out = (c, b) => setTimeout(() => { s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(b)); }, 60);   // about what Supabase takes from here
  if (!/^00000000-0000-4000-9000-/.test(id || '') || q.headers.apikey !== 'stand-in') return out(401, {});
  if (u.pathname === '/auth/v1/user') return out(200, { id });
  if (u.pathname.endsWith('/subscriptions')) return out(200, proOf.has(id) ? [{ plan: 'pro_monthly', status: 'active' }] : []);
  if (u.pathname.endsWith('/resumes')) return out(200, resumes.slice(0, 2).map((r, i) => ({ id: uid(900000 + i), tailored_resume_text: r.tailored_resume_text + '\n' + id })));
  out(200, [{ target_role: 'store manager', target_location: 'Dallas, TX', target_salary_min: null }]);
}).listen(8112, '127.0.0.1');
const secret = process.env.CREDENTIALS_DIRECTORY ? readFileSync(process.env.CREDENTIALS_DIRECTORY + '/app', 'utf8').trim() : process.env.PGPASSWORD;
const kid = spawn(process.execPath, ['--max-old-space-size=512', fileURLToPath(new URL('./server.mjs', import.meta.url))], { env: { ...process.env, LISTEN: '127.0.0.1:8111', SUPABASE_URL: 'http://127.0.0.1:8112', SUPABASE_KEY: 'stand-in', PER_ADDRESS: '1000000', PER_PERSON: '1000000' }, stdio: ['ignore', 'pipe', 'inherit'] });
let said = ''; kid.stdout.on('data', (b) => { said += b; }); for (let i = 0; i < 60; i++) { try { await fetch(at + '/health'); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
const post = async (id, body, h = {}) => { const t = performance.now(), r = await fetch(at, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: HOME, 'X-Forwarded-For': '10.9.' + (parseInt(id?.slice(-4) || 0) % 250) + '.1', ...(id ? { Authorization: 'Bearer ' + token(id) } : {}), ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) }); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {} return { status: r.status, body: j, text, h: r.headers, ms: performance.now() - t }; };
const list = async (id, more = {}) => { let first = 0, all = 0, calls = 0, r; do { r = await post(id, { action: 'list', ...more }); calls++; first ||= r.ms; all += r.ms; } while (r.body?.checking && calls < 40); return { r: r.body, status: r.status, first, all, calls }; };

// ---- the door
const pro = uid(1), free = uid(2); proOf.add(pro); let r;
r = await post(null, { action: 'list' }); ok('signed out: 401 and nothing else', r.status === 401 && r.text === '{"ok":false,"why":"sign-in"}', r.text);
r = await post(null, { action: 'list' }, { Authorization: 'Bearer ' + token('11111111-1111-4111-8111-111111111111') }); ok('a sign-in Supabase does not know: 401', r.status === 401);
r = await post(null, { action: 'list' }, { Authorization: 'Bearer ' + token(pro, 1000) }); ok('a sign-in that ended: 401', r.status === 401);
r = await post(pro, { action: 'status' }); ok('our page may read the answer', r.h.get('access-control-allow-origin') === HOME && r.body.pro === true, r.body);
r = await post(pro, { action: 'status' }, { Origin: 'https://atshack.com.evil.example' }); ok('another site may not', r.status === 403 && !r.h.get('access-control-allow-origin'));
r = await fetch(at, { method: 'OPTIONS', headers: { Origin: HOME, 'X-Forwarded-For': '10.8.0.1' } }); ok('the browser\'s question first', r.status === 200 && /authorization/.test(r.headers.get('access-control-allow-headers')));
ok('odd bodies', (await post(pro, '{')).status === 400 && (await post(pro, '[]')).status === 400 && (await post(pro, '"' + 'x'.repeat(17000) + '"')).status === 413 && (await post(pro, { action: 'constructor' })).status === 400);
ok('no other path, no other method', (await fetch(at + '/x')).status === 404 && (await fetch(at)).status === 405);
const bads = []; for (let i = 0; i < 40; i++) bads.push((await post(null, {}, { 'X-Forwarded-For': '10.7.0.1' })).status); ok('guessing sign-ins is stopped', bads[0] === 401 && bads.at(-1) === 429, bads);
// ---- a Pro and a free person
const want = { title: 'store manager', place: 'Dallas, TX', miles: 25, remote: 'no' }; for (const p of [pro, free]) ok('the search is saved', (await post(p, { action: 'save', prefs: want })).body?.ok);
const L = await list(pro); ok(`Pro: a full page of ${L.r?.total} (${L.calls} calls, ${Math.round(L.all)} ms)`, L.r?.pro && L.r.jobs?.length === 30 && L.r.total > 30, L); ok('no employer text in the list', !/Requirements|"posting"|"needs"/.test(JSON.stringify(L.r)));
const page2 = await list(pro, { page: 1 }); ok('Pro: the second page is other jobs', page2.r?.jobs?.length && !page2.r.jobs.some((j) => L.r.jobs.some((k) => k.id === j.id)));
const two = await Promise.all([list(free), list(free), list(free)]); const F = two[0].r; ok('free: 3 jobs and one true number, also with three tabs at once', F?.jobs?.length === 3 && F.more === F.total - 3 && new Set(two.flatMap((x) => x.r.jobs.map((j) => j.id))).size === 3, two.map((x) => x.r?.jobs?.map((j) => j.id)));
const other = L.r.jobs.find((j) => !F.jobs.some((k) => k.id === j.id)); ok('free: a fourth job is refused, its text too', (await post(free, { action: 'job', id: other.id })).status === 403 && (await post(free, { action: 'needs', id: other.id })).status === 403);
ok('free: their own job opens', (await post(free, { action: 'needs', id: F.jobs[0].id })).body?.needs !== undefined);
ok('free: forget me works, and is no way to three more', (await post(free, { action: 'forget' })).body?.ok && (await post(free, { action: 'list' })).body?.need === 'search' && (await post(free, { action: 'save', prefs: { ...want, title: 'warehouse associate' } })).body?.ok && (await list(free)).r.jobs.every((j) => F.jobs.some((k) => k.id === j.id)));
ok('nothing about people in the log', !/store manager|Dallas|0000-4000|Bearer|made-up/i.test(said), said.slice(0, 300));
// ---- many at once
const ids = Array.from({ length: MANY }, (_, i) => uid(100 + i)); ids.forEach((id, i) => { if (i % 4) proOf.add(id); });
await Promise.all(ids.map((id, i) => post(id, { action: 'save', prefs: { title: WORK[i % WORK.length], place: TOWNS[i % TOWNS.length], miles: 25, remote: i % 3 ? 'no' : 'also' } })));
const started = new Date(), turn = async (name) => { const t = performance.now(), a = await Promise.all(ids.map((id) => list(id))), wrongs = a.filter((x) => !x.r?.ok || x.r.checking); ok(`${MANY} people at the same moment, ${name}: half in ${pct(a.map((x) => x.all), .5)} ms, 95 of 100 in ${pct(a.map((x) => x.all), .95)} ms, all in ${Math.round(performance.now() - t)} ms, ${a.reduce((n, x) => n + x.calls, 0)} calls`, !wrongs.length, wrongs.slice(0, 2)); };
await turn('first list ever'); await turn('the list again');
const jobs = await Promise.all(ids.map(async (id) => (await list(id)).r.jobs[0]?.id)), one = await Promise.all(ids.map((id, i) => (jobs[i] ? post(id, { action: 'needs', id: jobs[i] }) : null)).filter(Boolean)); ok(`one job each: half in ${pct(one.map((x) => x.ms), .5)} ms, 95 of 100 in ${pct(one.map((x) => x.ms), .95)} ms`, one.every((x) => x.status === 200));
const slow = []; for (const id of ids.slice(0, 20)) slow.push((await list(id)).all); ok(`one person after the other, the list again: half in ${pct(slow, .5)} ms, slowest ${pct(slow, 1)} ms`, true);
console.log('WINDOW', Math.floor(started / 1000), Math.ceil(Date.now() / 1000));
kid.kill(); const db = new pg.Client({ host: process.env.PGHOST, user: 'feed_app', database: 'feed', password: secret }); await db.connect(); for (const t of ['prefs', 'days', 'scores', 'seen_people']) await db.query(`delete from job_feed_${t} where user_id::text like '00000000-0000-4000-9000-%'`); await db.end();
console.log(bad ? bad + ' failed' : 'LIVE CHECK PASS'); process.exit(bad ? 1 : 0);
