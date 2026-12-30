// Step 4. A second count that shares no code and no matching rule with 3_score.py.
//   node 4_check.mjs OUT      needs OUT/people.json (people_json.py). Prints every row where the two counts differ.
// Here all text is squeezed to bare letters and digits, and whole lines are looked for by their place in that string.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const root = process.argv[2], data = JSON.parse(readFileSync(join(root, 'people.json')));
const sq = s => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const all = (h, n) => { const o = []; for (let i = h.indexOf(n); i >= 0; i = h.indexOf(n, i + 1)) o.push(i); return o; };
const [head, ...body] = readFileSync(join(root, 'scores.csv'), 'utf8').trim().split('\n').map(l => l.split(','));
const rows = body.map(r => Object.fromEntries(r.map((v, i) => [head[i], isNaN(v) ? v : +v])));
const total = {}, diff = {};
let seen = 0;
for (const r of rows) {
  const p = data.people.find(x => x.id === r.person), raw = readFileSync(join(root, 'raw', r.reader, r.kind, `${r.person}-${r.layout}.txt`), 'utf8'), s = sq(raw);
  const h = p.headings[r.layout === 'headings' ? 'headings' : 'one-column'], usual = r.layout !== 'headings', me = {};
  // words: strike each true word once from the list of words read
  const have = raw.normalize('NFKC').toLowerCase().replace(/\u00ad/g, '').split(/[^\p{L}\p{N}]+/u), truth = p.text.join(' ').normalize('NFKC').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const true2 = usual ? truth : (() => { let t = p.text.join('\n'); for (const k in h) t = t.replace('\n' + p.headings['one-column'][k] + '\n', '\n' + h[k] + '\n'); return t.toLowerCase().normalize('NFKC').split(/[^\p{L}\p{N}]+/u).filter(Boolean); })();
  me.lost = true2.filter(w => { const i = have.indexOf(w); if (i >= 0) have[i] = null; return i < 0; }).length;
  me.email = +raw.toLowerCase().includes(p.email); me.web = +raw.toLowerCase().includes(p.web);
  me.phone = +raw.replace(/\D/g, '').includes(p.phone.replace(/\D/g, '').slice(-10)); me.name = +s.includes(sq(p.name));
  // jobs: title, employer and bullets in order, with only the job's own characters (and its dates) between the first and the last
  me.whole = me.dated = 0;
  const dateAt = p.jobs.flatMap((j, k) => all(s, sq(j.dates)).map(i => [i, i + sq(j.dates).length, k]));
  for (const [k, j] of p.jobs.entries()) {
    const parts = [j.employer, ...j.bullets].map(sq), len = sq(j.title + j.employer + j.city + j.dates + j.bullets.join('')).length;
    me.whole += +all(s, sq(j.title)).some(a => { let at = a + sq(j.title).length; for (const q of parts) { const i = s.indexOf(q, at); if (i < 0) return false; at = i + q.length; } return at - a <= len + 6; });
    me.dated += +all(s, sq(j.title)).some(a => { const b = a + sq(j.title).length, d = dateAt.map(([x, y, q]) => [x >= b ? x - b : a - y, q]).filter(x => x[0] >= 0 && x[0] < 75).sort((x, y) => x[0] - y[0])[0]; return d && sq(p.jobs[d[1]].dates) === sq(j.dates); });
  }
  const j0 = p.jobs[0], S = { summary: [p.summary], jobs: [j0.title, j0.dates], edu: [p.edu[0][0]], lic: [p.lic[0]], skills: [p.skills[0][0]] };
  me.sects = usual ? Object.keys(S).filter(k => S[k].some(x => s.includes(sq(h[k]) + sq(x).slice(0, 12)))).length : 0;
  seen++;
  for (const k in me) {
    const t = total[k] ??= { score: 0, check: 0, rows_that_differ: 0 }; t.score += r[k]; t.check += me[k];
    if (me[k] !== r[k]) { t.rows_that_differ++; const g = `${k}: ${r.reader} / ${r.kind} / ${r.layout}`; (diff[g] ??= []).push(`${r.person} ${r[k]} vs ${me[k]}`); }
  }
}
console.log(seen, 'readings counted twice'); console.table(total);
for (const [g, v] of Object.entries(diff)) console.log(g, '|', v.join('; '));
