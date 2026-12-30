import { siteOf } from './sites.js';
import { claimSubmit, HARD_DAILY } from './gate.js';

// Autopilot: one visible window, one job at a time. Every step is on disk before it happens, because this worker can stop at any moment.
// The one rule above all: once a job says SUBMITTING, nothing here ever sends it again.
//   queued -> opening -> filling -> SUBMITTING -> sent | unconfirmed | needs | failed
const STALL_MS = 75000, CONFIRM_MS = 60000, TRIES = 2;
const now = () => Date.now();
let line = Promise.resolve();
const inTurn = (work) => { const run = line.then(work, work); line = run.catch(() => {}); return run; };
const load = async () => (await chrome.storage.local.get('auto')).auto || { on: false };
const save = (auto) => chrome.storage.local.set({ auto });
const packetKey = (id) => 'auto-packet:' + id;
export const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
// Chrome's storage puts the names in an object in its own order, so the order is fixed here
const answersKey = (packet) => JSON.stringify([(packet.given || []).map(({ ask, answer }) => [ask, answer]), packet.text, Object.entries(packet.profile || {}).sort(([a], [b]) => a < b ? -1 : 1)]);

const DONE = new Set(['sent', 'unconfirmed', 'needs', 'failed']);
const active = (auto) => auto.run?.jobs.find((job) => !DONE.has(job.step) && job.step !== 'queued');

// ---- start, stop, pause ----
// jobs: [{ id, url, title, company, resume, letter, text, profile, given, approvedAt }], checked by worker.js. The person pressed Start on exactly these.
export const startRun = (jobs, limit) => inTurn(() => begin(jobs, limit));
async function begin(jobs, limit) {
  const auto = await load();
  if (!auto.on) return { ok: false, reason: 'off' };
  if (auto.run && auto.run.state !== 'done' && auto.run.state !== 'stopped') return { ok: false, reason: 'busy' };
  const list = [];
  for (const packet of jobs) {
    const site = siteOf(packet.url);
    if (!site || !(await chrome.permissions.contains({ origins: [site.origin] }))) return { ok: false, reason: site ? 'permission' : 'site', id: packet.id };
    await chrome.storage.session.set({ [packetKey(packet.id)]: packet });   // resume and answers stay in memory only
    list.push({ id: packet.id, title: packet.title, company: packet.company, site, step: 'queued', tries: 0, approved: { at: packet.approvedAt, answers: await hash(answersKey(packet)), resume: await hash(packet.resume.base64) } });
  }
  const { gate = {} } = await chrome.storage.local.get('gate');
  await chrome.storage.local.set({ gate: { ...gate, limit: Math.min(Math.max(1, limit || 10), HARD_DAILY) } });
  const window_ = await chrome.windows.create({ url: 'about:blank', type: 'normal', focused: true, width: 1200, height: 860 });
  const [tab] = window_.tabs;
  await chrome.tabs.update(tab.id, { autoDiscardable: false });
  await save({ ...auto, run: { id: crypto.randomUUID(), state: 'running', tab: tab.id, window: window_.id, at: now(), jobs: list } });
  await chrome.alarms.create('auto', { periodInMinutes: 0.5 });
  await next();
  return { ok: true, jobs: list.length };
}
export const stopRun = (state = 'stopped') => inTurn(async () => {
  const auto = await load();
  if (!auto.run || auto.run.state === 'done') return { ok: true };
  auto.run.state = state;
  for (const job of auto.run.jobs) if (state === 'stopped' && (job.step === 'queued' || job.step === 'opening' || job.step === 'filling')) finish(job, 'needs', 'You stopped Autopilot before this one was sent.');
  await save(auto);
  return { ok: true, finishing: !!active(auto) };   // one that is being sent can't be called back
});

function finish(job, step, why, more = {}) { Object.assign(job, { step, why, endedAt: now(), nonce: '', ...more }); }

// ---- the steps ----
async function next() {
  const auto = await load();
  const { run } = auto;
  if (!run || run.state !== 'running' || active(auto)) return;
  const job = run.jobs.find((each) => each.step === 'queued');
  if (!job) {
    run.state = 'done';
    await save(auto);
    await chrome.alarms.clear('auto');
    await chrome.storage.session.remove(run.jobs.map((each) => packetKey(each.id)));
    return;
  }
  await open(auto, job);
}
async function open(auto, job) {
  if (job.tries >= TRIES) { finish(job, 'needs', 'The page did not work with us. Please finish this one yourself.'); await save(auto); return next(); }
  Object.assign(job, { step: 'opening', tries: job.tries + 1, nonce: crypto.randomUUID(), at: now() });
  await save(auto);
  try { await chrome.tabs.update(auto.run.tab, { url: job.site.form }); } catch (_) { auto.run.state = 'paused'; job.step = 'queued'; job.tries--; await save(auto); }
}

