import { insideJob, sameJob, siteOf } from './sites.js';

// What one application may do, step by step, and how it can end. Plain decisions without Chrome in them: auto-worker.js (the extension) and
// apply-runner/ (our servers) both ask here, so a job ends the same way in both. Whoever asks writes the answer to disk before anything happens.
//   queued -> opening -> filling -> SUBMITTING -> sent | held | unconfirmed | needs | failed
export const STALL_MS = 60000;           // no sign of life from the page
export const CONFIRM_MS = 60000;         // how long a thank-you page may take
export const JOB_MS = 4 * 60000;         // a one-page form, from opening to the send button
export const PAGE_MS = 3 * 60000;        // more time for every further page
export const TRIES = 2, MOST_PAGES = 15;
const now = () => Date.now();

export const DONE = new Set(['sent', 'held', 'unconfirmed', 'needs', 'failed']);
export const STATE = { sent: 'sent', held: 'confirm with employer', unconfirmed: 'not confirmed', needs: 'needs you', failed: 'failed', queued: 'waiting' };

// ---- every way a job can end, in the person's words ----
export const WHY = {
  stopped: 'You stopped Autopilot before this one was sent.',
  takeover: 'You took over on this page.',
  slow: 'The page took too long. Please finish this one yourself.',
  stuck: 'The page did not work with us. Please finish this one yourself.',
  restarted: 'The page kept starting over.',
  closed: 'Chrome was closed. Start this one again from your job list.',
  lost: 'The page went somewhere else.',
  duplicate: 'You already applied to this job.',
  maybe: 'We may have sent this one already. Check your email. We will not send it again.',
  daily: 'Your limit for today is reached.',
  'company-limit': 'You applied to this company twice in the last 30 days.',
  'no-server': 'We could not check with {{SITE}}, so nothing was sent.',
  approval: 'The answers changed after you approved them.',
  old: 'You approved this one more than a day ago. Look at the answers again and start it once more.',
  off: 'Autopilot is switched off for this one.',
  held: 'We held this one back, because the last one on this system was not confirmed.',
  cut: 'Autopilot was cut off while this one was being sent. Check your email or the page. We will not send it again.',
  unseen: 'The page looks like it was sent, but we have not seen a real confirmation on this system before. Please check your email.',
  noproof: 'The page showed no confirmation. Check your email or the page. We will not send it again.'
};
// Private answers never leave the place they are kept: only the question goes, and that there is an answer
export const PRIVATE = /gender|\bsex\b|sexual|pronoun|transgender|lgbt|\brac(e|ial)\b|ethnic|hispanic|latin[oax]|veteran|military|disab|accommodat|health|medical|religio|\bage\b|birth|convict|criminal|felon|arrest|sponsor|visa|citizen|authori[sz]ed to work|eligible to work/i;
export const hash = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
// Chrome's storage puts the names in an object in its own order, so the order is fixed here
export const answersKey = (packet) => JSON.stringify([(packet.given || []).map(({ ask, answer }) => [ask, answer]), ...(packet.agreed?.length ? [packet.agreed] : []), packet.text, Object.entries(packet.profile || {}).sort(([a], [b]) => a < b ? -1 : 1)]);
export const approvalOf = async (packet, at) => ({ at, answers: await hash(answersKey(packet)), resume: await hash(packet.resume.base64) });

export function finish(job, step, code, more = {}) {
  Object.assign(job, { step, code, why: WHY[code] || '', endedAt: now(), nonce: '', ...more });
}
export const begin = (job) => Object.assign(job, { step: 'opening', tries: (job.tries || 0) + 1, nonce: crypto.randomUUID(), at: now(), startedAt: job.startedAt || now(), pages: 0, moving: false, resumeIn: false, fileAsked: false, earlier: [] });
// too long: the whole job, or no sign of life
export const tooSlow = (job) => now() - job.startedAt > JOB_MS + (job.pages || 0) * PAGE_MS;
export const jammed = (job) => now() - job.at > STALL_MS;

