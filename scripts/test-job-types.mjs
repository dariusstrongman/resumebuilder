// test-job-types.mjs (12-30): several kinds of work in one search, each its own tag. Real Postgres (PGlite), invented jobs.
//   [JOB_FEED_HOME=server] node scripts/test-job-types.mjs      exit 1 on any failure
import { database } from './job_feed/local.mjs';
import { PEOPLE } from './job_feed/people.mjs';
import { firm } from '../supabase/functions/_shared/job-feed/sources.mjs';
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 500)); } }, same = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), { got: a, want: b });
const day = (d) => new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
const job = (id, title, o = {}) => ({ id, mark: 1, title, company: 'Firm ' + id, city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: null, pay_max: null, pay_unit: null, family: '', system: '', url: 'https://jobs.example.com/' + id, posted: day(id % 9), needs: 'Requirements\nCash handling\nScheduling', posting: 'x', ...o });
const FAR = { city: '', state: '', lat: null, lon: null, remote: true }, many = (from, k, title, o) => Array.from({ length: k }, (_, i) => job(from + i, title, o));
const JOBS = [...many(1000, 90, 'Store Manager', { family: 'store-manager' }), ...many(1200, 30, 'Store Manager', { family: 'store-manager', ...FAR }), ...many(2000, 7, 'Data Center Technician'), ...many(3000, 12, 'Accountant', { family: 'accountant' }), ...many(3100, 5, 'Accountant', { family: 'accountant', ...FAR }), ...many(3200, 6, 'Senior Accountant', { family: 'accountant' })];
for (const j of JOBS) j.firm = firm(j.company);
const d = await database({ stillOpen: async () => 'open' }); await d.rpc('job_feed_put', { p: JOBS }); await d.rpc('job_feed_loaded', {}); await d.on(true);
const { pro, free } = PEOPLE, P = { place: 'Dallas, TX', miles: 25, remote: 'also' }, THREE = ['Store manager', 'Data center technician', 'Accountant'];
const save = (p, o) => d.ask(p.id, { action: 'save', prefs: { ...P, ...o } }), reset = async (p) => { await d.sql('delete from job_feed_days where user_id = $1', [p.id]); };
const list = async (p, o = {}) => { let r; for (let i = 0; i < 60; i++) { r = (await d.ask(p.id, { action: 'list', ...o })).body; if (!r.checking) return r; } throw new Error('never ready'); };
const every = async (p, o) => { const jobs = []; let r; for (let page = 0; page < 12; page++) { r = await list(p, { ...o, page }); jobs.push(...r.jobs); if (!r.more) break; } return { jobs, r }; };
const kindOf = (id) => (id < 2000 ? 0 : id < 3000 ? 1 : 2), adds = (r) => ['all', 'near', 'remote'].every((k) => r.types.reduce((s, t) => s + t.counts[k], 0) === r.counts[k]) && r.types.every((t) => t.counts.all === t.counts.near + t.counts.remote);
await d.person(pro); await d.person(free);

{ const s = await save(pro, { titles: THREE }); ok('three titles are kept', s.status === 200 || s.body.ok, s); const { jobs, r } = await every(pro, {});
  same('three tags in the order typed', r.types.map((t) => t.key + t.title), ['0Store manager', '1Data center technician', '2Accountant']); same('the titles come back for the form', r.prefs.titles, THREE);
  same('counts of each', r.types.map((t) => [t.counts.all, t.counts.near, t.counts.remote]), [[120, 90, 30], [7, 7, 0], [23, 18, 5]]); ok('they add up to the whole', adds(r) && r.counts.all === 150, r.counts);
  ok('every job once, over all pages', jobs.length === 150 && new Set(jobs.map((j) => j.id)).size === 150, jobs.length); ok('each job says its kind', jobs.every((j) => j.type === kindOf(j.id)), jobs.filter((j) => j.type !== kindOf(j.id)).slice(0, 3));
  same('in All the kinds take turns', jobs.slice(0, 9).map((j) => j.type), [0, 1, 2, 0, 1, 2, 0, 1, 2]);
  for (const type of [0, 1, 2]) for (const where of ['all', 'near', 'remote']) { const e = await every(pro, { type, where }), want = r.types[type].counts[where]; ok(`kind ${type}, ${where}: the count is the list`, e.jobs.length === want && e.r.total === want && e.r.type === type && e.r.where === where && e.jobs.every((j) => j.type === type && (where === 'all' || j.remote === (where === 'remote'))), [e.jobs.length, want, e.r.where, e.r.type]); same(`kind ${type}, ${where}: the tags do not change`, e.r.types, r.types); }
  for (const type of [9, -1, 1.5, '1', null]) { const e = await list(pro, { type }); ok('an unknown kind is all of them: ' + type, e.total === 150 && e.type === undefined, [e.total, e.type]); }
  for (const where of ['near', 'remote']) { const e = await every(pro, { where }); ok('All kinds, ' + where, e.jobs.length === r.counts[where] && e.r.total === r.counts[where], [e.jobs.length, r.counts]); }
  const nw = await every(pro, { sort: 'new' }), days = nw.jobs.map((j) => j.posted); ok('newest: every job once', new Set(nw.jobs.map((j) => j.id)).size === 150, nw.jobs.length); }

