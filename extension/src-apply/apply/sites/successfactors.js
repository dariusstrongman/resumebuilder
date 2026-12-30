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
  const twin = (item) => item.el.isConnected ? item.el : all(`${FIELD} input,${FIELD} textarea,${FIELD} select`).filter((el) => label(el) === label0.get(item.el) && part(el) === part0.get(item.el))[turn0.get(item.el) || 0];
  const label0 = new WeakMap(), part0 = new WeakMap(), turn0 = new WeakMap();   // the numbers in the code change when a control is drawn again. Its words and place do not
  const same = (el) => all(`${FIELD} input,${FIELD} textarea,${FIELD} select`).filter((each) => each.type !== 'hidden' && label(each) === label(el) && part(each) === part(el));
  const code = () => all('#passcode,#otpContainer input').some(shows);
  const quick = () => !!document.getElementById('fbqa_apply');
  const file = (field) => { const link = field.querySelector('[id$="_attachDownloadLabelLink"]'); return link && !link.closest('.displayNone') ? words(link) : ''; };

  (globalThis.applySites ||= {}).successfactors = {
    id: 'successfactors', name: 'SAP SuccessFactors',
  origins: ['https://*.successfactors.com/*', 'https://*.successfactors.eu/*', 'https://*.sapsf.com/*', 'https://*.sapsf.eu/*', 'https://*.ns2cloud.com/*'],
    host: /^career[a-z0-9-]*\.(successfactors\.(com|eu)|sapsf\.(com|eu)|ns2cloud\.com)$/,
    open: (url) => { const job = at(url); return job?.job ? `${url.origin}/career?company=${job.company}&career_ns=job_application&career_job_req_id=${job.job}` : ''; },
    key: (url) => { const job = at(url); return job?.job ? `${job.company}/${job.job}`.toLowerCase() : ''; },
    inside: (url) => url.pathname === '/portalcareer' || !!at(url) && !at(url).job && !/job_(listing|search)/i.test(url.searchParams.get('career_ns') || ''),   // the application's own page no longer names the job
    off: () => document.body.classList.contains('cxApplyEnabled'),   // the step-by-step version is another page that nobody has described yet
    form: () => (quick() || document.querySelector('[id$="_submitBtn"]')) && !code() ? box() : null,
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
      if (!label0.has(el)) { label0.set(el, text); part0.set(el, part(el)); turn0.set(el, same(el).indexOf(el)); }
      return text;
    },
    skip: (el) => !!el.closest('.attachmentField,[role="dialog"]') || el.type === 'file',   // files go through files() below
    required: (item) => !!item.el.closest(FIELD)?.querySelector('label.rcmFormFieldLabel .requiredField') || item.el.getAttribute('aria-required') === 'true',
    fields: (item) => /^fbqa_/.test(item.el.id) || listOf(item.el) || /language|certif|licen[sc]e|reference|mobility|emergency/i.test(part(item.el)) ? 'none' : undefined,
    row: (item) => { const kind = listOf(item.el); return kind ? { list: kind, at: same(item.el).indexOf(item.el), part: PARTS.find(([pattern]) => pattern.test(label(item.el)))?.[1] || '' } : null; },
    find: twin,
    openers: `[id$="_expandAllSections"],.rcmpaginatedselectbutton,.addAttachments,li[role="option"] a,.rcmFormSection .rcmAddEntry`,
    prepare: async (form, { open, until }) => { const more = document.querySelector('[id$="_expandAllSections"]'); if (more && all(FIELD).some((el) => !shows(el))) { open(more); await until(() => all(FIELD).every(shows), 3000); } },
    add: (kind) => all('.rcmFormSection').filter((each) => LISTS.some(([pattern, name]) => name === kind && pattern.test(words(each.querySelector('h2'))))).map((each) => each.querySelector('.rcmAddEntry'))[0] || null,
    value: ({ el }) => el.classList.contains(PICK) ? (el.value === el.placeholder ? '' : el.value.trim()) : undefined,
    fill: async (item, want, key, { until, put, wait, open = () => false }) => {
      if (/^(first|last|email)$/.test(key) && item.el.value.trim()) return false;   // from the person's own account there: shown to them, never written over
      if (!item.el.classList.contains(PICK)) return undefined;
      const now = () => twin(item);
      await until(() => now() && button(now()) && !button(now()).disabled, 4000);   // a state can be chosen only after its country
      const el = now();
      if (!el || !button(el) || button(el).disabled || !open(button(el))) return false;
      await until(() => list(el).length, 3000);
      const hits = () => list(el).filter((each) => each.title !== el.placeholder && want.test(each.title));
      let right = hits();
      if (!right.length && want.also) right = list(el).filter((each) => want.also(each.title));
      if (!right.length && want.text && !el.value) {   // a long list comes in parts: typing narrows it
        put(el, want.name || want.text);
        right = await until(() => hits().length ? hits() : null, 2500) || [];
        if (right.length !== 1) put(el, '');
      }
      if (right.length !== 1) { if (list(el).length) open(button(el)); return false; }
      const title = right[0].title;
      open(right[0]);
      await until(() => now()?.value === title, 2000);
      await wait(150);
      return now()?.value === title;
    },
    // "+" opens a small window with the places a file can come from. Only its own file box is used. A file that is already there is never removed
    files: async ({ resume, letter }, { open, until, attach, wait }) => {
      const out = { filled: [], left: [] };
      for (const field of all('.attachmentField')) {
        const text = label(field.firstElementChild || field), need = !!field.querySelector('.requiredField');
        const key = /^(resume|cv|resume ?\/ ?cv)$/i.test(text) ? 'resumeFile' : /^cover letter$/i.test(text) ? 'letterFile' : '', want = { resumeFile: resume, letterFile: letter }[key];
        const leave = (why = '') => out.left.push({ label: text, why, open: false, required: need, el: field, byPage: !!file(field) });
        if (file(field)) { if (want && file(field) === want.name) out.filled.push({ key, label: text, value: file(field), el: field }); else leave(); continue; }
        const plus = field.querySelector('.addAttachments:not(.displayNone)');
        if (!want || !plus || document.querySelector('[role="dialog"] input[type="file"]') || !open(plus)) { leave(); continue; }
        const input = await until(() => document.querySelector('[role="dialog"] input[type="file"]'), 4000);
        if (!input) { leave(); continue; }
        attach(input, want);
        if (await until(() => file(field) === want.name, 25000)) out.filled.push({ key, label: text, value: want.name, el: field }); else leave();
        await wait(300);
      }
      return out;
    }
  };
})();
