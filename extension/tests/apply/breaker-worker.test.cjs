// Attacks on the worker side of Autopilot, with the real extension: a second send by another way, Stop, sleep, closed Chrome, two windows.
//   node breaker-worker.test.cjs ["case name" ...]     PART=1/3 runs a third
const { Company, World, application, uuid, link, ask, report, sleep, FORM, shape, people } = require('./world.cjs');
const { execFileSync } = require('child_process');
const over = (now) => now.jobs.every((job) => !['waiting', 'working'].includes(job.state));
const auto = (w, change) => w.store((more) => chrome.storage.local.get('auto').then(({ auto: old }) => { Object.assign(old, more); return chrome.storage.local.set({ auto: old }); }), change);
const packets = (w) => w.store(() => chrome.storage.session.get(null).then((all) => Object.keys(all).filter((name) => name.startsWith('auto-packet:'))));
const page = async (w, test, ms = 10000) => { for (const end = Date.now() + ms; Date.now() < end; await sleep(80)) { const hit = w.kit.context.pages().find((each) => test(each.url())); if (hit) return hit; } };
const done = (w) => w.until((now) => now.state === 'done', 9000);
let n = 5000;

const cases = {
  async 'the same job under another company name'(t, w, c) {
    const id = ++n;
    await w.begin(application('greenhouse', id));
    await w.settled(); await done(w);
    await w.begin(application('greenhouse', id, { id: uuid(id + 400000), company: 'Pier Nine Staffing' }));
    const again = await w.settled();
    t.ok(c.count(id) === 1 && again.reason === 'duplicate', 'a job is known by its number, not by the name somebody typed', [again, c.count(id)]);
  },
  async 'sent by hand in our panel, then Autopilot'(t, w, c) {
    const id = ++n;
    await ask(w.dash, { type: 'apply.start', application: { ...application('greenhouse', id), answers: undefined } });
    const tab = await page(w, (url) => url.includes('/jobs/' + id));
    await tab.waitForSelector('tailor-apply', { state: 'attached' });
    // what "Yes, I sent it" in the panel says
    await w.store(async (url) => { const [each] = await chrome.tabs.query({ url }); await chrome.scripting.executeScript({ target: { tabId: each.id }, func: () => chrome.runtime.sendMessage({ type: 'apply.sent' }) }); }, link('greenhouse', id));
    await w.begin(application('greenhouse', id));
    const job = await w.settled();
    t.ok(c.count(id) === 0 && job.state === 'needs you' && job.reason === 'duplicate', 'Autopilot does not send it a second time', [job, c.count(id)]);
  },
  async 'the person takes over and sends it, then starts it again'(t, w, c) {
    const id = ++n;
    await w.begin(application('steps', id, { answers: [] }));
    const tab = await page(w, (url) => url.includes('/job/' + id));
    await tab.waitForFunction(() => document.querySelector('#n')?.value);
    await tab.locator('h1').click();
    await w.settled();
    // the person goes on alone, to the end
    await tab.evaluate((all) => { sessionStorage.all = all; show('review'); }, '[]');
    await tab.locator('#final').click();
    await tab.waitForURL(/received/);
    t.ok(c.count(id) === 1, 'the person sent it', c.count(id));
    await w.begin(application('steps', id, { answers: [] }));
    if ((await w.status()).state === 'paused') { await ask(w.dash, { type: 'auto.stop' }); await w.begin(application('steps', id, { answers: [] })); }
    const again = await w.settled(0, 60000);
    t.ok(c.count(id) === 1 && again.state === 'needs you', 'Autopilot does not send it a second time', [again, c.count(id)]);
  },
  async 'Chrome was closed, then started again'(t, w, c) {
    const id = ++n, other = ++n;
    await w.begin(application('greenhouse', id), application('lever', other));
    await w.until((now) => now.jobs[0]?.state === 'working', 10000);
    await sleep(1500);
    await w.kill();
    await w.open({ on: false });
    const now = await w.until((each) => each.state === 'paused', 8000);
    t.ok(now.jobs?.length === 2 && now.jobs.every((job) => job.why), 'every job that waits says why', now);
    const said = await w.begin(application('greenhouse', id));
    t.ok(said.ok, 'and the person can start it again', said);
    const job = said.ok ? await w.settled() : {};
    t.ok(job.state === 'sent' && c.count(id) === 1, 'then it is sent once', [job, c.count(id)]);
    const { autoLog = [] } = await w.store(() => chrome.storage.local.get('autoLog'));
    t.ok(autoLog.some((each) => each.id === uuid(other) && each.step === 'needs'), 'the job that was left out is in the record', autoLog.map((each) => [each.id, each.step, each.code]));
  },
  async 'the approval got old while the computer slept'(t, w, c) {
    const id = ++n;
    await w.begin(application('greenhouse', id));
    await w.store(() => chrome.storage.local.get('auto').then(({ auto: old }) => { old.run.jobs[0].approved.at -= 3 * 86400000; return chrome.storage.local.set({ auto: old }); }));
    const job = await w.settled();
    t.ok(!c.count(id) && job.state === 'needs you' && /ago|day/.test(job.why), 'answers approved days ago are not sent', [job, c.count(id)]);
  },
  async 'a second start tells the truth about the first'(t, w, c) {
    const id = ++n;
    c.plan[id] = { go: 'code' };
    await w.begin(application('greenhouse', id));
    await w.settled(); await done(w);
    await w.begin(application('greenhouse', id));
    const job = await w.settled();
    t.ok(c.count(id) === 1 && job.reason === 'duplicate' && !/already applied/i.test(job.why), 'it does not claim an application nobody confirmed', [job, c.count(id)]);
  },
  async 'the site asks for more than the person allows'(t, w, c) {
    const a = ++n, b = ++n;
    await w.store(() => chrome.storage.local.set({ gate: { limit: 1 } }));
    await ask(w.dash, { type: 'auto.start', limit: 25, applications: [application('greenhouse', a), application('greenhouse', b)] });
    const now = await w.until(over, 40000);
    t.ok(c.count(a) === 1 && !c.count(b) && now.jobs[1].reason === 'daily', 'the person\'s own limit wins', [now.jobs, c.count(a), c.count(b)]);
    const { gate } = await w.store(() => chrome.storage.local.get('gate'));
    t.ok(gate.limit === 1, 'and stays what it was', gate.limit);
  },
  async 'the settings are saved at the moment of a send'(t, w, c) {
    const id = ++n;
    const settings = await w.kit.open(`chrome-extension://${w.kit.id}/apply/auto.html`);
    // a slow disk: the settings page reads, a job is claimed, the settings page writes
    await settings.evaluate(() => { const get = chrome.storage.local.get.bind(chrome.storage.local); chrome.storage.local.get = async (what) => { const now = await get(what); if (what === 'gate') await new Promise((go) => { window.go = go; }); return now; }; });
    await settings.evaluate(() => { const limit = document.getElementById('limit'); limit.value = 7; limit.dispatchEvent(new Event('change')); });
    await w.begin(application('greenhouse', id));
    await w.settled();
    await settings.evaluate(() => window.go?.());
    await sleep(500);
    const { gate } = await w.store(() => chrome.storage.local.get('gate'));
    t.ok(gate.claims?.length === 1 && gate.limit === 7, 'the note that this job went out is still there', gate);
  },
  async 'Stop from the dashboard, while it fills in'(t, w, c) {
    const id = ++n;
    await w.begin(application('greenhouse', id));
    const tab = await page(w, (url) => url.includes('/jobs/' + id));
    await tab.waitForFunction(() => window.truth?.()[0]);
    await ask(w.dash, { type: 'auto.stop' });
    await sleep(400);   // what was typed before Stop still shows up in the form's own code
    const before = await tab.evaluate(() => window.truth().filter(Boolean).length);
    await sleep(5000);
    const after = await tab.evaluate(() => window.truth().filter(Boolean).length);
    t.ok(after === before && !c.count(id), 'nothing more is written after Stop', [before, after]);
    t.ok(!(await packets(w)).length, 'and the resume is forgotten', await packets(w));
  },
  async 'a run that does not start leaves nothing behind'(t, w) {
    const said = await w.begin(application('greenhouse', ++n), application('greenhouse', ++n, { url: 'https://job-boards.eu.greenhouse.io/acme/jobs/' + n }));
    t.ok(said.ok === false && said.reason === 'permission' && !(await packets(w)).length, 'no resume stays in memory', [said, await packets(w)]);
  },
  async 'a "Next" that sends'(t, w, c) {
    const id = ++n;
    c.plan[id] = { early: 'more' };
    await w.begin(application('steps', id, { answers: [] }));
    const job = await w.settled(0, 60000);
    t.ok(c.count(id) === 1 && job.state === 'sent', 'the receipt is read, so the person hears that it is in', [job, c.count(id)]);
    await done(w);
    c.plan[id] = {};
    await w.begin(application('steps', id, { answers: [] }));
    const again = await w.settled(0, 60000);
    t.ok(c.count(id) === 1 && again.reason === 'duplicate', 'and it is not sent again', [again, c.count(id)]);
  },
  async 'a "Next" that sends, and no receipt'(t, w, c) {
    const id = ++n;
    c.plan[id] = { early: 'more', lost: true };
    await w.begin(application('steps', id, { answers: [] }));
    const job = await w.settled(0, 70000);
    t.ok(c.count(id) === 1 && job.state === 'needs you' && /may be sent/.test(job.why), 'the person hears that it may be in', [job, c.count(id)]);
    await done(w);
    c.plan[id] = {};
    await w.begin(application('steps', id, { answers: [] }));
    const again = await w.settled(0, 60000);
    t.ok(c.count(id) === 1 && again.reason === 'duplicate', 'and it is not sent again', [again, c.count(id)]);
  },
  async 'Submit pressed in our panel, no answer yet'(t, w, c) {
    const id = ++n;
    await ask(w.dash, { type: 'apply.start', application: { ...application('greenhouse', id), answers: undefined } });
    const tab = await page(w, (url) => url.includes('/jobs/' + id));
    await tab.waitForSelector('tailor-apply', { state: 'attached' });
    const says = (type) => w.store(async ([url, what]) => { const [each] = await chrome.tabs.query({ url }); await chrome.scripting.executeScript({ target: { tabId: each.id }, args: [what], func: (name) => chrome.runtime.sendMessage({ type: name }) }); }, [link('greenhouse', id), type]);
    await says('apply.pressed');
    await w.begin(application('greenhouse', id));
    let job = await w.settled();
    t.ok(!c.count(id) && job.reason === 'duplicate', 'the person may have sent it, so Autopilot does not', [job, c.count(id)]);
    await done(w);
    await says('apply.notyet');
    await w.begin(application('greenhouse', id));
    job = await w.settled();
    t.ok(c.count(id) === 1 && job.state === 'sent', 'after "Not yet" it may', [job, c.count(id)]);
  },
  async 'the next page is another job'(t, w, c) {
    const id = ++n, other = ++n;
    c.plan[id] = { elsewhere: other };
    await w.begin(application('steps', id, { answers: [] }));
    const job = await w.settled(0, 60000);
    const held = await w.runPage().evaluate(() => document.querySelector('#n')?.value);
    t.ok(!c.count(other) && !c.count(id) && job.state === 'needs you' && !held, 'nothing is written there and nothing is sent', [job, held, c.got]);
  },
  async 'two windows on the same form'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 3000 };
    await w.begin(application('greenhouse', id));
    await sleep(1500);
    await w.store(async () => { const { auto: { run } } = await chrome.storage.local.get('auto'); const copy = await chrome.tabs.duplicate(run.tab); await chrome.windows.create({ tabId: copy.id }); });
    const job = await w.settled();
    t.ok(c.count(id) === 1 && job.state === 'sent', 'one application', [job, c.count(id)]);
  },
  async 'the computer sleeps while it fills in'(t, w, c) {
    const id = ++n;
    await w.begin(application('greenhouse', id));
    const tab = await page(w, (url) => url.includes('/jobs/' + id));
    await tab.waitForFunction(() => window.truth?.()[0]);
    await nap(w, 70000);
    const job = await w.settled(0, 90000);
    t.ok(c.count(id) <= 1 && (job.state === 'sent') === (c.count(id) === 1) && job.state !== 'working', 'one honest end', [job, c.count(id)]);
  },
  async 'the computer sleeps right after the click'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 2000 };
    let slept;
    c.onPost = async () => { slept = sleep(300).then(() => nap(w, 80000)); };
    await w.begin(application('greenhouse', id));
    while (!slept) await sleep(100);
    await slept;
    const job = await w.settled(0, 60000);
    t.ok(c.count(id) === 1 && /^(sent|not confirmed)$/.test(job.state), 'one application, one honest end', [job, c.count(id)]);
  },
  async 'the worker is killed again and again'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 1500 };
    await w.begin(application('greenhouse', id));
    for (let i = 0; i < 10; i++) { await sleep(600 + 130 * i); await w.stopWorker(); }
    const job = await w.settled(0, 100000);
    t.ok(c.count(id) <= 1 && job.state && job.state !== 'working', 'it still ends', [job, c.count(id)]);
    t.ok(c.count(id) ? /^(sent|not confirmed)$/.test(job.state) : job.state !== 'sent', 'and says what happened', [job, c.count(id)]);
  },
  async 'the extension is updated right after the click'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 6000 };
    let updated;
    c.onPost = async () => { updated = w.kit.update(); };
    await w.begin(application('greenhouse', id));
    while (!updated) await sleep(100);
    await updated;
    const job = await w.settled(0, 90000);
    t.ok(c.count(id) === 1 && /^(sent|not confirmed)$/.test(job.state), 'one application, one honest end', [job, c.count(id)]);
  },
  async 'the extension is updated while it fills in'(t, w, c) {
    const id = ++n;
    await w.begin(application('greenhouse', id));
    const tab = await page(w, (url) => url.includes('/jobs/' + id));
    await tab.waitForFunction(() => window.truth?.()[0]);
    await w.kit.update();
    const job = await w.settled(0, 100000);
    t.ok(!c.count(id) && job.state === 'needs you' && job.why, 'nothing is sent, and it says why', [job, c.count(id)]);
  },
  async 'switched off in the middle'(t, w, c) {
    const id = ++n;
    await w.begin(application('greenhouse', id));
    await sleep(1500);
    const settings = await w.kit.open(`chrome-extension://${w.kit.id}/apply/auto.html`);
    await settings.evaluate(() => chrome.runtime.sendMessage({ type: 'auto.set', on: false }));
    const job = await w.settled(0, 30000);
    t.ok(!c.count(id) && job.state === 'needs you', 'off means nothing more goes out', [job, c.count(id)]);
  }
};
// everything of this Chrome stands still, as when the lid is closed
async function nap(w, ms) {
  const { processInfo } = await w.kit.cdp.send('SystemInfo.getProcessInfo');
  const ids = processInfo.map((each) => String(each.id));
  execFileSync('kill', ['-STOP', ...ids]);
  await sleep(ms);
  execFileSync('kill', ['-CONT', ...ids]);
}

(async () => {
  const only = process.argv.slice(2), [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
  const t = report('breaker, worker side ' + (only.length ? only.join(' | ') : `${part}/${parts}`));
  const names = Object.keys(cases).filter((name, i) => only.length ? only.includes(name) : i % parts === part - 1);
  n = 5000 + 200 * part;
  for (const name of names) {
    const company = new Company(), world = new World(company), from = Date.now();
    try { await world.open(); await cases[name](t, world, company); } catch (error) { t.ok(false, name + ' ran', error.stack.slice(0, 700)); }
    t.ok(Object.values(company.got).every((all) => all.length <= 1), name + ': the company never got two', Object.fromEntries(Object.entries(company.got).map(([id, all]) => [id, all.length])));
    console.log(`* ${name}: ${Math.round((Date.now() - from) / 1000)} s`);
    await world.shut();
  }
  t.end();
  process.exit();
})();
