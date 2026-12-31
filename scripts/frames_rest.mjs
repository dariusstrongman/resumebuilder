// frames_rest.mjs (12-31): the dashboard outside "Jobs for you", every animation frame, whatever is on the screen (no list of parts). Used by scripts/frames_rest_sweep.mjs and scripts/test-rest-frames.mjs.
// WATCH writes down each frame: the words, grey bars, page size, and every seen part with words of its own (or a card, a picture, a button): place, opacity, words. It is told apart by the node itself, and by its words when it was drawn anew.
import { engine } from './dashboard_world.mjs';
import { person } from './dash_people.mjs';
export const WATCH = `(() => { const F = window.__f = [], t0 = performance.now(), ids = new WeakMap(); let n = 0; window.__w = true;
  const BONE = '.jf-b, .jf-bone, .g-bone, .is-bone, .is-wait, .sk, .sk-in > i, .bd-wait > i, .resumes-wait > i, .jf-shape, [class*=skel], [class*=bone]';
  const one = () => { if (!window.__w) return; const op = new Map(), strong = (e) => { if (!e || e.nodeType !== 1) return 1; if (op.has(e)) return op.get(e); const c = getComputedStyle(e), o = c.visibility === 'hidden' ? 0 : +c.opacity * strong(e.parentElement); op.set(e, o); return o; };
    const f = { t: Math.round(performance.now() - t0), p: {}, bars: 0, words: 0, h: document.documentElement.scrollHeight, w: document.documentElement.clientWidth, y: scrollY, view: document.documentElement.getAttribute('data-view') || document.documentElement.getAttribute('data-tab'), hash: location.hash };
    const tops = [...document.querySelectorAll('dialog[open]')].pop(); 
    for (const e of document.body.querySelectorAll('*')) { if (/^(SCRIPT|STYLE|OPTION|MASK|PATH|CIRCLE)$/i.test(e.tagName)) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.top >= innerHeight || r.bottom <= 0 || r.left >= innerWidth || r.right <= 0) continue;
      const bone = e.matches(BONE); let own = ''; for (const c of e.childNodes) if (c.nodeType === 3) own += c.nodeValue; own = own.replace(/\\s+/g, ' ').trim(); if (!own && !bone && !/^(IMG|CANVAS|INPUT|TEXTAREA|SELECT|BUTTON|DIALOG|IFRAME)$/.test(e.tagName) && !e.matches('.g-card, .account-section')) continue;
      const o = +strong(e).toFixed(2); if (o < .02) continue; if (r.width <= 1 || r.height <= 1) continue; if (bone) { f.bars++; } const inBar = !!e.closest('.bar'), leaving = !!e.closest('.is-leaving'); if (own && !inBar && o > .3) f.words += own.length;
      if (!ids.has(e)) ids.set(e, ++n); f.p[ids.get(e)] = [Math.round(r.top * 2) / 2, Math.round(r.left * 2) / 2, Math.round(r.width * 2) / 2, Math.round(r.height * 2) / 2, o, own.slice(0, 60) || (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '.' + String(e.className && e.className.baseVal === undefined ? e.className : '').trim().split(/ +/)[0])), inBar ? 1 : 0, leaving ? 1 : 0, bone ? 1 : 0]; }
    F.push(f); requestAnimationFrame(one); }; one(); })()`;
