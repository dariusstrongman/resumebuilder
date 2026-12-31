import { engineFiles, mayAutopilot, placeOf, sameJob, SITES, siteOf } from './sites.js';
import { approvalOf, arrive, begin as start, CONFIRM_MS, DONE, ending, finish, jammed, PRIVATE, question, STATE, submitting, tooSlow, TRIES, turnPage, WHY } from './rules.js';
import { claimSubmit, dropNote, HARD_DAILY, knownSent, noteSent } from './gate.js';
import { cleanRules, dayOf, due, inside } from './daily.js';
export { PRIVATE };

// Autopilot: one visible window, one job at a time. Every step is on disk before it happens, because this worker can stop at any moment.
// Two rules above all. Once a job says SUBMITTING, nothing here ever sends it again. And no job stays "working" without an end.
//   queued -> opening -> filling -> SUBMITTING -> sent | held | unconfirmed | needs | failed
const TURN_MS = 20000;            // no single piece of work here may hold up the rest longer than this
const LOOKS = [2, 15, 120, 24 * 60];   // minutes after "not confirmed": look again, read only
const now = () => Date.now();
const HOME = 'https://www.atshack.com';

// One at a time. A piece of work that never answers loses its turn, so a stuck one can't freeze everything behind it.
let line = Promise.resolve();
export function inTurn(work) {
  const run = line.then(work, work);
  line = Promise.race([run.catch(() => {}), new Promise((done) => setTimeout(done, TURN_MS))]);
  return run;
}
export const load = async () => (await chrome.storage.local.get('auto')).auto || { on: false };
// whoever lost their turn may wake up later with an old copy. An old copy is never written
export async function save(auto) {
  if (((await load()).rev || 0) !== (auto.rev || 0)) throw new Error('old copy');
  auto.rev = (auto.rev || 0) + 1;
  await chrome.storage.local.set({ auto });
}
export const packetKey = (id) => 'auto-packet:' + id;

export const active = (auto) => auto.run?.jobs.find((job) => !DONE.has(job.step) && job.step !== 'queued');

// ---- every way a job can end: WHY in rules.js ----
// "duplicate" says what is known about the first time, and no more than that
async function before(job) {
  const { autoLog = [] } = await chrome.storage.local.get('autoLog'), { gate = {} } = await chrome.storage.local.get('gate');
  const last = autoLog.findLast((each) => each.system === job.site.id && each.site.key === job.site.key && each.code !== 'duplicate');
  if (/^(sent|held)$/.test(last?.step)) return WHY.duplicate;
  if ((gate.claims || []).some((each) => each.by === 'person' && each.key.startsWith(job.site.id + '|') && each.key.endsWith('|' + job.site.key))) return 'You sent this one yourself, or pressed Submit on it.';
  if (last?.pressed === false) return 'We stopped this one just before sending it, and it was not sent. Please finish it yourself.';
  return 'We pressed the button for this one before and saw no confirmation. Check your email or the page. We will not send it again.';
}
// why the rest of a run waits
const pause = (run, code) => Object.assign(run, { state: 'paused', paused: code });
const WAITS = { closed: 'Chrome or the Autopilot window was closed.', takeover: 'Autopilot is paused, because you took over.', daily: WHY.daily, 'no-server': WHY['no-server'], off: 'Autopilot was switched off.' };
const waits = (run) => (WAITS[run.paused] || 'Autopilot is paused.') + ' Start this one again from your job list.';
// The person's own record, on this computer only. Every job that ends is in it, with its reason, so the stops can be counted.
async function record(job) {
  const { autoLog = [] } = await chrome.storage.local.get('autoLog');
  const { nonce, at, tab, ...rest } = job;
  await chrome.storage.local.set({ autoLog: [...autoLog, { ...rest, system: job.site.id, loggedAt: now() }].slice(-500) });
}
async function end(auto, job, step, code, more) {
  finish(job, step, code, more);
  await save(auto);
  await record(job);
}

