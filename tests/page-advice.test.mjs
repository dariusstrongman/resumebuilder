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
// 12-31: a long resume the reader cannot make sense of still gets the 2-page link; a short one, a padded one and a posting do not
const L = ctx.ATSPageAdvice.longAnyway, odd = (n) => Array.from({ length: n }, (_, i) => `ran project ${i} for site ${i * 3} and saved ${i + 2} hours a week there`).join('\n');
for (const [name, got, want] of [['odd long', L(odd(90), null), true], ['odd short', L(odd(40), null), false], ['padded', L(('the same line again and again here\n').repeat(400), null), false],
  ['read as short but huge', L(odd(140), { level: 'one' }), true], ['read as short', L(odd(90), { level: 'one' }), false], ['empty', L('', null), false]]) if (got !== want) bad.push('long anyway, ' + name + ': ' + got);
for (const c of JSON.parse(at('job-ad-detect-cases.json')).postings) if (L(c.t, null)) bad.push('posting ' + c.id + ' must not get the link');
for (const c of cases.resumes) if (c.level === 'one' && L(c.text, ctx.judgeResumeLength(c.text, day))) bad.push(c.id + ': fits on 1, no link');
console.log(bad.join('\n') || `page advice ok: ${cases.resumes.length} resumes, ${cases.none.length} other texts`);
process.exit(bad.length ? 1 : 0);
