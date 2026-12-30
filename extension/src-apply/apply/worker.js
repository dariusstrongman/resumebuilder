import { engineFiles, SITES, siteOf } from './sites.js';
import './questions-data.js';
import { approveToday, notSentByHand, pageMessages, pick, sentByHand, sentOf, setAuto, startRun, status, stopRun } from './auto-worker.js';
import { begin, lineupInside, lineupOutside } from './lineup.js';
import { answer, answersFor, go, prepare, questions, readMessages } from './auto-prep.js';

// Applications the person started on our site. The dashboard hands one over, this opens the company's page and gives the details to our own
// script in that one tab. See HANDOVER-DASHBOARD.md.
const HOME = 'https://www.atshack.com';
const KEEP_MS = 2 * 60 * 60 * 1000;
const FILE_MAX = 5 * 1024 * 1024;
const TYPES = { 'application/pdf': /\.pdf$/i, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': /\.docx$/i };
const PROFILE = ['firstName', 'lastName', 'email', 'phone', 'city', 'state', 'country', 'street', 'zip', 'preferredName', 'linkedin', 'github', 'website'];
const key = (tabId) => 'apply:' + tabId;

let line = Promise.resolve();
const inTurn = (work) => { const run = line.then(work, work); line = run.catch(() => {}); return run; };

const words = (value, most, least = 1) => typeof value === 'string' && value.trim().length >= least && value.length <= most;
function file(value) {
  if (!value || typeof value !== 'object' || !words(value.name, 150) || !TYPES[value.type]?.test(value.name) || typeof value.base64 !== 'string') return null;
  if (!value.base64 || value.base64.length > FILE_MAX * 4 / 3 + 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value.base64)) return null;
  return { name: value.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-'), type: value.type, base64: value.base64 };
}

// the person's own answers for one job: [{ ask, answer }], word for word. Several choices come as a list
const answerOf = (value) => words(value, 5000) || Array.isArray(value) && value.length > 0 && value.length <= 40 && value.every((each) => words(each, 1000));
const givenOf = (list) => Array.isArray(list) && list.length <= 60 && list.every((each) => words(each?.ask, 2000) && answerOf(each?.answer)) ? list.map(({ ask, answer }) => ({ ask, answer })) : null;
// what they answered about this one company, only the choices we know
const aboutOf = (raw) => Object.fromEntries(applyQuestionData.PER_COMPANY.filter(({ id, options }) => options ? Object.hasOwn(options, raw?.[id]) : words(raw?.[id], 100)).map(({ id }) => [id, raw[id]]));
// what they confirmed on their account beyond the profile. Anything of another shape is dropped
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const pickWords = (raw, names) => Object.fromEntries(names.filter((name) => words(raw?.[name], 200)).map((name) => [name, raw[name].trim()]));
const rowsOf = (list, names) => Array.isArray(list) ? list.slice(0, 20).map((each) => pickWords(each, names)).filter((each) => each.name) : [];
function savedOf(raw) {
  const out = { ...pickWords(raw, ['middle', 'street', 'street2', 'zip']), ...(/^\d{4}-\d\d-\d\d$/.test(raw?.startDate) ? { startDate: raw.startDate } : {}) };
  out.licenses = rowsOf(raw?.licenses, ['name', 'short', 'number', 'state', 'issued', 'expires']);
  out.languages = rowsOf(raw?.languages, ['name']).map((each) => { const { fluent, levels } = raw.languages.find(({ name }) => name?.trim() === each.name); return { ...each, ...(typeof fluent === 'boolean' ? { fluent } : {}), levels: pickWords(levels, Object.keys(levels || {}).slice(0, 10)) }; });
  const week = DAYS.filter((day) => raw?.availability?.[day]).map((day) => { const { all, from, to } = raw.availability[day]; return [day, all === true ? { all } : { from, to }]; }).filter(([, day]) => day.all || words(day.from, 20) && words(day.to, 20));
  if (week.length) out.availability = Object.fromEntries(week);
  return out;
}
async function startAuto(message, sender) {
  const alone = message.standing === true;   // Autopilot started by itself: the approval is the one for the rules, checked in begin()
  const list = Array.isArray(message.applications) ? message.applications : [];
  if (!list.length || list.length > 25 || new Set(list.map((each) => each?.id)).size !== list.length) return { ok: false, reason: 'fields' };
  const jobs = [];
  for (const raw of list) {
    const packet = packetOf(raw);
    if (packet.reason) return { ok: false, reason: packet.reason, id: raw?.id };
    const given = givenOf(raw.answers || []);
    if (!given || !alone && !(raw.approvedAt > Date.now() - 86400000 && raw.approvedAt <= Date.now() + 60000)) return { ok: false, reason: 'approval', id: raw.id };
    jobs.push({ ...packet, given, approvedAt: raw.approvedAt, place: words(raw.place, 200) ? raw.place : '', match: raw.match });
  }
  return startRun(jobs, message.limit, alone ? sender.tab.id : 0);
}

function packetOf(raw) {
  if (!raw || typeof raw !== 'object' || !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(raw.id || '') || !words(raw.title, 200) || !words(raw.company, 200)) return { reason: 'fields' };
  if (!words(raw.url, 2000)) return { reason: 'link' };
  const resume = file(raw.resume);
  if (!resume || !words(raw.resumeText, 50000, 50)) return { reason: 'resume' };
  const site = siteOf(raw.url);
  if (!site) return { reason: /^https:/.test(raw.url) ? 'site' : 'link' };
  const profile = Object.fromEntries(PROFILE.filter((name) => words(raw.profile?.[name], 200)).map((name) => [name, raw.profile[name].trim()]));
  const given = givenOf(raw.answers || []);
  if (!given) return { reason: 'fields' };
  const about = aboutOf({ ...raw.here, ...raw.about });   // what is only true for this company. "here" is its older name
  return { given, about, here: about, saved: savedOf(raw.saved), id: raw.id, url: raw.url, site, title: raw.title.trim(), company: raw.company.trim(), resume, letter: file(raw.letter), text: raw.resumeText, profile, country: raw.country === 'US' ? 'US' : '' };
}
async function start(raw) {
  const packet = packetOf(raw);
  if (packet.reason) return { ok: false, reason: packet.reason };
  const { site } = packet;
  const entry = { ...packet, at: Date.now(), state: 'open' };
  if (await chrome.permissions.contains({ origins: [site.origin] })) {
    const opened = await open(entry);
    return opened ? { ok: true, id: entry.id, site: site.id, step: 'opened' } : { ok: false, reason: 'resume' };
  }
  // the first job on this system: say what happens, then ask Chrome. Chrome only shows that question after a click in our own window
  try { await chrome.storage.session.set({ 'apply:ask': entry }); } catch (_) { return { ok: false, reason: 'resume' }; }
  await chrome.windows.create({ url: 'apply/ask.html', type: 'popup', width: 460, height: 640 });
  return { ok: true, id: entry.id, site: site.id, step: 'ask' };
}

// "Line them up": up to 10 jobs in one window. The first time, and for every system that is new, our own window says what happens and asks Chrome
async function startLineup(message, sender) {
  const list = Array.isArray(message.applications) ? message.applications : [];
  if (!list.length || list.length > 10 || new Set(list.map((each) => each?.id)).size !== list.length) return { ok: false, reason: 'fields' };
  const packets = [];
  for (const raw of list) {
    const packet = packetOf(raw), given = givenOf(raw?.answers || []);
    if (packet.reason || !given) return { ok: false, reason: packet.reason || 'fields', id: raw?.id };
    packets.push({ ...packet, given: [...given, ...await answersFor(packet.id)] });
  }
  const { lineupYes } = await chrome.storage.local.get('lineupYes');
  if (lineupYes && await chrome.permissions.contains({ origins: originsOf(packets) })) return begin(packets, sender.tab.id);
  try { await chrome.storage.session.set({ 'apply:ask': { lineup: packets, home: sender.tab.id, at: Date.now() } }); } catch (_) { return { ok: false, reason: 'size' }; }
  await chrome.windows.create({ url: 'apply/ask.html', type: 'popup', width: 460, height: 640 });
  return { ok: true, step: 'ask' };
}
const originsOf = (packets) => [...new Set(packets.map((packet) => packet.site.origin))];

async function open(entry) {
  const tab = await chrome.tabs.create({ url: 'about:blank', active: true });
  try {
    await chrome.storage.session.set({ [key(tab.id)]: entry });
  } catch (_) {   // the browser's memory for this is full: older applications make room once
    await dropOld(0);
    try { await chrome.storage.session.set({ [key(tab.id)]: entry }); } catch (_) { await chrome.tabs.remove(tab.id); return false; }
  }
  await chrome.alarms.create(key(tab.id), { delayInMinutes: KEEP_MS / 60000 });
  await chrome.tabs.update(tab.id, { url: entry.site.form });
  return true;
}

async function dropOld(most = KEEP_MS) {
  const kept = await chrome.storage.session.get(null);
  const old = Object.keys(kept).filter((name) => /^apply:/.test(name) && Date.now() - kept[name].at >= most);
  if (old.length) await chrome.storage.session.remove(old);
}
const entryOf = async (tabId) => { const entry = (await chrome.storage.session.get(key(tabId)))[key(tabId)]; return entry && Date.now() - entry.at < KEEP_MS ? entry : null; };
const change = async (tabId, more) => { const entry = await entryOf(tabId); if (entry) await chrome.storage.session.set({ [key(tabId)]: { ...entry, ...more } }); return !!entry; };

// ---- from our own site only. Chrome lets no other address in (externally_connectable), and this checks again ----
const outside = {
  'apply.hello': () => ({ ok: true, v: 1, sites: SITES.map((site) => site.id),
    // Phenom runs on the employers' own addresses, and we only know these
    phenomHosts: (SITES.find((site) => site.id === 'phenom')?.origins || []).map((origin) => new URL(origin.replace('*', '')).hostname) }),
  'apply.start': (message) => inTurn(() => start(message.application)),
  'apply.results': async () => ({ ok: true, results: (await chrome.storage.local.get('applySent')).applySent || [] }),
  'apply.saved': (message) => inTurn(async () => {
    const ids = Array.isArray(message.ids) ? message.ids : [];
    const { applySent = [] } = await chrome.storage.local.get('applySent');
    await chrome.storage.local.set({ applySent: applySent.filter((each) => !ids.includes(each.id)) });
    return { ok: true };
  }),
  'lineup.start': (message, sender) => inTurn(() => startLineup(message, sender)),
  ...lineupOutside,
  // ---- Autopilot: refused unless the person switched it on in our own page ----
  'auto.open': async () => { await chrome.tabs.create({ url: 'apply/auto.html' }); return { ok: true }; },
  'auto.prepare': (message) => {
    const list = Array.isArray(message.applications) ? message.applications : [], packets = list.map(packetOf), bad = packets.findIndex((each) => each.reason);
    if (!list.length || list.length > 25 || new Set(list.map((each) => each?.id)).size !== list.length) return { ok: false, reason: 'fields' };
    if (bad >= 0) return { ok: false, reason: packets[bad].reason, id: list[bad]?.id };
    const ready = packets.map((packet, i) => ({ ...packet, given: givenOf(list[i].answers || []) || [], place: words(list[i].place, 200) ? list[i].place : '', match: list[i].match }));
    if (message.lineup !== true) return prepare(ready);
    // the questions of the line, also on the first day: our window asks Chrome first, for the reading and for the line that comes after it
    return chrome.permissions.contains({ origins: originsOf(ready) }).then(async (good) => {
      if (good) return prepare(ready, true);
      if (ready.length > 10) return { ok: false, reason: 'fields' };
      try { await chrome.storage.session.set({ 'apply:ask': { lineup: ready, read: true, at: Date.now() } }); } catch (_) { return { ok: false, reason: 'size' }; }
      await chrome.windows.create({ url: 'apply/ask.html', type: 'popup', width: 460, height: 640 });
      return { ok: true, step: 'ask' };
    });
  },
  'auto.questions': () => questions(),
  'auto.answer': (message) => answer(message.answers),
  'auto.go': (message) => go(message.approvedAt),
  'auto.pick': (_, sender) => pick(sender.tab.id),
  'auto.start': (message, sender) => inTurn(() => startAuto(message, sender)),
  'auto.status': () => status(),
  'auto.stop': () => stopRun(),
  'auto.sent': (message) => sentOf(String(message.id || ''))
};
chrome.runtime.onMessageExternal.addListener((message, sender, reply) => {
  const url = URL.canParse(sender.url || '') ? new URL(sender.url) : null;
  const ours = sender.origin === HOME && url?.origin === HOME && /^\/account(\.html)?(\/|$)/.test(url.pathname) && sender.tab && sender.frameId === 0 && !sender.id;
  if (!ours || !Object.hasOwn(outside, message?.type)) return false;
  if (message.v !== 1) { reply({ ok: false, reason: 'version' }); return false; }
  Promise.resolve(outside[message.type](message, sender)).then(reply, () => reply({ ok: false, reason: 'fields' }));
  return true;
});

// ---- from our own window and our own script in the application tab ----
const fromTab = async (sender) => {
  if (!sender.tab || sender.frameId !== 0) return null;
  const entry = await entryOf(sender.tab.id);
  return entry && new URL(sender.url).hostname === entry.site.host ? entry : null;
};
const isAsk = (sender) => sender.url === chrome.runtime.getURL('apply/ask.html');
const inside = {
  ...pageMessages,
  ...lineupInside,
  // from our own page "Fill in jobs from links"
  'lineup.self': (message, sender) => sender.url === chrome.runtime.getURL('apply/start.html') && sender.tab ? inTurn(() => startLineup(message, sender)) : null,
  ...readMessages,
  'auto.halt': (_, sender) => sender.url === chrome.runtime.getURL('apply/auto.html') && stopRun(),
  'auto.today': async (message, sender) => {
    if (sender.url !== chrome.runtime.getURL('apply/today.html') || !sender.tab) return null;
    if (Array.isArray(message.go)) return approveToday(message.go, sender.tab);
    const { auto = {} } = await chrome.storage.local.get('auto');
    return auto.today || null;
  },
  'auto.set': (message, sender) => sender.url === chrome.runtime.getURL('apply/auto.html') && setAuto(message),
  'apply.ask': async (_, sender) => { if (!isAsk(sender)) return null; const { 'apply:ask': entry } = await chrome.storage.session.get('apply:ask'); if (entry?.lineup) return { count: entry.lineup.length, hosts: [...new Set(entry.lineup.map((packet) => packet.site.host))], origins: originsOf(entry.lineup) };
    return entry ? { title: entry.title, company: entry.company, site: entry.site, file: entry.resume.name, letter: entry.letter?.name || '' } : null; },
  'apply.answer': (message, sender) => isAsk(sender) && inTurn(async () => {
    const { 'apply:ask': entry } = await chrome.storage.session.get('apply:ask');
    await chrome.storage.session.remove('apply:ask');
    if (!entry) return { ok: false };
    if (entry.lineup) { if (message.plain || !(await chrome.permissions.contains({ origins: originsOf(entry.lineup) }))) return { ok: false }; await chrome.storage.local.set({ lineupYes: Date.now() }); return entry.read ? prepare(entry.lineup, true) : begin(entry.lineup, entry.home); }
    if (message.plain) { await chrome.tabs.create({ url: entry.site.form }); return { ok: true }; }   // "Just open the page"
    return { ok: await chrome.permissions.contains({ origins: [entry.site.origin] }) && await open(entry) };
  }),
  'apply.claim': async (_, sender) => {
    const entry = await fromTab(sender);
    if (!entry) return null;
    // An address that names no job may still be a page of this application (inside), as long as this tab never went to another job
    const at = siteOf(sender.url), same = !!at && (at.key === entry.site.key || at.key === entry.formKey);
    if (at && same === !!entry.lost) await change(sender.tab.id, { lost: !same });
    const here = same || !at && !entry.lost && !!SITES.find((each) => each.id === entry.site.id)?.inside?.(new URL(sender.url));
    const { title, company, state } = entry;
    const { auto = {} } = await chrome.storage.local.get('auto');
    // the details only go to the page of this very job
    return here && state !== 'pressed' ? { title, company, state, here, country: entry.country, answers: entry.given, facts: auto.facts || {}, about: entry.about, saved: entry.saved, text: entry.text, profile: entry.profile, resume: entry.resume, letter: entry.letter } : { title, company, state, here };
  },
  // The job's own page says where its form is, under another number (SmartRecruiters). Only from this job's page, and only to the same system and host
  'apply.follow': async (message, sender) => {
    const entry = await fromTab(sender), to = siteOf(String(message.url || ''));
    if (!entry || siteOf(sender.url)?.key !== entry.site.key || to?.id !== entry.site.id || to.host !== entry.site.host || !to.key || !await change(sender.tab.id, { formKey: to.key })) return false;
    await chrome.tabs.update(sender.tab.id, { url: message.url });
    return true;
  },
  // Submit was pressed by hand: until the person says "Not yet", Autopilot treats the job as sent
  'apply.pressed': async (_, sender) => { const entry = await fromTab(sender); if (!entry) return false; await sentByHand(entry); return change(sender.tab.id, { state: 'pressed' }); },
  'apply.notyet': async (_, sender) => { const entry = await fromTab(sender); if (!entry) return false; await notSentByHand(entry); return change(sender.tab.id, { state: 'open' }); },
  'apply.sent': (_, sender) => inTurn(async () => {
    const entry = await fromTab(sender);
    if (!entry) return { ok: false };
    const { applySent = [] } = await chrome.storage.local.get('applySent');
    await chrome.storage.local.set({ applySent: [...applySent.filter((each) => each.id !== entry.id), { id: entry.id, answer: 'sent', at: Date.now() }].slice(-200) });
    await chrome.storage.session.remove(key(sender.tab.id));
    await sentByHand(entry);
    return { ok: true };
  })
};
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || !Object.hasOwn(inside, message?.type)) return false;
  Promise.resolve(inside[message.type](message, sender)).then((value) => reply(value ?? null), () => reply(null));
  return true;
});

// Our script goes into a page only when that tab holds an application the person started, and only on that system.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== 'complete') return;
  const entry = await entryOf(tabId);
  if (!entry) return;
  chrome.scripting.executeScript({ target: { tabId }, files: engineFiles(entry.site.id, 'panel') }).catch(() => {});
});
chrome.tabs.onRemoved.addListener((tabId) => { chrome.storage.session.remove(key(tabId)); chrome.alarms.clear(key(tabId)); });
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name.startsWith('apply:')) dropOld(); });
