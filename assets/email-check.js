(function () {
  // ONE_EMAIL_CHECK: apply the same address and typo rules wherever the site asks for an email.
  const domainCorrections = {
    'gmial': 'gmail.com', 'gmial.com': 'gmail.com', 'gmai': 'gmail.com', 'gmai.com': 'gmail.com',
    'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gamil.com': 'gmail.com',
    'yahoo.con': 'yahoo.com', 'yaho.com': 'yahoo.com',
    'hotmial': 'hotmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com',
    'outlok': 'outlook.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com',
    'iclod.com': 'icloud.com', 'icloud.con': 'icloud.com'
  };
  const fields = new WeakMap();

  function check(value) {
    if (!value.trim()) return { ok: false, message: 'Enter your email address.', suggestion: '' };
    if (value !== value.trim()) {
      return { ok: false, message: 'Remove spaces before or after your email address.', suggestion: '' };
    }
    const parts = /^([a-z\d.!#$%&'*+/=?^_`{|}~-]+)@([a-z\d.-]+)$/i.exec(value);
    if (parts) {
      const [, local, domain] = parts;
      if (/^\.|\.$|\.\./.test(local)) return { ok: false, message: 'Enter a valid email address.', suggestion: '' };
      const key = domain.toLowerCase();
      if (Object.hasOwn(domainCorrections, key)) {
        const suggestion = local + '@' + domainCorrections[key];
        return { ok: false, message: 'Did you mean ' + suggestion + '?', suggestion };
      }
      if (/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/i.test(domain)) {
        return { ok: true, message: '', suggestion: '' };
      }
    }
    return { ok: false, message: 'Enter a valid email address.', suggestion: '' };
  }

  function validateField(input, blankMessage) {
    // TRIM_EMAIL: a space at either end (a keyboard suggestion adds one, so does a paste) is dropped, never an error
    if (input.value !== input.value.trim()) input.value = input.value.trim();
    const result = check(input.value);
    if (!result.ok && blankMessage && !input.value.trim()) result.message = blankMessage;
    if (result.ok) {
      fields.get(input)?.clear();
      return true;
    }
    if (!fields.has(input)) {
      const feedback = document.createElement('div');
      feedback.className = 'email-feedback';
      feedback.id = input.id + '-error';
      const message = document.createElement('span');
      message.setAttribute('role', 'alert');
      const fix = document.createElement('button');
      fix.type = 'button';
      fix.textContent = 'Use this email';
      feedback.append(message, fix);
      input.after(feedback);

      function clear() {
        feedback.hidden = true;
        message.textContent = '';
        input.removeAttribute('aria-invalid');
        input.classList.remove('is-missing');
        const ids = (input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
        const remaining = ids.filter((id) => id !== feedback.id);
        if (remaining.length) input.setAttribute('aria-describedby', remaining.join(' '));
        else input.removeAttribute('aria-describedby');
      }
      input.addEventListener('input', clear);
      fix.addEventListener('click', () => {
        input.value = fix.dataset.suggestion;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.focus();
      });
      fields.set(input, { feedback, message, fix, clear });
    }
    const { feedback, message, fix } = fields.get(input);
    feedback.hidden = false;
    message.textContent = result.message;
    fix.hidden = !result.suggestion;
    fix.dataset.suggestion = result.suggestion;
    input.setAttribute('aria-invalid', 'true');
    const ids = new Set((input.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    ids.add(feedback.id);
    input.setAttribute('aria-describedby', [...ids].join(' '));
    input.classList.add('is-missing');   // the red outline of need.js, where the page has it
    input.focus();
    // the label above it and the words below it are on screen too, clear of the header and of a phone's bottom bar
    const at = input.getBoundingClientRect();
    if (at.top < 110 || at.bottom > innerHeight - 160) input.scrollIntoView({ block: 'center' });
    return false;
  }

  // COVER_CODE_EMAIL (12-16): a code run with a cover letter and no sign-in can outlast the page (late pickup), and
  // an email is then its only way back to the buyer, so that run asks for one before it starts. A run without a code
  // always needs one (checkout); a signed-in buyer keeps the dashboard. Every run start calls validateForRun
  // (scripts/test-cover-email.mjs fails any entry that skips it); the Tailor server refuses the same run (email_required).
  const LETTER_ASK = 'Where should we send your letter if you close this page?';
  const LETTER_BLANK = 'Enter your email so your cover letter reaches you if you close this page.';
  function runNeedsEmail(run) {
    return !run.code || (!!run.cover && !window.RESUMEGO_USER_ID);
  }
  function validateForRun(input, run) {
    if (!input.value.trim() && !runNeedsEmail(run)) { input.value = ''; return true; }
    return validateField(input, run.code && run.cover ? LETTER_BLANK : '');
  }
  // Show the ask above the field as soon as the run needs it (code applied, cover letter ticked, signed out).
  function syncLetterHint() {
    const input = document.getElementById('userEmail');
    const hint = document.getElementById('email-hint');
    const cover = document.getElementById('coverLetter');
    if (!input || !hint || !cover) return;
    if (!hint.dataset.plain) hint.dataset.plain = hint.textContent;
    const code = typeof window.getPromoCode === 'function' ? window.getPromoCode() : '';
    const ask = !!code && cover.checked && !window.RESUMEGO_USER_ID;
    hint.textContent = ask ? LETTER_ASK : hint.dataset.plain;
  }
  ['change', 'input', 'click', 'resumego:auth-ready', 'atshack:promo'].forEach((type) => document.addEventListener(type, () => setTimeout(syncLetterHint, 0)));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncLetterHint);
  else syncLetterHint();

  window.ATSEmail = { check, validateField, validateForRun, runNeedsEmail, LETTER_ASK };
})();
