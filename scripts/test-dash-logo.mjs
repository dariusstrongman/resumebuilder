// test-dash-logo.mjs (12-31): in the dashboard the logo leads to the homepage, and the menu under the picture holds no second door to a part of Settings.
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { world } from './dashboard_world.mjs'; import { STATES, inject } from './resumes_states.mjs';
const pw = createRequire(import.meta.url)('playwright'), dir = process.argv[2] || ''; if (dir) mkdirSync(dir, { recursive: true }); let bad = 0; const ok = (w, g, s) => { if (!g) bad++; console.log(g ? 'ok  ' : 'FAIL', w, g ? '' : JSON.stringify(s)); };
await Promise.all([1440, 390].map(async (W) => {
  const w = await world({ t: structuredClone(STATES['three-pro'].t), inject, delay: null, fail: null, user: { id: 'u-1', email: 'riley@example.com', user_metadata: {} } }), b = await pw.chromium.launch(), c = await b.newContext({ viewport: { width: W, height: 844 } }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(w.url + '/account.html'); await p.waitForFunction(() => window.ATSMe && document.querySelector('#acctMenu'), null, { timeout: 20000 }); await p.waitForTimeout(800);
  await p.click('#navAuthLink'); await p.waitForTimeout(400); const items = await p.$$eval('#acctMenu .acct__item', (a) => a.filter((x) => x.getClientRects().length).map((x) => x.textContent));
  ok(W + ' menu', items.join() === 'Plan and billing,Settings,Help,Sign out', items); if (dir) await p.screenshot({ path: dir + '/menu-' + W + '.png' });
  await p.click('#acctMenu >> text=Settings'); await p.waitForTimeout(700); const text = await p.innerText('#settingsView .st-nav, #setMenu'); ok(W + ' Settings still leads to all of it', ['Job search', 'Account', 'API', 'Privacy'].every((x) => text.includes(x)), text); if (dir) await p.screenshot({ path: dir + '/settings-' + W + '.png' });
  await p.click('.bar__logo'); await p.waitForURL((u) => u.pathname === '/', { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(1200); ok(W + ' logo goes to the homepage and stays there', new URL(p.url()).pathname === '/', p.url()); ok(W + ' no page errors', !errs.length, errs); await b.close();
}));
process.exit(bad ? 1 : 0);
