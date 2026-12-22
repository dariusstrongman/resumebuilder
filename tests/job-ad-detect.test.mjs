// node tests/job-ad-detect.test.mjs : the job-posting detector must stay silent on every resume in the cases file and catch most postings.
import fs from 'node:fs';
import vm from 'node:vm';
const here = new URL('.', import.meta.url);
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../assets/job-ad-detect.js', here), 'utf8') + '\nthis.f = looksLikeJobPosting;', ctx);
const cases = JSON.parse(fs.readFileSync(new URL('job-ad-detect-cases.json', here), 'utf8'));
const flagged = cases.resumes.filter((c) => ctx.f(c.t)).map((c) => c.id);
const missed = cases.postings.filter((c) => !ctx.f(c.t)).map((c) => c.id);
console.log('resumes flagged (must be none):', flagged.join(',') || 'none');
console.log('postings missed (allowed up to 2):', missed.join(',') || 'none');
if (ctx.f('') || ctx.f('Short ad. Apply now. You will work with us.')) { console.log('empty or very short text must stay silent'); process.exit(1); }
process.exit(flagged.length || missed.length > 2 ? 1 : 0);
