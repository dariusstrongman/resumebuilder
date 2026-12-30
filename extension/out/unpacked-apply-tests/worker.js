import { SITES } from './shared/sites.js';

const TAILOR = 'https://www.atshack.com/tailor/';
const KEEP_MS = 10 * 60 * 1000;
const key = (tabId) => 'job:' + tabId;

// The saved resume is on this device only (storage.local never syncs) and only after a yes. Scripts on web pages can't read it:
// the Tailor page gets it from here, by asking.
chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
const RESUME_MIN = 100, RESUME_MAX = 50000;   // what the Tailor page takes

// One at a time: a Tailor tab that asks for its posting waits until the posting is stored.
let line = Promise.resolve();
function inTurn(work) {
  const run = line.then(work, work);
  line = run.catch(() => {});
  return run;
}

// Postings wait in memory only (storage.session): never on disk, gone when the browser closes.
async function dropOld() {
  const all = await chrome.storage.session.get(null);
  const old = Object.keys(all).filter((name) => name.startsWith('job:') && Date.now() - all[name].at >= KEEP_MS);
  if (old.length) await chrome.storage.session.remove(old);
}

async function keepFor(tabId, job) {
  await chrome.storage.session.set({ [key(tabId)]: { id: crypto.randomUUID(), at: Date.now(), ...job } });
  await chrome.alarms.create(key(tabId), { when: Date.now() + KEEP_MS });
}

async function waitingFor(tabId) {
  const entry = (await chrome.storage.session.get(key(tabId)))[key(tabId)];
  return entry && Date.now() - entry.at < KEEP_MS ? entry : null;
}

async function drop(tabId) {
  await chrome.storage.session.remove(key(tabId));
  await chrome.alarms.clear(key(tabId));
}

// An open Tailor tab keeps the resume that is already there, so it is used first, unless it is busy with an order or a question.
async function openTailorTab(from) {
  const tabs = (await chrome.tabs.query({ url: TAILOR + '*' }))
    .filter((tab) => tab.incognito === !!from?.incognito && tab.status === 'complete' && !tab.discarded)
    .sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  for (const tab of tabs) {
    if (await waitingFor(tab.id)) continue;
    const look = chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => !!document.querySelector('#go-job') && !document.querySelector('.tailor-progress, dialog[open]') &&
        !document.querySelector('tailor-note[data-asking]')
    }).then(([frame]) => frame?.result === true, () => false);
    if (await Promise.race([look, new Promise((done) => setTimeout(done, 700, false))])) return tab;
  }
  return null;
}

async function send(job, fromId, fresh) {
  await dropOld();
  const from = fromId ? await chrome.tabs.get(fromId).catch(() => null) : null;
  const open = fresh ? null : await openTailorTab(from);
  if (open) {
    await keepFor(open.id, job);
    await chrome.tabs.update(open.id, { active: true });
    await chrome.windows.update(open.windowId, { focused: true }).catch(() => {});
    // not awaited: that script asks for the posting, and the answer waits for this turn to end
    chrome.scripting.executeScript({ target: { tabId: open.id }, files: ['page/tailor.js'] }).catch(() => {});
    return;
  }
  const place = from ? { windowId: from.windowId, index: from.index + 1 } : {};
  const tab = await chrome.tabs.create({ url: TAILOR, active: true, ...place });
  await keepFor(tab.id, job);
}

async function openPopup(tab) {
  try {
    await chrome.action.openPopup({ windowId: tab.windowId });
  } catch (_) {   // the toolbar popup could not open, so the same page opens in a small window
    await chrome.windows.create({ url: 'popup/popup.html?tab=' + tab.id, type: 'popup', width: 400, height: 600 });
  }
}

const isTailor = (sender) => sender.tab && sender.frameId === 0 && (sender.url || '').startsWith(TAILOR);
const isOwnPage = (sender) => (sender.url || '').startsWith(chrome.runtime.getURL('popup/'));

