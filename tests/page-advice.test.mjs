// node tests/page-advice.test.mjs : the page recommendation on invented resumes. A year or job count that is shown must be right.
// Limits, measured 12-29 with the finished layout: up to about 670 kept words sit on one page at 9.5 pt or larger with no more than one
// low-value line dropped; above that the text shrinks to 9 pt or lines go, and two pages are filled (second page half full or more).
// 12-31: the writer shortens what it gets (751 counted words came out at 417), so the page suggests 2 only from 1150 counted words, "pick 2 if you want" from 750.
import fs from 'node:fs';
import vm from 'node:vm';
const at = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const ctx = vm.createContext({ Date, URLSearchParams });
vm.runInContext(at('../assets/job-ad-detect.js') + '\n' + at('../assets/page-advice.js'), ctx);
const cases = JSON.parse(at('page-advice-cases.json')), day = '2026-12-29', bad = [];
for (const c of cases.resumes) {
  const r = ctx.judgeResumeLength(c.text, day);
  if (r?.level !== c.level) bad.push(`${c.id}: ${r?.level} (${r?.words} words), expected ${c.level}`);
  if (r?.years != null && (Math.abs(r.years - c.years) > 1 || r.jobs !== c.jobs)) bad.push(`${c.id}: says ${r.years} years and ${r.jobs} jobs, truth ${c.years} and ${c.jobs}`);
}
for (const c of cases.none) if (ctx.judgeResumeLength(c.text, day)) bad.push(c.id + ': not a resume, must stay silent');
for (const c of JSON.parse(at('job-ad-detect-cases.json')).postings) if (ctx.judgeResumeLength(c.t, day)) bad.push('posting ' + c.id + ' must stay silent');
console.log(bad.join('\n') || `page advice ok: ${cases.resumes.length} resumes, ${cases.none.length} other texts`);
process.exit(bad.length ? 1 : 0);
