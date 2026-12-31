// CareerPlug: one page of plain HTML, no account. Every form ends in Google's reCAPTCHA, so the person always presses Submit.
// Terms for people who apply (careerplug.com/user-terms-of-service, read December 30, 2026): nothing about automatic sending.
(globalThis.applySites ||= {}).careerplug = {
  id: 'careerplug', name: 'CareerPlug',
  origins: ['https://*.careerplug.com/*'],
  host: /^(?!(?:www|support|adpsupport)\.)[\w-]+\.careerplug\.com$/,
  autopilot: false,
  open: (url) => /^\/jobs\/\d+/.test(url.pathname) ? url.origin + url.pathname.match(/^\/jobs\/\d+/)[0] + '/apps/new' : '',
  key: (url) => url.pathname.match(/^\/jobs\/(\d+)/)?.[1] || '',
  form: () => document.querySelector('form#new_app'),
  // the question stands above the box: over the two upload boxes, over a row of ticks, over the text message choice
  question: (el) => {
    const text = (part) => part ? part.textContent.replace(/\s+/g, ' ').trim() : '';
    if (el.type === 'file') return text(el.closest('fieldset')?.parentElement?.querySelector(':scope > label'));
    if (el.closest('.sms-messaging')) return text(el.closest('.sms-messaging').querySelector('legend'));
    if (/^(radio|checkbox)$/.test(el.type)) return text(el.closest('.input')?.querySelector('.form-label'));
    const star = /\*\s*$/.test(text(el.closest('fieldset.placeholder')?.querySelector('legend')));   // "Location *" stands for the whole address
    return star ? text(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) + ' *' : '';
  },
  fields: ({ el }) => ({ firstname: 'first', lastname: 'last', email: 'email', phone: 'phone', city: 'city', state: 'state', recent_title: 'titleLast', recent_employer: 'companyLast' })[el.id.replace('app_applicant_attributes_', '')],
  submit: (form) => form.querySelector('input[type="submit"][name="commit"], input[type="submit"], button[type="submit"]'),
  done: (form) => {
    const filled = (box) => {
      const all = [...box.querySelectorAll('input:not([type="hidden"]), select, textarea')];
      return all.some((el) => /^(radio|checkbox)$/.test(el.type) ? el.checked : el.type === 'file' ? el.files.length : el.value.trim());
    };
    const resume = form.querySelector('.resume-area');
    return !form.querySelector('.error, .has-error, .inline-errors') && [...form.querySelectorAll('.input.required')].every(filled) &&
      (!resume || !/\*\s*$/.test(resume.parentElement.querySelector('label').textContent) || filled(resume));
  },
  // GUESS: we have not seen the page after a send. It counts only with the form gone, another address and clear words.
  // "One more form is needed" (their Application forms) is not finished, so it does not count.
  received: () => {
    const text = document.body.innerText;
    return !document.querySelector('form#new_app, form') && /\/apps\b/.test(location.pathname) && !/\/apps\/new\b/.test(location.pathname) &&
      /thank(s| you) for (applying|your application)|application (has been|was) (successfully )?(received|submitted)/i.test(text) &&
      !/additional (form|step|information)|not (yet )?(complete|finished|submitted)|incomplete|no longer|could ?n[o']t|error/i.test(text) ? text : '';
  },
  stop: () => {
    const seen = (el) => !!el && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    if (seen(document.querySelector('iframe[src*="/bframe"], iframe[src*="captcha-delivery"], #captcha-container'))) return 'captcha';
    if (seen(document.querySelector('input[autocomplete="one-time-code"]'))) return 'code';
    return seen(document.querySelector('input[type="password"]')) || /\/sign_in\b/.test(location.pathname) ? 'signin' : null;
  }
};
