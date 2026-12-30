// Workable: one page, React. Every control carries data-ui with the field's own id.
// Terms: jobs.workable.com/terms and workable.com/terms have no rule about how a candidate fills in a form. Workable marks applications made
// with automatic tools and uses bot checks (help.workable.com/hc/en-us/articles/35293126257815). We hide nothing and answer no check.
// Sources: markup of 19 employers' public forms (captures, questions only) and the notes of atsfill (MIT). We were turned away from live pages.
(() => {
  const line = (el) => String(el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const byId = (id) => document.getElementById(id);
  const FORM = 'form[data-ui="application-form"]';
  const wrap = (el) => { let now = el; while (now?.parentElement && !now.parentElement.matches('[data-ui="section-fields"]')) now = now.parentElement; return now; };
  const must = (el) => [...(wrap(el)?.querySelectorAll('strong') || [])].some((mark) => mark.textContent.trim() === '*');
  const labelOf = (el) => { const id = el.dataset.ui || el.name; return line(byId((el.getAttribute('aria-labelledby') || el.querySelector?.('[aria-labelledby]')?.getAttribute('aria-labelledby') || '').split(' ')[0]) || byId(id + '_label')); };
  const words = (option) => line(byId((option.getAttribute('aria-labelledby') || '').split(' ').pop()));
  const yes = (text) => /^yes$/i.test(text) ? 'Yes' : /^no$/i.test(text) ? 'No' : text;
  const choices = (el) => [...el.querySelectorAll('[role="radio"],[role="checkbox"]')];
  const on = (el) => choices(el).filter((option) => option.getAttribute('aria-checked') === 'true').map((option) => yes(words(option)));
  const zone = (el) => el.closest('[data-role="dropzone"]');
  const dial = (el) => {   // the country in front of the number: told in a label, or standing there
    const area = el.closest('[data-ui="phone"]'), said = [...(area?.querySelectorAll('button[aria-label]') || [])].map((each) => each.getAttribute('aria-label').match(/\+\d+/)?.[0]).find(Boolean);
    return said || line(area?.querySelector('[role="combobox"],button')).match(/\+\d+/)?.[0] || '';
  };
  const DEGREE = { associate: "Associate's degree", bachelor: "Bachelor's degree", master: "Master's degree", mba: 'Master of Business Administration', md: 'Doctor of Medicine', jd: 'Juris Doctor', phd: 'Doctor of Philosophy' };
  const shown = (el) => !!el && (!el.checkVisibility || el.checkVisibility());
  const pad = (when) => when?.month && when.year ? `${String(when.month).padStart(2, '0')}/${when.year}` : '';

  (globalThis.applySites ||= {}).workable = {
    id: 'workable', name: 'Workable',
  origins: ['https://apply.workable.com/*'],
    host: /^apply\.workable\.com$/,
    open: (url) => { const hit = url.pathname.match(/^(\/[^/]+)?\/j\/[0-9A-F]{10}(?=\/|$)/i); return hit ? url.origin + hit[0] + '/apply/' : ''; },
    key: (url) => (url.pathname.match(/\/j\/([0-9A-F]{10})(?=\/|$)/i)?.[1] || '').toUpperCase(),
    form: () => document.querySelector(FORM),
    question: (el) => {
      const text = labelOf(el) || labelOf(el.closest('[data-ui]') || el);
      return text ? text + (must(el) ? ' *' : '') : '';
    },
    fields: (item) => ({ firstname: 'first', lastname: 'last', email: 'email', phone: 'phone' })[item.name] ||
      (item.name === 'address' && /city/i.test(line(byId('address_helper'))) ? 'cityLine' : undefined),   // the help under it asks for city, region and country, not a street
    extra: (form) => {
      const out = [];
      for (const el of form.querySelectorAll('[data-ui="section-fields"] [data-ui]')) {
        if (el.parentElement.closest('[data-ui]')?.dataset.ui !== 'section-fields') continue;
        const covers = [...el.querySelectorAll('input,textarea,select')], base = { el, ask: labelOf(el), name: el.dataset.ui, required: must(el), covers, note: line(byId(el.dataset.ui + '_helper')) };
        if (el.querySelector('[data-ui="add-section"]')) out.push({ ...base, ask: line(byId(el.dataset.ui + '_label')).replace(/\s*\(Optional\)$/i, ''), required: !byId(el.dataset.ui + '_label')?.querySelector('small'), type: 'history' });
        else if (el.matches('[data-input-type="select"]')) out.push({ ...base, type: 'list' });
        else if (el.matches('[role="radiogroup"],[role="group"]')) out.push({ ...base, type: el.matches('[role="group"]') ? 'many' : 'one', many: el.matches('[role="group"]'), options: choices(el).map((option) => yes(words(option))) });
        else if (el.querySelector('[role="checkbox"]')) out.push({ ...base, ask: words(choices(el)[0]) || 'Privacy notice', required: true, section: 'Your consent', type: 'one', options: ['Yes'] });
      }
      return out;
    },
    value: (item) => {
      const { el } = item;
      if (item.type === 'history') return [...el.querySelectorAll(`[data-ui="${el.dataset.ui}-entry"],[data-ui="edit-entry"]`)].map((card) => line(card.matches('[data-ui="edit-entry"]') ? card.closest('li,div') : card)).join('; ');
      if (item.type === 'list') return el.querySelector('[role="combobox"]').value.trim();
      if (item.type) return item.section === 'Your consent' ? (on(el).length ? 'Yes' : '') : on(el).join(' | ');
      if (item.kind === 'file') { const area = zone(el); return area?.querySelector('[data-action="delete"]') ? area.querySelector('[data-role="preview"] img')?.alt || line(area.querySelector('[data-id="filename"]')) : area?.querySelector('section') ? '' : undefined; }
      if (el.type === 'tel') return el.value.trim() ? (/^\s*\+/.test(el.value) ? el.value.trim() : `${dial(el)} ${el.value.trim()}`.trim()) : '';
    },
    options: '[role="option"],[role="radio"],[role="checkbox"],[data-input-type="select"] input[role="combobox"],[data-ui="experience"] input[type="checkbox"]',
    buttons: '[data-ui="add-section"],[data-ui="save-section"],[data-ui="cancel-section"]',
    fill: async (item, want, key, tools) => {
      const { el } = item, { press, until, wait, same } = tools;
      if (item.type === 'history') return false;
      if (item.type === 'list') {
        const input = el.querySelector('[role="combobox"]'), list = () => byId(input.getAttribute('aria-controls'));
        if (want.values?.length > 1) return false;
        press(input);
        const hits = await until(() => { const now = [...(list()?.querySelectorAll('[role="option"]') || [])].filter((option) => want.test(line(option))); return now.length ? now : null; }, 2500) || [];
        if (hits.length === 1) { press(hits[0]); await until(() => want.test(input.value), 900); }
        else { tools.send(input, 'blur', 'focusout'); if (list()) press(input); }
        await until(() => !list(), 1200);   // a closing list still takes what is meant for the field below it
        return want.test(input.value);
      }
      if (item.type) {
        const picks = (want.values || [null]).map((value) => choices(el).filter((option) => value === null ? want.test(yes(words(option))) : same(yes(words(option)), value)));
        if (item.section === 'Your consent') { if (!want.test('Yes')) return false; picks.splice(0, picks.length, choices(el)); }
        if (picks.some((hits) => hits.length !== 1) || (picks.length > 1 && !item.many)) return false;
        for (const [option] of picks) for (let round = 0; round < 3 && option.getAttribute('aria-checked') !== 'true'; round++) { press(option); await until(() => option.getAttribute('aria-checked') === 'true', 700); }   // the first press on a page can get lost
        return picks.every(([option]) => option.getAttribute('aria-checked') === 'true') && on(el).length === picks.length;
      }
      if (el.type === 'tel') {   // the page guesses the country from where the browser is. It has to fit the number
        const digits = want.text.replace(/\D/g, '');
        const whole = /^\s*\+/.test(want.text) ? '+' + digits : dial(el) === '+1' && digits.length >= 10 ? want.text : tools.me?.country === 'US' && digits.length === 10 ? '+1' + digits : '';
        if (!whole) return false;
        tools.put(el, whole);
        tools.send(el, 'blur', 'focusout');
        await wait(150);
        const got = applySites.workable.value(item).replace(/\D/g, '');
        if (got.replace(/^1(?=\d{10}$)/, '') === digits.replace(/^1(?=\d{10}$)/, '')) return true;
        tools.put(el, '');
        return false;
      }
      if (el.placeholder && /^[MDY/]+$/.test(el.placeholder) && /YYYY/.test(el.placeholder)) {
        const day = want.text?.match(/^(\d{4})-(\d\d)-(\d\d)$/);
        if (!day) return false;
        const text = el.placeholder.replace('YYYY', day[1]).replace('MM', day[2]).replace('DD', day[3]);
        tools.put(el, text);
        tools.send(el, 'blur', 'focusout');
        await wait(60);
        return el.value === text;
      }
    },
    afterAttach: async (area, { until, wait }) => {   // a second file would push out one that is still going up
      const box = zone(area) || area;
      await until(() => box.querySelector('[data-action="delete"]'), 15000);
      await wait(200);
    },
    // "+ Add" opens a small form with its own Save. What stands in it is known from Workable's field list, not from a page we saw
    history: async ({ form, me, tools }) => {
      const report = { filled: [], left: [] };
      for (const item of applySites.workable.extra(form).filter((each) => each.type === 'history')) {
        const live = () => applySites.workable.extra(applySites.workable.form() || form).find((each) => each.name === item.name)?.el || item.el, jobs = item.name === 'experience', list = jobs ? me.jobs : item.name === 'education' ? me.schools : [];
        const skip = (label) => report.left.push({ label, required: item.required, el: live() });
        const heads = [], cards = () => { const now = applySites.workable.extra(applySites.workable.form() || form).find((each) => each.name === item.name); return now ? applySites.workable.value(now) : ''; };
        if (cards()) { report.left.push({ label: item.ask, required: item.required, el: live(), byPage: true }); continue; }
        for (const each of list) {
          const add = live().querySelector('[data-ui="add-section"]'), head = jobs ? each.title : each.school;
          const input = (label) => [...live().querySelectorAll('input,textarea')].find((field) => shown(field) && tools.same(tools.oneLine(field.labels?.[0]?.textContent || line(byId((field.getAttribute('aria-labelledby') || '-').split(' ')[0]))).replace(/\s*\(optional\)$/i, ''), label));
          const save = () => live().querySelector('[data-ui="save-section"]');
          if (!head || !shown(add) || !tools.press(add) || !await tools.until(() => save() && input(jobs ? 'Title' : 'School'), 2000)) { skip(`${item.ask}: ${head || 'one entry'}`); continue; }
          const wrote = [];
          const still = jobs && each.current && input('I currently work here');
          if (still && !still.checked) { tools.press(still); await tools.wait(120); }
          const date = (label, when) => { const field = input(label); return field && /^MM\/YYYY$/i.test(field.placeholder) ? pad(when) : ''; };   // no month known, no date
          const plan = jobs ? { Title: each.title, Company: each.company, 'Start date': date('Start date', each.start), 'End date': each.current ? '' : date('End date', each.end) }
            : { School: each.school, 'Field of study': each.field, Degree: DEGREE[each.kind], 'End date': each.open ? '' : date('End date', each.end) };
          for (const [label, value] of Object.entries(plan)) { const field = input(label); if (!field || !value || field.disabled) continue; tools.put(field, value); tools.send(field, 'blur', 'focusout'); wrote.push([label, value]); }
          await tools.wait(200);
          const good = wrote.every(([label, value]) => input(label)?.value === value) && (!still || !!input('I currently work here')?.checked);
          const before = cards();
          const saved = good && tools.press(save()) && await tools.until(() => cards() !== before && !shown(save()) && cards().includes(head), 2500);
          if (saved) heads.push(head);
          else { const cancel = live().querySelector('[data-ui="cancel-section"]'); if (shown(cancel)) { tools.press(cancel); await tools.until(() => !shown(cancel), 1200); } skip(`${item.ask}: ${head}`); }
        }
        const value = cards();
        if (heads.length) report.filled.push({ key: 'history', label: item.ask, value, el: live(), check: () => cards() === value && heads.every((head) => value.includes(head)) });
      }
      return report;
    },
    // no required question of our own kinds is open. Also holds Autopilot back on an engine that does not know extra()
    done: () => { const own = applySites.workable, form = own.form(); return !!form && own.extra(form).every((each) => each.drop || !each.required || !!own.value({ kind: 'own', ...each })); },
    submit: (form) => form?.querySelector?.('[data-ui="apply-button"]') || document.querySelector('[data-ui="apply-button"]'),
    // the thank-you takes the place of the form, on the same page
    received: (text) => !document.querySelector(FORM) && !document.querySelector('[data-ui="apply-button"]') && text.match(/thank you[!.]?\s*your application (has been|was) submitted( successfully)?/i)?.[0] || '',
    closed: () => !document.querySelector(FORM) && /no longer (available|open|accepting)|this job (has been|is) (closed|archived)/i.test(line(document.body).slice(0, 900)),
    refused: () => [...document.querySelectorAll('[role="alert"],[data-ui="form-error"],[data-ui="toast"]')].filter((el) => shown(el) && /issues? with your application|could not|couldn't|went wrong|required|failed/i.test(line(el))).map(line).join(' '),
    stop: () => [...document.querySelectorAll('[id^="turnstile-container"],iframe[src*="challenges.cloudflare.com"]')].some((el) => { const area = el.getBoundingClientRect(); return shown(el) && area.height > 30 && area.width > 100; }) ? 'captcha' : null
  };
})();
