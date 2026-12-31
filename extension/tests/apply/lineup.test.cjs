// "Line them up" with the real built extension: the question window, one job ahead, the person's own press, receipt or question, later, closed, stopped.
//   xvfb-run -a -s "-screen 0 1280x900x24" node lineup.test.cjs
// Everything is a local copy under an invented company. Nothing leaves the browser.
if (!process.env.BUILT) { process.env.BUILT = require('path').join(__dirname, '../../../extension-build/unpacked-apply-tests'); require('child_process').execFileSync(process.platform === 'win32' ? 'py' : 'python3', [require('path').join(__dirname, '../../build.py'), '--apply', '--tests'], { stdio: ['ignore', 'ignore', 'inherit'] }); }
const path = require('path'), { execFileSync } = require('child_process');
const { start, report, sleep } = require('../kit.cjs');
const { robin } = require('./people.cjs');
const { id: EXT } = JSON.parse(require('fs').readFileSync(path.join(__dirname, '../../apply-key.json')));
const GH = (n) => `https://job-boards.greenhouse.io/acme/jobs/${n}`, LV = 'https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-444444444444';
const job = (n, url = GH(n)) => ({ id: `11111111-2222-4333-8444-${String(n).padStart(12, '0')}`, url, title: 'Dispatch Coordinator', company: 'Harbor Co ' + n, resume: robin.resume, resumeText: robin.text, profile: robin.profile });
// receipt: the company's thank-you page. Without it the page says nothing at all
const form = (url) => `<!doctype html><meta charset="utf-8"><title>Apply</title><form id="application-form"><label for="first_name">First Name*</label><input id="first_name" name="first_name" required><label for="last_name">Last Name*</label><input id="last_name" name="last_name" required>
 <label for="email">Email*</label><input id="email" name="email" type="email" required><label for="phone">Phone</label><input id="phone" name="phone" type="tel"><label for="resume">Resume/CV*</label><input id="resume" name="resume" type="file" required>
 <label for="why">Why do you want to work at Harbor Co?*</label><textarea id="why" required></textarea><label><input type="checkbox" id="ok" required> I certify that everything here is true*</label><button type="submit">Submit application</button></form>
 <script>const form = document.querySelector('form'); form.addEventListener('submit', async (event) => { event.preventDefault(); const said = await (await fetch(location.pathname, { method: 'POST', body: JSON.stringify([...form.querySelectorAll('input,textarea')].map((el) => el.type === 'file' ? el.files[0]?.name : el.type === 'checkbox' ? el.checked : el.value)) })).text(); if (said) location.href = location.pathname + said; });</script>`;

const nodes = async (page) => {
  const cdp = page.cdp ||= await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const out = { text: '', buttons: {} }, text = (node) => node.nodeType === 3 ? node.nodeValue : (node.children || []).map(text).join(' ');
  const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-LINE'; if (here && node.nodeName === 'BUTTON') out.buttons[text(node).replace(/\s+/g, ' ').trim()] = node.nodeId; if (here && node.nodeType === 3) out.text += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false); out.text = out.text.replace(/\s+/g, ' ').trim(); return out;
};
const until = async (page, pattern, ms = 25000) => { const end = Date.now() + ms; let now = { text: '', buttons: {} }; do { now = await nodes(page).catch(() => now); if (pattern.test(now.text)) return now; await sleep(120); } while (Date.now() < end); return now; };
const press = async (page, label) => { const { buttons } = await nodes(page), name = Object.keys(buttons).find((each) => label.test(each)); await page.cdp.send('DOM.scrollIntoViewIfNeeded', { nodeId: buttons[name] }); const { model: { border } } = await page.cdp.send('DOM.getBoxModel', { nodeId: buttons[name] }); await page.mouse.click((border[0] + border[4]) / 2, (border[1] + border[5]) / 2); };

