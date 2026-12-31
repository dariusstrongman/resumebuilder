// test-about.mjs (12-30): the short text of "About this job", cut from postings of every shape (scripts/job_feed/postings.mjs), in Chromium and WebKit.
//   node scripts/test-about.mjs [--browser chromium|webkit] [--show]      exit 1 on any failure
import { engine, world } from './dashboard_world.mjs';
import { SHAPES } from './job_feed/postings.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, Q = JSON.stringify; let n = 0, bad = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, Q(seen ?? '').slice(0, 900)); } };
const flat = (t) => t.replace(/<[^>]*>/g, ' ').replace(/&lt;.*?&gt;/g, ' ').replace(/&amp;amp;|&amp;/g, '&').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
for (const b of arg('--browser') ? [arg('--browser')] : ['chromium', 'webkit']) {
  const e = await engine(b, 5), w = await world(), t = await e.tab(1440); await t.go(w.url + '/__blank'); await t.js("new Promise((y, n) => { const s = document.createElement('script'); s.src = '/assets/job-feed.js'; s.onload = () => y(1); s.onerror = n; document.head.append(s); })");
  for (const [name, x] of Object.entries(SHAPES)) {
    const N = b + ' ' + name + ': ', r = await t.js(`ATSJobFeed.read(${Q(x.text)}, { title: 'Store Manager', company: 'Northgate Home & Garden' })`), all = [r.start, ...r.duties, ...r.lines].join('\n'); if (process.argv.includes('--show') && b === 'chromium') console.log(name, Q(r, null, 1));
    if (x.empty) { ok(N + 'nothing is made up', !all.trim() && !r.asks, r); continue; } for (const q of x.want) ok(N + 'has: ' + q, all.includes(q), r); for (const q of x.never || []) ok(N + 'leaves out: ' + q, !all.includes(q), r); ok(N + 'only asks', r.asks === !!x.only, r); if (x.start) ok(N + 'starts right', x.start.test(r.start), r);
    ok(N + 'short', all.length <= 960 && r.start.length <= 421 && r.duties.length <= 6 && r.lines.length <= 6, [all.length, r.start.length]); const src = flat(x.text); ok(N + 'every sentence stands in the posting', [r.start, ...r.duties, ...r.lines].filter(Boolean).every((y) => src.includes(flat(y).trim())), all); if (!x.long) ok(N + 'whole sentences', !/\u2026/.test(r.start), r.start);
  }
  ok(b + ': nothing of a posting ran', await t.js('window.__bad === undefined')); await t.close(); w.close(); await e.close();
}
console.log(bad ? `${bad} of ${n} failed` : `all ${n} good`); process.exit(bad ? 1 : 0);
