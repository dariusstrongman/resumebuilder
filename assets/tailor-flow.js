const pendingPrefix = 'atshack:workspace:';
const maxAge = 2 * 60 * 60 * 1000;

export function buildTailorBody({ resume, job, cover, pages, email, promo, jobId }) {
  const body = {
    resume,
    job_posting: job,
    include_cover_letter: cover,
    mode: 'tailor',
    amount: cover ? 150 : 100,
    page_pref: pages === '2' ? '2' : '1',
    user_email: email
  };
  if (window.RESUMEGO_USER_ID) body.user_id = window.RESUMEGO_USER_ID;
  if (promo) body.promo_code = promo;
  if (jobId && body.user_id) body.job_id = jobId;   // JOB_LINK: the saved job this order was started from; the server checks whose it is
  return body;
}

// LATE_PICKUP (12-16, every code and Pro order since 12-24): an order the server runs at once carries a one-time ticket made
// here, with or without a cover letter. A long resume alone can pass the 60 s gateway cut too: the server finishes, spends the
// credit and stores the answer under the ticket; this page then checks back (mode tailor_result) and shows it.
const LATE_AFTER_MS = 40000;
const LATE_POLL_MS = 6000;
const LATE_GIVE_UP_MS = 200000;
export const LATE_GIVE_UP_MESSAGE = 'We could not confirm whether your resume finished. Check your email and your dashboard in a few minutes before trying again. If nothing arrives and your credit count went down, email contact@atshack.com.';

function resultTicket() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// A request that never answers ends: 75 s for the order (the gateway cuts at 60 s), 20 s for each check-back.
const ORDER_TIMEOUT_MS = 75000;
const CHECK_TIMEOUT_MS = 20000;
const runKey = 'atshack:tailor:running';
function timeoutSignal(ms) {
  return typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined;
}
function markRun(on) {
  try { if (on) sessionStorage.setItem(runKey, String(Date.now())); else sessionStorage.removeItem(runKey); } catch (_) {}
}
// RELOAD_MID_RUN: an order that runs at once is only in memory; after a reload this says it may still be running.
export function pendingRunNote() {
  try {
    const at = Number(sessionStorage.getItem(runKey));
    if (at && Date.now() - at < 4 * 60 * 1000) {
      return 'Your last request may still be running. Check your email before you send it again, so a credit is not used twice.';
    }
    if (at) sessionStorage.removeItem(runKey);
  } catch (_) {}
  return '';
}

async function postTailor(body, timeoutMs = ORDER_TIMEOUT_MS) {
  const response = await fetch(window.WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: timeoutSignal(timeoutMs)
  });
  let result = null;
  try { result = await response.json(); } catch (_) { result = null; }
  return { response, result };
}

// ONE_ORDER (12-29): the last order of this tab, so a retry never makes a second one: while it is not known how it ended, the same order
// asks for that answer first. (The server also answers the same order sent again within 5 minutes with the first result.)
const orderKey = 'atshack:tailor:order';
// The code is no part of the order: the last one of a pack is gone when the page comes back, and it is still the same order (12-31).
function sumOf(body) {
  const text = [body.resume, body.job_posting, !!body.include_cover_letter, body.page_pref].join('\u0001');
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = (h * 33 ^ text.charCodeAt(i)) | 0;
  return text.length + '.' + (h >>> 0);
}
function readOrder() { try { return JSON.parse(sessionStorage.getItem(orderKey)); } catch (_) { return null; } }
function noteOrder(value) { try { sessionStorage.setItem(orderKey, JSON.stringify(value)); } catch (_) {} }
async function askOnce(ticket) {
  try {
    const { response, result } = await postTailor({ mode: 'tailor_result', result_ticket: ticket }, CHECK_TIMEOUT_MS);
    const answer = Array.isArray(result) ? result[0] : result;
    return response.ok && answer && !answer.pending ? answer : null;
  } catch (_) { return null; }
}
// the "Check again" button: one more minute of asking for an order that was never confirmed
export async function checkOrder(ticket) {
  const started = Date.now();
  do {
    const answer = await askOnce(ticket);
    if (answer) return answer.resume_text ? answer : { error: answer.error };
    await new Promise((resolve) => setTimeout(resolve, LATE_POLL_MS));
  } while (Date.now() - started < 60000);
  return { error: LATE_GIVE_UP_MESSAGE, ticket };
}

