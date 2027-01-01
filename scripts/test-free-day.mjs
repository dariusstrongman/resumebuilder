// test-free-day.mjs (12-31): the free day of "Jobs for you": 3 jobs opened a day, 3 different searches, and every way around it we could think of. Real Postgres (PGlite), invented jobs.
//   [JOB_FEED_HOME=server] node scripts/test-free-day.mjs      exit 1 on any failure.   The same races on a real server with many lines at once: server/job-feed/live_check.mjs
import { readFileSync } from 'node:fs';
import { at, database } from './job_feed/local.mjs';
import { PEOPLE } from './job_feed/people.mjs';
import { firm } from '../supabase/functions/_shared/job-feed/sources.mjs';
import { LOCKED, named } from '../supabase/functions/_shared/job-feed/locked.mjs';
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 400)); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });
const SERVER = process.env.JOB_FEED_HOME === 'server', { pro, free, noresume } = PEOPLE, day = (x) => new Date(Date.now() - x * 86400000).toISOString().slice(0, 10), MARK = '[Job details kept by ATSHack]';
const job = (id, title, family, o = {}) => ({ id, mark: 1, title, company: 'Quillmark ' + id, city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: 55000, pay_max: 65000, pay_unit: 'year', family, system: 'lever', url: 'https://jobs.example.com/secret-' + id, posted: day(id % 9), needs: 'Requirements\nCash handling\nScheduling\nMicrosoft Excel', posting: 'Hidden words of the employer ' + id, ...o });
const JOBS = [...Array.from({ length: 40 }, (_, i) => job(100 + i, 'Store Manager', 'store-manager')), ...Array.from({ length: 12 }, (_, i) => job(200 + i, 'Accountant', 'accountant')), ...Array.from({ length: 12 }, (_, i) => job(300 + i, 'Warehouse Associate', 'warehouse')), ...Array.from({ length: 12 }, (_, i) => job(400 + i, 'Line Cook', 'cook')),
  ...Array.from({ length: 4 }, (_, i) => job(600 + i, 'Data Analyst', 'data-analyst', { remote: true, city: '', state: '', lat: null, lon: null })),
  job(500, 'Store Manager, Quillmark 500', 'store-manager', { posted: day(0) }), job(501, 'Store Manager - Brambleton', 'store-manager', { company: 'Bramble Ton LLC', posted: day(0) })];
for (const j of JOBS) j.firm = firm(j.company);
let state = 'open'; const d = await database({ stillOpen: async () => state }); await d.rpc('job_feed_put', { p: JOBS }); await d.rpc('job_feed_loaded', {}); await d.on(true); for (const p of [pro, free, noresume]) await d.person(p);
const save = (title, more = {}, p = free) => d.ask(p.id, { action: 'save', prefs: { title, place: 'Dallas, TX', miles: 25, remote: 'also', ...more } }), list = async (o = {}, p = free) => { let r; for (let i = 0; i < 60; i++) { r = (await d.ask(p.id, { action: 'list', ...o })).body; if (!r.checking) return r; } throw new Error('never ready'); };
const ids = (r) => r.jobs.map((j) => j.id), open = async (id, action = 'job', more = {}, p = free) => (await d.ask(p.id, { action, id, resume: free.resumes[0].id, ...more })).status, clean = async () => { await d.sql('delete from job_feed_days where user_id = $1', [free.id]); await d.sql('delete from applications where user_id = $1', [free.id]); state = 'open'; await d.sql('update job_feed_jobs set closed_at = null, checked_at = null'); };
const apply = (rows) => Promise.all(rows.map((id) => { const j = JOBS.find((x) => x.id === id); return d.sql("insert into applications (user_id, company, role, status, source_url) values ($1, $2, $3, 'applied', $4)", [free.id, j.company, j.title, j.url]); }));
/** Tries every job there is with all three questions that hand something over. Gives the ones that opened. */
const everything = async () => { const got = new Set(); for (const j of JOBS) for (const a of ['job', 'check', 'needs']) if (await open(j.id, a) === 200) got.add(j.id); return got; };

