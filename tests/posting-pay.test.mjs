// The pay a posting states (assets/posting-pay.js). Run: node --test tests/posting-pay.test.mjs
// Three sets of invented postings: one written beside the code, two written by somebody who never saw it. A wrong pay is never allowed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SETS, score } from '../scripts/posting_pay_score.mjs';
import { CASES } from '../tests/posting-pay-cases.mjs';
const read = globalThis.ATSPostingPay.read;

for (const [name, list] of Object.entries(SETS)) test(`${name}: ${list.length} postings, none wrong`, () => { const { n, notes } = score(list); assert.equal(n.wrong, 0, notes.filter((x) => x.startsWith('wrong')).join('\n')); });
test('our own set: none left out', () => assert.equal(score(CASES).n.leftOut, 0, score(CASES).notes.join('\n')));
test('the marked postings of the job check: the pay it reads is in the posting', () => {
  for (const p of JSON.parse(readFileSync(new URL('./postings.json', import.meta.url), 'utf8'))) {
    const r = read(p.text); if (!r) continue;
    for (const n of [r.low, r.high]) if (n !== null) assert.ok(p.text.replace(/,/g, '').includes(String(n)), `${p.id}: ${r.text}`);
  }
});
// Somebody else's money beside a pay word.
test('a pay word nearby is not enough', () => {
  for (const t of ['We paid our CEO $300,000 per year.', 'Medicare pays $1,200 per month.', 'Teacher pay in our district rose to $62,000 a year.', "The last manager's salary was $70,000 a year.", '$40 an hour is what plumbers charge here. We pay fairly.', 'Compensation: $250,000 key-man policy', 'Collect back pay of $45,000 for workers.', 'Hourly rate for equipment rental: $75 per hour', 'Salary cap $90,000 a year', 'Desired pay: $25 per hour', 'Salary: $68,000 to $76,000 a year in Texas, more in California', 'NYC pay range: $100,000 - $120,000', 'Pay range: $40,000 to $50,000 a year for assistants. Chefs paid more.']) assert.equal(read(t), null, t);
});
test('odd input is nothing', () => { for (const v of [null, undefined, 5, {}, '', '$', '$$$ a year', 'Pay: $19/hr ' + 'x'.repeat(20001)]) assert.equal(read(v), null); });
test('a long paste is read quickly', () => {
  for (const t of ['Pay: $'.repeat(3300), '$1,000 to '.repeat(1900), 'the '.repeat(4900) + '$20 an hour', 'base pay rate '.repeat(1400) + '$20 an hour', 'we pay a '.repeat(2000) + '$20', '- - - - '.repeat(2400) + '$20/hr', 'salary: '.repeat(2400) + '$68,000']) { const t0 = performance.now(); read(t); assert.ok(performance.now() - t0 < 1000, `${t.slice(0, 20)} ${Math.round(performance.now() - t0)} ms`); }
});
