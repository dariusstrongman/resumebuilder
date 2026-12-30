// JazzHR: the form stands under the job text, one page of plain HTML, no account. Every form we saw ends in a "Human Check" (reCAPTCHA),
// so the person always sends it. The only terms we found are for employers (jazzhr.com/terms-of-service, read December 30, 2026): nothing about automatic sending.
(globalThis.applySites ||= {}).jazzhr = {
  id: 'jazzhr', name: 'JazzHR',
  origins: ['https://*.applytojob.com/*'],
  host: /^(?!(?:www|app|info)\.)[\w-]+\.applytojob\.com$/,
  autopilot: false,
  open: (url) => /^\/apply\/jobs\/details\/[A-Za-z0-9]{10}(?=\/|$)/.test(url.pathname) ? url.origin + '/apply/' + url.pathname.match(/details\/([A-Za-z0-9]{10})/)[1] : /^\/apply\/[A-Za-z0-9]{10}(?=\/|$)/.test(url.pathname) ? url.origin + url.pathname.match(/^\/apply\/[A-Za-z0-9]{10}(?:\/[^/]+)?/)[0] : '',
  key: (url) => url.pathname.match(/^\/apply\/(?:jobs\/details\/)?([A-Za-z0-9]{10})(?=\/|$)/)?.[1] || '',
  form: () => document.querySelector('form#form_submit_new_resume'),
  question: (el) => {
    const own = (part) => { if (!part) return ''; const copy = part.cloneNode(true); copy.querySelectorAll('select, input').forEach((each) => each.remove()); return copy.textContent.replace(/\s+/g, ' ').trim(); };
    const above = own(el.closest('.form-group')?.querySelector('.control-label'));
    if (el.type === 'file' || /^(radio|checkbox)$/.test(el.type)) return above || own(el.closest('.form-group')?.querySelector('.resumator-label')) || own(el.closest('label'));
    // one "Address" stands over four boxes. The other three only have a grey word inside
    if (el.closest('#resumator-address') && el.id !== 'resumator-address-value') return el.placeholder + (/\*$/.test(above) ? ' *' : '');
    return own(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || above;
  },
  fields: ({ el }) => ({ firstname: 'first', lastname: 'last', email: 'email', phone: 'phone', city: 'city', state: 'state', linkedin: 'linkedin', education: 'highest' })[el.id.replace(/^resumator-|-value$/g, '')],
  // "No answer" and the "Decline to answer" the page starts with are not answers. The number behind a choice says nothing: "0" can be a real one
  value: ({ el, kind }) => kind === 'select' && (/^resumator_no_selection|^$/.test(el.value) || /^[-\s]*(no answer|decline to answer)[-\s]*$/i.test(el.selectedOptions[0]?.textContent || '')) ? '' : undefined,
  // "College - Bachelor of Arts": the first word is theirs. A bachelor that can be three of their choices is left to the person
  fill: ({ el }, want, key, { put, oneLine }) => {
    if (el.id !== 'resumator-education-value') return undefined;
    const hits = [...el.options].filter((option) => want.test(oneLine(option.textContent).replace(/^college - /i, '')));
    if (hits.length !== 1) return false;
    put(el, hits[0].value);
    return el.value === hits[0].value;
  },
  // the box with the file starts out hidden behind "Attach resume". Show it, so the person sees which file is in it
  afterAttach: () => {
    document.getElementById('resumator-resume-upload-wrapper')?.classList.remove('none');
    const choice = document.getElementById('resumator-resume-options');
    if (choice) choice.style.display = 'none';
  },
  submit: (form) => form.querySelector('#resumator-submit-resume, #resumator-submit-resume-button'),
  done: (form) => !form.querySelector('.has-error, .dv_error') && [...form.querySelectorAll('.control-label')].filter((label) => label.querySelector('.asterisk')).every((label) => {
    const all = [...label.closest('.form-group').querySelectorAll('input:not([type="hidden"]), select, textarea')];
    const has = (el) => /^(radio|checkbox)$/.test(el.type) ? el.checked : el.type === 'file' ? el.files.length > 0 : el.tagName === 'SELECT' ? globalThis.applySites.jazzhr.value({ el, kind: 'select' }) !== '' : !!el.value.trim();
    return label.id === 'resumator-address-label' ? all.every(has) : all.some(has);
  }),
  // GUESS: the form is sent to its own address and we have not seen the answer page. It counts only with the form gone and clear words.
  received: () => {
    const text = document.body.innerText;
    return !document.querySelector('form#form_submit_new_resume') && /^\/apply\//.test(location.pathname) &&
      /thank(s| you) for (applying|your (application|interest|submission))|application (has been|was) (successfully )?(received|submitted)/i.test(text) &&
      !/no longer|not (accepting|available)|inactive|expired|closed|please correct|error/i.test(text) ? text : '';
  },
  stop: () => {
    const seen = (el) => !!el && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    if (/^just a moment/i.test(document.title) || document.querySelector('#challenge-form, iframe[src*="challenges.cloudflare.com"]')) return 'captcha';
    if (seen(document.querySelector('iframe[src*="/bframe"]'))) return 'captcha';
    if (document.querySelector('#resumator-recaptcha, .g-recaptcha') && !document.querySelector('[name="g-recaptcha-response"]')?.value) return 'captcha';   // the check above Submit is still open
    return seen(document.querySelector('input[type="password"]')) ? 'signin' : null;
  }
};
