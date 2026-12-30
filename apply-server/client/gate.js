import { SERVER } from './server.js';

// Takes the place of extension/src-apply/apply/gate.js. Without a clear yes from our server, nothing is sent: no answer, a slow answer, a strange
// answer and an error are all "no". Nothing here ever asks twice for a permission.
export const HARD_DAILY = 25;
const CLAIM_MS = 6000, USE_MS = 4000, REPORT_MS = 10000, KEEP_MS = 29 * 24 * 60 * 60 * 1000, ALARM = 'apply-reports';

async function call(name, body, ms) {
  if (!SERVER.url || !SERVER.key) throw new Error('no server');
  const reply = await fetch(`${SERVER.url}/rest/v1/rpc/${name}`, {
    method: 'POST', headers: { 'content-type': 'application/json', apikey: SERVER.key }, body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms), credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer'
  });
  if (reply.status !== 200) throw new Error('server ' + reply.status);
  const said = await reply.json();
  if (typeof said?.ok !== 'boolean') throw new Error('strange answer');
  return said;
}

// ask: { runKey, job, url, answers, files, version, limit }. Throws when there is no answer: the caller treats that as "no-server"
export async function claimSubmit(ask) {
  const before = Date.now();   // the 60 seconds count from before we asked, on this computer's own clock. The server's time of day is never used
  const said = await call('apply_claim', { p_key: ask.runKey, p_job: ask.job, p_url: ask.url, p_answers: ask.answers, p_files: ask.files, p_version: ask.version, p_limit: ask.limit ?? null }, CLAIM_MS);
  if (!said.ok) return { ok: false, reason: String(said.reason || 'no-server') };
  if (!/^[0-9a-f]{64}$/.test(said.permit || '') || !(said.validMs > 0)) throw new Error('strange answer');
  return { ok: true, token: said.permit, expiresAt: before + Math.min(said.validMs, 60000) };
}
// The very last step, after SUBMITTING is on disk: uses the permission up. True is the only yes
export async function usePermit({ runKey, job, token }) {
  try { return (await call('apply_use', { p_key: runKey, p_job: job, p_permit: token }, USE_MS)).ok === true; } catch (_) { return false; }
}
export const haltRun = (runKey) => call('apply_halt', { p_key: runKey }, REPORT_MS).then((said) => said.ok, () => false);

// ---- results: on disk first, then sent, and sent again until the server has answered. Saying it twice does no harm ----
let line = Promise.resolve();
const inTurn = (work) => { const run = line.then(work, work); line = run.catch(() => {}); return run; };
const waiting = async () => (await chrome.storage.local.get('applyReports')).applyReports || [];
// result: { runKey, job, state, reason, proof, pressed }. state is one of HANDOVER-DASHBOARD.md's words: sent, confirm with employer, not confirmed, needs you, failed
export async function report(result) {
  const one = { id: crypto.randomUUID(), at: Date.now(), body: { p_key: result.runKey, p_job: result.job, p_state: result.state, p_reason: /^[a-z0-9-]{0,40}$/.test(result.reason || '') ? result.reason || '' : 'other', p_proof: result.proof ? String(result.proof).slice(0, 2000) : null, p_pressed: result.pressed ?? null } };
  await inTurn(async () => chrome.storage.local.set({ applyReports: [...await waiting(), one].slice(-500) }));
  return sendReports();
}
let sending = null;
export function sendReports() { return sending ||= sendAll().finally(() => { sending = null; }); }
async function sendAll() {
  for (;;) {
    const [first] = await inTurn(waiting);   // in order: "not confirmed" before the proof that came later
    if (!first) { await chrome.alarms.clear(ALARM); return true; }
    if (Date.now() - first.at < KEEP_MS) {
      try { await call('apply_result', first.body, REPORT_MS); } catch (_) { await chrome.alarms.create(ALARM, { delayInMinutes: 2, periodInMinutes: 5 }); return false; }
    }
    // any clear answer ends it, also a no: the same words will not get another answer tomorrow
    await inTurn(async () => chrome.storage.local.set({ applyReports: (await waiting()).filter((each) => each.id !== first.id) }));
  }
}
chrome.alarms.onAlarm.addListener((alarm) => { if (alarm.name === ALARM) sendReports(); });
chrome.runtime.onStartup.addListener(() => { sendReports(); });
