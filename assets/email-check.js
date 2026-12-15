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
      const key = domain.toLowerCase();
      if (Object.hasOwn(domainCorrections, key)) {
        const suggestion = local + '@' + domainCorrections[key];
        return { ok: false, message: 'Did you mean ' + suggestion + '?', suggestion };
      }
      if (/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/i.test(domain)) {
        return { ok: true, message: '', suggestion: '' };
      }
    }
    return { ok: false, message: 'Enter an email address like you@example.com.', suggestion: '' };
  }

  function validateField(input) {
    const result = check(input.value);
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
    input.focus();
    return false;
  }

  window.ATSEmail = { check, validateField };
})();
