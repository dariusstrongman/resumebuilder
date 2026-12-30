// What only the put-together extension does, in a real Chrome on local copies: the saved answers reach the panel, a form with an address of its own,
// a company that takes applications elsewhere, and the build a person gets, where Autopilot can not be switched on.
//   xvfb-run -a -s "-screen 0 1280x900x24" node one-flow.test.cjs
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const EXT = path.join(__dirname, '../..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'one-flow-')), py = process.platform === 'win32' ? 'py' : 'python3';
for (const more of [[], ['--tests']]) execFileSync(py, [EXT + '/build.py', '--apply', ...more], { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, EXT_OUT: dir } });
const TESTS = dir + '/unpacked-apply-tests', REAL = dir + '/unpacked-apply', manifest = JSON.parse(fs.readFileSync(TESTS + '/manifest.json'));
const GH = 'https://job-boards.greenhouse.io', SR = 'https://jobs.smartrecruiters.com', PH = 'https://careers.bonsecours.com';
manifest.host_permissions.push(GH + '/*', SR + '/*', PH + '/*');   // Chrome's own question is tested in flow.test.cjs
fs.writeFileSync(TESTS + '/manifest.json', JSON.stringify(manifest));
process.env.BUILT = TESTS;
const { start, report, sleep } = require('../kit.cjs');
const { robin } = require('./people.cjs'), { id: ID } = JSON.parse(fs.readFileSync(EXT + '/apply-key.json'));
const shape = (id, name) => JSON.parse(fs.readFileSync(path.join(__dirname, 'sites', id, 'shapes.json')))[name], lists = JSON.parse(fs.readFileSync(path.join(__dirname, 'lists.json')));
const bundle = (id) => require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'sites', id, 'render.jsx')], bundle: true, write: false, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const form = (id, name) => `<!doctype html><title>Apply</title><body><div id="root"></div><script>window.__form=${JSON.stringify({ shape: shape(id, name), lists, hostile: {} }).replace(/</g, '\\u003c')}</script><script>${bundle(id)}</script>`;
const UUID = '00000001-03e8-4000-8000-0000000003e8';
const PAGES = {
  [GH + '/acme/jobs/7001']: form('greenhouse', 'greenhouse-02'),
  [SR + '/Harbor01/743999000001-dispatch-coordinator']: `<!doctype html><title>Job</title><body><h1>Dispatch Coordinator</h1><a>I'm interested</a><script>window.ONECLICKDATA = { cident: 'Harbor01', title: 'x', puuid: '${UUID}' };</script>`,
  [`${SR}/oneclick-ui/company/Harbor01/publication/${UUID}`]: form('smartrecruiters', 'sr-01-profile'),
  [PH + '/us/en/job/R1/x']: '<!doctype html><title>Job</title><body><h1>Lab Scientist</h1><script>var phApp = {"jobDetail":{"externalApply":true,"ats":"WORKDAY","applyUrl":"https://harbor.wd5.myworkdayjobs.com/x/job/y_R1"}};</script>'
};
async function panel(page) {
  const cdp = page.cdp ||= await page.context().newCDPSession(page), { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  let out = '';
  const walk = (node, inside) => { if (node.nodeName === 'STYLE') return; const here = inside || node.nodeName === 'TAILOR-APPLY'; if (here && node.nodeType === 3) out += ' ' + node.nodeValue; for (const child of [...(node.children || []), ...(node.shadowRoots || [])]) walk(child, here); };
  walk(root, false);
  return out.replace(/\s+/g, ' ').trim();
}
const until = async (page, pattern, ms = 25000) => { let now = ''; for (const end = Date.now() + ms; Date.now() < end; await sleep(200)) { now = await panel(page).catch(() => ''); if (pattern.test(now)) break; } return now; };
const speak = (dash, message) => dash.evaluate(([to, what]) => new Promise((done) => chrome.runtime.sendMessage(to, { v: 1, ...what }, (answer) => done(answer ?? 'refused: ' + chrome.runtime.lastError?.message))), [ID, message]);
let n = 0;
const job = (url, more) => ({ id: `11111111-2222-4333-8444-55555555555${n++}`, url, title: 'Dispatch Coordinator', company: 'Harbor Co', resume: robin.resume, resumeText: robin.text, country: 'US', ...more });
(async () => {
  const t = report('put together'), kit = await start({ headless: false, size: [1280, 900] });
  try {
    await kit.context.route((url) => [GH, SR, PH].includes(url.origin), (route) => { const url = new URL(route.request().url()), html = PAGES[url.origin + url.pathname]; return html ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }) : route.abort(); });
    const dash = await kit.open('https://www.atshack.com/account.html');
    const begin = async (application) => { const opened = kit.context.waitForEvent('page', { timeout: 9000 }); const answer = await speak(dash, { type: 'apply.start', application }); return { answer, page: answer.ok ? await opened : null }; };
    const truth = (page, id, name) => page.evaluate(() => window.truth()).then((values) => (label) => values[shape(id, name).fields.findIndex((each) => each.label.startsWith(label))]);

    // ---- one matcher in the panel: the settings, this company, this job ----
    await kit.worker().evaluate(() => chrome.storage.local.set({ auto: { on: false, facts: { authorized: 'yes', sponsor: 'no' } } }));
    let { answer, page } = await begin(job(GH + '/acme/jobs/7001', { about: { heard: 'Indeed', worked: 'nonsense' } }));
    t.ok(answer.ok, 'Greenhouse starts', answer);
    let now = await until(page, /Filled in\. Check it/), value = await truth(page, 'greenhouse', 'greenhouse-02');
    t.ok(value('First Name') === 'Robin' && value('Do you now or will you in the future require immigration sponsorship') === 'No' && value('How did you hear') === 'Indeed', 'the panel uses the saved answers', [now.slice(0, 300), value('Do you now or will you'), value('How did you hear')]);
    await page.close();
    await kit.worker().evaluate(() => chrome.storage.local.set({ auto: { on: false } }));
    ({ page } = await begin(job(GH + '/acme/jobs/7001')));
    await until(page, /Filled in\. Check it/); value = await truth(page, 'greenhouse', 'greenhouse-02');
    t.ok(value('First Name') === 'Robin' && !value('Do you now or will you in the future require immigration sponsorship') && !value('How did you hear'), 'without saved answers those questions stay with the person', [value('Do you now or will you')]);
    await page.close();
    t.ok((await speak(dash, { type: 'apply.start', application: job(GH + '/acme/jobs/7001', { answers: [{ ask: 5 }] }) })).reason === 'fields', 'answers of a wrong shape are refused');

    // ---- the form has an address of its own ----
    ({ answer, page } = await begin(job(SR + '/Harbor01/743999000001-dispatch-coordinator')));
    now = await until(page, /Filled in\. Check it/);
    t.ok(page.url().includes('/publication/' + UUID) && /Filled in/.test(now), 'SmartRecruiters: from the job to its form, in the same tab', [page.url(), now.slice(0, 200)]);
    value = await truth(page, 'smartrecruiters', 'sr-01-profile');
    t.ok(value('First name') === 'Robin' && value('Email') === 'robin.vale@example.com', 'and it is filled in', [value('First name'), value('Email')]);
    t.ok(await page.evaluate(() => !window.sent), 'nothing is sent');
    await page.close();

    // ---- the company takes applications elsewhere ----
    ({ answer, page } = await begin(job(PH + '/us/en/job/R1/x')));
    if (page) { now = await until(page, /another site|could not find/, 15000); t.ok(/takes applications on another site/.test(now), 'Phenom: it says that the form is elsewhere', now); } else t.ok(false, 'Phenom starts', answer);
    t.ok(kit.orders.length === 0, 'nothing left the browser', kit.orders);
  } catch (error) { t.ok(false, 'it ran', error.stack.slice(0, 900)); }
  await kit.stop();

  // ---- the build a person gets ----
  const real = await start({ headless: false, size: [1280, 900], src: REAL });
  try {
    const dash = await real.open('https://www.atshack.com/account.html'), switches = JSON.parse(fs.readFileSync(EXT + '/src-apply/switches.json')), on = Object.keys(switches).filter((id) => switches[id].submit);
    const hello = await speak(dash, { type: 'apply.hello' });
    t.ok(hello.ok && hello.sites.slice().sort().join() === on.sort().join(), 'the dashboard hears only of systems that are on', hello);
    const own = await real.open(`chrome-extension://${real.id}/apply/auto.html`); await sleep(500);
    t.ok(await own.locator('#on').isDisabled() && await own.locator('#not-yet').isVisible() && await own.locator('#daily-on').isDisabled(), 'Autopilot can not be switched on, and the page says why');
    t.ok((await own.evaluate(() => chrome.runtime.sendMessage({ type: 'auto.set', on: true }))).reason === 'person-only' && !(await real.worker().evaluate(() => chrome.storage.local.get('auto'))).auto?.on, 'not by a message either');
    t.ok(await own.locator('#fact-driver').count() === 1 && await own.locator('#fact-crime').count() === 0, 'the settings page asks the plain questions, not the ones that still need a decision');
    await own.locator('#fact-driver').selectOption('yes'); await sleep(300);
    t.ok((await real.worker().evaluate(() => chrome.storage.local.get('auto'))).auto?.facts?.driver === 'yes', 'and keeps the answer on this computer');
    const started = await speak(dash, { type: 'auto.start', applications: [{ ...job(GH + '/acme/jobs/7001'), approvedAt: Date.now() }] });
    t.ok(!started.ok, 'Autopilot starts nothing', started);
    t.ok(await real.worker().evaluate(async (list) => { for (const origin of list) if (await chrome.permissions.contains({ origins: [origin] })) return origin; return ''; }, JSON.parse(fs.readFileSync(REAL + '/manifest.json')).optional_host_permissions) === '', 'no job site is allowed before the person says yes');
  } catch (error) { t.ok(false, 'the real build ran', error.stack.slice(0, 900)); }
  await real.stop();
  t.end();
})();