// Our script woke up on the page at this address. What may it do there?
export function arrive(job, link) {
  if (job.step === 'SUBMITTING') return { mode: 'confirm', until: job.clickedAt + CONFIRM_MS };
  const moving = job.moving;   // the next page of the same form
  // between two pages the address may name no job, but never another one
  const here = siteOf(link)?.key;
  if (moving ? here && here !== job.site.key : !sameJob(link, job.site)) return { mode: 'lost' };
  // a page that loads again while it was being filled in starts over from an empty form
  if (job.step === 'filling' && !moving) {
    if (job.tries >= TRIES) return { end: 'restarted' };
    Object.assign(job, { tries: job.tries + 1, pages: 0, resumeIn: false, fileAsked: false, earlier: [], nonce: crypto.randomUUID() });
  }
  Object.assign(job, { step: 'filling', at: now(), moving: false });
  return { mode: 'fill' };
}
// One page of several is filled in and read back. Its answers are kept, and only then may the page press "Next"
export function turnPage(job, message) {
  if (job.step !== 'filling' || (job.pages || 0) >= MOST_PAGES) return false;
  Object.assign(job, { pages: (job.pages || 0) + 1, moving: true, resumeIn: !!message.resumeIn, fileAsked: !!(job.fileAsked || message.fileAsked), at: now(), earlier: [...(job.earlier || []).slice(-400), ...message.plan] });
  return true;
}
// what the gate is asked with
export const question = async (job, packet, message, place, versions) => ({ v: 1, job: job.id, system: job.site.id, company: job.company, jobKey: job.site.key, place, url: job.site.form,
  plan: await hash(JSON.stringify([...(job.earlier || []), ...message.plan])), answers: await hash(answersKey(packet)), resume: await hash(packet.resume.base64), versions });
// The gate said yes. This has to be on disk before the page may press
export function submitting(job, message) {
  Object.assign(job, { step: 'SUBMITTING', clickedAt: now(), plan: [...(job.earlier || []), ...message.plan], files: message.files });
  delete job.earlier;
}
// The page says how it ended. null: that is not for it to say. note: it may have been sent, so it is written down as sent for good
export function ending(job, message, link) {
  const code = String(message.code || '').slice(0, 40);
  const more = { why: String(message.why || WHY[code] || '').slice(0, 400), asks: (message.asks || []).slice(0, 40) };
  const proved = { proof: message.proof, proofUrl: message.url };
  // before the click: needs or failed. After it: only proof makes it sent, and only the site's own clear refusal makes it "needs you"
  if (job.step !== 'SUBMITTING') {
    // "Next" was the send button. With the receipt of this job it is sent, without one nobody knows: either way never again
    // nobody has seen this system's real receipt yet: then it is "not confirmed" here too, and also never again
    if (job.pages && message.end === 'sent' && message.proof && siteOf(link)?.key === job.site.key && job.site.receipt === 'guess') return { step: 'unconfirmed', code: 'unseen', note: true, more: { ...proved, plan: job.earlier } };
    if (job.pages && message.end === 'sent' && message.proof && siteOf(link)?.key === job.site.key) return { step: 'sent', code: 'early', note: true, more: { ...more, why: '', plan: job.earlier, ...proved } };
    const note = !!job.pages && code === 'gone';
    return /^(needs|failed)$/.test(message.end) ? { step: message.end, code, more, note } : { note };
  }
  if (message.end === 'sent' || message.end === 'held') {
    if (!message.proof || !sameJob(link, job.site) && !insideJob(link, job.site) && !message.sameForm) return null;   // the receipt of another job
    // nobody has seen this system's real receipt yet: what it says is kept, but it does not count as proof
    if (message.end === 'sent' && job.site.receipt === 'guess') return { step: 'unconfirmed', code: 'unseen', more: proved };
    return { step: message.end, code: message.end === 'held' ? 'employer' : '', more: { ...more, ...proved } };
  }
  if (message.end === 'refused' || message.end === 'notpressed') return { step: 'needs', code, more: { ...more, pressed: message.end === 'refused' } };
  if (message.end === 'unconfirmed') return { step: 'unconfirmed', code: 'noproof' };
  return null;
}
