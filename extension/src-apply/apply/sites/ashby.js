// Ashby: one page, React, no <form> tag. Every change is saved at Ashby at once, the final button only hands it in.
// Terms: ashbyhq.com/terms is for employers and says nothing about how a candidate fills in a form. Ashby scores every submission with an
// invisible bot check and can refuse it after Submit (docs.ashbyhq.com/job-board-application-spam-protection). We say so, we never dodge it.
// Sources: 40 public forms looked at on 2026-12-30, Ashby's own public page code, and the notes of atsfill (MIT).
(() => {
  const A = '.ashby-application-form-';
  const ENTRY = '[data-field-path]', TITLE = A + 'question-title';
  const line = (el) => String(el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const box = (el) => el.closest(ENTRY);
  const titleOf = (entry) => entry?.querySelector(TITLE);
  const must = (entry) => /_required_/.test(titleOf(entry)?.className || '') || !!entry?.querySelector('[required]');
  const YESNO = A + 'input-yesno', RADIO = A + 'input-radio-group', CHECKS = A + 'input-checkbox-group', SCHOOLS = A + 'input-education-entry';
  const DEGREE = { associate: "Associate's degree", bachelor: "Bachelor's degree", master: "Master's degree", mba: 'Master of Business Administration', md: 'Doctor of Medicine', jd: 'Juris Doctor', phd: 'Doctor of Philosophy' };

  // what the page itself holds: React writes its own state in aria-pressed and data-checked. The hidden inputs can say something else
  const chosen = (item) => item.type === 'yesno' ? [...item.el.querySelectorAll(YESNO + '-option[aria-pressed="true"]')].map(line)
    : [...item.el.querySelectorAll(`${RADIO}-option[data-checked],${CHECKS}-option[data-checked]`)].map((option) => line(option.querySelector('label')));

  async function pick(el, typed, test, { put, press, until, wait, send }, name = line) {
    put(el, typed);
    const popup = () => document.querySelector(A + 'input-autocomplete-popup');
    const list = () => popup() && !popup().querySelector(A + 'input-autocomplete-popup-loading') ? [...popup().querySelectorAll('[role="option"]')].filter((option) => test(name(option))) : [];
    let hits = await until(() => { const now = list(); return now.length ? now : null; }, 5000) || [];
    if (hits.length) { await wait(350); hits = list(); }   // the list of an earlier letter can still be on its way out
    if (new Set(hits.map(name)).size === 1 && press(hits[0]) && await until(() => el.getAttribute('aria-expanded') !== 'true' && test(el.value), 1500)) {
      send(el, 'blur', 'focusout');   // leaving the box puts back what is really chosen
      await wait(60);
      if (test(el.value)) return true;
    }
    put(el, '');
    send(el, 'blur', 'focusout');
    return false;
  }

  (globalThis.applySites ||= {}).ashby = {
    id: 'ashby', name: 'Ashby',
  origins: ['https://jobs.ashbyhq.com/*'],
    host: /^jobs\.ashbyhq\.com$/,
    open: (url) => /^\/[^/]+\/[0-9a-f]{8}-[0-9a-f-]{27}/.test(url.pathname) ? url.origin + url.pathname.match(/^\/[^/]+\/[0-9a-f]{8}-[0-9a-f-]{27}/)[0] + '/application' : '',
    key: (url) => url.pathname.match(/^\/[^/]+\/([0-9a-f]{8}-[0-9a-f-]{27})/)?.[1] || '',
    form: () => {   // the questions, and a survey that some employers add below them
      const parts = [...document.querySelectorAll(A + 'container')].filter((part) => part.querySelector(ENTRY));
      if (!parts.length || !document.querySelector(A + 'submit-button')) return null;
      let all = parts[0];
      while (!parts.every((part) => all.contains(part))) all = all.parentElement;
      return all;
    },
    question: (el) => {
      if (el.closest(A + 'autofill-pane')) return 'Autofill from resume';   // Ashby's own reader. We never feed it: it guesses
      const consent = el.closest(A + 'texting-consent-description');
      if (consent) return 'Consent to text messages: ' + (line(el.closest('li')?.querySelector('p')) || el.name);
      const entry = box(el);
      return entry ? line(titleOf(entry)) + (must(entry) ? ' *' : '') : '';
    },
    extra: (form) => {
      const out = [];
      for (const entry of form.querySelectorAll(ENTRY)) {
        const el = entry.querySelector(`${YESNO},${RADIO},${CHECKS}`);
        const base = { ask: line(titleOf(entry)), name: entry.dataset.fieldPath, required: must(entry), note: line(entry.querySelector(A + 'question-description')), covers: [...entry.querySelectorAll('input,select,textarea')] };
        if (entry.querySelector(SCHOOLS) || /-school$/.test(entry.querySelectorAll(TITLE)[1]?.htmlFor || '')) out.push({ ...base, el: entry, type: 'history' });
        else if (el) {
          const type = el.matches(YESNO) ? 'yesno' : el.matches(RADIO) ? 'one' : 'many';
          const options = type === 'yesno' ? ['Yes', 'No'] : [...el.querySelectorAll(`${RADIO}-option label,${CHECKS}-option label`)].map(line);
          const heading = entry.closest('.ashby-survey-form-container') ? line(entry.closest('.ashby-survey-form-container').querySelector(A + 'section-header-title')) + ' survey, voluntary' : '';
          out.push({ ...base, el, type, options, many: type === 'many', section: heading });
        }
      }
      return out;
    },
    value: (item) => {
      if (item.type === 'history') return [...item.el.querySelectorAll('input:not([type=checkbox])')].map((el) => el.value.trim()).filter(Boolean).join(', ');
      if (item.type) return chosen(item).join(' | ');
      if (item.kind === 'file') {
        const files = [...(box(item.el)?.querySelectorAll(A + 'input-file-item') || [])];
        return files.length ? files.filter((file) => file.querySelector(A + 'input-file-item-delete')).map((file) => line(file.querySelector(A + 'input-file-item-name'))).join(', ') : undefined;
      }
      if (item.kind === 'pick') return item.el.getAttribute('aria-expanded') === 'true' ? '' : item.el.value.trim();   // typed is not chosen
      if (item.el.matches?.(A + 'input-date')) { const day = item.el.value.match(/^(\d\d)\/(\d\d)\/(\d{4})$/); return day ? `${day[3]}-${day[1]}-${day[2]}` : item.el.value.trim(); }
    },
    isDay: (item) => !!item.el.matches?.(A + 'input-date'),
    options: `[role="option"],${RADIO}-option label,${CHECKS}-option label,input[id$="-isCurrent"]`,
    buttons: `${YESNO}-option`,
    // Ashby's "+ Add Education" says no type, so the browser calls it a submit button. There is no <form> on the page, and it only adds an entry
    taps: `${A}input-education-add,${A}input-education-add button`, inner: ENTRY,
    fill: async (item, want, key, tools) => {
      const { press, until, put, send, wait } = tools;
      if (item.type === 'history' || (key === 'answer' && item.note && !want.all && !want.own)) return false;   // a text below can turn a question round
      if (item.type) {
        const all = item.type === 'yesno' ? [...item.el.querySelectorAll(YESNO + '-option')] : [...item.el.querySelectorAll('label')].filter((label) => label.closest(`${RADIO}-option,${CHECKS}-option`));
        const picks = want.values ? want.values.map((value) => all.filter((option) => tools.same(line(option), value))) : [all.filter((option) => want.test(line(option)))];
        if (picks.some((hits) => hits.length !== 1) || (picks.length > 1 && !item.many)) return false;
        const goal = picks.map(([option]) => line(option));
        for (let round = 0; round < 3 && chosen(item).join() !== goal.join(); round++) {
          for (const [option] of picks) if (!chosen(item).includes(line(option))) { press(option); await until(() => chosen(item).includes(line(option)), 900); }
          await wait(80);
        }
        return chosen(item).length === goal.length && goal.every((text) => chosen(item).includes(text));
      }
      if (item.kind === 'pick') {
        if (!want.text) return false;
        const long = key === 'state' && globalThis.applyPerson?.STATES[want.text];   // the box searches the choices as they are written: "GA" finds no Georgia
        return await pick(item.el, long || want.text, want.test, tools) || (key === 'cityLine' && await pick(item.el, want.text.split(',')[0], want.test, tools));
      }
      if (item.el.matches?.(A + 'input-date')) {
        if (!/^\d{4}-\d\d-\d\d$/.test(want.text || '')) return false;
        put(item.el, want.text.replace(/(\d+)-(\d+)-(\d+)/, '$2/$3/$1'));
        send(item.el, 'blur', 'focusout');
        await wait(80);
        return site().value(item) === want.text;
      }
    },
    afterAttach: async (area, { until, wait }) => {   // the file goes up first, and the page saves again after that
      const entry = box(area) || area;
      await until(() => entry.querySelector(A + 'input-file-item-delete'), 15000);
      await wait(400);
    },
    // schools: only into an empty list, and only a school Ashby knows. The rest of an entry is not kept without it
    history: async ({ form, me, tools }) => {
      const report = { filled: [], left: [] }, checks = [];
      const item = site().extra(form).find((each) => each.type === 'history');
      if (!item || site().value(item) || !me.schools.length) return report;
      const { el: entry } = item, repeat = entry.querySelector(A + 'input-education-add');
      const part = (root, name) => [...root.querySelectorAll('input,div[id],[id]')].find((el) => el.id.endsWith('-' + name));
      const list = () => repeat ? [...entry.querySelectorAll(SCHOOLS)] : [entry];
      const schools = repeat ? me.schools : me.schools.slice(0, 1);
      for (let i = 0; i < schools.length; i++) {
        if (!list()[i]) { const add = repeat.matches('button') ? repeat : repeat.querySelector('button') || repeat; await tools.until(() => !add.disabled, 2000); tools.tap(add); await tools.until(() => list()[i], 1500); }
        const root = list()[i], school = schools[i];
        if (!root) break;
        const search = root.querySelector('input[role="combobox"]');
        // a found school shows its country and web address on the same row: the first part is the name
        if (!search || !school.school || !await pick(search, school.school, (text) => tools.same(text, school.school), tools, (row) => line(row.querySelector('span') || row))) { report.left.push({ label: item.ask + ': ' + (school.school || 'school'), required: item.required && i === 0, el: search || entry }); continue; }
        const wrote = [search.value];
        const text = (name, value) => { const el = part(root, name); if (!el || !value || el.disabled) return; tools.put(el, value); tools.send(el, 'blur', 'focusout'); if (el.value === value) wrote.push(value); };
        text('degree', DEGREE[school.kind]);
        text('major', school.field);
        const now = new Date(), still = school.open && (!school.end || school.end.year > now.getFullYear() || (school.end.year === now.getFullYear() && school.end.month > now.getMonth() + 1));
        const student = part(root, 'isCurrent');
        if (still && student && !student.checked) { tools.press(student); await tools.wait(60); if (student.checked) wrote.push('Still a student'); }
        const [month, year] = part(root, 'endDate')?.querySelectorAll('select') || [];
        if (!school.open && school.end?.month && month && year) { tools.put(month, String(school.end.month)); tools.put(year, String(school.end.year)); wrote.push(`${school.end.month}/${school.end.year}`); }   // a year alone is not a date here
        checks.push(() => tools.same((list()[i]?.querySelector('input[role="combobox"]') || search).value, wrote[0]));
      }
      const now = () => { const block = site().extra(site().form() || form).find((each) => each.type === 'history'); return block ? site().value(block) : ''; }, value = now();
      if (checks.length) report.filled.push({ key: 'history', label: item.ask, value, el: entry, check: () => now() === value && checks.every((check) => check()) });
      return report;
    },
    // no required question of our own kinds is open. Also holds Autopilot back on an engine that does not know extra()
    done: () => { const own = applySites.ashby, form = own.form(); return !!form && own.extra(form).every((each) => each.drop || !each.required || !!own.value({ kind: 'own', ...each })); },
    submit: () => document.querySelector(A + 'submit-button'),
    // Same address before and after: Ashby puts its success box in the place of the form.
    // The words can be the company's own, so the box is the sign and its words are only passed on
    received: () => {
      const done = document.querySelector(A + 'success-container [role="status"]');
      return done && !document.querySelector(A + 'submit-button') && !document.querySelector(ENTRY) && !document.querySelector(A + 'failure-container') ? line(done.querySelector('p') || done) : '';
    },
    closed: () => !document.querySelector(ENTRY) && !document.querySelector(A + 'success-container') && /job not found|no longer (open|available|accepting)/i.test(line(document.body).slice(0, 900)),
    refused: () => {
      const no = document.querySelector(`${A}blocked-application-container [role="alert"],${A}failure-container [role="alert"],${A}failure-container`);
      return no ? line(no) : '';
    },
    stop: () => [...document.querySelectorAll('iframe[src*="recaptcha"][src*="bframe"],iframe[src*="challenges.cloudflare.com"]')].some((frame) => { const area = frame.getBoundingClientRect(); return area.width > 100 && area.height > 100 && area.top > -500 && getComputedStyle(frame).visibility !== 'hidden'; }) ? 'captcha' : null
  };
  const site = () => globalThis.applySites.ashby;
})();
