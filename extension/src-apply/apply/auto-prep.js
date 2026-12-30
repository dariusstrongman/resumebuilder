import { engineFiles, siteOf } from './sites.js';
import { active, inTurn, load, packetKey, PRIVATE, save, startRun, wasSent } from './auto-worker.js';

// "Today's questions": reads the forms of the day's jobs first, one after the other in a window that stays behind, and puts everything only the
// person can answer into one list, each question once. It writes nothing into a form and sends nothing.
const JOB_MS = 45000, DAY = 24 * 60 * 60 * 1000;
const now = () => Date.now();
const WHY = {
  'person-only': 'On this system you send the application yourself.', permission: 'Allow this site first.', slow: 'The page took too long to read.', signin: 'The page asks you to sign in.', code: 'The page asks for a code.',
  captcha: 'The page asks if you are a person.', 'closed-job': 'The job is closed.', duplicate: 'You already applied to this job.', 'no-form': 'We could not find the form on this page.', sign: 'The form has something only you can sign or agree to.', closed: 'Chrome was closed. Make the list again.'
};
const mark = (job, state, code, more = {}) => Object.assign(job, { state, code, why: WHY[code] || '', nonce: '' }, more);
const flat = (text) => String(text ?? '').normalize('NFKC').replace(/[\u2018\u2019`]/g, "'").replace(/\s*[*\u2731]\s*$/, '').replace(/\s+/g, ' ').trim().toLowerCase();
// The same question: the same words and the same choices. Never "about the same"
export const keyOf = (ask) => [flat(ask.ask), ask.kind, (ask.options || []).map(flat).join('|')].join('\n');

// lineup: the person will be on every page anyway. So Autopilot may be off, every system counts, and a job with a signature still brings its questions
export const prepare = (packets, lineup = false) => inTurn(async () => {
  const auto = await load();
  if (!auto.on && !lineup) return { ok: false, reason: 'off' };
  if (active(auto) || auto.run?.state === 'running' || auto.prep?.jobs.some((job) => /^(waiting|reading)$/.test(job.state))) return { ok: false, reason: 'busy' };
  const jobs = [];
  for (const packet of packets) {
    const site = siteOf(packet.url), job = { id: packet.id, title: packet.title, company: packet.company, site, state: 'waiting', asks: [] };
    if (!site.autopilot && !lineup) mark(job, 'needs you', 'person-only');
    else if (!(await chrome.permissions.contains({ origins: [site.origin] }))) mark(job, 'needs you', 'permission');
    else if (await wasSent(site)) mark(job, 'sent already', 'duplicate');
    else await chrome.storage.session.set({ [packetKey(packet.id)]: packet });
    jobs.push(job);
  }
  auto.prep = { at: now(), jobs, answers: {}, lineup };
  if (jobs.some((job) => job.state === 'waiting')) {
    const window_ = await chrome.windows.create({ url: 'about:blank', type: 'normal', focused: false, width: 1200, height: 860 });
    Object.assign(auto.prep, { window: window_.id, tab: window_.tabs[0].id });
  }
  await save(auto);
  await chrome.alarms.create('auto-prep', { periodInMinutes: 0.5 });
  await step();
  return { ok: true, jobs: jobs.length };
});

async function step() {
  const auto = await load(), { prep } = auto;
  if (!prep) return;
  const busy = prep.jobs.find((job) => job.state === 'reading');
  if (busy) {
    if (now() - busy.from < JOB_MS) return;
    mark(busy, 'needs you', 'slow');
  }
  const job = prep.jobs.find((each) => each.state === 'waiting');
  if (!job) {
    const { window: shut } = prep;
    delete prep.window; delete prep.tab;
    await save(auto);
    if (shut) chrome.windows.remove(shut).catch(() => {});
    return chrome.alarms.clear('auto-prep');
  }
  Object.assign(job, { state: 'reading', from: now(), nonce: crypto.randomUUID() });
  await save(auto);
  try { await chrome.tabs.update(prep.tab, { url: job.site.form }); } catch (_) {   // the person closed the window
    const late = await load();
    for (const each of late.prep.jobs) if (/^(waiting|reading)$/.test(each.state)) mark(each, 'needs you', 'closed');
    delete late.prep.window; delete late.prep.tab;
    await save(late);
  }
}
chrome.tabs.onUpdated.addListener((tabId, info) => {
  if (info.status !== 'complete') return;
  inTurn(async () => {
    const { prep } = await load(), job = prep?.tab === tabId && prep.jobs.find((each) => each.state === 'reading');
    if (job) chrome.scripting.executeScript({ target: { tabId }, files: engineFiles(job.site.id, 'auto-read') }).catch(() => {});
  }).catch(() => {});
});
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === 'auto-prep') inTurn(step).catch(() => {}); });

const mine = async (sender, nonce) => {
  const auto = await load(), job = auto.prep?.jobs.find((each) => each.state === 'reading');
  return job && sender.tab?.id === auto.prep.tab && sender.frameId === 0 && new URL(sender.url).hostname === job.site.host && (nonce === undefined || nonce === job.nonce) ? { auto, job } : {};
};
export const readMessages = {
  'auto.read': (_, sender) => inTurn(async () => {
    const { auto, job } = await mine(sender);
    if (!job) return null;
    const { [packetKey(job.id)]: packet } = await chrome.storage.session.get(packetKey(job.id));
    if (!packet) return null;
    const { resume, letter, ...rest } = packet;   // the files are not needed to read a form
    return { nonce: job.nonce, packet: { ...rest, letter: !!letter, given: [...(packet.given || []), ...(auto.kept || [])], facts: auto.facts || {} } };
  }),
  'auto.asks': (message, sender) => inTurn(async () => {
    const { auto, job } = await mine(sender, message.nonce);
    if (!job) return null;
    const asks = (Array.isArray(message.asks) ? message.asks : []).slice(0, 60).map(({ ask, kind, options, max }) => ({ ask: String(ask).slice(0, 1000), kind, options: (options || []).slice(0, 80).map((each) => String(each).slice(0, 300)), max: max > 0 ? max : 0 }));
    if (message.code === 'sign' && auto.prep.lineup) mark(job, asks.length ? 'questions' : 'ready', '', { asks, person: true });
    else if (message.code) mark(job, 'needs you', message.code, { asks: [], says: String(message.says || '').slice(0, 300) });
    else mark(job, asks.length ? 'questions' : 'ready', '', { asks, more: !!message.more });
    if (message.says) job.why += ' ' + String(message.says).slice(0, 300);
    await save(auto);
    return true;
  }).then((good) => { if (good) setTimeout(() => inTurn(step).catch(() => {}), 1200); return good; })
};

const openAsks = (prep, job) => job.asks.filter((ask) => !prep.answers[keyOf(ask)]);
export async function questions() {
  const { prep } = await load();
  if (!prep) return { ok: true, reading: 0, jobs: [], questions: [] };
  if (prep.jobs.some((job) => /^(waiting|reading)$/.test(job.state))) inTurn(step).catch(() => {});
  const list = new Map();
  for (const job of prep.jobs) for (const ask of job.state === 'questions' ? openAsks(prep, job) : []) {
    const key = keyOf(ask);
    if (!list.has(key)) list.set(key, { key, ask: ask.ask, kind: ask.kind, options: ask.options, max: ask.max || undefined, private: PRIVATE.test(ask.ask), jobs: [] });
    list.get(key).jobs.push(job.id);
  }
  return {
    ok: true, reading: prep.jobs.filter((job) => /^(waiting|reading)$/.test(job.state)).length,
    jobs: prep.jobs.map((job) => ({ id: job.id, state: job.state === 'questions' && !openAsks(prep, job).length ? 'ready' : job.state, why: job.why || '', more: !!job.more, alone: job.state !== 'needs you' && !openAsks(prep, job).length && /^(ready|questions)$/.test(job.state) && !!job.site.autopilot && !job.person })),
    questions: [...list.values()].sort((a, b) => b.jobs.length - a.jobs.length)   // first what opens the most jobs
  };
}
// The answers stay here. "keep": for this very wording again, on another day too
export const answer = (list) => inTurn(async () => {
  const auto = await load(), { prep } = auto;
  if (!prep) return { ok: false, reason: 'old' };
  const known = new Map(prep.jobs.flatMap((job) => job.asks.map((ask) => [keyOf(ask), ask])));
  for (const each of Array.isArray(list) ? list.slice(0, 200) : []) {
    const ask = known.get(each?.key), text = String(each?.answer ?? '').trim().slice(0, 5000);
    if (!ask) continue;
    if (!text) { delete prep.answers[each.key]; continue; }
    if (ask.options.length && !ask.options.some((option) => flat(option) === flat(text))) continue;   // only one of the form's own choices
    prep.answers[each.key] = text;
    if (each.keep === true) auto.kept = [...(auto.kept || []).filter((one) => flat(one.ask) !== flat(ask.ask)), { ask: ask.ask, answer: text, at: now() }].slice(-300);
  }
  await save(auto);
  return { ok: true, left: (await questions()).questions.length };
});
// what the person answered beforehand for one job of the line
export async function answersFor(id) {
  const { prep } = await load(), job = now() - (prep?.at || 0) < DAY && prep.jobs.find((each) => each.id === id);
  return job ? job.asks.filter((ask) => prep.answers[keyOf(ask)]).map((ask) => ({ ask: ask.ask, answer: prep.answers[keyOf(ask)] })) : [];
}
export async function go(approvedAt) {
  const { prep } = await load();
  if (!prep || prep.lineup || now() - prep.at > DAY) return { ok: false, reason: 'old' };
  if (!(approvedAt > now() - DAY && approvedAt <= now() + 60000)) return { ok: false, reason: 'approval' };
  if (prep.jobs.some((job) => /^(waiting|reading)$/.test(job.state))) return { ok: false, reason: 'busy' };
  const ready = prep.jobs.filter((job) => job.state === 'ready' || job.state === 'questions' && !openAsks(prep, job).length);
  if (!ready.length) return { ok: false, reason: prep.jobs.some((job) => job.state === 'questions') ? 'questions' : 'nothing' };
  ready.sort((a, b) => a.asks.length - b.asks.length);   // the ones that can go alone first
  const kept = await chrome.storage.session.get(ready.map((job) => packetKey(job.id)));
  const jobs = ready.map((job) => { const packet = kept[packetKey(job.id)]; return packet && { ...packet, approvedAt, given: [...(packet.given || []), ...job.asks.map((ask) => ({ ask: ask.ask, answer: prep.answers[keyOf(ask)] }))] }; });
  if (jobs.some((job) => !job)) return { ok: false, reason: 'old' };
  const said = await startRun(jobs, 0);
  if (said.ok) await inTurn(async () => { const auto = await load(); auto.prep.jobs = auto.prep.jobs.filter((job) => !ready.some((each) => each.id === job.id)); if (!auto.prep.jobs.length) delete auto.prep; await save(auto); });
  return said;
}
