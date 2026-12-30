// Phenom: the employer's own address (careers.x.com/us/en/job/...), a wizard of 3 to 8 steps with only the current one in the page.
// Read hourly/REPORT.md first. About a third of the employers looked at hand the person over to another system at Apply: handover() says which.
// Terms: a career site is under the employer's own terms, not Phenom's (phenom.com/terms--conditions covers phenom.com only). robots.txt of every
// site looked at keeps automatic readers out of /apply, so sending by itself stays off.
(() => {
  // Only sites whose job page or apply page was looked at (the last 13 on December 30, 2026: it is Phenom's own form there). Any other company address: the person clicks our icon, which lets us into that one tab (activeTab), and the page itself tells (below)
  const KNOWN = /^(jobs\.(bswhealth|merck|ssmhealth)\.com|careers\.(bonsecours|cisco|dhl|gehealthcare|gene|justeattakeaway|rtx|truist)\.com|talent\.lowes\.com|www\.jobs-ups\.com|careers\.cencora\.com|careers\.dfwairport\.com|careers\.drivenbrands\.com|careers\.flooranddecor\.com|careers\.honda\.com|careers\.niagarawater\.com|careers\.onelineage\.com|careers\.skechers\.com|hdsupply\.jobs|jobs\.advanceautoparts\.com|jobs\.kuehne-nagel\.com|jobs\.newbalance\.com|workwithus\.circlek\.com)$/;
  const code = () => globalThis.document ? [...document.scripts].find((script) => !script.src && /phApp\s*=/.test(script.textContent))?.textContent || '' : '';
  const PATH = /^\/([a-z]{2,6}|global)\/([a-z]{2}(?:-[a-z]{2})?)\/(?:job\/([^/]+)|(?:hvh)?apply(?=$|\/))/i;
  // job 26021052 is BSWHUS26021052EXTERNALENUS in the form's address: both must give the same key
  const bare = (id) => id.replace(/^(?:[A-Z]{4}|[A-Z]{6})(?:US|GLOBAL|CA|GB|UK|EU|AU|IN)(?=[A-Z0-9-]*\d)/, '').replace(/(EXTERNAL|INTERNAL)?[A-Z]{2}(US|GLOBAL|CA|GB|UK|AU|IN)(EXTERNAL)?$/, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  const form = () => { const it = document.querySelector('form.rjsf'); return it?.querySelector('input:not([type="hidden"]),select,textarea') ? it : null; };   // the terms page has a form with one button only
  const resume = () => document.querySelector('.resume-upload-wrapper');
  const groups = { experienceData: 'job', educationData: 'school', certificateData: 'license' };
  const PARTS = {
    job: { title: 'title', companyName: 'company', location: 'place', 'fromTo.startDate': 'start', startDate: 'start', 'fromTo.endDate': 'end', endDate: 'end', description: 'duties', roleDescription: 'duties', currentlyWorkHere: 'current' },
    school: { schoolName: 'name', otherSchoolName: 'name', degree: 'degree', educationLevel: 'degree', fieldOfStudy: 'field', otherFieldOfStudy: 'field', 'fromTo.endDate': 'end', degreeLevel: 'graduated' }
  };
  const LICENSE = [['name', /^(certification|certificate name|license)$/i], ['number', /^(number(\/id)?|(certificate|certification|license) number)$/i], ['issued', /^issued? date$/i], ['expires', /^expir\w* date$/i]];   // the ids say other things than the labels here
  const spot = (id) => { const hit = String(id).match(/^(experienceData|educationData|certificateData)\[(\d+)\]\.(.+)$/); return hit && { list: groups[hit[1]], at: +hit[2], name: hit[3], group: hit[1] }; };
  const FIXED = { firstName: 'first', lastName: 'last', city: 'city', region: 'state', state: 'state', postalCode: 'zip', zipCode: 'zip', addressLine1: 'street', address: 'street', addressLine2: 'street2', country: 'country', email: 'email', mobileNumber: 'phone', 'phoneWidget.phoneNumber': 'phone', 'phoneWidget.countryPhoneCode': 'phoneCode', phoneCountrycode: 'phoneCode', middleName: 'middle', 'socialMediaAccountData.linkedin': 'linkedin', 'websites.website': 'website', 'websites[0].website': 'website' };
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const isDate = (el) => !!el.closest?.('.react-datepicker__input-container');

  async function pickDate(el, when, { press, put, until, wait }) {   // a typed date does not reach the form, only a pick does
    const need = el.placeholder || '';
    if (/d/i.test(need) && !when.day || /m/i.test(need) && !when.month) return false;   // it wants more than we know
    const box = () => document.querySelector('.react-datepicker');
    const aside = document.querySelector('form.rjsf h3') || document.body;
    if (box()) { press(aside); await until(() => !box(), 600); }
    if (box()) return false;   // another calendar is still open: a pick could land in the wrong field
    press(el);
    const open = await until(box, 1200);
    if (!open) return false;
    const close = async () => { if (box()) { press(aside); el.blur(); await until(() => !box(), 600); } return false; };
    const arrows = async (shows, most) => { for (let i = 0; i < most; i++) { const by = shows(); if (!by) return true; const arrow = box()?.querySelector(`.react-datepicker__navigation--${by < 0 ? 'previous' : 'next'}`); if (!arrow || !press(arrow)) return false; await wait(30); } return !shows(); };
    const years = open.querySelector('select.range-select,select.react-datepicker__year-select');
    if (years) { if (![...years.options].some((option) => option.value === String(when.year))) return close(); put(years, String(when.year)); await wait(60); }
    let cell;
    if (open.querySelector('.react-datepicker__year--container')) {
      const cells = () => [...box().querySelectorAll('.react-datepicker__year-text')], first = () => +cells()[0]?.textContent || 0;
      if (!await arrows(() => { const now = first(); return !now ? 0 : when.year < now ? -1 : when.year > now + 11 ? 1 : 0; }, 12)) return close();
      cell = cells().find((each) => each.textContent.trim() === String(when.year));
    } else if (open.querySelector('.react-datepicker__monthPicker,.react-datepicker__month-text')) {
      if (!when.month) return close();
      if (!years && !await arrows(() => Math.sign(when.year - (+box().querySelector('.react-datepicker-year-header')?.textContent || when.year)), 60)) return close();
      if (!years && +box().querySelector('.react-datepicker-year-header')?.textContent !== when.year) return close();
      cell = [...box().querySelectorAll('.react-datepicker__month-text')].find((each) => each.textContent.trim().slice(0, 3).toLowerCase() === MONTHS[when.month - 1]);
    } else {
      const months = open.querySelector('select.react-datepicker__month-select');
      if (!when.day || !years || !months) return close();   // a calendar with arrows only is the person's
      put(box().querySelector('select.react-datepicker__month-select'), String(when.month - 1)); await wait(60);
      cell = [...box().querySelectorAll('.react-datepicker__day:not(.react-datepicker__day--outside-month)')].find((each) => each.textContent.trim() === String(when.day));
    }
    if (!cell) return close();
    press(cell);
    await wait(80);
    return true;
  }

  (globalThis.applySites ||= {}).phenom = {
    id: 'phenom', name: 'Phenom',
  origins: ['https://jobs.bswhealth.com/*', 'https://jobs.merck.com/*', 'https://jobs.ssmhealth.com/*', 'https://careers.bonsecours.com/*', 'https://careers.cisco.com/*', 'https://careers.dhl.com/*', 'https://careers.gehealthcare.com/*', 'https://careers.gene.com/*', 'https://careers.justeattakeaway.com/*', 'https://careers.rtx.com/*', 'https://careers.truist.com/*', 'https://talent.lowes.com/*', 'https://www.jobs-ups.com/*', 'https://careers.cencora.com/*', 'https://careers.dfwairport.com/*', 'https://careers.drivenbrands.com/*', 'https://careers.flooranddecor.com/*', 'https://careers.honda.com/*', 'https://careers.niagarawater.com/*', 'https://careers.onelineage.com/*', 'https://careers.skechers.com/*', 'https://hdsupply.jobs/*', 'https://jobs.advanceautoparts.com/*', 'https://jobs.kuehne-nagel.com/*', 'https://jobs.newbalance.com/*', 'https://workwithus.circlek.com/*'],
    host: { test: (name) => KNOWN.test(name) || /phApp\s*=/.test(code()) || !!globalThis.document?.querySelector('form.rjsf') },
    // the job's own page, never straight to the form: only the page knows who really takes the application
    open: (url) => { const hit = url.pathname.match(PATH); return !hit ? '' : hit[3] ? url.origin + url.pathname : /[?&]jobSeqNo=/.test(url.search) ? url.origin + url.pathname + '?jobSeqNo=' + encodeURIComponent(url.searchParams.get('jobSeqNo')) : ''; },
    key: (url) => { const hit = url.pathname.match(PATH); return hit ? bare(hit[3] ? decodeURIComponent(hit[3]) : url.searchParams.get('jobSeqNo') || '') : ''; },
    // on the job page: null while unknown, otherwise { here } or the system and address the Apply button leads to
    handover: () => {
      const text = code(), outside = text.match(/"externalApply"\s*:\s*(true|false)/)?.[1];
      if (!outside) return null;
      const system = text.match(/"ats"\s*:\s*"(\w+)"/)?.[1]?.toLowerCase() || '';
      if (outside === 'false') return { here: true, behind: system };
      let link = ''; try { const url = new URL(JSON.parse(`"${text.match(/"applyUrl"\s*:\s*"((?:[^"\\]|\\.)*)"/)?.[1] || ''}"`)); if (url.protocol === 'https:') link = url.href; } catch (_) { /* no usable address */ }
      return { here: false, system: /workday/.test(system + link) ? 'workday' : /avature/.test(system + link) ? 'avature' : system, link };
    },
    form: () => { const it = form(), file = resume(); let box = it; while (box && file && !box.contains(file)) box = box.parentElement; return box; },
    step: () => { const at = new URLSearchParams(location.search); return form() ? [at.get('step') || '1', at.get('stepname') || '', ...['experienceData', 'educationData', 'certificateData'].map((name) => new Set([...document.querySelectorAll(`[id^="${name}["]`)].map((el) => el.id.match(/\[(\d+)\]/)[1])).size)].join('/') : ''; },   // one more job or school in the page is a new step: it is filled in too
    submit: (box) => box.querySelector('button#submit,form.rjsf button.btn-submit'),
    next: (box) => box.querySelector('button#submit,button.btn-submit') ? null : box.querySelector('button#next'),
    done: (box) => !box.querySelector('.error-message,.has-error,[aria-invalid="true"]') && ![...box.querySelectorAll('input[required],select[required],textarea[required],[aria-required="true"]')].some((el) => /radio|checkbox/.test(el.type) ? ![...box.querySelectorAll('input')].some((each) => each.name === el.name && each.checked) && !el.checked : !el.value),
    autopilot: false,
    // needs its own address and its own words, and the form gone. Address and words are a guess until a real one was seen
    received: () => { const text = document.querySelector('main')?.innerText || document.body.innerText; return !document.querySelector('form.rjsf') && /\/(applythankyou|thankyou|applyconfirmation|apply-?success)\b/i.test(location.pathname) && /thank(s| you) for (applying|your (application|interest))|application (has been |was )?(successfully )?(submitted|received)/i.test(text) && !/no longer|closed|please fix|not (been )?submitted|could not/i.test(text) ? text : ''; },
    stop: () => {
      if ([...document.querySelectorAll('iframe[src*="recaptcha/api2/bframe"],iframe[src*="hcaptcha.com"],iframe[src*="challenges.cloudflare.com"],iframe[title*="challenge" i]')].some((el) => el.getClientRects().length && el.offsetHeight > 40 && getComputedStyle(el).visibility !== 'hidden') || /request blocked/i.test(document.title + (document.body?.innerText || '').slice(0, 300))) return 'captcha';
      if (document.querySelector('[id^="emailOtpWidget"],input[autocomplete="one-time-code"]')) return 'code';
      return document.querySelector('input[type="password"]') ? 'signin' : null;
    },

    question: (el) => {
      if (el.type === 'file') return resume()?.contains(el) ? (document.querySelector('.resume-name,[class*="resume-name"],[class*="resumeName"]')?.textContent.trim() ? 'Attached file' : 'Resume') : '';
      if (!el.closest('form.rjsf')) return 'Not part of this application';
      if (el.type === 'checkbox' && el.closest('.checkboxes')) return el.closest('.form-group')?.querySelector('.control-label')?.textContent || '';
      return '';
    },
    group: (el) => el.closest('.checkboxes')?.id || el.id,   // "Current Job" stands in every row: each is its own question
    skip: (el) => !!el.closest('.react-datepicker') || (!el.closest('form.rjsf') && !resume()?.contains(el)),
    required: (item) => item.kind === 'file' ? !!document.querySelector('.resume-section .required') : undefined,
    fields: (item) => {
      if (spot(item.name)) return 'none';   // the engine alone would put the first job in every row
      if (/^(jsqData|dqData|psqData|additionalJsqData|secondaryJsqData)\./.test(item.name)) return undefined;
      return FIXED[item.name.replace(/^cntryFields\./, '')];
    },
    row: (item) => {
      const at = spot(item.name);
      if (!at) return null;
      return { list: at.list, at: at.at, part: at.list === 'license' ? LICENSE.find(([, pattern]) => pattern.test(item.label || item.ask.replace(/\s*\*$/, '')))?.[0] || '' : PARTS[at.list][at.name] || '' };
    },
    rows: (list) => {
      const group = Object.keys(groups).find((name) => groups[name] === list), out = [];
      for (const el of document.querySelectorAll(`form.rjsf [id^="${group}["]`)) {
        const at = spot(el.id); if (!at || !('value' in el)) continue;
        const row = out[at.at] ||= {}, label = document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent.replace(/\s*\*$/, '').trim() || '';
        const part = list === 'license' ? LICENSE.find(([, pattern]) => pattern.test(label))?.[0] : PARTS[list][at.name];
        if (/^(title|company|name|number)$/.test(part)) row[part] = el.value;
      }
      return Array.from(out, (row) => row || {});
    },
    options: '.react-datepicker__input-container input,.react-datepicker__month-text,.react-datepicker__year-text,.react-datepicker__day,form.rjsf h3,form.rjsf input[type="radio"],form.rjsf input[type="checkbox"]',
    openers: '.react-datepicker__navigation,.rbt-menu a.dropdown-item[role="option"]',
    fill: async (item, want, key, tools) => {
      const { el, all } = item, { press, put, until, wait, norm } = tools;
      if (item.kind === 'choice') {
        const words = (each) => each.closest('label')?.textContent || '';
        if (want.off) { if (el.checked) press(el); await wait(60); return true; }
        if (el.type === 'radio') { const hits = all.filter((each) => want.test(words(each))); if (hits.length !== 1) return false; press(hits[0]); await wait(60); return true; }
        if (all.length === 1) { if (want.text !== 'Yes') return false; if (!el.checked) press(el); await wait(60); return document.getElementById(el.id)?.checked || false; }
        const picks = String(want.text).split(/\s*,\s*/).map((part) => all.filter((each) => norm(words(each)) === norm(part)));
        if (picks.some((hits) => hits.length !== 1)) return false;   // all of them or none
        for (const [each] of picks) { if (!each.checked) press(each); await wait(60); }
        return true;
      }
      if (isDate(el)) return want.when ? pickDate(el, want.when, tools) : want.text && /^\d{4}$/.test(want.text) ? pickDate(el, { year: +want.text }, tools) : false;
      if (el.type === 'date') { if (!/^\d{4}-\d\d-\d\d$/.test(want.text || '')) return false; put(el, want.text); await wait(60); return el.value === want.text; }
      if (item.kind === 'select') {
        await until(() => [...el.options].some((option) => option.value) || !el.isConnected, 4000);
        if (item.name !== 'country') return undefined;
        const hits = [...el.options].filter((option) => option.value && want.test(option.textContent));
        if (hits.length !== 1) return false;
        put(el, hits[0].value);
        // the country's own fields are asked for 0.3 s later, and answers in between can drop that request
        const names = () => [...document.querySelectorAll('form.rjsf input,form.rjsf select')].map((each) => each.id).join();
        const before = names();
        await until(() => names() !== before, 5000); await wait(400);
        return true;
      }
      if (item.kind === 'pick') {
        if (!want.text) return false;
        put(el, want.text);
        const menu = () => [...(el.closest('.rbt')?.querySelectorAll('.rbt-menu .dropdown-item') || [])];
        const hits = await until(() => { const list = menu(); return list.length && !list.some((each) => /searching|loading/i.test(each.textContent)) ? list : null; }, 4000) || [];
        const right = hits.filter((each) => want.test(each.textContent));
        if (right.length !== 1 || !press(right[0])) { put(el, ''); el.blur(); return false; }   // only typed is not an answer here
        await wait(80);
        return want.test(document.getElementById(el.id)?.value);
      }
      return undefined;
    },
    isDay: (item) => isDate(item.el),
    value: (item) => item.kind === 'pick' ? item.el.value.trim() : item.kind === 'file' ? document.querySelector('.resume-name,[class*="resume-name"],[class*="resumeName"]')?.textContent.trim() || undefined : undefined,
    afterAttach: async (area, { wait, until, seen }) => {   // its resume reader writes into this step and the next ones, some time later
      let last = Date.now();
      const watch = new MutationObserver(() => { last = Date.now(); });
      watch.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class', 'value'] });
      await wait(700);
      await until(() => Date.now() - last > 1000 && ![...document.querySelectorAll('.overlaybg')].some(seen), 20000);
      watch.disconnect();
    }
  };
})();