const answers = {
  send: (message, sender) => isOwnPage(sender) && inTurn(() => send(message.job, message.from)).then(() => ({ ok: true })),
  claim: (_, sender) => isTailor(sender) && inTurn(() => waitingFor(sender.tab.id)),
  done: (message, sender) => isTailor(sender) && inTurn(async () => {
    if ((await waitingFor(sender.tab.id))?.id === message.id) await drop(sender.tab.id);
  }),
  // "Keep this one": what is on the page stays, and the new posting gets its own tab
  another: (message, sender) => isTailor(sender) && inTurn(async () => {
    const entry = await waitingFor(sender.tab.id);
    await drop(sender.tab.id);
    const { title, company, text } = entry?.id === message.id ? entry : message.job;
    await send({ title, company, text }, sender.tab.id, true);
  }),
  // a private window neither saves a resume nor shows a saved one
  resume: (_, sender) => isTailor(sender) && !sender.tab.incognito && chrome.storage.local.get(['remember', 'resume']),
  keep: (message, sender) => {
    const text = String(message.text || '').trim();
    if (!isTailor(sender) || sender.tab.incognito || text.length < RESUME_MIN || text.length > RESUME_MAX) return false;
    return chrome.storage.local.set({ remember: true, resume: { text, name: String(message.name || '').slice(0, 120), at: Date.now() } }).then(() => ({ ok: true }));
  },
  never: (_, sender) => isTailor(sender) && chrome.storage.local.set({ remember: false }).then(() => ({ ok: true })),
  forget: (_, sender) => isTailor(sender) && chrome.storage.local.remove(['remember', 'resume']).then(() => ({ ok: true })),
  open: (_, sender) => sender.tab && openPopup(sender.tab),
  hide: (_, sender) => {
    const site = SITES.find((each) => sender.tab && each.host.test(new URL(sender.url).hostname));
    return site && chrome.permissions.remove({ origins: [site.origin] });
  }
};

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const answer = sender.id === chrome.runtime.id && Object.hasOwn(answers, message?.type) && answers[message.type](message, sender);
  if (!answer) return false;
  Promise.resolve(answer).then((value) => reply(value ?? null), (error) => reply({ error: String(error?.message || error) }));
  return true;
});

chrome.alarms.onAlarm.addListener(() => inTurn(dropOld));
chrome.tabs.onRemoved.addListener((tabId) => inTurn(() => drop(tabId)));

// The on-page button runs exactly where the person allowed it, nowhere else. Chrome's own permission list is the only setting.
async function syncButtons() {
  const { origins = [] } = await chrome.permissions.getAll();
  const wanted = SITES.filter((site) => origins.includes(site.origin));
  const current = new Set((await chrome.scripting.getRegisteredContentScripts()).map((script) => script.id));
  const gone = [...current].filter((id) => !wanted.some((site) => site.id === id));
  if (gone.length) await chrome.scripting.unregisterContentScripts({ ids: gone });
  const add = wanted.filter((site) => !current.has(site.id));
  if (add.length) {
    await chrome.scripting.registerContentScripts(add.map((site) => ({
      id: site.id, matches: [site.origin], js: ['page/reader.js', 'page/button.js'], runAt: 'document_idle'
    })));
  }
  return wanted;
}

// Pages that were already open get the button too, also after an update.
async function showInOpenTabs(sites) {
  for (const site of sites) {
    for (const tab of await chrome.tabs.query({ url: site.origin })) {
      if (!tab.discarded) chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['page/reader.js', 'page/button.js'] }).catch(() => {});
    }
  }
}

chrome.runtime.onInstalled.addListener(() => inTurn(async () => showInOpenTabs(await syncButtons())));
chrome.runtime.onStartup.addListener(() => inTurn(syncButtons));
chrome.permissions.onRemoved.addListener(() => inTurn(syncButtons));
chrome.permissions.onAdded.addListener((added) => inTurn(async () => {
  const sites = await syncButtons();
  await showInOpenTabs(sites.filter((site) => added.origins?.includes(site.origin)));
}));

import './apply/worker.js';
