// Hireology: one React page under the job text, no account, no bot check on the 16 employers we opened.
// Terms (hireology.com/terms, read December 30, 2026): nothing about automatic sending.
// The box for text messages is ticked before anyone touched it. That is the person's choice, so it is on their list.
(globalThis.applySites ||= {}).hireology = {
  id: 'hireology', name: 'Hireology',
  origins: ['https://careers.hireology.com/*'],
  host: /^careers\.hireology\.com$/,
  autopilot: false,   // not forbidden, but nobody has seen the page after a send yet: see received()
  open: (url) => /^\/[^/]+\/\d+\/description\/?$/.test(url.pathname) ? url.origin + url.pathname.replace(/\/$/, '') : '',
  key: (url) => url.pathname.match(/^\/[^/]+\/(\d+)\/description/)?.[1] || '',
  form: () => document.querySelector('form[data-qa-id="apply-form"]'),
  question: (el) => {
    const label = document.querySelector(`[data-qa-id="${CSS.escape((el.dataset.qaId || '').replace(/-year$/, ''))}-label"]`)?.textContent || '';
    if (/^resume-/.test(el.id)) return 'Resume';
    if (/^cover/.test(el.id)) return 'Cover letter';
    // the place and boss of a job, the place of a school: never the person's own
    const other = el.id.match(/^(location_|supervisor_|education_|company_|job_title|institute_|manage_|position_)\w*-\d+-(\d+)$/);
    return other ? `${/^(education_|institute_)/.test(other[1]) ? 'School' : 'Job'} ${+other[2] + 1}: ${label}` : '';
  },
  fields: (item) => {
    const [, name, entry, year] = item.el.id.match(/^(\w+?)-\d+-(\d+)(-year)?$/) || [];
    const key = { first_name: 'first', last_name: 'last', email_address: 'email', home_phone: 'phone', city: 'city', state_id: 'state', company_name: 'jobCompany', job_title_held: 'jobTitle', highest_grade: 'highest',
      start_date: year ? 'jobStartYear' : 'jobStartMonth', end_date: year ? 'jobEndYear' : 'jobEndMonth', institute_name: 'school', graduation_year: 'schoolEndYear' }[name];
    if (/^job/.test(key || '')) item.name = 'job-' + entry;   // the engine reads which job it is from the last number of the name
    if (/^school/.test(key || '')) item.name = 'school-' + (entry - 1);   // schools come after "highest level", so they count from 1
    return key;
  },
  // the list of years was still empty on some pages when we looked. Give it a moment, then go on as usual
  fill: async ({ el }, want, key, { until }) => { if (/-year$/.test(el.id)) await until(() => el.options.length > 1, 1200); return undefined; },
  heading: (text) => /^apply for /i.test(text) ? 'About you' : text,   // the job's own title ("Apply for Studio Manager") says nothing about the questions under it. For the engine change in tests/apply/small-business/REPORT.md
  submit: (form) => form.querySelector('[data-qa-id="submit"]'),
  done: (form) => !form.querySelector('[aria-invalid="true"]') && [...form.querySelectorAll('input, select, textarea')].filter((el) => !el.disabled).every((el) => {
    const label = document.querySelector(`[data-qa-id="${CSS.escape((el.dataset.qaId || '').replace(/-(year|yes|no|true|false)$/, ''))}-label"]`)?.textContent || '';
    // the page marks what it needs with "(required)". A box with no mark, such as the zip code, may stay empty: if it does matter, the page says so and nothing is sent
    if (!/\(required\)/.test(label) && el.type !== 'file' || el.type === 'checkbox') return true;
    if (el.type === 'radio') return !!form.querySelector(`input[name="${CSS.escape(el.name)}"]:checked`);
    return el.type === 'file' ? el.files.length > 0 : !!el.value;
  }),
  // GUESS: we have not seen the page after a send. It counts only with the form gone and clear words.
  received: () => {
    const text = document.body.innerText;
    return !document.querySelector('form') && /^\/[^/]+\/\d+\//.test(location.pathname) && /thank(s| you) for (applying|your application)|application (has been|was) (successfully )?(received|submitted)/i.test(text) &&
      !/no longer|not accepting|closed|filled|please (correct|fix)|error|went wrong/i.test(text) ? text : '';
  },
  stop: () => {
    const seen = (el) => !!el && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
    if (seen(document.querySelector('iframe[src*="/bframe"], iframe[src*="challenges.cloudflare.com"], iframe[src*="hcaptcha.com/captcha"]'))) return 'captcha';
    if (seen(document.querySelector('input[autocomplete="one-time-code"]'))) return 'code';
    return seen(document.querySelector('input[type="password"]')) ? 'signin' : null;
  }
};