// ---- start, stop ----
// jobs: checked by worker.js. The person pressed Start on exactly these answers and files.
// from: the picker tab, when Autopilot started by itself today. Then the approval is the one the person gave to the rules.
export const startRun = (jobs, limit, from) => inTurn(() => begin(jobs, limit, from));
async function begin(jobs, limit, from) {
  const auto = await load();
  if (!auto.on) return { ok: false, reason: 'off' };
  const daily = from ? auto.daily : null, skipped = [];
  if (from) {
    if (!daily || !auto.pick || auto.pick.tab !== from) return { ok: false, reason: 'approval' };
    limit = daily.limit;
    // the site picked these. Each one is checked again against what the person approved, and what does not fit is left out, not sent
    const keep = [];
    for (const job of jobs) {
      const why = inside(daily, job) || (job.site.autopilot ? '' : 'person-only') || (await chrome.permissions.contains({ origins: [job.site.origin] }) ? '' : 'permission');
      if (why) skipped.push({ id: job.id, reason: why }); else keep.push({ ...job, approvedAt: daily.approvedAt });
    }
    jobs = keep.slice(0, daily.limit);
    Object.assign(daily, { lastDay: dayOf(now()), tries: 0, tryAt: 0 });
    delete auto.today;
    if (!jobs.length) { daily.summary = { day: daily.lastDay, sent: 0, held: 0, unconfirmed: 0, needs: 0, failed: 0, skipped: skipped.length }; const { window: shut } = auto.pick; delete auto.pick; await save(auto); chrome.windows.remove(shut).catch(() => {}); return { ok: true, jobs: 0, skipped }; }
    if (daily.mode !== 'rules') {   // the normal way: the list is ready, and the person sends it with one press
      for (const job of jobs) await chrome.storage.session.set({ [packetKey(job.id)]: job });
      auto.today = { at: now(), skipped, list: jobs.map(({ id, title, company, place, match, resume, letter }) => ({ id, title, company, place, match, files: [resume.name, letter?.name].filter(Boolean) })) };
      delete auto.pick;
      await save(auto);
      setTimeout(() => chrome.tabs.update(from, { url: 'apply/today.html' }).catch(() => {}), 800);
      await chrome.action.setBadgeText({ text: String(jobs.length) });
      await chrome.action.setTitle({ title: `${jobs.length} jobs are ready. Look at them and send.` });
      if (chrome.notifications) chrome.notifications.create('auto-today', { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title: `${jobs.length} ${jobs.length === 1 ? 'job is' : 'jobs are'} ready`, message: 'Look at the list and send them with one press.' }).catch(() => {});
      return { ok: true, jobs: jobs.length, step: 'approve', skipped };
    }
  }
  if (auto.run && !/^(done|stopped|paused)$/.test(auto.run.state)) return { ok: false, reason: 'busy' };
  if (active(auto)) return { ok: false, reason: 'busy' };
  return go(auto, jobs, limit, { from, daily, skipped });
}
// the person pressed Send on today's list, on our own page: exactly these jobs, exactly now
export const approveToday = (ids, tab) => inTurn(async () => {
  const auto = await load(), { today, daily } = auto;
  if (!auto.on || !today || active(auto) || auto.run?.state === 'running') return { ok: false, reason: today ? 'busy' : 'closed' };
  const kept = await chrome.storage.session.get(today.list.map((each) => packetKey(each.id)));
  const jobs = today.list.filter((each) => ids.includes(each.id)).map((each) => kept[packetKey(each.id)]);
  if (!jobs.length || jobs.some((job) => !job)) return { ok: false, reason: 'closed' };   // Chrome was closed since: the list is made again
  delete auto.today;
  auto.pick = { tab: tab.id, window: tab.windowId, at: now() };
  await chrome.action.setBadgeText({ text: '' });
  return go(auto, jobs.map((job) => ({ ...job, approvedAt: now() })), daily.limit, { from: tab.id, daily, skipped: today.skipped });
});
async function go(auto, jobs, limit, { from, daily, skipped }) {
  const old = auto.run?.state === 'paused' ? auto.run : null;   // nothing goes on by itself after a pause, so a new start takes its place
  const list = [];
  for (const packet of jobs) {   // all may go, or nothing is kept
    const site = siteOf(packet.url);
    if (site && !site.autopilot) return { ok: false, reason: 'person-only', id: packet.id };   // this system is "You submit" only
    if (!site || !(await chrome.permissions.contains({ origins: [site.origin] }))) return { ok: false, reason: site ? 'permission' : 'site', id: packet.id };
  }
  for (const packet of jobs) {
    const site = siteOf(packet.url);
    try { await chrome.storage.session.set({ [packetKey(packet.id)]: packet }); }   // resume and answers stay in memory only
    catch (_) { await forget(jobs); return { ok: false, reason: 'resume', id: packet.id }; }   // the browser's memory for this is full
    list.push({ id: packet.id, title: packet.title, company: packet.company, site, step: 'queued', tries: 0, approved: await approvalOf(packet, packet.approvedAt) });
  }
  const { gate = {} } = await chrome.storage.local.get('gate');
  // the person's own limit, set in our page. The site may ask for less, never for more
  const most = Math.min(gate.limit || 10, HARD_DAILY, limit >= 1 ? Math.floor(limit) : HARD_DAILY);
  // started by the person: in front. Started by itself: the window it already has, which never took the focus
  const window_ = daily ? { id: auto.pick.window } : await chrome.windows.create({ url: 'about:blank', type: 'normal', focused: true, width: 1200, height: 860 });
  const tab = daily ? { id: from } : window_.tabs[0];
  delete auto.pick;
  chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  const left = old ? old.jobs.filter((job) => job.step === 'queued') : [];
  for (const job of left) finish(job, 'needs', 'waited', { why: waits(old) });
  auto.run = { id: crypto.randomUUID(), state: 'running', tab: tab.id, window: window_.id, at: now(), limit: most, jobs: list, ...(daily ? { daily: true, skipped } : {}) };
  await save(auto);
  for (const job of left) await record(job);
  if (old) await forget(old.jobs.filter((job) => !list.some((each) => each.id === job.id)));
  await chrome.alarms.create('auto', { periodInMinutes: 0.5 });
  if (daily) setTimeout(() => inTurn(next), 800); else await next();   // the picker page gets its answer before its tab moves on
  return { ok: true, jobs: list.length, ...(daily ? { skipped } : {}) };
}
// resume and answers are kept no longer than they are needed
const forget = (jobs) => chrome.storage.session.remove(jobs.map((each) => packetKey(each.id)));
export const stopRun = () => inTurn(halt);
async function halt() {
  const auto = await load();
  if (!auto.run || auto.run.state === 'done') return { ok: true };
  chrome.tabs.sendMessage(auto.run.tab, { type: 'auto.halt' }, { frameId: 0 }).catch(() => {});   // first of all the page stops writing, not only sending
  auto.run.state = 'stopped';
  const ended = auto.run.jobs.filter((job) => /^(queued|opening|filling)$/.test(job.step));
  for (const job of ended) finish(job, 'needs', 'stopped');
  await save(auto);
  await forget(auto.run.jobs);
  for (const job of ended) await record(job);
  return { ok: true, finishing: !!active(auto) };   // one that is being sent can't be called back
}
// the switch and the saved answers, from our own page only
// Limits and skipped companies go through here too: the notes of sent jobs are in the same record, and two writers could lose one
export const setAuto = ({ on, facts, daily, limit, skip }) => inTurn(async () => {
  if (limit || skip) {
    const { gate = {} } = await chrome.storage.local.get('gate');
    await chrome.storage.local.set({ gate: { ...gate, ...(limit ? { limit } : {}), ...(skip ? { switches: { ...gate.switches, companies: skip } } : {}) } });
  }
  const auto = await load();
  if (on === true && !SITES.some(mayAutopilot)) return { ok: false, reason: 'person-only' };   // not one system is switched on for it
  if (typeof on === 'boolean') auto.on = on;
  // new or changed rules are a new yes: the date of the approval goes with them
  if (daily) auto.daily = { ...auto.daily, ...cleanRules(daily), on: !!daily.on, approvedAt: now(), tries: 0, tryAt: 0 };
  if (facts) { auto.facts = { ...auto.facts, ...facts }; auto.factsAt = now(); }
  await save(auto);
  if (auto.on && auto.daily?.on) await chrome.alarms.create('auto-day', { delayInMinutes: 1, periodInMinutes: 5 }); else await chrome.alarms.clear('auto-day');
  if (on === false) await halt();
  return { ok: true };
});

