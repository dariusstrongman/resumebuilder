// test-closest.mjs (12-31): a search that nothing fits shows the closest jobs, says so, and never offers an odd title. Real Postgres (PGlite), invented jobs.
//   node scripts/test-closest.mjs      exit 1 on any failure
import { database } from './job_feed/local.mjs';
import { PEOPLE } from './job_feed/people.mjs';
import { find } from '../supabase/functions/_shared/job-feed/find.mjs';
import { firm, townLike } from '../supabase/functions/_shared/job-feed/sources.mjs';
import { like } from '../supabase/functions/_shared/job-feed/say.mjs';
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 500)); } };
const { free, pro } = PEOPLE, job = (id, title, family, o = {}) => ({ id, mark: 1, title, company: 'Quillmark ' + id, city: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77, remote: false, pay_min: 55000, pay_max: 65000, pay_unit: 'year', family, system: 'lever', url: 'https://jobs.example.com/' + id, posted: new Date(Date.now() - 86400000).toISOString().slice(0, 10), needs: 'Two years of work like this.', posting: 'A made-up posting.', ...o });
const JOBS = [...Array.from({ length: 30 }, (_, i) => job(100 + i, 'Store Manager', 'store-manager')), ...Array.from({ length: 3 }, (_, i) => job(200 + i, 'Zookeeper', null, { city: 'Seattle', state: 'WA', lat: 47.6, lon: -122.3 })), ...Array.from({ length: 4 }, (_, i) => job(300 + i, 'Data Analyst', 'data-analyst', { remote: true, city: '', state: '', lat: null, lon: null }))];
for (const j of JOBS) j.firm = firm(j.company);
const d = await database({ stillOpen: async () => 'open' }); await d.rpc('job_feed_put', { p: JOBS }); await d.rpc('job_feed_loaded', {}); await d.on(true); for (const p of [free, pro]) await d.person(p);
for (const p of [free, pro]) {
  const look = async (title, more = {}) => { await d.sql('delete from job_feed_days where user_id = $1', [p.id]); const s = await d.ask(p.id, { action: 'save', prefs: { title, place: 'Dallas, TX', miles: 25, remote: 'also', ...more } }); if (!s.body.ok) return s.body; let r; for (let i = 0; i < 60; i++) { r = (await d.ask(p.id, { action: 'list' })).body; if (!r.checking) break; } return r; }, who = p === free ? 'free' : 'pro';
  let r = await look('store manager'); ok(who + ' a search that fits is as before', r.total === 30 && !r.closest, [r.total, r.closest]);
  r = await look('zookeeper'); ok(who + ' the same work, farther', r.closest === 'work' && r.total === 3 && r.jobs.every((j) => j.title === 'Zookeeper') && r.note === 'We have no jobs for "zookeeper" near Dallas, TX today. These are farther away.', [r.closest, r.total, r.note]);
  r = await look('purchaser'); ok(who + ' other work near them', r.closest === 'place' && r.total === 20 && r.jobs.length > 0 && /no jobs for "purchaser" today\. These are other jobs near Dallas, TX/.test(r.note), [r.closest, r.total, r.note]); ok(who + ' good titles to tap', r.offer?.length > 0 && r.offer.every((t) => /^[A-Z]/.test(t) && !/wm|merchand/i.test(t)), r.offer);
  r = await look('purchaser', { remote: 'only' }); ok(who + ' only remote stays remote', r.closest === 'place' && r.total === 4 && r.jobs.every((j) => j.remote), [r.closest, r.total]);
  r = await look('store manager', { pay: 900000, pay_unit: 'year' }); ok(who + ' pay nobody lists', r.closest === 'work' && r.total === 30 && r.note === 'We have no jobs for "store manager" that pay $900,000 a year today. These pay less.', [r.closest, r.total, r.note]);
  r = await look('zookeeper', { remote: 'only' }); ok(who + ' says that they are in person', r.closest === 'work' && r.note === 'We have no remote jobs for "zookeeper" today. These are in person, the nearest first.', [r.closest, r.note]);
  r = await look('data analyst', { remote: 'no' }); ok(who + ' says that they are remote', r.closest === 'work' && r.note === 'We have no jobs for "data analyst" near Dallas, TX today. These are remote.', [r.closest, r.note]);
  r = await look('kennel assistant'); ok(who + ' another word for the work is no slip', !/We read/.test(r.note || ''), r.note);
  r = await look('store manager', { place: 'Dalas, TX' }); ok(who + ' a town typed with a slip', r.prefs?.place === 'Dallas, TX' && r.total === 30, [r.prefs, r.total, r.why]); r = await look('store manager', { place: 'Qqqqville' }); ok(who + ' no town is guessed', r.why === 'place', r);
  r = await look('purchaser, zookeeper'); ok(who + ' two kinds of work', r.closest === 'work' && !r.types && r.jobs.length > 0, [r.closest, r.types, r.total]);
}
for (const t of ['purchaser', 'buyer', 'florist', 'zookeeper', 'merchandiser', 'nurse', 'acountant']) ok('no shop, town or heading for ' + t, !like(t, 5).some((x) => /\b(?:wm|nabisco|reset|florida)\b|ers$|trist$/.test(x)), like(t, 5));
for (const [t, want] of [['cop', 'police officer'], ['bouncer', 'security guard'], ['lunch lady', 'cafeteria worker'], ['garbage man', 'sanitation worker'], ['babysitter', 'nanny'], ['uber', 'delivery driver'], ['farmer', 'farm worker'], ['nurce', 'nurse'], ['electrition', 'electrician'], ['beekeeper', 'beekeeper'], ['astronaut', 'astronaut'], ['marine biologist', 'marine biologist']]) ok('read: ' + t, find(t).titles.join() === want, find(t).titles);
for (const [t, want] of [['Dalas, TX', 'Dallas, TX'], ['pheonix az', 'Phoenix, AZ'], ['san fransisco', 'San Francisco, CA'], ['Chigaco', 'Chicago, IL'], ['Toronto', ''], ['London', ''], ['asdfgh', ''], ['Texas', '']]) ok('town: ' + t, townLike(t) === want, townLike(t));
console.log(`${n - bad}/${n}`); process.exit(bad ? 1 : 0);