{ const total = async (o) => { const s = await save(pro, o); const r = await list(pro); return [s.body.ok !== false, r.total, r.types && r.types.map((t) => t.title)]; }, want = await total({ titles: THREE });
  for (const [name, title] of [['commas', 'store manager, data center technician, accountant'], ['slashes', 'store manager/data center technician / accountant'], ['semicolons', 'store manager; data center technician; accountant'], ['new lines', 'store manager\ndata center technician\naccountant'], ['or', 'store manager or data center technician or accountant'], ['slips', 'stoer manager/ data cemter technican/ acountant']]) same('typed with ' + name, await total({ title }), want);
  same('a comma inside a tag parts it', (await total({ titles: ['Store manager, accountant'] }))[2], ['Store manager', 'Accountant']); const SEVEN = [...THREE, 'Nurse', 'Welder', 'Cook', 'Driver'], no = await save(pro, { titles: SEVEN }); same('seven tags are refused, and it says why', [no.status, no.body.why], [400, 'titles']);
  await save(pro, { title: SEVEN.join(', ') }); { const r = await list(pro); ok('seven typed in a row: six, and the page says which is left out', r.types.length === 6 && /6 kinds of work at a time\. Left out: driver\./i.test(r.note), r.note); } same('a tag that is too long is refused', (await save(pro, { titles: ['Accountant', 'a'.repeat(61)] })).status, 400);
  const one = await save(pro, { titles: ['Accountant'] }), r = await list(pro); ok('one kind: no tags, as before', !r.types && r.total === 23 && r.jobs.every((j) => j.type === undefined), [r.types, r.total]); same('one title comes back', r.prefs.titles.length, 1);
  for (const titles of [[], [''], [3], ['Cook', 3], ['  ', null]]) ok('nothing usable is refused: ' + JSON.stringify(titles), (await save(pro, { titles })).status === 400); }

{ await save(pro, { titles: ['Junior accountant', 'Store manager'] }); const e = await every(pro, { type: 0 }), at = e.jobs.map((j) => /^Senior/.test(j.title)); ok('the level belongs to its own kind: senior accountants last', at.indexOf(true) === -1 || at.lastIndexOf(false) < at.indexOf(true), at.map(Number).join('')); }

{ await save(free, { titles: THREE }); await reset(free); const r = await list(free); same('a free day has one of each kind', r.jobs.map((j) => j.type).sort(), [0, 1, 2]); const ids = new Set(r.jobs.map((j) => j.id)); ok('counts add up for a free member too', adds(r), r.types);
  for (const type of [undefined, 0, 1, 2]) for (const where of ['all', 'near', 'remote']) for (const j of (await list(free, { type, where, page: 1 })).jobs) ids.add(j.id); same('no tag shows a free member more than 3', ids.size, 3); same('a kind shows its own one', (await list(free, { type: 1 })).jobs.map((j) => j.type), [1]); }

// running applications named by the page, and one order over the pages at any time of day
{ await save(pro, { titles: THREE }); const all = (await every(pro, {})).jobs.map((j) => j.id), not = [2001, 3003, 1005], { jobs, r } = await every(pro, { not }); ok('named by the page: out of the list, its kind and every count', jobs.length === 147 && !jobs.some((j) => not.includes(j.id)) && adds(r) && r.types.map((t) => t.counts.all).join() === '119,6,22' && r.total === 147, [jobs.length, r.types]);
  const Real = Date; let clock = 0, moved = 0; globalThis.Date = class extends Real { constructor(...a) { a.length ? super(...a) : super(clock); } static now() { return clock++; } };
  for (let k = 0; k < 10; k++) { const ids = []; for (let page = 0, r = { more: 1 }; r.more; page++) { clock = Real.UTC(2027, k % 2 ? 0 : 1, k % 2 ? 31 : 3, 23, 59, 59, 985) + page * 6 + k; r = await list(pro, { page }); ids.push(...r.jobs.map((j) => j.id)); } if (JSON.stringify(ids) !== JSON.stringify(all)) moved++; } globalThis.Date = Real; same('10 walks over a midnight: the same order every time', moved, 0); }
{ const { find } = await import('../supabase/functions/_shared/job-feed/find.mjs'), f = find('zinc plater, ai engineer'); ok('a title read as another is looked for as typed too, with several titles', /zinc plater/.test(f.words) && /zinc plater/.test(f.types[0].words) && !/zinc plater/.test(f.types[1].words), [f.words, f.types]); }
{ const s = await d.rpc('job_feed_pool', { p_user: pro.id, p_max: 400 }); ok('the way back: old code reads a search with tags', s.total === s.counts.all && s.total > 0, s.total); }
console.log(bad ? bad + ' of ' + n + ' failed' : 'ALL ' + n + ' PASS'); process.exit(bad ? 1 : 0);