// ---- hands-free: once a day, on its own ----
const summaryOf = (run) => { const count = (step) => run.jobs.filter((job) => job.step === step).length; return { day: dayOf(now()), sent: count('sent'), held: count('held'), unconfirmed: count('unconfirmed'), needs: count('needs'), failed: count('failed'), skipped: run.skipped?.length || 0 }; };
export const sayDone = ({ sent, held, unconfirmed, needs, failed }) => [`${sent} sent`, held && `${held} to confirm with the employer`, unconfirmed && `${unconfirmed} not confirmed`, needs && `${needs} need you`, failed && `${failed} failed`].filter(Boolean).join(', ') + '.';
async function tellDone(sum, run) {
  const yours = sum.needs + sum.held + sum.unconfirmed;
  await chrome.action.setBadgeText({ text: yours ? String(yours) : '' });
  await chrome.action.setTitle({ title: 'Autopilot today: ' + sayDone(sum) });
  if (!yours && !sum.failed) chrome.windows.remove(run.window).catch(() => {});   // nothing left to look at
  // only if the person allowed notifications on our own page
  if (chrome.notifications) chrome.notifications.create('auto-day', { type: 'basic', iconUrl: chrome.runtime.getURL('icons/icon128.png'), title: 'Autopilot is done for today', message: sayDone(sum) }).catch(() => {});
}
const PICK_MS = 3 * 60000;
// The jobs come from the person's own account page, opened in a window that stays behind. Not signed in: no jobs, and nothing is sent.
async function day() {
  const auto = await load(), { daily } = auto;
  if (!auto.on || !daily?.on) return;
  if (auto.pick) {
    if (now() - auto.pick.at < PICK_MS) return;
    const { window: shut } = auto.pick;
    delete auto.pick;
    if (daily.tries >= 3) Object.assign(daily, { lastDay: dayOf(now()), tries: 0, tryAt: 0, summary: { day: dayOf(now()), sent: 0, held: 0, unconfirmed: 0, needs: 0, failed: 0, skipped: 0, problem: 'signin' } });
    await save(auto);
    chrome.windows.remove(shut).catch(() => {});
    if (daily.lastDay === dayOf(now())) await chrome.action.setTitle({ title: 'Autopilot could not get your jobs today. Sign in on {{SITE}}.' }).then(() => chrome.action.setBadgeText({ text: '!' }));
    return;
  }
  if (due(daily, now()) || /^(running|stopped)$/.test(auto.run?.state) && active(auto) || auto.run?.state === 'running') return;
  const window_ = await chrome.windows.create({ url: HOME + '/account.html?autopilot=daily', type: 'normal', focused: false, width: 1200, height: 860 });
  auto.pick = { tab: window_.tabs[0].id, window: window_.id, at: now() };
  Object.assign(daily, { tries: (daily.tries || 0) + 1, tryAt: now() + 45 * 60000 });
  await save(auto);
}
// the account page asks what to pick. Only the tab we opened gets an answer
export async function pick(tabId) {
  const { on, daily, pick: open_ } = await load();
  if (!on || !daily?.on || open_?.tab !== tabId) return { ok: false, reason: 'approval' };
  const { titles, places, lowest, limit } = daily;
  return { ok: true, rules: { titles, places, lowest }, limit };
}

