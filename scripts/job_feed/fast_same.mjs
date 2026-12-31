// fast_same.mjs (12-30): the quick reading (fast.mjs) against the page's own file, posting by posting: every answer must be the same.
//   node scripts/job_feed/fast_same.mjs FILE.ndjson      any file with "posting" in its lines (2_trim.mjs writes one); exit 1 on a difference
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import '../../supabase/functions/_shared/job-feed/stub.mjs';
import { fast } from './fast.mjs';
import { lines } from './lines.mjs';
const js = readFileSync(fileURLToPath(new URL('../../assets/posting-match.js', import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const load = (t) => { vm.runInThisContext(t); const a = globalThis.ATSPosting; delete globalThis.ATSPosting; return a; }, slow = load(js), quick = load(fast(js)); let n = 0, bad = 0, a = 0, b = 0;
for await (const l of lines(process.argv[2])) { const t = JSON.parse(l).posting; if (!t) continue; let s = performance.now(); const x = JSON.stringify(slow.read(t)); a += performance.now() - s; s = performance.now(); const y = JSON.stringify(quick.read(t)); b += performance.now() - s; n++; if (x !== y) { if (!bad++) console.log('DIFFERENT', t.slice(0, 200)); } }
console.log(`${n} postings, ${bad} different, ${Math.round(a)} ms before, ${Math.round(b)} ms now`); process.exit(bad || !n ? 1 : 0);
