// autopilot_side.mjs (12-31): pictures of the real Autopilot page in every state, to lay beside the approved master. Invented people and jobs, a stand-in for our server.
//   node scripts/autopilot_side.mjs <folder> [--width 1440] [--state live] [--theme]
import { engine } from './dashboard_world.mjs';
import { applyWorld, shut } from './job_feed/apply_world.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { autopilotStub, masterDay, ANSWERED, SELL } from './job_feed/autopilot_stub.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, wait = (ms) => new Promise((r) => setTimeout(r, ms)), dir = process.argv[2];
// always one in the afternoon in Dallas, here and in the browser, so the times in the pictures are the master's
process.env.TZ = 'America/Chicago'; const one = new Date(); one.setHours(13, 0, 0, 0); const SHIFT = one - Date.now(), real = Date.now; Date.now = () => real() + SHIFT;
const CLOCK = `<script>(() => { const D = Date, S = ${SHIFT}; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + S); } static now() { return D.now() + S; } }; })()</script>`;
const e = await engine(arg('--browser') || 'chromium'), D = () => masterDay();
const S = {
  live: { state: 'running', live: true, fits: 14, sendable: 7, log: D(), today: { sent: 2, skipped: 1, waiting: 1, yours: 1 }, rules: { shifts: [] } }, on: { state: 'running', fits: 14, sendable: 7, log: D(), today: { sent: 3, skipped: 1, waiting: 0, yours: 1 }, rules: { shifts: [] } }, pause: { state: 'paused', fits: 14, sendable: 7, log: { ...D(), sent: D().sent.slice(1) }, today: { sent: 2, skipped: 1, waiting: 0, yours: 1 }, rules: { shifts: [] } }, new: { fits: 14, sendable: 7, start: { titles: ['Store manager'], pay: 22, remote: 'also' } }, pack: { kind: 'pack' }, free: { kind: 'free' },
  first: { state: 'running', fits: 14, sendable: 7, log: { ...D(), sent: [], asks: [] }, today: { sent: 0, skipped: 0, waiting: 0, yours: 0 }, rules: { shifts: [] } }, needs: { state: 'running', log: D(), today: { sent: 3, skipped: 1, waiting: 0, yours: 1 }, rules: { shifts: [] }, do: "[...document.querySelectorAll('.au-chip')].find((b) => /^Needs/.test(b.textContent)).click()" },
  idle: { state: 'running', log: { ...D(), sent: D().sent.slice(1) }, today: { sent: 2, skipped: 1, waiting: 0, yours: 1 }, rules: { shifts: [] } }, more: { state: 'running', log: D(), today: { sent: 3, skipped: 1, waiting: 0, yours: 1 }, rules: { shifts: [] }, do: "document.querySelector('.au-more9').click()" }, freer: { state: 'running', log: D(), today: { sent: 3, skipped: 1, waiting: 0, yours: 1 }, rules: { shifts: [] }, do: "document.querySelector('.au-md [value=auto]').click()" }, older: { state: 'running', log: D(), today: { sent: 3, skipped: 1, waiting: 0, yours: 1 }, rules: { shifts: [] }, do: "document.querySelector('.au-lm').click()" }, ticked: { fits: 14, sendable: 7, start: { titles: ['Store manager'], pay: 22 }, do: "document.querySelector('.au-agr').scrollIntoView({block:'center'}); setTimeout(() => document.querySelector('.au-agr input').click(), 300)" } };
for (const w of arg('--width') ? [+arg('--width')] : [1440, 1024, 390]) for (const k of arg('--state') ? arg('--state').split(',') : Object.keys(S)) {
  const o = S[k], stub = applyStub({ quick: true, me: structuredClone(ANSWERED) }); autopilotStub(stub, o); const world = await applyWorld({ stub, inject: CLOCK + SELL(o.kind) }), t = await e.tab(w);
  try { await t.go(world.url + '/account.html#autopilot'); await t.until("document.querySelector('.au-home h1') && !document.querySelector('.au-home .is-wait')", 15000); await wait(1500); if (o.do) { await t.js(o.do); await wait(1600); } const errs = await t.js('window.__errs'); if (errs.length) console.log(w, k, errs); await t.shot(`${dir}/r-${w}-${k}.png`, true); } catch (x) { console.log('FAIL', w, k, x.message, await t.js("(document.querySelector('#autopilotHost')||document.body).innerText.slice(0,300)"), await t.js('window.__errs')); await t.shot(`${dir}/r-${w}-${k}.png`); }
  await t.close(); world.close();
}
await e.close(); await shut();
