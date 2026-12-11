// check-dates.mjs (12-10): fails when any page handles a date-only value through UTC.
// Banned: new Date('yyyy-mm-dd'), toISOString().slice(0,10) / .substring(0,10) / .split('T')[0],
// and new Date(<x>.applied_at | follow_up_at | *_date) (date-only columns). Use window.ATSDate (assets/dates.js).
// Run: node scripts/check-dates.mjs   (exit 1 = a date-only value goes through UTC)
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SKIP = new Set(['.git', 'node_modules', 'extension']);
const RULES = [
  [/new Date\(\s*['"`]\d{4}-\d{2}-\d{2}['"`]\s*\)/, "new Date('yyyy-mm-dd') is UTC midnight: use ATSDate.parse()"],
  [/toISOString\(\)\s*\.\s*(slice|substring|substr)\(\s*0\s*,\s*10\s*\)/, 'toISOString().slice(0,10) is the UTC day: use ATSDate.today() / ATSDate.format()'],
  [/toISOString\(\)\s*\.\s*split\(\s*['"`]T['"`]\s*\)\s*\[\s*0\s*\]/, "toISOString().split('T')[0] is the UTC day: use ATSDate.format()"],
  [/new Date\(\s*[\w.$]*\.(applied_at|follow_up_at|\w+_date)\s*\)/, 'date-only column parsed as UTC: use ATSDate.parse()'],
];
const files = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    if (SKIP.has(n)) continue;
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(html|js|mjs)$/.test(n) && !p.endsWith('check-dates.mjs') && !p.endsWith('dates.js')) files.push(p);
  }
})(ROOT);
let bad = 0;
for (const f of files) {
  const lines = readFileSync(f, 'utf8').split('\n');
  lines.forEach((l, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(l)) return;
    for (const [re, why] of RULES) if (re.test(l)) { bad++; console.log(`${relative(ROOT, f)}:${i + 1}: ${why}\n    ${l.trim().slice(0, 140)}`); }
  });
}
console.log(bad ? `check-dates: FAIL (${bad})` : `check-dates: PASS (${files.length} files)`);
process.exit(bad ? 1 : 0);
