// How often the posting check gets a requirement wrong, over the invented pairs in tests/posting-pairs.mjs.
//   node scripts/posting_pairs_score.mjs [--list] [--unseen] [--engine path/to/another/posting-match.js]
// wrong match  = it says the resume shows something it does not (or shows only partly)
// missed match = it says not found, but the resume shows it, in full or in part
// not judged   = the requirement never gets a verdict
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PAIRS } from '../tests/posting-pairs.mjs';

const words = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']s\b/g, '').split(/[^a-z0-9+#&.]+/).map((w) => w.replace(/^\.|\.$/g, '').replace(/(\w{3})s$/, '$1')).filter((w) => w && !['and', 'or', 'the', 'of', 'a', 'in'].includes(w));
// The listed item that answers for a marked requirement: every marked word is in it, the shortest such item wins.
function find(items, want) {
  const w = words(want);
  const fit = items.filter((i) => { const x = words(i.label); return w.every((y) => x.includes(y)); });
  if (fit.length) return fit.sort((a, b) => a.label.length - b.label.length)[0];
  return items.filter((i) => { const x = words(i.label); return x.length && x.some((y) => y.length > 2 || /[+#\d]/.test(y)) && x.every((y) => w.includes(y)) && x.length >= w.length / 2; }).sort((a, b) => b.label.length - a.label.length)[0];
}
export function score(check, pairs) {
  const n = { pairs: pairs.length, marked: 0, right: 0, wrong: 0, missed: 0, soft: 0, unjudged: 0 }, notes = [];
  for (const p of pairs) {
    const r = check(p.posting, p.resume);
    const items = r.skills.concat(r.conds || r.asks.map((label) => ({ label })));
    for (const [want, truth] of Object.entries(p.want)) {
      n.marked++;
      const got = (find(items, want) || {}).status;
      const kind = !got ? 'unjudged' : got === truth ? 'right' : got === 'have' ? 'wrong' : got === 'miss' ? 'missed' : 'soft';
      n[kind]++;
      if (kind !== 'right') notes.push(`${kind.padEnd(8)} ${p.trade}: ${want} should be ${truth}, got ${got || 'nothing'}`);
    }
  }
  return { n, notes };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const at = process.argv.indexOf('--engine');
  await import(at > 0 ? pathToFileURL(resolve(process.argv[at + 1])).href : '../assets/posting-match.js');
  for (const unseen of process.argv.includes('--unseen') ? [false, true] : [false]) {
    const { n, notes } = score(globalThis.ATSPosting.check, PAIRS.filter((p) => p.unseen === unseen));
    console.log(unseen ? 'unseen' : 'worked on', JSON.stringify(n));
    if (process.argv.includes('--list') && !unseen) console.log(notes.join('\n'));
  }
}
