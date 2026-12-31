// The real built extension, engine as it is today, on the new systems: job page first, a sign-in on another address and back, one step after the other.
// Needs a display and python-xlib, like ../flow.test.cjs:  python3 extension/build.py --apply; xvfb-run -a -s "-screen 0 1280x900x24" node flow.test.cjs
process.env.BUILT ||= require('path').join(__dirname, '../../../../extension-build/unpacked-apply-tests');
const fs = require('fs'), path = require('path');
const { start, report, sleep } = require('../../kit.cjs');
const { execFileSync } = require('child_process');
const people = require('./people.cjs'), person = people.tomas;
const { id: EXT } = JSON.parse(fs.readFileSync(path.join(__dirname, '../../../apply-key.json')));
const json = (id, file) => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, '../sites', id, file))); } catch (_) { return undefined; } };
const bundle = (id) => require('esbuild').buildSync({ entryPoints: [path.join(__dirname, '../sites', id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const formPage = (id, name, url) => `<!doctype html><html><head><meta charset="utf-8"><title>Apply</title></head><body><div id="root"></div><script>window.__form=${JSON.stringify({ shape: { ...json(id, 'shapes.json')[name], url }, common: json(id, 'common.json'), lists: { school: [] }, STATES: [{ value: 'VA', label: 'Virginia' }], account: { email: 'tomas.reyeslind@example.com', first: 'Tomas', last: 'Reyes-Lind' } }).replace(/</g, '\\u003c')}</script><script>${bundle(id)}</script></body></html>`;
const B = '00000000-0000-4000-8000-000000000002', U = '10000000-0000-4000-8000-000000000002';
const UK = `https://recruiting.ultipro.com/HAR1002HBCO/JobBoard/${B}`, PH = 'https://careers.bonsecours.com/us/en', SEQ = 'BSMBSZUSR1002EXTERNALENUS', AP = 'https://apply-jobs.apploi.com';
const SIGN = 'https://signin-us.ultipro.com/u/login';

const panel = async (page) => {
  const cdp = page.cdp ||= await page.context().newCDPSession(page);
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  let text = '';
  const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-APPLY'; if (here && node.nodeType === 3) text += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false);
  return text.replace(/\s+/g, ' ').trim();
};
const until = async (page, pattern, ms = 15000) => { const end = Date.now() + ms; let now = ''; do { now = await panel(page).catch(() => ''); if (pattern.test(now)) return now; await sleep(150); } while (Date.now() < end); return now; };

(async () => {
  const t = report('hourly flow');
  const kit = await start({ headless: false, size: [1280, 900] });
  try {
    let signedIn = false;
    await kit.context.route((url) => /ultipro\.com$|bonsecours\.com$|apploi\.com$/.test(url.hostname), (route) => {
      const link = route.request().url(), url = new URL(link), html = (body) => route.fulfill({ contentType: 'text/html; charset=utf-8', body });
      if (route.request().method() !== 'GET') { kit.orders.push(link); return route.abort(); }
      if (url.hostname === 'signin-us.ultipro.com') { if (url.searchParams.has('done')) signedIn = true; return html(`<h1>Log in</h1><form><input id="password" type="password"></form><a id="in" href="${signedIn ? '#' : SIGN + '?done=1'}">in</a><a id="back" href="${UK}/OpportunityApply?opportunityId=${U}">back</a>`); }
      if (url.hostname === 'recruiting.ultipro.com') return html(signedIn ? formPage('ukg', 'ukg-02', link) : `<script>location.replace('${SIGN}')</script>`);
      if (/\/job\/R1002/.test(url.pathname) && /bonsecours/.test(url.hostname)) return html(`<script>var phApp = {"refNum":"BSMBSZUS"}; phApp.ddo = {"jobDetail":{"data":{"job":{"externalApply":false,"ats":"WORKDAY"}}}};</script><h1>Job</h1><a id="apply" href="${PH}/apply?jobSeqNo=${SEQ}">Apply now</a>`);
      if (/\/apply$/.test(url.pathname)) return html(formPage('phenom', 'phenom-02', `${PH}/apply?jobSeqNo=${SEQ}`));
      return html(formPage('apploi', 'apploi-03', link));
    });
    const dash = await kit.open('https://www.atshack.com/account.html');
    const go = async (url, id) => {   // our own window explains, the person says yes, Chrome asks, the person says yes
      await dash.bringToFront();
      const asks = kit.context.waitForEvent('page', { timeout: 8000 });
      const answer = await dash.evaluate(([to, message]) => new Promise((done) => chrome.runtime.sendMessage(to, message, done)), [EXT, { type: 'apply.start', v: 1, application: { id, url, title: 'Nurse', company: 'Harbor Co', resume: person.resume, resumeText: person.text } }]);
      t.ok(answer.ok && answer.step === 'ask', 'the first job on a system asks first: ' + answer.site, answer);
      const window_ = await asks;
      await window_.waitForFunction(() => document.getElementById('job').textContent);
      const host = await window_.evaluate(() => document.getElementById('host').textContent);
      const opens = kit.context.waitForEvent('page', { timeout: 9000 });
      await window_.bringToFront(); await window_.click('#yes'); await sleep(1000);
      execFileSync('python3', [path.join(__dirname, '../../xkey.py'), 'Tab', 'Return']);
      return [await opens, host];
    };

    // UKG: the sign-in is on another address, where we are not let in at all
    let [page, host] = await go(`${UK}/OpportunityDetail?opportunityId=${U}`, '11111111-2222-4333-8444-555555555551');
    t.ok(host === 'recruiting.ultipro.com', 'only that one address is asked for', host);
    await page.waitForURL(/signin-us/); await sleep(1200);
    t.ok(await panel(page) === '' && await page.evaluate(() => document.getElementById('password').value) === '', 'on the sign-in page we are not there and touch nothing');
    await page.click('#in'); await sleep(300); await page.click('#back');
    let now = await until(page, /Filled in\. Check it/);
    let truth = await page.evaluate(() => window.truth());
    t.ok(/Filled in/.test(now) && truth.City === 'Richmond' && truth.Country === 'United States' && truth.documents === 'Tomas-Reyes-Lind.pdf' && !truth.employeereferral, 'signed in, it goes on right away', [now.slice(0, 160), truth]);
    t.ok(!/^\d/.test(truth.Gender) && !truth.Gender && await page.evaluate(() => window.sent) === 0, 'nothing private, nothing sent');
    await page.close();

    // Phenom: the job page first, the person presses Apply, each step is filled in when they get there
    [page, host] = await go(`${PH}/job/R1002/Registered-Nurse`, '11111111-2222-4333-8444-555555555552');
    t.ok(host === 'careers.bonsecours.com', 'Phenom: only this employer\'s address', host);
    await sleep(1000);
    t.ok(!/could not find/i.test(await panel(page)), 'on the job page it waits', await panel(page));
    await page.click('#apply');
    now = await until(page, /Filled in\. Check it/, 25000);
    truth = await page.evaluate(() => window.truth());
    t.ok(truth.email === 'tomas.reyeslind@example.com' && truth.country === 'United States of America' && truth.resumeFile === 'Tomas-Reyes-Lind.pdf', 'the form behind Apply is filled in', [now.slice(0, 200), truth]);
    await page.evaluate(() => { window.finish(); window.go(); });
    await sleep(4500);
    truth = await page.evaluate(() => window.truth());
    t.ok(truth['experienceData[0].companyName'] === 'Bluebell Manor' && truth['experienceData[0].fromTo.startDate'] === '11/2020' && !truth['experienceData[0].fromTo.endDate'] && truth['educationData[0].schoolName'] === 'Fairlane High School' && truth['educationData[0].fromTo.endDate'] === '2017' && !truth['educationData[0].fieldOfStudy'] && await page.evaluate(() => window.sent) === 0, 'the next step: the job and the school of the resume are in, the job goes on, and nothing is sent', truth);
    await page.goto(`${PH}/apply?jobSeqNo=BSMBSZUSR9999EXTERNALENUS`); await sleep(2500);
    t.ok(await panel(page) === '', 'another job in the same tab gets nothing');
    await page.close();

    [page, host] = await go('https://jobs.apploi.com/view/900003', '11111111-2222-4333-8444-555555555553');
    now = await until(page, /Filled in\. Check it/);
    truth = await page.evaluate(() => window.truth());
    t.ok(page.url() === AP + '/job/900003' && truth.firstName === 'Tomas' && truth.lastName === 'Reyes-Lind' && truth.resume === 'Tomas-Reyes-Lind.pdf' && !truth.agreed && await page.evaluate(() => window.sent) === 0, 'Apploi: the short form is filled in, the terms are not ticked, nothing is sent', [host, truth, now.slice(0, 200)]);
    await page.close();
  } catch (error) { t.ok(false, 'the flow ran', error.stack.slice(0, 900)); }
  t.ok(kit.orders.length === 0, 'no request with a body left the pages', kit.orders);
  await kit.stop();
  t.end();
})();
