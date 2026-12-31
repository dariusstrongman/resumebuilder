(function (root, factory) { var api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else root.ResumeCheck = api; })(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';
// resume-check.js: shared plain-code resume checks (editor and grader). WORK IN PROGRESS: only the job-date part is written.
const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
/** One end of a date range as a month count. A year alone is read generously: January at the start, December at the end. */
function month(s, end, now) {
  const t = String(s || '').trim().toLowerCase();
  if (/^(present|current|now|today)$/.test(t)) return now.getFullYear() * 12 + now.getMonth();
  let m = t.match(/^([a-z]{3})[a-z]*\.?,?\s+(\d{4})$/); if (m && m[1] in MON) return +m[2] * 12 + MON[m[1]];
  m = t.match(/^(\d{1,2})\/(\d{4})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return +m[2] * 12 + +m[1] - 1;
  m = t.match(/^(\d{4})$/); return m ? +m[1] * 12 + (end ? 11 : 0) : null;
}
function range(dates, now) {
  const p = String(dates || '').split(/\s*[\u2013\u2014-]\s*|\s+to\s+/i).filter(Boolean); if (!p.length || p.length > 2) return null;
  const a = month(p[0], false, now), b = month(p[p.length - 1], true, now); return a === null || b === null || b < a ? null : [a, b];
}
/** Months worked, both end months counted, overlapping jobs counted once. */
function monthsWorked(list, now) {
  const all = list.map(d => range(d, now || new Date())).filter(Boolean).sort((x, y) => x[0] - y[0]); let sum = 0, last = -Infinity;
  for (const [a, b] of all) { const from = Math.max(a, last + 1); if (b >= from) { sum += b - from + 1; last = b; } }
  return sum;
}
return { month, range, monthsWorked };
});