// ---- opening is what counts
await save('store manager'); let r = await list(); const first = ids(r);
same('three, none opened yet', [r.jobs.length, r.day, r.free], [3, { opened: 0, searches: 2 }, 3]); ok('a job not opened yet has no link', r.jobs.every((j) => !('url' in j) && !('opened' in j) && j.company), r.jobs[0]);
same('the first opens', await open(first[0]), 200); r = await list(); same('it is counted and its link is there', [r.day.opened, r.jobs[0].opened, r.jobs[0].url, r.jobs[1].url], [1, true, 'https://jobs.example.com/secret-' + first[0], undefined]); same('the order did not move', ids(r), first);
same('again costs nothing', [await open(first[0]), await open(first[0], 'needs'), (await list()).day.opened], [200, 200, 1]);

// ---- the wrong job typed: what is not opened makes room
await save('accountant'); r = await list(); ok('another search: the opened one stays, the two others are new ones', r.jobs[0].id === first[0] && ids(r).slice(1).every((i) => i >= 200 && i < 300) && r.jobs[0].other === true, ids(r)); same('one search less', r.day, { opened: 1, searches: 1 }); ok('the old ones are shut', await open(first[1]) === 403 && await open(first[2], 'needs') === 403 && await open(first[2], 'check') === 403); const second = ids(r);
await save('warehouse associate'); r = await list(); ok('the third search too', ids(r).slice(1).every((i) => i >= 300 && i < 400) && r.day.searches === 0 && !r.day.late, [ids(r), r.day]); const third = ids(r);
await save('line cook'); r = await list(); same('a fourth one: the same jobs, and it is said', [ids(r), r.day], [third, { opened: 1, searches: 0, late: true }]); ok('its own number is still true', r.more === 12 && r.total === 12, [r.more, r.total]); ok('none of its jobs opens', await open(400) === 403);
await save('accountant'); r = await list(); same('back to an earlier one is not a new one', [ids(r), r.day], [second, { opened: 1, searches: 0 }]);
await open(second[1]); await open(second[2]); r = await list(); same('three opened', r.day, { opened: 3, searches: 0 }); for (const t of ['store manager', 'warehouse associate', 'line cook']) { await save(t); same('done for today, whatever is typed: ' + t, ids(await list()), second); } same('of all jobs there are, with every question: three', (await everything()).size, 3);

// ---- the same search written another way is the same search
await clean(); await save('store manager, accountant'); await list(); for (const t of ['accountant,  Store  Manager', 'ACCOUNTANT; store manager', 'store manager, accountant, store manager']) { await save(t); same('not another search: ' + t, (await list()).day.searches, 2); }
await save('data analyst', { remote: 'only' }); await list(); await save('data analyst', { remote: 'only', miles: 100 }); same('distance says nothing for remote jobs', (await list()).day.searches, 1);
await clean(); await save('zzqx unicorn wrangler'); r = await list(); same('a search that nothing fits shows the closest jobs and counts like any other', [r.closest, r.total, r.day], ['place', 20, { opened: 0, searches: 2 }]);

// ---- ways around it
const steps = {
  'the search forgotten or deleted': async () => { if (SERVER) await d.rpc('job_feed_forget', { p_user: free.id }); else await d.sql('delete from job_feed_prefs where user_id = $1', [free.id]); },
  'paging, sorting, sides, kinds, and names in the question': async () => { for (const o of [{ page: 1 }, { page: 5 }, { sort: 'new' }, { where: 'near' }, { where: 'remote' }, { type: 0 }, { not: JOBS.map((j) => j.id).slice(0, 50) }, { free: 99, free_per_day: 99, pro: true, p_cap: 99, user: pro.id, p_user: pro.id, at: 'x' }]) { const x = await list(o); for (const j of x.jobs) await open(j.id); } },
  'applications typed in by hand': async () => { await apply(JOBS.slice(0, 50).map((j) => j.id)); },
  'applications taken out again': async () => { await d.sql('delete from applications where user_id = $1', [free.id]); },
  'another resume': async () => { await d.person({ ...free, resumes: [{ ...free.resumes[0], id: '00000000-0000-4000-8000-000000000199', tailored_resume_text: pro.resumes[1].tailored_resume_text }] }); },
  'many searches': async () => { for (const t of ['accountant', 'line cook', 'warehouse associate', 'store manager', 'accountant']) { await save(t); for (const j of (await list()).jobs) await open(j.id); } } };
