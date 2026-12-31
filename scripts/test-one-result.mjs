// test-one-result.mjs (12-31): one result for everything. The number in the open panel, its kinds, its best three and the list are the same jobs in the same order; more pay never shows more jobs;
// the closest first; an emptied city; the years and the license as facts. Real Postgres (PGlite), invented jobs.      [JOB_FEED_HOME=server] node scripts/test-one-result.mjs      exit 1 on any failure
import { database } from './job_feed/local.mjs';
import { PEOPLE } from './job_feed/people.mjs';
import { firm } from '../supabase/functions/_shared/job-feed/sources.mjs';
import { factsOf } from '../supabase/functions/_shared/job-feed/facts.mjs';
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 500)); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), [a, b]);
const day = (d) => new Date(Date.now() - 6 * 3600000 - d * 86400000).toISOString().slice(0, 10), AT = ['Northgate Home', 'Copper Lane', 'Fern and Field', 'Bright Harbor', 'Juniper Home'];
const job = (id, o) => ({ id, mark: 1, title: 'Store Manager', company: AT[id % 5], city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: null, pay_max: null, pay_unit: null, family: null, system: 'lever', url: 'https://jobs.lever.co/x/' + id, posted: day(id % 12), needs: id % 3 ? 'Lead a retail team. Scheduling. Inventory control. Two years of experience required.' : '', posting: 'x', kind: 'Full time', shift: null, hard: null, ...o });
const PAY = [[56000, 64000, 'year'], [21, 24, 'hour'], [null, null, null], [23, null, 'hour'], [null, 22, 'hour'], [62000, 70000, 'year'], [null, null, null], [58000, null, 'year'], [90000, 130000, 'year'], [4000, 5000, 'month']], pay = (i) => { const [a, b, u] = PAY[i % 10]; return { pay_min: a, pay_max: b, pay_unit: u }; };
const TITLES = ['Store Manager', 'Assistant Store Manager', 'Retail Store Manager', 'Store Manager, Home Goods'];
const JOBS = [...Array.from({ length: 34 }, (_, i) => job(1000 + i, { title: TITLES[i % 4], ...pay(i), remote: i % 7 === 0, lat: 32.79 + (i % 9) * .035 })), ...Array.from({ length: 40 }, (_, i) => job(2000 + i, { title: 'Store Manager', ...pay(i + 3), lat: 33.5 + (i % 8) * .05 })), ...Array.from({ length: 26 }, (_, i) => job(3000 + i, { title: 'Pharmacy Technician', ...pay(i + 1), lat: 32.79 + (i % 6) * .05 })), ...Array.from({ length: 9 }, (_, i) => job(4000 + i, { title: 'Glassblower', ...pay(i), lat: 32.79 + i * .03 }))];
for (const j of JOBS) j.firm = firm(j.company); const by = new Map(JOBS.map((j) => [j.id, j]));
const d = await database({ stillOpen: async () => 'open' }); await d.rpc('job_feed_put', { p: JOBS }); await d.rpc('job_feed_loaded', {}); await d.on(true); const { pro, free } = PEOPLE; await d.person(pro); await d.person(free);
const until = async (who, body) => { for (let i = 0; i < 80; i++) { const r = (await d.ask(who.id, body)).body; if (!r.checking) return r; } }, P = { title: 'store manager', place: 'Dallas, TX', miles: 25, remote: 'also' };
const count = (o, who = pro) => until(who, { action: 'count', best: true, prefs: { ...P, ...o } }), save = (o, who = pro) => d.ask(who.id, { action: 'save', prefs: { ...P, ...o } }), page = (o = {}, who = pro) => until(who, { action: 'list', ...o });
const every = async (o = {}, who = pro) => { const l = []; let r; for (let i = 0; i < 40; i++) { r = await page({ ...o, page: i }, who); l.push(...r.jobs); if (!r.more) break; } return { l, r }; };
const YEAR = { hour: 2080, month: 12, year: 1 }, top = (j) => (j.pay_unit ? (j.pay_max ?? j.pay_min) * YEAR[j.pay_unit] : null), ids = (l) => l.map((j) => j.id);

