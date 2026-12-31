// The saved resume, the speed on very big pages, and the page check itself.
const fs = require('fs');
const path = require('path');
const { start, report, sleep } = require('./kit.cjs');
const { JOB, boards } = require('./fixtures.cjs');
const A = 'https://job-boards.greenhouse.io/harborpine/jobs/4000001';
const B = 'https://www.juniperstreet.example/careers/pastry-lead';
const RESUME = 'Robin Vale\nrobin@example.com\n\nEXPERIENCE\nDispatcher, Fern Movers, 2021 to 2025\n' + 'Planned routes for nine vans and answered drivers by phone. '.repeat(5).trim();
const NEWER = RESUME.replace('nine vans', 'fourteen vans');
const cv = (page) => page.locator('#go-cv').inputValue();

// the note sits in a closed shadow root, so it is read and clicked from outside, the way a person does it
async function look(page) {
  const cdp = page.cdp ||= await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const out = { text: '', buttons: {} };
  const text = (node) => node.nodeType === 3 ? node.nodeValue : (node.children || []).map(text).join('');
  const walk = (node, inside) => {
    if (node.nodeName === 'STYLE') return;
    const here = inside || node.nodeName === 'TAILOR-NOTE';
    if (here && node.nodeName === 'BUTTON') { out.buttons[text(node) || 'Close'] = node.nodeId; return; }
    if (here && node.nodeType === 3) out.text += node.nodeValue;
    for (const child of [...(node.children || []), ...(node.shadowRoots || []), ...(node.contentDocument ? [node.contentDocument] : [])]) walk(child, here);
  };
  walk(root, false);
  return out;
}
async function until(page, pattern, ms = 6000) { const end = Date.now() + ms; let now; do { now = await look(page); if (pattern.test(now.text)) return now; await sleep(100); } while (Date.now() < end); return now; }
async function press(page, label) {
  const { buttons } = await look(page);
  const { model } = await page.cdp.send('DOM.getBoxModel', { nodeId: buttons[label] });
  const [x1, y1, , , x2, y2] = model.border;
  await page.mouse.click((x1 + x2) / 2, (y1 + y2) / 2);
}
const addResume = async (page, text) => { await page.locator('[data-cv-swap]').click(); await page.locator('#go-cv').fill(text); await page.locator('[data-save-text]').click(); };
async function sendJob(kit, url) {
  const before = kit.tailorPages().length;
  const page = await kit.open(url);
  const popup = await kit.popup(page);
  await popup.until('found');
  await popup.click('go');
  await popup.until('sent').catch(() => {});
  await sleep(300);
  const tailor = kit.tailorPages().at(-1) || (await kit.waitTailor(before + 1)).at(-1);
  await tailor.waitForFunction(() => document.querySelector('#go-job')?.value.length > 200);
  return tailor;
}
const local = async (kit) => (await kit.stored()).local;
const mine = (popup) => popup.run(`(()=>{const t=(id)=>document.getElementById(id);return {shown:!t('mine').hidden,name:t('mine-name').textContent,why:t('mine-why').textContent,on:t('mine-switch').getAttribute('aria-checked'),switch:!t('mine-switch').hidden,remove:!t('mine-remove').hidden}})()`);
const shot = async (page, name) => { if (process.env.OUT) { await sleep(300); await page.screenshot({ path: `${process.env.OUT}/${name}.png` }); } };

const big = (cards, deep) => Array.from({ length: cards }, (_, i) => `<div class="c"><a href="/jobs/view/${900000 + i}">Night Shift Picker ${i}</a>${'<div><span>Bright Yard Co</span><i></i></div>'.repeat(deep)}</div>`).join('');
const css = Array.from({ length: 1500 }, (_, i) => `.c .z${i}>span,.k${i}:hover{color:#${(i % 900) + 100}}`).join('');
const frames = '<iframe src="https://never.example/ad" width="300" height="250"></iframe>' + '<iframe srcdoc="<p>ad</p>" width="200" height="90"></iframe>'.repeat(12);
const heavy = (html, at) => html.replace('</head>', `<style>${css}</style></head>`).replace(at, at + big(500, 20)).replace('</body>', frames + '</body>');