export const END = '(() => { window.__w = false; return window.__f; })()';
/** what is wrong. Gives [kind, ms, what] lines. A move that goes on for several frames is a glide and is fine, one that is done in a single frame is a jump. o.scrolls: the page is meant to scroll */
export function read(F, o = {}) {
  const out = [], seen = new Set(), say = (k, t, x) => { const key = k + '|' + x; if (seen.has(key)) return; seen.add(key); out.push([k, t, x]); }; if (!F.length) return out;
  const real = (f) => Object.values(f.p).filter((x) => !x[8] && !x[6]), T0 = F[0].t; let had = F[0].words > 40, barsBefore = F[0].bars > 0, calm = !F[0].bars && had;
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i], t = b.t - T0;
    if (b.words < 20 && F[0].words >= 20) say('blank', t, 'words ' + b.words); if (calm && b.bars && !a.bars) say('grey bars', t, 'bars ' + b.bars);
    if (b.w !== a.w) say('scrollbar', t, `${a.w} to ${b.w}`);
    const moved = {}, gone = [];
    for (const k of Object.keys(b.p)) { const x = a.p[k], y = b.p[k]; if (!x || y[7] || x[7]) continue;
      const dy = y[0] + b.y - x[0] - a.y, dyv = y[0] - x[0], dx = y[1] - x[1], d = Math.abs(dyv) > 1 && Math.abs(dy) > 1 ? dy : Math.abs(dx) > 1 ? dx : 0;
      if (d) { const p = F[i - 2] && F[i - 2].p[k], q = F[i + 1] && F[i + 1].p[k], go = (m, n, s) => m && n && (Math.abs(n[0] - m[0]) > .4 || Math.abs(n[1] - m[1]) > .4); if (!go(p, x) && !go(y, q)) (moved[Math.round(d)] = moved[Math.round(d)] || []).push(y[5]); }
      if (Math.abs(y[4] - x[4]) > .4 && b.t - a.t < 60) { const p = F[i - 2] && F[i - 2].p[k], q = F[i + 1] && F[i + 1].p[k]; if ((!p || Math.abs(p[4] - x[4]) < .02) && (!q || Math.abs(q[4] - y[4]) < .02)) say('opacity snap', t, `${y[5].slice(0, 40)}: ${x[4]} to ${y[4]}`); }
      if (x[5] !== y[5] && /\d/.test(x[5]) && /\d/.test(y[5]) && x[5].replace(/[\d,]+/g, '#') === y[5].replace(/[\d,]+/g, '#')) say('number', t, `${x[5]} to ${y[5]}`); else if (x[5] !== y[5] && !y[8] && !x[8]) say('words', t, `${x[5]} to ${y[5]}`);
    }
    // the same words drawn anew: weaker than they were, or in another place
    const old = new Map(), often = {}; for (const f of [a, b]) for (const x of Object.values(f.p)) often[x[5]] = (often[x[5]] || 0) + 1; for (const k of Object.keys(a.p)) if (!b.p[k] && !a.p[k][7] && !a.p[k][8] && often[a.p[k][5]] < 3) old.set(a.p[k][5], a.p[k]); let again = 0, off = 0; for (const k of Object.keys(b.p)) { const y = b.p[k], x = !a.p[k] && !y[7] && old.get(y[5]); if (!x) continue; if (x[4] > .9 && y[4] < .7) again++; else if (Math.abs(y[0] + b.y - x[0] - a.y) > 1 && Math.abs(y[0] - x[0]) > 1 && y[4] > .5) off++; }
    if (again > 1) say('fades again', t, again + ' parts drawn anew'); if (off > 1) say('drawn anew elsewhere', t, off + ' parts');
    for (const [d, l] of Object.entries(moved)) say('jump', t, `${d} px, ${l.length} parts: ${l.slice(0, 3).map((x) => x.slice(0, 28)).join(' / ')}`);
    // words that were there and come back: drawn anew with a hole in between
    if (b.bars > a.bars && real(a).length > real(b).length + 3) say('bars for content', t, `${real(a).length} to ${real(b).length} parts, ${b.bars} bars`);
  }
  // a hole: most words away for some frames, then as many or more
  if (!o.fades) for (let i = 1, top = F[0].words, at = -1; i < F.length; i++) { const v = F[i].words; if (at < 0 && top > 60 && v < top * .35 && v < F[i - 1].words) at = i; if (at >= 0 && v > top * .6) { say('hole', F[at].t - T0, `${F[i].t - F[at].t} ms with ${F[at].words} letters of ${top}`); at = -1; } if (at < 0) top = Math.max(v, top * .98); }
  // the same words, gone for some frames and there again
  const last = new Map(); if (!o.leaves) F.forEach((f, i) => { const now = new Set(real(f).filter((x) => x[4] > .3 && !x[7]).map((x) => x[5])); for (const s of now) { if (last.has(s) && i - last.get(s)[0] > 1 && f.t - last.get(s)[1] < 4000 && !/^(input|img|canvas|button|div|section|\.)/.test(s)) say('gone and back', f.t - T0, `${s.slice(0, 40)} away ${f.t - last.get(s)[1]} ms`); last.set(s, [i, f.t]); } });
  if (!o.scrolls) for (let i = 1; i < F.length; i++) if (Math.abs(F[i].y - F[i - 1].y) > 1) say('scroll', F[i].t - T0, `${Math.round(F[i - 1].y)} to ${Math.round(F[i].y)}`);
  return out;
}
/** when the page stood still: the last frame in which a part came, went or moved */
export const settled = (F) => { for (let i = F.length - 1; i > 0; i--) { const a = F[i - 1], b = F[i], k = Object.keys(b.p); if (k.length !== Object.keys(a.p).length || k.some((x) => !a.p[x] || a.p[x][5] !== b.p[x][5] || Math.abs(a.p[x][0] - b.p[x][0]) > 1)) return b.t - F[0].t; } return 0; };
const wait = (n) => new Promise((r) => setTimeout(r, n));
/** one invented person in one window, with our servers ms away (all of them: the lists, applying, the job search, the API). film(act) and load(act) give { F: the frames, l: what is wrong, miss } and end by themselves when nothing is asked for any more */
export async function studio({ who = 'approved', width = 1440, ms = 0, engine: e } = {}) {
  let slow = ms, until = 0; const own = !e; e = e || await engine('chromium');
  const o = { get slow() { until = Math.max(until, Date.now() + slow); return slow; }, set slow(x) { slow = x; }, head: `<script>if (sessionStorage.getItem('film')) (function f() { if (document.body) ${WATCH}; else requestAnimationFrame(f); })()</script>` }, w = await person(who, o); w.delay = () => o.slow; if (w.api) { const f = w.api; w.api = async (...a) => { await wait(o.slow); return f(...a); }; }
  const t = await e.tab(width), idle = async (long) => { const end = Date.now() + long; await wait(700); while (Date.now() < end && Date.now() < until + 650) await wait(50); };      // 650 ms of quiet after the last answer
  const find = (s) => `[...document.querySelectorAll(${JSON.stringify(s)})].find((x) => x.getClientRects().length`;
  return { t, w, o, idle,
    async film(act, long = ms * 5 + 1500, more) { await t.js(WATCH); await wait(70); const from = await t.js('window.__f.length'); let miss = ''; try { await act(); } catch (x) { miss = x.message.slice(0, 120); } await idle(long); const F = (await t.js(END)).slice(Math.max(0, from - 1)); return { F, l: read(F, more), miss }; },
    async load(act, long = ms * 5 + 1500) { await t.js("sessionStorage.setItem('film', '1')"); await act(); await idle(long); const all = await t.js(END), F = all.slice(Math.max(0, all.findIndex((f) => f.words > 0 || f.bars > 0))); await t.js("sessionStorage.removeItem('film')"); return { F, l: read(F) }; },      // the recorder is there before anything is drawn
    async open(h) { const s = slow; slow = 0; await t.go(w.url + '/account.html' + h); await t.ready(); await wait(1300); slow = s; },
    async calm(f) { const s = slow; slow = 0; await f(); slow = s; },
    hash: (h) => t.js(`location.hash = ${JSON.stringify(h)}`), esc: () => t.key('Escape'),
    click: (s) => t.js(`(() => { const e = ${find(s)}); if (!e) throw new Error('not there: ' + ${JSON.stringify(s)}); e.click(); })()`), words: (s, x) => t.js(`(() => { const e = ${find(s)} && x.innerText.includes(${JSON.stringify(x)})); if (!e) throw new Error('no ' + ${JSON.stringify(x)}); e.click(); })()`),
    typed: (s, v) => t.js(`(() => { const e = ${find(s)}); if (!e) throw new Error('not seen: ' + ${JSON.stringify(s)}); e.focus(); e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); })()`),
    async close() { await t.close(); w.close(); if (own) await e.close(); } };
}