// ---- the walk through the pay, for one kind of work, for two and for one with few jobs, with and without the jobs that do not say
for (const [name, what] of [['one kind', {}], ['two kinds', { title: undefined, titles: ['store manager', 'pharmacy technician'] }], ['few', { title: 'glassblower' }], ['near only', { remote: 'no' }]]) for (const keep of [true, false]) {
  let was = 1e9; for (const v of [null, 30000, 45000, 50000, 56000, 60000, 64000, 70000, 90000, 106000, 130000, 133000, 180000, 250000, 900000]) {
    const o = { ...what, pay: v, pay_unit: 'year', ...(keep ? {} : { keep_no_pay: false }) }, c = await count(o), say = `${name}, ${v}${keep ? '' : ', pay listed only'}`; await save(o); const { l, r } = await every();
    ok('nothing pays less: ' + say, [...l, ...c.jobs].every((j) => !v || top(j) === null || top(j) >= v), l.filter((j) => top(j) !== null && top(j) < v).map(ids)); if (!keep) ok('all of them say it: ' + say, [...l, ...c.jobs].every((j) => top(j) !== null));
    ok('more pay never shows more: ' + say, c.total <= was, [was, c.total]); was = c.total; same('the number is the list: ' + say, [c.total, l.length, new Set(ids(l)).size], [r.total, r.total, r.total]);
    same('the best three are the first three of the list: ' + say, ids(c.jobs), ids(l).slice(0, 3)); same('with the same match: ' + say, c.jobs.map((j) => [j.pct, j.miles]), l.slice(0, 3).map((j) => [j.pct, j.miles])); same('as many as there are: ' + say, c.jobs.length, Math.min(3, c.total));
    same('how many do not say it: ' + say, c.nopay || 0, v ? l.filter((j) => top(j) === null).length : 0);
    if (v) { const near = l.filter((j) => !j.far).map((j) => top(j) === null), far = l.filter((j) => j.far).map((j) => top(j) === null); for (const m of what.titles ? [near] : [near, far.slice(0, 0)]) ok('those that say it first: ' + say, m.every((x, i) => !i || x || !m[i - 1]), m.map(Number).join('')); }
    if (what.titles) same('the kinds add up: ' + say, c.types.reduce((a, t) => a + t.count, 0), c.total);
    if (v) { const without = await count({ ...what, pay: null }); same('what the pay hides is what comes back: ' + say, (c.back.pay || 0) + (c.back.keep_no_pay || 0), without.total - c.total); }
  }
}
// the same with the newest first
await save({ pay: 60000 }); for (const sort of ['best', 'new']) { const { l } = await every({ sort }), m = l.filter((j) => !j.far).map((j) => top(j) === null); ok('those that say it first, sort ' + sort, m.every((x, i) => !i || x || !m[i - 1]), m.map(Number).join('')); }
// it looks further because there is little, never because of a filter
{ const a = await count({ title: 'glassblower' }), b = await count({ title: 'glassblower', pay: 900000, keep_no_pay: false }); same('a filter alone finds nothing: nothing it is', [a.total, b.total, b.jobs], [9, 0, []]); }

// ---- the closest first
for (const o of [{}, { title: undefined, titles: ['store manager', 'pharmacy technician'] }, { title: 'glassblower' }]) { await save(o); const a = await every(), { l, r } = await every({ sort: 'near' }), m = l.filter((j) => !j.remote).map((j) => j.miles); same('closest: said so ' + JSON.stringify(o), [r.sort, a.r.sorts], ['near', ['best', 'new', 'near']]); ok('closest: the miles only go up ' + JSON.stringify(o), m.length > 5 && m.every((x, i) => !i || x >= m[i - 1]), m); same('closest: the same jobs', ids(l).sort(), ids(a.l).sort()); ok('closest: remote ones after them', l.map((j) => j.remote).every((x, i, y) => !i || x || !y[i - 1])); }
await save({}); { const r = await page({ sort: 'near', where: 'near' }); ok('closest and near you', r.where === 'near' && r.jobs.every((j) => !j.remote) && r.sort === 'near'); } same('a sort nobody knows is the best match', (await page({ sort: 'x' })).sort, 'best');

