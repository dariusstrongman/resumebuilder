// test.mjs (12-30): what is new on our own server, without a server: the limits, the check of a day's list, the words for the watcher, the reading of a
// person at Supabase, the text that goes into the table.   node server/job-feed/test.mjs      exit 1 on any failure
// The search and the free limit themselves:  JOB_FEED_HOME=server node scripts/test-job-feed.mjs       The door, on the server: server/job-feed/live_check.mjs
import { address, limiter } from './limits.mjs';
import { says } from './health.mjs';
import { line, wrong } from './load.mjs';
import { supabase } from './person.mjs';
import { schema } from './schema.mjs';
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 300)); } };
{ let t = 0; const l = limiter(3, { now: () => t }); ok('three, then no', l('a') && l('a') && l('a') && !l('a')); ok('looking takes nothing', !l('a', true) && l('b', true) && l('b') && l('b') && l('b') && !l('b')); t = 20000; ok('one back after 20 seconds', l('a') && !l('a')); const s = limiter(1, { most: 2, now: () => t }); s('x'); s('y'); s('z'); ok('it never grows past its size', s('x')); }
ok('one IPv6 home is one address', address('2001:db8:1:2:3::4') === address('2001:0db8:1:2:ffff::') && address('2001:db8:1:3::1') !== address('2001:db8:1:2::1') && address('::ffff:1.2.3.4') === '1.2.3.4' && address('') === 'none', [address('2001:db8:1:2:3::4'), address('2001:0db8:1:2:ffff::')]);
const day = { n: 1000000, placed: 990000, needs: 900000, family: 600000, dated: 950000, texts: 1000000, states: 52, age: 0 }, first = { n: 0, placed: 0, needs: 0, family: 0, dated: 0, texts: 0, states: 0, age: null };
ok('a usual day', wrong({ ...day, n: 950000, placed: 940000 }, day) === null && wrong(day, first) === null, wrong({ ...day, n: 950000, placed: 940000 }, day));
for (const [name, more, was] of [['too few', { n: 500000 }, day], ['twice as many', { n: 1900000 }, day], ['needs gone', { needs: 500000 }, day], ['posting gone', { texts: 0 }, day], ['old', { age: 9 }, day], ['no dates', { age: null }, day], ['states gone', { states: 30 }, day], ['empty first load', { ...first }, first]]) ok('refused: ' + name, typeof wrong({ ...day, ...more }, was) === 'string', wrong({ ...day, ...more }, was));
ok('the text cannot break out of its cell', line({ id: 1, mark: 2, title: 'a\tb\nc\\.\0', company: 'X', url: 'https://x.y', remote: false }) === '1\t2\ta\\tb\\nc\\\\.\tX\tx\t\t\t\\N\t\\N\tf\t\\N\t\\N\t\\N\t\\N\t\thttps://x.y\t\\N\t\t\t\\N\t\\N\n', line({ id: 1, mark: 2, title: 'a\tb\nc\\.\0', company: 'X', url: 'https://x.y', remote: false }));
{ const now = Date.now(), h = (x) => new Date(now - x * 3600000), t = (o) => says({ db: true, loaded: h(3), last: { result: 'good' }, now, ...o }); ok('the watcher reads', /list up to date/.test(t({}).text) && /30 hours|31 hours/.test(t({ loaded: h(31) }).text) && /refresh failed \(why\)/.test(t({ last: { result: 'failed', why: 'why' } }).text) && !t({ db: false }).up && !/up to date/.test(t({ last: { result: 'good', attention: 'x' } }).text) && /no list/.test(t({ loaded: null }).text)); }
{
  const asked = [], cv = 'word '.repeat(20), all = [...Array.from({ length: 11 }, (_, i) => ({ id: 'b' + i, tailored_resume_text: ' '.repeat(60) })), { id: 'r1', tailored_resume_text: cv }, { id: 'r2', tailored_resume_text: '\u00e9'.repeat(50001) }];
  const p = supabase('https://s', 'pub', { get: async (url, o) => { asked.push([url, o.headers]); const u = new URL(url), f = +u.searchParams.get('offset') || 0; return new Response(JSON.stringify(/resumes/.test(url) ? all.slice(f, f + 10) : /subscriptions/.test(url) ? [{ plan: 'pro_monthly', status: 'canceled' }] : []), { status: 200 }); } });
  const r = await p.resumes('u', 'tok', 5); ok('blank resumes do not use up the five', r.map((x) => x.id).join() === 'r1,r2' && r[1].text.length === 50000 && r[0].stamp.length === 32, r.map((x) => x.id));
  ok('a stopped plan is not Pro, a missing one neither', !(await p.pro('u', 'tok')) && !(await supabase('https://s', 'k', { get: async () => new Response('[]') }).pro('u', 't')));
  ok('every question carries the visitor\'s own sign-in and asks for their rows only', asked.every(([u, h]) => h.Authorization === 'Bearer tok' && h.apikey === 'pub' && /user_id=eq\.u&/.test(u)));
  const gone = (s) => supabase('https://s', 'k', { get: async () => new Response('{}', { status: s }) }); ok('a bad sign-in is nobody; a broken Supabase is an error, not "not signed in"', (await gone(401).user('t')) === null && (await gone(500).user('t').then(() => false, (e) => e.code === 'supabase-500')));
}
ok('the schema still fits the migration, and has no way to other people\'s tables', schema().includes('job_feed_fit') && !/service_role|auth\.users/.test(schema().replace(/--.*$/gm, '')));
let stopped = false; try { schema('select 1;'); } catch { stopped = true; } ok('a changed migration stops it', stopped);
console.log(bad ? `${bad} of ${n} failed` : `ALL ${n} PASS`); process.exit(bad ? 1 : 0);
