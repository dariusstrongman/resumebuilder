// node scripts/test-old-safari.mjs : no script a page loads may use a lookbehind: Safari before 16.4 throws on it and the whole file stops
// The Builder's bundle is left out: its PDF library uses lookbehinds, live today too; that needs a rebuild of the app (12-29, reported).
// (12-29: /tailor/ would have taken no resume and no order there). Looks at every script file and every inline script.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const files = execFileSync('git', ['ls-files', '*.js', '*.html'], { cwd: new URL('../', import.meta.url), encoding: 'utf8' }).split('\n')
  .filter((f) => f && !/^(builder|builder-app|scripts|tests|extension|email-templates|docs|shots)\//.test(f));
const bad = [];
for (const f of files) {
  const text = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  const code = f.endsWith('.js') ? [text] : [...text.matchAll(/<script(?![^>]*(?:ld\+json|src=))[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  // a lookbehind in a regex literal or in a string that becomes a regex; comments may name it
  for (const c of code) for (const line of c.split('\n')) if (/\(\?<[!=]/.test(line.replace(/\/\/.*$/, ''))) bad.push(f + ': ' + line.slice(Math.max(0, line.search(/\(\?<[!=]/) - 40)).slice(0, 110));
}
console.log(bad.length ? 'LOOKBEHIND in ' + bad.length + ' places\n' + bad.slice(0, 12).join('\n') : 'no lookbehind in ' + files.length + ' files');
process.exit(bad.length ? 1 : 0);
