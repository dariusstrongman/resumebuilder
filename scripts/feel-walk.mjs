// feel-walk.mjs (12-30): how the dashboard feels: for each thing a person does, the time from the press to the first change on the screen, to the end result,
// how far things jumped, and whether the focus was lost. A slow phone (390 wide, processor 4 times slower, 400 ms an answer) or a laptop (1440, 120 ms).
//   node scripts/feel-walk.mjs [--width 390|1440] [--json FILE]       it judges nothing
import { writeFileSync } from 'node:fs';
import { world, engine, manyJobs, job, resume, PRO, NAME } from './dashboard_world.mjs';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, W = +arg('--width', 390), phone = W < 600, pause = (ms) => new Promise((r) => setTimeout(r, ms)), E = await engine('chromium'), rows = [];
const w = await world({ t: { ...NAME, ...PRO, resumes: [0, 1, 2, 3].map((i) => resume(i)), applications: manyJobs(14).map((j, i) => (i % 3 === 1 ? { ...j, notes: 'Posting:\n' + 'Requirements: forklift certification, 2 years of warehouse experience, Microsoft Excel, inventory. '.repeat(4) } : j)) } }), t = await E.tab(W);
const slow = () => { w.delay = (q) => (q.path === '/__order' || q.mode ? 1500 : phone ? 400 : 120); };
await t.go(w.url + '/account.html'); await t.ready(); if (phone) await t.slow(4); slow(); await pause(1500);
// act: what is pressed; done: when the person has what they wanted
async function step(name, act, done, presses = 1, ms = 15000) {
  await t.js(`(() => { const S = window.__f = { t0: 0, first: 0, done: 0, jump: 0, sel: document.activeElement === document.body }; const main = document.body, snap = () => location.hash + '|' + document.documentElement.className + [...document.documentElement.attributes].map((a) => a.name + a.value).join() ; let base = '';
    S.po = new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) S.jump += e.value; })); S.po.observe({ type: 'layout-shift' });
    S.mo = new MutationObserver((l) => { if (S.t0 && !S.first && l.some((m) => { const e = m.target.nodeType === 1 ? m.target : m.target.parentElement; return e && !e.closest('script,style,head') || e === document.documentElement; })) requestAnimationFrame(() => { if (!S.first) S.first = performance.now(); }); }); S.mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    addEventListener('pointerdown', () => { if (!S.t0) S.t0 = performance.now(); }, { capture: true, once: true }); addEventListener('click', () => { if (!S.t0) S.t0 = performance.now(); }, { capture: true, once: true });
    const loop = () => { let ok = false; try { ok = S.t0 && (${done}); } catch (e) {} if (ok) S.done = performance.now(); else if (window.__f === S) requestAnimationFrame(loop); }; loop(); })()`);
  try { await act(); await t.until('window.__f.done > 0', ms); } catch (e) { rows.push([name, presses, '-', 'NOT DONE', '', e.message.split('\n')[0].slice(0, 80)]); return; }
  await pause(700); const r = await t.js("(() => { const S = window.__f; S.po.disconnect(); S.mo.disconnect(); const a = document.activeElement; return [Math.round(S.first - S.t0), Math.round(S.done - S.t0), Math.round(S.jump * 1000) / 1000, a === document.body ? 'lost' : 'kept', window.scrollY]; })()"); rows.push([name, presses, ...r]);
}
const vis = (s) => `(() => { const e = document.querySelector(${JSON.stringify(s)}); return !!e && e.getClientRects().length > 0; })()`;
await step('switch to Resumes', () => t.click('#tabResumes'), vis('.svr-row:not(.svr-row--wait)'));
await step('open a resume', () => t.click('.svr-row [data-act=open]'), vis('.svr-win[open]'));
await step('download its PDF', async () => { await t.click('.svr-win [data-act=download]'); }, "!document.querySelector('.svr-win [data-act=download][aria-busy=true], .svr-win .is-busy') && performance.now() - window.__f.t0 > 300");
await t.key('Escape'); await pause(400);
await step('switch to Plan', () => t.click('#tabPlan'), vis('#planValue')); await step('switch to My jobs', () => t.click('#tabJobs'), vis('.jr'));
await t.js("window.scrollTo(0, document.querySelectorAll('.jr')[3].getBoundingClientRect().top + scrollY - 200)"); await pause(200); const at = await t.js('scrollY');
await step('open a job', () => t.click('.jr:nth-child(4) .jr__name'), vis('#jobHost .jp')); await pause(600);
await step('change the stage', () => t.click('.jp input[type=radio]:not(:checked) + *, .jp label:has(input[type=radio]:not(:checked))'), "/Saved/.test((document.querySelector('.jp__say[data-state=saved]') || {}).innerText || '')");
await step('back to the list', () => t.click('.jp__back'), "document.getElementById('jobHost').hidden"); rows.push(['   scroll kept: ' + at + ' -> ' + (await t.js('scrollY'))]);
await step('open the job\u2019s posting editor', async () => { await t.click('.jr:nth-child(2) .jr__name'); }, vis('#jobHost .jp')); await pause(500);
await step('remove a job', async () => { await t.click('.jp__del'); if (await t.js("!!document.querySelector('.jp__sure:not([hidden])')")) await t.click('.jp__sure .btn--navy'); }, "document.getElementById('jobHost').hidden"); await pause(1200);
await t.js("window.scrollTo(0, 0)"); await t.type('#addText', 'https://jobs.example.com/77\nNight Lead\nMaple & Main\nRequirements: forklift certification, 2 years of warehouse experience.'); await pause(900); if (!(await t.js("document.getElementById('addTitle_') ? document.getElementById('addTitle_').value : 'x'"))) await t.type('#addTitle_', 'Night Lead');
await step('save a pasted job', () => t.click('#addGo'), "[...document.querySelectorAll('.jr')].some((r) => /Night Lead/.test(r.innerText))"); await step('edit a resume (from Resumes)', async () => { await t.js("location.hash = '#resumes'"); await pause(700); await t.js("window.__f.t0 = 0; window.__f.first = 0"); const a = await t.js("!!document.querySelector('.svr-row [data-act=menu]')"); await t.js("document.querySelector('.svr-row [data-act=open]').click()"); await pause(500); await t.click('.svr-win [data-act=edit]'); }, "document.documentElement.hasAttribute('data-view') && (() => { const f = document.querySelector('.view__frame'); return f && f.contentDocument && f.contentDocument.getElementById('edState') && f.contentWindow.ATSEditor; })()", 2);
console.log(`${E.name} ${W}${phone ? ', processor 4 times slower, 400 ms an answer' : ', 120 ms an answer'}`); console.log('what'.padEnd(32), 'presses  first change  done      jumps  focus'); for (const r of rows) console.log(String(r[0]).padEnd(32), r.length > 1 ? `${String(r[1]).padEnd(8)} ${String(r[2] + ' ms').padEnd(13)} ${String(r[3] + (r[3] === 'NOT DONE' ? '' : ' ms')).padEnd(9)} ${String(r[4]).padEnd(6)} ${r[5]}` : '');
if (arg('--json')) writeFileSync(arg('--json'), JSON.stringify(rows)); await t.close(); w.close(); await E.close(); process.exit(0);
