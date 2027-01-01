// test-pay-guess.mjs (12-31): our pay estimate (pay_guess.mjs) on made-up jobs: when there is one, when there is none, and that nobody can take it for the company's pay.
//   node scripts/test-pay-guess.mjs      needs .job-feed (see scripts/job_feed/local.mjs); exit 1 on any failure
import { readFileSync } from 'node:fs';
import { build, guess, guesser, yearly } from '../supabase/functions/_shared/job-feed/pay_guess.mjs';
import { database } from './job_feed/local.mjs';
import { makePay, payTable } from '../server/job-feed/pay.mjs';
let n = 0, bad = 0; const ok = (what, yes, got) => { n++; if (!yes) { bad++; console.log('FAIL', what, JSON.stringify(got)?.slice(0, 300)); } };
const DALLAS = { city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false }, BOISE = { city: 'Boise', state: 'ID', lat: 43.6, lon: -116.2, remote: false };
const many = (title, count, pay, unit, at = DALLAS, more = {}) => Array.from({ length: count }, (_, i) => ({ title, firm: title + i + at.city, family: null, ...at, pay_min: pay(i), pay_max: pay(i), pay_unit: unit, ...more }));
const rows = [...many('Window Washer', 60, (i) => 20 + i % 7, 'hour'), ...many('Kite Designer', 60, (i) => 60000 + i % 9 * 1000, 'year', BOISE), ...many('Odd Jobber', 60, (i) => 12 + i * 2, 'hour'), ...Array.from({ length: 500 }, () => ({ ...many('Lamp Lighter', 1, () => 30, 'hour')[0], firm: 'one' }))], cities = [{ name: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, n: 900 }, { name: 'Boise', state: 'ID', lat: 43.6, lon: -116.2, n: 400 }];
const t = build(rows, cities), none = { family: null, pay_min: null, pay_max: null, pay_unit: null }, w = guess(t, { title: 'Window Washer II - Nights', ...DALLAS, ...none });
ok('near Dallas, by the hour', w && w.place === 'Dallas' && w.unit === 'hour' && w.lo >= 20 && w.hi <= 26 && w.lo < w.hi, w);
ok('by the year', guess(t, { title: 'Kite Designer', ...BOISE, ...none })?.unit === 'year'); ok('another level is another group', guess(t, { title: 'Senior Window Washer', ...DALLAS, ...none }) === null);
ok('pay that differs too much: none', guess(t, { title: 'Odd Jobber', ...DALLAS, ...none }) === null); ok('500 jobs of one company: none', guess(t, { title: 'Lamp Lighter', ...DALLAS, ...none }) === null); ok('unknown work: none', guess(t, { title: 'Moon Farmer', ...DALLAS, ...none }) === null);
ok('wrong units are thrown out', yearly({ pay_min: 45000, pay_max: 45000, pay_unit: 'hour' }) === null && yearly({ pay_min: 20, pay_max: 20, pay_unit: 'year' }) === null && yearly({ pay_min: 20, pay_max: 60, pay_unit: 'hour' }) === null);
ok('a listed pay always wins', guesser(t)({ title: 'Window Washer', ...DALLAS, ...none, pay_min: 9, pay_unit: 'hour' }) === undefined); const wordy = guesser(t, many('Window Washer', 3, () => 45000, 'year'))({ title: 'Window Washer', ...DALLAS, ...none });
ok('speaks the unit of the listed jobs beside it', wordy.unit === 'year' && wordy.min >= 40000 && wordy.min % 1000 === 0 && wordy.from === 'near Dallas', wordy); ok('no table: nothing', guesser(null)({ title: 'Window Washer', ...DALLAS, ...none }) === undefined);

// through the server's own code: shown, and never the company's pay
const d = await database({ pay: t }), me = '00000000-0000-4000-8000-0000000000aa', put = (id, more) => ({ id, mark: 1, title: 'Window Washer', company: 'Firm ' + id, firm: 'firm' + id, ...DALLAS, pay_min: null, pay_max: null, pay_unit: null, family: null, system: 'lever', url: 'https://jobs.example.com/' + id, posted: new Date().toISOString().slice(0, 10), needs: 'Requirements\nLadders', posting: 'Made up', kind: null, shift: null, ...more });
await d.rpc('job_feed_put', { p: [...Array.from({ length: 6 }, (_, i) => put(i + 1, { pay_min: 21, pay_max: 24, pay_unit: 'hour' })), put(7), put(8, { pay_min: 15, pay_max: 16, pay_unit: 'hour' })] }); await d.rpc('job_feed_loaded', {}); await d.on(true); await d.person({ id: me, pro: true });
const list = async (pay) => { await d.ask(me, { action: 'save', prefs: { title: 'window washer', place: 'Dallas, TX', miles: 25, remote: 'no', pay, pay_unit: 'hour' } }); return (await d.ask(me, { action: 'list' })).body; }, a = await list(null), seven = a.jobs?.find((j) => j.id === 7);
ok('in the list as est, the pay fields stay empty', seven?.est?.unit === 'hour' && seven.pay_min === null && seven.pay_unit === null, seven || a); ok('no est beside a listed pay', a.jobs?.filter((j) => j.pay_unit).every((j) => !j.est));
const one = (await d.ask(me, { action: 'job', id: 7 })).body.job; ok('the same in the job', JSON.stringify(one?.est) === JSON.stringify(seven?.est) && one.pay_unit === null, one);
const high = await list(40), low = await list(18); ok('the lowest pay never hides a job for our estimate', high.jobs?.some((j) => j.id === 7) && low.jobs?.some((j) => j.id === 7) && !low.jobs.some((j) => j.id === 8), [high.jobs?.map((j) => j.id), low.jobs?.map((j) => j.id)]);
for (const f of ['server/job-feed/inside.mjs', 'assets/apply.js', 'assets/autopilot-page.js', 'assets/jobs-page.js', 'migrations/job_feed.sql']) ok('nothing else reads est: ' + f, !/\.est\b|pay_guess/.test(readFileSync(new URL('../' + f, import.meta.url), 'utf8')));
// the daily step on a real (small) database: too few jobs to prove itself, so it stores no table; then a full one
const said = [], small = await makePay(d.db, (x) => said.push(x)); ok('too little to test: no estimates that day', small.ok === false && (await payTable(d.db)) === null && /TOO FEW/.test(said[0]), said);
await d.db.query('alter table job_feed_jobs disable trigger all'); for (let k = 0; k < 12; k++) await d.rpc('job_feed_put', { p: Array.from({ length: 100 }, (_, i) => put(1000 + k * 100 + i, { title: ['Window Washer', 'Kite Designer', 'Lamp Maker'][i % 3], pay_min: 20 + i % 4, pay_max: 21 + i % 4, pay_unit: 'hour' })) });
const full = await makePay(d.db, (x) => said.push(x)), back = await payTable(d.db); ok('a full day: the table is there and answers', full.ok && guess(back, { title: 'Window Washer', ...DALLAS, ...none })?.unit === 'hour', said);
await d.close(); console.log(`${n - bad} of ${n} good`); process.exit(bad ? 1 : 0);
