// test-job-feed.mjs (12-30): the rules of "Jobs for you" without a browser: the search, the free limit, row rules, copies, places, the open check.
// Real Postgres (PGlite), invented jobs, no network.   node scripts/test-job-feed.mjs      exit 1 on any failure
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { sync } from './job_feed/3_send.mjs';
import { at, check, database } from './job_feed/local.mjs';
import { PEOPLE } from './job_feed/people.mjs';
import { firm, fromStapply, linesOf, needsOf, placeOf } from '../supabase/functions/_shared/job-feed/sources.mjs';
import { family, families } from '../supabase/functions/_shared/job-feed/family.mjs';
import { stillOpen } from '../supabase/functions/_shared/job-feed/open.mjs';
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 300)); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });
const { read, known } = globalThis.ATSPosting, towns = new Map(readFileSync(at('supabase/seed/us_places.csv'), 'utf8').split('\n').slice(1).filter(Boolean).map((l) => { const [a, s, x, y] = l.split(','); return [a.toLowerCase() + '|' + s, [/^\d/.test(a) ? '' : a, +x, +y]]; }));

// ---- one shape
const BODY = '**About us**\nWe are a fun company with great dental and 401(k).\n\n**Requirements:**\n* 2 years of retail experience\n* Cash handling and inventory management\n* Microsoft Excel\n* Visual merchandising\n* Valid driver\'s license\n\n**Benefits**\n* Dental and vision insurance\n* Employee discount\n\nEqual opportunity employer. Salesforce runs our payroll.';
const raw = (more) => ({ global_id: 'x:1', title: 'Store Manager', company: 'Harbor & Pine', ats_type: 'lever', location: 'Dallas, TX, US', is_remote: false, salary_min: 24, salary_max: 20, salary_currency: 'USD', salary_period: 'HOUR', posted: '2026-12-20T00:00:00Z', apply_url: 'https://jobs.example.com/1', body: BODY, ...more });
const one = (more) => fromStapply(raw(more), { towns, read, known, now: Date.parse('2026-12-30') }), a = one();
same('shape', [a.city, a.state, a.pay_min, a.pay_max, a.pay_unit, a.family, a.posted], ['Dallas', 'TX', 20, 24, 'hour', 'store-manager', '2026-12-20']);
ok('only requirement lines are kept', /Cash handling/.test(a.lines) && !/dental|401|fun company|Salesforce|discount/i.test(a.lines), a.lines);
same('our own short list', a.needs.split('\n'), ['Requirements', '\u2022 2 years of retail experience', "\u2022 Valid driver's license", '\u2022 Cash handling', '\u2022 inventory management', '\u2022 Microsoft Excel', '\u2022 Visual merchandising']);
ok('and the check counts exactly that list', (() => { const r = check(a.needs, 'nothing here at all, really nothing'); return r.skills.length + r.conds.length === 6; })());
ok('the same number every day', a.id === one().id && a.mark === one().mark && Number.isSafeInteger(a.id) && a.mark !== one({ title: 'Store Lead' }).mark);
for (const [name, more] of [['no place', { location: 'Somewhere' }], ['http only junk link', { apply_url: 'javascript:alert(1)', url: '' }], ['LinkedIn link', { apply_url: 'https://www.linkedin.com/jobs/1', url: '' }], ['deadline passed', { deadline: '2026-12-01T00:00:00Z' }], ['no company', { company: ' ' }]]) same(name + ' is dropped', one(more), null);
same('a typing mistake is not pay', [one({ salary_min: 2, salary_max: 3 }).pay_unit, one({ salary_currency: 'CAD' }).pay_unit, one({ posted: '2030-01-01T00:00:00Z' }).posted], [null, null, null]);
same('one company, two spellings', [firm('Advance Auto Parts, Inc'), firm('The Home Depot'), firm('ACME Co., LLC')], [firm('Advance Auto Parts'), firm('Home Depot'), firm('Acme')]);
ok('copies share a key', one().keys[1] === one({ global_id: 'x:2', company: 'Harbor and Pine, Inc.' }).keys[1]);
for (const [t, city, st] of [['TX - Dallas', 'Dallas', 'TX'], ['US-VA-Dahlgren', 'Dahlgren', 'VA'], ['New York, New York, United States', 'New York', 'NY'], ['Washington, District of Columbia', 'Washington', 'DC'], ['Troy, OH, US, 45373', 'Troy', 'OH'], ['United States', '', '']]) same('place ' + t, [placeOf(t, towns).city, placeOf(t, towns).state], [city, st]);
for (const [t, b, f] of [['Customer Service Representative', 'Take phone orders, make pizza, count the register', 'retail-associate'], ['Customer Service Representative', 'Answer inbound calls in our call center', 'customer-service'], ['Assistant Store Manager', '', 'store-manager'], ['Order Selector - Nights', '', 'warehouse-worker'], ['Warehouse Software Engineer', '', 'software-engineer'], ['Forklift Mechanic', '', null], ['RN - ICU', '', 'registered-nurse'], ['Office Manager', '', 'office-manager'], ['Assistant Manager', '', null], ['Director of Nursing', '', null]]) same('kind of work: ' + t, family(t, b), f);
same('two titles typed', families('store manager, rn'), ['store-manager', 'registered-nurse']);
ok('the word constructor does not stop the check', check('Requirements\nconstructor of steel frames, Excel', 'Excel').skills.length > 0);
same('an empty posting', [linesOf('', read), needsOf('', read, known)], ['', '']);

