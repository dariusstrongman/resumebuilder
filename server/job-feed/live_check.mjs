// live_check.mjs (12-30): the door and the speed, on the server itself, against the real list. A stand-in answers for Supabase (invented people, no real
// account is touched) and a second copy of the service listens on 127.0.0.1:8111. Run it with `ctl.sh check [people]`; it cleans its people up again.
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { PEOPLE } from '../../scripts/job_feed/people.mjs';
const MANY = +(process.argv[2] || 100), HOME = 'https://www.atshack.com', at = 'http://127.0.0.1:8111/job-feed', uid = (i) => '00000000-0000-4000-9000-' + String(i).padStart(12, '0');
let bad = 0; const ok = (name, good, seen) => { console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 300)); if (!good) bad++; }, pct = (a, p) => Math.round(a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))]);
const b64 = (x) => Buffer.from(x).toString('base64url'), sign = (head, who, key) => createHmac('sha256', key).update(head + '.' + who).digest('base64url');
const token = (id, exp = Date.now() / 1000 + 3600, key = 'the stand-in\'s own secret') => { const h = b64('{"alg":"HS256"}'), p = b64(JSON.stringify({ sub: id, exp })); return [h, p, sign(h, p, key)].join('.'); }, MARK = 'zqxwordofaresume';
const TOWNS = ['Dallas, TX', 'New York, NY', 'Los Angeles, CA', 'Chicago, IL', 'Houston, TX', 'Phoenix, AZ', 'Atlanta, GA', 'Miami, FL', 'Seattle, WA', 'Denver, CO', 'Columbus, OH', 'Boise, ID'], WORK = ['store manager', 'registered nurse', 'warehouse associate', 'software engineer', 'accountant', 'customer service representative', 'truck driver', 'project manager', 'medical assistant', 'data analyst'];
const OTHER = uid(77), proOf = new Set(), packOf = new Set(), oldPro = new Set(), saw = { asked: 0, others: 0 }, resumes = [...PEOPLE.pro.resumes, ...PEOPLE.nurse.resumes];
createServer((q, s) => {
  const u = new URL(q.url, 'http://x'), id = JSON.parse(Buffer.from((q.headers.authorization || '').split('.')[1] || 'e30', 'base64url')).sub, out = (c, b) => setTimeout(() => { s.writeHead(c, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(b)); }, 60);   // about what Supabase takes from here
  saw.asked++; const [h, p, sig] = (q.headers.authorization || '').slice(7).split('.');
  if (!/^00000000-0000-4000-9000-/.test(id || '') || q.headers.apikey !== 'stand-in' || sig !== sign(h, p, 'the stand-in\'s own secret') || JSON.parse(Buffer.from(p, 'base64url')).exp * 1000 < Date.now()) return out(401, {});
  const about = /eq\.([\da-f-]{36})/.exec(u.searchParams.get('user_id') || u.searchParams.get('id') || ''); if (about && about[1] !== id) { saw.others++; return out(200, []); }      // Supabase's row rules: other people's rows do not exist
  if (u.pathname === '/auth/v1/user') return out(200, { id, app_metadata: { job_feed: id !== OTHER }, user_metadata: { job_feed: true } });
  if (u.pathname.endsWith('/subscriptions')) return out(200, proOf.has(id) ? [{ plan: 'pro_monthly', status: 'active' }] : oldPro.has(id) ? [{ plan: 'pro_monthly', status: 'canceled' }] : packOf.has(id) ? [{ plan: 'pack_10', status: 'active' }] : []);
  if (u.pathname.endsWith('/resumes')) { const own = [0, 1].map((i) => ({ id: uid(900000 + 10 * parseInt(id.slice(-6)) + i), tailored_resume_text: resumes[i].tailored_resume_text + '\n' + MARK + ' ' + id })), one = /^eq\.(.+)/.exec(u.searchParams.get('id') || ''); return out(200, one ? own.filter((r) => r.id === one[1]) : own); }
  out(200, [{ target_role: 'store manager', target_location: 'Dallas, TX', target_salary_min: null }]);
}).listen(8112, '127.0.0.1');
const secret = process.env.CREDENTIALS_DIRECTORY ? readFileSync(process.env.CREDENTIALS_DIRECTORY + '/app', 'utf8').trim() : process.env.PGPASSWORD;
const door = (listen, more) => spawn(process.execPath, ['--max-old-space-size=512', fileURLToPath(new URL('./server.mjs', import.meta.url))], { env: { ...process.env, LISTEN: listen, SUPABASE_URL: 'http://127.0.0.1:8112', SUPABASE_KEY: 'stand-in', ...more }, stdio: ['ignore', 'pipe', 'inherit'] }), kid = door('127.0.0.1:8111', { PER_ADDRESS: '1000000', PER_PERSON: '1000000' });
let said = ''; kid.stdout.on('data', (b) => { said += b; }); for (let i = 0; i < 60; i++) { try { await fetch(at + '/health'); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
const post = async (id, body, h = {}) => { const t = performance.now(), r = await fetch(at, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: HOME, 'X-Forwarded-For': '10.9.' + (parseInt(id?.slice(-4) || 0) % 250) + '.1', ...(id ? { Authorization: 'Bearer ' + token(id) } : {}), ...h }, body: typeof body === 'string' ? body : JSON.stringify(body) }); const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {} return { status: r.status, body: j, text, h: r.headers, ms: performance.now() - t }; };
const list = async (id, more = {}) => { let first = 0, all = 0, calls = 0, r; do { r = await post(id, { action: 'list', ...more }); calls++; first ||= r.ms; all += r.ms; } while (r.body?.checking && calls < 40); return { r: r.body, status: r.status, first, all, calls }; };