// ---- the steps ----
async function next() {
  const auto = await load();
  const { run } = auto;
  if (!run || run.state !== 'running' || active(auto)) return;
  const job = run.jobs.find((each) => each.step === 'queued');
  if (job) return open(auto, job);
  run.state = 'done';
  if (run.daily && auto.daily) auto.daily.summary = summaryOf(run);
  await save(auto);
  if (run.daily) await tellDone(auto.daily.summary, run);
  await chrome.alarms.clear('auto');
  await forget(run.jobs);
}
// A page that stopped for the person stays open for them, and a frozen one can't be used again: the next job gets its own tab.
async function newTab(run, close) {
  const old = run.tab;
  const tab = await chrome.tabs.create({ windowId: run.window, url: 'about:blank', active: true });
  chrome.tabs.update(tab.id, { autoDiscardable: false }).catch(() => {});
  run.tab = tab.id;
  if (close) run.close = old;
}
async function open(auto, job) {
  if (job.tries >= TRIES) { await end(auto, job, 'needs', 'stuck'); return next(); }
  start(job);
  const { run } = auto, before = run.jobs[run.jobs.indexOf(job) - 1];
  try { if (job.tries > 1) await newTab(run, true); else if (before && before.step !== 'sent' && before.tab === run.tab) await newTab(run); } catch (_) { /* the window is gone: found out below */ }
  job.tab = run.tab;
  const { close } = run;
  delete run.close;
  await save(auto);
  if (close) chrome.tabs.remove(close).catch(() => {});
  try { await chrome.tabs.update(auto.run.tab, { url: job.site.form }); } catch (_) { pause(auto.run, 'closed'); job.step = 'queued'; job.tries--; await save(auto); }
}
// never awaited: Chrome answers only when that script is finished, and the script itself waits for its turn here
function inject(tabId, job) {
  chrome.scripting.executeScript({ target: { tabId }, files: engineFiles(job.site.id, 'proof', 'auto-submit', 'auto-page') }).catch(() => {});
}
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status !== 'complete') return;
  inTurn(async () => {
    const auto = await load(), job = auto.run?.tab === tabId && active(auto);
    if (job) inject(tabId, job);
  });
});

