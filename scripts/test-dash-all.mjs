// test-dash-all.mjs (12-30): every page test of the dashboard, cut in pieces, side by side, in Chromium and WebKit at 1440, 1024 and 390. Adds up what they say.
//   node scripts/test-dash-all.mjs [--browser chromium|webkit] [--width 1440] [--only apply,look] [--part word] [--at 5] [--from 1: first lane, for a second pool at the same time] [--out FILE]      exit 1 on any failure
// WebKitGTK cannot be told to want less motion, so the parts 'calm' run in Chromium only.
// WebKit is WebKitGTK (apt install webkit2gtk-driver xvfb). Invented people and jobs, local test servers, nothing leaves this computer.
import { spawn } from 'node:child_process';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, t0 = Date.now(), S = (f) => 'scripts/test-' + f + '.mjs', read = (f) => readFileSync(S(f), 'utf8');
const parts = (f, re = /(?:await part|await visit|\bpart)\('([^']+)'/g) => [...new Set([...read(f).matchAll(re)].map((m) => m[1]).filter((x) => x !== 'undo, '))], undo = [...(/for \(const \[what, ends, re, after\][\s\S]*?\]\s*\)/.exec(read('apply-page')) || [''])[0].matchAll(/\['([^']+)',/g)].map((m) => 'undo, ' + m[1]);
const only = (l) => l.map((x) => ['--only', x]), KINDS = ['0 applications', '1 application', '3 applications', '4 applications', '20 applications', '60 applications', '300 applications', '0, without Jobs for you', '20, without Jobs for you', '20, slow server'];
const LIST = { apply: ['apply-page', only(parts('apply-page').concat(undo))], jobs: ['job-feed-page', Array.from({ length: 10 }, (_, i) => ['--shard', i + '/10'])], look: ['autopilot-look', only(parts('autopilot-look'))], autopilot: ['autopilot-page', only(parts('autopilot-page'))], board: ['applications-page', only(KINDS)], stacks: ['applications-stacks', only(['stacks', 'every', 'line', 'small', 'long', 'calm', 'band'])],
  dashboard: ['dashboard', [[]]], plan: ['dash-plan', [[]]], account: ['glide-account', [[]]], resumes: ['glide-resumes', [[]]], panel: ['app-panel', [[]], [1440, 390]], setup: ['apply-setup', [[]]], saved: ['saved-resumes', [[]], [1440, 390]], jobpage: ['job-page', [[]], [1440, 390]], emails: ['job-emails', [[]], [1440, 390]], premium: ['premium', only(['job', 'bars', 'circle', 'ask', 'board', 'faults', 'feel', 'tabs', 'calm'])], joined: ['dash-joined', only(['same place', 'one product', 'did not load', 'steps', 'save data', 'versions', 'who sees what'])] };
const want = arg('--only') ? arg('--only').split(',') : Object.keys(LIST), queue = [];
for (const b of arg('--browser') ? [arg('--browser')] : ['chromium', 'webkit']) for (const w of arg('--width') ? arg('--width').split(',').map(Number) : [1440, 1024, 390]) for (const k of want) { const [f, l, at] = LIST[k]; if (at && !at.includes(w)) continue; for (const p of l) if (!(b === 'webkit' && p.includes('calm')) && (!arg('--part') || p.join(' ').includes(arg('--part')))) queue.push([k, [S(f), k === 'saved' ? '--engine' : '--browser', b, '--width', String(w), ...p], b, w]); }
const sum = {}, fails = []; let broke = 0;
async function lane(n) {
  for (let q; (q = queue.shift());) {
    const go = () => new Promise((done) => { const c = spawn('node', q[1], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DASH_LANE: String(n) } }); let s = ''; c.stdout.on('data', (x) => (s += x)); c.stderr.on('data', (x) => (s += x)); const stop = setTimeout(() => c.kill('SIGKILL'), 400000); c.on('close', () => { clearTimeout(stop); done(s); }); }), out = await go();
    // what a test says at its end, each in its own words: [checks, failed]
    let m = null, x; if ((x = /(\d+) of (\d+) checks pass/.exec(out))) m = [x[2], x[2] - x[1]]; else if ((x = /\n(\d+) checks, (\d+) failed/.exec(out))) m = [x[1], x[2]]; else if ((x = /(?:^|\n)all (\d+) (?:ok|good|passed)/i.exec(out))) m = [x[1], 0]; else if ((x = /(?:^|\n)(\d+) of (\d+) failed/i.exec(out))) m = [x[2], x[1]];
    else if ((x = /PASS \((\d+) checks/.exec(out))) m = [x[1], 0]; else if (/ checks\n/.test(out) && (x = /\n(\d+) FAILED\s*$/.exec(out))) m = [[...out.matchAll(/: (\d+) checks\n/g)].reduce((a, y) => a + +y[1], 0), x[1]]; else { x = [...out.matchAll(/: (\d+) of (\d+)\b/g)].pop(); if (x) m = [x[2], x[2] - x[1]]; }
    if (m) m = [0, +m[1], +m[0]];
    const key = `${q[0]} ${q[2]} ${q[3]}`, z = (sum[key] = sum[key] || [0, 0]); if (m && +m[2]) { z[0] += m[2] - m[1]; z[1] += +m[2]; } else { broke++; fails.push('NO RESULT ' + q[1].join(' ') + '\n' + out.slice(-500)); }
    const bad = out.split('\n').filter((l) => /^\s*FAIL/.test(l)).map((l) => `[${key}] ` + l.slice(0, 420)); fails.push(...bad); if (m && +m[1] && !bad.length) fails.push(`[${key}] failed without a line: ` + q[1].join(' ') + '\n' + out.slice(-400)); if (arg('--out')) appendFileSync(arg('--out'), `${key} ${q[1].slice(5).join(' ')}: ${m ? m[2] - m[1] + ' of ' + m[2] : 'NO RESULT'}\n${bad.join('\n')}${bad.length ? '\n' : ''}`);
  }
}
await Promise.all(Array.from({ length: +arg('--at') || 5 }, (_, i) => lane(i + (+arg('--from') || 1))));
console.log(fails.join('\n')); let a = 0, b = 0; for (const [k, v] of Object.entries(sum)) { a += v[0]; b += v[1]; console.log(`${k}: ${v[0]} of ${v[1]}`); } console.log(`ALL: ${a} of ${b}, ${broke} without a result, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(a < b || broke ? 1 : 0);
