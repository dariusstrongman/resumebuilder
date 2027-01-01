// test-dash-details.mjs (12-31): what the owner's eye found on the joined dashboard, each as a rule for every tab and every invented person, and the lines that tie the six parts together.
//   node scripts/test-dash-details.mjs [--browser chromium|webkit] [--width 1440|1024|390] [--only part]      exit 1 on any failure
import { engine } from './dashboard_world.mjs';
import { person, shut } from './dash_people.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), Q = JSON.stringify;
let n = 0, bad = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, Q(seen ?? '').slice(0, 600)); } };
const e = await engine(arg('--browser') || 'chromium'), ALL = ['feed', 'jobs', 'autopilot', 'resumes', 'plan', 'answers', 'search', 'settings', 'api', 'privacy'];
for (const width of arg('--width') ? [+arg('--width')] : [1440, 1024, 390]) {
  async function part(name, who, f) {
    if (arg('--only') && arg('--only') !== name) return;
    for (const p of who) { const N = `${e.name.split(' ')[0]} ${width} ${name}, ${p}: `, w = await person(p), t = await e.tab(width); let at = 'open';
      const h = { N, p, w, t, go: async (hash) => { await t.go(w.url + '/account.html' + hash); await t.ready(); await wait(900); }, tab: async (k) => { at = k; await t.js(`location.hash = '#${k}'`); await wait(900); } };
      try { await f(h); const errs = await t.js('window.__errs'); ok(N + 'no script errors', !errs || !errs.length, errs); } catch (x) { ok(N + 'at ' + at, false, x.message); } await t.close(); w.close(); }
  }
  const TABS = "[...document.querySelectorAll('#accountTabs [role=tab]')].filter((x) => x.getClientRects().length)";
  await part('order', ['pro'], async ({ N, t, go }) => {      // the order has a name that is true: a nearer job may stand over one with a higher match
    await go('#feed'); await t.until("document.querySelector('.jf-job')", 12000); const s = await t.js("[document.querySelector('.jf-sorted').textContent, [...document.querySelectorAll('.jf-job .jf-ring')].map((x) => parseInt(x.textContent)).filter((x) => x > 0)]"), falls = s[1].every((x, i, a) => !i || a[i - 1] >= x);
    ok(N + 'it is called "Best match" only when the percent falls all the way down', !/Best match/.test(s[0]) || falls, s); ok(N + 'newest first, and the other order by its true name', /Newest/.test(s[0]) && /Best for you/.test(s[0]) && await t.js("document.querySelector('.jf-sort [aria-pressed=true]').dataset.k") === 'new', s[0]);
  });
  await part('company', ['pro'], async ({ N, t, go }) => {      // a long company name is cut without a comma left alone
    await go('#feed'); await t.until("document.querySelector('.jf-job')", 12000); const l = await t.js("[...document.querySelectorAll('.jf-who')].map((x) => { const f = x.querySelector('.jf-firm'), c = x.querySelector('.jf-town'); return { firm: f.textContent, town: c && c.textContent, comma: getComputedStyle(f, '::after').content, cut: f.scrollWidth > f.clientWidth }; })");
    ok(N + 'the comma belongs to the company, so it goes when the name is cut', l.length && l.every((x) => !x.town || !/^\s*,/.test(x.town) && /,/.test(x.comma)), l.slice(0, 5)); ok(N + 'one of them is long enough to be cut', l.some((x) => x.cut), l.map((x) => x.cut));
  });
  await part('sent today', ['pro'], async ({ N, t, go }) => {      // the number and the rows under it
    await go('#autopilot'); await t.until("document.querySelector('.au-live h2')", 12000); await wait(600); const s = await t.js("[document.querySelector('.au-live h2').textContent, document.querySelectorAll('.au-live .au-sl > div:not(.is-at):not(.au-mt)').length]"), k = parseInt(s[0]) || 0; ok(N + 'as many rows as it says', /sent (yet )?today/.test(s[0]) && s[1] === k, s);
  });
  await part('tabs', ['go', 'pro', 'new', 'pack', 'none'], async ({ N, p, t, go, tab }) => {      // on a page without a tab none is bright, and between two tabs there is no hole
    await go('#resumes'); await t.click('#tabResumes'); await wait(300);
    for (const k of ALL) { if (k === 'autopilot' && p !== 'pro') continue; await tab(k); await t.js("document.activeElement && document.activeElement.blur(); document.getAnimations().forEach((a) => { try { a.finish(); } catch (e) {} })"); const OWN = { feed: 'Jobs', jobs: 'Applications', autopilot: 'Autopilot', resumes: 'Resumes' }[k] || '';
      const s = await t.js(TABS + ".map((x) => ({ name: x.firstChild.textContent, on: x.getAttribute('aria-selected') === 'true', hover: x.matches(':hover'), color: getComputedStyle(x).color, left: x.getBoundingClientRect().left, end: x.getBoundingClientRect().right, pad: parseFloat(getComputedStyle(x).paddingRight), last: Math.max(...[...x.childNodes].filter((y) => y.nodeType === 3 || y.classList.contains('tab-n') && y.textContent).map((y) => { const r = document.createRange(); r.selectNode(y); return r.getBoundingClientRect().right; })) }))");
      ok(N + k + ': only its own tab is chosen', s.filter((x) => x.on).map((x) => x.name).join() === OWN, s.map((x) => [x.name, x.on])); const quiet = s.filter((x) => !x.on && !x.hover); ok(N + k + ': the others are all as quiet', new Set(quiet.map((x) => x.color)).size <= 1 && s.filter((x) => x.on).every((x) => x.color !== (quiet[0] || {}).color), s.map((x) => [x.name, x.color, x.hover]));
      if (width > 900) ok(N + k + ': no hole between two tabs', s.every((x, i) => (!i || x.left - s[i - 1].end < 6) && x.end - x.last - x.pad < 6), s.map((x) => [x.name, Math.round(x.left), Math.round(x.last), Math.round(x.end)])); }
  });
  const LATE = "(() => { const now = Date.now; Date.now = () => now() + 6 * 6e4; })()", BAR = "document.querySelector('.ap-bar:not([hidden])')";      // the code of the approved person runs 14 minutes: six minutes on, its last ten have begun
  await part('code card', ['approved'], async ({ N, t, go, tab }) => {      // the small card: only in the last minutes of a code, never on Applications, closed for good with its button
    await go('#feed'); await wait(1500); ok(N + 'not yet, with 14 minutes left', !(await t.js(BAR + ' && true'))); await t.js(LATE); await tab('resumes'); await t.until(BAR, 15000);
    const r = await t.js(`(() => { const b = ${BAR}.getBoundingClientRect(), foot = [...document.querySelectorAll('.acc-tabs')].filter((x) => getComputedStyle(x).position === 'fixed').map((x) => x.getBoundingClientRect().top)[0] || innerHeight; return [b.width, innerWidth - b.right, foot - b.bottom, b.left]; })()`); ok(N + 'small, at the bottom right, above the tabs', r[0] <= 340 && r[1] >= 0 && r[1] <= 40 && r[2] >= 0 && r[2] <= 40, r);
    await tab('jobs'); ok(N + 'not on Applications', !(await t.js(BAR + ' && true'))); await tab('plan'); await t.until(BAR, 6000); await t.js("(() => { const b = [...document.querySelectorAll('.ap-bar button')].find((x) => /close/i.test((x.getAttribute('aria-label') || '') + x.title + x.className) || x.textContent.trim() === '\u00d7'); b.click(); })()"); await wait(400); await tab('resumes'); await wait(1200); ok(N + 'closed, it stays closed', !(await t.js(BAR + ' && true')));
  });
  await part('room', ['approved'], async ({ N, t, go, tab }) => {      // the small card lies over the foot of the screen: the end of every page can be scrolled above it
    await go('#feed'); await t.js(LATE); await tab('resumes'); await t.until(BAR, 15000); let seen = 0;
    for (const k of ALL) { await tab(k); await t.js('scrollTo(0, document.documentElement.scrollHeight)'); await wait(250);
      const s = await t.js("(() => { const up = [...document.querySelectorAll('.ap-bar, .acc-tabs')].filter((x) => x.getClientRects().length && getComputedStyle(x).position === 'fixed').map((x) => x.getBoundingClientRect().top), top = Math.min(innerHeight, ...up), all = [...document.querySelectorAll('.acc-body a, .acc-body button, .acc-body p, .acc-body b, .acc-body h2, .acc-body input, footer a, footer p')].filter((x) => x.getClientRects().length && !x.closest('.ap-bar, .acc-tabs, .toast, .jf-roll, .jf-one, .jf-main, [inert]') && getComputedStyle(x).visibility !== 'hidden'); let low = 0, who = ''; all.forEach((x) => { const b = x.getBoundingClientRect().bottom; if (b > low) { low = b; who = x.textContent.slice(0, 40); } }); return { top: Math.round(top), low: Math.round(low), who: who, bar: !!document.querySelector('.ap-bar:not([hidden])') && !!document.querySelector('.ap-bar').getClientRects().length }; })()"); if (s.bar) seen++;
      ok(N + k + ': the last line stands above it', s.low <= s.top + 1, s); if (k === 'feed' && width > 900) { const g = await t.js("(() => { const o = document.querySelector('.jf-one'); o.scrollTop = o.scrollHeight; const l = [...o.querySelectorAll('p, a, li, button, b')].filter((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden').map((x) => x.getBoundingClientRect()).sort((a, b) => b.bottom - a.bottom)[0], c = document.querySelector('.ap-bar').getBoundingClientRect(); return [Math.round(l.bottom), Math.round(c.top), Math.round(l.right), Math.round(c.left)]; })()"); ok(N + 'the end of the open job can be read beside or above it', g[0] <= g[1] + 1 || g[2] <= g[3] + 1, g); } }
    ok(N + 'the line was there', seen > 5, seen);
    if (width < 900) { await tab('feed'); await t.js("document.querySelector('.jf-job').click()"); await wait(1500); await t.js('scrollTo(0, document.documentElement.scrollHeight)'); await wait(300); const s = await t.js("(() => { const top = Math.min(...[...document.querySelectorAll('.ap-bar, .jf-main')].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect().top)), l = [...document.querySelectorAll('.jf-one p, .jf-one a, .jf-one li, .jf-one button')].filter((x) => x.getClientRects().length && !x.closest('.jf-main')).map((x) => x.getBoundingClientRect().bottom); return [Math.round(top), Math.round(Math.max(...l))]; })()"); ok(N + 'one job on a phone: its end too', s[1] <= s[0] + 1, s); }
  });
  await part('wired', ['pro'], async ({ N, w, t, go, tab }) => {
    await go('#feed'); await t.until("document.querySelector('.jf-job')", 12000);
    ok(N + 'the list hands over the address of a job', await t.js("(() => { const b = document.querySelector('.jf-job'); return !!b; })()"));
    // busy: the panel keeps counting and asks again when the server said so
    const was = w.feed; let asked = []; w.feed = async (b) => { if (b.action === 'count') { asked.push(Date.now()); if (asked.length < 3) return { status: 503, headers: { 'Retry-After': '2' }, body: { ok: false, why: 'busy' } }; } return was(b); };
    await t.js("document.querySelector('.jf-change').click()"); await t.until("document.querySelector('.js-side')", 9000); await wait(1200); const mid = await t.js("document.querySelector('.js-side').innerText"); ok(N + 'busy: it says Counting, no error and no zero', /Counting/.test(mid) && !/\b0 jobs|Nothing fits|try again|not answer/i.test(mid), mid);
    await t.until("/\\d/.test(document.querySelector('.js-side').innerText) && !/Counting/.test(document.querySelector('.js-side').innerText)", 15000); ok(N + 'and it asked again by itself', asked.length >= 3, asked.length); w.feed = was;
  });
  await part('did you apply', ['go'], async ({ N, t, go }) => {
    await go('#feed'); await t.until("document.querySelector('.jf-job')", 12000); if (width < 900) { await t.js("document.querySelector('.jf-job').click()"); await wait(900); } await t.until("document.querySelector('.jf-one h2, .jf-one h1')", 9000);
    const s = await t.js("(() => { let d = null; document.addEventListener('atshack:went', (e) => { d = e.detail; }); const a = document.createElement('a'); a.target = '_blank'; a.href = 'https://jobs.example.com/x'; a.textContent = 'Apply on their site'; a.addEventListener('click', (e) => e.preventDefault()); document.querySelector('.jf-one').append(a); a.click(); a.remove(); return d; })()"); ok(N + 'their site was opened: Applications is told which job', s && s.id && s.title && s.url === 'https://jobs.example.com/x', s);
  });
}
await e.close?.(); await shut(); console.log(`${n - bad} of ${n} checks pass`); process.exit(bad ? 1 : 0);
