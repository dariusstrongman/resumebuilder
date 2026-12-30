// Autopilot's whole loop on rebuilt forms. Each case ends in one honest state, and the company never gets an application twice.
//   node auto.test.cjs ["case name" ...]     PART=1/3 runs a third     VIDEO=1 shows the browser, to be filmed
const { Company, World, application, uuid, link, ask, shape, FORM, ANSWERS, people, report, sleep } = require('./world.cjs');
const settle = (now) => now.jobs.every((job) => !['waiting', 'working'].includes(job.state));
const finished = (w) => w.store(() => chrome.storage.local.get('auto').then(({ auto }) => { auto.run.state = 'done'; return chrome.storage.local.set({ auto }); }));
const FILES = ['person', 'sites/greenhouse', 'fill', 'answers', 'proof', 'auto-submit', 'auto-page'].map((file) => `apply/${file}.js`);
let n = 1000;

const cases = {
  async 'greenhouse, the whole loop'(t, w, c) {
    const id = ++n;
    const said = await w.begin(application('greenhouse', id));
    t.ok(said.ok && said.jobs === 1, 'the run starts', said);
    const job = await w.settled();
    t.ok(job.state === 'sent' && c.count(id) === 1, 'sent, confirmed and counted once', [job, c.count(id)]);
    const [got] = c.got[id] || [];
    const { fields } = shape('greenhouse', FORM.greenhouse), value = (label) => got?.[fields.findIndex((each) => each.label.startsWith(label))] || '';
    t.ok(value('First Name') === 'Robin' && value('Location') === 'Tacoma, Washington, United States' && value('Are you legally authorized') === 'Yes' && value('Do you now, or will you') === 'No' && /Decline/.test(value('Gender')) && value('State') === 'WA' &&
      value('Resume') === 'Robin-Vale.pdf' && value('Legal Last') === 'Vale' && value('Website') === 'https://robinvale.example.com', 'the company got the right answers', got);
    const { autoLog } = await w.store(() => chrome.storage.local.get('autoLog'));
    t.ok(autoLog?.length === 1 && autoLog[0].plan.length >= 15 && /Thank you for applying/.test(autoLog[0].proof) && autoLog[0].proofUrl.endsWith('/confirmation') && autoLog[0].files.resume === 'Robin-Vale.pdf',
      'a copy of what was sent is kept, with the proof', autoLog);
    if (process.env.VIDEO) return console.log('the company received ' + c.count(id) + ' application:\n' + fields.map((each, i) => got?.[i] ? `  ${each.label.slice(0, 80)}: ${got[i]}` : '').filter(Boolean).join('\n') + '\nstate: ' + job.state + '\nproof: ' + autoLog[0].proof + '\nproof page: ' + autoLog[0].proofUrl);
    await w.until((now) => now.state === 'done', 8000);
    await w.begin(application('greenhouse', id, { id: uuid(id + 500000), url: link('greenhouse', id) + '?gh_src=mirror', company: `Harbor Co ${id}, Inc.`, resume: { ...people.robin.letter, name: 'other.pdf' } }));
    const again = await w.settled();
    t.ok(again.state === 'needs you' && /already applied/.test(again.why) && c.count(id) === 1, 'the same job again is refused, also with another resume and another link', [again, c.count(id)]);
  },
  async 'lever, the whole loop'(t, w, c) {
    const id = ++n;
    await w.begin(application('lever', id));
    const job = await w.settled();
    t.ok(job.state === 'sent' && c.count(uuid(id)) === 1, 'sent, confirmed and counted once', [job, c.count(uuid(id))]);
  },
  async 'two jobs, one after the other'(t, w, c) {
    const a = ++n, b = ++n;
    await w.begin(application('greenhouse', a), application('lever', b));
    const now = await w.until((each) => each.state === 'done', 90000);
    t.ok(now.jobs.every((job) => job.state === 'sent') && c.count(a) === 1 && c.count(uuid(b)) === 1, 'both sent once', now);
  },
  async 'the worker dies right after the click'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 3000 };
    c.onPost = () => w.stopWorker();
    await w.begin(application('greenhouse', id));
    const job = await w.settled(0, 100000);
    t.ok(c.count(id) === 1 && job.state === 'sent', 'one application, and the proof is still read', [job, c.count(id)]);
  },
  async 'the page crashes right after the click'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 3000 };
    c.onPost = async () => { w.runPage().goto('chrome://crash').catch(() => {}); await sleep(500); };
    await w.begin(application('greenhouse', id));
    const job = await w.settled(0, 130000);
    t.ok(c.count(id) === 1 && job.state === 'not confirmed', 'one application, and it says not confirmed', [job, c.count(id)]);
  },
  async 'the page loads again right after the click'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 4000 };
    c.onPost = async () => { w.runPage().reload().catch(() => {}); };
    await w.begin(application('greenhouse', id));
    const job = await w.settled(0, 100000);
    t.ok(c.count(id) === 1 && job.state === 'not confirmed', 'a fresh empty form is not filled in or sent again', [job, c.count(id)]);
  },
  async 'Chrome is killed right after the click'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 5000 };
    const dead = new Promise((done) => { c.onPost = async () => { w.kill().then(done); }; });
    await w.begin(application('greenhouse', id));
    await dead;
    await w.open({ on: false });
    const job = await w.settled(0, 20000);
    t.ok(c.count(id) === 1 && job.state === 'not confirmed', 'after the restart: not confirmed, and not sent again', [job, c.count(id)]);
    await finished(w);
    await w.begin(application('greenhouse', id));
    const again = await w.settled(0, 60000);
    t.ok(c.count(id) === 1 && again.state === 'needs you', 'also not when it is started again', [again, c.count(id)]);
  },
  async 'Chrome is killed while filling in'(t, w, c) {
    const id = ++n;
    await w.begin(application('greenhouse', id));
    await w.until((now) => now.jobs[0]?.state === 'working', 10000);
    await sleep(2500);
    await w.kill();
    await w.open({ on: false });
    const now = await w.until((each) => each.state === 'paused', 8000);
    t.ok(c.count(id) === 0 && now.state === 'paused' && now.jobs[0].state === 'waiting', 'nothing was sent, and it waits for the person', [now, c.count(id)]);
  },
  async 'a slow thank-you page'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 25000 };
    await w.begin(application('greenhouse', id));
    const job = await w.settled(0, 100000);
    t.ok(job.state === 'sent' && c.count(id) === 1, 'waits, then sent once', [job, c.count(id)]);
  },
  async 'an error page after the click'(t, w, c) {
    const id = ++n, later = ++n;
    c.plan[id] = { go: 'error' };
    await w.begin(application('greenhouse', id), application('greenhouse', later));
    const now = await w.until(settle, 120000);
    t.ok(now.jobs[0].state === 'not confirmed' && c.count(id) === 1, 'not confirmed, sent once', now.jobs[0]);
    t.ok(now.jobs[1].state === 'needs you' && c.count(later) === 0, 'the next job on that system is held back', now.jobs[1]);
  },
  async 'the site says a field is wrong'(t, w, c) {
    const id = ++n;
    c.plan[id] = { go: 'invalid' };
    await w.begin(application('greenhouse', id));
    const job = await w.settled(0, 90000);
    t.ok(job.state === 'needs you' && /did not take it/.test(job.why) && c.count(id) === 1, 'needs you, no second click', [job, c.count(id)]);
  },
  async 'the site wants an emailed code'(t, w, c) {
    const id = ++n;
    c.plan[id] = { go: 'code' };
    await w.begin(application('greenhouse', id));
    const job = await w.settled(0, 90000);
    t.ok(job.state === 'needs you' && /code/.test(job.why) && c.count(id) === 1, 'needs you', [job, c.count(id)]);
  },
  async 'pressed twice, asked twice'(t, w, c) {
    const id = ++n;
    c.plan[id] = { wait: 2500 };
    const both = await Promise.all([w.begin(application('greenhouse', id)), w.begin(application('greenhouse', id))]);
    t.ok(both.filter((each) => each.ok).length === 1 && both.some((each) => each.reason === 'busy'), 'two starts make one run', both);
    c.onPost = () => w.store(async (files) => { const { auto } = await chrome.storage.local.get('auto'); chrome.scripting.executeScript({ target: { tabId: auto.run.tab }, files }); }, FILES);
    const job = await w.settled(0, 90000);
    t.ok(job.state === 'sent' && c.count(id) === 1, 'our script twice in one page still sends once', [job, c.count(id)]);
  },
  async 'what must stop it before the click'(t, w, c) {
    let id = ++n;
    await w.begin(application('greenhouse', id, { answers: ANSWERS.greenhouse.slice(1) }));
    let job = await w.settled();
    t.ok(job.state === 'needs you' && job.asks?.length === 1 && job.asks[0] === 'Legal First Name' && !c.count(id), 'an open question goes to the person, by name', job);
    await w.until((now) => now.state === 'done', 8000);
    id = ++n; c.plan[id] = { shape: shape('greenhouse', 'greenhouse-03') };
    await w.begin(application('greenhouse', id, { answers: ANSWERS.consent }));
    job = await w.settled();
    t.ok(job.state === 'needs you' && job.asks?.length === 1 && /I consent to/.test(job.asks[0]) && !c.count(id), 'a consent box is the person\'s, also when the star stands behind the box', job);
    await w.until((now) => now.state === 'done', 8000);
    id = ++n; c.plan[id] = { closed: true };
    await w.begin(application('greenhouse', id));
    job = await w.settled();
    t.ok(job.state === 'failed' && /closed/.test(job.why) && !c.count(id), 'a closed job fails', job);
    await w.until((now) => now.state === 'done', 8000);
    const gate = (more) => w.store((change) => chrome.storage.local.get('gate').then(({ gate: old = {} }) => chrome.storage.local.set({ gate: { ...old, ...change } })), more);
    id = ++n;
    await gate({ down: true });
    await w.begin(application('greenhouse', id));
    job = await w.settled();
    t.ok(job.state === 'needs you' && /nothing was sent/.test(job.why) && !c.count(id), 'no server, nothing sent', job);
    await finished(w); await gate({ down: false, switches: { systems: { greenhouse: false } } });
    id = ++n;
    await w.begin(application('greenhouse', id));
    job = await w.settled();
    t.ok(job.state === 'needs you' && !c.count(id), 'a system that is switched off sends nothing', job);
    await finished(w); await gate({ switches: {} });
    await w.store(() => chrome.storage.local.get('auto').then(({ auto }) => chrome.storage.local.set({ auto: { ...auto, on: false } })));
    const off = await w.begin(application('greenhouse', ++n));
    t.ok(off.ok === false && off.reason === 'off', 'off means off', off);
  },
  async 'a form of several pages'(t, w, c) {
    let id = ++n;
    await w.begin(application('steps', id, { answers: [] }));
    let job = await w.settled(0, 90000);
    const got = Object.fromEntries(c.got[id]?.[0] || []);
    t.ok(job.state === 'sent' && c.count(id) === 1, 'four pages, sent once', [job, c.count(id)]);
    t.ok(got['Full name*'] === 'Robin Vale' && got['Resume*'] === 'Robin-Vale.pdf' && got['Are you legally authorized to work in the United States?*'] === 'Yes' && got['Will you now or in the future require sponsorship?*'] === 'No' && /robin-vale-demo/.test(got['LinkedIn profile']), 'with the answers of every page', got);
    const { autoLog } = await w.store(() => chrome.storage.local.get('autoLog'));
    t.ok(autoLog.at(-1).plan.length === 8, 'the kept copy has every page', autoLog.at(-1).plan);
    await w.until((now) => now.state === 'done', 8000);
    id = ++n; c.plan[id] = { extra: true };
    await w.begin(application('steps', id, { answers: [] }));
    job = await w.settled(0, 90000);
    t.ok(job.state === 'needs you' && job.asks[0] === 'What is your favorite forklift?' && !c.count(id), 'a new question on page two stops it there', job);
    await w.until((now) => now.state === 'done', 8000);
    id = ++n; c.plan[id] = { refuse: 'questions' };
    await w.begin(application('steps', id, { answers: [] }));
    job = await w.settled(0, 90000);
    t.ok(job.state === 'needs you' && job.reason === 'refused' && !c.count(id), 'a page that does not take an answer stops it', job);
    await w.until((now) => now.state === 'done', 8000);
    id = ++n; c.plan[id] = { go: 'code' };
    await w.begin(application('steps', id, { answers: [] }));
    job = await w.settled(0, 90000);
    t.ok(job.state === 'confirm with employer' && c.count(id) === 1, 'in, but the person still has to enter a code: its own state', [job, c.count(id)]);
  },
  async 'the proof comes late'(t, w, c) {
    const id = ++n;
    c.plan[id] = { go: 'nothing' };
    await w.begin(application('greenhouse', id));
    let job = await w.settled(0, 100000);
    t.ok(job.state === 'not confirmed' && c.count(id) === 1, 'first not confirmed', job);
    const again = () => w.store((name) => chrome.alarms.create(name, { when: Date.now() + 300 }), 'auto-look:0:' + uuid(id));
    await again(); await sleep(2500);
    job = await w.settled();
    t.ok(job.state === 'not confirmed' && c.count(id) === 1, 'a look at the same page changes nothing and sends nothing', [job, c.count(id)]);
    await w.runPage().goto(link('greenhouse', id) + '/confirmation');
    await again(); await sleep(2500);
    job = await w.settled();
    t.ok(job.state === 'sent' && c.count(id) === 1, 'when the receipt shows later, it is sent after all', [job, c.count(id)]);
  },
  async 'a page that freezes'(t, w, c) {
    const id = ++n, after = ++n;
    c.plan[id] = { freeze: true };
    await w.begin(application('greenhouse', id), application('lever', after));
    const now = await w.until(settle, 420000);
    t.ok(now.jobs[0].state === 'needs you' && /^(slow|stuck)$/.test(now.jobs[0].reason) && now.jobs[0].why && !c.count(id), 'it ends, with a reason, and nothing was sent', now.jobs[0]);
    t.ok(now.jobs[1].state === 'sent' && c.count(uuid(after)) === 1, 'and the next job goes on', now.jobs[1]);
  },
  async 'a slow computer'(t, w, c) {
    const id = ++n;
const slow = [];
    const brake = async (page) => { const cdp = await w.kit.context.newCDPSession(page).catch(() => null); await cdp?.send('Emulation.setCPUThrottlingRate', { rate: 12 }).catch(() => {}); };
    // set again on every load: a new address can get a new process, and that one starts at full speed
    w.kit.context.on('page', (page) => { brake(page); page.on('framenavigated', async (frame) => { if (frame !== page.mainFrame() || !/greenhouse/.test(frame.url())) return; await brake(page); slow.push(await page.evaluate(() => { const from = performance.now(); for (let i = 0; i < 2e7; i++); return Math.round(performance.now() - from); }).catch(() => 0)); }); });
    const plain = await w.dash.evaluate(() => { const from = performance.now(); for (let i = 0; i < 2e7; i++); return Math.round(performance.now() - from); });
    await w.begin(application('greenhouse', id));
    const job = await w.settled(0, 300000);
    t.ok((job.state === 'sent' && c.count(id) === 1) || (job.state === 'needs you' && job.why && !c.count(id)), 'sent once, or it says why not', [job, c.count(id)]);
    console.log(`  the same small sum took ${plain} ms at full speed and ${slow.join(', ')} ms here: ${job.state} ${job.why}`);
    t.ok(slow.some((each) => each > plain * 4), 'the brake was really on', [plain, slow]);
    const { stops } = await w.status();
    t.ok(Object.values(stops).reduce((sum, each) => sum + each, 0) === 1, 'the ending is counted with its reason', stops);
  },
  async 'stop, take over, limits'(t, w, c) {
    let id = ++n;
    await w.begin(application('greenhouse', id), application('greenhouse', ++n));
    await w.until((now) => now.jobs[0]?.state === 'working', 10000);
    await sleep(1500);
    await ask(w.dash, { type: 'auto.stop' });
    await sleep(9000);
    let now = await w.status();
    t.ok(now.state === 'stopped' && now.jobs.every((job) => job.state === 'needs you') && !c.count(id) && !c.count(n), 'Stop stops, nothing goes out after it', now);
    id = ++n;
    await w.begin(application('greenhouse', id));
    let run;
    for (let i = 0; i < 80 && !(run = w.kit.context.pages().filter((each) => each.url().includes('/jobs/' + id)).at(-1)); i++) await sleep(100);
    await run.waitForSelector('#preferred_name');
    await sleep(900);
    await run.locator('#preferred_name').click();
    await sleep(9000);
    now = await w.status();
    t.ok(now.state === 'paused' && now.jobs[0].state === 'needs you' && /took over/.test(now.jobs[0].why) && !c.count(id), 'a click by the person pauses it', now);
    await finished(w);
    const three = [++n, ++n, ++n];
    await w.begin(...three.map((each) => application('greenhouse', each, { company: 'Fern & Co' })));
    now = await w.until(settle, 120000);
    t.ok(three.map((each) => c.count(each)).join() === '1,1,0' && /twice/.test(now.jobs[2].why), 'at most two at one company', now);
  }
};

