import { engineFiles, SITES, siteOf } from './sites.js';
import { PER_COMPANY, sameCompany, sentTo } from './gate.js';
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
// home: the dashboard tab that asked, for the way back
export const begin = (packets, home) => inTurn(async () => {
  const old = await line();
  if (old?.jobs.some((job) => OPEN.test(job.step))) return { ok: false, reason: 'busy' };
  await clear();
  const now = { id: crypto.randomUUID(), at: Date.now(), home, jobs: packets.map(({ id, title, company, site }) => ({ id, title, company, site, step: 'waiting' })) };
  try { for (const packet of packets) await store.set({ [packed(packet.id)]: packet }); await save(now); } catch (_) { await clear(); return { ok: false, reason: 'size' }; }   // Chrome's own memory for this is full
  await chrome.alarms.create('lineup', { delayInMinutes: KEEP_MS / 60000 });
  const made = await chrome.windows.create({ url: 'about:blank', focused: true });
  now.window = made.id;
  const first = await openNext(now, made.tabs[0].id);
  if (first) await openNext(now); else chrome.windows.remove(made.id).catch(() => {});
  await save(now);
  return first ? { ok: true, jobs: now.jobs.length } : { ok: false, reason: now.jobs.some((job) => job.step === 'company-limit') ? 'company-limit' : 'already' };
});

// Three in a row on one system that were not sent: the others come first. sent: did this one go out?
const tired = (now, job) => (now.rest || []).includes(job.site.id);
function tally(now, job, sent) {
  now.ends = [...(now.ends || []), { system: job.site.id, sent }].slice(-3);
  if (now.ends.length < 3 || now.ends.some((each) => each.sent || each.system !== job.site.id) || tired(now, job)) return '';
  now.rest = [...(now.rest || []), job.site.id];
  return now.jobs.some((each) => /^(waiting|open)$/.test(each.step) && !each.later && each !== job && !tired(now, each)) ? `Three jobs in a row on ${job.site.name} were not sent. We go on with the other systems first.` : '';
}

// A safety net: a tab that never got its address gets it once more. We saw such tabs only in tests where Playwright holds every new tab. In plain
// Chrome, 240 of 240 opened at once, half of them without this (tests/apply/lineup-tabs.cjs).
// Chrome shows us a tab's address only on sites the person allowed, so no address means it is not there yet
const arrive = (tab, url, turns) => turns && setTimeout(async () => { const now = await chrome.tabs.get(tab).catch(() => null); if (now && !now.url && !now.pendingUrl && now.status !== 'loading') { chrome.tabs.update(tab, { url }).catch(() => {}); arrive(tab, url, turns - 1); } }, 2500);

// opens the next waiting job. Without a tab it is made ready in the background
async function openNext(now, tabId) {
  for (const job of [...now.jobs.filter((each) => !tired(now, each)), ...now.jobs.filter((each) => tired(now, each))]) {
    if (job.step !== 'waiting') continue;
    // at most 2 to one company in 30 days, with the ones that are open now
    if (await sentTo(job.company) + now.jobs.filter((each) => each !== job && each.step === 'open' && sameCompany(each.company, job.company)).length >= PER_COMPANY) { job.step = 'company-limit'; await store.remove(packed(job.id)); continue; }
    if (await wasSent(job.site)) { job.step = 'already'; await store.remove(packed(job.id)); continue; }
    try { job.tab = tabId || (await chrome.tabs.create({ windowId: now.window, url: 'about:blank', active: false })).id; } catch (_) { return null; }   // the window is gone
    chrome.tabs.update(job.tab, { autoDiscardable: false }).catch(() => {});
    job.step = 'open';
    await store.set({ [key(job.tab)]: job.id });
    await save(now);   // before the page loads: the page asks who it is
    await chrome.tabs.update(job.tab, { url: job.site.form });
    arrive(job.tab, job.site.form, 4);
    return job;
  }
  return null;
}
const count = (now) => ({ sent: now.jobs.filter((job) => job.step === 'sent').length, already: now.jobs.filter((job) => job.step === 'already').length, limit: now.jobs.filter((job) => job.step === 'company-limit').length,
  left: now.jobs.filter((job) => OPEN.test(job.step)).map(({ id, title, company }) => ({ id, title, company })) });