// ---- the search and the limit, in the real SQL
const d = await database(), { pro, free, new: fresh } = PEOPLE, job = (i, more) => ({ id: i, mark: i, title: 'Store Manager', company: 'Firm ' + i, city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: null, pay_max: null, pay_unit: null, family: 'store-manager', system: 'lever', url: 'https://jobs.example.com/' + i, posted: '2026-12-' + String(10 + i).padStart(2, '0'), needs: 'Requirements\nCash handling, inventory management, Microsoft Excel and Spanish', ...more });
await d.rpc('job_feed_put', { p: [...Array.from({ length: 8 }, (_, i) => job(i + 1)), job(9, { city: 'Austin', lat: 30.3, lon: -97.75 }), job(10, { title: 'Retail Lead', family: 'retail-supervisor' }), job(11, { remote: true, lat: null, lon: null, city: '', state: '' }), job(12, { pay_min: 12, pay_max: 13, pay_unit: 'hour' }), job(13, { pay_min: 60000, pay_max: 70000, pay_unit: 'year' }), job(14, { title: 'Shop Manager' }), job(15, { needs: 'Requirements\nCDL A, welding, forklift, Java and Python' }), job(16, { needs: '' })] });
await d.person(pro); await d.person(free); await d.person(fresh);
same('off by default: no answer but "off"', [(await d.ask(pro.id, { action: 'status' })).body, (await d.ask(pro.id, { action: 'list' })).status], [{ ok: true, on: false }, 403]);
await d.on(true);
same('nothing set yet: the form, filled from the profile', [(await d.ask(fresh.id, { action: 'list' })).body.need, (await d.ask(fresh.id, { action: 'list' })).body.start.title], ['search', 'store manager']);
const save = (p, more) => d.ask(p.id, { action: 'save', prefs: { ...p.search, ...more } }), list = async (p) => { for (;;) { const r = (await d.ask(p.id, { action: 'list' })).body; if (!r.checking) return r; } };
for (const [more, why] of [[{ title: ' ' }, 'title'], [{ place: 'Nowhereville' }, 'place'], [{ place: '' }, 'place'], [{ pay: -5 }, 'pay'], [{ pay: 'x' }, 'pay']]) same('refused: ' + JSON.stringify(more), (await save(pro, more)).body.why, why);
await save(pro); let l = await list(pro);
same('Pro: all that fit, newest first', l.jobs.map((j) => j.id), [16, 15, 14, 13, 12, 8, 7, 6, 5, 4, 3, 2, 1]); same('and the count agrees', [l.total, l.more], [13, 0]);
ok('no employer text in the list', !JSON.stringify(l).includes('Requirements') && !('needs' in l.jobs[0]) && !('url' in l.jobs[0]));
ok('counts come from the same check the page uses', l.jobs.find((j) => j.id === 1).total === check(job(1).needs, 'x').skills.length && l.jobs.find((j) => j.id === 1).have === 4, l.jobs.at(-1));
await save(pro, { remote: 'also' }); same('remote too', (await list(pro)).total, 14); await save(pro, { remote: 'only', place: '' }); same('remote only, without a place', (await list(pro)).jobs.map((j) => j.id), [11]);
await save(pro, { pay: 50000 }); same('lowest pay hides the 13-dollar job, never one without pay', (await list(pro)).jobs.some((j) => j.id === 12) + ' ' + (await list(pro)).total, 'false 12');
await save(pro, { place: '78701' }); same('by ZIP code', (await list(pro)).jobs.map((j) => j.id), [9]);
await save(free); l = await list(free); const day1 = l.jobs.map((j) => j.id).sort();
same('free: three in full, and the true number of the others', [l.jobs.length, l.more, l.total], [3, 10, 13]); ok('free gets good matches, not only the newest', !day1.includes(15) && !day1.includes(16), day1);
const other = [1, 2, 3, 4, 5, 6, 7, 8].find((i) => !day1.includes(i)); for (const action of ['job', 'check', 'needs']) same('free cannot open another job by its number: ' + action, (await d.ask(free.id, { action, id: other, resume: free.resumes[0].id })).body, { ok: false, why: 'limit' });
same('asking again gives the same three', (await list(free)).jobs.map((j) => j.id).sort(), day1);
await save(free, { place: 'Austin, TX' }); l = await list(free); ok('another search does not reset the three', l.jobs.length === 3 && l.jobs.every((j) => j.other) && l.more === 1, l); await save(free);
const two = await Promise.all([list(free), list(free)]); ok('two tabs at once: still three', two.every((x) => x.jobs.length === 3 && x.jobs.map((j) => j.id).sort().join() === day1.join()));
let asked = 0; const open = (v) => ({ stillOpen: async () => { asked++; return v; } });
let one1 = (await d.ask(free.id, { action: 'job', id: day1[0] }, open('open'))).body; ok('one job: matched words, link, its state, no employer text', one1.job.state === 'open' && one1.matches[0].have.length === 4 && one1.job.url.startsWith('https://') && !JSON.stringify(one1).includes('Requirements'), one1);
await d.ask(free.id, { action: 'job', id: day1[0] }, open('open')); same('the employer page is asked once in 6 hours', asked, 1);
one1 = (await d.ask(free.id, { action: 'job', id: day1[1] }, open('closed'))).body; l = await list(free); ok('a closed job makes room for another one', one1.job.state === 'closed' && l.jobs.length === 3 && !l.jobs.some((j) => j.id === day1[1]) && l.total === 12, l);
one1 = (await d.ask(free.id, { action: 'job', id: day1[2] }, open('unknown'))).body; same('not sure is not closed', one1.job.state, 'unknown');
same('another person\'s resume is not used', (await d.ask(free.id, { action: 'check', id: day1[0], resume: pro.resumes[0].id })).body.why, 'resume');
ok('requirement lines only on request', /Cash handling/.test((await d.ask(free.id, { action: 'needs', id: day1[0] })).body.lines));
await save(free, { title: '"; drop table job_feed_jobs; --, store manager' }); ok('a search is only words', (await list(free)).total > 0);
for (const b of [null, {}, { action: 'x' }, { action: 'job', id: 'a' }, { action: 'job', id: 1e300 }, { action: 'places', q: 5 }]) ok('odd request ' + JSON.stringify(b), [200, 400].includes((await d.ask(pro.id, b)).status));
for (const role of ['anon', 'authenticated']) for (const q of ['select * from job_feed_jobs', 'select * from job_feed_prefs', "update job_feed_settings set enabled = true", `select job_feed_take('${free.id}', '{1}', 99)`, `select job_feed_pool('${free.id}', 9)`]) { await d.db.exec('set role ' + role); let e = ''; try { await d.db.query(q); } catch (x) { e = x.message; } await d.db.exec('reset role'); ok(role + ' may not: ' + q.slice(0, 40), /permission denied/.test(e), e); }
same('the daily load: changed rows and dropped rows', [await d.rpc('job_feed_put', { p: [job(1, { title: 'Store Director', mark: 99 })] }), (await d.rpc('job_feed_marks', { p_after: 0, p_max: 2 }))[0], await d.rpc('job_feed_drop', { p_ids: [1, 2] })], [1, [1, 99], 2]);
{ // the daily load: only what changed is sent, and a broken day changes nothing
  const file = at('.job-feed/test-send.ndjson'), day = (rows) => writeFileSync(file, rows.map((j) => JSON.stringify(j)).join('\n') + '\n'), sent = [], send = async (b) => { sent.push(b.do); return b.do === 'marks' ? d.rpc('job_feed_marks', { p_after: b.after, p_max: 700 }) : b.do === 'put' ? d.rpc('job_feed_put', { p: b.jobs }) : b.do === 'drop' ? d.rpc('job_feed_drop', { p_ids: b.ids }) : d.rpc('job_feed_loaded', {}); }, quiet = { log() {} };
  const many = Array.from({ length: 1500 }, (_, i) => job(i + 1, { size: 9, posted: '2026-12-01' })); day(many); await sync(file, send, quiet);
  same('first day, then the same day again', [(await d.sql('select count(*)::int n from job_feed_jobs'))[0].n, await sync(file, send, quiet)], [1500, { today: 1500, changed: 0, removed: 0 }]);
  day([...many.slice(10), job(5001, { posted: null })].map((j) => (j.id === 20 ? { ...j, mark: 777, title: 'New title' } : j))); same('one new, one changed, ten gone', await sync(file, send, quiet), { today: 1491, changed: 2, removed: 10 });
  day(many.slice(0, 500)); let e = ''; sent.length = 0; try { await sync(file, send, quiet); } catch (x) { e = x.message; } ok('a third of yesterday: stop, nothing is touched', /^STOP/.test(e) && !sent.some((x) => x !== 'marks') && (await d.sql('select count(*)::int n from job_feed_jobs'))[0].n === 1491, [e, sent]); unlinkSync(file);
}
await d.close();

