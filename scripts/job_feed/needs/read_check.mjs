// read_check.mjs (12-30): how well hard.mjs reads the postings labelled by hand (labels.json). The postings themselves are employers' text and stay out of the repo.
//   node scripts/job_feed/needs/read_check.mjs <sample.ndjson> [from] [to] [--show]        0-99 for building; 100-149 only once, at the end
import { readFileSync } from 'node:fs';
import { asksOf } from '../../../supabase/functions/_shared/job-feed/hard.mjs';
const [file, a = 0, b = 100] = process.argv.slice(2).filter((x) => !x.startsWith('--')), show = process.argv.includes('--show');
const rows = readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse), labels = JSON.parse(readFileSync(new URL('./labels.json', import.meta.url), 'utf8')).slice(+a, +b);
const s = { years: [0, 0], degree: [0, 0], ways: [0, 0], equivalent: [0, 0], license: [0, 0], clearance: [0, 0] }, tooMuch = { years: 0, degree: 0, license: 0, clearance: 0 }, key = (l) => JSON.stringify(l.slice().sort((x, y) => x[0] - y[0] || x[1] - y[1]));
for (const l of labels) {
  const r = rows[l.n]; if (r.id !== l.id) throw new Error('sample and labels differ at ' + l.n);
  const got = asksOf(r.t, r.x) || {}, o = got.opt || [], lic = (got.lic || []).flatMap((x) => x.split('|')), low = (x, i) => (x.length ? Math.min(...x.map((y) => y[i])) : 0), bad = [];
  const mark = (k, ok, much) => { s[k][1]++; if (ok) s[k][0]++; else { bad.push(k); if (much) tooMuch[k]++; } };
  mark('years', low(o, 0) === low(l.opt, 0), low(o, 0) > low(l.opt, 0)); mark('degree', low(o, 1) === low(l.opt, 1), low(o, 1) > low(l.opt, 1)); mark('ways', key(o) === key(l.opt));
  mark('equivalent', !!got.eq === l.eq); mark('license', lic.length ? lic.some((x) => l.lic.includes(x)) && l.lic.every((x) => lic.includes(x)) : !l.lic.length, lic.some((x) => !l.lic.includes(x))); mark('clearance', !!got.clear === l.clear, !!got.clear);
  if (show && bad.length) console.log(`#${l.n} ${r.t.slice(0, 60)} | wrong: ${bad.join(', ')} | want ${key(l.opt)}${l.eq ? ' eq' : ''} ${l.lic}${l.clear ? ' clear' : ''} | got ${JSON.stringify(got)}`);
}
for (const k in s) console.log(k.padEnd(11), `${s[k][0]} of ${s[k][1]} right`, tooMuch[k] === undefined ? '' : `, asks too much in ${tooMuch[k]}`);