const tests = {
  async 'nothing is saved without a yes'(kit, t) {
    const tailor = await sendJob(kit, A);
    t.ok(!(await look(tailor)).text.includes('Save'), 'no question before there is a resume');
    await addResume(tailor, RESUME);
    let now = await until(tailor, /Save this resume/);
    t.ok(/for your next job/.test(now.text) && /this device only/.test(now.text), 'it asks once a resume is there', now.text);
    t.ok(Object.keys(await local(kit)).length === 0, 'nothing is saved while it asks', await local(kit));
    await shot(tailor, 'ask');
    await press(tailor, 'No thanks');
    await sleep(300);
    t.ok(JSON.stringify(await local(kit)) === '{"remember":false}' && await tailor.locator('tailor-note').count() === 0, 'No thanks saves nothing but the no', await local(kit));
    await tailor.close();
    const next = await sendJob(kit, B);
    t.ok(await cv(next) === '', 'the next job comes without a resume');
    await addResume(next, RESUME);
    await sleep(1500);
    t.ok(!/Save/.test((await look(next)).text), 'it does not ask again after a no');
  },
  async 'saved, filled in, replaced, removed'(kit, t) {
    let tailor = await sendJob(kit, A);
    await addResume(tailor, RESUME);
    await until(tailor, /Save this resume/);
    await press(tailor, 'Save it');
    t.ok(/Saved on this device/.test((await until(tailor, /Saved on/)).text), 'it says it is saved');
    let kept = await local(kit);
    t.ok(kept.remember === true && kept.resume.text === RESUME && Object.keys(kept.resume).length === 3, 'the exact resume is saved', kept);
    t.ok(Object.keys(await kit.worker().evaluate(() => chrome.storage.sync.get(null))).length === 0, 'nothing is synced');
    await tailor.close();

    tailor = await sendJob(kit, B);
    await tailor.waitForFunction(() => document.querySelector('[data-resume-preview]')?.checkVisibility());
    t.ok(await cv(tailor) === RESUME && /Robin Vale/.test(await tailor.locator('[data-resume-paper]').textContent()), 'the next job arrives with the resume there');
    t.ok(/with your saved resume/.test((await until(tailor, /saved resume/)).text), 'and it says so');
    t.ok(await tailor.evaluate(() => document.activeElement.id) === 'userEmail', 'the cursor waits on the email');
    const draft = JSON.parse(await tailor.evaluate(() => sessionStorage.getItem('atshack:tailor:workspace-draft')));
    t.ok(draft.text === RESUME && draft.job.length > 200, 'the page itself has both, ready to order');
    await shot(tailor, 'filled');
    await sleep(1200);
    t.ok(!/Save this/.test((await look(tailor)).text), 'the same resume is not asked about again');

    // a changed resume: asked, never replaced on its own
    await tailor.locator('[data-edit-text]').click();
    await tailor.locator('#go-cv').fill(NEWER);
    await tailor.locator('[data-save-text]').click();
    await until(tailor, /instead of your old one/);
    t.ok((await local(kit)).resume.text === RESUME, 'the old one stays until the yes');
    await press(tailor, 'Save it');
    await until(tailor, /Saved on/);
    t.ok((await local(kit)).resume.text === NEWER, 'the new one takes its place');

    // a resume that is on the page is never touched
    await tailor.locator('[data-edit-text]').click();
    await tailor.locator('#go-cv').fill(RESUME + '\nOnly on this page.');
    await tailor.locator('[data-save-text]').click();
    await tailor.waitForFunction(() => document.querySelector('[data-resume-preview]').checkVisibility());
    const page = await kit.open(A);
    let popup = await kit.popup(page);
    await popup.until('found');
    let row = await mine(popup);
    t.ok(row.shown && row.remove && !row.switch && /Saved on this device only/.test(row.why), 'the popup shows the saved resume and a way to remove it', row);
    if (process.env.OUT) await popup.shot(process.env.OUT + '/popup-saved.png');
    await popup.click('go');
    await sleep(600);
    await tailor.keyboard.press('Tab');
    await tailor.keyboard.press('Enter');   // Replace it (the posting)
    await sleep(500);
    t.ok(await cv(tailor) === RESUME + '\nOnly on this page.', 'the resume on the page stays');

    popup = await kit.popup(page);
    await popup.until('found');
    await popup.click('mine-remove');
    await sleep(200);
    row = await mine(popup);
    t.ok(Object.keys(await local(kit)).length === 0 && row.switch && row.on === 'false' && /removed/.test(row.why), 'Remove my resume removes it all', row);
    for (const old of kit.tailorPages()) await old.close();
    const clean = await sendJob(kit, B);
    await sleep(500);
    t.ok(await cv(clean) === '', 'after that the next job comes without it');
  },
  async 'turned on in the popup, undo, and who can read it'(kit, t) {
    const page = await kit.open(A);
    const popup = await kit.popup(page);
    await popup.until('found');
    t.ok((await mine(popup)).on === 'false', 'off until the person turns it on', await mine(popup));
    if (process.env.OUT) await popup.shot(process.env.OUT + '/popup-off.png');
    await popup.click('mine-switch');
    await sleep(150);
    t.ok((await mine(popup)).on === 'true' && (await local(kit)).remember === true, 'the switch turns it on');
    await popup.close();
    const tailor = await sendJob(kit, A);
    await addResume(tailor, RESUME);
    await until(tailor, /Saved on this device/);
    t.ok((await local(kit)).resume?.text === RESUME, 'then the first resume is kept without a second question');
    const seen = await kit.worker().evaluate(async () => {
      const [tab] = await chrome.tabs.query({ url: 'https://www.atshack.com/tailor/*' });
      const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: async () => { try { return JSON.stringify(await chrome.storage.local.get(null)); } catch (error) { return 'refused'; } } });
      return frame.result;
    });
    t.ok(seen === 'refused', 'a script in a web page cannot read the saved resume', seen);
    t.ok(await page.evaluate(() => !JSON.stringify({ ...localStorage, ...sessionStorage }).includes('Robin')), 'job pages hold nothing of it');
    await press(tailor, 'Undo');
    await sleep(300);
    t.ok(Object.keys(await local(kit)).length === 0, 'Undo removes it');
  },
  async 'very big pages'(kit, t) {
    await kit.context.route('https://never.example/**', () => {});   // an ad that never answers
    const list = 'https://www.linkedin.com/jobs/search/?currentJobId=1';
    const indeed = 'https://www.indeed.com/jobs?q=dispatch&vjk=2';
    const plain = (head) => `<!doctype html><html><head><title>${JOB.title} | Harbor</title><meta property="og:site_name" content="${JOB.company.replace('&', '&amp;')}">${head}</head><body><div class="menu"></div><main><h1>${JOB.title}</h1><a href="/apply">Apply now</a>${JOB.html}</main></body></html>`;
    const data = `<script type="application/ld+json">${JSON.stringify({ '@type': 'JobPosting', title: JOB.title, description: JOB.html, hiringOrganization: { name: JOB.company } })}</script>`;
    const pages = {
      'LinkedIn list': [list, heavy(boards[list], '<div class="list">')], 'Indeed list': [indeed, heavy(boards[indeed], '<div class="list">')],
      'company page with job data': ['https://www.harborpine.example/careers/big-1', heavy(plain(data), '<div class="menu">').replaceAll('/jobs/view/', '/about/')],
      'company page without job data': ['https://www.harborpine.example/careers/big-2', heavy(plain(''), '<div class="menu">').replaceAll(/<a href="\/jobs\/view\/\d+">(.*?)<\/a>/g, '<b>$1</b>')]
    };
    for (const [name, [url, html]] of Object.entries(pages)) {
      kit.pages[url] = html;
      const page = await kit.open(url);
      const count = await page.evaluate(() => document.getElementsByTagName('*').length);
      const times = [];
      for (let i = 0; i < 5; i++) {
        const popup = await kit.popup(page);
        const state = await popup.until('found');
        if (state?.title !== JOB.title) t.ok(false, name + ' reads the right job', state);
        times.push(Math.round(await popup.run(`new Promise(d=>{const e=performance.getEntriesByName('found')[0];d(e?e.startTime:-1)})`)));
      }
      const middle = [...times].sort((a, b) => a - b)[2];
      t.ok(middle > 0 && middle < 200, `${name}: the job shows within 200 ms`, times);
      console.log(`  ${name}, ${count} elements, popup start to job shown (ms): ${times.join(', ')}`);
      await page.close();
    }
  },
  async 'the page check'(kit, t) {
    const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8').replace('export function', 'function');
    const script = [read('../src/page/reader.js'), read('../src/shared/trim.js'), read('page-check.js')].join('\n');
    const indeed = 'https://www.indeed.com/jobs?q=dispatch&vjk=2';
    let page = await kit.open(indeed);
    const check = async () => JSON.parse(await page.evaluate(`(()=>{${script}\n;return jobCheck()})()`));
    let answer = await check();
    t.ok(answer.verdict === 'SAME' && answer.wordsOnPage > 80 && !answer.missing.length && !answer.extra.length, 'a right reading is the same word by word', answer);
    t.ok(answer.alsoReadFromJobDetails === true, 'the Job details block alone is no LOOK', answer);
    // the block folds its benefits away, which is still the same block
    await page.evaluate(() => { document.querySelector('[data-testid="structured-job-summary"]').lastElementChild.style.cssText = 'display:block;height:0;overflow:hidden'; });
    answer = await check();
    t.ok(answer.verdict === 'SAME', 'a folded Job details block is no LOOK', answer);
    // the reader is made blind to one line, and made to say one line that isn't there: the check must see both
    answer = JSON.parse(await page.evaluate(`(()=>{${script}\nconst real=jobReader.read();const lines=real.text.split('\\n');const gone=lines.findIndex((l)=>/^- /.test(l));window.gone=lines[gone];lines[gone]='- Juggles seven lemons';globalThis.jobReader={...jobReader,read:()=>({...real,text:lines.join('\\n')})};return jobCheck()})()`));
    const gone = await page.evaluate(() => window.gone);
    t.ok(answer.verdict === 'LOOK' && answer.extra.join(' ').includes('Juggles seven lemons') && gone.replace(/^- /, '').split(/\W+/).filter(Boolean).slice(0, 3).every((word) => answer.missing.join(' ').includes(word)), 'a missing and an extra line are both named', [gone, answer]);
  }
};
(async () => {
  const [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
  const t = report(`resume ${part}/${parts}`);
  for (const name of Object.keys(tests).filter((_, i) => i % parts === part - 1)) {
    const kit = await start();
    console.log('*', name);
    try { await tests[name](kit, t); } catch (error) { t.ok(false, name + ' ran', error.message); }
    t.ok(kit.orders.length === 0, 'no order was sent', kit.orders);
    await kit.stop();
  }
  t.end();
})();
