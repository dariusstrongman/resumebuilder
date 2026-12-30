import { sameJob, siteOf } from './sites.js';
import { load, sentByHand, wasSent } from './auto-worker.js';

// "Line them up": the day's jobs one after the other in one window, each filled in as far as we can. The person does what is theirs and presses
// Submit on every one. One job is always prepared ahead in the next tab, never more: many forms send the resume to the company when it is attached.
const KEEP_MS = 4 * 60 * 60 * 1000;
const key = (tabId) => 'lineup-tab:' + tabId, packed = (id) => 'lineup-job:' + id;
const store = chrome.storage.session;
const get = async (name) => (await store.get(name))[name];
let turn = Promise.resolve();
const inTurn = (work) => { const run = turn.then(work, work); turn = run.catch(() => {}); return run; };
const line = async () => { const now = await get('lineup'); return now && Date.now() - now.at < KEEP_MS ? now : null; };
const save = (now) => store.set({ lineup: { ...now, at: Date.now() } });
const OPEN = /^(open|pressed)$/;

export async function clear() {
  const all = Object.keys(await store.get(null)).filter((name) => /^lineup/.test(name));
  if (all.length) await store.remove(all);
  await chrome.alarms.clear('lineup');
}

// packets: checked by worker.js, and Chrome's yes for every one of these systems is there
export const begin = (packets) => inTurn(async () => {
  const old = await line();
  if (old?.jobs.some((job) => OPEN.test(job.step))) return { ok: false, reason: 'busy' };
  await clear();
  const now = { id: crypto.randomUUID(), at: Date.now(), jobs: packets.map(({ id, title, company, site }) => ({ id, title, company, site, step: 'waiting' })) };
  try { for (const packet of packets) await store.set({ [packed(packet.id)]: packet }); await save(now); } catch (_) { await clear(); return { ok: false, reason: 'size' }; }   // Chrome's own memory for this is full
  await chrome.alarms.create('lineup', { delayInMinutes: KEEP_MS / 60000 });
  const made = await chrome.windows.create({ url: 'about:blank', focused: true });
  now.window = made.id;
  const first = await openNext(now, made.tabs[0].id);
  if (first) await openNext(now); else chrome.windows.remove(made.id).catch(() => {});
  await save(now);
  return first ? { ok: true, jobs: now.jobs.length } : { ok: false, reason: 'already' };
});

// opens the next waiting job. Without a tab it is made ready in the background
async function openNext(now, tabId) {
  for (const job of now.jobs) {
    if (job.step !== 'waiting') continue;
    if (await wasSent(job.site)) { job.step = 'already'; await store.remove(packed(job.id)); continue; }
    try { job.tab = tabId || (await chrome.tabs.create({ windowId: now.window, url: 'about:blank', active: false })).id; } catch (_) { return null; }   // the window is gone
    chrome.tabs.update(job.tab, { autoDiscardable: false }).catch(() => {});
    job.step = 'open';
    await store.set({ [key(job.tab)]: job.id });
    await save(now);   // before the page loads: the page asks who it is
    await chrome.tabs.update(job.tab, { url: job.site.form });
    return job;
  }
  return null;
}
const count = (now) => ({ sent: now.jobs.filter((job) => job.step === 'sent').length, already: now.jobs.filter((job) => job.step === 'already').length,
  left: now.jobs.filter((job) => OPEN.test(job.step)).map(({ id, title, company }) => ({ id, title, company })) });

// where the person goes after this one: the job that is prepared. When none is left, the page lists the ones they put off
async function goOn(now, from) {
  const ready = now.jobs.filter((job) => job !== from && job.step === 'open' && !job.later), to = ready[0];
  if (to) await chrome.tabs.update(to.tab, { active: true }).catch(() => {});
  if (to && ready.length < 2) await openNext(now);
  await save(now);
  return { ok: true, next: to ? to.company : '', ...count(now) };
}

