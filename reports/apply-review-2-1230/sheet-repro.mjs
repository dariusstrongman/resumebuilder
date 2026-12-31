// Faults of 12-30 on the one screen with all questions. Copy into scripts/ of a checkout of cloud/apply-join-sheet-1230, then: node scripts/sheet-repro.mjs --width 1440 --only "<name of a part>". It prints what the page says and what the stand-in server holds.
// test-apply-page.mjs (12-30): applying from the dashboard, on the real page with invented people and jobs and a stand-in for our server.
//   node scripts/test-apply-page.mjs [--browser chromium|webkit] [--width 1440|390] [--only part] [--shots folder]       exit 1 on any failure
import { engine } from './dashboard_world.mjs';
import { KINDS } from './job_feed/apply_stub.mjs';
import { applyWorld, shut } from './job_feed/apply_world.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 500)); } };
const e = await engine(arg('--browser') || 'chromium');
for (const width of arg('--width') ? [+arg('--width')] : [1440, 390]) {
  const N = `${e.name.split(' ')[0]} ${width} `;
  async function part(name, o, f) {
    if (arg('--only') && arg('--only') !== name && arg('--only') !== name.replace(/(real server), .*/, '$1')) return;
    const w = await applyWorld({ quick: true, me: { profile: {}, facts: { setup: 2 }, yes: null, approved: 4e12 }, ...o }), t = await e.tab(width), S = w.stub; let step = 'open', shots = 0;
    const V = "document.querySelector('#applyHost')", h = {
      at: (s) => { step = s; }, S, w, t, view: () => t.js(V + '.innerText'), h1: (words) => t.until(`(${V}.querySelector('h1') || {}).textContent === ${JSON.stringify(words)}`).catch(async () => { throw new Error('wanted "' + words + '", saw: ' + (await t.js(V + '.innerText')).slice(0, 300)); }),
      press: async (words, where = '#applyHost') => { await h.tap(words, where); if (words === 'Apply for me' && !h.stay) { await t.until("document.querySelector('.ap-bar:not([hidden]) button')"); await h.tap('', '.ap-bar'); await t.until("location.hash.startsWith('#apply/')"); } },
      tap: async (words, where = '#applyHost') => { await t.until(`[...document.querySelectorAll(${JSON.stringify(where + ' button')})].some((b) => (${!words} || b.textContent.trim() === ${JSON.stringify(words)}) && !b.disabled && b.getClientRects().length)`).catch(() => { throw new Error('no button ' + words); }); await t.js(`document.querySelectorAll('[data-test-go]').forEach((b) => b.removeAttribute('data-test-go')); [...document.querySelectorAll(${JSON.stringify(where + ' button')})].find((b) => (${!words} || b.textContent.trim() === ${JSON.stringify(words)})).setAttribute('data-test-go', '')`); await t.click('[data-test-go]'); },
      shot: async (id) => { ok(N + name + ' ' + id + ': nothing wider than the screen', await t.js('document.documentElement.scrollWidth <= innerWidth')); if (arg('--shots')) await t.shot(`${arg('--shots')}/${width}-${++shots}-${name.replace(/[ :,]+/g, '-')}-${id}.png`); },
      posts: (what) => S.log.filter(([m, p]) => m === 'POST' && p.endsWith(what)),
      openJob: async (i = 0) => { await t.until(`document.querySelectorAll('.jf-job').length > 3`); await t.js(`location.hash = '#feed/' + window.__gh(${i})`); await t.until("document.querySelector('.jf-bar .submit-btn')"); }
    };
    try {
      await t.go(w.page); await t.ready();
      await t.js("window.__gh = (i) => [...document.querySelectorAll('.jf-job')].map((b) => +b.dataset.id)[i]");
      await f(h); ok(N + name + ': no script errors', !(await t.js('window.__errs')).length, await t.js('window.__errs'));
    } catch (x) { ok(N + name + ' at ' + step, false, x.message); if (arg('--shots')) await t.shot(`${arg('--shots')}/FAIL-${width}-${name.replace(/[ :,]+/g, '-')}.png`).catch(() => {}); }
    await t.close(); w.close();
  }
  // the job in the list whose page our server can fill in
  const ROUGH = 'i like helpng people and i work realy hard';
  const sheet = (h) => h.t.until("/still asks$/.test((document.querySelector('#applyHost h1') || {}).textContent)", 15000), tapIn = (h, ask, words) => h.t.js(`(() => { const q = [...document.querySelectorAll('.ap-q')].find((x) => x.querySelector('.ap-q__w').textContent.startsWith(${JSON.stringify(ask)})); [...q.querySelectorAll('button')].find((b) => b.textContent === ${JSON.stringify(words)}).click(); })()`);
  const green = async ({ t }) => { await t.until("document.querySelectorAll('.jf-job').length > 3"); const ids = await t.js("[...document.querySelectorAll('.jf-job')].map((b) => +b.dataset.id)"); for (const id of ids) { await t.js(`location.hash = '#feed/${id}'`); await t.until(`document.querySelector('.jf-bar .submit-btn') && location.hash === '#feed/${id}'`); await wait(60); if (await t.js("[...document.querySelectorAll('.jf-bar button')].some((b) => b.textContent === 'Apply for me')")) return id; } throw new Error('no job to apply to'); };
const say = (l, v) => console.log(N + '>> ' + l, JSON.stringify(v)), toast = (h) => h.t.text('#toast');
KINDS.two = { asks: [KINDS.full.asks[0], { ask: 'Describe your last job.', kind: 'long', options: [] }], agrees: [] };
KINDS.days = { asks: [KINDS.full.asks[0], { ask: 'Which days are you unavailable to work?', kind: 'text', options: [] }], agrees: [] };
KINDS.pick = { asks: [KINDS.full.asks[0], { ask: 'Which store do you prefer?', kind: 'choice', options: ['North', 'South'] }], agrees: [] };
const start = async (h) => { await green(h); await h.press('Apply for me', '.jf-bar'); await h.t.until("/still asks$/.test((document.querySelector('#applyHost h1') || {}).textContent)", 9000); }, put = (h, sel, v) => h.t.js(`(() => { const i = document.querySelector('${sel}'); i.focus(); i.value = ${JSON.stringify(v)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await part('S1 remember unticked', { kinds: ['two'] }, async (h) => { const { t, S } = h; await start(h); await h.press('Yes'); await wait(700); const before = S.me.facts; await t.js("[...document.querySelectorAll('#applyHost .ap__keep')].find((l) => /Remember my answers/.test(l.textContent)).querySelector('input').click()"); await wait(900); say('S1', { before, after: S.me.facts, kept: [...S.kept.keys()], toast: await toast(h), calls: S.log.filter(([m]) => m !== 'GET').map(([m, p]) => m + ' ' + p.replace(/[0-9a-f-]{36}/, 'ID')) }); });
await part('S2 emptied, then reload', { kinds: ['two'] }, async (h) => { const { t, S } = h; await start(h); await h.press('Yes'); await put(h, '#applyHost textarea', 'I was fired from Acme.'); await wait(700); await put(h, '#applyHost textarea', ''); await wait(700); const v = await h.view(); await t.reload(); await t.ready(); await wait(2000); say('S2', { togo: /1 answer to go/.test(v), after: (await h.view()).slice(0, 700), rows: [...S.jobs.values()][0].rows.slice(-2) }); });
await part('S3 unavailable, never touched', { kinds: ['days'], me: { profile: {}, facts: { setup: 2, avail: 'Monday to Friday, any shift' }, yes: null, approved: 4e12 } }, async (h) => { const { t, S } = h; await start(h); await h.press('Yes'); await wait(500); say('S3 shows', (await h.view()).slice(-330)); await h.press('Send'); await wait(1500); say('S3', { rows: [...S.jobs.values()][0].rows.slice(-2), state: [...S.jobs.values()][0].state, avail: S.me.facts.avail }); });
await part('S4 other choices after a change', { kinds: ['pick'] }, async (h) => { const { t, S } = h; await start(h); await h.press('Yes'); await h.press('South'); await wait(600); const j = [...S.jobs.values()][0]; j.asks = [KINDS.full.asks[0], { ask: 'Which store do you prefer?', kind: 'choice', options: ['East', 'West'] }]; j.seen = 'changed1'; await t.js("document.dispatchEvent(new Event('visibilitychange'))"); await wait(1500); say('S4 shows', { view: (await h.view()).slice(-600), on: await t.js("[...document.querySelectorAll('#applyHost .is-on')].map((b) => b.textContent)") }); });
}
await shut(); process.exit(bad ? 1 : 0);
