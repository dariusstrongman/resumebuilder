// The last question before anything is sent. This is a LOCAL STAND-IN with the shape of the server call, so the real one can take its place:
//   claimSubmit({ v, job, system, company, jobKey, url, plan, answers, resume, versions }) -> { ok: true, token, expiresAt } or { ok: false, reason }
// The server decides in one database step, keeps the claim, and the key is system + job number. Reasons: off, system-off, company-off,
// stopped, daily, company-limit, duplicate, approval, version, no-server. When there is no clear yes, nothing is sent.
export const HARD_DAILY = 25, PER_COMPANY = 2, COMPANY_DAYS = 30, TOKEN_MS = 60000;
const DAY = 24 * 60 * 60 * 1000;
const flat = (text) => String(text).toLowerCase().replace(/\b(inc|llc|ltd|corp|co|company)\b\.?/g, '').replace(/[^\p{L}\p{N}]+/gu, '');

// A job is known by its system and number. The company's name is typed by people and differs from site to site, so it is no part of it.
// Only where every company has its own address (*.system.com) that address counts too, because their numbers can be the same
const keyOf = ({ system, jobKey, place = '' }) => [system, place, jobKey].join('|');
const parts = (each) => { const all = each.key.split('|'); return { system: all[0], jobKey: all.at(-1), place: each.v === 2 ? all[1] : '' }; };   // older claims hold the name there
const sameJob = (each, ask) => { const old = parts(each); return old.system === ask.system && old.jobKey === ask.jobKey && (each.v !== 2 || old.place === (ask.place || '')); };

export async function knownSent(ask) { const { gate = {} } = await chrome.storage.local.get('gate'); return (gate.claims || []).some((each) => sameJob(each, ask)); }

// how many went to this company in the last 30 days, by any way we know of
export async function sentTo(company) { const { gate = {} } = await chrome.storage.local.get('gate'); return (gate.claims || []).filter((each) => flat(each.company) === flat(company) && Date.now() - each.at < COMPANY_DAYS * DAY).length; }
export const sameCompany = (a, b) => flat(a) === flat(b);

// sent another way: by the person's own hand, or by a page that sent on "Next". From then on Autopilot leaves it alone
export async function noteSent(ask, by) {
  const { gate = {} } = await chrome.storage.local.get('gate');
  const { claims = [] } = gate;
  if (!claims.some((each) => sameJob(each, ask))) await chrome.storage.local.set({ gate: { ...gate, claims: [...claims, { v: 2, key: keyOf(ask), company: ask.company, at: Date.now(), token: '', by }] } });
}

// "Not yet": the person says that nothing went out by their hand
export async function dropNote(ask) {
  const { gate = {} } = await chrome.storage.local.get('gate');
  if (gate.claims) await chrome.storage.local.set({ gate: { ...gate, claims: gate.claims.filter((each) => each.by !== 'person' || !sameJob(each, ask)) } });
}

export async function claimSubmit(ask) {
  const { gate = {} } = await chrome.storage.local.get('gate');
  if (gate.down) throw new Error('no server');
  const { claims = [], switches = {}, limit = 10 } = gate;
  const no = (reason) => ({ ok: false, reason });
  if (switches.all === false) return no('off');
  if (switches.systems?.[ask.system] === false) return no('system-off');
  if ((switches.companies || []).some((name) => flat(name) === flat(ask.company))) return no('company-off');
  const { auto = {} } = await chrome.storage.local.get('auto');
  if (auto.run?.state !== 'running') return no('stopped');
  const job = auto.run.jobs.find((each) => each.id === ask.job);
  // the person approved these answers and this file for this job, and nothing else
  if (!job?.approved || job.approved.answers !== ask.answers || job.approved.resume !== ask.resume) return no('approval');
  const now = Date.now(), key = keyOf(ask);
  if (!(now - job.approved.at < DAY)) return no('old');   // a computer that slept for days
  if (claims.some((each) => sameJob(each, ask))) return no('duplicate');
  if (claims.filter((each) => flat(each.company) === flat(ask.company) && now - each.at < COMPANY_DAYS * DAY).length >= PER_COMPANY) return no('company-limit');
  const today = new Date().toDateString();
  if (claims.filter((each) => each.by !== 'person' && new Date(each.at).toDateString() === today).length >= Math.min(limit || 10, auto.run.limit || HARD_DAILY, HARD_DAILY)) return no('daily');
  const token = crypto.randomUUID();
  await chrome.storage.local.set({ gate: { ...gate, claims: [...claims, { v: 2, key, company: ask.company, at: now, token }] } });
  return { ok: true, token, expiresAt: now + TOKEN_MS };
}
