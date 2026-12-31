// Faults of 12-30 on the background page. Copy into scripts/ of a checkout of cloud/apply-join-1230, then: APPLY_SERVER=<checkout of the server branch> node scripts/join-repro.mjs --width 1440 --only "<name of a part>". It prints what the page says and what the server holds.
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
  const green = async ({ t }) => { await t.until("document.querySelectorAll('.jf-job').length > 3"); const ids = await t.js("[...document.querySelectorAll('.jf-job')].map((b) => +b.dataset.id)"); for (const id of ids) { await t.js(`location.hash = '#feed/${id}'`); await t.until(`document.querySelector('.jf-bar .submit-btn') && location.hash === '#feed/${id}'`); await wait(60); if (await t.js("[...document.querySelectorAll('.jf-bar button')].some((b) => b.textContent === 'Apply for me')")) return id; } throw new Error('no job to apply to'); };

KINDS.unav = { asks: [{ ask: 'Which days are you unavailable to work?', kind: 'text', options: [] }], agrees: [] };
const say = (l, v) => console.log(N + '>> ' + l, JSON.stringify(v));
const toast = (h) => h.t.text('#toast');
await part('R1 again, went out, answer lost', { kinds: ['broken'] }, async (h) => { const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await t.until("[...document.querySelectorAll('#applyHost button')].some((b) => b.textContent === 'Start again')", 9000);
  S.ends = { sent: 'yes' }; S.lose = (m) => m === 'DELETE'; await h.press('Start again'); await wait(1000); S.lose = null; await wait(12000); say('R1', { page: await h.view(), toast: await toast(h), onServer: S.jobs.size, stage: h.w.t.applications.map((a) => a.status) }); });
await part('R2 again while a look is on its way', { kinds: ['broken', 'plain'] }, async (h) => { const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await t.until("[...document.querySelectorAll('#applyHost button')].some((b) => b.textContent === 'Start again')", 9000);
  const o = S.answer; let hold = true; S.answer = async (m, p, b) => { const a = await o(m, p, b); if (hold && m === 'GET' && p === 'jobs') await wait(900); return a; }; await t.js("document.dispatchEvent(new Event('visibilitychange'))"); await wait(200); await h.press('Start again'); await wait(1500); hold = false; await wait(5000); say('R2', { page: await h.view(), toast: await toast(h), posts: h.posts('jobs').length, onServer: S.jobs.size, top: await t.text('#applyTop') }); });
await part('R6 again while the server is still closing', { kinds: ['broken', 'plain'] }, async (h) => { const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await t.until("[...document.querySelectorAll('#applyHost button')].some((b) => b.textContent === 'Start again')", 9000);
  say('R6 before', h.w.t.applications.map((a) => a.status)); S.slow = (m) => m === 'DELETE' ? 2500 : 0; await h.press('Start again'); await wait(500); await t.js("document.dispatchEvent(new Event('visibilitychange'))"); await wait(7000); say('R6', { page: (await h.view()).slice(0, 300), toast: await toast(h), posts: h.posts('jobs').length, onServer: S.jobs.size, top: await t.js("document.querySelector('#applyTop').hidden") }); });
for (const what of ['R10 both boxes, real server', 'R7 ask me first, real server', 'R8 turn it off, real server']) { if (arg('--only') && arg('--only') !== what) continue; const R = await (await import('./job_feed/apply_first.mjs')).applyFirst(process.env.APPLY_SERVER, 'aaaaaaaa-0000-4000-8000-000000000001', { from: 720001, plan: { code: undefined, slow: 6000 }, slots: 2, most: 6, limit: 25, lane: true });
  await R.answer('PUT', 'me', { me: { profile: {}, facts: { setup: 2 }, yes: null, approved: 4e12 } }); R.log.length = 0; const there = async () => ((await R.answer('GET', 'jobs')).body.jobs || []).map((j) => [j.state, j.code, j.why, j.canAgain, !!j.consent]);
  await part(what, { stub: R }, async (h) => { const { t } = h; h.stay = true; const box = "document.querySelector('.ap-allow input')"; await green(h); await t.until(box, 9000).catch(async () => { await t.reload(); await t.ready(); await green(h); await t.until(box, 9000); }); await t.click('.ap-allow label'); if (/R8|R10/.test(what)) await t.click('.ap-allow label:nth-of-type(2)'); await h.tap('Apply for me', '.jf-bar'); await wait(1500);
    if (/R10/.test(what)) { say('R10 kind', h.posts('jobs')[0][2].applications[0].consent.kind); } else if (/R7/.test(what)) { const id = h.posts('jobs')[0][2].applications[0].id; await t.js(`location.hash = '#apply/${id}'`); await h.press('Ask me before you send it'); } else { await t.js("location.hash = '#answers'"); await h.press('Turn it off'); }
    await wait(1200); say(what + ': said', await toast(h)); await wait(14000); say('server after 15 s', await there()); await t.js("location.hash = '#jobs'"); await wait(800); say('list', (await t.text('#applyTop')).slice(0, 400)); say('page', (await h.view()).slice(0, 300)); }); await R.stop(); }
await part('R3 unavailable days', { kinds: ['unav'] }, async (h) => { const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Which days are you unavailable to work?'); say('R3 box', await h.view()); await t.js("document.querySelector('#applyHost .ap__keep input').checked") && 0; await t.type('#applyHost textarea, #applyHost input[type=text]', 'Sundays'); await h.press('Next'); await wait(800); say('R3 saved', S.me); });
await part('R4 switched off on the phone', { kinds: ['plain', 'plain'], consent: true }, async (h) => { const { t, S } = h; h.stay = true; S.consent = { on: true, version: 'v1', words: 'Send my application to <company> without asking me again.', all: Date.now() }; await t.reload(); await t.ready(); await green(h); await wait(1000); S.consent = { ...S.consent, all: null }; await h.tap('Apply for me', '.jf-bar'); await wait(5000); say('R4', { bar: await t.text('.jf-bar'), consent: h.posts('jobs')[0][2].applications[0].consent, states: [...S.jobs.values()].map((j) => j.state) }); });
await part('R5 an answer the server refused', { kinds: ['one'] }, async (h) => { const { t, S } = h; await green(h); await h.press('Apply for me', '.jf-bar'); await h.h1('Are you authorized to work in the United States?'); S.fail = (m, p) => /answer$/.test(p) ? 500 : 0; await h.press('Yes'); await wait(1500); say('R5', { page: await h.view(), toast: await toast(h) }); await t.reload(); await t.ready(); await wait(2500); say('R5 after', await h.view()); });
}
await shut(); process.exit(bad ? 1 : 0);