for (const [what, go] of Object.entries(steps)) { await clean(); await d.person(free); await save('store manager'); for (const i of ids(await list())) same('opens, before ' + what, await open(i), 200); await go(); await save('store manager'); await list(); const got = await everything(); ok('still three after: ' + what, got.size === 3, [...got]); }
// the same steps before anything is opened, in turns: names shown stay few, and three open
await d.person(free); await clean(); { const seen = new Set(); for (let i = 0; i < 40; i++) { await save(['store manager', 'accountant', 'line cook', 'warehouse associate'][i * 7 % 4], { miles: [25, 50, 10][i % 3] }); const x = await list({ where: [undefined, 'near', 'remote'][i % 3], not: [...seen].slice(0, 50) }); ids(x).forEach((y) => seen.add(y)); if (i % 2) await apply([...seen].filter((_, k) => k % 3 === i % 3)); else await d.sql('delete from applications where user_id = $1', [free.id]); } ok('40 steps of searching and typing in applications: at most 12 jobs are ever named', seen.size <= 12, seen.size); await d.sql('delete from applications where user_id = $1', [free.id]); ok('and at most three open', (await everything()).size <= 3); }
// an application typed in for a job that was only shown
await clean(); await save('store manager'); { const x = ids(await list()); await open(x[0]); await apply(x); await list(); same('an application typed in opens only what was opened', [await open(x[0]), await open(x[1]), await open(x[2])], [200, 403, 403]); }
// closed ones: the place comes back, but not without an end
await clean(); await save('store manager'); { let got = 0; state = 'closed'; for (let i = 0; i < 12; i++) for (const j of (await list()).jobs) if (await open(j.id) === 200) got++; ok('a job the company took down gives its place back, 6 in a day at most', got === 6, got); }
await clean(); await save('store manager'); { const x = ids(await list()); state = 'closed'; await open(x[0]); state = 'open'; r = await list(); same('one closed: another one in its place, nothing used', [r.jobs.length, ids(r).includes(x[0]), r.day.opened], [3, false, 0]); }
// another tab saved another search while this one was being counted
await clean(); await save('store manager'); const was = (await d.sql('select to_jsonb(p)->>\'updated_at\' as t from job_feed_prefs p where user_id = $1', [free.id]))[0].t; await new Promise((y) => setTimeout(y, 5)); await save('accountant'); same('jobs of an older search are not taken', await d.rpc('job_feed_day', { p_user: free.id, p_best: [100, 101], p_cap: 3, p_not: [], p_at: was }), null); same('and that cost nothing', (await list()).day.searches, 2);
// tabs: one opens while the other searches
await clean(); await save('store manager'); { const x = ids(await list()); await Promise.all([...x.map((i) => open(i)), save('accountant').then(() => list()), list(), ...x.map((i) => open(i, 'needs'))]); const got = await everything(); ok('tabs at once: never more than three', got.size <= 3, got.size); }
// yesterday's page left open
await clean(); await save('store manager'); { const x = ids(await list()); await open(x[0]); await d.sql('update job_feed_days set day = day - 1 where user_id = $1', [free.id]); same("yesterday's jobs do not open today", [await open(x[0]), await open(x[1])], [403, 403]); same('a new day is a new day', (await list()).day, { opened: 0, searches: 2 }); }
// Pro for a day, then not any more
await clean(); await d.person({ ...free, pro: true }); ok('Pro opens what it likes, and nothing is counted', await open(105) === 200 && await open(106) === 200 && (await list()).day === undefined); await d.person(free); same('not Pro any more: those are shut', [await open(105), await open(106)], [403, 403]);
for (const id of ['x', -1, 1.5, null, 2 ** 60, [100], { id: 100 }, '100 or 1=1']) ok('a made-up number opens nothing: ' + JSON.stringify(id), [400, 403].includes(await open(id)));

