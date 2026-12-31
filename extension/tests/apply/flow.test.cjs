// The whole way with the real extension: dashboard message, the question window, the form on a rebuilt page, the panel, "Did you send it?".
// Chrome's own permission question is answered with real key presses, so it needs a display: xvfb-run -a -s "-screen 0 1280x900x24" node flow.test.cjs
// The dashboard page and the company pages are local copies under their real addresses. Nothing leaves the browser.
if (!process.env.BUILT) {   // always built from the source that is here
  process.env.BUILT = require('path').join(__dirname, '../../../extension-build/unpacked-apply-tests');
  require('child_process').execFileSync(process.platform === 'win32' ? 'py' : 'python3', [require('path').join(__dirname, '../../build.py'), '--apply', '--tests'], { stdio: ['ignore', 'ignore', 'inherit'] });
}
const fs = require('fs'), path = require('path');
const { start, report, sleep } = require('../kit.cjs');
const { execFileSync } = require('child_process');
const keys = (...names) => execFileSync('python3', [path.join(__dirname, '../xkey.py'), ...names]);
const people = require('./people.cjs');
const shape = (id, name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'sites', id, 'shapes.json')))[name], lists = JSON.parse(fs.readFileSync(path.join(__dirname, 'lists.json')));
const bundle = (id) => require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'sites', id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
const code = { greenhouse: bundle('greenhouse'), lever: bundle('lever') };
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../apply-key.json')));
const GH = 'https://job-boards.greenhouse.io/acme/jobs/7001', LV = 'https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-444444444444';
const ACCOUNT = 'https://www.atshack.com/account.html';
const formPage = (id, name) => `<!doctype html><html><head><title>Apply</title></head><body style="font:16px Arial;max-width:720px;margin:20px auto"><h1>Job</h1><div id="root"></div><script>window.__form=${JSON.stringify({ shape: shape(id, name), lists }).replace(/</g, '\\u003c')}</script><script>${code[id].replace(/<\/script/g, '<\\/script')}</script></body></html>`;
const application = (url, id = '11111111-2222-4333-8444-555555555555', person = people.robin) => ({ id, url, title: 'Dispatch Coordinator', company: 'Harbor Co', resume: person.resume, resumeText: person.text, letter: person.letter || undefined, profile: person.profile });

async function panel(page) {
  const cdp = page.cdp ||= await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const out = { text: '', buttons: {} };
  const text = (node) => node.nodeType === 3 ? node.nodeValue : (node.children || []).map(text).join(' ');
  const walk = (node, inside) => {
    if (node.nodeName === 'STYLE') return;
    const here = inside || node.nodeName === 'TAILOR-APPLY';
    if (here && node.nodeName === 'BUTTON') out.buttons[text(node).replace(/\s+/g, ' ').trim() || node.attributes[node.attributes.indexOf('aria-label') + 1]] = node.nodeId;
    if (here && node.nodeType === 3) out.text += ' ' + node.nodeValue;
    for (const child of [...(node.children || []), ...(node.shadowRoots || []), ...(node.contentDocument ? [node.contentDocument] : [])]) walk(child, here);
  };
  walk(root, false);
  out.text = out.text.replace(/\s+/g, ' ').trim();
  return out;
}
async function until(page, pattern, ms = 25000) { const end = Date.now() + ms; let now; do { now = await panel(page).catch(() => ({ text: '', buttons: {} })); if (pattern.test(now.text)) return now; await sleep(150); } while (Date.now() < end); return now; }
async function press(page, label) {
  const { buttons } = await panel(page);
  await page.cdp.send('DOM.scrollIntoViewIfNeeded', { nodeId: buttons[label] });
  const { model } = await page.cdp.send('DOM.getBoxModel', { nodeId: buttons[label] });
  const [x1, y1, , , x2, y2] = model.border;
  await page.mouse.click((x1 + x2) / 2, (y1 + y2) / 2);
}
const shot = async (page, name) => { if (process.env.OUT) { await sleep(350); await page.screenshot({ path: `${process.env.OUT}/${name}.png` }); } };
const ask = (page, message, id = EXT) => page.evaluate(([to, what]) => new Promise((done) => {
  if (!window.chrome?.runtime?.sendMessage) return done('no channel');
  const timer = setTimeout(done, 4000, 'no answer');
  try { chrome.runtime.sendMessage(to, what, (answer) => { const error = chrome.runtime.lastError?.message; clearTimeout(timer); done(answer ?? 'refused: ' + error); }); } catch (error) { done('refused: ' + error.message); }
}), [id, message]);
const allow = (kit, origins) => kit.worker().evaluate((list) => chrome.permissions.contains({ origins: list }), origins);

