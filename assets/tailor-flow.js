const pendingPrefix = 'atshack:workspace:';
const maxAge = 2 * 60 * 60 * 1000;

export function buildTailorBody({ resume, job, cover, pages, email, promo }) {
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
  return body;
}

export async function requestTailoring(body) {
  const response = await fetch(window.WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  return response.ok ? result : { error: result?.error };
}

export function confirmCheckoutPrice(body) {
  const price = body.include_cover_letter ? '$1.50' : '$1.00';
  return confirm('This tailoring now costs ' + price + '. Continue to checkout?');
}

export function goToCheckout(url, body, inputMethod) {
  const checkout = new URL(url);
  const session = checkout.pathname.split('/').find((part) => /^cs_(live|test)_[A-Za-z0-9]+$/.test(part));
  if (session) {
    try {
      sessionStorage.setItem(pendingPrefix + session, JSON.stringify({
        resume: body.resume, job: body.job_posting, email: body.user_email, at: Date.now()
      }));
    } catch (_) {}
  }
  window.ATSAnalytics?.startTailorCheckout(url, body, inputMethod, 'workspace');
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
    if ((email.value || !promo) && !window.ATSEmail.validateField(email)) return;
    if (window.getResumeMode() !== window.ATSHandoffMode) window.ATSAnalytics?.toolStart(window.getResumeMode());
    const options = { job, cover: !cleanup && cover.checked, pages: form.querySelector('[name="page_pref"]:checked')?.value,
      email: email.value, promo };
    window.setTailorSubmitting(true);
    let progress;
    let resume;
    try {
      resume = inputMethod === 'upload' ? await window.readTailorUpload() : pasted;
      if (resume.length < 50) {
        window.showTailorError(form, 'We could not read enough text from your file.', () => window.useTailorPaste(resume));
        return;
      }
      const body = buildTailorBody({ ...options, resume: resume.slice(0, window.MAX_RESUME_CHARS) });
      if (body.promo_code || window.isProUnderCap()) {
        const { showWorkspaceProgress } = await import('./tailor-progress.js');
        progress = showWorkspaceProgress(body);
      }
      const result = await requestTailoring(body);
      if (result?.payment_url) {
        progress?.close();
        if ((progress || result.pro_cap_reached) && !confirmCheckoutPrice(body)) return;
        goToCheckout(result.payment_url, body, inputMethod);
      } else if (result?.resume_text) {
        if (!progress) {
          const { showWorkspaceProgress } = await import('./tailor-progress.js');
          progress = showWorkspaceProgress(body, false);
        }
        progress.done(result);
      } else {
        const message = window.errorText(result?.error, 'Could not start checkout. Please try again.');
        const paste = window.tailorErrorAllowsPaste(message) ? () => window.useTailorPaste(resume) : null;
        if (progress) progress.fail(form, message, paste);
        else window.showTailorError(form, message, paste);
      }
    } catch (error) {
      if (resume === undefined && inputMethod === 'upload') {
        window.showTailorError(form, 'We could not read your file.', () => window.useTailorPaste(error.resumeText));
        return;
      }
      const message = 'Could not complete your request. Please try again.';
      if (progress) progress.fail(form, message);
      else window.showTailorError(form, message);
    } finally {
      window.setTailorSubmitting(false);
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
