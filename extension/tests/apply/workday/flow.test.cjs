// The whole way with the real extension (this branch plus engine.patch) in Chromium: the dashboard's message, Chrome's question, the account page, every step, the sending by the person.
//   xvfb-run -a -s "-screen 0 1280x900x24" node flow.test.cjs        (OUT=folder for pictures)
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ext = require('./engine.cjs')(), OUT_DIR = fs.mkdtempSync(path.join(require('os').tmpdir(), 'workday-'));
execFileSync(process.platform === 'win32' ? 'py' : 'python3', [path.join(ext, 'build.py'), '--apply', '--tests'], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, EXT_OUT: OUT_DIR } });
process.env.BUILT = path.join(OUT_DIR, 'unpacked-apply-tests');
const { start, report, sleep } = require('../../kit.cjs');
const shapes = require('./shapes.cjs'), { robin } = require('./people.cjs');
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../apply-key.json')));
const JOB = 'https://bravo.wd5.myworkdayjobs.com/en-US/ExternalSite/job/Tacoma-WA/Dispatch-Coordinator_R-1002';
const html = `<!doctype html><html><head><title>Apply</title></head><body style="font:16px Arial;max-width:720px;margin:20px auto"><div id="root"></div><script>window.__wd=${JSON.stringify({ shape: { ...shapes['workday-07'], url: JOB, quirks: { deaf: true } } }).replace(/</g, '\\u003c')}</script><script>${fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8').replace(/<\/script/g, '<\\/script')}</script></body></html>`;
async function panel(page) {
  const cdp = page.cdp ||= await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  let out = '';
  const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-APPLY'; if (here && node.nodeType === 3) out += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false);
  return out.replace(/\s+/g, ' ').trim();
}
async function until(page, pattern, ms = 20000) { const end = Date.now() + ms; let now = ''; do { now = await panel(page).catch(() => ''); if (pattern.test(now)) return now; await sleep(120); } while (Date.now() < end); return now; }
const shot = async (page, name) => { if (process.env.OUT) { await sleep(300); await page.screenshot({ path: `${process.env.OUT}/${name}.png` }); } };
(async () => {
  const t = report('workday flow'), kit = await start({ headless: false, size: [1280, 900] });
  try {
    await kit.context.route((url) => url.hostname.endsWith('myworkdayjobs.com'), (route) => { if (route.request().method() !== 'GET') { kit.orders.push(route.request().url()); return route.abort(); } return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }); });
    const dash = await kit.context.newPage();
    await dash.goto('https://www.atshack.com/account.html');
    const ask = (message) => dash.evaluate(([to, what]) => new Promise((done) => chrome.runtime.sendMessage(to, what, (answer) => { void chrome.runtime.lastError; done(answer); })), [EXT, message]);
    const hello = await ask({ type: 'apply.hello', v: 1 });
    t.ok(hello?.sites?.includes('workday'), 'the dashboard hears that Workday is covered', hello);
    const window_ = kit.context.waitForEvent('page', { timeout: 8000 });
    const answer = await ask({ type: 'apply.start', v: 1, application: { id: '11111111-2222-4333-8444-555555555555', url: JOB, title: 'Dispatch Coordinator', company: 'Harbor Co', resume: robin.resume, resumeText: robin.text, letter: robin.letter, answers: robin.answers } });
    t.ok(answer.ok && answer.site === 'workday' && answer.step === 'ask', 'the first time it asks', answer);
    const box = await window_;
    await box.waitForFunction(() => document.getElementById('job')?.textContent);
    const opened = kit.context.waitForEvent('page', { timeout: 9000 });
    await box.bringToFront(); await box.click('#yes'); await sleep(1000);
    execFileSync('python3', [path.join(__dirname, '../../xkey.py'), 'Tab', 'Return']);
    const page = await opened;
    let now = await until(page, /Sign in on this page first/);
    t.ok(/Sign in on this page first/.test(now) && /never see or fill in passwords/.test(now), 'on the account page it waits for the person', now);
    t.ok(await kit.worker().evaluate(() => chrome.permissions.contains({ origins: ['https://bravo.wd5.myworkdayjobs.com/*'] })) && !await kit.worker().evaluate(() => chrome.permissions.contains({ origins: ['https://echo.wd5.myworkdayjobs.com/*'] })), 'only this employer\'s address is allowed');
    await shot(page, 'account');
    await sleep(1200);
    t.ok(await page.evaluate(() => wd.S.authTyped) === 0, 'and types nothing there');
    await page.fill('#em', 'someone@example.com'); await page.fill('#pw', 'invented-1A!'); await page.click('[data-automation-id=click_filter]');
    const seen = [];
    for (let i = 0; i < 8; i++) {
      const step = await page.evaluate(() => wd.step());
      if (step === 'Review') break;
      now = await until(page, /Filled in\. Check it/, 30000);
      await sleep(250);
      const fields = await page.evaluate(() => wd.fields());
      seen.push(step);
      const value = (id) => fields.find((field) => field.id === id || field.part === id)?.value;
      if (step === 'My Information') { t.ok(value('name--legalName--firstName') === 'Robin' && value('address--countryRegion') === 'Washington' && value('source--source')[0] === 'LinkedIn' && value('phoneNumber--phoneNumber') === '2535550142', 'after the sign-in it goes on by itself: My Information', fields.map((f) => [f.id, f.value])); await shot(page, 'information'); }
      if (step === 'My Experience') { t.ok(fields.filter((f) => f.part === 'companyName').map((f) => f.value).join() === 'Fern Movers,Juniper Freight' && value('school')[0] === 'University of Washington' && value('resumeAttachments--attachments')[0] === 'Robin-Vale.pdf' && value('startDate').Year === 2021, 'My Experience: both jobs, the school, the file', fields.map((f) => [f.id, f.value])); await shot(page, 'experience'); }
      if (step === 'Self Identify') t.ok(fields.filter((f) => f.id !== 'selfIdentifiedDisabilityData--disabilityForm').every((f) => !f.filled), 'Self Identify stays empty', fields.map((f) => [f.id, f.value]));
      t.ok(await page.evaluate(() => wd.S.presses.filter((each) => each !== 'account').length) === i, `${step}: the person presses Save, not we`);
      await page.evaluate(() => { for (let n = 0; n < 3; n++) for (const f of wd.fields()) if (f.req && !f.filled) wd.person(f.id, { text: '7', long: 'x', list: (f.options || [])[0], radio: 'No', prompt: [(f.options || [])[0]], boxes: [(f.options || [])[0]], box: true, month: { Month: 4, Year: 2020 }, year: { Year: 2020 }, date: { Month: 1, Day: 2, Year: 2027 } }[f.kind]); wd.render(); });
      await page.locator('[data-automation-id=pageFooterNextButton]').click();
      await page.waitForFunction((was) => wd.step() !== was, step, { timeout: 5000 });
      now = await until(page, /Filling in this step|Check everything/, 5000);
      t.ok(/Filling in this step|Check everything/.test(now), 'the panel says it is on the next step', now);
    }
    t.ok(seen.length === 5, 'every step was gone through', seen);
    now = await until(page, /Check everything, then submit/);
    t.ok(/Check everything, then submit/.test(now), 'on Review it says so and leaves the sending to the person', now);
    t.ok(await page.evaluate(() => wd.S.sent) === 0, 'nothing was sent');
    await shot(page, 'review');
    await page.locator('button', { hasText: /^Submit$/ }).click();
    now = await until(page, /Did you send it\?/);
    t.ok(/Did you send it\?/.test(now), 'after the person sends it, the panel asks', now);
    t.ok((await ask({ type: 'apply.results', v: 1 })).results.length === 0, 'and the dashboard hears nothing before the yes');
  } catch (error) { t.ok(false, 'the flow ran', error.stack.slice(0, 900)); }
  t.ok(kit.orders.length === 0, 'no request with a body left the pages', kit.orders);
  await kit.stop();
  t.end();
})();
