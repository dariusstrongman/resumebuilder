// test-rest-frames.mjs (12-31): the dashboard outside "Jobs for you", every frame, one small check for each thing that flashed. Invented person `approved` of dash_people.mjs, nothing leaves this computer
//   node scripts/test-rest-frames.mjs [--only apps,bar,auto,resumes,settings,foot] [--width 1440] [--ms 400: how far away our servers are, also 0 and 1500] [--shots DIR]      without --only every group runs in a process of its own, four at a time. exit 1 on any fault
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { shut } from './dash_people.mjs';
import { studio } from './frames_rest.mjs';
const arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : ''; }, ALL = ['apps', 'bar', 'auto', 'resumes', 'settings', 'foot'], widths = (arg('width') || '1440,390').split(',').map(Number), times = (arg('ms') || '400').split(',').map(Number), SHOTS = arg('shots'); if (SHOTS) mkdirSync(SHOTS, { recursive: true });
if (!arg('only')) {      // the front: hands out the work and adds it up
  const work = ALL.flatMap((g) => widths.flatMap((w) => times.map((m) => [g, w, m]))); let bad = 0, n = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = work.shift());) await new Promise((ok) => { let said = ''; const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--only', x[0], '--width', x[1], '--ms', x[2], ...(SHOTS ? ['--shots', SHOTS] : [])].map(String)); p.stdout.on('data', (d) => { said += d; }); p.stderr.on('data', (d) => { said += d; }); p.on('close', (c) => { const l = said.split('\n').filter((z) => /^(ok  |FAIL)/.test(z)); n += l.length; bad += l.filter((z) => /^FAIL/.test(z)).length; if (c && !l.some((z) => /^FAIL/.test(z))) { bad++; l.push('FAIL ' + x.join(' ') + ' stopped: ' + said.slice(-300)); } console.log(l.join('\n')); ok(); }); }); }));
  console.log(bad ? `${bad} of ${n} FAILED` : `all ${n} good`); process.exit(bad ? 1 : 0);
}
let bad = 0; const wait = (n) => new Promise((r) => setTimeout(r, n));
for (const g of arg('only').split(',')) for (const width of widths) for (const ms of times) {
  const N = `${g}, ${width} px, ${ms} ms: `, ok = (name, good, seen) => { if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', N + name, good ? '' : JSON.stringify(seen ?? 'nothing').slice(0, 400)); };
  const s = await studio({ width, ms }), { t, film, load, open, click, hash, calm } = s, count = (q) => t.js(`document.querySelectorAll(${JSON.stringify(q)}).length`), shot = (n) => SHOTS && t.shot(`${SHOTS}/${n}-${width}-${ms}.png`), only = (l, k) => l.filter((x) => k.includes(x[0])), least = (F, k) => Math.min(...F.map((f) => f[k])), most = (F, k) => Math.max(...F.map((f) => f[k])), GONE = ['blank', 'hole', 'grey bars', 'bars for content', 'fades again'];
  try {
    if (g === 'apps') {      // a reload of Applications, two times; a stack that opens
      await open('#jobs'); const before = await count('#jobsView *'); let r = await load(() => t.reload()); ok('a reload keeps the cards', !only(r.l, GONE).length && !most(r.F, 'bars'), r.l); await calm(async () => { await t.reload(); await t.ready(); await wait(1200); });
      ok('nothing stands there twice after two reloads', await count('#appsNow') === 1 && await count('.add-h') <= 1 && await count('.add__more') <= 1 && await count('#listPart') === 1 && Math.abs(await count('#jobsView *') - before) < 12, [await count('#appsNow'), await count('.add-h'), await count('#listPart'), before, await count('#jobsView *')]);
      if (width > 900) { r = await film(() => click('.bd__c--sent .bd__pile')); ok('a stack opens without a jump in its cards', !only(r.l, ['jump', 'blank', 'hole']).length, r.l); }
      else { await click('.bd__c--sent .bd__pile'); await wait(700); r = await film(() => click('.bd__c--sent .bd__pile.is-less')); ok('a stack closes without a jump in its cards or the bar', !only(r.l, ['jump', 'scrollbar']).length, r.l); } await shot('apps');
    }
    if (g === 'bar') {      // the plan in the bar and the number beside My answers stand there from the first frame
      await open('#settings'); await calm(async () => { await t.until("document.querySelector('#toAnswers em')", 9000); await t.reload(); await t.ready(); await wait(900); }); await t.js(`(() => { for (const k of Object.keys(sessionStorage)) if (k.startsWith('ats:keep')) sessionStorage.removeItem(k); })()`);
      await calm(async () => { await t.go(s.w.url + '/__blank'); }); const r = await load(() => t.go(s.w.url + '/account.html#settings')), x = r.F[0], name = (f, w) => Object.values(f.p).find((y) => y[5] === w), moved = (w) => { const a = name(r.F.find((f) => name(f, w)) || x, w), z = name(r.F.at(-1), w); return !a || !z ? [a, z] : Math.abs(a[1] - z[1]) > 1 ? [a[1], z[1]] : null; }; const jump = Object.values(x.p).find((y) => y[5] === 'button#jumpPlace') || Object.values(x.p).find((y) => y[5] === 'Search or jump to'), last = jump && Object.values(r.F.at(-1).p).find((y) => y[5] === jump[5]);
      ok('the search button stands where it stays', jump && last && Math.abs(jump[1] - last[1]) <= 1, [jump, last]); ok('the menu of Settings stands where it stays', !moved('Account') && !moved('API'), [moved('Account'), moved('API')]);
    }
    if (g === 'auto') {      // Autopilot: never an empty page, there at once when it was seen before, and the card of today does not blink
      await open('#feed'); const V = "document.getElementById('autopilotHost')"; await t.js("window.__empty = 0; window.__look = true; (function f() { const v = document.getElementById('autopilotHost'); if (v && !v.hidden && !v.innerText.trim()) window.__empty++; if (window.__look) requestAnimationFrame(f); })()"); await film(() => hash('#autopilot')); await t.until(`${V}.querySelector('.au-orb')`, 15000); ok('the first visit is never an empty page', !(await t.js('window.__empty')), await t.js('window.__empty')); await calm(async () => { await wait(900); await hash('#resumes'); await wait(700); });
      let r = await film(() => hash('#autopilot'), undefined, { leaves: true }); const has = (f) => Object.values(f.p).some((y) => y[5] === 'What goes on every application'), late = r.F.filter((f) => f.view === 'autopilot' && !has(f)).length; ok('the second visit has it at once', r.F.some(has) && late <= 3 && !most(r.F, 'bars') && !only(r.l, ['blank', 'hole']).length && !(await t.js('window.__empty')), [late + ' frames without it', r.l.slice(0, 5)]); await shot('auto');
      r = await film(() => click('.au-pw')); ok('Pause changes the card without a blink', !only(r.l, ['gone and back', 'blank', 'hole', 'fades again']).length, r.l);
      await calm(async () => { await t.js("[...document.querySelectorAll('#autopilotHost button')].find((x) => x.innerText === 'Answer it').click()"); await wait(1200); }); r = await film(() => t.js('history.back()'), undefined, { leaves: true }); const gone = r.F.filter((f) => f.hash === '#autopilot' && !has(f)).length; ok('Back from a job has the page at once', r.F.some(has) && gone <= 3, gone + ' frames without it');
    }
    if (g === 'resumes') {      // a reload keeps the sheets; the list takes their place in one frame
      await open('#resumes'); await calm(() => wait(700)); const r = await load(() => t.reload()); ok('a reload keeps the sheets', !only(r.l, GONE).length && least(r.F, 'words') > r.F[0].words * .8, r.l); await shot('resumes');
      await open('#jobs'); await calm(async () => { await t.go(s.w.url + '/__blank'); }); await t.go(s.w.url + '/account.html#resumes'); await t.js(`(() => { window.__in = []; new MutationObserver(() => { const l = document.querySelector('.svr-list'); if (l && l.children.length && !window.__in.length) requestAnimationFrame(() => window.__in = [...l.children].map((x) => +getComputedStyle(x).opacity)); }).observe(document.body, { childList: true, subtree: true }); })()`); await t.until('window.__in.length', 20000); const seen = await t.js('window.__in'); ok('a first list is there as a whole', seen.every((x) => x === 1), seen);
    }
    if (g === 'settings') {      // the parts of Settings: no hole between them, and the API part is not grey a second time
      await open('#settings'); await calm(async () => { for (const h of ['answers', 'search', 'api', 'privacy', 'settings']) { await hash('#' + h); await wait(700); } }); const holes = []; for (const h of ['privacy', 'answers', 'settings']) { const r = await film(() => click(`#setMenu a[href="#${h}"]`), undefined, { scrolls: true }); holes.push(...only(r.l, ['hole', 'blank', 'grey bars'])); } ok('no hole between two parts', !holes.length, holes);
      const r = await film(() => click('#setMenu a[href="#api"]')); ok('the API part is there at once the second time', !most(r.F, 'bars') && !only(r.l, ['blank', 'hole']).length, r.l); await shot('settings');
    }
    if (g === 'foot' && width > 900) {      // between two short pages that were seen before the foot stays
      await open('#jobs'); await calm(async () => { await hash('#plan'); await wait(1200); await hash('#settings'); await wait(1200); }); const r = await film(() => hash('#plan')), l = r.F.filter((f) => !Object.values(f.p).some((y) => y[5] === 'Pricing')); ok('the foot does not go and come back', !l.length, l.length + ' frames without it');
    }
  } catch (x) { ok('at the end', false, x.message); }
  await s.close();
}
await shut(); process.exit(bad ? 1 : 0);
