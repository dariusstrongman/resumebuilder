// dash_film.mjs (12-30): films what moves on the dashboard, a picture every 80 ms, and puts them side by side on one sheet. Invented people, this computer only. Chromium.
//   node scripts/dash_film.mjs FOLDER [--only tab,job,apply,card,stack,ask] [--width 1440] [--look URL: a page to click by hand is not needed; films the mock look.html instead]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : ''; }, DIR = process.argv[2] || 'film', STEP = 80, pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** films while `act` runs and `ms` after it. -> [[ms since the press, jpeg]] one every 80 ms, the last picture that was on the screen then */
export async function film(p, act, ms = 900, step = STEP) {
  const c = await p.context().newCDPSession(p), got = []; c.on('Page.screencastFrame', (f) => { got.push([f.metadata.timestamp * 1000, f.data]); c.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await c.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 }); await pause(260); const from = Date.now(); await act(); await pause(Math.max(0, ms - (Date.now() - from))); await c.send('Page.stopScreencast'); await c.detach();
  const out = []; for (let t = -step; t <= ms; t += step) { const f = got.filter((x) => x[0] <= from + t).pop(); if (f) out.push([t, f[1]]); } return out;
}
/** one sheet: every picture with its time. crop: [x, y, w, h] of the page, cols: how many side by side. Pictures equal to the one before are left out and counted */
export async function sheet(p, frames, file, { crop, cols = 5, title = '', wide = 360, all = false } = {}) {
  const kept = []; for (const f of frames) { const last = kept[kept.length - 1]; if (!all && last && last[1] === f[1]) last[2] = f[0]; else kept.push([...f]); }
  const s = await p.context().browser().newPage({ viewport: { width: cols * (wide + 8) + 16, height: 400 } }), [vw, vh] = [p.viewportSize().width, p.viewportSize().height], [x, y, w, h] = crop || [0, 0, vw, vh], k = wide / w;
  await s.setContent(`<style>body{margin:8px;font:600 13px system-ui;background:#fff}h1{font-size:16px;margin:0 0 6px}div{display:grid;grid-template-columns:repeat(${cols},${wide}px);gap:8px}figure{margin:0}b{display:block;width:${wide}px;height:${Math.round(h * k)}px;overflow:hidden;position:relative;outline:1px solid #999}img{position:absolute;width:${vw * k}px;left:${-x * k}px;top:${-y * k}px}</style><h1>${title}</h1><div>${kept.map((f) => `<figure><b><img src="data:image/jpeg;base64,${f[1]}"></b>${f[0]}${f[2] !== undefined ? ' to ' + f[2] : ''} ms</figure>`).join('')}</div>`);
  await s.waitForFunction(() => [...document.images].every((i) => i.complete)); await s.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 82 }); await s.close(); return kept.length;
}
export const browser = () => createRequire(import.meta.url)('playwright').chromium.launch();
export async function open(b, width) { const c = await b.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, hasTouch: width < 600, isMobile: width < 600, timezoneId: 'America/Chicago' }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERROR ' + e.message)); await c.route('**/*', (r) => (/^(http:\/\/127\.0\.0\.1|data:|blob:|file:)/.test(r.request().url()) ? r.continue() : r.abort())); return p; }

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  mkdirSync(DIR, { recursive: true }); const only = arg('--only') ? arg('--only').split(',') : ['tab', 'job', 'apply', 'ask', 'card', 'stack'], widths = arg('--width') ? [+arg('--width')] : [1440, 390], b = await browser(), look = arg('--look');
  const { FIVE, person, shut } = look ? {} : await import('./dash_people.mjs');
  for (const width of widths) { const phone = width < 600, cols = phone ? 8 : 5, wide = phone ? 200 : 360, save = async (p, name, act, ms, o = {}) => { const f = await film(p, act, ms, o.step); const n = await sheet(p, f, `${DIR}/${name}-${width}.jpg`, { cols, wide, title: `${name}, ${width} wide, a picture every ${o.step || STEP} ms`, ...o }); console.log(name, width, n + ' different of ' + f.length); };
    const press = (p, s) => (phone ? p.locator(s).first().tap() : p.locator(s).first().click());
    if (look) { const p = await open(b, width); await p.goto(look); await pause(800);
      if (only.includes('job')) await save(p, 'mock-job', () => press(p, '.job[data-i="2"]'), 900);
      if (only.includes('apply')) { await press(p, '.job[data-i="1"]'); await pause(800); await save(p, 'mock-apply', () => press(p, '#ta'), 8200, { step: phone ? 160 : 160 }); }
      if (only.includes('tab')) { await save(p, 'mock-tab', () => press(p, '[data-t=apps]'), 900); }
      if (only.includes('stack')) { await press(p, '[data-t=apps]'); await pause(700); await save(p, 'mock-stack', () => press(p, '#c2 + .pile'), 900); }
      if (only.includes('card')) await save(p, 'mock-card', () => p.waitForFunction(() => /just now/.test(document.querySelector('#c2').textContent), null, { timeout: 12000 }), 9000); await p.context().close(); continue; }
    const at = async (who, hash, o) => { const w = await person(who, o), p = await open(b, width); await p.goto(w.url + '/account.html' + hash); await p.waitForFunction(() => !document.getElementById('dashboard').classList.contains('is-loading')); await pause(2200); return [w, p]; };
    const end = async (w, p) => { await p.context().close(); w.close(); };
    if (only.includes('tab')) { const [w, p] = await at('pro', '#feed'); await save(p, 'tab-applications', () => press(p, '#tabJobs'), 1000); await save(p, 'tab-autopilot', () => press(p, '#tabAuto'), 1000); await save(p, 'tab-resumes', () => press(p, '#tabResumes'), 1000); await save(p, 'tab-jobs', () => press(p, '#tabFeed'), 1000); await end(w, p); }
    if (only.includes('job')) { const [w, p] = await at('go', '#feed'); await save(p, 'job-first', () => press(p, '.jf-job:nth-of-type(3)'), 1100); if (phone) { await save(p, 'job-back', () => press(p, '.jf-back'), 700); await save(p, 'job-again', () => press(p, '.jf-job:nth-of-type(2)'), 1000); } else { await save(p, 'job-second', () => press(p, '.jf-job:nth-of-type(1)'), 1100); await save(p, 'job-fast', async () => { await press(p, '.jf-job:nth-of-type(4)'); await pause(120); await press(p, '.jf-job:nth-of-type(5)'); }, 1200); } await end(w, p); }
    if (only.includes('apply')) { const [w, p] = await at('go', '#feed'); if (phone) { await press(p, '.jf-job:nth-of-type(1)'); await pause(1200); } const sw = p.locator('.jf-switch input'); if (await sw.count() && await sw.isChecked()) { await press(p, '.jf-switch'); await pause(500); } await save(p, 'apply-press', () => press(p, '.jf-go:not([hidden])'), 1200, { crop: phone ? null : [420, 60, 1020, 640] }); await save(p, 'apply-run', () => p.waitForFunction(() => document.querySelector('.jf-main.is-ok'), null, { timeout: 40000 }).then(() => pause(900)), 26000, { step: 160, crop: phone ? [0, 560, 390, 284] : [860, 60, 580, 330], cols: phone ? 8 : 8, wide: 200 }); await end(w, p); }
    if (only.includes('card')) { const [w, p] = await at('pro', '#jobs'), go = (id, x) => { Object.assign(w.stub.jobs.get(id), x); return p.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); }); }; if (phone) { await press(p, '.bd-tab--run'); await pause(500); }
      await save(p, 'card-sent', () => go('l-run', { state: 'sent', proof: 'Thank you for applying.', at: Date.now(), copy: true }), 1300); if (phone) { await press(p, '.bd-tab--run'); await pause(400); } await save(p, 'card-asks', () => go('l-line', { state: 'check', seen: 's9', asks: [{ ask: 'Can you work weekends?', kind: 'yesno', options: ['Yes', 'No'] }] }), 1300); await end(w, p); }
    if (only.includes('stack')) { const [w, p] = await at('pro', '#jobs'); if (phone) { await press(p, '.bd-tab--sent'); await pause(500); } const pile = '.bd__c--sent .bd__pile'; await p.locator(pile).scrollIntoViewIfNeeded(); await pause(200); await save(p, 'stack-open', () => press(p, pile), 900); await save(p, 'stack-close', () => press(p, pile), 900); await end(w, p); } }
  await b.close(); if (shut) await shut();
}
