// dash_load.mjs (12-30): the first load of the dashboard, before and after, run in turns so that both meet the same computer. A slowed phone: 100 ms an answer, 1.6 Mbit, a 4 times slower processor. Chromium, invented people.
//   node scripts/dash_load.mjs OTHER_CHECKOUT [runs, 5]      a checkout of the version to compare with (git worktree add DIR COMMIT), with .job-feed linked in it
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), other = resolve(process.argv[2]), runs = +process.argv[3] || 5, here = (r) => import(pathToFileURL(r + '/scripts/dash_people.mjs').href), A = await here(other), B = await here(resolve('.'));
const TABS = [['feed', "document.querySelector('.jf-job') && (innerWidth < 900 || document.querySelector('.jf-one .jf-bar'))"], ['jobs', "document.querySelector('#board .bc')"], ['resumes', "document.querySelector('#resumesView').innerText.includes('Store') && !document.querySelector('.is-loading')"], ['plan', "/\\d/.test(document.getElementById('haveNum').textContent)"]];
const b = await chromium.launch(), out = {}; const sides = [['before', A, await A.person('pro')], ['after', B, await B.person('pro')]];
async function once(w, tab, done) {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), p = await c.newPage(); await c.route('**/*', (r) => (r.request().url().startsWith('http://127.0.0.1') || r.request().url().startsWith('data:') || r.request().url().startsWith('blob:') ? r.continue() : r.abort()));
  const s = await c.newCDPSession(p); let bytes = 0, n = 0; await s.send('Network.enable'); s.on('Network.loadingFinished', (e) => { bytes += e.encodedDataLength; n++; }); await s.send('Network.emulateNetworkConditions', { offline: false, latency: 100, downloadThroughput: 200 * 1024, uploadThroughput: 200 * 1024 }); await s.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto(w.url + '/account.html#' + tab, { waitUntil: 'commit' }); const h = await p.waitForFunction(`(() => { try { return (${done}) && performance.now(); } catch (e) { return 0; } })()`, null, { polling: 'raf', timeout: 60000 }), up = await h.jsonValue(), k = Math.round(bytes / 1024), at = n, first = await p.evaluate(() => { const e = performance.getEntriesByName('first-contentful-paint')[0]; return e ? e.startTime : 0; });
  await p.waitForTimeout(500); const shift = await p.evaluate(() => window.__cls || 0); await c.close(); return { first, up, kb: k, asks: at, shift };
}
for (const [tab, done] of process.argv[4] ? TABS.filter((t) => t[0] === process.argv[4]) : TABS) for (let i = 0; i < runs; i++) for (const [name, , w] of i % 2 ? sides : [...sides].reverse()) { const r = await once(w, tab, done); (out[tab] = out[tab] || {})[name] = (out[tab][name] || []).concat(r); }
const mid = (l) => [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)];
console.log(`${runs} runs each, in turns. Middle value (lowest to highest)\n| tab | | first words ms | the tab is there ms | KB until then, not packed | requests | layout shift |\n|---|---|---|---|---|---|---|`);
for (const t of Object.keys(out)) for (const k of ['before', 'after']) { const l = out[t][k], v = (f, d = 0) => { const x = l.map((r) => r[f]); return `${mid(x).toFixed(d)} (${Math.min(...x).toFixed(d)} to ${Math.max(...x).toFixed(d)})`; }; console.log(`| ${t} | ${k} | ${v('first')} | ${v('up')} | ${v('kb')} | ${v('asks')} | ${v('shift', 3)} |`); }
await b.close(); sides.forEach((s) => s[2].close()); await A.shut(); await B.shut(); process.exit(0);
