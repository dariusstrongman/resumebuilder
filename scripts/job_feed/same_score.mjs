// same_score.mjs (12-30): how often does same.mjs find the right job, miss it, or name a wrong one? Pairs are made from the real list: a job is dressed up the
// way job boards show it (other company spelling, shorter title, reflowed and cut text, added board text). In half of them the real job is taken out of the
// list first: then every "found" is a wrong one.   node scripts/job_feed/same_score.mjs FILE.ndjson [pairs] [seed]
import { createReadStream } from 'node:fs'; import { createInterface } from 'node:readline';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs'; import { sameJob } from '../../supabase/functions/_shared/job-feed/same.mjs';
const [file, N = 1500, seed = 5] = process.argv.slice(2), by = new Map(), all = []; let s = +seed; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(rnd() * a.length)];
for await (const l of createInterface({ input: createReadStream(file) })) { const j = JSON.parse(l); if (j.state !== 'TX') continue; j.posting = j.posting.slice(0, 9000); const k = firm(j.company).slice(0, 6); if (!by.has(k)) by.set(k, []); by.get(k).push(j); all.push(j); }
function dress(j) {
  let company = j.company.replace(/,? (inc|llc|ltd|corp|corporation|co)\.?$/i, ''); if (rnd() < .3) company += pick([', Inc.', ' LLC', ' Company', ' - ' + j.city, ' Careers']); if (rnd() < .15) company = company.toUpperCase();
  let title = j.title; if (rnd() < .5) title = title.replace(/\s*[-–|,(].*$/, '') || title; if (rnd() < .2) title += ' - ' + j.city + ', ' + j.state; if (rnd() < .2) title = title.replace(/Manager/, 'Mgr').replace(/Assistant/, 'Asst').replace(/Registered Nurse/, 'RN'); if (rnd() < .1) title = title.toUpperCase();
  let lines = j.posting.split('\n').filter(Boolean); lines = lines.filter(() => rnd() > .08); if (rnd() < .4) lines = lines.slice(0, Math.ceil(lines.length * .7)); if (rnd() < .3) lines = lines.slice(Math.floor(lines.length * .15)); if (rnd() < .5) lines = [lines.join(' ')];
  return { title, company, place: pick([j.city + ', ' + j.state, j.city + ', Texas, United States', j.city + ', ' + j.state + ' (On-site)']).replace(' (On-site)', ''), remote: j.remote, pay_max: j.pay_max, pay_unit: j.pay_unit, text: 'About the job\n' + lines.join('\n') + '\nSeniority level Entry level Employment type Full-time Report this job' };
}
const R = { inList: { right: 0, maybeHasIt: 0, maybeWithoutIt: 0, missed: 0, WRONG: 0 }, notInList: { rightlyNone: 0, maybe: 0, WRONG: 0 } }, wrong = []; let ms = 0;
for (let i = 0; i < +N; i++) { const j = pick(all); if (!j.city || j.posting.length < 300) { i--; continue; } const seen = dress(j), out = i % 2 === 1, list = by.get(firm(j.company).slice(0, 6)).filter((c) => !(out && c.id === j.id)), t = performance.now(), r = sameJob(seen, list); ms += performance.now() - t;
  // the same posting under a second number is the same job: right words, right town, right title
  const low = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(), twin = (c) => c.id === j.id || (low(c.title) === low(j.title) && c.city === j.city && low(c.posting).slice(0, 800) === low(j.posting).slice(0, 800));
  if (r.answer === 'found') { const good = twin(r.best); if (out) R.notInList[good ? 'rightlyNone' : 'WRONG']++; else R.inList[good ? 'right' : 'WRONG']++; if (!good) wrong.push([seen.title, '=>', r.best.title, '|', j.company, '|', r.best.company, '|', j.city, r.best.city, r.how, 'really:', j.title]); }
  else if (r.answer === 'maybe') { if (out) R.notInList.maybe++; else R.inList[r.options.some(twin) ? 'maybeHasIt' : 'maybeWithoutIt']++; } else out ? R.notInList.rightlyNone++ : R.inList.missed++; }
console.log(JSON.stringify(R), 'ms each', (ms / N).toFixed(1)); for (const w of wrong.slice(0, 25)) console.log(...w);
