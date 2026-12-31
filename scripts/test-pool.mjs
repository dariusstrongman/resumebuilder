// test-pool.mjs (12-30): runs the parts of a page test side by side, each part in its own process, and adds up what they say.
//   node scripts/test-pool.mjs apply|jobs [--browser chromium|webkit] [--width 1440|390] [--at 5] [--only words]       exit 1 on any failure
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, what = process.argv[2], file = { apply: 'scripts/test-apply-page.mjs', jobs: 'scripts/test-job-feed-page.mjs' }[what], code = readFileSync(file, 'utf8'), t0 = Date.now();
if (!file) throw new Error('apply or jobs');
const undo = [...(/for \(const \[what, ends, re, after\][\s\S]*?\]\s*\)/.exec(code) || [''])[0].matchAll(/\['([^']+)',/g)].map((m) => 'undo, ' + m[1]);
const parts = [...new Set([...code.matchAll(/(?:await part|await visit|\bpart)\('([^']+)'/g)].map((m) => m[1]).filter((x) => x !== 'undo, ').concat(what === 'apply' ? undo : []))];
// jobs: "page" and "look" are one process each per look-part; the page walk stays whole, its parts lean on one another
const list = what === 'jobs' ? [['--part', 'page'], ...[...new Set([...code.slice(code.indexOf('async function looks')).matchAll(/part\('([^']+)'/g)].map((m) => m[1]))].map((x) => ['--part', 'look', '--only', x])] : parts.map((x) => ['--only', x]);
const queue = []; for (const b of arg('--browser') ? [arg('--browser')] : ['chromium', 'webkit']) for (const w of arg('--width') ? [arg('--width')] : ['1440', '390']) for (const p of list) if (!arg('--only') || p.join(' ').includes(arg('--only'))) queue.push(['--browser', b, '--width', w, ...p]);
let sum = 0, good = 0, broke = 0; const fails = [];
async function lane(k) { for (let q; (q = queue.shift());) { const out = await new Promise((done) => { const c = spawn('node', [file, ...q, '--lane', String(k)], { stdio: ['ignore', 'pipe', 'pipe'] }); let s = ''; c.stdout.on('data', (x) => (s += x)); c.stderr.on('data', (x) => (s += x)); const stop = setTimeout(() => c.kill('SIGKILL'), 420000); c.on('close', () => { clearTimeout(stop); done(s); }); });
  const all = /^all (\d+) ok$/m.exec(out), some = /^(\d+) of (\d+) failed$/m.exec(out), m = all ? [0, all[1], all[1]] : some ? [0, some[2] - some[1], some[2]] : /: (\d+) of (\d+)\s*$/m.exec(out); if (m && +m[2]) { good += +m[1]; sum += +m[2]; } else { broke++; fails.push('NO RESULT ' + q.join(' ') + '\n' + out.slice(-600)); } for (const l of out.split('\n')) if (l.startsWith('FAIL')) fails.push(l.slice(0, 700)); } }
await Promise.all(Array.from({ length: +arg('--at') || 5 }, (_, i) => lane(i + 1)));
console.log(fails.join('\n')); console.log(`${what} ${arg('--browser') || 'both'} ${arg('--width') || 'both'}: ${good} of ${sum}, ${broke} without a result, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(good < sum || broke ? 1 : 0);
