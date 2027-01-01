// test-demo-week.mjs (12-31): "A week later" of scripts/demo_all.mjs, walked as the made-up person, on a computer and a phone. Nothing leaves this computer.
//   node scripts/test-demo-week.mjs [folder for pictures]       exit 1 on any failure; each width has its own demo, so they run side by side
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), DEMO = fileURLToPath(new URL('demo_all.mjs', import.meta.url)), out = process.argv[2]; let n = 0, bad = 0;
const ok = (what, yes, saw = '') => { n++; if (!yes) { bad++; console.log('FAIL', what, JSON.stringify(saw)); } };
const b = await chromium.launch();
await Promise.all([[1440, 4871], [390, 4872]].map(async ([W, port]) => {
  const d = spawn(process.execPath, [DEMO, port], { stdio: ['ignore', 'pipe', 'inherit'] }), O = 'http://127.0.0.1:' + port; await new Promise((go, no) => { d.stdout.on('data', (x) => /ready/.test(x) && go()); d.on('exit', () => no(new Error('the demo did not start'))); });
  const p = await (await b.newContext({ viewport: { width: W, height: W < 600 ? 844 : 900 }, hasTouch: W < 600, isMobile: W < 600, timezoneId: 'America/Chicago' })).newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message));
  const f = p.frameLocator('#f'), size = (k) => f.locator(`.bd__c--${k} .bd__n`).first().innerText(), is = async (what, k, want) => { let v; for (let i = 0; i < 100; i++) { v = await size(k).catch(() => ''); if (v === want) break; await p.waitForTimeout(100); } ok(W + ' ' + what, v === want, v); }, go = async (to) => { await p.evaluate((h) => { document.getElementById('f').contentWindow.location.hash = h; }, to); await p.waitForTimeout(900); };
  const shot = async (name) => { if (out) await p.screenshot({ path: `${out}/week-${name}-${W}.png` }); const wide = await p.evaluate(() => { const x = document.getElementById('f').contentDocument.documentElement; return x.scrollWidth - x.clientWidth; }); ok(`${W} ${name}: nothing sideways`, wide <= 0, wide); };
  try {
    await p.goto(O + '/'); await p.evaluate(() => fetch('/__feed', { method: 'POST', body: JSON.stringify({ action: 'save', prefs: { title: 'warehouse', titles: ['warehouse'], place: 'Dallas, TX', miles: 25, remote: 'no' } }) }));      // another search came first: it may not take the week's own jobs away (12-31)
    await p.click('#k'); await f.locator('.bd__c--talk .bc').waitFor();
    await is('two need an answer', 'needs', '2'); await is('one is being sent', 'run', '1'); await is('five are sent', 'sent', '5'); await is('one interview', 'talk', '1'); ok(W + ' one no, one closed', /1 said no, 1 closed/.test(await f.locator('#pastSay').innerText())); await shot('applications');
    // the company's question: answered, back, answered
    const asked = f.locator('.bd__c--needs .bc', { hasText: 'They asked a question' }); await asked.locator('.bc__go').click(); await is('answered: it leaves Needs you', 'needs', '1'); await f.getByText('Undo', { exact: true }).first().click(); await is('undone: it is back', 'needs', '2');
    await asked.locator('.bc__t').click(); await f.locator('#jobPanel .pn-box').first().waitFor(); ok(W + ' what we sent has no line about the question', !/They asked a question/.test(await f.locator('#jobPanel .pn-wt').first().innerText())); await shot('question'); await f.locator('#jobPanel [data-key=answered]').click(); await is('answered in the panel', 'needs', '1');
    // the two questions of a form, then Send
    await f.locator('.bd__c--needs .bc__go').click(); const q = f.locator('#applyHost'); await q.getByText('Yes', { exact: true }).first().click(); await q.getByText('Write my own', { exact: true }).click(); await q.locator('textarea').first().fill('The store is near my home and I know this work.'); await q.getByText('Send', { exact: true }).last().click(); await p.waitForTimeout(700); await go('#jobs'); await is('sent: nothing needs them', 'needs', '0');
    for (let i = 0; i < 60 && await size('run') !== '0'; i++) await p.waitForTimeout(1000); await is('all went out by themselves', 'run', '0'); await is('eight are sent', 'sent', '8');
    await p.waitForTimeout(1000); ok(W + ' the message is gone by itself', !(await f.locator('#toast.is-on').count()));
    await f.locator('#pastGo').click(); await f.locator('#pastList').getByText('Closed before you applied').waitFor({ timeout: 5000 }); await p.waitForTimeout(500); await shot('past');
    await go('#feed'); await f.locator('.jf-job').first().waitFor({ timeout: 20000 }); await shot('jobs'); await go('#resumes'); ok(W + ' seven resumes', /^7 saved/.test(await f.locator('#resumesSay').innerText()), await f.locator('#resumesSay').innerText()); await shot('resumes'); await go('#plan'); await p.waitForTimeout(700); await shot('plan'); await go('#answers'); await p.waitForTimeout(700); await shot('answers');
    await go('#jobs'); await p.click('#p'); await f.getByText('Pro applies for you and updates this list').waitFor({ timeout: 10000 }); await is('without Pro the sent ones stay', 'sent', '8'); await shot('free'); await p.click('#n'); await f.getByText('find jobs that fit you').waitFor({ timeout: 10000 });
  } catch (e) { ok(W + ' the walk', false, e.message.slice(0, 300)); if (out) await p.screenshot({ path: `${out}/week-stop-${W}.png` }); }
  ok(W + ' no script errors', !errs.length, errs); d.kill();
}));
await b.close(); console.log(`test-demo-week: ${n - bad} of ${n}${bad ? '' : ', ALL PASS'}`); process.exit(bad ? 1 : 0);
