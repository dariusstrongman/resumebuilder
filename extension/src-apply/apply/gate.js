// The last question before anything is sent. This is a LOCAL STAND-IN with the shape of the server call, so the real one can take its place:
//   claimSubmit({ v, job, system, company, jobKey, url, plan, answers, resume, versions }) -> { ok: true, token, expiresAt } or { ok: false, reason }
// The server decides in one database step, keeps the claim, and the key is system + company + job. Reasons: off, system-off, company-off,
// stopped, daily, company-limit, duplicate, approval, version, no-server. When there is no clear yes, nothing is sent.
export const HARD_DAILY = 25, PER_COMPANY = 2, COMPANY_DAYS = 30, TOKEN_MS = 60000;
const DAY = 24 * 60 * 60 * 1000;
const flat = (text) => String(text).toLowerCase().replace(/\b(inc|llc|ltd|corp|co|company)\b\.?/g, '').replace(/[^\p{L}\p{N}]+/gu, '');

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
  const now = Date.now(), key = [ask.system, flat(ask.company), ask.jobKey].join('|');
  if (claims.some((each) => each.key === key)) return no('duplicate');
  if (claims.filter((each) => flat(each.company) === flat(ask.company) && now - each.at < COMPANY_DAYS * DAY).length >= PER_COMPANY) return no('company-limit');
  const today = new Date().toDateString();
  if (claims.filter((each) => new Date(each.at).toDateString() === today).length >= Math.min(limit, HARD_DAILY)) return no('daily');
  const token = crypto.randomUUID();
  await chrome.storage.local.set({ gate: { ...gate, claims: [...claims, { key, company: ask.company, at: now, token }] } });
  return { ok: true, token, expiresAt: now + TOKEN_MS };
}