// where the person goes after this one: the job that is prepared. When none is left, the page lists the ones they put off
async function goOn(now, from, note = '') {
  const waits = () => now.jobs.filter((job) => job !== from && job.step === 'open' && !job.later).sort((a, b) => tired(now, a) - tired(now, b));
  if (waits()[0] && tired(now, waits()[0]) && now.jobs.some((job) => job.step === 'waiting' && !tired(now, job))) await openNext(now);
  const ready = waits(), to = ready[0];
  if (to) await chrome.tabs.update(to.tab, { active: true }).catch(() => {});
  if (to && note) to.note = note;   // for a page that is still loading
  if (to && note) chrome.tabs.sendMessage(to.tab, { type: 'lineup.note', text: note }).catch(() => {});   // said on the page the person sees now
  if (to && ready.length < 2) await openNext(now);
  await save(now);
  return { ok: true, next: to ? to.company : '', note, ...count(now) };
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
    // An address that names no job may still be a page of this application, as long as this tab never went to another job
    const at = siteOf(sender.url), same = !!at && (at.key === job.site.key || at.key === job.formKey);
    if (at && same === !!job.lost) { job.lost = !same; await save(now); }
    const here = same || !at && !job.lost && (!!job.moving || !!SITES.find((each) => each.id === job.site.id)?.inside?.(new URL(sender.url)));
    const about = { title: job.title, company: job.company, number: now.jobs.indexOf(job) + 1, of: now.jobs.length, step: job.step, here, note: job.note || '', form: job.formUrl || job.site.form, key: job.formKey || job.site.key };
    const packet = here && job.step === 'open' && await get(packed(job.id));
    if (!packet) return about;
    const auto = await load();
    return { ...about, packet: { ...packet, facts: auto.facts || {}, given: [...(packet.given || []), ...(auto.kept || []).filter((each) => !(packet.given || []).some((one) => one.ask.trim().toLowerCase() === each.ask.trim().toLowerCase()))] } };
  }),
  // "Next" of a form with several pages, pressed by us when nothing on this page is the person's, or by the person
  'lineup.page': (_, sender) => inTurn(async () => { const { now, job } = await mine(sender); if (!job || job.step !== 'open') return false; job.moving = true; await save(now); return true; }),
  // the job's own page says where its form is, under another number. Only from this job's page, and only to the same system and host
  'lineup.follow': (message, sender) => inTurn(async () => {
    const { now, job } = await mine(sender), to = siteOf(String(message.url || ''));
    if (!job || siteOf(sender.url)?.key !== job.site.key || to?.id !== job.site.id || to.host !== job.site.host || !to.key) return false;
    Object.assign(job, { formKey: to.key, formUrl: to.form });
    await save(now);
    await chrome.tabs.update(sender.tab.id, { url: message.url });
    return true;
  }),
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
    tally(now, job, true);
    // the receipt is read: keep its words, then the tab may go. The last page stays, it shows the end of the line
    const { lineupLog = [] } = await chrome.storage.local.get('lineupLog');
    await chrome.storage.local.set({ lineupLog: [...lineupLog, { id: job.id, title: job.title, company: job.company, system: job.site.id, by: job.by, at: Date.now(), page: new URL(sender.url).origin + new URL(sender.url).pathname, receipt: String(message.proof || '').slice(0, 600) }].slice(-200) });
    const said = await goOn(now, job), old = sender.tab.id;
    if (said.next) setTimeout(() => chrome.tabs.remove(old).catch(() => {}), 4000);
    return said;
  }),
  'lineup.later': (_, sender) => inTurn(async () => { const { now, job } = await mine(sender); if (!job) return { ok: false }; const first = !job.later; job.later = true; return goOn(now, job, first ? tally(now, job, false) : ''); }),
  // back to My jobs: the tab the line was started from, or a new one
  'lineup.home': (_, sender) => inTurn(async () => {
    const { now } = await mine(sender), home = now?.home || (await line())?.home;
    if (sender.tab?.windowId === undefined || sender.frameId !== 0) return false;
    try { const tab = await chrome.tabs.update(home, { active: true }); await chrome.windows.update(tab.windowId, { focused: true }); } catch (_) { await chrome.tabs.create({ url: 'https://www.atshack.com/account' }); }
    return true;
  }),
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
  chrome.scripting.executeScript({ target: { tabId }, files: engineFiles(job.site.id, 'proof', 'auto-submit', 'lineup-page') }).catch(() => {});
});
chrome.tabs.onRemoved.addListener((tabId, info) => inTurn(async () => {
  const now = await line(), id = await get(key(tabId)), job = now?.jobs.find((each) => each.id === id);
  if (!job) return;
  await store.remove([key(tabId), packed(job.id)]);
  if (OPEN.test(job.step)) { job.step = 'closed'; if (!job.later) tally(now, job, false); }
  if (!info.isWindowClosing) await openNext(now);
  else for (const each of now.jobs) if (each.step === 'waiting') { each.step = 'closed'; await store.remove(packed(each.id)); }
  await save(now);
}));
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'lineup') inTurn(async () => { if (!(await line())) await clear(); else await chrome.alarms.create('lineup', { delayInMinutes: 60 }); }); });
