// SmartRecruiters: two pages (about you, then the company's questions) in one address, Angular over web components with open shadow roots.
// Terms: smartrecruiters.com/legal/terms-of-use has no rule about tools that fill in your own application. It forbids overloading the servers
// and automatic access to other users' data. A bot check (DataDome) guards the form page: when it shows, the person answers it.
// Sources: page data and markup of 17 employers' public forms (captures), developers.smartrecruiters.com, and the notes of atsfill (MIT).
(() => {
  const line = (el) => String(el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const SKIP = 'oc-apply-with-resume,oc-external-providers,[data-test="apply-with-resume-container"]';   // the site's own resume reader and sign-ins
  // everything inside, also inside the web components, in the order it stands on the page
  function* walk(root) {
    if (root.shadowRoot) yield* walk(root.shadowRoot);
    for (const el of root.children || []) { if (el.matches(SKIP)) continue; yield el; yield* walk(el); }
  }
  const all = (root, css) => [...walk(root)].filter((el) => el.matches(css));
  const one = (root, css) => { for (const el of walk(root)) if (el.matches(css)) return el; return null; };
  const up = (el, css) => { for (let now = el; now; now = now.parentElement || now.getRootNode()?.host) if (now.matches?.(css)) return now; return null; };
  const plain = (host) => [...host.childNodes].filter((node) => node.nodeType === 3 || node.slot === 'label-content').map((node) => node.textContent).join(' ').replace(/\s+/g, ' ').trim();
  const WIDGET = 'spl-input,spl-textarea,spl-autocomplete,spl-multiselect-autocomplete,spl-select,spl-phone-field,spl-number-field,spl-checkbox,spl-radio-group';
  const main = () => document.querySelector('oc-oneclick-form') || document.querySelector('oc-oneclick-form-root') || document.querySelector('oc-app-root') || (document.querySelector('oc-personal-information,sr-screening-questions-form') && document.body);
  const shown = (el) => !!el && (!el.checkVisibility || el.checkVisibility());
  const about = () => shown(document.querySelector('oc-personal-information')), asks = () => shown(document.querySelector('sr-screening-questions-form,oc-screening-questions-form'));
  const footer = (name) => { const host = [...document.querySelectorAll(`[data-test="footer-${name}"]`)].find(shown); return host ? one(host, 'button') || host : null; };

  // the page asks inside its components: <spl-input label="First name">, or a text put into the component's label slot
  function wordsOf(el) {
    for (let host = up(el, WIDGET); host; host = up(host.parentElement || host.getRootNode()?.host, WIDGET)) {
      const text = (host.getAttribute('label') || plain(host) || (host.getAttribute('aria-label') || '').replace(/^Select /, '')).replace(/\s+/g, ' ').trim();
      if (text) return { text, must: host.hasAttribute('required') && host.getAttribute('required') !== 'false', host };
    }
    return null;
  }
  const CARD = '[data-test="question-container"]';
  const typeOf = (card) => [...walk(card)].find((el) => /^SR-QUESTION-FIELD-/.test(el.tagName))?.tagName.slice(18).toLowerCase() || '';
  const marked = (section) => !!section.querySelector('[data-test="section-required-mark"]');
  const outer = (host) => { let top = host; for (let next = up(host.parentElement || host.getRootNode()?.host, WIDGET); next; next = up(next.parentElement || next.getRootNode()?.host, WIDGET)) top = next; return top; };

  function lists(card) {   // the lists of one question. Gender and ethnicity stand together in one
    const seen = new Set();
    return all(card, 'spl-autocomplete,spl-multiselect-autocomplete,spl-select').filter((host) => { const top = outer(host); return !seen.has(top) && seen.add(top) && top === host; });
  }
  const optionsIn = (host) => all(host, 'spl-select-option,[role="option"]').filter((option) => !up(option.parentElement || option.getRootNode()?.host, '[role="option"],spl-select-option'));
  const label = (option) => (option.getAttribute('label') || line(option)).replace(/\s+/g, ' ').trim();
  const many = (host) => host.matches('spl-multiselect-autocomplete');
  const NAMES = {};   // a list with several answers keeps numbers. Their texts are learned from its rows
  const picked = (host) => {
    if (many(host)) {
      const ids = String(host.value || host.getAttribute('value') || '').split(',').filter(Boolean);
      return ids.map((id) => NAMES[host.id + id] || id);
    }
    const input = one(host, 'input');
    return input && input.getAttribute('aria-expanded') !== 'true' && input.value.trim() ? [input.value.trim()] : [];
  };
  async function choose(host, tests, typed, tools) {
    const input = one(host, 'input'), learn = () => optionsIn(host).forEach((option) => { NAMES[host.id + (option.getAttribute('value') || label(option))] = label(option); });
    if (!input) return false;
    if (many(host) && picked(host).length) { tools.press(input); await tools.until(() => optionsIn(host).length, 1500); learn(); }
    for (let i = 0; i < tests.length; i++) {
      if (picked(host).some(tests[i])) continue;
      tools.send(input, 'focus', 'focusin');
      tools.press(input);
      const hits = () => optionsIn(host).filter((option) => shown(option) && tests[i](label(option)));
      let now = await tools.until(() => { const list = hits(); return list.length ? list : null; }, typed[i] ? 500 : 2500) || [];
      if (!now.length && typed[i]) { tools.put(input, typed[i]); now = await tools.until(() => { const list = hits(); return list.length ? list : null; }, 5000) || []; if (now.length) { await tools.wait(350); now = hits(); } }
      if (new Set(now.map(label)).size === 1) { learn(); tools.press(now[0]); await tools.until(() => picked(host).some(tests[i]), 1200); }
      if (!picked(host).some(tests[i])) {
        for (const done of many(host) ? tests.slice(0, i) : []) { tools.put(input, ''); tools.press(input); const row = await tools.until(() => optionsIn(host).find((option) => shown(option) && done(label(option))), 1500); if (row && picked(host).some(done)) tools.press(row); }   // all or nothing
        tools.put(input, ''); tools.send(input, 'blur', 'focusout'); return false; }   // typed is not chosen: never leave it behind
    }
    tools.send(input, 'blur', 'focusout');
    await tools.wait(60);
    return picked(host).length === tests.length && tests.every((test) => picked(host).some(test));
  }

  const FIXED = { 'first-name-input': 'first', 'last-name-input': 'last', 'email-input': 'email', 'confirm-email-input': 'emailAgain', 'linkedin-input': 'linkedin', 'website-input': 'website' };
  const nameOfFile = (el) => {
    const zone = up(el, 'spl-dropzone');
    if (!zone) return '';
    try { const list = JSON.parse(zone.getAttribute('files') || 'null'); if (list?.length) return list.map((file) => file.fileName || file.name).join(', '); } catch (_) { /* no list there */ }
    return all(zone, '.c-spl-file-list-item-name').map(line).join(', ');
  };
  const phoneOf = (el) => { try { return JSON.parse(up(el, 'spl-phone-field').getAttribute('value')) || {}; } catch (_) { return {}; } };

  // the whole number as the page will send it. "+2535550142" is a US number that lost its country: not ours
  const numberOf = (el) => { const { number, internationalFormat, country } = phoneOf(el), text = String(number || internationalFormat || ''); return (country === 'US' || country === 'CA') && /^\+(?!1\d{10}$)/.test(text.replace(/[^\d+]/g, '')) ? 'not a full number' : text; };

  // Experience and Education: "Add" opens a small form, "Save" makes a card of it. New cards go on top, so the oldest is written first
  const HISTORY = {
    jobs: { css: 'oc-experience', what: 'experience', of: (job) => ({ 'job-title-autocomplete': job.title, 'company-autocomplete': job.company }), still: 'experience-current', first: 'job-title-autocomplete' },
    schools: { css: 'oc-education', what: 'education', of: (school) => ({ 'institution-autocomplete': school.school, 'education-major': school.field, 'education-degree': DEGREE[school.kind] }), still: 'education-current', first: 'institution-autocomplete' }
  };
  const DEGREE = { associate: "Associate's degree", bachelor: "Bachelor's degree", master: "Master's degree", mba: 'Master of Business Administration', md: 'Doctor of Medicine', jd: 'Juris Doctor', phd: 'Doctor of Philosophy' };
  const day = (input, when) => !when?.month || !when.year ? '' : input.type === 'month' ? `${when.year}-${String(when.month).padStart(2, '0')}` : /^mm ?\/ ?yyyy$/i.test(input.placeholder) ? `${String(when.month).padStart(2, '0')}/${when.year}` : '';
  const future = (when) => { const now = new Date(); return !when || when.year > now.getFullYear() || (when.year === now.getFullYear() && when.month > now.getMonth() + 1); };

  (globalThis.applySites ||= {}).smartrecruiters = {
    id: 'smartrecruiters', name: 'SmartRecruiters',
  origins: ['https://jobs.smartrecruiters.com/*'],
    host: /^jobs\.smartrecruiters\.com$/,
    // the job's own page. Its "I'm interested" goes on to the form, whose address holds another number: see link()
    open: (url) => { const hit = url.pathname.match(/^\/oneclick-ui\/company\/[^/]+\/publication\/[0-9a-f-]{36}/) || url.pathname.match(/^\/(?!oneclick-ui)[\w-]+\/\d{6,}(-[^/]*)?/); return hit ? url.origin + hit[0] : ''; },
    key: (url) => (url.pathname.match(/\/publication\/([0-9a-f-]{36})/) || url.pathname.match(/^\/[\w-]+\/(\d{6,})/))?.[1] || '',
    // on the job's page: where its form is, from the page's own data. The engine goes there in the same tab
    link: () => {
      const data = [...document.scripts].map((script) => script.textContent.match(/ONECLICKDATA\s*=\s*\{[^}]*?cident:\s*'([\w-]+)'[^}]*?puuid:\s*'([0-9a-f-]{36})'/)).find(Boolean);
      return data ? `https://jobs.smartrecruiters.com/oneclick-ui/company/${data[1]}/publication/${data[2]}?dcr_ci=${data[1]}` : '';
    },
    form: () => {   // looks like a form to the engine, and also sees what is inside the components
      const root = main();
      if (!root || !(about() || asks()) || !(footer('next') || footer('submit'))) return null;
      return root.sureForm ||= {
        get isConnected() { return root.isConnected; },
        querySelectorAll: (css) => all(root, css).filter((el) => !up(el, 'spl-phone-field') || el.type === 'tel').filter((el) => shown(el) || (el.type === 'file' && shown(up(el, 'spl-dropzone,oc-avatar')))),
        querySelector: (css) => one(root, css), contains: (el) => { for (let now = el; now; now = now.parentNode || now.host) if (now === root) return true; return false; }, addEventListener: (...args) => root.addEventListener(...args)
      };
    },
    required: (item) => item.ask === 'Profile photo' ? false : undefined,   // the star beside it belongs to the resume
    question: (el) => {
      if (el.type === 'file') {
        if (up(el, 'oc-avatar')) return 'Profile photo';
        const resume = up(el, 'oc-resume-upload');
        if (resume) return 'Resume' + (marked(resume) ? ' *' : '');
      }
      const words = wordsOf(el);
      return words ? words.text + (words.must || el.getAttribute('aria-required') === 'true' ? ' *' : '') : up(el, CARD) ? 'Question ' + typeOf(up(el, CARD)) : '';
    },
    fields: (item) => {
      if (FIXED[item.name]) return FIXED[item.name];
      if (up(item.el, 'oc-location-autocomplete') && !/post|zip|plz|country/i.test(item.ask)) return 'cityLine';   // some companies ask for a postal code in the same box
      if (up(item.el, 'oc-phone-number')) return 'phone';
    },
    extra: (form) => {
      const out = [];
      const root = main();
      for (const { css, what } of Object.values(HISTORY)) { const el = root.querySelector(css); if (el && shown(el)) out.push({ el, ask: what === 'experience' ? 'Experience' : 'Education', name: 'history-' + what, required: marked(el), type: 'history', what, covers: all(el, 'input,textarea') }); }
      for (const card of all(root, CARD).filter(shown)) {
        const kind = typeOf(card);
        const covers = all(card, 'input,textarea');
        const groups = all(card, 'spl-radio-group');
        for (const el of groups) { const words = wordsOf(el); out.push({ el, ask: words?.text || line(card), name: el.getAttribute('name') || el.id, required: !!words?.must, type: 'one', options: all(el, 'spl-radio').map(label), covers }); }
        if (groups.length) continue;
        const hosts = lists(card);
        for (const el of hosts) { const words = wordsOf(el); out.push({ el, ask: words?.text || line(card), name: el.id, section: hosts.length > 1 || kind === 'eeo' ? (kind === 'eeo' ? 'Voluntary self-identification' : 'Part of a longer question') : '', required: !!words?.must, type: 'list', many: many(el), covers }); }
        const tick = !hosts.length && one(card, 'spl-checkbox');
        if (tick) { const words = wordsOf(tick); out.push({ el: tick, ask: words?.text || line(card), name: tick.getAttribute('name') || tick.id, required: !!words?.must, type: 'tick', options: ['Confirmed'], covers }); }
      }
      return out;
    },
    value: (item) => {
      const { el } = item;
      if (item.type === 'history') return all(el, 'oc-experience-entry,oc-education-entry').map(line).join('; ');
      if (item.type === 'one') return all(el, 'spl-radio').filter((radio) => radio.getAttribute('aria-checked') === 'true').map(label).join(' | ');
      if (item.type === 'list') return picked(el).join(' | ');
      if (item.type === 'tick') return one(el, 'input').checked ? 'Confirmed' : '';
      if (item.kind === 'file') return nameOfFile(el);
      if (el.type === 'tel' && up(el, 'spl-phone-field')) return el.value ? numberOf(el) || el.value : '';
      if (item.kind === 'pick') return el.getAttribute('aria-expanded') === 'true' ? '' : el.value.trim();
    },
    choices: async (item, { press, until, wait, send }) => {
      if (item.type === 'one') return all(item.el, 'spl-radio').map(label);
      if (item.type !== 'list') return [];
      const input = one(item.el, 'input'), rows = () => optionsIn(item.el).filter(shown);
      if (!input || rows().length || !press(input)) return [];
      await until(() => rows().length, 1500); await wait(250);
      const out = rows().map(label);
      send(input, 'blur', 'focusout'); if (rows().length) press(input); await wait(80);
      return out;
    },
    options: 'spl-select-option,[role="option"],spl-radio,input[role="combobox"],input[type="checkbox"]',
    buttons: '[data-test="add-experience"] button,[data-test="add-education"] button,[data-test$="-save"] button,[data-test$="-cancel"] button',
    fill: async (item, want, key, tools) => {
      const { el } = item;
      if (item.type === 'history') return false;
      if (item.type === 'one') {
        const hits = all(el, 'spl-radio').filter((radio) => want.test(label(radio)));
        if (hits.length !== 1) return false;
        for (let round = 0; round < 3 && hits[0].getAttribute('aria-checked') !== 'true'; round++) { tools.press(hits[0]); await tools.until(() => hits[0].getAttribute('aria-checked') === 'true', 700); }
        return hits[0].getAttribute('aria-checked') === 'true';
      }
      if (item.type === 'list') {
        if (want.values?.length > 1 && !item.many) return false;
        const tests = want.values ? want.values.map((value) => (option) => tools.same(option, value)) : [want.test];
        return choose(el, tests, want.values || [key === 'state' && globalThis.applyPerson?.STATES[want.text] || want.text || ''], tools);
      }
      if (item.type === 'tick') { const input = one(el, 'input'); if (want.test('Confirmed') && !input.checked) { tools.press(input); await tools.wait(120); } return input.checked; }
      if (item.kind === 'pick') {   // the city. Any other row than ours turns the box into a postal code question, so nothing else is touched
        if (!want.text) return false;
        const host = outer(up(el, WIDGET));
        return choose(host, [want.test], [key === 'cityLine' ? want.text.split(',')[0] : want.text], tools);
      }
      if (el.type === 'tel' && up(el, 'spl-phone-field')) {   // the country in front of the number belongs to the number
        const digits = want.text.replace(/\D/g, ''), at = phoneOf(el).country, own = digits.replace(/^1(?=\d{10}$)/, '');
        const whole = /^\s*\+/.test(want.text) ? '+' + digits : tools.me?.country === 'US' && own.length === 10 ? '+1' + own : (at === 'US' || at === 'CA') && own.length === 10 ? want.text : '';
        if (!whole) return false;
        tools.put(el, whole);
        tools.send(el, 'blur', 'focusout');
        await tools.wait(120);
        const got = numberOf(el).replace(/\D/g, '');
        if (got.replace(/^1(?=\d{10}$)/, '') === digits.replace(/^1(?=\d{10}$)/, '')) return true;
        tools.put(el, '');
        return false;
      }
    },
    afterAttach: async (area, { until, wait }) => {   // it reads the file and writes names, jobs and schools itself, often wrong. Wait, then ours go over it
      const zone = up(area, 'spl-dropzone') || area;
      await until(() => zone.matches?.('spl-dropzone') && nameOfFile(zone.shadowRoot?.querySelector('input') || zone), 15000);
      const busy = () => [...document.querySelectorAll('spl-loader,oc-loader,[data-test*="parsing"]')].some(shown);
      await wait(900);
      await until(() => !busy(), 12000);
      await wait(300);
    },
    history: async ({ me, tools }) => {
      const report = { filled: [], left: [] };
      for (const [name, plan] of Object.entries(HISTORY)) {
        const section = main().querySelector(plan.css), entries = () => all(section, `${plan.css}-entry`);
        const title = plan.what === 'experience' ? 'Experience' : 'Education', heads = [];
        if (!section || !shown(section)) continue;
        const skip = (label) => report.left.push({ label, required: marked(section), el: section });
        if (entries().length) { report.left.push({ label: title, required: marked(section), el: section, byPage: true }); continue; }   // made by the page from the file, or by the person
        for (const each of [...me[name]].reverse()) {
          const data = plan.of(each), head = data[plan.first];
          if (!head) { skip(title); continue; }
          const add = one(section.querySelector(`[data-test="add-${plan.what}"]`) || section, 'button');
          const editor = () => section.querySelector(`${plan.css}-edit-form`);
          if (!add || editor() || !tools.press(add) || !await tools.until(() => editor() && one(editor(), 'input'), 2500)) { skip(`${title}: ${head}`); continue; }
          const form = editor(), wrote = {};
          const field = (test) => { const host = one(form, `[data-test="${test}"]`); return host && (one(host, 'input,textarea') || (host.matches('input,textarea') ? host : null)); };
          const current = field(plan.still), on = name === 'jobs' ? each.current : each.open && future(each.end);
          if (current && on && !current.checked) { tools.press(current); await tools.wait(150); }
          for (const [test, value] of Object.entries(data)) {
            const input = field(test);
            if (!input || !value) continue;
            tools.put(input, value);
            await tools.wait(input.getAttribute('role') === 'combobox' ? 600 : 20);
            const same = input.getAttribute('role') === 'combobox' ? optionsIn(outer(up(input, WIDGET))).filter((option) => shown(option) && tools.same(label(option), value)) : [];
            if (same.length) { tools.press(same[0]); await tools.wait(60); }
            tools.send(input, 'blur', 'focusout');
            wrote[test] = value;
          }
          for (const [part, when] of [['date-from', each.start], ['date-to', on || each.open ? null : each.end]]) {
            const input = field(`${plan.what}-${part}`), value = input && when ? day(input, when) : '';   // no month known, no date
            if (value) { tools.put(input, value); tools.send(input, 'blur', 'focusout'); wrote[`${plan.what}-${part}`] = value; }
          }
          await tools.wait(250);
          const wrong = Object.entries(wrote).some(([test, value]) => field(test)?.value !== value) || (current && on && !field(plan.still)?.checked);
          const button = (what) => one(form.querySelector(`[data-test="${plan.what}-${what}"]`) || document.createElement('i'), 'button');
          const before = entries().length;
          const saved = !wrong && button('save') && tools.press(button('save')) && await tools.until(() => !editor() && entries().length === before + 1, 3000);
          if (saved && entries().some((card) => line(card).includes(head))) heads.push(head);
          else { if (editor() && button('cancel')) { tools.press(button('cancel')); await tools.until(() => !editor(), 1500); } skip(`${title}: ${head}`); }   // an open small form would hold up the page
        }
        const now = () => [...document.querySelectorAll(`${plan.css}-entry`)].map(line).join('; '), value = now();
        if (heads.length) report.filled.push({ key: 'history', label: title, value, el: section, check: () => now() === value && heads.every((head) => value.includes(head)) });
      }
      return report;
    },
    step: () => asks() ? 'questions' : about() ? 'profile' : '',
    next: () => footer('next'),
    submit: () => footer('submit'),
    // no required question of our own kinds is open. Also holds Autopilot back on an engine that does not know extra()
    done: () => { const own = applySites.smartrecruiters, form = own.form(); return !!form && own.extra(form).every((each) => each.drop || !each.required || !!own.value({ kind: 'own', ...each })) && !all(main(), '[aria-invalid="true"]').some(shown); },
    // its own address and its own element, and no form left
    received: () => {
      const done = document.querySelector('oc-success-page,[data-test="success-page"]');
      return done && /\/publication\/[0-9a-f-]{36}\/success\b/.test(location.pathname) && !about() && !asks() && !footer('submit') ? line(document.querySelector('[data-test="success-page-confirmation"]') || done) : '';
    },
    closed: () => !main() && /no longer (open|available|accepting)|job (ad )?(has )?expired/i.test(line(document.body).slice(0, 900)),
    refused: () => { const no = [...document.querySelectorAll('oc-validation-summary li,oc-validation-summary [data-test="validation-summary-message"],spl-toaster [role="alert"],oc-error-page')].filter((el) => shown(el) && line(el)); return no.map(line).join(' '); },
    stop: () => document.querySelector('iframe[src*="captcha-delivery.com"]') ? 'captcha' : [...document.querySelectorAll('iframe[src*="recaptcha"][src*="bframe"]')].some((frame) => frame.getBoundingClientRect().height > 100 && shown(frame)) ? 'captcha' : null
  };
})();