// a message from the page counts only for the attempt that is going on now
async function current(message, sender) {
  const auto = await load(), job = active(auto);
  if (!job || sender.tab?.id !== auto.run.tab || sender.frameId !== 0 || message.nonce !== job.nonce) return {};
  return { auto, job };
}
export const wasSent = (site) => knownSent({ system: site.id, jobKey: site.key, place: placeOf(site) });
const note = ({ site, company }, by) => noteSent({ system: site.id, jobKey: site.key, place: placeOf(site), company }, by);
export const sentByHand = (job) => inTurn(() => note(job, 'person'));
export const notSentByHand = ({ site }) => inTurn(() => dropNote({ system: site.id, jobKey: site.key, place: placeOf(site) }));
const soon = () => setTimeout(() => inTurn(next), 2500);
export const pageMessages = {
  'auto.claim': (_, sender) => inTurn(async () => {
    const auto = await load(), job = active(auto);
    if (!job || sender.tab?.id !== auto.run.tab || sender.frameId !== 0) return null;
    const url = new URL(sender.url);
    if (url.hostname !== job.site.host) return null;
    const place = () => ({ title: job.title, company: job.company, form: job.site.form, key: job.site.key, pages: job.pages || 0, nonce: job.nonce, number: auto.run.jobs.indexOf(job) + 1, of: auto.run.jobs.length });
    if (job.step === 'SUBMITTING') return { ...place(), ...arrive(job, sender.url) };
    if (auto.run.state !== 'running') return null;
    const { [packetKey(job.id)]: packet } = await chrome.storage.session.get(packetKey(job.id));
    if (!packet) { await end(auto, job, 'needs', 'closed'); soon(); return null; }
    const may = arrive(job, sender.url);
    if (may.end) { await end(auto, job, 'needs', may.end); soon(); return null; }
    if (may.mode !== 'fill') return { ...place(), ...may };
    await save(auto);
    return { ...place(), mode: 'fill', resumeIn: !!job.resumeIn, packet: { ...packet, facts: auto.facts || {},
      // answers the person ticked "use this again", for the very same words. An answer for this job comes first
      given: [...(packet.given || []), ...(auto.kept || []).filter((each) => !(packet.given || []).some((one) => one.ask.trim().toLowerCase() === each.ask.trim().toLowerCase()))] } };
  }),
  'auto.alive': (message, sender) => inTurn(async () => { const { auto, job } = await current(message, sender); if (job) { job.at = now(); await save(auto); } }),
  // one page of several is filled in and read back. Its answers are kept, and only then may the page press "Next"
  'auto.page': (message, sender) => inTurn(async () => {
    const { auto, job } = await current(message, sender);
    if (!job || auto.run.state !== 'running' || !turnPage(job, message)) return { go: false };
    await save(auto);
    return { go: true };
  }),
  'auto.here': (message, sender) => inTurn(async () => { const { auto, job } = await current(message, sender); if (job) { Object.assign(job, { moving: false, at: now() }); await save(auto); } }),
  // everything is filled in and read back. Ask the gate, write SUBMITTING to disk, and only then let the page press
  'auto.ready': (message, sender) => inTurn(async () => {
    const { auto, job } = await current(message, sender);
    if (!job || job.step !== 'filling' || auto.run.state !== 'running') return { press: false };
    const { [packetKey(job.id)]: packet } = await chrome.storage.session.get(packetKey(job.id));
    let yes;
    try {
      yes = await Promise.race([
        claimSubmit(await question(job, packet, message, placeOf(job.site), { extension: chrome.runtime.getManifest().version })),
        new Promise((_, no) => setTimeout(no, 10000, new Error('no answer')))
      ]);
    } catch (_) { yes = { ok: false, reason: 'no-server' }; }
    if (!yes?.ok) {
      if (/^(daily|no-server|off)$/.test(yes?.reason)) pause(auto.run, yes.reason);
      await end(auto, job, 'needs', WHY[yes?.reason] ? yes.reason : 'off', { gate: yes?.reason, ...(yes?.reason === 'duplicate' ? { why: await before(job) } : {}) });
      soon();
      return { press: false, why: job.why };
    }
    submitting(job, message);
    await save(auto);
    const kept = active(await load());   // read back from disk: no record, no click
    if (kept?.step !== 'SUBMITTING' || kept.nonce !== job.nonce) return { press: false };
    return { press: true, token: yes.token, expiresAt: Math.min(yes.expiresAt, now() + 10000), until: job.clickedAt + CONFIRM_MS };
  }),
  'auto.end': (message, sender) => inTurn(async () => {
    const { auto, job } = await current(message, sender);
    if (!job) return null;
    const said = ending(job, message, sender.url);
    if (said?.note) await note(job, 'next');
    if (!said?.step) return null;
    if (said.step === 'unconfirmed') await unconfirmed(auto, job, said.code, said.more); else await end(auto, job, said.step, said.code, said.more);
    soon();
    return { ok: true };
  }),
  // a sign-in, a code or a check: here the person does it on the page after we stopped. The server runner can wait for them
  'auto.block': () => ({ wait: false }),
  // a page in a window behind others has slow timers. This worker has not, so it keeps the time for it
  'auto.wait': (message) => new Promise((done) => setTimeout(done, Math.min(5000, Math.max(0, +message.ms || 0)), true)),
  'auto.stop': async (_, sender) => sender.tab?.id === (await load()).run?.tab && stopRun(),
  // the person pressed the company's own Submit after we stopped. Whatever became of it, a second one is not ours to send
  'auto.byhand': (_, sender) => inTurn(async () => {
    const { run } = await load(), key = siteOf(sender.url)?.key;
    const job = sender.tab?.id === run?.tab && sender.frameId === 0 && run.jobs.find((each) => each.site.key === key && DONE.has(each.step));
    if (job) await note(job, 'person');
  }),
  'auto.takeover': (message, sender) => inTurn(async () => {
    const { auto, job } = await current(message, sender);
    if (!job || job.step === 'SUBMITTING') return;
    pause(auto.run, 'takeover');
    await end(auto, job, 'needs', 'takeover');
  })
};