// ---- still open? answers from invented pages
const page = (status, body = '', headers = {}) => new Response(status === 204 || (status > 300 && status < 400) ? null : body, { status, headers }), web = (answers) => async (u) => { const x = answers[String(u)]; if (!x) throw new Error('no page ' + u); return x(); }, long = 'Night Baker. ' + 'We need a person who can do this work every day. '.repeat(20);
for (const [name, url, answers, want] of [
  ['greenhouse open', 'https://boards.greenhouse.io/acme/jobs/12', { 'https://boards-api.greenhouse.io/v1/boards/acme/jobs/12': () => page(200, '{}') }, 'open'], ['greenhouse gone', 'https://job-boards.greenhouse.io/acme/jobs/12', { 'https://boards-api.greenhouse.io/v1/boards/acme/jobs/12': () => page(404) }, 'closed'],
  ['a plain page', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(200, '<p>' + long) }, 'open'], ['a page that says so', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(200, '<p>This job is no longer available.</p>') }, 'closed'],
  ['410', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(410) }, 'closed'], ['busy', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(503) }, 'unknown'], ['refuses programs', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(403) }, 'unknown'], ['down', 'https://jobs.example.com/a', {}, 'unknown'],
  ['moved, then open', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(302, '', { location: '/b' }), 'https://jobs.example.com/b': () => page(200, long) }, 'open'], ['moved inside a network', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(302, '', { location: 'http://169.254.169.254/x' }) }, 'unknown'],
  ['a page about something else', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(200, 'All our open jobs. '.repeat(40)) }, 'unknown'], ['drawn by script', 'https://jobs.example.com/a', { 'https://jobs.example.com/a': () => page(200, '<div id=app></div>') }, 'unknown'], ['an address, not a name', 'https://10.0.0.1/a', {}, 'unknown']]) same('open check: ' + name, await stillOpen(url, 'Night Baker', web(answers)), want);
console.log(bad ? bad + ' of ' + n + ' failed' : 'ALL ' + n + ' PASS'); process.exit(bad ? 1 : 0);
