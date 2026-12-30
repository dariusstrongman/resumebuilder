// matches.mjs (12-30): the first 200 jobs our own ranking gives three invented people near Dallas, as JSON, for measuring the apply forms. Local only.
//   node scripts/job_feed/matches.mjs JOBS.ndjson OUTDIR
import { mkdirSync, writeFileSync } from 'node:fs';
import { database } from './local.mjs';
import { PEOPLE } from './people.mjs';
const [file, out] = process.argv.slice(2), near = (j) => j.state === 'TX' && j.lat && Math.abs(j.lat - 32.9) < .7 && Math.abs(j.lon + 96.8) < .8; mkdirSync(out, { recursive: true });
const d = await database({ jobs: file, only: near, stillOpen: async () => 'unknown' }); await d.on(true); const lead = PEOPLE.pro.resumes[1];
const who = { 'store-manager': [PEOPLE.pro, {}], nurse: [PEOPLE.nurse, {}], warehouse: [{ id: '00000000-0000-4000-8000-000000000009', pro: true, resumes: [{ ...lead, id: '00000000-0000-4000-8000-000000000109' }] }, { title: 'warehouse associate', place: 'Dallas, TX', miles: 25, remote: 'no' }] };
for (const [name, [p, search]] of Object.entries(who)) {
  await d.person(p); await d.ask(p.id, { action: 'save', prefs: { ...p.search, ...search } }); const list = []; let total = 0;
  for (let page = 0; list.length < 200; page++) { let r; do { r = (await d.ask(p.id, { action: 'list', sort: 'best', page })).body; } while (r.checking); total = r.total; for (const j of r.jobs) { const a = await d.rpc('job_feed_job', { p_id: j.id }); list.push({ rank: list.length + 1, title: a.title, company: j.company, place: j.place, match: j.total ? Math.round(100 * j.have / j.total) : 0, have: j.have, asks: j.total, posted: j.posted, link: a.url, system: a.system }); } if (!r.more) break; }
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ made: new Date().toISOString(), search: { ...p.search, ...search }, fit: total, jobs: list.slice(0, 200) }, null, 1)); const c = {}; list.slice(0, 200).forEach((j) => { c[j.system] = (c[j.system] || 0) + 1; }); console.log(name, 'fit', total, 'written', Math.min(200, list.length), JSON.stringify(Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, 8)), 'match of the first 10:', list.slice(0, 10).map((j) => j.match).join(' '));
}
process.exit(0);