// We pressed, and saw no proof. It is never sent again. The other jobs on that system wait until the person has looked.
async function unconfirmed(auto, job, code, more) {
  finish(job, 'unconfirmed', code, more);
  const back = auto.run.jobs.filter((each) => each.step === 'queued' && each.site.id === job.site.id);
  for (const each of back) finish(each, 'needs', 'held');
  await save(auto);
  await record(job);
  for (const each of back) await record(each);
  await chrome.alarms.create('auto-look:0:' + job.id, { delayInMinutes: LOOKS[0] });
}
// Look again, and only look. It was sent after all if the very tab we pressed in now shows the receipt, and came there from the form.
// The same address opened by hand proves nothing: anybody can type it.
async function look(name) {
  const [, turn, id] = name.match(/^auto-look:(\d+):(.+)$/) || [];
  const auto = await load();
  const job = auto.run?.jobs.find((each) => each.id === id && each.step === 'unconfirmed');
  const { autoLog = [] } = await chrome.storage.local.get('autoLog');
  const kept = job || autoLog.findLast((each) => each.id === id && each.step === 'unconfirmed');
  if (!kept) return;
  const tab = job?.tab && kept.clickedAt ? await chrome.tabs.get(job.tab).catch(() => null) : null;
  if (tab && sameJob(tab.url, kept.site)) {
    const target = { tabId: tab.id };
    const seen = await chrome.scripting.executeScript({ target, files: [`apply/sites/${kept.site.id}.js`, 'apply/proof.js'] })
      .then(() => chrome.scripting.executeScript({ target, func: (system, form) => applyProof.cameFrom(form) && applyProof.read(applySites[system], form), args: [kept.site.id, kept.site.form] })).catch(() => []);
    const proof = seen[0]?.result;
    if (proof) {
    finish(job, 'sent', 'late', { proof, proofUrl: tab.url });
    await save(auto);
    return record({ ...kept, step: 'sent', code: 'late', why: '', proof, proofUrl: tab.url });
    }
  }
  if (LOOKS[+turn + 1]) await chrome.alarms.create(`auto-look:${+turn + 1}:${id}`, { delayInMinutes: LOOKS[+turn + 1] - LOOKS[+turn] });
}