(async () => {
  const t = report('apply flow');
  const kit = await start({ headless: false, size: [1280, 900] });
  try {
    await kit.context.route((url) => url.href.startsWith('https://job-boards.greenhouse.io/') || url.href.startsWith('https://jobs.lever.co/'), (route) => {
      if (route.request().method() !== 'GET') { kit.orders.push(route.request().url()); return route.abort(); }
      const url = route.request().url();
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: /thanks/.test(url) ? '<h1>Thank you for applying</h1>' : /lever/.test(url) ? formPage('lever', 'lever-05') : formPage('greenhouse', 'greenhouse-03') });
    });
    t.ok(kit.id === EXT, 'the ID in the handover file is the ID of this build', kit.id);
    const dash = await kit.open(ACCOUNT);
    let answer = await ask(dash, { type: 'apply.hello', v: 1 });
    t.ok(answer.ok && answer.v === 1 && answer.sites.includes('lever'), 'the dashboard finds the extension', answer);

    // who may talk to it
    const other = await kit.open('https://www.atshack.com/tailor/');
    t.ok(/no channel|refused/.test(await ask(other, { type: 'apply.hello', v: 1 })), 'another page of our site is not let in');
    await other.close();
    const stranger = await kit.open('https://job-boards.greenhouse.io/evil/jobs/1');
    t.ok(/no channel|refused/.test(await ask(stranger, { type: 'apply.results', v: 1 })), 'a job site is not let in');
    await stranger.close();
    for (const [name, change, reason] of [['a link to a site we do not fill in', { url: 'https://www.linkedin.com/jobs/view/1' }, 'site'], ['a script link', { url: 'javascript:alert(1)' }, 'link'], ['a look-alike host', { url: 'https://jobs.lever.co.evil.example/acme/0b0b0b0b-1111-4222-8333-444444444444' }, 'site'],
      ['no resume file', { resume: null }, 'resume'], ['an exe', { resume: { name: 'a.exe', type: 'application/pdf', base64: 'AAAA' } }, 'resume'], ['no id', { id: 'x' }, 'fields']]) {
      answer = await ask(dash, { type: 'apply.start', v: 1, application: { ...application(GH), ...change } });
      t.ok(answer.ok === false && answer.reason === reason, name + ' is refused', answer);
    }
    t.ok((await ask(dash, { type: 'apply.hello', v: 9 })).reason === 'version', 'another version is refused');
    t.ok(/refused|no answer/.test(JSON.stringify(await ask(dash, { type: 'apply.claim', v: 1 }))), 'inside messages cannot be sent from the page');
    t.ok(kit.context.pages().length <= 3, 'refused jobs open nothing', kit.context.pages().map((page) => page.url()));

    // the first job on a system: our window explains, Chrome asks
    const opened = kit.context.waitForEvent('page', { timeout: 8000 }).catch(() => null);
    answer = await ask(dash, { type: 'apply.start', v: 1, application: application(GH) });
    t.ok(answer.ok && answer.step === 'ask' && answer.site === 'greenhouse', 'the first time it asks', answer);
    const window_ = await opened || kit.context.pages().find((page) => page.url().includes('/apply/ask.html'));
    await window_.waitForFunction(() => document.getElementById('job').textContent);
    const words = await window_.evaluate(() => document.querySelector('main').innerText);
    t.ok(/job-boards\.greenhouse\.io/.test(words) && /Robin-Vale\.pdf and Robin-Vale-letter\.pdf/.test(words) && /you press Submit/.test(words), 'it says where, what and who submits', words);
    await window_.setViewportSize({ width: 440, height: 600 }).catch(() => {});
    await shot(window_, 'ask');
    t.ok(!kit.context.pages().some((page) => page.url().startsWith(GH)), 'nothing opens before the yes');
    t.ok(!(await allow(kit, ['https://job-boards.greenhouse.io/*'])), 'no access before the yes');
    const formOpens = kit.context.waitForEvent('page', { timeout: 9000 });
    await window_.bringToFront();
    await window_.click('#yes');
    await sleep(1000);
    if (process.env.OUT) execFileSync('import', ['-window', 'root', process.env.OUT + '/chrome-asks.png']);
    keys('Tab', 'Return');
    const form = await formOpens;
    let now = await until(form, /Filled in\. Check it/);
    t.ok(await allow(kit, ['https://job-boards.greenhouse.io/*']) && !(await allow(kit, ['https://jobs.lever.co/*'])) && !(await allow(kit, ['https://www.indeed.com/*'])), 'only the asked site is allowed');
    t.ok(/Filled in\. Check it, then submit\./.test(now.text), 'the panel says it is filled in', now.text.slice(0, 300));
    const truth = await form.evaluate(() => window.truth());
    t.ok(truth[0] === 'Robin' && truth[6] === 'Tacoma, Washington, United States' && truth[7] === 'Robin-Vale.pdf' && truth[9] === 'University of Washington', 'the form itself holds the answers', truth);
    t.ok(/You answer \d+ required questions/.test(now.text) && /work permit or visa/.test(now.text) && /gender or identity/.test(now.text), 'the panel lists what only the person can answer', now.text);
    t.ok(await form.evaluate(() => window.sent) === 0, 'nothing was sent');
    await shot(form, 'filled');
    // the list ticks off what the person answers
    await form.locator('#question_37463304002').fill('My own words.');
    await sleep(1300);
    await shot(form, 'answered');
    answer = await ask(dash, { type: 'apply.results', v: 1 });
    t.ok(answer.ok && answer.results.length === 0, 'the dashboard hears nothing before the person says so', answer);
    // the person sends it on their own
    await form.bringToFront();
    await form.locator('button[type=submit]').click();
    now = await until(form, /Did you send it\?/);
    t.ok(/Did you send it\?/.test(now.text) && await form.evaluate(() => window.sent) === 1, 'after the person sends it, the panel asks', now.text);
    await shot(form, 'did-you');
    await press(form, 'Not yet');
    now = await until(form, /Filled in\./);
    t.ok((await ask(dash, { type: 'apply.results', v: 1 })).results.length === 0, 'Not yet tells the dashboard nothing');
    await form.bringToFront();
    await form.locator('button[type=submit]').click();
    await until(form, /Did you send it\?/);
    await form.goto('https://job-boards.greenhouse.io/acme/jobs/7001/thanks');   // the company's thank-you page
    now = await until(form, /Did you send it\?/);
    t.ok(/Did you send it\?/.test(now.text), 'the question is still there on the next page', now.text);
    await press(form, 'Yes, I sent it');
    await until(form, /Marked as sent/);
    answer = await ask(dash, { type: 'apply.results', v: 1 });
    t.ok(answer.results.length === 1 && answer.results[0].id === application(GH).id && answer.results[0].answer === 'sent' && Object.keys(answer.results[0]).length === 3, 'the dashboard gets the yes and nothing personal', answer);
    answer = await ask(dash, { type: 'apply.saved', v: 1, ids: [application(GH).id] });
    t.ok(answer.ok && (await ask(dash, { type: 'apply.results', v: 1 })).results.length === 0, 'and it is forgotten after the save');
    t.ok(!JSON.stringify(await kit.stored()).includes('Robin'), 'no resume is left behind', await kit.stored());
    await form.close();

    // the same system again: straight to the form
    await dash.bringToFront();
    const again = kit.context.waitForEvent('page', { timeout: 8000 });
    answer = await ask(dash, { type: 'apply.start', v: 1, application: application(GH, '33333333-2222-4333-8444-555555555555', people.devon) });
    t.ok(answer.step === 'opened', 'an allowed site opens at once', answer);
    const second = await again;
    now = await until(second, /Filled in\. Check it/);
    t.ok((await second.evaluate(() => window.truth()))[3] === 'devon.new@example.com', 'what the account says beats the resume');
    await second.close();

    // another system asks again, and only the page of that job is filled in
    await dash.bringToFront();
    const asks = kit.context.waitForEvent('page', { timeout: 8000 });
    answer = await ask(dash, { type: 'apply.start', v: 1, application: application(LV, '22222222-2222-4333-8444-555555555555', people.ana) });
    t.ok(answer.step === 'ask', 'the next system asks too', answer);
    const window2 = await asks;
    await window2.waitForFunction(() => document.getElementById('job').textContent);
    const next = kit.context.waitForEvent('page', { timeout: 9000 });
    await window2.bringToFront();
    await window2.click('#yes');
    await sleep(1000);
    keys('Tab', 'Return');
    const lever = await next;
    now = await until(lever, /Filled in\. Check it/);
    t.ok(lever.url() === LV + '/apply' && /Ana Maria Torres/i.test(now.text), 'Lever is filled in', now.text.slice(0, 200));
    t.ok((await lever.evaluate(() => window.truth()))[0] === 'resume_ana.pdf' && await lever.evaluate(() => window.sent) === 0, 'with the file, and not sent');
    await shot(lever, 'lever');
    await lever.goto('https://jobs.lever.co/acme/99999999-1111-4222-8333-444444444444/apply');
    await sleep(3500);
    t.ok((await panel(lever)).text === '' && (await lever.evaluate(() => window.truth())).every((value) => !value), 'another job in the same tab gets nothing');
    await lever.close();
    await sleep(300);
    t.ok(!JSON.stringify(await kit.stored()).includes('Torres'), 'closing the tab forgets the resume');
  } catch (error) { t.ok(false, 'the flow ran', error.stack.slice(0, 900)); }
  t.ok(kit.orders.length === 0, 'no request with a body left the forms', kit.orders);
  await kit.stop();
  t.end();
})();
