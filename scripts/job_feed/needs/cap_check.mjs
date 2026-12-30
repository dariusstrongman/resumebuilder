// cap_check.mjs (12-30): the labelled postings crossed with the invented people. Is a job marked down that the person can do, or left high that they cannot?
//   node scripts/job_feed/needs/cap_check.mjs <sample.ndjson> [from] [to] [--show]       truth: the hand labels; seen: what hard.mjs reads
import { readFileSync } from 'node:fs';
import { asksOf, judge, personOf, rung } from '../../../supabase/functions/_shared/job-feed/hard.mjs';
import { PEOPLE, TRUE } from './people.mjs';
const [file, a = 0, b = 100] = process.argv.slice(2).filter((x) => !x.startsWith('--')), show = process.argv.includes('--show'), now = new Date('2026-12-30');
const rows = readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse), labels = JSON.parse(readFileSync(new URL('./labels.json', import.meta.url), 'utf8')).slice(+a, +b), flat = { part: 5, whole: 6 };
let pairs = 0, wrong = 0, missed = 0, right = 0, capped = 0, read = 0; const jobs = new Set();
for (const [name, cv] of Object.entries(PEOPLE)) {
  const p = personOf(cv, now), [y, d] = TRUE[name]; if (Math.abs((p.years ?? -9) - y) < .6 && p.degree === d) read++; else console.log('person read wrong:', name, p.years, p.degree, 'is', y, d);
  for (const l of labels) {
    const r = rows[l.n], base = { title: r.t, family: r.f }, truth = { ...(l.opt.length && { opt: l.opt }), ...(l.eq && { eq: 1 }), lic: l.lic, ...(l.clear && { clear: 1 }), lvl: rung(r.t) }, got = asksOf(r.t, r.x) || {}; if (got.kind || !got.opt) truth.kind = 1;
    const T = judge({ ...base, hard: truth }, flat, p), G = judge({ ...base, hard: got }, flat, p), t = T.gaps.length > 0, g = G.gaps.length > 0; pairs++; if (t) capped++;
    if (g && !t) { wrong++; jobs.add(l.n); if (show) console.log(`marked down, but fits: ${name} | #${l.n} ${r.t.slice(0, 50)} | ${G.gaps.map((x) => x.text).join(' ')}`); } else if (t && !g) { missed++; if (show) console.log(`left high, does not fit: ${name} | #${l.n} ${r.t.slice(0, 50)} | ${T.gaps.map((x) => x.text).join(' ')}`); } else right++;
  }
}
console.log(`${read} of ${Object.keys(PEOPLE).length} people read right. ${pairs} pairs: ${right} right, ${wrong} good jobs marked down wrongly (${jobs.size} postings), ${missed} left high of ${capped} that do not fit`);
