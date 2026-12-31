// test-switch-frames.mjs (12-31): All, Near you, Remote on "Jobs for you", every frame, with our server 0, 400 and 1500 ms away, 1440 and 390 wide. Nothing may flash, move or fall to grey bars, and a list seen before is there at once.
//   node scripts/test-switch-frames.mjs [--browser chromium|webkit] [--width 1440|390] [--ms 0|400|1500] [--shots DIR]      exit 1 on any fault. Invented person `sides` of dash_people.mjs, nothing leaves this computer
import { mkdirSync } from 'node:fs';
import { engine } from './dashboard_world.mjs';
import { person, shut } from './dash_people.mjs';
import { RECORD, STOP, faults } from './frames.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, SHOTS = arg('--shots'), wait = (ms) => new Promise((r) => setTimeout(r, ms)); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const soon = (F, f) => !!f && (f.t <= 60 || F.indexOf(f) <= 3);      // in the next frames: a slow test browser draws one every 90 ms
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? 'nothing').slice(0, 600)); };
const PARTS = { title: '.jf-title h1', chips: '.jf-chips', change: '.jf-change', sort: '.jf-sorted', switch: '.jf-where', list: '.jf-list', row: '.jf-job', job: '.jf-one', name: '.jf-one h2' }, ENG = arg('--browser') || 'chromium', e = await engine(ENG);
for (const width of arg('--width') ? [+arg('--width')] : [1440, 390]) for (const ms of arg('--ms') ? [+arg('--ms')] : [0, 400, 1500]) {
  const phone = width < 900, o = { slow: 0 }, w = await person('sides', o), t = await e.tab(width), N = `${width} px, ${ms} ms: `;
  const press = (k) => t.js(`document.querySelector('.jf-where [data-k=${k}], .jf-where button:nth-child(${{ all: 1, near: 2, remote: 3 }[k]})').click()`), rows = () => t.js("[...document.querySelectorAll('.jf-job')].map((b) => (/Remote/.test(b.innerText) ? 'r' : 'n')).join('')"), idle = () => t.until("!document.querySelector('.jf-body[aria-busy], .jf-one[aria-busy]')", 9000);
  const film = async (name, act, long, more = {}) => { await t.js(RECORD(PARTS, '#feedView')); await wait(60); const from = await t.js('window.__frames.length'); await act(); await wait(long); const F = await t.js(STOP), cut = F.slice(Math.max(0, from - 1)), t0 = cut[0].t; cut.forEach((f) => { f.t -= t0; }); const l = faults(cut, { fixed: phone ? ['title', 'chips', 'change', 'sort', 'switch', 'list'] : ['title', 'chips', 'change', 'sort', 'switch', 'list', 'job'], page: !phone, ...more }); ok(N + name + ': nothing flashes or moves', !l.length, l); return cut; };
  try {
    await t.go(w.url + '/account.html#feed'); await t.ready(); await t.until("window.ATSJobFeed && ATSJobFeed.live && document.querySelector('.jf-where') && !document.querySelector('.jf-body[aria-busy]')", 12000); if (!phone) await t.until("document.querySelector('.jf-one .jf-bar')", 9000); await wait(500);
    // not here yet
    o.slow = ms; let F = await film('first press on Remote', () => press('remote'), ms + ms + 900); ok(N + 'the button is marked at once', soon(F, F.find((f) => f.on.startsWith(F.at(-1).on))), F.slice(0, 6).map((f) => [f.t, f.on])); ok(N + 'only remote jobs', /^r+$/.test(await rows()), await rows()); await idle(); if (SHOTS) await t.shot(`${SHOTS}/remote-${width}-${ms}.png`);
    // seen before: there while our server is still far away
    o.slow = 0; await press('all'); await idle(); await press('near'); await idle(); await wait(800); o.slow = 3000; F = await film('back to All', () => press('all'), 700); const at = F.find((f) => f.p.title[4] !== F[0].p.title[4]); ok(N + 'a list seen before is there in the next frames', soon(F, at), at && [at.t, F.indexOf(at)]);
    // quick presses: the last one counts, and the lists of the others do not come later
    o.slow = ms; await film('five quick presses', async () => { for (const k of ['near', 'remote', 'all', 'near', 'remote']) { await press(k); await wait(40); } }, ms + ms + 900); ok(N + 'the last press counts', /^r+$/.test(await rows()), await rows());
    const l = (w.asked || []).filter((b) => b.action === 'list').length; ok(N + 'not more questions than needed', l <= 14, l);
  } catch (x) { ok(N + 'at the end', false, x.message); }
  await t.close(); w.close();
}
await e.close(); await shut(); console.log(bad ? `${bad} of ${n} FAILED` : `all ${n} good`); process.exit(bad ? 1 : 0);
