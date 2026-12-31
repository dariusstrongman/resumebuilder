// Dayforce (Ceridian): a guest form, no account. Built from the notes of atsfill only (MIT, see THIRD-PARTY.md): no real page was opened for this file.
// robots.txt of jobs.dayforcehcm.com carries a content notice (read 2026-12-30) and the page loads an invisible reCAPTCHA that may judge a send, so
// sending by itself stays off. What the page says after a send was never seen, so received() never says yes.
(() => {
  const ID = 'jobPostingApplication_', PATH = /^\/(?:([a-z]{2}(?:-[a-z]{2,4})?)\/)?([\w-]+)\/([\w-]+)\/jobs\/(\d+)(?:\/|$)/i;
  const words = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const visible = (el) => !!el && el.getClientRects().length > 0;
  const next = () => document.querySelector('[test-id="application-next-step"]');
  const dialog = () => [...document.querySelectorAll('.ant-modal-wrap,[role="dialog"]')].find((el) => visible(el) && el.querySelector('input,button'));
  const form = () => { const button = next(); return button && !dialog() ? button.closest('main') || document.querySelector('main') : null; };   // the privacy policy and the text message question are the person's
  const WEEK = ':has(> * > input[id$="workHoursAvailability_sunday_isChecked"])', DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const code = (item) => (item.el.matches?.('.ant-select') ? item.el.querySelector('input')?.id || '' : item.name).replace(ID, '');
  const shown = (el) => { const now = el.querySelector('.ant-select-selection-item'); return now ? now.getAttribute('title') || words(now) : ''; };
  const spot = (name) => { const hit = name.match(/^(workHistory|educationHistory)_(\d+)_(.+)$/); return hit && { list: hit[1] === 'workHistory' ? 'job' : 'school', at: +hit[2], name: hit[3] }; };
  const PARTS = { job: { companyName: 'company', jobTitle: 'title', effectiveStart: 'start', effectiveEnd: 'end', isCurrent: 'current', jobDuties: 'duties' }, school: { schoolName: 'name', major: 'field', graduated: 'graduated' } };
  const FIXED = { email: 'email', confirmEmail: 'emailAgain', firstName: 'first', middleName: 'middle', lastName: 'last', mobilePhone: 'phone', countryCode: 'country', stateCode: 'state', addressLine1: 'street', addressLine2: 'street2', city: 'city', postalCode: 'zip', linkedInUrl: 'linkedin' };
  const clock = (time) => { const hit = String(time).match(/^(\d\d?):(\d\d) (AM|PM)$/); return hit ? `${String(hit[1] % 12 + (hit[3] === 'PM' ? 12 : 0)).padStart(2, '0')}:${hit[2]}` : ''; };
  const spoken = (time) => { const [hour, minute] = time.split(':'); return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`; };
  const day = (name, part) => document.getElementById(`${ID}workHoursAvailability_${name.toLowerCase()}_${part}`);
  const week = () => DAYS.filter((name) => day(name, 'isChecked')?.checked).map((name) => `${name} ${day(name, 'start')?.value && day(name, 'end')?.value ? `${spoken(day(name, 'start').value)}-${spoken(day(name, 'end').value)}` : '?'}`).join('; ');

  (globalThis.applySites ||= {}).dayforce = {
    id: 'dayforce', name: 'Dayforce',
  origins: ['https://jobs.dayforcehcm.com/*'],
    host: /^jobs\.dayforcehcm\.com$/,
    open: (url) => { const hit = url.pathname.match(PATH); return hit ? `${url.origin}/${hit[1] || 'en-US'}/${hit[2]}/${hit[3]}/jobs/${hit[4]}/apply/manualApplication?applicationSource=Manual` : ''; },
    key: (url) => { const hit = url.pathname.match(PATH); return hit ? `${hit[2]}/${hit[3]}/${hit[4]}`.toLowerCase() : ''; },   // the number alone is not one employer's
    form,
    step: () => { if (!form()) return ''; const ids = [...document.querySelectorAll(`[id^="${ID}"]`)].map((el) => el.id), page = ids.find((id) => /_sections_\d+_/.test(id))?.match(/_sections_(\d+)_/)[1]; return [page ? 'questions ' + page : document.getElementById(ID + 'userAcknowledged') ? 'submit' : 'info', ...['workHistory', 'educationHistory'].map((name) => Math.max(-1, ...ids.map((id) => +(id.match(new RegExp(`_${name}_(\\d+)_`))?.[1] ?? -1))))].join('/'); },
    submit: () => /^submit$/i.test(words(next())) ? next() : null,   // one button for both: the last time it says Submit
    next: () => /^submit$/i.test(words(next())) || document.getElementById(ID + 'userAcknowledged') ? null : next(),
    done: (box) => !box.querySelector('.ant-form-item-explain-error,[id$="_help"]') && ![...box.querySelectorAll('.ant-form-item')].some((line) => visible(line) && line.querySelector('.ant-form-item-required') && !(line.querySelector('.ant-select') ? shown(line.querySelector('.ant-select')) : line.querySelector('input[type="radio"],input[type="checkbox"]') ? line.querySelector('input:checked') : line.querySelector('input,textarea')?.value)),
    autopilot: false,
    received: () => '',
    // its own marks for an answer it did not take. Only what stands beside a field or in a warning, never other text of the page
    refused: () => [...document.querySelectorAll('.ant-form-item-explain-error,.ant-alert-error,.ant-message-error,.ant-notification-notice-error')].filter((el) => visible(el) && words(el)).map(words).slice(0, 5).join(' '),
    stop: () => [...document.querySelectorAll('iframe[src*="recaptcha/api2/bframe"],iframe[src*="challenges.cloudflare.com"]')].some((el) => el.offsetHeight > 100 && getComputedStyle(el).visibility !== 'hidden') ? 'captcha' : document.querySelector('input[type="password"]') ? 'signin' : null,

    question: (el) => {
      if (el.id === ID + 'files_resume') return 'Resume';
      if (el.id === ID + 'files_coverLetter') return 'Cover letter';
      if (el.matches(WEEK)) return 'Availability';
      const own = el.matches('.ant-select') ? el.querySelector('input') : el;
      return own?.getAttribute('aria-label') || words(el.closest('.ant-form-item')?.querySelector('.ant-form-item-label label,label'));
    },
    controls: `.ant-select,${WEEK}`,
    skip: (el) => !!el.parentElement?.closest(`.ant-select,${WEEK}`) || !!el.closest('.ant-select-dropdown'),
    group: (el) => el.closest('.ant-checkbox-group')?.id || el.id,
    isWeek: (item) => item.el.matches(WEEK),
    required: (item) => !!item.el.closest('.ant-form-item')?.querySelector('.ant-form-item-required') || item.el.id === ID + 'userAcknowledged',
    fields: (item) => { const name = code(item); return spot(name) ? 'none' : /^rc_select/.test(name) ? 'phoneCode' : name.startsWith('personalInfo_') ? FIXED[name.slice(13)] || 'none' : undefined; },
    row: (item) => { const at = spot(code(item)); return at && { list: at.list, at: at.at, part: PARTS[at.list][at.name] || '' }; },
    rows: (list) => {   // only the open entry has boxes. The ones before it were saved, in the order they were opened
      const out = [];
      for (const el of document.querySelectorAll(`[id^="${ID}${list === 'job' ? 'workHistory' : 'educationHistory'}_"]`)) { const at = spot(el.id.replace(ID, '')), part = at && PARTS[at.list][at.name]; if (!at) continue; out[at.at] ||= {}; if (/^(title|company|name)$/.test(part || '')) out[at.at][part] = el.value; }
      return Array.from(out, (row) => row || {});
    },
    options: '.ant-select-selector,.ant-select-item-option,.ant-radio-group input,.ant-checkbox-group input,input[type="checkbox"]',
    value: (item) => item.el.matches('.ant-select') ? shown(item.el) : item.el.matches(WEEK) ? week() : item.kind === 'choice' ? item.el.closest('.ant-radio-group,.ant-checkbox-group') ? item.all.filter((el) => el.checked).map((el) => words(el.closest('label'))).join(', ') : item.el.checked ? 'Yes' : '' : undefined,
    // what a list offers: opened, read, closed again. A list that is longer than one screenful is not read, because the rest would be missing
    choices: async ({ el }, { press, until, wait }) => {
      const input = el.matches('.ant-select') && el.querySelector('input');
      if (!input || input.disabled || shown(el)) return [];
      const box = () => { const at = document.getElementById(input.id + '_list')?.closest('.ant-select-dropdown'); return at && visible(at) ? at : null; }, list = () => [...(box()?.querySelectorAll('.ant-select-item-option') || [])];
      press(el.querySelector('.ant-select-selector'));
      await until(() => list().length, 1500);
      const holder = box()?.querySelector('.rc-virtual-list-holder'), whole = !holder || holder.scrollHeight <= holder.clientHeight + 4, out = list().map((option) => option.getAttribute('title') || words(option));
      press(el.querySelector('.ant-select-selector')); document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); await wait(80);
      return whole && out.length <= 60 ? out : [];
    },
    fill: async (item, want, key, tools) => {
      const { el, all } = item, { press, put, until, wait, norm } = tools;
      if (item.kind === 'choice') {
        const words_ = (each) => words(each.closest('label'));
        if (!el.closest('.ant-radio-group,.ant-checkbox-group')) { if (!want.off && want.text !== 'Yes') return false; if (el.checked === !!want.off) press(el); await wait(40); return el.checked !== !!want.off; }
        // a saved yes or no comes with a test and no text. A list of answers comes as values, or as one text with commas
        const said = want.values?.length > 1 ? want.values : el.type !== 'radio' && /,/.test(want.text || '') && !all.some((each) => want.test?.(words_(each))) ? want.text.split(/\s*,\s*/) : null;
        const picks = said ? said.map((one) => all.filter((each) => norm(words_(each)) === norm(one))) : [all.filter((each) => want.test(words_(each)))];
        if (picks.length > 1 && el.type === 'radio') return false;
        if (picks.some((hits) => hits.length !== 1)) return false;
        for (const [each] of picks) { if (!each.checked) press(each); await wait(40); }
        return true;
      }
      if (el.matches(WEEK)) {
        const days = Object.entries(want.week || {});
        if (!days.length || days.some(([, time]) => !clock(time.from) || !clock(time.to))) return false;   // this grid has no "all day"
        for (const [name, time] of days) { if (!day(name, 'isChecked')) return false; if (!day(name, 'isChecked').checked) press(day(name, 'isChecked')); await until(() => day(name, 'end'), 1500); if (!day(name, 'end')) break; put(day(name, 'start'), clock(time.from)); put(day(name, 'end'), clock(time.to)); await wait(30); }
        if (want.test(week())) return true;
        for (const name of DAYS) if (day(name, 'isChecked')?.checked) press(day(name, 'isChecked'));   // half a week is a wrong week
        return false;
      }
      if (el.matches('.ant-select')) {
        const input = el.querySelector('input'), country = input.id.endsWith('_countryCode');
        await until(() => !input.disabled, 3000);
        if (input.disabled) return false;
        const list = () => { const box = document.getElementById(input.id + '_list')?.closest('.ant-select-dropdown'); return box && visible(box) ? [...box.querySelectorAll('.ant-select-item-option')] : []; };
        press(el.querySelector('.ant-select-selector'));
        await until(() => list().length, 1500);
        const hit = () => { const right = list().filter((option) => want.test(option.getAttribute('title') || words(option))); return right.length === 1 ? right[0] : null; };
        // the list draws only a screenful: search, where the box takes text
        if (!hit() && !input.readOnly) for (const text of [want.text, ...(key === 'state' ? [globalThis.applyPerson?.STATES[want.text]] : []), ...(key === 'phoneCode' ? ['United States'] : [])].filter(Boolean)) { put(input, text); await until(hit, 900); if (hit()) break; }
        const right = hit();
        if (right) press(right); else { if (input.value) put(input, ''); press(document.querySelector('main h1,main h2') || document.body); document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return false; }
        await wait(country ? 700 : 80);
        if (country) await until(() => { const state = document.getElementById(ID + 'personalInfo_stateCode'); return !state || !state.disabled; }, 4000);
        return want.test(shown(el));
      }
      if (el.type === 'date') { if (!/^\d{4}-\d\d-\d\d$/.test(want.text || '')) return false; put(el, want.text); return el.value === want.text; }
      if (want.when) { if (!want.when.day || !/start|expir|date/i.test(item.ask)) return false; put(el, `${String(want.when.month).padStart(2, '0')}/${String(want.when.day).padStart(2, '0')}/${want.when.year}`); return want.test(el.value); }
      return undefined;
    },
    afterAttach: async (area, { wait, until }) => {   // the file is read and written over the personal information
      let last = Date.now();
      const watch = new MutationObserver(() => { last = Date.now(); });
      watch.observe(document.body, { childList: true, subtree: true, characterData: true });
      await wait(400);
      await until(() => /\.(pdf|docx?)\b/i.test(words(document.getElementById(ID + 'files_resume')?.closest('.ant-form-item'))) && Date.now() - last > 700, 15000);
      watch.disconnect();
    }
  };
})();
