// test-tab-overlap.mjs (01-01): switching tabs never shows two tabs' words at once. Looks at every painted frame after a press, with the server answering at once and after 400 ms.
// Every piece of text on the screen belongs to the page (tab) it stands in; a frame is bad when words of two pages are to be seen. More than a tenth of a second without any words is bad too.
//   node scripts/test-tab-overlap.mjs [--browser chromium|webkit] [--width 1440|390] [--ms 0|400] [--who free-new|pro] [--flow]      --flow: the same on account-flow.html, the page for accounts with the mark apply. exit 1 on any failure
const FLOW = process.argv.includes('--flow'), PAGE = FLOW ? '/account-flow.html' : '/account.html', { engine, world } = await import(FLOW ? './flow_world.mjs' : './dashboard_world.mjs');
import { STATES } from './dash_states.mjs';
import { person, shut } from './dash_people.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const e = await engine(arg('--browser') || 'chromium'); let bad = 0, n = 0;
const WATCH = `(() => { const F = window.__frames = []; let on = true; window.__stop = () => { on = false; return F; };
  const PAGES = '#feedView,#jobsView,#autopilotHost,#resumesView,#planView,#settingsView,#viewHost,#applyHost,.is-leaving';
  const solid = (n) => { for (let o = 1; n && n.nodeType === 1; n = n.parentElement) { const c = getComputedStyle(n); if (c.visibility === 'hidden' && o === 1) return 0; o *= +c.opacity; if (o < .02) return 0; if (n === document.documentElement) return o; } return 1; };
  const look = () => { if (!on) return; const seen = [];
    for (const p of document.querySelectorAll(PAGES)) { if (!p.getClientRects().length || p.parentElement.closest(PAGES)) continue; const w = document.createTreeWalker(p, 4); let t, k = 0, top = 1e9; while ((t = w.nextNode()) && k < 3) { if (!t.data.trim()) continue; const r = document.createRange(); r.selectNodeContents(t); const b = r.getBoundingClientRect(); if (b.width < 3 || b.height < 3 || b.bottom < 60 || b.top > innerHeight || !solid(t.parentElement) || t.parentElement.closest('.visually-hidden')) continue; k++; top = Math.min(top, b.top); }
      if (k) seen.push((p.id || 'copy') + (p.classList.contains('is-leaving') ? ' (leaving)' : '')); }
    F.push([Math.round(performance.now()), seen.join(' + '), seen.length]); requestAnimationFrame(look); };
  requestAnimationFrame(look); })()`;
for (const width of arg('--width') ? [+arg('--width')] : [1440, 390]) for (const ms of arg('--ms') ? [+arg('--ms')] : [0, 400]) for (const who of arg('--who') ? [arg('--who')] : ['free-new', 'pro']) {
  const w = FLOW ? await world({ ...STATES[who === 'pro' ? 'chosen' : 'free-new'], user: STATES.chosen.user }) : who === 'pro' ? await person('pro') : await world(structuredClone({ ...STATES[who], fail: null, feed: null, apply: null })), late = (f) => f && (async (...a) => { await wait(ms); return f(...a); });      // pro: with Jobs and Autopilot
  w.feed = late(w.feed); w.apply = late(w.apply); w.delay = () => ms;
  const t = await e.tab(width); await t.go(w.url + PAGE + '#jobs'); await t.ready(); if ((await t.js('location.pathname')) !== PAGE) { bad++; console.log('FAIL not on', PAGE); }
  const tabs = who === 'pro' ? ['feed', 'jobs', 'autopilot', 'resumes', 'plan', 'settings', 'feed', 'resumes', 'autopilot', 'jobs'] : ['resumes', 'jobs', 'plan', 'settings', 'resumes', 'plan', 'jobs'];
  for (const [round, quick] of [['first visit', 0], ['again', 0], ['quickly', 90]]) { let two = 0, none = 0, all = 0, what = new Set();
    for (const to of tabs) { await t.js(WATCH); await t.js(`location.hash = '#${to}'`); await wait(quick || 450 + ms); const F = (await t.js('__stop()')).slice(1); all += F.length; for (const f of F) { if (f[2] > 1) { two++; what.add(f[1]); } if (!f[2]) none++; } }
    n++; const good = !two && none <= 6;      // Autopilot draws itself when it is first opened: its white outline may stand there for a tenth of a second
    if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', `${e.name.split(' ')[0]} ${width}, ${ms} ms, ${who}, ${round}: ${all} frames, ${two} with two pages, ${none} with no words`, good ? '' : [...what].join(' | ')); }
  const errs = await t.js('window.__errs'); if (errs.length) { bad++; console.log('FAIL script errors', errs); }
  await t.close(); w.close();
}
await e.close(); await shut(); console.log(bad ? bad + ' of ' + n + ' failed' : 'all ' + n + ' good'); process.exit(bad ? 1 : 0);
