// The way to the Tailor page: new tab, open tab, drafts, two jobs, slow page, offline, time limit. PART=1/2 or 2/2 runs half.
const { start, report, sleep } = require('./kit.cjs');
const { JOB, OTHER } = require('./fixtures.cjs');
const A = 'https://job-boards.greenhouse.io/harborpine/jobs/4000001';
const B = 'https://www.juniperstreet.example/careers/pastry-lead';
const RESUME = 'Robin Vale\nrobin@example.com\n\nEXPERIENCE\nDispatcher, Fern Movers, 2021 to 2025\n' + 'Planned routes for nine vans and answered drivers by phone. '.repeat(5);
const OLD = 'Night Baker\nMoonrise Bakes\n\nThis is a posting the person pasted before. It has duties and requirements and more than fifty characters.';
const note = (page) => page.locator('atshack-note').count();
const box = (page) => page.locator('#go-job').inputValue();

const tests = {
  async 'new tab gets the posting'(kit, t) {
    const page = await kit.open(A);
    const popup = await kit.popup(page);
    await popup.until('found');
    await popup.click('go');
    const [tailor] = await kit.waitTailor();
    await tailor.waitForFunction(() => document.querySelector('#go-job')?.value.length > 200);
    const text = await box(tailor);
    t.ok(text.startsWith('Dispatch Coordinator\nHarbor & Pine Logistics\nTacoma, WA\n\nHarbor & Pine') && text.endsWith('Monday to Friday.'), 'whole posting with title and company', text);
    t.ok(tailor.url() === 'https://www.atshack.com/tailor/', 'nothing in the address', tailor.url());
    await sleep(400);
    t.ok((await tailor.evaluate(() => document.activeElement.matches('[data-file-label]'))), 'cursor waits on Choose file');
    t.ok(/words$/.test(await tailor.locator('[data-word-count]').textContent()) && !(await tailor.locator('[data-word-count]').textContent()).startsWith('0'), 'page counted the words');
    t.ok(JSON.parse(await tailor.evaluate(() => sessionStorage.getItem('atshack:tailor:workspace-draft')))?.job === text, 'page kept it in its own draft');
    let kept = await kit.stored();
    t.ok(Object.keys(kept.session).length === 0 && Object.keys(kept.local).length === 0, 'nothing left in extension storage', kept);
    t.ok((await kit.worker().evaluate(() => chrome.alarms.getAll())).length === 0, 'no timer left');
    await tailor.reload();
    await sleep(600);
    t.ok(await box(tailor) === text && await note(tailor) === 0, 'reload keeps the draft and does not add it again');
    // resume in, then a second job
    await tailor.locator('[data-cv-swap]').click();
    await tailor.locator('#go-cv').fill(RESUME);
    await tailor.locator('[data-save-text]').click();
    const second = await kit.open(B);
    let p2 = await kit.popup(second);
    await p2.until('found');
    await p2.click('go');
    await sleep(900);
    t.ok(kit.tailorPages().length === 1 && await tailor.evaluate(() => document.visibilityState) === 'visible', 'the open Tailor tab is used');
    t.ok(await box(tailor) === text && await tailor.locator('atshack-note[data-asking]').count() === 1, 'it asks before replacing');
    if (process.env.SHOTS) await tailor.screenshot({ path: process.env.SHOTS + '/ask.png' });
    await tailor.keyboard.press('Tab');
    await tailor.keyboard.press('Enter');
    await sleep(500);
    t.ok((await box(tailor)).startsWith('Pastry Lead\nJuniper Street Bakery\n'), 'Replace puts the new one in', await box(tailor));
    t.ok((await tailor.locator('[data-resume-paper]').textContent()).includes('Robin Vale') && await tailor.locator('[data-resume-preview]').isVisible(), 'the resume is untouched');
    if (process.env.SHOTS) await tailor.screenshot({ path: process.env.SHOTS + '/replaced.png' });
    // Escape keeps everything
    p2 = await kit.popup(page);
    await p2.until('found');
    await p2.click('go');
    await tailor.locator('atshack-note[data-asking]').waitFor({ state: 'attached' });
    await sleep(200);
    await tailor.keyboard.press('Escape');
    await sleep(300);
    t.ok((await box(tailor)).startsWith('Pastry Lead') && kit.tailorPages().length === 1, 'Escape keeps what was there');
    t.ok(Object.keys((await kit.stored()).session).length === 0, 'and drops the new one');
    // open in a new tab keeps both
    p2 = await kit.popup(page);
    await p2.until('found');
    await p2.click('go');
    await tailor.locator('atshack-note[data-asking]').waitFor({ state: 'attached' });
    await sleep(200);
    await tailor.keyboard.press('Enter');
    const both = await kit.waitTailor(2);
    await both[1].waitForFunction(() => document.querySelector('#go-job')?.value.length > 200);
    t.ok((await box(tailor)).startsWith('Pastry Lead') && (await box(both[1])).startsWith('Dispatch Coordinator'), 'a new tab keeps both');
  },
  async 'a draft typed by hand is safe'(kit, t) {
    const tailor = await kit.open('https://www.atshack.com/tailor/');
    await tailor.locator('#go-job').fill(OLD);
    await tailor.locator('[data-cv-swap]').click();
    await tailor.locator('#go-cv').fill(RESUME);
    const page = await kit.open(A);
    const popup = await kit.popup(page);
    await popup.until('found');
    await popup.click('go');
    await tailor.locator('atshack-note[data-asking]').waitFor({ state: 'attached' });
    t.ok(await box(tailor) === OLD, 'draft stays while it asks');
    await sleep(200);
    await tailor.keyboard.press('Escape');
    await sleep(200);
    t.ok(await box(tailor) === OLD && await tailor.locator('#go-cv').inputValue() === RESUME, 'draft and half-typed resume stay');
    // Clean up mode has no posting box; a new posting switches back
    await tailor.locator('#go-job').fill('');
    await tailor.locator('[data-choice="cleanup"]').click();
    const again = await kit.popup(page);
    await again.until('found');
    await again.click('go');
    await tailor.waitForFunction(() => document.querySelector('#go-job').value.length > 200);
    t.ok(await tailor.locator('#go-job').isEnabled() && await tailor.locator('#go-cv').inputValue() === RESUME, 'Clean up switches to Tailor, resume stays');
  },
  async 'the same posting twice'(kit, t) {
    const page = await kit.open(A);
    for (let i = 0; i < 2; i++) {
      const popup = await kit.popup(page);
      await popup.until('found');
      await popup.click('go');
      const [tailor] = await kit.waitTailor();
      await tailor.waitForFunction(() => document.querySelector('#go-job')?.value.length > 200);
      await sleep(400);
    }
    t.ok(kit.tailorPages().length === 1 && await kit.tailorPages()[0].locator('atshack-note[data-asking]').count() === 0, 'no question and no second tab');
  },
  async 'two jobs before the slow page is there'(kit, t) {
    kit.siteDelay = 2500;
    const one = await kit.open(A);
    let popup = await kit.popup(one);
    await popup.until('found');
    await popup.click('go');
    await sleep(500);
    const two = await kit.open(B);
    popup = await kit.popup(two);
    await popup.until('found');
    await popup.click('go');
    const end = Date.now() + 9000;
    let texts = [];
    do { await sleep(200); texts = await Promise.all(kit.tailorPages().map((page) => box(page).catch(() => ''))); } while (texts.filter(Boolean).length < 2 && Date.now() < end);
    t.ok(texts.some((x) => x.startsWith(JOB.title)) && texts.some((x) => x.startsWith(OTHER.title)), 'each job lands in its own tab', texts.map((x) => x.slice(0, 40)));
    t.ok(Object.keys((await kit.stored()).session).length === 0, 'both removed after use');
  },
  async 'offline and back'(kit, t) {
    const page = await kit.open(A);
    let popup = await kit.popup(page);
    await popup.until('found');
    await popup.run(`Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})`);
    await popup.click('go');
    await sleep(300);
    let state = await popup.state();
    t.ok(/offline/.test(state.fail) && state.view === 'found' && kit.context.pages().length === 2, 'says offline and stays', state);
    if (process.env.SHOTS) await popup.shot(process.env.SHOTS + '/offline.png');
    // the line drops only while ATSHack loads: a reload brings the posting
    kit.siteDown = true;
    await popup.run(`Object.defineProperty(navigator,'onLine',{get:()=>true})`);
    await popup.click('go');
    await sleep(1500);
    t.ok(Object.keys((await kit.stored()).session).length === 1, 'the posting waits');
    kit.siteDown = false;
    const tailor = kit.context.pages().at(-1);
    await tailor.goto('https://www.atshack.com/tailor/');
    await tailor.waitForFunction(() => document.querySelector('#go-job')?.value.length > 200, null, { timeout: 4000 }).catch(() => {});
    t.ok((await box(tailor)).startsWith(JOB.title), 'and arrives when the page loads');
  },
  async 'time limit and closed tab'(kit, t) {
    kit.siteDown = true;
    const page = await kit.open(A);
    const popup = await kit.popup(page);
    await popup.until('found');
    await popup.click('go');
    await sleep(1000);
    const alarm = (await kit.worker().evaluate(() => chrome.alarms.getAll()))[0];
    t.ok(alarm && alarm.scheduledTime - Date.now() < 10 * 60000 + 1000, 'a ten minute timer is set', alarm);
    // make it old, then run the timer
    await kit.worker().evaluate(async (name) => {
      const all = await chrome.storage.session.get(null);
      all[name].at -= 11 * 60000;
      await chrome.storage.session.set(all);
      await chrome.alarms.create(name, { when: Date.now() + 200 });
    }, alarm.name);
    kit.siteDown = false;
    const tailor = kit.context.pages().at(-1);
    await tailor.goto('https://www.atshack.com/tailor/');
    await sleep(700);
    t.ok(await box(tailor) === '', 'an old posting is not used');
    const end = Date.now() + 8000;
    let left;
    do { await sleep(300); left = Object.keys((await kit.stored()).session).length; } while (left && Date.now() < end);
    t.ok(left === 0, 'the timer removes it');
    kit.siteDown = true;
    await tailor.close();
    const again = await kit.popup(page);
    await again.until('found');
    await again.click('go');
    await sleep(1000);
    t.ok(Object.keys((await kit.stored()).session).length === 1, 'a new one waits');
    await kit.context.pages().at(-1).close();
    await sleep(400);
    t.ok(Object.keys((await kit.stored()).session).length === 0, 'closing the tab removes it');
  },
  async 'long posting, own edits, empty box'(kit, t) {
    const page = await kit.open('https://long.example/jobs/lead');
    let popup = await kit.popup(page);
    let state = await popup.until('found');
    t.ok(/first part/.test(state.count), 'says the posting is cut', state);
    await popup.click('go');
    const [tailor] = await kit.waitTailor();
    await tailor.waitForFunction(() => document.querySelector('#go-job')?.value.length > 200);
    const text = await box(tailor);
    t.ok(text.length <= 20000 && text.length > 16000 && /[.\n]$/.test(text), 'cut at a sentence, under the limit', text.length);
    await tailor.close();
    const shop = await kit.open('https://shop.example/teapot');
    popup = await kit.popup(shop);
    await popup.until('none');
    await popup.click('paste');
    await popup.click('go');
    state = await popup.state();
    t.ok(state.view === 'edit' && /full posting/.test(state.fail), 'an empty box is not sent', state);
    await popup.type('in-title', 'Kite Tester');
    await popup.type('in-text', 'We test kites on the coast. <b>Bring gloves</b> & a hat. You will write down wind speed and line wear every hour.');
    await popup.click('go');
    const [again] = await kit.waitTailor();
    await again.waitForFunction(() => document.querySelector('#go-job')?.value.length > 50);
    t.ok((await box(again)) === 'Kite Tester\n\nWe test kites on the coast. <b>Bring gloves</b> & a hat. You will write down wind speed and line wear every hour.', 'pasted text arrives as typed', await box(again));
  },
  async 'an update while Tailor is open'(kit, t) {
    const tailor = await kit.open('https://www.atshack.com/tailor/');
    await tailor.locator('[data-cv-swap]').click();
    await tailor.locator('#go-cv').fill(RESUME);
    await kit.update();
    const page = await kit.open(A);
    const popup = await kit.popup(page);
    await popup.until('found');
    await popup.click('go');
    await tailor.waitForFunction(() => document.querySelector('#go-job').value.length > 200);
    t.ok(kit.tailorPages().length === 1 && await tailor.locator('#go-cv').inputValue() === RESUME, 'the open tab still takes the posting');
  },
  async 'speed, blocked pages, other senders'(kit, t) {
    const page = await kit.open(A);
    const times = [];
    for (let i = 0; i < 5; i++) {
      const popup = await kit.popup(page);
      await popup.until('found');
      times.push(await popup.run(`new Promise(d=>{const e=performance.getEntriesByName('found')[0];d(e?e.startTime:-1)})`));
    }
    t.ok(times.every((ms) => ms > 0 && ms < 200), 'the job shows within 200 ms', times);
    console.log('  popup, page start to job shown (ms):', times.map(Math.round).join(', '));
    const blank = await kit.context.newPage();
    await blank.goto('chrome://version');
    const state = await (await kit.popup(blank)).until('none');
    t.ok(/could not read/.test(state.none), 'a page Chrome protects gets a plain answer', state);
    // the page's own scripts can't reach the posting or the worker
    t.ok(await page.evaluate(() => typeof chrome === 'undefined' || !chrome.runtime?.sendMessage), 'job pages cannot talk to the extension');
    t.ok(await page.evaluate(() => typeof atshackReader === 'undefined'), 'nothing leaks into the page');
  }
};
(async () => {
  const [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
  const t = report(`handoff ${part}/${parts}`);
  for (const name of Object.keys(tests).filter((_, i) => i % parts === part - 1)) {
    const kit = await start();
    console.log('*', name);
    try { await tests[name](kit, t); } catch (error) { t.ok(false, name + ' ran', error.message); }
    t.ok(kit.orders.length === 0, 'no order was sent', kit.orders);
    await kit.stop();
  }
  t.end();
})();
