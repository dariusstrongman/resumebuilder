// demo_show.mjs (01-01): presses the 6 steps of docs/demo-handoff/SHOW.md the way a person does, in the demo window with its strip, starting from "New person".
//   node scripts/demo_show.mjs [--width 1440|390] [--times 2] [--shots DIR] [--port N]       exit 1 when a step does not do what SHOW.md says. Starts its own demo; nothing leaves this computer
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; }, W = +arg('--width', 1440), M = W < 600, TIMES = +arg('--times', 2), DIR = arg('--shots', ''), PORT = +arg('--port', M ? 4893 : 4892), B = 'http://127.0.0.1:' + PORT;
const server = spawn(process.execPath, [fileURLToPath(new URL('./demo_all.mjs', import.meta.url)), String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] }); process.on('exit', () => server.kill());
await new Promise((ok, no) => { server.stdout.on('data', (d) => /ready/.test(d) && ok()); server.on('exit', () => no(new Error('the demo did not start'))); setTimeout(() => no(new Error('the demo did not start')), 60000).unref(); });
const { chromium } = createRequire(import.meta.url)('playwright'), b = await chromium.launch(), c = await b.newContext({ viewport: { width: W, height: M ? 844 : 900 }, isMobile: M, hasTouch: M, timezoneId: 'America/Chicago' }), p = await c.newPage(); p.setDefaultTimeout(20000);
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => { errs.push('a browser box: ' + d.message()); d.accept(); });
const f = p.frameLocator('#f'), frame = () => p.frames().find((x) => x.parentFrame() === p.mainFrame()), rest = (ms) => p.waitForTimeout(ms), press = (l) => (M ? l.tap() : l.click());
const strip = (id) => press(p.locator('#' + id)), button = (t) => f.locator('button:visible, a:visible').filter({ hasText: t }).first(), sees = (t, ms = 45000) => f.getByText(t).filter({ visible: true }).first().waitFor({ timeout: ms });
const shot = async (n) => { if (DIR) await p.screenshot({ path: `${DIR}/${n}-${W}.jpg`, type: 'jpeg', quality: 62 }); };
await p.goto(B + '/'); let bad = 0;
for (let run = 1; run <= TIMES; run++) {
  const t0 = Date.now(), done = []; let step = '';
  try {
    step = '1 New person, Pro, a resume'; await strip('n'); await p.waitForFunction(() => document.getElementById('n').textContent === 'New person' && !document.getElementById('s').inert); await sees(/find jobs that fit you/); await strip('p'); await p.waitForFunction(() => document.getElementById('p').textContent === 'See it as free'); await rest(1500); await sees(/find jobs that fit you/);
    await press(button(/^Add your resume$/)); await press(button(/use Jordan/)); await sees(/We filled in what it says/); await rest(700); await shot(1); done.push(step);
    step = '2 Show my jobs'; await press(button(/^Show my jobs$/)); await f.locator('.jf-job').first().waitFor(); await rest(900); if (!/^95%|Strong match/m.test(await f.locator('.jf-job').first().innerText())) throw new Error('the first job has no strong match'); await shot(2); done.push(step);
    step = '3 Apply, and four taps'; if (M) { await press(f.locator('.jf-job').first()); await rest(900); } await press(button(/^Apply$/)); await press(button(/^Agree and start$/)); await press(button(/^See it$/));
    await sees(/When could you start/); await rest(500); await shot(3); await press(button(/^In two weeks$/)); await sees(/Are you authorized/); await rest(500); await press(button(/^Yes$/)); await sees(/require sponsorship/); await rest(500); await press(button(/^No$/)); await sees(/Things to agree to/); await rest(400);
    await press(f.locator('label:visible').filter({ hasText: 'I agree, for this one' })); await press(button(/^Next$/)); await sees(/^Ready to send$/); done.push(step);
    step = '4 Send'; await rest(500); await press(button(/^Send$/)); await sees(/^Sent to /); await rest(600); await shot(4); await press(button(/^Done$/)); await rest(900); done.push(step);
    step = '5 The next job in one press'; if (M) { await press(button(/All jobs/)); await rest(900); } await press(f.locator('.jf-job').nth(1)); await rest(900); await press(button(/^Apply$/)); await sees(/^Their page confirmed it$/, 60000); await rest(500); await shot(5); done.push(step);
    step = '6 A week later'; await strip('k'); await p.waitForFunction(() => !document.getElementById('s').inert); await sees(/^Interview for Store Manager$|^Interview$/); await sees(/^Needs you$/); await rest(1500); await shot(6); await press(button(/^Autopilot$/)); await sees(/^Applying to store manager jobs/); await rest(900); await shot('6b'); done.push(step);
  } catch (e) { bad++; console.log(`FAIL ${W} run ${run}, step ${step}: ${e.message.slice(0, 300)}`); await p.screenshot({ path: `${DIR || '/tmp'}/FAIL-${W}-${run}.png` }); }
  const wide = await frame().evaluate(() => document.documentElement.scrollWidth - innerWidth); if (wide > 0) { bad++; console.log('FAIL wider than the screen by ' + wide); } console.log(`${W} run ${run}: ${done.length} of 6 steps, ${Math.round((Date.now() - t0) / 1000)} seconds`);
}
if (errs.length) { bad++; console.log('FAIL script errors', errs); } await b.close(); process.exit(bad ? 1 : 0);
