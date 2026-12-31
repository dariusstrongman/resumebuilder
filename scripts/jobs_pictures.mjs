// jobs_pictures.mjs (12-30): pictures of the Jobs page in its main states, invented people and jobs.
//   node scripts/jobs_pictures.mjs FOLDER [--width 1440|1024|390] [--only name] [--browser webkit]
import { mkdirSync } from 'node:fs';
import { engine } from './dashboard_world.mjs';
import { look, shut } from './job_feed/looks.mjs';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, DIR = process.argv[2], pause = (ms) => new Promise((r) => setTimeout(r, ms)); mkdirSync(DIR, { recursive: true });
const e = await engine(arg('--browser') || 'chromium'), cut = async () => ({ cut: true }), only = arg('--only');
const click = (t, words) => t.js(`[...document.querySelectorAll('#feedView button, #feedView a')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(words)}) && b.getClientRects().length).click()`), job = async (t, n = 0) => { await t.js(`document.querySelectorAll('.jf-job')[${n}].click()`); await t.until("document.querySelector('.jf-one .jf-bar')"); await pause(450); };
const has = (o = {}) => async (t) => { await t.until("document.querySelector('.jf-job')", 12000); if (t.width > 900) await t.until("document.querySelector('.jf-one .jf-bar')"); if (o.job !== undefined) await job(t, o.job); if (o.then) await o.then(t); };
const SHOTS = {
  'pro-list': [{ apply: true }, has()], 'pro-job': [{ apply: true }, has({ job: 0 })], 'pack-job': [{ plan: 'pack' }, has({ job: 0 })], 'no-plan-job': [{ plan: 'none' }, has({ job: 0 })], 'free-limit': [{ plan: 'none' }, has({ then: (t) => t.js("document.querySelector('.jf-lock').scrollIntoView({ block: 'end' })") })],
  'long-title': [{ apply: true }, has({ job: 4 })], 'not-listed': [{}, has({ job: 5 })],
  'i-have-done-this': [{ apply: true }, has({ job: 0, then: async (t) => { await t.js("document.querySelector('.jf-did').click()"); await t.type('.jf-ask input', 'Brightline, 2021 to 2023'); await t.js("document.querySelector('.jf-ask').scrollIntoView({ block: 'center' })"); await pause(300); } })],
  'answer-kept': [{ apply: true }, has({ job: 0, then: async (t) => { await t.js("document.querySelector('.jf-did').click()"); await t.type('.jf-ask input', 'Brightline, 2021 to 2023'); await click(t, 'Keep'); await t.js("document.querySelector('.is-said').scrollIntoView({ block: 'center' })"); await pause(300); } })],
  'waiting': [{ feed: (b, ask) => (b.action === 'job' ? pause(9000).then(() => ask(b)) : ask(b)) }, async (t) => { await t.until("document.querySelector('.jf-job')", 12000); if (t.width <= 900) await t.js("document.querySelector('.jf-job').click()"); await t.until("document.querySelector('.jf-one .jf-wait')"); await pause(400); }],
  'loading': [{ feed: (b, ask) => (b.action === 'list' ? pause(9000).then(() => ask(b)) : ask(b)) }, async (t) => { await t.until("document.querySelector('.jf-bone')"); await pause(300); }],
  'one-job': [{ many: 1 }, has()], 'no-jobs': [{ search: { title: 'submarine pilot' } }, (t) => t.until("document.querySelector('.jf-say')")], 'many-jobs': [{ many: 200 }, has()], 'offline': [{ feed: (b, ask) => (b.action === 'status' ? ask(b) : cut()) }, (t) => t.until("document.querySelector('.jf-say')")],
  'signed-out': [{ feed: async (b, ask) => (b.action === 'status' ? ask(b) : { status: 401, body: { ok: false, why: 'sign-in' } }) }, (t) => t.until("document.querySelector('.jf-say')")], 'search': [{}, has({ then: async (t) => { await click(t, 'Change search'); await pause(200); } })], 'new-search': [{ search: null }, (t) => t.until("document.querySelector('.jf-form')")],
  'all-near-remote': [{ search: { remote: 'also' }, feed: async (b, ask) => { const a = await ask(b); if (b.action === 'list' && a.body.jobs) { a.body.jobs.forEach((j, i) => { if (i % 3 === 1) Object.assign(j, { remote: true, place: '', miles: null }); }); Object.assign(a.body, { total: 24, counts: { all: 24, near: 16, remote: 8 }, where: b.where || 'all' }); } return a; } }, has()],
  'no-resume': [{ plan: 'none', resumes: [] }, has()], 'saved': [{ apply: true }, has({ job: 0, then: async (t) => { await click(t, 'Save'); await t.until("document.querySelector('.jf-saved')"); await pause(300); } })]
};
let bad = 0;
for (const [name, [o, f]] of Object.entries(SHOTS)) for (const width of arg('--width') ? [+arg('--width')] : [1440, 390]) {
  if (only && !only.split(',').includes(name)) continue; const w = await look(o), t = await e.tab(width);
  try { await t.go(w.page); await t.ready(); await f(t); await pause(350); await t.shot(`${DIR}/${name}-${width}.png`); const wide = await t.js('document.documentElement.scrollWidth - innerWidth'), errs = await t.js('window.__errs'); if (wide > 1 || errs.length) { bad++; console.log(name, width, wide, errs); } } catch (x) { bad++; console.log('FAIL', name, width, x.message.slice(0, 300)); await t.shot(`${DIR}/FAIL-${name}-${width}.png`).catch(() => {}); }
  await t.close(); w.close();
}
await e.close(); await shut(); console.log(bad ? bad + ' not right' : 'all pictures made'); process.exit(bad ? 1 : 0);