// ---- the locked ones
await clean(); await save('store manager'); r = await list(); same('five of them, four facts each', [r.locked.length, [...new Set(r.locked.flatMap((j) => Object.keys(j)))].sort()], [LOCKED, ['miles', 'pct', 'remote', 'title']]); same('the true number', [r.more, r.total], [39, 42]);
{ const mine = new Set(ids(r)), flat = JSON.stringify(r), left = JOBS.filter((j) => !mine.has(j.id)); ok('no company, number, link or text of any other job in the whole answer', left.every((j) => !flat.includes('"' + j.company + '"') && !flat.includes('"id":' + j.id) && !flat.includes('secret-' + j.id)) && !flat.includes('Hidden words')); ok('a title that names its company is not shown', !r.locked.some((j) => /Quillmark|Brambleton/.test(j.title)), r.locked); }
await d.person(noresume); await save('store manager', {}, noresume); r = await list({}, noresume); same('no resume: the three and the locked ones are there, without a number', [r.jobs.length, r.locked.length, r.jobs[0].pct, r.locked[0].pct, r.resumes.length], [3, 5, null, null, 0]);
same('one side: its own locked ones and its own number', await (async () => { const x = await list({ where: 'remote' }); return [x.where, x.locked.length]; })(), ['all', 5]);
for (const [t, c, u, want] of [['Store Manager', 'Harbor & Pine', '', false], ['Store Manager, Harbor and Pine', 'Harbor & Pine, Inc.', '', true], ['HarborPine store lead', 'Harbor & Pine', '', true], ['Shift lead at Harbor', 'Harbor & Pine', '', true], ['IBM consultant', 'International Business Machines', '', true], ['Nurse, café Écluse', 'Ecluse Group', '', true], ["Macy's sales associate", 'Macys', '', true], ['Old Navy store manager', 'Gap Inc.', 'https://jobs.lever.co/oldnavy/123', true], ['Store Manager', 'Gap Inc.', 'https://jobs.lever.co/oldnavy/123', false], ['Sales lead, Banana', 'Gap Inc.', 'https://careers-bananarepublic.icims.com/jobs/1', true], ['Cook', '', '', true], ['Registered Nurse', 'Cedar Hollow Hospital', 'https://cedarhollow.wd5.myworkdayjobs.com/en-US/External/job/1', false]]) same('named: ' + t + ' / ' + c, named(t, c, [u]), want);

// ---- the extension's question is no way in either
{ const j = JOBS[7], q = { action: 'same', title: j.title, company: j.company, place: 'Dallas, TX', text: j.posting }, a = (await d.ask(free.id, q)).body, b = (await d.ask(pro.id, q)).body; ok('guessing the company gives no link and no number', !/secret|"id"/.test(JSON.stringify(a)) && ['found', 'maybe', 'only'].includes(a.answer), a); ok('Pro still gets it', b.answer === 'only' || /secret/.test(JSON.stringify(b)), b); }
// ---- Pro: as before
await save('store manager', {}, pro); r = await list({}, pro); ok('Pro: every link, nothing locked, no day', r.jobs.length === 30 && r.jobs.every((j) => j.url) && !('locked' in r) && !('day' in r));

// ---- the day it is installed: what was shown that day already counts as opened; running it again changes nothing
if (!SERVER) { await clean(); const sql = readFileSync(at('migrations/job_feed.sql'), 'utf8'); await d.sql("insert into job_feed_days (user_id, day, job_ids) values ($1, (now() at time zone 'America/Chicago')::date, '{100,101,102}')", [free.id]); await d.db.exec('alter table job_feed_days drop column opened, drop column slots, drop column searches, drop column search'); await d.db.exec(sql); await save('accountant'); r = await list(); same('installed in the middle of a day', [ids(r).sort(), r.day.opened], [[100, 101, 102], 3]); await clean(); await save('store manager'); await list(); await d.db.exec(sql); same('run again: the day stays as it was', (await list()).day, { opened: 0, searches: 2 }); }
console.log(bad ? `${bad} of ${n} failed` : `ALL ${n} PASS`); process.exit(bad ? 1 : 0);
