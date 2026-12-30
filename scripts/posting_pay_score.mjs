// How well assets/posting-pay.js reads the pay, over invented postings: right, wrong and left out.
//   node scripts/posting_pay_score.mjs [--list]          exit 1 when one is wrong
// wrong = it states a pay the posting does not state. left out = the posting states a pay and it says nothing.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import '../assets/posting-pay.js';
import { CASES } from '../tests/posting-pay-cases.mjs';

const from = (name) => JSON.parse(readFileSync(new URL(`../tests/${name}.json`, import.meta.url), 'utf8')).map((p) => ({ about: p.about, text: p.text, want: p.pay && [p.pay.low, p.pay.high, p.pay.unit] }));
export const SETS = { 'worked on': CASES, 'written by another, set 1': from('posting-pay-unseen'), 'written by another, set 2': from('posting-pay-unseen-2') };
export function score(list) {
  const n = { postings: list.length, right: 0, wrong: 0, leftOut: 0 }, notes = [];
  for (const p of list) {
    const r = globalThis.ATSPostingPay.read(p.text), got = r && [r.low, r.high, r.unit];
    const kind = JSON.stringify(got) === JSON.stringify(p.want) ? 'right' : got ? 'wrong' : 'leftOut';
    n[kind]++;
    if (kind !== 'right') notes.push(`${kind}: ${p.about} | want ${JSON.stringify(p.want)} got ${JSON.stringify(got)}`);
  }
  return { n, notes };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  let wrong = 0;
  for (const [name, list] of Object.entries(SETS)) {
    const { n, notes } = score(list);
    wrong += n.wrong;
    console.log(name, JSON.stringify(n), 'pay stated in', list.filter((p) => p.want).length);
    if (process.argv.includes('--list')) console.log(notes.join('\n'));
  }
  process.exit(wrong ? 1 : 0);
}