async function pickUpLate(ticket, started, lost = false) {
  try { return await waitForLate(ticket, started, lost); } finally { window.dispatchEvent(new CustomEvent('atshack:tailor-late-end')); }
}
async function waitForLate(ticket, started, lost) {
  window.dispatchEvent(new CustomEvent('atshack:tailor-late', { detail: { lost } }));
  while (Date.now() - started < LATE_GIVE_UP_MS) {
    await new Promise((resolve) => setTimeout(resolve, LATE_POLL_MS));
    try {
      const { response, result } = await postTailor({ mode: 'tailor_result', result_ticket: ticket }, CHECK_TIMEOUT_MS);
      const answer = Array.isArray(result) ? result[0] : result;
      if (response.ok && answer && !answer.pending) return answer.resume_text ? answer : { error: answer.error };
    } catch (_) { /* keep checking until the give-up time */ }
  }
  return { error: LATE_GIVE_UP_MESSAGE, ticket };
}

// GAP_REPORT: a Tailor order made with a code or Pro keeps its ticket, so the results page can ask for the gap report afterwards.
// The server's copy under the ticket goes away by itself after 30 minutes.
function keepGapTicket(result, body, ticket) {
  if (ticket && result?.resume_text && !result.ats_report && body.job_posting) result.gap = { ticket, job: body.job_posting };
  return result;
}

// SIGN_IN_PROOF (12-29): the server only trusts a verified sign-in, never the user id alone. Every order leaves through here, so no page can
// forget it: a signed-in order carries a fresh token, and one that can't get a token asks the person to sign in before anything is sent.
export const SIGN_IN_AGAIN = 'Please sign in again to use your account.';
async function signInToken() {
  try {
    const auth = window.__sb && window.__sb.auth;
    if (!auth) return '';
    let { data } = await auth.getSession();
    let session = data && data.session;
    if (!session || (session.expires_at && session.expires_at * 1000 < Date.now() + 60000)) {
      ({ data } = await auth.refreshSession());
      session = (data && data.session) || session;
    }
    return (session && session.access_token) || '';
  } catch (_) { return ''; }
}