const mine = async (sender) => {
  if (!sender.tab || sender.frameId !== 0) return {};
  const now = await line(), id = now && await get(key(sender.tab.id)), job = now?.jobs.find((each) => each.id === id && each.tab === sender.tab.id);
  return job && new URL(sender.url).hostname === job.site.host ? { now, job } : {};
};
export const lineupInside = {
  'lineup.claim': (_, sender) => inTurn(async () => {
    const { now, job } = await mine(sender);
    if (!job) return null;
    const named = siteOf(sender.url)?.key, here = sameJob(sender.url, job.site) || !named && !!job.moving;   // between two steps an address may name no job, but never another one
    const about = { title: job.title, company: job.company, number: now.jobs.indexOf(job) + 1, of: now.jobs.length, step: job.step, here, form: job.site.form, key: job.site.key };
    const packet = here && job.step === 'open' && await get(packed(job.id));
    if (!packet) return about;
    const auto = await load();
    return { ...about, packet: { ...packet, facts: auto.facts || {}, given: [...(packet.given || []), ...(auto.kept || []).filter((each) => !(packet.given || []).some((one) => one.ask.trim().toLowerCase() === each.ask.trim().toLowerCase()))] } };
  }),
  // "Next" of a form with several pages, pressed by us when nothing on this page is the person's, or by the person
  'lineup.page': (_, sender) => inTurn(async () => { const { now, job } = await mine(sender); if (!job || job.step !== 'open') return false; job.moving = true; await save(now); return true; }),
  'lineup.left': (message, sender) => inTurn(async () => { const { now, job } = await mine(sender); if (!job) return false; job.left = Math.min(200, Math.max(0, +message.left || 0)); await save(now); return true; }),
  'lineup.pressed': (message, sender) => inTurn(async () => { const { now, job } = await mine(sender); if (!job) return false; Object.assign(job, { step: 'pressed', seconds: Math.min(7200, Math.round(+message.seconds) || 0) }); await sentByHand(job); await save(now); return true; }),
  'lineup.notyet': (_, sender) => inTurn(async () => { const { now, job } = await mine(sender); if (!job || job.step !== 'pressed') return false; job.step = 'open'; await save(now); return true; }),
  // proof: the page's own receipt. Without it the person said so
  'lineup.sent': (message, sender) => inTurn(async () => {
    const { now, job } = await mine(sender);
    if (!job) return { ok: false };
    Object.assign(job, { step: 'sent', by: message.proof ? 'page' : 'person', endedAt: Date.now() });
    await sentByHand(job);
    const { applySent = [] } = await chrome.storage.local.get('applySent');
    await chrome.storage.local.set({ applySent: [...applySent.filter((each) => each.id !== job.id), { id: job.id, answer: 'sent', at: Date.now() }].slice(-200) });
    await store.remove([key(sender.tab.id), packed(job.id)]);
    return goOn(now, job);
  }),
  'lineup.later': (_, sender) => inTurn(async () => { const { now, job } = await mine(sender); if (!job) return { ok: false }; job.later = true; return goOn(now, job); }),
  'lineup.show': (message, sender) => inTurn(async () => {
    const now = await line(), job = now?.jobs.find((each) => each.id === message.id && OPEN.test(each.step));
    if (!job || sender.tab?.windowId !== now.window) return false;
    delete job.later;
    await save(now);
    await chrome.tabs.update(job.tab, { active: true });
    return true;
  })
};
export const lineupOutside = {
  'lineup.status': async () => { const now = await line(), [here] = now ? await chrome.tabs.query({ windowId: now.window, active: true }).catch(() => []) : []; return { ok: true, on: !!now?.jobs.some((job) => /^(waiting|open|pressed)$/.test(job.step)), jobs: (now?.jobs || []).map(({ id, step, by, later, left, seconds, tab }) => ({ id, step, by, later: !!later, left, seconds, now: !!here && here.id === tab })) }; },
  'lineup.stop': () => inTurn(async () => { await clear(); return { ok: true }; }),   // the pages stay open, nothing more is prepared
  'lineup.focus': async () => { const now = await line(); try { await chrome.windows.update(now.window, { focused: true }); return { ok: true }; } catch (_) { return { ok: false, reason: 'closed' }; } }
};

chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== 'complete') return;
  const now = await line(), id = await get(key(tabId)), job = now?.jobs.find((each) => each.id === id && OPEN.test(each.step));
  if (!job) return;
  chrome.scripting.executeScript({ target: { tabId }, files: ['apply/person.js', `apply/sites/${job.site.id}.js`, 'apply/fill.js', 'apply/work-wordings.js', 'apply/questions-data.js', 'apply/questions.js', 'apply/answers.js', 'apply/proof.js', 'apply/auto-submit.js', 'apply/lineup-page.js'] }).catch(() => {});
});
chrome.tabs.onRemoved.addListener((tabId, info) => inTurn(async () => {
  const now = await line(), id = await get(key(tabId)), job = now?.jobs.find((each) => each.id === id);
  if (!job) return;
  await store.remove([key(tabId), packed(job.id)]);
  if (OPEN.test(job.step)) job.step = 'closed';
  if (!info.isWindowClosing) await openNext(now);
  else for (const each of now.jobs) if (each.step === 'waiting') { each.step = 'closed'; await store.remove(packed(each.id)); }
  await save(now);
}));
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'lineup') inTurn(async () => { if (!(await line())) await clear(); else await chrome.alarms.create('lineup', { delayInMinutes: 60 }); }); });