// ---- the emptied city
for (const [remote, saved] of [['also', true], ['only', true], ['no', false]]) { const o = { place: '', remote }, c = await count(o), s = await save(o); same('no city, ' + remote + ': saved?', [s.body.ok, s.body.why], saved ? [true, undefined] : [false, 'place']); if (saved) { const { l, r } = await every(); ok('no city, ' + remote + ': only remote jobs', l.length > 0 && l.every((j) => j.remote), l.filter((j) => !j.remote).length); same('no city: nothing put in its place', [r.prefs.place, c.total, r.sorts, (await page({ sort: 'near' })).sort], ['', r.total, ['best', 'new'], 'best']); } else same('near me and no city: nothing', [c.total, c.jobs], [0, []]); }
for (const remote of ['also', 'no']) same('a city nobody finds is still said', [(await count({ place: 'Qwertyville, ZZ', remote })).why, (await save({ place: 'Qwertyville, ZZ', remote })).body.why], ['place', 'place']);

// ---- titles from the resume, a free member, nothing written
{ const c = await count({ title: 'glassblower' }); ok('what the resume also fits', Array.isArray(c.also) && c.also.length > 0 && c.also.length < 5, c.also); const w = await count({ title: undefined, titles: ['glassblower', c.also[0]] }); ok('not what is already chosen', !(w.also || []).includes(c.also[0]), w.also); }
{ const plain = await until(pro, { action: 'count', prefs: P }); same('without best: numbers only, as before', [plain.jobs, plain.also, plain.total > 0], [undefined, undefined, true]); }
{ await save({}, free); const none = await count({}, free); same('free: nothing is named before the free jobs of the day', none.jobs, []); const t = await page({}, free), c = await count({}, free), x = await count({ pay: 900000, keep_no_pay: false }, free); ok('free: only the free jobs of today are named', t.jobs.length === 3 && c.jobs.length === 3 && c.jobs.every((j) => ids(t.jobs).includes(j.id)), [ids(t.jobs), ids(c.jobs)]); same('free: only those that fit', [x.total, x.jobs], [0, []]); same('free: the number is whole', c.total, t.total); const g = await count({ title: 'pharmacy technician' }, free); same('free: another search names nobody new', [g.total > 3, g.jobs], [true, []]); }
{ await save({}); const kept = await d.sql('select * from job_feed_prefs order by user_id'), days = await d.sql('select * from job_feed_days order by user_id'); await count({ title: 'pharmacy technician', pay: 30000 }); same('the search on record stays', await d.sql('select * from job_feed_prefs order by user_id'), kept); same('the free day too', await d.sql('select * from job_feed_days order by user_id'), days); }

// ---- years and license, in the posting's own words
for (const [t, y] of [['Two years. 2+ years of retail experience required', '2+ years'], ['3 to 5 years of experience', '3 to 5 years'], ['1 year of experience', '1 year'], ['We have served Dallas for 20 years', ''], ['Must be 18 years old', ''], ['Lead the team.', ''], ['<ul><li>5 yrs experience in a kitchen</li></ul>', '5 years']]) same('years: ' + t, factsOf('Cook', t, null).years, y);
for (const [t, lic, v] of [['An active RN license is required.', ['rn'], 'RN license'], ['RN or LPN license required.', ['rn|lpn'], 'RN license or LPN license'], ['Friendly people wanted.', ['rn'], ''], ['Valid CDL required', ['cdl'], 'CDL'], ['x', null, '']]) same('license: ' + t, factsOf('Nurse Helper', t, { lic }).license, v);
await d.rpc('job_feed_put', { p: [job(9001, { posting: 'You lead the shop. 2+ years of retail experience required.', firm: 'x' })] }); { const r = await until(pro, { action: 'job', id: 9001 }); same('sent with the job', [r.job.years, r.job.license, 'about' in r], ['2+ years', '', true]); }
console.log(bad ? bad + ' of ' + n + ' FAILED' : 'ALL ' + n + ' PASS'); process.exit(bad ? 1 : 0);