export async function requestTailoring(order) {
  // CHOICE: the 10-pack bought with this order. Only when nothing covers it already; the server sets the price.
  if (!order.promo_code && window.ATSSell?.pick?.() === 'pack') Object.assign(order, { buy: 'pack', amount: 500 });
  let body = order;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw Object.assign(new Error('offline'), { sent: false });
  if (body.user_id && !body.access_token) {
    const token = await signInToken();
    if (!token) return { error: SIGN_IN_AGAIN };
    body = { ...body, access_token: token };
  }
  const started = Date.now();
  const key = sumOf(body), before = readOrder();
  // The same order again (a refresh, a second press) while it is not known how it ended. The server keeps an answer for 30 minutes.
  if (before?.open && before.key === key && started - before.at < 30 * 60 * 1000) {
    let answer = await askOnce(before.ticket);
    // REATTACH: it can still be running, so this page waits for that one instead of sending a second
    if (!answer && started - before.at < LATE_GIVE_UP_MS) {
      markRun(true);
      try { answer = await pickUpLate(before.ticket, before.at); } finally { markRun(false); }
      if (answer.error === LATE_GIVE_UP_MESSAGE) return answer;
    }
    if (answer) noteOrder({ ...before, open: false });
    if (answer?.resume_text) return keepGapTicket(answer, body, before.ticket);
    if (answer && started - before.at < LATE_GIVE_UP_MS) return { error: answer.error };
  }
  // RUNS_AT_ONCE: a code, a Pro plan, or a signed-in person whose plan could not be read. Every other order only asks for a checkout link.
  const runs = !!(body.promo_code || window.isProUnderCap?.() || (body.user_id && window.planUnknown?.()));
  const ticket = body.include_cover_letter || body.promo_code || body.user_id || body.access_token ? resultTicket() : null;
  const late = () => ticket && Date.now() - started >= LATE_AFTER_MS;
  if (ticket && runs) { markRun(true); noteOrder({ ticket, key, at: started, open: true }); }
  const settle = (answer) => { if (ticket && runs && !(answer?.error === LATE_GIVE_UP_MESSAGE)) noteOrder({ ticket, key, at: started, open: false }); return answer; };
  try {
    let sent;
    try {
      sent = await postTailor(ticket ? { ...body, result_ticket: ticket } : body);
    } catch (error) {
      // CHECKED_FIRST: a dropped line says nothing about an order the server runs at once (code, Pro): ask for the answer before saying anything.
      // A card order has only asked for its checkout link, so nothing ran and nothing was charged: say so now.
      if (ticket && runs) return settle(keepGapTicket(await pickUpLate(ticket, started, !late()), body, ticket));
      throw error;
    }
    const { response, result } = sent;
    keepGapTicket(result, body, ticket);
    if (runs && late() && (!result || response.status >= 500)) return settle(keepGapTicket(await pickUpLate(ticket, started), body, ticket));
    if (ticket && result && !result.gap) {
      // answered directly (result or error): drop the copy the server keeps under the ticket
      postTailor({ mode: 'tailor_result', result_ticket: ticket, discard: true }, CHECK_TIMEOUT_MS).catch(() => {});
    }
    if (!result) {
      // an error page from the server (502, 504...) is not a dropped connection: the two get different words
      if (response.status >= 500) throw Object.assign(new Error('server error'), { name: 'ServerError', status: response.status });
      throw new Error('network error');
    }
    return settle(response.ok ? result : { error: result?.error });
  } finally {
    if (ticket) markRun(false);
  }
}

export const CHECKOUT_CANCELED = 'Checkout canceled. Nothing was charged.';
export function confirmCheckoutPrice(body) {
  const price = body.buy === 'pack' ? '$5.00 (this resume and 9 more)' : body.include_cover_letter ? '$1.50' : '$1.00';
  return confirm('Your code or plan could not cover this order, so it costs ' + price + '. Continue to checkout?');
}

export function goToCheckout(url, body, inputMethod, source = 'workspace') {
  const checkout = new URL(url);
  const session = checkout.pathname.split('/').find((part) => /^cs_(live|test)_[A-Za-z0-9]+$/.test(part));
  if (session) {
    try {
      sessionStorage.setItem(pendingPrefix + session, JSON.stringify({
        resume: body.resume, job: body.job_posting, email: body.user_email, pages: body.page_pref, at: Date.now()
      }));
    } catch (_) {}
  }
  window.ATSAnalytics?.startTailorCheckout(url, body, inputMethod, source);
  location.assign(checkout.href);
}

export function getCheckoutPreview(session) {
  try {
    const data = JSON.parse(sessionStorage.getItem(pendingPrefix + session));
    return data && Date.now() - data.at < maxAge ? data : null;
  } catch (_) {
    return null;
  }
}