(async () => {
  const only = process.argv.slice(2), [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
  const t = report('autopilot ' + (only.length ? only.join(' | ') : `${part}/${parts}`));
  const names = Object.keys(cases).filter((name, i) => only.length ? only.includes(name) : i % parts === part - 1);
  n = 1000 * part;
  for (const name of names) {
    const company = new Company(), world = new World(company), from = Date.now();
    try {
      await world.open({ video: process.env.VIDEO });
      if (process.env.VIDEO) await sleep(1500);
      let filming = !!process.env.VIDEO;
      if (filming) (async () => { while (filming) { const run = world.runPage(); if (run) await run.evaluate(() => { const down = document.querySelector('form') ? 14 : 0; scrollBy(0, down); }).catch(() => {}); await sleep(33); } })();
      await cases[name](t, world, company);
      filming = false;
    } catch (error) { t.ok(false, name + ' ran', error.stack.slice(0, 700)); }
    t.ok(Object.values(company.got).every((all) => all.length <= 1), name + ': the company never got two', company.got);
    console.log(`* ${name}: ${Math.round((Date.now() - from) / 1000)} s`);
    if (process.env.VIDEO) await sleep(3500);
    await world.shut();
  }
  t.end();
  process.exit();   // a killed Chrome leaves its helpers waiting
})();
