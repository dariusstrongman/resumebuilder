// SAP SuccessFactors Recruiting: the application is one long page on SAP's own host, behind an account per employer that the person makes and signs in to.
// Built from the notes of atsfill (MIT, see THIRD-PARTY.md), SAP's public test script and a few employers' public guides.
// Most job links stand on the employer's own address (careers.acme.com/job/...). Chrome cannot be asked for those one by one yet: see REPORT.md, "What the owner decides".
(() => {
  const SEND = false;   // the final button is only handed out when the owner switches this on
  const words = (el) => (el?.textContent || '').replace(/[\s\u00a0]+/g, ' ').trim();
  const shows = (el) => !!el?.isConnected && el.getClientRects().length > 0;
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];
  const get = (url, ...names) => { for (const name of names) { const value = url.searchParams.get(name) || ''; if (/^[\w.-]+$/.test(value)) return value; } return ''; };
  const at = (url) => /^\/(career|careers)$/i.test(url.pathname) && get(url, 'company') ? { company: get(url, 'company'), job: get(url, 'career_job_req_id', 'jobId') } : null;
  const FIELD = '.RCMFormField', PICK = 'rcmpaginatedselectinput';
  const box = () => { let el = document.querySelector(FIELD); const count = all(FIELD).length; while (el && el !== document.body && all(FIELD, el).length < count) el = el.parentElement; return el; };
  const label = (el) => words(el.closest(FIELD)?.querySelector('label.rcmFormFieldLabel')).replace(/^\*\s*|\s*\*$/g, '');
  const part = (el) => words(el.closest('.rcmFormSection')?.querySelector('h2'));
  const LISTS = [[/work experience|employment history|previous employment/i, 'job'], [/education/i, 'school']];
  const listOf = (el) => LISTS.find(([pattern]) => pattern.test(part(el)))?.[1] || '';
  const PARTS = [[/^(company|employer)( name)?$/i, 'company'], [/^(job |position )?title$/i, 'title'], [/^(school|institution|university)( name)?$/i, 'school'], [/^degree$/i, 'degree'], [/^(major|field of study)$/i, 'field']];
  const button = (el) => document.getElementById(el.id.replace(/_input$/, '_selectButton')) || el.parentElement.querySelector('.rcmpaginatedselectbutton');
  const list = (el) => { const id = el.getAttribute('aria-owns') || el.getAttribute('aria-controls'); return id ? all('li[role="option"] a[title]', document.getElementById(id) || document.createElement('i')) : []; };
  const picks = (el) => el.classList.contains(PICK);
  // The numbers in the code change when a control is drawn again. Its part, its words and its turn do not, so that is its name
  const controls = () => { const met = {}; return all(`${FIELD} input,${FIELD} textarea,${FIELD} select`).filter((el) => !/^(hidden|file|password|radio|checkbox)$/.test(el.type) && !el.closest('.attachmentField,[role="dialog"]') && !/^fbqa_/.test(el.id)).map((el) => { const ask = label(el), name = `${part(el)}/${ask}`; met[name] = (met[name] ?? -1) + 1; return { el, ask, name, turn: met[name], list: listOf(el), at: met[name], part: PARTS.find(([pattern]) => pattern.test(ask))?.[1] || '', now: picks(el) ? (el.value === el.placeholder ? '' : el.value.trim()) : el.tagName === 'SELECT' ? (el.value && words(el.selectedOptions[0])) : el.value.trim() }; }); };
  const rows = () => controls().filter(({ list }) => list);
  const nameOf = ({ list, at, name, turn }) => list ? `${list}-${at}` : `${name}/${turn}/`;
  // Entry n of the page is job n of the resume, or nothing. If any entry already holds something else, no empty one is filled: it could be the same job twice
  const KEYS = { company: 'jobCompany', title: 'jobTitle', school: 'school', degree: 'degree', field: 'major', start: 'jobStart', end: 'jobEnd', startMonth: 'jobStartMonth', startYear: 'jobStartYear', endMonth: 'jobEndMonth', endYear: 'jobEndYear' };
  const clean = (rows, kind, me, same) => rows.every(({ list, at, part, now }) => { const one = (list === 'job' ? me.jobs : me.schools)[at]; return list !== kind || !/^(company|title|school)$/.test(part) || !now || !!one && same(now, one[part]); });
  const expand = async ({ tap, until }) => { const more = document.querySelector('[id$="_expandAllSections"]'); if (more && all(FIELD).some((el) => !shows(el))) { tap(more); await until(() => all(FIELD).every(shows), 3000); } };
  const starred = (el) => !!el.closest(FIELD)?.querySelector('label.rcmFormFieldLabel .requiredField') || el.getAttribute('aria-required') === 'true';
  const code = () => all('#passcode,#otpContainer input').some(shows);
  const guided = () => document.body.classList.contains('cxApplyEnabled');
  const quick = () => !!document.getElementById('fbqa_apply');
  const file = (field) => { const link = field.querySelector('[id$="_attachDownloadLabelLink"]'); return link && !link.closest('.displayNone') ? words(link) : ''; };

  (globalThis.applySites ||= {}).successfactors = {
    id: 'successfactors', name: 'SAP SuccessFactors',
  origins: ['https://*.successfactors.com/*', 'https://*.successfactors.eu/*', 'https://*.sapsf.com/*', 'https://*.sapsf.eu/*', 'https://*.ns2cloud.com/*'],
    host: /^career[a-z0-9-]*\.(successfactors\.(com|eu)|sapsf\.(com|eu)|ns2cloud\.com)$/,
    open: (url) => { const job = at(url); return job?.job ? `${url.origin}/career?company=${job.company}&career_ns=job_application&career_job_req_id=${job.job}` : ''; },
    key: (url) => { const job = at(url); return job?.job ? `${job.company}/${job.job}`.toLowerCase() : ''; },
    inside: (url) => url.pathname === '/portalcareer' || !!at(url) && !at(url).job && !/job_(listing|search)/i.test(url.searchParams.get('career_ns') || ''),   // the application's own page no longer names the job
    where: () => guided() ? 'byhand' : '',   // the step-by-step version is another page that nobody has described yet
    form: () => !guided() && (quick() || document.querySelector('[id$="_submitBtn"]')) && !code() ? box() : null,
    step: () => document.querySelector(FIELD) && !code() ? quick() ? 'quick' : 'application' : '',
    submit: () => SEND && !quick() ? document.querySelector('[id$="_submitBtn"]') : null,
    done: () => !all('.rcmValidationMsgArea,.rcmFieldError').some((el) => shows(el) && words(el)),
    refused: () => words(all('.rcmValidationMsgArea,.rcmFieldError').find((el) => shows(el) && words(el))),
    closed: () => !document.querySelector(FIELD) && /no longer (available|accepting|open)|job (posting )?(has been|is) (closed|removed|filled)/i.test(document.body.innerText.slice(0, 3000)),
    stop: () => code() ? 'code' : [...document.querySelectorAll('iframe[src*="recaptcha"],iframe[src*="hcaptcha.com"]')].some((el) => el.getBoundingClientRect().height > 100) ? 'captcha' :
      !quick() && (all('input[type="password"]').some(shows) || shows(document.getElementById('fbclc_createAccountButton'))) ? 'signin' : null,
    received: (text) => !document.querySelector(`${FIELD},[id$="_submitBtn"]`) && text.match(/your application has been (sent|submitted|received)|you have (successfully )?applied for (the|this) job/i)?.[0] || '',

    question: (el) => {
      const text = label(el);
      if (/^fbqa_/.test(el.id)) return 'For your account: ' + text;
      return text;
    },
    skip: (el) => !!el.closest('.attachmentField,[role="dialog"]') || el.type === 'file',   // files go through files() below
    required: (item) => starred(item.el) || undefined,
    // lists, entries and files under names that stay. A file that was there before us is only shown to the person, never replaced
    extra: () => [
      ...controls().filter(({ el, list }) => list || picks(el)).map((each) => ({ el: each.el, ask: each.ask, name: nameOf(each), section: { job: 'Employment', school: 'Education' }[each.list] || part(each.el), kind: picks(each.el) ? 'own' : each.el.tagName === 'SELECT' ? 'select' : each.el.tagName === 'TEXTAREA' ? 'long' : 'text', required: starred(each.el), covers: [each.el] })),
      ...all('.attachmentField').map((el) => ({ el, ask: label(el.firstElementChild || el), name: 'file ' + label(el.firstElementChild || el), kind: file(el) && file(el) !== el.files?.[0]?.name ? 'own' : 'file', required: !!el.querySelector('.requiredField'), covers: [] }))
    ],
    fields: (item) => { const row = rows().find(({ el }) => el === item.el); return row ? KEYS[/start|end/.test(row.part) ? '' : row.part] || 'none' : /^fbqa_/.test(item.el.id) || /language|certif|licen[sc]e|reference|mobility|emergency/i.test(part(item.el)) ? 'none' : undefined; },
    openers: 'li[role="option"] a',
    taps: '[id$="_expandAllSections"],.rcmpaginatedselectbutton,.attachmentField .addAttachments,.rcmFormSection .rcmAddEntry',
    isSend: (el) => !!el.closest?.('[id$="_submitBtn"],#fbqa_apply'),
    value: ({ el, kind }) => el.matches('.attachmentField') ? file(el) : picks(el) ? (el.value === el.placeholder ? '' : el.value.trim()) : undefined,
    // open what is closed, and one empty entry for each job and school that has none yet
    tiles: async ({ me, tools }) => {
      await expand(tools);
      for (const [kind, list] of [['job', me.jobs], ['school', me.schools]]) for (let turn = 0; turn < 12; turn++) {
        const now = rows().filter((row) => row.list === kind), have = now.length ? Math.max(...now.map(({ at }) => at)) + 1 : 0;
        const add = all('.rcmFormSection').filter((each) => LISTS.some(([pattern, name]) => name === kind && pattern.test(words(each.querySelector('h2'))))).map((each) => each.querySelector('.rcmAddEntry')).find((each) => each && /^add\b/i.test(words(each)));
        if (have >= list.length || !add || !clean(now, kind, me, tools.same) || !tools.tap(add) || !(await tools.until(() => rows().filter((row) => row.list === kind).length > now.length, 3000))) break;
      }
      // a file field that was drawn again while the other file went up: nobody else would list it
      return { filled: [], left: all('.attachmentField').filter((el) => el.querySelector('.requiredField') && !file(el) && !el.files).map((el) => ({ label: label(el.firstElementChild || el), why: '', open: false, required: true, el, item: { el, kind: 'own', type: 'history' } })) };
    },
    fill: async (item, want, key, { tap, press, until, put, wait, me, same, degree }) => {
      const mine = controls().find(({ el }) => el === item.el);
      if (/^(first|last|email)$/.test(key) && item.el.value.trim()) return false;   // from the person's own account there: shown to them, never written over
      if (mine?.list && !clean(rows(), mine.list, me, same)) return false;
      if (mine?.part === 'degree' && me.schools[mine.at]?.kind === 'mba') want.also = (option) => degree('master', option);
      if (!mine || !picks(item.el)) return undefined;
      const now = () => controls().find((each) => nameOf(each) === nameOf(mine) && each.ask === mine.ask)?.el;
      await until(() => now() && button(now()) && !button(now()).disabled, 4000);   // a state can be chosen only after its country
      const el = now();
      if (!el || !button(el) || button(el).disabled || !tap(button(el))) return false;
      await until(() => list(el).length, 3000);
      const hits = (test = want.test) => list(el).filter((each) => each.title !== el.placeholder && test(each.title));
      let right = hits();
      if (!right.length && want.also) right = hits(want.also);
      if (!right.length && want.text && !el.value) {   // a long list comes in parts: typing narrows it
        put(el, key === 'state' && me.stateName || want.text);
        right = await until(() => hits().length ? hits() : null, 2500) || [];
        if (right.length !== 1) put(el, '');
      }
      if (right.length !== 1) { if (list(el).length) tap(button(el)); return false; }
      const { title } = right[0];
      press(right[0]);
      await until(() => now()?.value === title, 2000);
      await wait(150);
      item.el = now() || item.el;
      return item.el.value === title;
    },
    // The engine puts the file on the field. "+" opens a small window with the places a file can come from; the file goes into that window's own box
    afterAttach: async (area, tools) => {
      const field = all('.attachmentField').find((each) => each.files?.[0] && !file(each)), plus = field?.querySelector('.addAttachments:not(.displayNone)');
      if (!field) return all('.attachmentField').some((each) => each.files?.[0] && file(each) === each.files[0].name);
      await expand(tools);
      if (!plus || document.querySelector('[role="dialog"] input[type="file"]') || !tools.tap(plus)) return false;
      const input = await tools.until(() => document.querySelector('[role="dialog"] input[type="file"]'), 4000);
      if (!input) return false;
      input.files = field.files;
      tools.send(input, 'input', 'change');
      const took = await tools.until(() => file(field) === field.files[0].name, 25000);
      await tools.wait(300);
      return !!took;
    }
  };
})();
