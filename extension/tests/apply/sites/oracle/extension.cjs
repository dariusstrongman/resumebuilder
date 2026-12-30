// The built extension itself, in a real window, on Oracle's own page (ORACLE_APP=folder, see app.cjs; BUILT=folder of the build to test).
//   xvfb-run -a -s "-screen 0 1280x900x24" node extension.cjs [now|patched]     patched expects a build with engine.patch in it
process.env.BUILT ||= require('path').join(__dirname, '../../../../../extension-build/unpacked-apply');
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const { start, report, sleep } = require('../../../kit.cjs');
const app = require('./app.cjs'), flows = require('./flows.cjs'), people = require('../../people.cjs');
const patched = process.argv[2] !== 'now';
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../../apply-key.json')));
const keys = (...names) => execFileSync('python3', [path.join(__dirname, '../../../xkey.py'), ...names]);
async function panel(page) {
  const cdp = page.cdp ||= await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  let text = '';
  const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-APPLY'; if (here && node.nodeType === 3) text += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false);
  return text.replace(/\s+/g, ' ').trim();
}
async function until(page, pattern, ms = 30000) { const end = Date.now() + ms; let now = ''; do { now = await panel(page).catch(() => ''); if (pattern.test(now)) return now; await sleep(150); } while (Date.now() < end); return now; }
const holds = (page, name) => page.evaluate((name) => document.querySelector(`.apply-flow-section [name="${name}"]`)?.value, name);
(async () => {
  const t = report('oracle with the real extension'), flow = flows.find((each) => each.id === 'oracle-07'), link = flows.linkOf(flow), me = people.robin;
  const kit = await start({ headless: false, size: [1280, 900] });
  try {
    const log = await app.serve({ on() {}, route: (_, run) => kit.context.route((url) => /oraclecloud\.com$|static\.oracle\.com$/.test(url.hostname), run) }, flow, link, { code: '135790' });
    const dash = await kit.open('https://www.atshack.com/account.html');
    const asks = kit.context.waitForEvent('page', { timeout: 8000 });
    const answer = await dash.evaluate(([to, application]) => new Promise((done) => chrome.runtime.sendMessage(to, { type: 'apply.start', v: 1, application }, done)), [EXT, { id: '11111111-2222-4333-8444-555555555555', url: link + '/?utm_source=board', title: 'Loss Prevention Associate', company: 'Harbor Co', resume: me.resume, resumeText: me.text, letter: me.letter }]);
    t.ok(answer?.ok && answer.site === 'oracle' && answer.step === 'ask', 'the job link is taken, and the first time it asks', answer);
    const window_ = await asks;
    await window_.waitForFunction(() => document.getElementById('job').textContent);
    t.ok(/harborco-test\.fa\.us2\.oraclecloud\.com/.test(await window_.evaluate(() => document.querySelector('main').innerText)), 'it names this employer\'s address, not all of Oracle');
    const opens = kit.context.waitForEvent('page', { timeout: 9000 });
    await window_.bringToFront(); await window_.click('#yes'); await sleep(1000); keys('Tab', 'Return');
    const page = await opens; page.setDefaultTimeout(9000);
    // at 1280 wide our panel lies over Oracle's Next button, so this person uses the keyboard
    const go = async (button) => { await page.locator(button).focus(); await page.keyboard.press('Enter'); };
    let now = await until(page, /on this page first/);
    t.ok(/Sign in on this page first/.test(now) && /\/apply\/email$/.test(page.url()), 'on the email step it waits for the person', now);
    t.ok(await page.locator('input[type=email]').inputValue() === '', 'and types nothing there');
    await page.bringToFront();
    await page.locator('input[type=email]').pressSequentially('robin.vale@example.com');
    await page.click('.apply-flow-input-checkbox__button');
    await page.click('button[type=submit].apply-flow-pagination__button');
    now = await until(page, /Enter the code on this page first/);
    t.ok(/Enter the code on this page first/.test(now), 'then for the code', now);
    await sleep(700);   // a person does not type in the first instant either
    for (let i = 0; i < 6; i++) await page.locator('.pin-code-input__input').nth(i).fill('135790'[i]);
    await page.locator('.pin-code-verification button[type=submit]').click();
    now = await until(page, /Filled in\. Check it/, 45000);
    t.ok(/Filled in\. Check it/.test(now), 'after the code it goes on by itself', now.slice(0, 200));
    t.ok(await holds(page, 'lastName') === 'Vale' && await holds(page, 'city') === 'Tacoma' && await holds(page, 'region2') === 'WA', 'the first page holds the answers', [await holds(page, 'lastName'), await holds(page, 'city')]);
    t.ok(!/at least 21/.test(now), 'only this page is on the list, not the hidden ones', now.slice(0, 900));
    t.ok(/Address Line 1/.test(now) && /ZIP Code/.test(now), 'street and ZIP code are on the person\'s list', now.slice(0, 600));
    // the person does their part and goes on
    await page.locator('input[name=addressLine1]').fill('1 Example Street');
    await page.locator('input[name=postalCode]').click(); await page.locator('input[name=postalCode]').fill('98402'); await page.locator('[role=option]', { hasText: '98402' }).first().click();
    await go('[data-qa=applyFlowPaginationNextButton]');
    now = await until(page, /at least 21/, 30000);
    t.ok(/at least 21/.test(now) && /Only you can answer this/.test(now), 'the next page is filled in when the person gets there, and age is theirs', now.slice(0, 500));
    t.ok((await page.locator('[name="300000101"]').inputValue()) === "Bachelor's degree", 'the education question has its answer');
    t.ok(await page.locator('.apply-flow-section:visible input[type=radio]:checked').count() === 0, 'no private question is touched');
    await page.locator('.apply-flow-input-radio:visible', { hasText: 'Yes' }).nth(0).click(); await page.locator('.apply-flow-input-radio:visible', { hasText: 'No' }).last().click();
    for (const [part, value] of [['month', 'March'], ['day', '4'], ['year', '2027']]) { const box = page.locator(`input[id^="${part}-300000103"]`); await box.click(); await box.fill(value); await page.locator(`[id^="${part}-300000103"] [role=option]`, { hasText: new RegExp(`^${value}$`) }).first().click(); }
    await go('[data-qa=applyFlowPaginationNextButton]');
    if (patched) {
      now = await until(page, /Warehouse Clerk, Juniper Freight/, 40000);
      const tiles = await page.locator('.apply-flow-profile-item-tile:visible').allInnerTexts();
      t.ok(tiles.length === 3 && tiles.some((each) => /Fern Movers\s+03\/2021 - Present/.test(each)), 'jobs and school are saved one by one', tiles);
      await go('[data-qa=applyFlowPaginationNextButton]');
      now = await until(page, /Signature/, 30000);
      t.ok(/Robin-Vale\.pdf/.test(await page.locator('resume-upload-button').innerText()) && await holds(page, 'fullName') === '', 'the last page has the files, and the signature is left alone');
      await page.locator('input[name=fullName]').fill('Robin Vale');
      t.ok(log.sent === 0, 'nothing has been sent');
      await page.bringToFront();
      await go('.apply-flow-pagination__submit-button');
      now = await until(page, /Did you send it\?/, 15000);
      t.ok(/Did you send it\?/.test(now) && log.sent <= 1, 'after the person sends it, the panel asks', now);
    }
    t.ok(!(await kit.worker().evaluate(() => chrome.permissions.contains({ origins: ['https://other.fa.us2.oraclecloud.com/*'] }))), 'no other employer on Oracle is allowed');
    if (process.env.OUT) await page.screenshot({ path: process.env.OUT + '/extension.png' });
  } catch (error) { t.ok(false, 'it ran', error.stack.slice(0, 700)); }
  await kit.stop();
  t.end();
})();