// ---- the door
const pro = uid(1), free = uid(2); proOf.add(pro); let r;
r = await post(null, { action: 'list' }); ok('signed out: 401 and nothing else', r.status === 401 && r.text === '{"ok":false,"why":"sign-in"}', r.text);
r = await post(null, { action: 'list' }, { Authorization: 'Bearer ' + token('11111111-1111-4111-8111-111111111111') }); ok('a sign-in Supabase does not know: 401', r.status === 401);
r = await post(null, { action: 'list' }, { Authorization: 'Bearer ' + token(pro, 1000) }); ok('a sign-in that ended: 401', r.status === 401);
for (const [name, t] of [['signed by somebody else', token(pro, undefined, 'another secret')], ['the name changed after signing', (() => { const a = token(uid(2)).split('.'); a[1] = token(pro).split('.')[1]; return a.join('.'); })()], ['no signature', token(pro).replace(/[^.]+$/, 'x')], ['alg none', b64('{"alg":"none"}') + '.' + token(pro).split('.')[1] + '.']]) { r = await post(null, { action: 'list' }, { Authorization: 'Bearer ' + t }); ok('a forged sign-in, ' + name + ': 401', r.status === 401 && r.text === '{"ok":false,"why":"sign-in"}', r.text); }
{ const t = token(uid(3), Date.now() / 1000 + 2); r = await post(null, { action: 'status' }, { Authorization: 'Bearer ' + t }); await new Promise((ok) => setTimeout(ok, 2200)); const s = await post(null, { action: 'status' }, { Authorization: 'Bearer ' + t }); ok('a sign-in that ends while it is remembered: 401 from that second on', r.status === 200 && s.status === 401, [r.status, s.status]); }
for (const [action, status, text] of [['status', 200, '{"ok":true,"on":false}'], ['list', 403, '{"ok":false,"why":"off"}'], ['save', 403, '{"ok":false,"why":"off"}'], ['job', 403, '{"ok":false,"why":"off"}']]) { r = await post(OTHER, { action, job_feed: true, chosen: true, app_metadata: { job_feed: true } }); ok('an account that is not chosen: ' + action + ' says off, whatever it sends', r.status === status && r.text === text, r.text); }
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
packOf.add(uid(4)); oldPro.add(uid(5)); for (const [name, id] of [['10-pack', uid(4)], ['a stopped Pro', uid(5)]]) { await post(id, { action: 'save', prefs: want }); const x = (await list(id)).r; ok(name + ': the free few, as in the rules', x?.pro === false && x.jobs?.length === 3 && x.more === x.total - 3 && (await list(id, { page: 1, pro: true })).r.jobs.length === 3, x); }
{ // one person, asking for another's things in every way there is
  const mine = uid(6), his = pro; await post(mine, { action: 'save', prefs: { ...want, title: 'accountant' } }); const his0 = JSON.stringify((await list(his)).r.jobs.map((j) => j.id)), x = (await list(mine, { user: his, user_id: his, p_user: his, id: his, sub: his })).r;
  ok('another name in the question changes nothing', x.prefs.title === 'accountant' && !x.pro && x.resumes.every((i) => i === uid(900060) || i === uid(900061)), x);
  ok('another person\'s resume by its number: not found', (await post(mine, { action: 'check', id: x.jobs[0].id, resume: uid(900010) })).status === 404 && (await post(mine, { action: 'check', id: x.jobs[0].id, resume: uid(900060) })).body?.match?.resume === uid(900060));
  await post(mine, { action: 'forget', user: his, p_user: his }); ok('forgetting takes only the own search', (await post(mine, { action: 'list' })).body.need === 'search' && JSON.stringify((await list(his)).r.jobs.map((j) => j.id)) === his0 && saw.others === 0, saw);
}
const other = L.r.jobs.find((j) => !F.jobs.some((k) => k.id === j.id)); ok('free: a fourth job is refused, its text too', (await post(free, { action: 'job', id: other.id })).status === 403 && (await post(free, { action: 'needs', id: other.id })).status === 403);
ok('free: their own job opens', (await post(free, { action: 'needs', id: F.jobs[0].id })).body?.needs !== undefined);
for (const j of F.jobs) await post(free, { action: 'job', id: j.id }); ok('free: forget me works, and is no way to three more', (await post(free, { action: 'forget' })).body?.ok && (await post(free, { action: 'list' })).body?.need === 'search' && (await post(free, { action: 'save', prefs: { ...want, title: 'warehouse associate' } })).body?.ok && (await list(free)).r.jobs.every((j) => F.jobs.some((k) => k.id === j.id)));
{ // tabs, searches and presses all at once, over real lines to a real database
  const me = uid(6), got = new Set(), seen = new Set(), tab = async (t) => { for (const title of [t, 'accountant', 'truck driver', 'data analyst']) { await post(me, { action: 'save', prefs: { ...want, title } }); const r = (await post(me, { action: 'list' })).body; for (const j of r?.jobs || []) seen.add(j.id); await Promise.all([...seen].slice(-4).map(async (id) => { if ((await post(me, { action: 'job', id })).status === 200) got.add(id); })); } };
  await Promise.all(WORK.slice(0, 5).map(tab)); ok('free: five tabs searching and pressing at once open three', got.size > 0 && got.size <= 3, [got.size, seen.size]); }
