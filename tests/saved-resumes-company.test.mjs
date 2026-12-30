// node tests/saved-resumes-company.test.mjs [--list] : which company is a posting from? (assets/saved-resumes.js, readCompany)
// A wrong company is the worst answer, so none is allowed. Left out is fine now and then.
import fs from 'node:fs';
import vm from 'node:vm';
import { POSTINGS } from './company-postings.mjs';
const src = process.env.READER || new URL('../assets/saved-resumes.js', import.meta.url);
const ctx = vm.createContext({}); ctx.window = ctx;
vm.runInContext(fs.readFileSync(src, 'utf8') + (process.env.READER ? ';window.ATSSavedResumes={readCompany:readCompany}' : ''), ctx);
const read = ctx.ATSSavedResumes.readCompany, flat = (s) => s.toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();
let right = 0, wrong = 0, out = 0, blank = 0, slow = 0; const said = POSTINGS.filter((x) => x.want[0]).length;
for (const x of POSTINGS) {
  const t = performance.now(), got = read(x.text); slow = Math.max(slow, performance.now() - t);
  const good = x.want.some((w) => flat(w) === flat(got)), kind = !got ? (x.want[0] ? 'left out' : 'blank, as it should be') : good ? 'right' : 'WRONG';
  if (kind === 'right') right++; else if (kind === 'WRONG') wrong++; else if (kind === 'left out') out++; else blank++;
  if (process.argv.includes('--list') || kind === 'WRONG' || kind === 'left out') console.log(kind.padEnd(24), '| said:', got || '-', '| is:', x.want[0] || '-');
}
console.log(`${POSTINGS.length} postings: ${right} right of ${said} that name a company, ${out} left out, ${blank} of ${POSTINGS.length - said} without a name left blank, ${wrong} wrong. Slowest ${slow.toFixed(1)} ms.`);
// odd input: never throws, never slow
for (const odd of ['', null, undefined, 42, 'A'.repeat(20000), 'Aa '.repeat(7000), 'Big & '.repeat(3500), 'X and '.repeat(3500), '<img src=x onerror=alert(1)> is hiring a cook', 'Company: <b>x</b>', '\n'.repeat(20000)]) {
  const t = performance.now(), got = read(odd), ms = performance.now() - t;
  if (/[<>]/.test(got) || ms > 400) { console.log('ODD INPUT', JSON.stringify(String(odd).slice(0, 30)), got, ms.toFixed(0) + ' ms'); wrong++; }
}
process.exit(wrong || right < said * 0.8 ? 1 : 0);
