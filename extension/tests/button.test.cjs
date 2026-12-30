// The on-page button, with Chrome's real permission question. Needs a display: xvfb-run -a -s "-screen 0 1280x900x24" node button.test.cjs
const { execFileSync } = require('child_process');
const { start, report, sleep } = require('./kit.cjs');
const { JOB, OTHER } = require('./fixtures.cjs');
const pages = {
  linkedin: 'https://www.linkedin.com/jobs/search/?currentJobId=1', indeed: 'https://www.indeed.com/jobs?q=dispatch&vjk=1', glassdoor: 'https://www.glassdoor.com/Job/tacoma-dispatch-jobs.htm',
  ziprecruiter: 'https://www.ziprecruiter.com/jobs-search?search=dispatch', dice: 'https://www.dice.com/job-detail/11111111-2222-3333-4444-555555555555'
};
const only = (process.env.ONLY || Object.keys(pages).join()).split(',');
const keys = (...names) => execFileSync('python3', [__dirname + '/xkey.py', ...names]);
const where = (page) => page.evaluate(() => { const el = document.querySelector('atshack-button'); if (!el || getComputedStyle(el).display === 'none') return null; const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right }; });
const until = async (read, good, ms = 4000) => { const end = Date.now() + ms; let value; do { value = await read(); if (good(value)) return value; await sleep(100); } while (Date.now() < end); return value; };
const frame = (page) => page.evaluate(() => ({ apply: JSON.stringify(document.querySelector('.apply').getBoundingClientRect()), wide: document.documentElement.scrollWidth, high: document.documentElement.scrollHeight }));
const clear = (page) => page.evaluate(() => { const b = document.querySelector('atshack-button').getBoundingClientRect(); return [...document.querySelectorAll('.apply')].every((el) => { const a = el.getBoundingClientRect(); return a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom; }); });
(async () => {
  const kit = await start({ headless: false, size: [1280, 900] });
  const t = report('button ' + only);
  for (const name of only) {
    const page = await kit.open(pages[name]);
    t.ok(await where(page) === null, `${name}: no button before it is turned on`);
    const before = await frame(page);
    let popup = await kit.popup(page);
    let state = await popup.until('found');
    t.ok(state.site === `Show a button on ${name}.com`, `${name}: the popup offers it`, state.site);
    await popup.click('site-switch');
    await sleep(900);
    if (process.env.SHOTS && name === 'linkedin') execFileSync('import', ['-window', 'root', process.env.SHOTS + '/prompt.png']);
    keys('Tab', 'Return');
    const at = await until(() => where(page), Boolean);
    t.ok(at && at.right === (await page.evaluate(() => innerWidth)) && at.h >= 44, `${name}: the button shows without a reload`, at);
    if (!at) continue;
    const after = await frame(page);
    t.ok(JSON.stringify(before) === JSON.stringify(after), `${name}: the page did not move`, [before, after]);
    t.ok(await clear(page), `${name}: Apply is free`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/page-${name}.png` });
    // Apply right where the button sits
    await page.evaluate((y) => { const a = document.querySelector('.apply'); a.style.cssText += `position:fixed;right:10px;top:${y}px`; dispatchEvent(new Event('resize')); }, at.y);
    await sleep(700);
    t.ok(await where(page) && await clear(page), `${name}: it steps aside for Apply`, await where(page));
    // a window over the page
    await page.evaluate(() => { const d = document.createElement('div'); d.id = 'over'; d.setAttribute('aria-modal', 'true'); d.style.cssText = 'position:fixed;inset:20%;background:#fff'; d.textContent = 'Apply form'; document.body.append(d); });
    t.ok(await until(() => where(page), (v) => !v) === null, `${name}: it hides under a window`);
    await page.evaluate(() => document.getElementById('over').remove());
    const back = await until(() => where(page), Boolean);
    if (await page.evaluate(() => typeof pick === 'function')) await page.evaluate(() => pick(1));
    const want = name === 'dice' ? JOB : OTHER;
    await popup.close();
    await sleep(500);
    await page.bringToFront();
    await page.mouse.click(back.x + 40, back.y + 22);
    popup = await kit.findPopup();
    state = popup && await popup.until('found');
    t.ok(state?.title === want.title, `${name}: a click opens the popup with the job on screen`, state);
    if (popup && name === 'linkedin') {
      await popup.click('go');
      const [tailor] = await kit.waitTailor();
      await tailor.waitForFunction(() => document.querySelector('#go-job')?.value.length > 200);
      t.ok((await tailor.locator('#go-job').inputValue()).startsWith(want.title), `${name}: and on to the Tailor page`);
      await tailor.close();
      // an update while the page is open
      await page.bringToFront();
      await kit.update();
      await page.bringToFront();
      await sleep(700);
      t.ok(await page.locator('atshack-button').count() === 1 && await where(page), `${name}: one button after an update`);
      const now = await where(page);
      await page.mouse.click(now.x + 40, now.y + 22);
      popup = await kit.findPopup();
      t.ok((await popup?.until('found'))?.title === want.title, `${name}: it still works after an update`);
    }
    if (popup) await popup.close();
    await page.bringToFront();
    // hide it for good, with the keyboard
    const last = await where(page);
    await page.mouse.click(last.right - 12, last.y + 22);
    await sleep(200);
    if (process.env.SHOTS && name === 'linkedin') await page.screenshot({ path: `${process.env.SHOTS}/hide.png` });
    await page.keyboard.press('Enter');
    t.ok(await until(() => page.locator('atshack-button').count(), (n) => n === 0) === 0, `${name}: Hide removes it`);
    const left = await kit.worker().evaluate(async () => ({ origins: (await chrome.permissions.getAll()).origins, scripts: (await chrome.scripting.getRegisteredContentScripts()).length }));
    t.ok(!left.origins.some((origin) => origin.includes(name)) && left.scripts === 0, `${name}: and gives the permission back`, left);
    await page.goto(pages[name]);
    await sleep(700);
    t.ok(await page.locator('atshack-button').count() === 0, `${name}: gone after a reload`);
    await page.close();
  }
  await kit.stop();
  t.end();
})().catch((error) => { console.error(error); process.exit(1); });