// never awaited: Chrome answers only when that script is finished, and the script itself waits for its turn here
function inject(tabId, job) {
  chrome.scripting.executeScript({ target: { tabId }, files: ['apply/person.js', `apply/sites/${job.site.id}.js`, 'apply/fill.js', 'apply/answers.js', 'apply/proof.js', 'apply/auto-submit.js', 'apply/auto-page.js'] }).catch(() => {});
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
export const pageMessages = {
  'auto.claim': (_, sender) => inTurn(async () => {
    const auto = await load(), job = active(auto);
    if (!job || sender.tab?.id !== auto.run.tab || sender.frameId !== 0 || new URL(sender.url).hostname !== job.site.host) return null;
    const place = { title: job.title, company: job.company, form: job.site.form, nonce: job.nonce, number: auto.run.jobs.indexOf(job) + 1, of: auto.run.jobs.length };
    if (job.step === 'SUBMITTING') return { ...place, mode: 'confirm', until: job.clickedAt + CONFIRM_MS };
    if (auto.run.state !== 'running') return null;
    if (siteOf(sender.url)?.key !== job.site.key) return { ...place, mode: 'lost' };
    const packet = (await chrome.storage.session.get(packetKey(job.id)))[packetKey(job.id)];
    if (!packet) { finish(job, 'needs', 'Chrome was closed. Start this one again from your job list.'); await save(auto); await next(); return null; }
    // a page that loads again while it was being filled in starts over from an empty form
    if (job.step === 'filling') { if (job.tries >= TRIES) { finish(job, 'needs', 'The page kept starting over.'); await save(auto); await next(); return null; } job.tries++; job.nonce = place.nonce = crypto.randomUUID(); }
    Object.assign(job, { step: 'filling', at: now() });
    await save(auto);
    const { facts = {} } = auto;
    return { ...place, mode: 'fill', packet: { ...packet, facts } };
  }),
  'auto.alive': (message, sender) => inTurn(async () => { const { auto, job } = await current(message, sender); if (job) { job.at = now(); await save(auto); } }),
  // everything is filled in and read back. Ask the gate, write SUBMITTING to disk, and only then let the page press
  'auto.ready': (message, sender) => inTurn(async () => {
    const { auto, job } = await current(message, sender);
    if (!job || job.step !== 'filling' || auto.run.state !== 'running') return { press: false };
    const packet = (await chrome.storage.session.get(packetKey(job.id)))[packetKey(job.id)];
    let yes;
    try {
      yes = await claimSubmit({ v: 1, job: job.id, system: job.site.id, company: job.company, jobKey: job.site.key, url: job.site.form, plan: await hash(JSON.stringify(message.plan)),
        answers: await hash(answersKey(packet)), resume: await hash(packet.resume.base64), versions: { extension: chrome.runtime.getManifest().version } });
    } catch (_) { yes = { ok: false, reason: 'no-server' }; }
    if (!yes?.ok) {
      const WHY = { duplicate: 'You already applied to this job.', daily: 'Your limit for today is reached.', 'company-limit': 'You applied to this company twice in the last 30 days.', 'no-server': 'We could not check with {{SITE}}, so nothing was sent.', approval: 'The answers changed after you approved them.' };
      finish(job, 'needs', WHY[yes?.reason] || 'Autopilot is switched off for this one.', { reason: yes?.reason });
      if (['daily', 'no-server', 'off'].includes(yes?.reason)) auto.run.state = 'paused';
      await save(auto);
      await next();
      return { press: false, why: job.why };
    }
    Object.assign(job, { step: 'SUBMITTING', clickedAt: now(), plan: message.plan, files: message.files });
    await save(auto);
    const kept = active(await load());   // read back from disk: no record, no click
    if (kept?.step !== 'SUBMITTING' || kept.nonce !== job.nonce) return { press: false };
    return { press: true, token: yes.token, expiresAt: Math.min(yes.expiresAt, now() + 10000), until: job.clickedAt + CONFIRM_MS };
  }),
  'auto.end': (message, sender) => inTurn(async () => {
    const { auto, job } = await current(message, sender);
    if (!job) return null;
    const after = job.step === 'SUBMITTING';
    // before the click: needs or failed. After it: only proof makes it sent, and only the site's own clear refusal makes it "needs you"
    if (message.end === 'sent' ? !after || !message.proof : after ? !['unconfirmed', 'refused', 'notpressed'].includes(message.end) : !['needs', 'failed'].includes(message.end)) return null;
    if (message.end === 'sent' && siteOf(sender.url)?.key !== job.site.key) return null;   // the receipt of another job
    if (message.end === 'sent') finish(job, 'sent', '', { proof: message.proof, proofUrl: message.url });
    else finish(job, message.end === 'refused' || message.end === 'notpressed' ? 'needs' : message.end, String(message.why || '').slice(0, 400), { asks: (message.asks || []).slice(0, 40), pressed: after && message.end !== 'notpressed' });
    if (message.end === 'unconfirmed') auto.run.off = [...(auto.run.off || []), job.site.id];
    await record(job);
    // a result we could not confirm holds back the other jobs on that system until the person has looked
    if (message.end === 'unconfirmed') for (const each of auto.run.jobs) if (each.step === 'queued' && each.site.id === job.site.id) finish(each, 'needs', 'We held this one back, because the last one on this system was not confirmed.');
    await save(auto);
    return { ok: true };
  }).then(async (answer) => { if (answer) setTimeout(() => inTurn(next), 2500); return answer; }),
  'auto.stop': (_, sender) => load().then((auto) => sender.tab?.id === auto.run?.tab && stopRun()),
  'auto.takeover': (message, sender) => inTurn(async () => {
    const { auto, job } = await current(message, sender);
    if (!job || job.step === 'SUBMITTING') return;
    finish(job, 'needs', 'You took over on this page.');
    auto.run.state = 'paused';
    await save(auto);
  })
};
// the person's own record of what went out. On this computer only
async function record(job) {
  const { autoLog = [] } = await chrome.storage.local.get('autoLog');
  const { nonce, tries, at, ...rest } = job;
  await chrome.storage.local.set({ autoLog: [...autoLog, { ...rest, loggedAt: now() }].slice(-500) });
}

// ---- after a stop of any kind ----
async function check(started) {
  const auto = await load();
  const { run } = auto;
  if (!run || run.state === 'done') return;
  const job = active(auto);
  const tab = await chrome.tabs.get(run.tab).catch(() => null);
  if (job?.step === 'SUBMITTING') {
    // never again. Either the page still proves it, or it stays open for the person to look at
    if (!tab || started || now() - job.clickedAt > CONFIRM_MS + 15000) {
      finish(job, 'unconfirmed', 'Autopilot was cut off while this one was being sent. Check your email or the page. We will not send it again.');
      await record(job);
      if (started || !tab) run.state = 'paused';
      await save(auto);
    } else if (tab.status === 'complete') inject(run.tab, job);
    return started || !tab ? undefined : next();
  }
  if (!tab || started) {   // Chrome was closed, or the window is gone: wait for the person
    if (job) { job.step = 'queued'; job.nonce = ''; }
    if (run.state === 'running') run.state = 'paused';
    return save(auto);
  }
  if (run.state !== 'running') return;
  if (!job) return next();
  if (now() - job.at > STALL_MS) return open(auto, job);
}
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'auto') inTurn(() => check(false)); });
chrome.runtime.onStartup.addListener(() => inTurn(() => check(true)));
chrome.runtime.onInstalled.addListener(() => inTurn(() => check(false)));
chrome.tabs.onRemoved.addListener((tabId) => inTurn(async () => { if ((await load()).run?.tab === tabId) await check(false); }));

// what the dashboard and our own page may see: no answers, no resume
export async function status() {
  const { on, run } = await load();
  const STATE = { sent: 'sent', unconfirmed: 'not confirmed', needs: 'needs you', failed: 'failed', queued: 'waiting' };
  return { ok: true, on: !!on, state: run?.state || 'none', jobs: (run?.jobs || []).map(({ id, step, why, endedAt, asks }) => ({ id, state: STATE[step] || 'working', why: why || '', at: endedAt || 0, asks: asks || [] })) };
}
