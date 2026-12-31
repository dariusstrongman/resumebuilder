// Paylocity: a React form of one to six pages, no account and no bot check on the 14 employers we opened. It reads the attached resume itself.
// Its site has no terms for people who apply that we could find (December 30, 2026), so sending on its own stays off until someone asks them.
(() => {
  const line = (part) => part ? part.textContent.replace(/\s+/g, ' ').trim() : '';
  const seen = (el) => !!el && el.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const shown = (el) => { const text = line(el.closest('.pcty-input-select-full-container')?.querySelector('.input-select-input-single-value')); return /^(select an? .*|-+)$/i.test(text) ? '' : text; };
  // workHistory.position.1, txt-workHistory-startDate-1, public-candidate-work-history-address-1-city: which block, which one
  const block = (id) => {
    const [, kind, number] = id.match(/^(?:txt-)?(workHistory|educationHistory|references)\b.*?[.-](\d+)$/) || id.match(/^public-candidate-(work-history)-address-(\d+)-/) || id.match(/^public-site-(reference)()-/) || [];
    return kind ? { kind: /^work/.test(kind) ? 'Work history' : /^education/.test(kind) ? 'Education' : 'Reference', number: +number || 0 } : null;
  };
  // the page does not mark which employer questions are required, but its own settings say so
  let must = null;
  const required = (title) => {
    if (!must) {
      const text = [...document.scripts].map((each) => each.textContent).find((each) => each.includes('window.pageData')) || '';
      const flat = (value) => value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      must = new Set();
      for (const [, title, rest] of text.matchAll(/"screenerQuestionId":\d+[^{}]*?"title":("(?:[^"\\]|\\.)*")((?:(?!"screenerQuestionId").)*)/gs)) if (/"isRequired":true/.test(rest)) { try { must.add(flat(JSON.parse(title))); } catch (_) { /* leave it out */ } }
    }
    return must.has(title);
  };
  // "Fill out application with my resume" is ticked from the start. Then their reader writes what it thinks it read, in its own order, and puts
// this month where it found no date. We take the tick out before the file goes up, once. The engine has no moment for this yet, so it happens
// when it first asks what the upload button is for (see tests/apply/small-business/REPORT.md, "beforeAttach").
let asked = false;
const readerOff = () => {
  const tick = document.getElementById('useAttachedResumeToFillOutApplication');
  if (asked || !tick) return;
  asked = true;
  if (tick.type === 'checkbox' && tick.checked) tick.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
};
const entries = new Map();   // the resume reader of the page may have put another job in a block than the one we would. Then all of it is the person's

(globalThis.applySites ||= {}).paylocity = {
  id: 'paylocity', name: 'Paylocity',
  origins: ['https://recruiting.paylocity.com/*'],
  host: /^recruiting\.paylocity\.com$/,
  autopilot: false,   // every form we looked at ends with "I have read and accept the above acknowledgement", which only the person may tick
  receipt: 'seen', receiptByKey: true, signInBeside: true,   // /Jobs/Success/<job>: seen after a real send
  open: (url) => { const id = url.pathname.match(/^\/recruiting\/jobs\/(?:details|apply)\/(\d+)/i)?.[1]; return id ? `${url.origin}/Recruiting/Jobs/Apply/${id}` : ''; },
  key: (url) => url.pathname.match(/^\/recruiting\/jobs\/(?:details|apply|success)\/(\d+)/i)?.[1] || '',
  form: () => document.querySelector('[data-automation-id="btnNext"], [data-automation-id="btnSubmit"]')?.closest('#app') || null,
  step: () => line(document.querySelector('.progress-header')),   // "Step 2 of 5"
  // both buttons have the id btn-submit. Only the name for their own tests tells them apart
  next: (form) => form.querySelector('[data-automation-id="btnNext"]'),
  submit: (form) => form.querySelector('[data-automation-id="btnSubmit"]'),
  controls: '.rw-dropdownlist',   // lists with no input inside. For the engine change in tests/apply/small-business/REPORT.md
  options: '[id*="-select-row-"],.rw-dropdownlist,.rw-list-option',
  // The tick beside the upload button would make the engine take the hidden upload for a trap, and the resume would never go in
  shownBy: (el) => el.type === 'file' && /^btn-(resume|coverLetter|additionalFiles)$/.test(el.id) ? document.querySelector(`button[data-automation-id="${el.id}"]`) : null,
  skip: (el) => el.id === 'useAttachedResumeToFillOutApplication' || el.id === 'btn-forceResume',   // their switch for their reader, and the second way to the same upload: no questions
  // "Please complete this required field" under a page that did not go on. After a Submit it is no answer to "was it sent?", so there it says nothing
  refused: () => { const app = document.getElementById('app'); return app?.querySelector('[data-automation-id="btnNext"]') ? line([...app.querySelectorAll('.form-error')].find((each) => seen(each) && line(each))).slice(0, 200) : ''; },
  row: ({ el }) => { const at = el.id.match(/^workHistory\.currentlyWorkingHere\.(\d+)$/), done = el.id.match(/^educationHistory\.didYouGraduate\.(\d+)$/); return at ? { list: 'job', at: +at[1], part: 'current' } : done ? { list: 'school', at: +done[1], part: 'graduated' } : null; },   // for the job or school that stands in this very block
  rows: (list) => list === 'school' ? [...document.querySelectorAll('[id^="educationHistory.name."]')].map((el) => ({ name: el.value })) : [...document.querySelectorAll('[id^="workHistory.companyName."]')].map((el) => ({ company: el.value, title: document.getElementById(el.id.replace('companyName', 'position'))?.value || '' })),
  question: (el) => {
    if (el.type === 'file') {
      if (el.id === 'btn-resume') { readerOff(); return 'Resume'; }
      return el.id === 'btn-coverLetter' ? 'Cover letter' : 'Additional files';
    }
    const group = el.closest('.form-group');
    let text = line(document.querySelector(`[data-automation-id="${CSS.escape(el.id)}-label-span"]`)) || (/^(radio|checkbox)$/.test(el.type) ? line(group?.querySelector('p')) || line(el.closest('.radio')?.querySelector('[data-automation-id$="-label-span"]')) || line(document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) : line(group?.querySelector('label')));
    if (/^ethnicityOptions\b/i.test(text)) text = 'Ethnicity';   // some companies leave the page's own name for it standing there
    const at = block(el.id);
    const star = !!el.closest('.form-required') || (el.required && !/\(optional\)/.test(text)) || (/^(multiQuestionAnswer|screener-question)/.test(el.id) && required(text)) || /^(acknowledgements\.|applyAck)/.test(el.id);
    if (at) text = `${at.kind} ${at.number + 1}: ${text}`;   // so a boss's name or a job's city is never taken for the person's
    return text + (star && !/\*$/.test(text) ? ' *' : '');
  },
  fields: (item) => {
    const { id } = item.el;
    const own = { 'info.firstName': 'first', 'info.lastName': 'last', 'info.email': 'email', 'info.cellPhone': 'phone', 'info.linkedIn': 'linkedin', 'public-site-address-city': 'city', 'public-site-address-us-state': 'state', 'public-site-address-country': 'country' }[id];
    if (own) return own;
    const at = block(id), name = id.match(/^(?:txt-)?(?:workHistory|educationHistory)[.-](\w+)/)?.[1];
    const key = at?.kind === 'Work history' ? { companyName: 'jobCompany', position: 'jobTitle', startDate: 'jobStart', endDate: 'jobEnd', reasonForLeaving: 'jobLeaving' }[name] : at?.kind === 'Education' ? { name: 'school', areaOfStudy: 'major' }[name] : undefined;
    if (key) { item.name = `${at.kind}-${at.number}`; item.section = at.kind; }   // the engine reads which one it is from the last number
    return key;
  },
  // their searching list shows nothing until two letters are typed. The states are known; the ethnicity list is the government's, so its first letters are too
  listed: ({ el }) => /-us-state$|^ethnicityOptions/.test(el.id) && !!el.closest('.pcty-input-select-full-container'),
  choices: async ({ el }, { put, wait }) => {
    if (!el.closest('.pcty-input-select-full-container') || shown(el)) return [];
    const found = new Set(), rows = () => [...document.querySelectorAll(`[id^="${CSS.escape(el.id)}-select-row-"]`)];
    el.focus();
    if (/-us-state$/.test(el.id)) {   // written out or as two letters: Washington tells, and all of them follow
      put(el, 'wa'); await wait(700);
      const long = rows().some((row) => /^washington$/i.test(line(row))), short = rows().some((row) => /^wa$/i.test(line(row)));
      put(el, ''); el.blur(); await wait(100);
      return long ? Object.values(applyPerson.STATES) : short ? Object.keys(applyPerson.STATES) : [];
    }
    for (const two of ['hi', 'no', 'wh', 'bl', 'as', 'am', 'na', 'tw', 'i ', 'de', 'pr', 'ch']) { put(el, two); await wait(420); for (const row of rows()) found.add(line(row)); }
    put(el, ''); el.blur(); await wait(100);
    return found.size > 1 ? [...found] : [];
  },
  value: ({ el }) => /-address-1$/.test(el.id) ? el.value : el.classList.contains('rw-dropdownlist') ? line(el.querySelector('.rw-input')).replace(/^-+$/, '') : el.closest('.pcty-input-select-full-container') ? shown(el) : undefined,
  fill: async (item, want, key, { until, wait, press, put, oneLine }) => {
    const { el } = item;
    if (el.id === 'public-site-address-address-1' || want.own && /-address-1$/.test(el.id)) {   // a box with suggestions that can lose letters while it loads: put in, looked at, once more
      for (let turn = 0; turn < 3 && el.value !== want.text; turn++) { put(el, want.text); await wait(350); }
      return el.value === want.text;
    }
    const at = block(el.id);
    if (at) {
      const name = at.kind + at.number;
      if (!entries.has(name)) {
        const first = document.getElementById(at.kind === 'Education' ? `educationHistory.name.${at.number}` : `workHistory.companyName.${at.number}`);
        const others = [...document.querySelectorAll('input[type="text"], textarea')].filter((each) => each !== first && block(each.id)?.kind === at.kind && block(each.id).number === at.number);
        const theirs = first?.value.trim();
        entries.set(name, el === first ? !theirs && !others.some((each) => each.value.trim()) : !!theirs);   // the name comes first on the page. When we get here for another box, the engine found it right
      }
      if (!entries.get(name)) return false;
    }
    if (item.kind === 'choice' && /^workHistory\.currentlyWorkingHere\./.test(el.id)) {
      if (!!want.off === el.checked) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
      await wait(60);
      return el.checked === !want.off;
    }
    if (/^educationHistory\.didYouGraduate\./.test(el.id) && !want.own && want.text !== 'Yes') return false;   // "No" for somebody who is still at it is theirs to say
    if (el.matches('.rw-dropdownlist')) {
      const rows = () => [...document.querySelectorAll(`[id^="${CSS.escape(el.id + '__listbox__option__')}"]`)];
      if (!rows().length) press(el);
      const hits = (await until(() => rows().length && rows(), 1500) || []).filter((row) => want.test(oneLine(row.textContent)));
      if (hits.length !== 1) { if (rows().length) press(el); return false; }
      press(hits[0]);
      return !!await until(() => want.test(line(el.querySelector('.rw-input'))), 1000);
    }
    if (!el.closest('.pcty-input-select-full-container')) return undefined;
    if (!/^(state|country)$/.test(key) && !want.own) return false;
    el.focus();
    put(el, want.text);
    const row = await until(() => [...document.querySelectorAll(`[id^="${CSS.escape(el.id)}-select-row-"]`)].find((each) => want.test(oneLine(each.textContent))), 2500);
    if (row) { press(row); await wait(80); }
    else put(el, '');
    el.blur();
    return !!await until(() => want.test(shown(el)), 800);
  },
  // the page sends the file off, and if its reader is still on it writes in the form. Go on when nothing has moved for a while
  afterAttach: async (area, { wait }) => {
    const now = () => [...document.querySelectorAll('#app input[type="text"], #app textarea')].map((el) => el.id + el.value).join('|') + line(document.querySelector('#btn-resume')?.closest('.rounded-box'));
    let last = '', still = 0;
    for (const end = Date.now() + 15000; Date.now() < end && still < 5; await wait(250)) { const next = now(); still = next === last && ![...document.querySelectorAll('.loader, .loading-spinner')].some(seen) ? still + 1 : 0; last = next; }
    entries.clear();
  },
  done: (form) => ![...form.querySelectorAll('.form-error')].some(seen) &&
    [...form.querySelectorAll('input:not([type="hidden"]), textarea, .rw-dropdownlist')].filter((el) => el.type !== 'file' && !el.closest('[role="dialog"]')).every((el) => {
      const { question, value } = globalThis.applySites.paylocity;
      if (!/\*$/.test(question(el))) return true;
      if (/^(radio|checkbox)$/.test(el.type)) return el.name ? !!form.querySelector(`input[name="${CSS.escape(el.name)}"]:checked`) : el.checked;
      return !!(value({ el }) ?? el.value.trim());
    }),
  // SEEN: after a send the page goes to /Jobs/Success/<job> and says "Your application has been received! Thank you for applying."
  // That page opens for anyone who types the address, so it only means something in the tab where the person just sent the form.
  received: () => {
    const text = document.body.innerText;
    return /^\/recruiting\/jobs\/success\/\d+/i.test(location.pathname) && !document.querySelector('[data-automation-id="btnSubmit"], [data-automation-id="btnNext"]') && /your application has been received/i.test(text) ? text : '';
  },
  stop: () => {
    if (seen(document.querySelector('iframe[src*="/bframe"], iframe[src*="challenges.cloudflare.com"], iframe[src*="hcaptcha.com/captcha"]'))) return 'captcha';
    if (seen(document.querySelector('input[autocomplete="one-time-code"]'))) return 'code';
    return seen(document.querySelector('input[type="password"]')) ? 'signin' : null;
  }
};
})();