ok('nothing about people in the log', !/store manager|Dallas|0000-4000|Bearer|eyJ|zqxword/i.test(said), said.slice(0, 300));
{ // the limits as they are for real, in a second copy of the service
  const k = door('127.0.0.1:8113', {}), to = 'http://127.0.0.1:8113/job-feed', go = (id, ip, body = { action: 'status' }) => fetch(to, { method: 'POST', headers: { Origin: HOME, Authorization: 'Bearer ' + token(id), 'X-Forwarded-For': ip }, body: JSON.stringify(body) }).then(async (r) => [r.status, r.headers.get('retry-after'), await r.text()]);
  for (let i = 0; i < 60; i++) { try { await fetch(to + '/health'); break; } catch { await new Promise((r) => setTimeout(r, 250)); } }
  const five = async (n, f) => { const out = []; for (let i = 0; i < n; i += 5) out.push(...await Promise.all([0, 1, 2, 3, 4].map((k) => f(i + k)))); return out; };      // five at a time: the minute's share fills up again while we ask
  const a = await five(200, (i) => go(uid(7), '10.6.' + i + '.1')); const no = a.filter((x) => x[0] === 429); ok('one person, any address: about 120 a minute, then 429 and when to come back', a.slice(0, 119).every((x) => x[0] === 200) && no.length >= 5 && no[0][1] === '10', [no.length]);
  const b = await five(500, (i) => go(uid(1000 + (i % 40)), '10.5.0.1')); ok('one address, many people: about 300 a minute', b.slice(0, 299).every((x) => x[0] === 200) && b.some((x) => x[0] === 429), b.filter((x) => x[0] !== 200).length);
  await go(uid(8), '10.4.0.1', { action: 'save', prefs: want }); const c = await Promise.all(Array.from({ length: 12 }, () => go(uid(8), '10.4.0.1', { action: 'list' }))); ok('one person, twelve at the same moment: at most six run', c.filter((x) => x[0] === 200).length <= 6 && c.some((x) => x[0] === 429), c.map((x) => x[0]));
  k.kill();
}
// ---- many at once
const ids = Array.from({ length: MANY }, (_, i) => uid(100 + i)); ids.forEach((id, i) => { if (i % 4) proOf.add(id); });
await Promise.all(ids.map((id, i) => post(id, { action: 'save', prefs: { title: WORK[i % WORK.length], place: TOWNS[i % TOWNS.length], miles: 25, remote: i % 3 ? 'no' : 'also' } })));
const started = new Date(), turn = async (name) => { const t = performance.now(), a = await Promise.all(ids.map((id) => list(id))), wrongs = a.filter((x) => !x.r?.ok || x.r.checking); ok(`${MANY} people at the same moment, ${name}: half in ${pct(a.map((x) => x.all), .5)} ms, 95 of 100 in ${pct(a.map((x) => x.all), .95)} ms, all in ${Math.round(performance.now() - t)} ms, ${a.reduce((n, x) => n + x.calls, 0)} calls`, !wrongs.length, wrongs.slice(0, 2)); };
await turn('first list ever'); await turn('the list again');
const jobs = await Promise.all(ids.map(async (id) => (await list(id)).r.jobs[0]?.id)), one = await Promise.all(ids.map((id, i) => (jobs[i] ? post(id, { action: 'needs', id: jobs[i] }) : null)).filter(Boolean)); ok(`one job each: half in ${pct(one.map((x) => x.ms), .5)} ms, 95 of 100 in ${pct(one.map((x) => x.ms), .95)} ms`, one.every((x) => x.status === 200));
const slow = []; for (const id of ids.slice(0, 20)) slow.push((await list(id)).all); ok(`one person after the other, the list again: half in ${pct(slow, .5)} ms, slowest ${pct(slow, 1)} ms`, true);
console.log('WINDOW', Math.floor(started / 1000), Math.ceil(Date.now() / 1000));
kid.kill(); if (process.env.LOOK_FOR_MARK) console.log('the word to look for in every file afterwards:', MARK);
const db = new pg.Client({ host: process.env.PGHOST, user: 'feed_app', database: 'feed', password: secret }); await db.connect(); for (const t of ['prefs', 'days', 'scores', 'seen_people']) await db.query(`delete from job_feed_${t} where user_id::text like '00000000-0000-4000-9000-%'`); await db.end();
console.log(bad ? bad + ' failed' : 'LIVE CHECK PASS'); process.exit(bad ? 1 : 0);