// ---- the watch: after a stop of any kind, and for anything that takes too long ----
async function check(started) {
  const auto = await load();
  const { run } = auto;
  if (!run || run.state === 'done') return;
  const job = active(auto);
  const tab = await chrome.tabs.get(run.tab).catch(() => null);
  if (job?.step === 'SUBMITTING') {
    // never again. Either the page still proves it, or it stays open for the person to look at
    if (!tab || started || now() - job.clickedAt > CONFIRM_MS + 15000) {
      if (started || !tab) pause(run, 'closed');
      await unconfirmed(auto, job, 'cut');
      return started || !tab ? undefined : next();
    }
    if (tab.status === 'complete') inject(run.tab, job);
    return;
  }
  if (!tab || started) {   // Chrome was closed, or the window is gone: wait for the person
    if (job) Object.assign(job, { step: 'queued', nonce: '', startedAt: 0 });
    if (run.state === 'running') pause(run, 'closed');
    return save(auto);
  }
  if (run.state !== 'running') return;
  if (!job) return next();
  const jam = jammed(job);
  if (jam) run.jam = true;
  if (tooSlow(job)) { await end(auto, job, 'needs', 'slow'); return next(); }
  if (jam) return open(auto, job);
}
const watch = (started) => inTurn(() => check(started)).catch(() => {});
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'auto') watch(false);
  if (alarm.name === 'auto-day') inTurn(day).catch(() => {});
  if (alarm.name.startsWith('auto-look:')) inTurn(() => look(alarm.name)).catch(() => {});
});
chrome.runtime.onStartup.addListener(() => { watch(true); setTimeout(() => inTurn(day).catch(() => {}), 20000); });   // Chrome has just opened: let the person start first
chrome.runtime.onInstalled.addListener(() => watch(false));
chrome.tabs.onRemoved.addListener((tabId) => inTurn(async () => { if ((await load()).run?.tab === tabId) await check(false); }).catch(() => {}));

// "See what we sent", for the dashboard. Private answers never leave this computer: only the question goes, and that there is an answer
export async function sentOf(id) {
  const { autoLog = [] } = await chrome.storage.local.get('autoLog');
  const one = autoLog.findLast((each) => each.id === id && each.clickedAt);
  if (!one) return { ok: false };
  return { ok: true, sent: { at: one.clickedAt, state: STATE[one.step] || '', site: one.site.name, resume: one.files?.resume || '', letter: one.files?.letter || '', proof: one.proof || '',
    answers: (one.plan || []).map(([ask, answer]) => PRIVATE.test(ask) ? { ask, answer: '', private: true } : { ask, answer }) } };
}

// What the dashboard and our own page may see: no answers, no resume. "stops" counts every ending and its reason.
let looked = 0;
export async function status() {
  const { on, run, daily } = await load();
  if (run?.state === 'running' && now() - looked > 15000) { looked = now(); watch(false); }   // a second watch, in case the alarm is late
  const { autoLog = [] } = await chrome.storage.local.get('autoLog');
  const stops = {};
  for (const each of autoLog) { const name = [each.system, STATE[each.step], each.code].filter(Boolean).join(' / '); stops[name] = (stops[name] || 0) + 1; }
  return { ok: true, on: !!on, daily: daily ? { on: !!daily.on, when: daily.when, waiting: due(daily, now()), summary: daily.summary || null } : null, state: run?.state || 'none', stops, jobs: (run?.jobs || []).map(({ id, step, code, why, endedAt, asks }) => ({ id, state: STATE[step] || 'working', reason: code || (step === 'queued' && run.state === 'paused' ? 'paused' : ''), why: why || (step === 'queued' && run.state === 'paused' ? waits(run) : ''), at: endedAt || 0, asks: asks || [] })) };
}
