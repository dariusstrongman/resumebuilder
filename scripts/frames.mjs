// frames.mjs (12-31): writes down every animation frame of the dashboard while something is pressed, and says what flashed. Used by scripts/test-switch-frames.mjs and scripts/frames_sweep.mjs.
// A frame: for each part its top, height, left, how much it can be seen (its own opacity times the ones around it) and its words, then the grey bars that can be seen, the page's height and width.
export const RECORD = (parts, view) => `(() => { const P = ${JSON.stringify(parts)}, V = ${JSON.stringify(view)}, F = window.__frames = [], t0 = performance.now(); window.__rec = true;
  const strong = (e) => { let o = 1; for (; e && e.nodeType === 1; e = e.parentElement) o *= +getComputedStyle(e).opacity; return +o.toFixed(3); };
  const one = () => { if (!window.__rec) return; const f = { t: Math.round(performance.now() - t0), p: {} }; for (const [n, s] of Object.entries(P)) { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) continue; const r = e.getBoundingClientRect(); f.p[n] = [Math.round(r.top * 2) / 2, Math.round(r.height * 2) / 2, Math.round(r.left * 2) / 2, strong(e), (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 160)]; }
    const v = document.querySelector(V); f.bars = v ? [...v.querySelectorAll('.jf-b, .jf-bone, .g-bone, .is-bone, [class*=skel], [class*=bone]')].filter((x) => x.getClientRects().length && x.getBoundingClientRect().top < innerHeight && getComputedStyle(x).visibility !== 'hidden').length : 0; f.words = v ? v.innerText.replace(/\\s+/g, '').length : 0; f.h = document.documentElement.scrollHeight; f.w = document.documentElement.clientWidth; f.y = Math.round(scrollY); f.on = [...document.querySelectorAll('.jf-where [aria-pressed=true]')].map((x) => x.dataset.k || x.textContent).join(); F.push(f); requestAnimationFrame(one); };
  one(); })()`;
export const STOP = '(() => { window.__rec = false; return window.__frames; })()';
/** what is wrong in these frames. o.fixed: parts that may not move. o.page: the page keeps its height. Each fault: [kind, at ms, what] */
export function faults(F, o = {}) {
  const out = [], first = F[0], had = first.bars; const say = (k, f, x) => { if (!out.some((y) => y[0] === k && y[2].split(':')[0] === String(x).split(':')[0])) out.push([k, f.t, String(x)]); };
  F.forEach((f, i) => {
    const q = F[i - 1]; if (!q) return;
    if (f.bars && !had) say('grey bars', f, 'bars: ' + f.bars);
    if (f.words < 20 && first.words >= 20) say('blank', f, 'words: ' + f.words);
    for (const n of Object.keys(first.p)) {
      const a = q.p[n], b = f.p[n]; if (!b) { if ((o.fixed || []).includes(n)) say('gone', f, n); continue; }
      if ((o.fixed || []).includes(n) && (Math.abs(b[0] - first.p[n][0]) > .5 || Math.abs(b[2] - first.p[n][2]) > .5)) say('moved', f, `${n}: ${first.p[n][0]} to ${b[0]}`);
      if (a && Math.abs(b[3] - a[3]) > .3 && f.t - q.t < 60) say('opacity snap', f, `${n}: ${a[3]} to ${b[3]}`);
      if (b[3] < .99 && a && a[3] >= .99 && f.t < 280) say('early fade', f, `${n}: ${b[3]}`);
    }
    if (o.page && Math.abs(f.h - first.h) > 1) say('page height', f, `page: ${first.h} to ${f.h}`); if (f.w !== first.w) say('scrollbar', f, `width: ${first.w} to ${f.w}`);
  }); return out;
}
