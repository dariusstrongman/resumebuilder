// Scrolls the whole grader result and fails when the score panel lies over anything else, or is cut by the window while it follows.
//   node scripts/grader_overlap_check.mjs [--shots DIR]      exit 1 on any failure
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { answer } from './grader_gate_answers.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = new URL('..', import.meta.url).pathname;
const i = process.argv.indexOf('--shots'), SHOTS = i < 0 ? '' : process.argv[i + 1]; if (SHOTS) await mkdir(SHOTS, { recursive: true });
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = createServer(async (q, s) => { let p = normalize(decodeURIComponent(q.url.split('?')[0])); if (/[\\/]$/.test(p)) p += 'index.html'; try { const b = await readFile(join(ROOT, p)); s.writeHead(200, { 'content-type': TYPE[extname(p)] || 'application/octet-stream' }); s.end(b); } catch { s.writeHead(404); s.end(); } }).listen(0);
await new Promise((r) => srv.on('listening', r)); const BASE = 'http://127.0.0.1:' + srv.address().port;
const long = answer(72, 4, true); long.summary = 'Strong, relevant experience with a clear 15% improvement and high ticket volume, but most technical bullets lack scope or outcomes.';
const CASES = { long, few: answer(64, 2, false), none: answer(92, 0, false) }, SIZES = [[390, 844], [820, 1100], [900, 700], [1024, 768], [1280, 640], [1440, 900], [1920, 1080]];
const b = await chromium.launch(); let bad = 0;
await Promise.all(['/', '/resume-grader.html', '/ats-resume-checker-no-sign-up.html'].map(async (path) => {
  const c = await b.newContext(), p = await c.newPage(); await p.route((u) => u.origin !== BASE, (r) => r.abort());
  for (const [w, h] of SIZES) for (const [name, a] of Object.entries(CASES)) {
    await p.setViewportSize({ width: w, height: h }); await p.goto(BASE + path, { waitUntil: 'load' });
    const r = await p.evaluate(async (d) => {
      renderGraderResult(d); const q = (s) => document.querySelector(s), col = q('.grader-gauge-col'), kids = () => [...col.children].filter((e) => !e.matches('.grader-sr')).map((e) => e.getBoundingClientRect()), next = () => [...document.querySelectorAll('.grader-details-col>*,#graderWays,.grader-more>*,.grader-reset-wrap')].filter((e) => e.getClientRects().length);
      const from = q('#graderResult').getBoundingClientRect().top + scrollY - 120, to = q('.grader-reset-wrap').getBoundingClientRect().bottom + scrollY; let over = 0, cut = 0, at = 0, y0 = null, moved = false;
      for (let y = from; y < to; y += 45) {
        scrollTo({ top: y, behavior: 'instant' }); await new Promise(requestAnimationFrame);
        const ks = kids(), box = col.getBoundingClientRect(), top = box.top + scrollY; if (y0 === null) y0 = top; moved = moved || top > y0 + 4;
        for (const e of next()) { const n = e.getBoundingClientRect(); for (const k of ks) { const x = Math.min(k.right, n.right) - Math.max(k.left, n.left), v = Math.min(k.bottom, n.bottom) - Math.max(k.top, n.top); if (x > 1 && v > 1 && v > over) { over = Math.round(v); at = Math.round(y); } } }
        if (Math.abs(box.top - 92) < 1 && box.bottom > innerHeight) cut = Math.max(cut, Math.round(box.bottom - innerHeight));
      }
      if (at) scrollTo({ top: at, behavior: 'instant' }); else scrollTo({ top: q('#graderWays').getBoundingClientRect().top + scrollY - innerHeight * .6, behavior: 'instant' });
      return { over, cut, moved };
    }, a);
    if (r.over || r.cut) bad++; if (r.over || r.cut || name === 'long') console.log((r.over || r.cut ? 'FAIL ' : 'pass ') + path + ' ' + w + 'x' + h + ' ' + name + ' ' + JSON.stringify(r));
    if (SHOTS && name === 'long' && path === '/' && [390, 1440].includes(w)) await p.screenshot({ path: `${SHOTS}/home-${w}.png` });
  }
}));
await b.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0);
