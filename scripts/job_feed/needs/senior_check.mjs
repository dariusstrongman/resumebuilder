// senior_check.mjs (12-30): unseen postings labelled by hand: is the role senior only in its text, and how many years are asked.   node scripts/job_feed/needs/senior_check.mjs <folder with sample.ndjson, labels-*.ndjson>
import '../../../supabase/functions/_shared/job-feed/stub.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { asksOf } from '../../../supabase/functions/_shared/job-feed/hard.mjs';
const dir = process.argv[2] + '/', lines = (f) => readFileSync(dir + f, 'utf8').trim().split('\n').map((x) => JSON.parse(x)), rows = lines('sample.ndjson'), labels = readdirSync(dir).filter((f) => /^labels-\d+\.ndjson$/.test(f)).sort().flatMap(lines);
const c = { senior: 0, found: 0, wrong: 0, required: 0, right: 0, missed: 0, high: 0, low: 0, invented: 0 }, say = (k, l, r, x) => console.log(`${k} | #${l.n} ${r.t.slice(0, 50)} | ${x}`);
for (const l of labels) {
  const r = rows[l.n], a = asksOf(r.t, r.x) || {}, y = a.loose || !(a.opt || []).length ? 0 : Math.min(...a.opt.map((o) => o[0]));
  if (l.senior === 'yes') { c.senior++; if (a.sr || a.lvl >= 3) c.found++; else say('senior missed', l, r, l.senior_quote); } else if (a.sr) { c.wrong++; say('SENIOR WRONG (' + l.senior + ')', l, r, l.senior_quote); }
  if (l.years_kind === 'required') { c.required++; if (!y && l.years) { c.missed++; say('years missed', l, r, l.years + ' | ' + l.years_quote); } else if (y > l.years) { c.high++; say('YEARS TOO HIGH ' + y, l, r, l.years + ' | ' + l.years_quote); } else if (y < l.years) { c.low++; say('years too low ' + y, l, r, l.years + ' | ' + l.years_quote); } else c.right++; }
  else if (y) { c.invented++; say('YEARS NOT REQUIRED ' + y, l, r, l.years_kind + ' ' + l.years + ' | ' + l.years_quote); }
}
console.log(labels.length, JSON.stringify(c));
