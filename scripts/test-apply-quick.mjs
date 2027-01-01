// test-apply-quick.mjs (12-31): Apply as a brand-new Pro person in the demo (scripts/demo_all.mjs, started here on its own port). Everything is made up, nothing leaves this computer.
//   node scripts/test-apply-quick.mjs [--width 1440|390]       exit 1 on any failure
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { pdfOf } from './invented_pdf.mjs';
const { chromium } = createRequire(import.meta.url)('playwright'), i = process.argv.indexOf('--width'), widths = i > 0 ? [+process.argv[i + 1]] : [1440, 390]; let n = 0, bad = 0;
const ok = (name, good, seen) => { n++; if (!good) { bad++; console.log('FAIL', name, JSON.stringify(seen ?? '').slice(0, 400)); } };
const cv = (skills) => Buffer.from(pdfOf(`Jordan Sample\nDallas, TX 75201 | 214-555-0142 | sample.person@example.com\n\nSUMMARY\nStore manager with 6 years in retail. Scheduling and steady teams.\n\nEXPERIENCE\nAssistant Store Manager, Sample Street Group, Dallas, TX\nApr 2022 - Present\n- Plan the weekly schedule for 14 people\n- Lead inventory management and the yearly count\n- Built product displays each week\n\nSKILLS\n${skills}\n\nEDUCATION\nAssociate degree, Made-Up Community College, Dallas, TX, 2020`));
async function run(width) {
  const port = 4900 + (width % 97), U = 'http://127.0.0.1:' + port, demo = spawn(process.execPath, [new URL('demo_all.mjs', import.meta.url).pathname, port], { stdio: ['ignore', 'pipe', 'ignore'] }); await new Promise((yes) => demo.stdout.on('data', (d) => /ready/.test(d) && yes()));
  const b = await chromium.launch(), phone = width < 700, N = width + ' '; let at = '', last = null;
  async function person(pro, resume) {
    const p = await (await b.newContext({ viewport: { width, height: phone ? 844 : 900 } })).newPage(); p.setDefaultTimeout(15000); p.errs = []; last = p; p.on('pageerror', (e) => p.errs.push(e.message)); const say = (what) => p.request.post(U + '/demo-state', { data: what, headers: { 'content-type': 'text/plain' } });
    await say('new'); if (pro) await say('pro'); await p.goto(U + '/account.html'); const f = p.locator('#feedView input'); await f.first().fill('Store Manager'); await f.nth(1).fill('Dallas, TX'); await p.keyboard.press('Enter'); await p.waitForSelector('.jf-job');
    if (resume) { await p.getByRole('button', { name: 'Add your resume' }).locator('visible=true').first().click(); await add(p); await p.waitForTimeout(1500); } return p;
  }
  const add = async (p) => { await p.locator('dialog input[type=file]').setInputFiles({ name: 'jordan.pdf', mimeType: 'application/pdf', buffer: cv('Inventory management, Scheduling, Cash handling, Customer service, Microsoft Excel') }); await p.locator('dialog[open]').waitFor({ state: 'detached' }); };
  const go = (p) => p.locator('.jf-main .jf-go').locator('visible=true').first(), step = (p, re, ms = 30000) => p.waitForFunction((r) => new RegExp(r).test((document.querySelector('.jf-main') || {}).innerText || ''), re, { timeout: ms });
  const openJob = async (p, k) => { const back = p.getByText('All jobs', { exact: true }).locator('visible=true'); if (phone && await back.count()) { await back.first().click(); await p.waitForTimeout(600); } await p.locator('.jf-job').nth(k).click(); await p.waitForTimeout(1200); };
  try {
    at = 'no resume yet'; let p = await person(true, false); await openJob(p, 0); ok(N + 'Pro without a resume: the button says Apply', /^Apply$/.test((await go(p).innerText()).trim()), await go(p).innerText());
    await go(p).click(); await add(p); await step(p, 'Starting|Waiting its turn|Opening|Handing|Filling'); ok(N + 'the resume is added and it goes on by itself', true);
    at = 'the next job meanwhile'; const row = async () => { for (let k = 1; k < 7; k++) { await openJob(p, k); if (/Tailor and apply/.test(await go(p).innerText())) return true; } await p.locator('.jf-switch').locator('visible=true').first().click(); await p.waitForTimeout(300); return /Tailor and apply/.test(await go(p).innerText()); }; ok(N + 'a job where tailoring helps offers both in one press', await row());
    await go(p).click(); await step(p, 'Tailoring your resume'); ok(N + 'they stay on the page', !/tailor\//.test(p.url()), p.url());
    at = 'a reload in the middle of tailoring'; await p.waitForTimeout(900); await p.reload();      // the order is at the server by then
    await step(p, 'Look it over|Answer \\d|Opening|Filling|Starting|Waiting its turn'); ok(N + 'a reload loses nothing', true); await step(p, 'Look it over|Answer \\d');
    const own = await p.evaluate(async () => (await (await fetch('/__rest/resumes?select=id')).json()).length); ok(N + 'one resume made, not two', own === 1, own);
    at = 'the board'; await p.evaluate(() => { location.hash = '#jobs'; }); await p.waitForSelector('#board .bc'); ok(N + 'both wait in one place', await p.locator('#board').getByRole('button', { name: /Answer now|Check it and send/ }).count() === 2, await p.locator('#board').innerText());
    await p.getByRole('button', { name: 'Answer now' }).first().click(); const q = (words, a) => p.locator('.ap-q', { hasText: words }).getByRole('button', { name: a, exact: true }).click();
    at = 'the questions'; await q('authorized', 'Yes'); await q('sponsorship', 'No'); await q('start', 'In two weeks'); await p.locator('.ck__tick input').check(); await p.locator('#applyHost .ck__foot .submit-btn').click();
    at = 'the next one comes by itself'; await p.waitForFunction(() => /Ready to send/.test(document.querySelector('#applyHost').innerText)); ok(N + 'sending one brings the next', true); ok(N + 'no wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.locator('#applyHost .ck__foot .submit-btn').click();
    at = 'sent'; await p.waitForSelector('#applyHost .ap-copy dl', { timeout: 20000 }); ok(N + 'sent, and what was sent stands there', /Sent to [\s\S]*What was sent[\s\S]*sample\.person@example\.com/.test(await p.locator('#applyHost').innerText()), await p.locator('#applyHost').innerText());
    await p.getByRole('button', { name: 'Done' }).click(); await p.waitForFunction(() => /Sent\s*2/.test(document.querySelector('#board').innerText)); ok(N + 'both stand under Sent', true); ok(N + 'no script errors', !p.errs.length, p.errs); await p.close();
    at = 'free'; p = await person(false, true); await openJob(p, 0); await p.getByRole('button', { name: 'Apply for me' }).click(); const said = await p.locator('.jf-ask').innerText(); ok(N + 'free: what it does and the price', /\$15 a month/.test(said) && /\$99 a year/.test(said) && /press Send/.test(said), said); await p.getByRole('button', { name: 'Not now' }).click(); await p.locator('.jf-ask').waitFor({ state: 'detached', timeout: 2000 }); ok(N + 'free: it goes away', true); ok(N + 'free: no script errors', !p.errs.length, p.errs);
  } catch (e) { ok(N + 'at ' + at, false, e.message.split('\n')[0] + ' | ' + (last ? await last.evaluate(() => location.hash + ' ' + (document.querySelector('#applyHost') || {}).innerText).catch(() => '') : '')); }
  await b.close(); demo.kill();
}
await Promise.all(widths.map(run)); console.log(bad ? bad + ' of ' + n + ' FAILED' : 'all ' + n + ' ok'); process.exit(bad ? 1 : 0);
