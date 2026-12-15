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

export function takeCheckoutPreview(session) {
  try {
    const key = pendingPrefix + session;
    const data = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    return data && Date.now() - data.at < maxAge ? data : null;
  } catch (_) {
    return null;
  }
}

export function startWorkspaceCheckout(form, carried) {
  const button = form.querySelector('#submitBtn');
  const email = form.querySelector('#userEmail');
  const cover = form.querySelector('#coverLetter');
  const pages = form.querySelectorAll('[name="page_pref"]');
  for (const radio of pages) radio.checked = radio.value === (carried.pages === '2' ? '2' : '1');
  cover.checked = carried.mode !== 'cleanup' && !!carried.cover;
  window.refreshPriceLabel();
  if (carried.email) email.value = carried.email;

  // Keep the existing checkout form available for review or correction.
  form.addEventListener('submit', async (event) => {
    if (window.resumeMode !== 'paste') return;
    const resume = form.querySelector('#resumeText').value.trim();
    const cleanup = window.getResumeMode() === 'cleanup';
    if (window.getResumeMode() !== carried.mode) window.ATSAnalytics?.toolStart(window.getResumeMode());
    const job = cleanup ? '' : form.querySelector('#jobText').value.trim();
    const postingText = job.replace(/https?:\/\/\S+/g, '').trim();
    const minResume = carried.inputMethod === 'upload' && resume === carried.resumeText ? 50 : 100;
    if (resume.length < minResume || resume.length > window.MAX_RESUME_CHARS ||
        (!cleanup && postingText.length < 50) || job.length > window.MAX_JOB_CHARS) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (button.disabled || window.promoChecking) return;
    window.showTailorError(form, '');
    if (!window.ATSEmail.validateField(email)) return;
    const body = buildTailorBody({
      resume, job, cover: !cleanup && cover.checked,
      pages: form.querySelector('[name="page_pref"]:checked')?.value,
      email: email.value, promo: window.getPromoCode()
    });
    button.disabled = true;
    form.setAttribute('aria-busy', 'true');
    const inputMethod = resume === carried.resumeText ? carried.inputMethod : 'paste';
    let progress;
    try {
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
        const paste = window.tailorErrorAllowsPaste(message) ? () => window.useTailorPaste() : null;
        if (progress) progress.fail(form, message, paste);
        else window.showTailorError(form, message, paste);
      }
    } catch (_) {
      const message = 'Could not complete your request. Please try again.';
      if (progress) progress.fail(form, message);
      else window.showTailorError(form, message);
    } finally {
      form.removeAttribute('aria-busy');
      button.disabled = false;
    }
  }, { capture: true });
  if (carried.email && window.ATSEmail.check(email.value).ok && !button.disabled) {
    const submitReady = () => { if (!button.disabled) form.requestSubmit(button); };
    if (document.querySelector('#navAuthLink[data-auth="in"]') && !window.RESUMEGO_USER_ID) {
      document.addEventListener('resumego:auth-ready', submitReady, { once: true });
    } else {
      submitReady();
    }
  }
}
