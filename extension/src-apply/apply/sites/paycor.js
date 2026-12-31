// Paycor Recruiting (the former Newton): no account. A contractor's self-identification pages, then Yes/No questions, then one long form.
// Built from the notes of atsfill (MIT, see THIRD-PARTY.md). What the page says after a send was never seen by anyone we know of, so received() is strict.
(() => {
  const SEND = false;   // the final button is only handed out when the owner switches this on
  const words = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const shows = (el) => !!el?.isConnected && el.getClientRects().length > 0;
  const PATH = /^\/career\/(JobIntroduction|SubmitResume|SubmitQuestionnaire|SubmitVevraa\w*|ApplyJob)\.action$/i;
  const get = (url, name) => { const value = [...url.searchParams].find(([each]) => each.toLowerCase() === name)?.[1] || ''; return /^[\w-]+$/.test(value) ? value : ''; };
  const TITLE = '.gnewtonSectionTitleClass', ASKED = '.gnewtonQuestionWrapper';
  const part = (el) => words(el.closest('.gnewtonSectionClass')?.querySelector(TITLE));
  const OTHERS = /reference|emergency|supervis|relative|employ|work|experience|educat|school|statement|signature/i;
  // the question stands in the box before the control. An empty one belongs to the question above it: "Desired Compensation", then currency and amount
  const label = (el) => {
    const row = el.closest('.gnewtonQuestionInputClass')?.parentElement;
    if (!row) return '';
    const own = words(row.querySelector('.gnewtonQuestionLabelClass label'));
    if (own) return own;
    for (let up = row.previousElementSibling; up; up = up.previousElementSibling) { const above = words(up.querySelector('.gnewtonQuestionLabelClass label')); if (above) return `${above}: ${el.title || 'more'}`; }
    return el.title || part(el);
  };
  const PARTS = [[/^(employer|company)( name)?$/i, 'company'], [/^((position|job) )?title$|^position$/i, 'title'], [/^start date$|^from$/i, 'start'], [/^end date$|^to$/i, 'end'], [/^(school|institution|college)( name)?$/i, 'school'], [/^degree$/i, 'degree'], [/^(major|field of study)$/i, 'field']];
  const kindOf = (el) => !/^gnewton_section/.test(el.name || '') || el.type === 'hidden' ? '' : /^(employment|work)( history| experience)?( \d)?$/i.test(part(el)) ? 'job' : /^education( history)?( \d)?$/i.test(part(el)) ? 'school' : '';
  // the same question a second time in that part is the second job
  const rows = () => { const met = {}; return [...document.querySelectorAll('[name^="gnewton_section"]')].filter((el) => kindOf(el) && !/radio|checkbox/.test(el.type)).map((el) => { const list = kindOf(el), ask = label(el), name = list + ask; met[name] = (met[name] ?? -1) + 1; return { el, list, ask, at: met[name], part: PARTS.find(([pattern]) => pattern.test(ask))?.[1] || '', now: el.tagName === 'SELECT' ? (el.value && words(el.selectedOptions[0])) : el.value.trim() }; }); };
  // Entry n of the page is job n of the resume, or nothing. If any entry already holds something else, no empty one is filled: it could be the same job twice
  const KEYS = { company: 'jobCompany', title: 'jobTitle', school: 'school', degree: 'degree', field: 'major', start: 'jobStart', end: 'jobEnd', startMonth: 'jobStartMonth', startYear: 'jobStartYear', endMonth: 'jobEndMonth', endYear: 'jobEndYear' };
  const clean = (rows, kind, me, same) => rows.every(({ list, at, part, now }) => { const one = (list === 'job' ? me.jobs : me.schools)[at]; return list !== kind || !/^(company|title|school)$/.test(part) || !now || !!one && same(now, one[part]); });
  const other = (item) => OTHERS.test(part(item.el)) ? 'none' : item.name === 'originalComments' ? 'none' : undefined;
  const typed = new Map();   // what the person wrote, to put it back when the page's own resume reader writes over it
  let heard = false;   // this file is also loaded where there is no page, so nothing may touch one before form() is asked
  const listen = () => { if (heard) return; heard = true; document.addEventListener('input', (event) => { if (event.isTrusted && event.target?.nodeType === 1) typed.set(event.target, event.target.value); }, true); };
  const hidden = (box) => document.getElementById(box.querySelector('.gnewtonYes')?.id.replace(/^y_/, '') || '-');

  (globalThis.applySites ||= {}).paycor = {
    id: 'paycor', name: 'Paycor',
  origins: ['https://recruitingbypaycor.com/*'],
    host: /^recruitingbypaycor\.com$/,
    // m=t keeps Paycor's own layout. Without it an employer with a career site of its own sends the browser on to that site
    open: (url) => PATH.test(url.pathname) && get(url, 'clientid') && get(url, 'id') ? `${url.origin}/career/SubmitResume.action?clientId=${get(url, 'clientid')}&id=${get(url, 'id')}&m=t` : '',
    key: (url) => PATH.test(url.pathname) ? get(url, 'id').toLowerCase() : '',
    inside: (url) => /^\/career\/(ApplyJob|SubmitQuestionnaire|SubmitVevraa\w*)\.action$/i.test(url.pathname) && !get(url, 'id'),   // the page after sending no longer names the job
    form: () => { listen(); return document.querySelector('#gnewton-vevraa-form,.gnewtonContinueBtn,.gnewtonSubmitBtn') ? document.getElementById('gnewtonCareerBody') : null; },
    step: () => { const self = document.querySelector('#gnewton-vevraa-form [data-page],#gnewton-vevraa-form .sub_section input'); return document.getElementById('gnewton-vevraa-form') ? 'selfid ' + (self?.dataset.page || self?.name || '') : document.querySelector('.gnewtonContinueBtn') ? 'questions' : document.querySelector('.gnewtonSubmitBtn') ? 'form' : ''; },
    next: () => document.querySelector('.gnewtonSubmitBtn') ? null : document.querySelector('#gnewton-submit,.gnewtonContinueBtn'),
    submit: () => SEND ? document.querySelector('.gnewtonSubmitBtn') : null,
    done: (box) => ![...box.querySelectorAll('.gnewtonRequired,[required]')].some((el) => shows(el) && !el.disabled && (/radio|checkbox/.test(el.type) ? ![...document.getElementsByName(el.name)].some((each) => each.checked) : !el.value)),
    refused: () => words([...document.querySelectorAll('.gnewtonError,.gnewtonErrorMessage,label.error')].find((el) => shows(el) && words(el))),
    closed: () => /this job is no longer active/i.test(document.body.innerText.slice(0, 3000)),
    stop: () => [...document.querySelectorAll('iframe[src*="recaptcha"],iframe[src*="hcaptcha.com"],iframe[src*="challenges.cloudflare.com"]')].some((el) => el.getBoundingClientRect().height > 100) ? 'captcha' : null,
    received: (text) => /\/ApplyJob\.action$/i.test(location.pathname) && !document.getElementById('gnewtonForm') && text.match(/thank you for (applying|submitting your (application|resume))|your (application|resume) (has been|was) (successfully )?(received|submitted)/i)?.[0] || '',

    question: (el) => {
      if (el.matches(ASKED)) return words(el.querySelector('.gnewtonQuestion'));
      if (el.id === 'uploadResumeInput') return 'Resume';
      if (el.name === 'attachmentA') return 'Kept by the page itself';   // the hidden twin of the resume box
      if (el.name === 'fax_number') return 'Leave this one empty';   // a trap for robots, hidden from people
      if (el.name === 'candidateTextMessagingOptIn') return 'Would you like to receive text messages?';
      if (/^(gender|race|veteran|disability)$/.test(el.name)) return { gender: 'Gender', race: 'Race/Ethnicity', veteran: 'Veteran Status', disability: 'Disability Status' }[el.name];
      if (el.name === 'ccpaDisclaimerAgree') return 'Privacy Policy Acknowledgement';
      return label(el);
    },
    controls: ASKED,
    skip: (el) => el.name === 'attachmentA' || el.name === 'fax_number',
    required: (item) => item.el.matches(ASKED) || item.el.matches('.gnewtonRequired,[required]') || !!item.el.closest('.gnewtonQuestionInputClass')?.parentElement.querySelector('.gnewtonStar') || undefined,
    extra: () => rows().map(({ el, list, ask, at }) => ({ el, ask, name: `${list}-${at}`, section: list === 'job' ? 'Employment' : 'Education', kind: el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'long' : 'text', required: el.matches('.gnewtonRequired'), covers: [el] })),
    // a resume does not say the day, and these date boxes want one
    fields: (item) => { const row = rows().find((each) => each.el === item.el); return row ? /start|end/.test(row.part) ? 'none' : KEYS[row.part] || 'none' : other(item); },
    isSend: (el) => !!el.closest?.('.gnewtonSubmitBtn'),
    options: '.gnewtonYes,.gnewtonNo',
    choices: (item) => item.el.matches(ASKED) ? [...item.el.querySelectorAll('.gnewtonYes,.gnewtonNo')].map(words) : [],
    value: ({ el, kind }) => {
      if (el.matches(ASKED)) return { true: 'Yes', false: 'No' }[hidden(el)?.value] || '';
      if (kind === 'file' && el.id === 'uploadResumeInput') return document.querySelector('[name="ajaxResumeFilename"]')?.value || '';
      return el.value === 'mm/dd/yyyy' ? '' : undefined;
    },
    fill: async ({ el }, want, key, { press, until, me, same, degree }) => {
      const row = rows().find((each) => each.el === el);
      if (row && !clean(rows(), row.list, me, same)) return false;
      if (row?.part === 'degree' && me.schools[row.at]?.kind === 'mba') want.also = (option) => degree('master', option);
      if (!el.matches(ASKED)) return undefined;
      const hits = [...el.querySelectorAll('.gnewtonYes,.gnewtonNo')].filter((each) => want.test(words(each)));
      if (hits.length !== 1) return false;
      press(hits[0]);
      return !!(await until(() => want.test({ true: 'Yes', false: 'No' }[hidden(el)?.value] || ''), 1500));
    },
    // the resume goes up and is read at once, and the page then writes in the boxes. We wait for that, and correct it after
    afterAttach: async (area, { until, wait, put }) => {
      if (!area.querySelector('#uploadResumeInput')) return true;
      const took = await until(() => document.querySelector('[name="ajaxResumeFilename"]')?.value, 20000);
      await wait(600);
      for (const [el, value] of typed) if (el.isConnected && el.value !== value && el.type !== 'file') put(el, value);
      return !!took;
    }
  };
})();
