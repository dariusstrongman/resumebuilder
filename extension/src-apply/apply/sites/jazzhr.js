// JazzHR: the form stands under the job text, one page of plain HTML, no account. Every form we saw ends in a "Human Check" (reCAPTCHA),
// so the person always sends it. The only terms we found are for employers (jazzhr.com/terms-of-service, read December 30, 2026): nothing about automatic sending.
// Steps, home-made lists and the error texts are guesses, tested on practice forms only (tests/apply/practice).
(() => {
  const words = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const seen = (el) => !!el && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const FORM = 'form#form_submit_new_resume', LIST = '[role="combobox"][aria-haspopup="listbox"]:not(input)', EMPTY = /^[-\s]*(no answer|decline to answer)[-\s]*$/i;
  const box = () => document.querySelector(FORM), send = (form) => form.querySelector('#resumator-submit-resume, #resumator-submit-resume-button');
  // a form in steps shows one part and has a "Next" or a "Back". Without one of these a hidden part stays what it is: something the person hears about
  const turn = (form, name) => [...form.querySelectorAll('a, button')].find((el) => name.test(words(el)) && seen(el)) || null;
  const last = (form) => { const button = send(form); return button && (seen(button) || !turn(form, NEXT)) ? button : null; };   // Submit, on the part that has it
  const NEXT = /^(next|continue|next step|save and continue)\W*$/i, BACK = /^\W*(back|previous|previous step)$/i;
  const steps = (form) => !!form && !!(turn(form, NEXT) || turn(form, BACK) || /\bstep \d+ of \d+\b/i.test(form.innerText.slice(0, 400)));
  const away = (el) => { for (let at = el.parentElement; at && !at.matches(FORM); at = at.parentElement) if (!/^resumator-resume/.test(at.id) && getComputedStyle(at).display === 'none') return true; return false; };
  const listed = (el) => { const now = words(el); return /^(select|choose|please (select|choose))\b|^[-\s.]*$/i.test(now) || EMPTY.test(now) ? '' : now; };

  (globalThis.applySites ||= {}).jazzhr = {
    id: 'jazzhr', name: 'JazzHR',
  origins: ['https://*.applytojob.com/*'],
    host: /^(?!(?:www|app|info)\.)[\w-]+\.applytojob\.com$/,
    autopilot: false, stops: true,
    open: (url) => /^\/apply\/jobs\/details\/[A-Za-z0-9]{10}(?=\/|$)/.test(url.pathname) ? url.origin + '/apply/' + url.pathname.match(/details\/([A-Za-z0-9]{10})/)[1] : /^\/apply\/[A-Za-z0-9]{10}(?=\/|$)/.test(url.pathname) ? url.origin + url.pathname.match(/^\/apply\/[A-Za-z0-9]{10}(?:\/[^/]+)?/)[0] : '',
    key: (url) => url.pathname.match(/^\/apply\/(?:jobs\/details\/)?([A-Za-z0-9]{10})(?=\/|$)/)?.[1] || '',
    form: box,
    closed: () => !box() && /\b(job|position|opening)\b[^.!?]{0,40}\bno longer (available|accepting|open|active)|\b(job|position|opening) (has been|is) (closed|filled)|\bnot (currently )?accepting applications/i.test(document.body.innerText),
    question: (el) => {
      const own = (part) => { if (!part) return ''; const copy = part.cloneNode(true); copy.querySelectorAll('select, input').forEach((each) => each.remove()); return words(copy); };
      const above = own(el.closest('.form-group')?.querySelector('.control-label'));
      if (el.type === 'file' || /^(radio|checkbox)$/.test(el.type)) return above || own(el.closest('.form-group')?.querySelector('.resumator-label')) || own(el.closest('label'));
      // one "Address" stands over four boxes. The other three only have a grey word inside
      if (el.closest('#resumator-address') && el.id !== 'resumator-address-value') return el.placeholder + (/\*$/.test(above) ? ' *' : '');
      return own(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || above;
    },
    // each tick of one question has a name of its own. The hidden box above them holds them together
    set: (el) => el.id.match(/^(resumator-checkbox-\d+)-\d+$/)?.[1],
    fields: ({ el }) => ({ firstname: 'first', lastname: 'last', email: 'email', phone: 'phone', city: 'city', state: 'state', linkedin: 'linkedin', education: 'highest' })[el.id.replace(/^resumator-|-value$/g, '')],
    controls: LIST, options: LIST,
    skip: (el) => !!el.parentElement?.closest(LIST) || steps(box()) && away(el),
    // "No answer" and the "Decline to answer" the page starts with are not answers. The number behind a choice says nothing: "0" can be a real one
    none: (option) => option.value === 'resumator_no_selection' || EMPTY.test(option.textContent),
    value: ({ el, kind }) => kind === 'own' ? listed(el) : kind === 'select' && (/^resumator_no_selection|^$/.test(el.value) || EMPTY.test(el.selectedOptions[0]?.textContent || '')) ? '' : undefined,
    fill: async ({ el, kind }, want, key, { put, oneLine, press, until, wait }) => {
      if (kind === 'own') {   // a list the page drew itself: open it, take the one row that says it, or close it again
        const rows = () => [...document.querySelectorAll('[role="option"]')].filter((row) => row.getClientRects().length);
        if (!want.test || rows().length) return false;
        press(el);
        const hits = (await until(() => rows().length && rows(), 1500) || []).filter((row) => want.test(oneLine(row.textContent)));
        if (hits.length !== 1) { if (rows().length) press(el); return false; }
        press(hits[0]); await wait(60);
        return want.test(listed(el));
      }
      // "College - Bachelor of Arts": the first word is theirs. A bachelor that can be three of their choices is left to the person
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
    step: () => { const form = box(); return !form ? '' : steps(form) ? form.innerText.match(/\bstep \d+ of \d+\b/i)?.[0] || 'part ' + [...form.querySelectorAll('.control-label')].findIndex(seen) : 'form'; },
    onePage: true,   // nearly always. The panel may say that it found no form
    next: (form) => seen(send(form)) ? null : turn(form, NEXT),
    submit: (form) => last(form),
    done: (form) => !form.querySelector('.has-error, .dv_error') && [...form.querySelectorAll('.control-label')].filter((label) => label.querySelector('.asterisk') && (seen(label) || !steps(form))).every((label) => {
      const own = label.closest('.form-group').querySelector(LIST), all = [...label.closest('.form-group').querySelectorAll('input:not([type="hidden"]), select, textarea')];
      if (own) return !!listed(own);
      const has = (el) => /^(radio|checkbox)$/.test(el.type) ? el.checked : el.type === 'file' ? el.files.length > 0 : el.tagName === 'SELECT' ? globalThis.applySites.jazzhr.value({ el, kind: 'select' }) !== '' : !!el.value.trim();
      return label.id === 'resumator-address-label' ? all.every(has) : all.some(has);
    }),
    // The form is still there and says which answer it did not take: then nothing was sent. "Something went wrong" says no such thing and stays "not sure"
    refused: () => { const said = [...(box()?.querySelectorAll('.has-error, .dv_error') || [])].filter(seen).map(words).filter((text) => /\b(is|are) (required|invalid|not valid)\b|please (correct|enter|select|choose|provide|answer)/i.test(text) && !/went wrong|try again later|unexpected|unavailable|timed? ?out/i.test(text)); return said[0]?.slice(0, 200) || ''; },
    // GUESS: the form is sent to its own address and we have not seen the answer page. It counts only with the form gone and clear words.
    received: () => {
      const text = document.body.innerText;
      return !box() && /^\/apply\//.test(location.pathname) &&
        /thank(s| you) for (applying|your (application|interest|submission))|application (has been|was) (successfully )?(received|submitted)/i.test(text) &&
        !/no longer|not (accepting|available)|inactive|expired|closed|please correct|error/i.test(text) ? text : '';
    },
    stop: () => {
      if (/^just a moment/i.test(document.title) || document.querySelector('#challenge-form, iframe[src*="challenges.cloudflare.com"]')) return 'captcha';
      if (seen(document.querySelector('iframe[src*="/bframe"]'))) return 'captcha';
      // The check above Submit. A person's yes to it runs out after two minutes, so it comes last: when nothing else is open, and on the page that has Submit
      const form = box(), check = document.querySelector('#resumator-recaptcha, .g-recaptcha');
      if (check && !document.querySelector('[name="g-recaptcha-response"]')?.value && (!form || last(form) && globalThis.applySites.jazzhr.done(form))) return 'captcha';
      return seen(document.querySelector('input[type="password"]')) ? 'signin' : null;
    }
  };
})();