(async () => {
  const t = report('line them up'), kit = await start({ headless: false, size: [1280, 900] });
  const posts = [], plan = {};   // plan: what the company answers per job
  try {
    await kit.context.route((url) => /greenhouse\.io$|lever\.co$/.test(url.hostname), (route) => {
      const url = new URL(route.request().url()), n = url.pathname.match(/jobs\/(\d+)/)?.[1];
      if (route.request().method() === 'POST') { posts.push([n, ...JSON.parse(route.request().postData())]); return route.fulfill({ body: plan[n] === 'silent' ? '' : '/confirmation' }); }
      const html = /confirmation/.test(url.pathname) ? '<h1>Thank you for applying</h1><p>Your application has been received.</p>' : plan[n] === 'signin' && !url.searchParams.has('in') ? `<h1>Log in</h1><form><input type="password"></form><fieldset id="email-verification"><input id="security-input-0"></fieldset><a id="in" href="${GH(n)}?in=1">in</a>` : form(url.href);
      return route.fulfill({ contentType: 'text/html; charset=utf-8', body: html });
    });
    const dash = await kit.open('https://www.atshack.com/account.html');
    const ask = (message) => dash.evaluate(([to, what]) => new Promise((done) => chrome.runtime.sendMessage(to, what, (answer) => done(answer ?? 'refused'))), [EXT, { v: 1, ...message }]);
    const steps = async () => (await ask({ type: 'lineup.status' })).jobs.map((each) => each.step).join();
    const tab = async (n) => { for (let i = 0; i < 300; i++) { const page = kit.context.pages().find((each) => each.url().includes('/jobs/' + n)); if (page) return page; await sleep(100); } throw new Error(`job ${n} did not open. ${JSON.stringify(await steps())} ${JSON.stringify(await kit.worker().evaluate(() => chrome.tabs.query({}).then((all) => all.map((tab) => [tab.id, tab.active, tab.status, tab.url || tab.pendingUrl || 'no address']))))} pages ${kit.context.pages().map((page) => page.url())}`); };
    // Playwright tells every page that it is in front, so Chrome itself is asked which tab is
    const hidden = async (page) => !(await kit.worker().evaluate((url) => chrome.tabs.query({ active: true }).then((tabs) => tabs.some((tab) => tab.url === url)), page.url()));

    const hello = await ask({ type: 'apply.hello' }); t.ok(hello.sites.includes('greenhouse') && hello.phenomHosts.includes('jobs.bswhealth.com') && hello.phenomHosts.every((host) => /^[\w.-]+$/.test(host)), 'hello names the Phenom addresses we know', hello.phenomHosts);
    // ---- what is refused ----
    for (const [name, list, reason] of [['nothing', [], 'fields'], ['eleven jobs', Array.from({ length: 11 }, (_, i) => job(900 + i)), 'fields'], ['the same job id twice', [job(1), job(1)], 'fields'], ['a system we do not know', [job(1), job(2, 'https://www.linkedin.com/jobs/view/1')], 'site'], ['answers that are no answers', [{ ...job(1), answers: 'x' }], 'fields']]) { const answer = await ask({ type: 'lineup.start', applications: list }); t.ok(!answer.ok && answer.reason === reason, `${name}: refused`, answer); }

    // ---- the first time our own window explains it, and Chrome asks once for all systems ----
    let answer = await ask({ type: 'lineup.start', applications: [job(1), job(2), job(3), job(4, LV)] });
    t.ok(answer.ok && answer.step === 'ask', 'the first time it asks', answer);
    let win; for (let i = 0; i < 60 && !(win = kit.context.pages().find((page) => page.url().includes('/apply/ask.html'))); i++) await sleep(100);
    await win.waitForFunction(() => document.getElementById('job').textContent);
    const words = await win.evaluate(() => document.querySelector('main').innerText);
    t.ok(/these 4 jobs/.test(words) && /job-boards\.greenhouse\.io, jobs\.lever\.co/.test(words) && /We never do/.test(words) && /answers you saved/.test(words), 'it says how many, where, and who presses Submit', words);
    if (process.env.OUT) { await win.setViewportSize({ width: 440, height: 600 }).catch(() => {}); await win.screenshot({ path: process.env.OUT + '/line-ask.png' }); }
    t.ok(!kit.context.pages().some((page) => /greenhouse|lever/.test(page.url())), 'nothing opens before the yes');
    await win.bringToFront(); await win.click('#yes'); await sleep(900);
    execFileSync('python3', [path.join(__dirname, '../xkey.py'), 'Tab', 'Return']);

    // ---- one job in front, one prepared behind it, no more ----
    const one = await tab(1), two = await tab(2);
    let now = await until(one, /left for you/);
    t.ok(/^2 left for you, then Submit/.test(now.text) && /Job 1 of 4/.test(now.text), 'only what is left is on the list', now.text);
    now = await until(two, /left for you/);
    t.ok(/^2 left for you/.test(now.text) && await hidden(two), 'the next one is filled in while it waits in the back', now.text);
    t.ok(!kit.context.pages().some((page) => /jobs\/3|lever/.test(page.url())), 'the third is not opened yet');
    t.ok((await ask({ type: 'lineup.start', applications: [job(9)] })).reason === 'busy', 'a second line has to wait');
    const status = (await ask({ type: 'lineup.status' })).jobs;
    t.ok(status[0].now && !status[1].now && status[0].left === 2, 'the dashboard hears what is on the screen and what is left', status);

    // ---- a click made by the page is not the person's press ----
    await one.evaluate(() => document.querySelector('button').click());
    await sleep(600);
    t.ok(posts.length === 0 && await steps() === 'open,open,waiting,waiting', 'a click by a script counts for nothing', await steps());

    await one.click('button[type=submit]'); await sleep(600);
    t.ok(posts.length === 0 && /^open,/.test(await steps()), 'a press that Chrome holds back, because an answer is missing, is no send', await steps());

    // ---- the keyboard way: Alt+N, answer, Alt+N, tick, Alt+N, Enter ----
    await one.bringToFront();
    await one.keyboard.press('Alt+n'); t.ok(await one.evaluate(() => document.activeElement.id) === 'why', 'Alt+N goes to the first open question');
    await one.keyboard.type('Close to home.');
    await one.keyboard.press('Alt+n'); t.ok(await one.evaluate(() => document.activeElement.id) === 'ok' && !(await one.evaluate(() => document.getElementById('ok').checked)), 'then to the promise, which it leaves unticked');
    await one.keyboard.press('Space');
    now = await until(one, /^Ready/);
    t.ok(/Ready\. Press Submit/.test(now.text) && posts.length === 0, 'everything answered: it waits for the person', now.text);
    await one.keyboard.press('Alt+n'); await sleep(700);
    t.ok(await one.evaluate(() => document.activeElement.textContent) === 'Submit application' && posts.length === 0, 'Alt+N stands on Submit and does not press it');
    await one.keyboard.press('Enter');
    for (let i = 0; i < 60 && await hidden(two); i++) await sleep(150);
    t.ok(posts.length === 1 && posts[0][1] === 'Robin' && posts[0][5] === 'Robin-Vale.pdf' && posts[0][6] === 'Close to home.', 'the person sent it, once', posts);
    t.ok(!(await hidden(two)), 'after the receipt the next job is in front by itself');
    answer = await ask({ type: 'lineup.status' });
    t.ok(answer.jobs[0].step === 'sent' && answer.jobs[0].by === 'page' && !!(await tab(3)), 'sent, seen on the page, and the third is being prepared', answer.jobs);
    t.ok((await ask({ type: 'apply.results' })).results.some((each) => each.id === job(1).id && each.answer === 'sent'), 'the dashboard gets it the usual way');

    // ---- no receipt: ask, never guess ----
    plan[2] = 'silent';
    await two.keyboard.press('Alt+n'); await two.keyboard.type('x'); await two.keyboard.press('Alt+n'); await two.keyboard.press('Space'); await until(two, /^Ready/); await two.keyboard.press('Alt+n'); await two.keyboard.press('Enter');
    now = await until(two, /Did you send it/);
    t.ok(/Did you send it/.test(now.text) && !(await hidden(two)), 'no receipt: it asks', now.text);
    await press(two, /^Not yet/); now = await until(two, /^Ready/);
    t.ok(/^Ready/.test(now.text) && /^sent,open/.test(await steps()), '"Not yet" gives the form back', await steps());
    const three = await tab(3); await until(three, /left for you/);

    // ---- later ----
    await press(two, /^Later/); await sleep(700);
    answer = (await ask({ type: 'lineup.status' })).jobs;
    t.ok(!(await hidden(three)) && answer[1].later && answer[1].step === 'open', 'Later goes on and keeps the job', answer);
    let lever; for (let i = 0; i < 60 && !(lever = kit.context.pages().find((page) => page.url().includes('lever'))); i++) await sleep(150);
    t.ok(!!lever, 'the last one is being prepared');

    // ---- the person closes a tab ----
    await three.close(); await sleep(900);
    t.ok(/^sent,open,closed,open$/.test(await steps()), 'a closed tab is closed, not sent', await steps());
    await until(lever, /left for you/); await press(lever, /^Later/); now = await until(lever, /These are left/);
    t.ok(/1 sent/.test(now.text) && /Harbor Co 2/.test(now.text) && /Harbor Co 4/.test(now.text) && !/Harbor Co 3 /.test(now.text.split('sent.')[1] || ''), 'at the end it lists what is left', now.text);
    await press(lever, /Harbor Co 2/); await sleep(700);
    t.ok(!(await hidden(two)), 'and opens the one that is picked');

    // ---- stop, and never the same job again ----
    await ask({ type: 'lineup.stop' });
    t.ok((await ask({ type: 'lineup.status' })).jobs.length === 0, 'stop forgets the line');
    answer = await ask({ type: 'lineup.start', applications: [job(1)] });
    t.ok(!answer.ok && answer.reason === 'already', 'a job that was sent is not opened again', answer);

    // ---- a code page first: ours waits, reads nothing, goes on by itself ----
    plan[5] = 'signin';
    answer = await ask({ type: 'lineup.start', applications: [job(1), job(5), job(6)] });
    t.ok(answer.ok && answer.jobs === 3, 'now it starts without asking', answer);
    const five = await tab(5); now = await until(five, /Enter the code/);
    t.ok(/We never read it/.test(now.text), 'the code is the person\'s', now.text);
    await five.click('#in'); now = await until(five, /left for you/);
    t.ok(/^2 left/.test(now.text), 'when the form shows it goes on', now.text);
    // the tab turns into another job
    await five.goto(GH(777)); await sleep(2500);
    t.ok(!(await five.evaluate(() => document.getElementById('first_name').value)), 'another job in the same tab gets nothing');
    t.ok(posts.length === 2, 'sent in all: only what the person pressed', posts.map((each) => each[0]));
    await ask({ type: 'lineup.stop' });

    // ---- at most two to one company ----
    answer = await ask({ type: 'lineup.start', applications: [20, 21, 22].map((n) => ({ ...job(n), company: n === 21 ? 'Same Company, Inc.' : 'Same Company' })) });
    const twenty = await tab(20); await until(twenty, /left for you/); await until(await tab(21), /left for you/);
    await press(twenty, /^Later/); await sleep(900);
    t.ok(/^open,open,company-limit$/.test(await steps()), 'the third job at one company is left out', await steps());
    await ask({ type: 'lineup.stop' });

    // ---- three in a row on one system that were not sent: others first ----
    const other = (n) => `https://jobs.lever.co/acme/0b0b0b0b-1111-4222-8333-4444444450${n}`;
    await ask({ type: 'lineup.start', applications: [job(30), job(31), job(32), job(33), job(34, other(34))] });
    for (const n of [30, 31, 32]) { const page = await tab(n); await until(page, /left for you/); await press(page, /^Later/); await sleep(700); }
    let last; for (let i = 0; i < 60 && !(last = kit.context.pages().find((page) => page.url().includes('4450' + 34))); i++) await sleep(150);
    now = await until(last, /in a row/);
    t.ok(!(await hidden(last)) && /Three jobs in a row on Greenhouse were not sent\. We go on with the other systems first\./.test(now.text), 'after three in a row it goes on with another system and says so', now.text);
    await until(last, /Later, next job/); await press(last, /^Later/); await sleep(700);
    t.ok(!(await hidden(await tab(33))), 'and comes back to the rest after', await steps());
    t.ok(posts.length === 2, 'and still nothing was sent by us', posts.length);
    await ask({ type: 'lineup.stop' });

    // ---- the receipt was read: that tab closes by itself, and the words are kept ----
    t.ok(one.isClosed(), 'a sent job closes its tab');
    const kept = await kit.worker().evaluate(() => chrome.storage.local.get('lineupLog').then((all) => all.lineupLog || []));
    t.ok(/Thank you for applying/.test(kept[0]?.receipt) && kept[0].by === 'page' && !/robin|vale/i.test(JSON.stringify(kept)), 'its receipt is kept, without anything about the person', kept);

    // ---- our own page: start from links ----
    const own = await kit.context.newPage(); await own.goto(`chrome-extension://${EXT}/apply/start.html`);
    await own.click('#go'); t.ok(/Fill in the link/.test(await own.textContent('#problem')), 'it says what is missing');
    await own.fill('#link1', 'https://www.linkedin.com/jobs/view/1'); await own.fill('#company1', 'Harbor Co'); await own.fill('#title1', 'Cook');
    await own.setInputFiles('#file', { name: 'Robin-Vale.pdf', mimeType: 'application/pdf', buffer: Buffer.from(robin.resume.base64, 'base64') }); await own.fill('#text', robin.text); await own.fill('#me-phone', '253-555-0142');
    await own.click('#go'); await own.waitForFunction(() => document.getElementById('problem').textContent); t.ok(/Harbor Co: We can not fill in this link/.test(await own.textContent('#problem')), 'a link we can not fill in is named', await own.textContent('#problem'));
    await own.fill('#link1', GH(40)); await own.click('#go');
    const forty = await tab(40); now = await until(forty, /left for you/);
    t.ok(/^2 left for you/.test(now.text) && await forty.evaluate(() => document.getElementById('first_name').value) === 'Robin', 'a job from a link opens filled in', now.text);
    if (process.env.OUT) { await own.bringToFront(); await own.screenshot({ path: process.env.OUT + '/start.png', fullPage: true }); }
  } catch (error) { t.ok(false, 'it ran to the end', error.stack); }
  await kit.stop(); t.end();
})();