export function startWorkspaceCheckout(form, autoSubmit) {
  const button = form.querySelector('#submitBtn');
  const email = form.querySelector('#userEmail');
  const cover = form.querySelector('#coverLetter');
  const resumeField = form.querySelector('#resumeText');

  // Keep the existing checkout form available for review or correction.
  form.addEventListener('submit', async (event) => {
    const inputMethod = window.resumeMode;
    const pasted = resumeField.value.trim();
    const cleanup = window.getResumeMode() === 'cleanup';
    const job = cleanup ? '' : form.querySelector('#jobText').value.trim();
    if (window.needsTailorPosting() ||
        (inputMethod === 'paste' && (pasted.length < 100 || pasted.length > window.MAX_RESUME_CHARS)) ||
        (inputMethod === 'upload' && !window.uploadedResumeName) || job.length > window.MAX_JOB_CHARS) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (button.disabled || window.promoChecking) return;
    window.showTailorError(form, '');
    const promo = window.getPromoCode();
    if (!window.ATSEmail.validateForRun(email, { code: promo, cover: cover.checked })) return;
    if (window.getResumeMode() !== window.ATSHandoffMode) window.ATSAnalytics?.toolStart(window.getResumeMode());
    const options = { job, cover: cover.checked, pages: form.querySelector('[name="page_pref"]:checked')?.value,
      email: email.value, promo };
    window.setTailorSubmitting(true);
    if (!promo) await window.planAnswer?.();
    let progress;
    let resume;
    let leaving = false;
    try {
      resume = inputMethod === 'upload' ? await window.readTailorUpload() : pasted;
      if (resume.length < 50) {
        window.showTailorError(form, window.ATSReader ? window.ATSReader.error('scan') : 'We could not read enough text from your file.', () => window.useTailorPaste(resume));
        return;
      }
      // JOB_AD_ASK: a posting in the resume box (or the same text in both) is asked about before anything is sent or paid.
      const ask = await import('./job-ad-ask.js?v=20261222a').catch(() => null);
      const jobAd = !ask ? 'ok' : await ask.askAboutJobAd({ resume, job, before: () => window.setTailorSubmitting(false), after: () => window.setTailorSubmitting(true) });
      if (jobAd !== 'ok' && jobAd !== 'continue') {
        ask.applyOnTailorPage(jobAd, resume, job, form);
        return;
      }
      const body = buildTailorBody({ ...options, resume: resume.slice(0, window.MAX_RESUME_CHARS) });
      if (body.promo_code || window.isProUnderCap()) {
        const { showWorkspaceProgress } = await import('./tailor-progress.js?v=1231pack');
        progress = showWorkspaceProgress(body, true, { file: inputMethod === 'upload' ? window.uploadedFile : null });
      }
      const result = await requestTailoring(body);
      if (result?.payment_url) {
        progress?.close();
        if ((progress || result.pro_cap_reached) && !confirmCheckoutPrice(body)) {
          window.showTailorError(form, CHECKOUT_CANCELED);
          return;
        }
        // DOUBLE_CHECKOUT: the button stays off until the page really leaves (released after 20 s if the browser stayed)
        leaving = true;
        setTimeout(() => window.setTailorSubmitting(false), 20000);
        goToCheckout(result.payment_url, body, inputMethod);
      } else if (result?.resume_text) {
        if (!progress) {
          const { showWorkspaceProgress } = await import('./tailor-progress.js?v=1231pack');
          progress = showWorkspaceProgress(body, false);
        }
        progress.done(result);
      } else {
        const paste = window.tailorErrorAllowsPaste(result?.error) ? () => window.useTailorPaste(resume) : null;
        if (progress) progress.fail(form, result || {}, paste);
        else window.showTailorError(form, result || {}, paste);
      }
    } catch (error) {
      if (resume === undefined && inputMethod === 'upload') {
        window.showTailorError(form, window.ATSReader ? window.ATSReader.known(error) : error, () => window.useTailorPaste(error.resumeText));
        return;
      }
      if (progress) progress.fail(form, error);
      else window.showTailorError(form, error);
    } finally {
      if (!leaving) window.setTailorSubmitting(false);
    }
  }, { capture: true });
  if (autoSubmit && window.ATSEmail.check(email.value).ok && !button.disabled) {
    const submitReady = () => { if (!button.disabled) form.requestSubmit(button); };
    if (document.querySelector('#navAuthLink[data-auth="in"]') && !window.RESUMEGO_USER_ID) {
      document.addEventListener('resumego:auth-ready', submitReady, { once: true });
    } else {
      submitReady();
    }
  }
}
