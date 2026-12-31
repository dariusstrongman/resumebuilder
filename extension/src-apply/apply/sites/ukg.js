// UKG Pro Recruiting (UltiPro): one long page behind an account of its own per employer. The person signs in or up, then we go on.
// Work history, schools and licenses are editors that open over the page: the person opens and saves them, we fill in the open one.
// Terms: ukg.com/terms-of-use forbids robots on UKG's sites (search result of 2026-12-30, the text is about ukg.com in general), so sending by itself stays off.
(() => {
  const words = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const PATH = /^\/([\w-]+)\/JobBoard\/([0-9a-f-]{36})\/Opportunity(?:Detail|Apply)\/?$/i;
  const id = (url) => [...url.searchParams].find(([name]) => /^opportunityid$/i.test(name))?.[1] || '';
  const MODAL = { 'edit-work-experience-modal': 'job', 'edit-education-modal': 'school', 'edit-license-modal': 'license' };
  const over = () => Object.keys(MODAL).map((name) => document.getElementById(name)).find((el) => el?.getClientRects().length && el.querySelector('ukg-input,input,textarea')) || null;
  const auto = (el) => el.closest('[data-automation]:not([data-automation^="ukg-date-input"])')?.dataset.automation || '';
  const PART = [[/^work-experience-job-title/, 'title'], [/^work-experience-organization-input/, 'company'], [/^work-experience-location-input/, 'place'], [/^work-experience-description/, 'duties'], [/^select-input-options-work-experience-from/, 'startMonth'], [/^work-experience-from-date-year/, 'startYear'], [/^select-input-options-work-experience-to/, 'endMonth'], [/^work-experience-to-date-year/, 'endYear'],
    [/^education-school-name-input/, 'name'], [/^education-degree-name-input/, 'degree'], [/^select-input-options-major/, 'field'], [/^education-to-date-year-input/, 'endYear'],
    [/^license-name-input/, 'name'], [/^license-number-input/, 'number'], [/^license-date-achieved-input/, 'issued'], [/^license-renewal-date-input/, 'expires']];
  const DAYS = { Monday: 'Mon', Tuesday: 'Tue', Wednesday: 'Wed', Thursday: 'Thu', Friday: 'Fri', Saturday: 'Sat', Sunday: 'Sun' };
  const WEEK = '[role="group"][aria-labelledby="AvailabilityDaysQuestion"]', HOURS = 'table[aria-labelledby="AvailabilityHoursQuestion"]';
  const CARD = { job: '[data-automation="work-card"],[data-automation="work-experience-card"]', school: '[data-automation="school-card"],[data-automation="education-card"]', license: '[data-automation="license-card"],[data-automation="licenses-card"]' };
  const list = () => MODAL[over()?.id], cards = () => [...document.querySelectorAll(CARD[list()] || 'none')].map(words);
  const page = () => document.querySelector('#OpportunityApply') || document.querySelector('.apply-form');
  const picked = (el) => { const now = el.getAttribute('value'); return now && now !== 'ukg-no-value' ? [...el.querySelectorAll('ukg-select-option')].find((option) => option.getAttribute('value') === now)?.getAttribute('label') || '' : ''; };

  (globalThis.applySites ||= {}).ukg = {
    id: 'ukg', name: 'UKG Pro Recruiting',
  origins: ['https://recruiting.ultipro.com/*', 'https://recruiting2.ultipro.com/*', 'https://recruiting.ultipro.ca/*', 'https://*.rec.pro.ukg.net/*'],
    host: /^(recruiting2?\.ultipro\.com|recruiting\.ultipro\.ca|[\w-]+\.rec\.pro\.ukg\.net)$/,
    open: (url) => { const hit = url.pathname.match(PATH); return hit && /^[0-9a-f-]{36}$/i.test(id(url)) ? `${url.origin}/${hit[1]}/JobBoard/${hit[2]}/OpportunityApply?opportunityId=${id(url)}` : ''; },
    key: (url) => PATH.test(url.pathname) ? id(url).toLowerCase() : '',
    inside: (url) => /\/OpportunityApply\/ApplicationSubmitted\/?$/i.test(url.pathname),   // its receipt names the application, not the job
    form: () => /\/OpportunityApply\/?$/i.test(location.pathname) && page()?.querySelector('[data-automation="btn-submit"]') ? over() || page() : null,
    step: () => over() ? `${over().id}/${cards().length}` : page() ? 'form' : '',   // an editor that opens is a new step, and so is the next one after "Save"
    submit: () => over() ? null : page()?.querySelector('[data-automation="btn-submit"]') || null,
    done: (box) => ![...box.querySelectorAll('input[required]:not([readonly]),select[required],textarea[required]')].some((el) => el.getClientRects().length && (el.type === 'radio' ? !box.querySelector(`input[name="${CSS.escape(el.name)}"]:checked`) : !el.value && !el.closest('.form-group')?.querySelector('[data-automation$="-decline-checkbox"]:checked'))) && !box.querySelector('.has-error,[data-automation="error-messages"]'),
    autopilot: false, stops: true,
    // the form is still there and names an answer it did not take. An unclear error ("Something went wrong") stays "not sure"
    refused: () => { const at = page()?.querySelector('[data-automation="btn-submit"]') && document.querySelector('[data-automation="error-messages"]'), said = at?.getClientRects().length ? words(at) : ''; return /\b(is|are) (required|invalid|not valid)\b|please (correct|enter|select|choose|provide|answer)/i.test(said) && !/went wrong|try again later|unexpected|unavailable|timed? ?out/i.test(said) ? said.slice(0, 200) : ''; },
    received: () => { const text = document.body.innerText; return /\/OpportunityApply\/ApplicationSubmitted\/?$/i.test(location.pathname) && /thank you! your application was submitted/i.test(text) && !document.querySelector('[data-automation="btn-submit"]') ? text : ''; },
    stop: () => {
      if (/\/(Account\/Login|AuthCode\/Register)/i.test(location.pathname) || document.querySelector('input[type="password"]')) return 'signin';
      if (document.querySelector('input[autocomplete="one-time-code"]')) return 'code';
      return [...document.querySelectorAll('.cf-turnstile iframe,iframe[src*="challenges.cloudflare.com"],iframe[src*="recaptcha/api2/bframe"]')].some((el) => el.offsetHeight > 40) ? 'captcha' : null;
    },

    question: (el) => {
      if (el.type === 'file') return /UploadFile/i.test(el.form?.getAttribute('action') || '') ? (document.querySelector('#Files [data-automation="file-name"]') ? 'Attached file' : 'Resume') : 'Fill in from a resume (not used)';
      if (el.matches('ukg-input,ukg-select,textarea') && over()?.contains(el)) return el.getAttribute('aria-label') || words(el.closest('ukg-input-field,[data-automation$="-field"]')?.querySelector('ukg-label,label'));
      if (el.closest('[data-automation="available-start-date-datepicker"]')) return 'When can you start?';
      if (el.matches(WEEK)) return words(document.getElementById('AvailabilityDaysQuestion'));
      if (el.matches(HOURS)) return words(document.getElementById('AvailabilityHoursQuestion'));
      if (/-decline-checkbox$/.test(el.dataset.automation || '')) return 'I decline to say (gender or ethnic origin)';
      return '';
    },
    controls: `ukg-input,ukg-select,${WEEK},${HOURS}`,
    skip: (el) => /^Referral/.test(el.id) && !el.getClientRects().length || globalThis.applyFill?.told && /-decline-checkbox$/.test(el.dataset?.automation || '') && !!el.closest('.form-group')?.querySelector('select') || !!el.parentElement?.closest('ukg-input,ukg-select') || !over()?.contains(el) && !!el.closest('[role="dialog"]') || el.dataset?.automation === 'select-document-checkbox' || el.type === 'file' && !/UploadFile/i.test(el.form?.getAttribute('action') || ''),
    isWeek: (item) => item.el.matches(WEEK),
    required: (item) => item.kind === 'file' ? true : item.el.matches('ukg-input,ukg-select') && over() ? /^(title|company|name|degree)$/.test(PART.find(([pattern]) => pattern.test(auto(item.el)))?.[1] || '') && !/^license-number/.test(auto(item.el)) : item.el.getAttribute('required') !== null || !!item.el.closest('.form-group')?.querySelector('.control-label.required'),
    fields: (item) => over() || /^Referral/.test(item.name) ? 'none' : { Phone: 'phone', SecondaryPhone: 'none', Country: 'country', AddressLine1: 'street', AddressLine2: 'street2', City: 'city', State: 'state', PostalCode: 'zip', MiddleName: 'middle', FirstName: 'first', FamilyName: 'last' }[item.name],
    row: (item) => {
      if (!over()?.contains(item.el)) return null;
      const part = PART.find(([pattern]) => pattern.test(auto(item.el)))?.[1] || '';
      return { list: list(), at: cards().length, part: list() === 'school' && part === 'endYear' ? 'endYearNotHigh' : part };   // UKG wants a high school's end only while one still goes there
    },
    rows: () => [...cards().map((card) => list() === 'job' ? { title: card.slice(0, card.lastIndexOf(', ')), company: card.slice(card.lastIndexOf(', ') + 2) } : list() === 'license' ? { name: card.replace(/\s*#.*$/, ''), number: card.match(/#(.+)$/)?.[1] || '' } : { name: card }), {}],
    options: 'ukg-select,ukg-select-option,.day-btn,input[type="radio"],[data-automation$="-decline-checkbox"]',
    isDay: (item) => item.el.matches('ukg-input') && item.el.getAttribute('type') === 'date',
    besides: ({ el }) => [words(el.closest('.form-group')?.querySelector('[data-automation$="-decline-checkbox"]')?.closest('label')?.querySelector('span'))].filter(Boolean),   // "I decline" stands beside the list as a box
    choices: ({ el }) => el.matches('ukg-select') ? [...el.querySelectorAll('ukg-select-option')].map((option) => option.getAttribute('label') || '') : [],
    value: (item) => {
      const { el } = item;
      if (item.kind === 'file') return words(document.querySelector('#Files [data-automation="file-name"] [id^="FileName"]') || document.querySelector('#Files [data-automation="file-name"]')) || undefined;
      if (el.matches('ukg-input')) return el.getAttribute('value') || '';   // what the component holds. The box inside can show more than that
      if (el.matches('ukg-select')) return picked(el);
      if (el.matches(WEEK)) return Object.keys(DAYS).filter((day) => [...el.querySelectorAll('.day-btn.selected')].some((each) => words(each) === DAYS[day])).join(', ');
      if (el.matches(HOURS)) return '';
      if (item.kind === 'select' && !el.value) return el.closest('.form-group')?.querySelector('[data-automation$="-decline-checkbox"]')?.checked ? 'I decline to say' : '';
      return /^NumericResponse/.test(el.id) ? el.value.replace(/,/g, '') : undefined;
    },
    fill: async (item, want, key, tools) => {
      const { el, all } = item, { press, put, until, wait } = tools;
      if (item.kind === 'choice') { if (el.type !== 'radio') return false; const hits = all.filter((each) => want.test(words(each.closest('label')))); if (hits.length !== 1) return false; press(hits[0]); await wait(40); return hits[0].checked; }
      if (el.matches('ukg-input')) {
        const boxes = [...el.querySelectorAll('input')];
        if (el.getAttribute('type') === 'date') { if (!want.when?.day || boxes.length !== 3) return false; const was = boxes.map((box) => box.value); [want.when.month, want.when.day, want.when.year].forEach((value, i) => put(boxes[i], String(value).padStart(2, '0'))); await wait(80); if (want.test(el.getAttribute('value') || '')) return true; boxes.forEach((box, i) => put(box, was[i])); return false; }
        if (boxes.length !== 1 || !want.text) return false;
        const was = boxes[0].value; put(boxes[0], want.text); await wait(80);
        if (want.test(el.getAttribute('value') || '')) return true;
        put(boxes[0], was);   // some of these boxes only take real keys. Then it is the person's, and nothing half done stays behind
        return false;
      }
      if (el.matches('ukg-select')) {
        const hits = [...el.querySelectorAll('ukg-select-option')].filter((option) => want.test(option.getAttribute('label') || ''));
        if (hits.length !== 1) return false;
        if (!el.hasAttribute('open')) press(el); await wait(60); press(hits[0]); await wait(80);
        return want.test(picked(el));
      }
      if (el.matches(WEEK)) {
        if (!want.week) return false;
        for (const [day, short] of Object.entries(DAYS)) { const button = [...el.querySelectorAll('.day-btn')].find((each) => words(each) === short); if (button && button.classList.contains('selected') !== !!want.week[day]) { press(button); await wait(30); } }
        want.test = want.days;
        return true;
      }
      if (item.kind === 'own') return false;
      if (item.kind === 'select') {
        const none = el.closest('.form-group')?.querySelector('[data-automation$="-decline-checkbox"]');
        if (none && want.own && want.test(words(none.closest('label')?.querySelector('span')))) { if (!none.checked) press(none); await wait(40); return none.checked; }
        if (item.name !== 'Country') return undefined;
        const hits = [...el.options].filter((option) => option.value && want.test(option.textContent));
        if (hits.length !== 1) return false;
        put(el, hits[0].value);
        await until(() => { const state = document.getElementById('State'); return state?.getClientRects().length && state.options.length > 1; }, 4000);   // its states come a moment later
        return true;
      }
      return undefined;
    },
    afterAttach: async (area, { until, wait }) => { await until(() => document.querySelector('#Files [data-automation="file-name"]'), 12000); await wait(200); }
  };
})();
