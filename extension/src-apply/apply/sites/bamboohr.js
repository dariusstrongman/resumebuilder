// BambooHR: one page, opened by "Apply for This Job" on the job's page. The person presses that: we never press a page's own buttons.
// Terms: bamboohr.com/legal/terms-of-service is for employers. It forbids robots that copy content and says nothing about a candidate's tool.
// A visible "I'm not a robot" box stands above Submit: always the person's.
// Sources: the public job data of 14 employers (2026-12-30) and the notes and test page of atsfill (MIT).
(() => {
  const line = (el) => String(el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const shown = (el) => !!el && (!el.checkVisibility || el.checkVisibility());
  const EMPTY = /^[\s\u2013-]*select[\s\u2013-]*$/i;
  const KEYS = { firstName: 'first', lastName: 'last', email: 'email', phone: 'phone', 'city.value': 'city', 'state.value': 'state', 'countryId.value': 'country', linkedinUrl: 'linkedin', websiteUrl: 'website', educationInstitutionName: 'school1' };
  const nameOf = (el) => el.name || el.id || '';
  // the question of a group stands in a legend beside it, that of a box in a label for it
  function ask(el) {
    if (el.id) { const own = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (own) return line(own); }
    const set = el.closest('fieldset,[role="radiogroup"]');
    const legend = set?.querySelector('legend') || set?.parentElement?.querySelector('legend');
    if (legend && (el.type === 'radio' || el.matches('fieldset,[role="radiogroup"]'))) return line(legend);
    if (el.type === 'checkbox' && el.closest('label')) return line(el.closest('label'));
    for (let now = el.parentElement, i = 0; now && i < 5 && !now.matches('form'); now = now.parentElement, i++) { const label = [...now.children].find((each) => each.matches('label,legend') && !each.contains(el)); if (label) return line(label); }
    return '';
  }
  const star = (text) => /[*\u2731]\s*$/.test(text);
  const menuOf = (box) => document.getElementById(box.querySelector('button[data-menu-id]')?.dataset.menuId || '-');
  const text = (box) => { const now = line(box.querySelector('button[data-menu-id]')); return EMPTY.test(now) ? '' : now; };

  const last = () => [...document.querySelectorAll('button')].find((el) => /^submit application$/i.test(line(el)) && shown(el)) || null;   // only points at it

  (globalThis.applySites ||= {}).bamboohr = {
    id: 'bamboohr', name: 'BambooHR',
  origins: ['https://*.bamboohr.com/*'],
    host: /^(?!www\.|app\.|help\.)[a-z0-9-]+\.bamboohr\.com$/,
    open: (url) => { const id = url.pathname.match(/^\/careers\/(\d+)/)?.[1] || (/^\/(jobs|hiring)\/view\.php/.test(url.pathname) && url.searchParams.get('id')?.match(/^\d+$/)?.[0]); return id ? `${url.origin}/careers/${id}` : ''; },
    key: (url) => url.pathname.match(/^\/careers\/(\d+)/)?.[1] || url.searchParams.get('id') || '',
    form: () => [...document.querySelectorAll('form')].find((form) => form.querySelector('[name="firstName"]') && form.querySelector('[name="email"]')) || null,
    question: (el) => ask(el),
    fields: (item) => KEYS[item.name],
    extra: (form) => {
      const out = [];
      for (const trap of form.querySelectorAll('input[name^="nickname_"],[tabindex="-1"][style*="-9999"]')) out.push({ el: trap, covers: [trap], drop: true });   // a trap for robots. Nobody should see or fill it
      for (const el of form.querySelectorAll('[data-fabric-component="Select"]')) { const words = ask(el); out.push({ el, ask: words, name: nameOf(el.querySelector('select') || el), required: star(words), type: 'list', covers: [...el.querySelectorAll('select,input')] }); }
      const groups = new Map();
      for (const el of form.querySelectorAll('input[type="radio"],input[type="checkbox"]')) { if (el.closest('[data-fabric-component="Select"]')) continue; const id = el.name || el.id; if (groups.has(id)) groups.get(id).push(el); else groups.set(id, [el]); }
      for (const [name, all] of groups) {
        const box = all[0].type === 'checkbox', words = ask(all[0]);
        out.push({ el: all[0].closest(box ? 'label' : 'fieldset,[role="radiogroup"]') || all[0].parentElement, ask: words, name, required: star(words), type: box ? 'tick' : 'one', inputs: () => [...form.querySelectorAll(`[name="${CSS.escape(name)}"]`)].filter((el) => el.type === all[0].type), options: box ? ['Confirmed'] : all.map((el) => line(el.closest('label'))), covers: all });
      }
      return out;
    },
    value: (item) => {
      if (item.type === 'list') return text(item.el);
      if (item.type === 'one') return item.inputs().filter((el) => el.checked).map((el) => line(el.closest('label'))).join(' | ');
      if (item.type === 'tick') return item.inputs()[0]?.checked ? 'Confirmed' : '';
      if (item.kind === 'file') { const area = item.el.closest('[data-fabric-component="FileUpload"]')?.parentElement; const list = area?.querySelector('[data-fabric-component="FileUploadList"]'); return list && area.querySelector('input[type="hidden"]')?.value ? line(list) : list ? '' : undefined; }
      if (item.name === 'dateAvailable') { const day = item.el.placeholder.toLowerCase().match(/^(mm|dd|yyyy)([/-])(mm|dd|yyyy)\2(mm|dd|yyyy)$/), parts = item.el.value.split(day?.[2]); if (!day || parts.length !== 3) return item.el.value; const at = Object.fromEntries([day[1], day[3], day[4]].map((name, i) => [name, parts[i]])); return `${at.yyyy}-${at.mm}-${at.dd}`; }
    },
    choices: async (item, { press, until, wait }) => {
      const own = item.type === 'list' && item.el.querySelector('button[data-menu-id]'), rows = () => [...(menuOf(item.el)?.querySelectorAll('[role="menuitem"]') || [])];
      if (!own || rows().length || !press(own)) return [];
      await until(() => rows().length, 2000); await wait(120);
      const out = rows().map(line);
      if (menuOf(item.el)) press(own);
      await until(() => !menuOf(item.el), 800);
      return out;
    },
    options: '[role="menuitem"],[role="option"],label',
    buttons: '[data-fabric-component="Select"] button[data-menu-id]',
    fill: async (item, want, key, tools) => {
      const { press, until, wait, same } = tools;
      if (item.type === 'list') {
        if (want.values?.length > 1) return false;
        const own = item.el.querySelector('button[data-menu-id]');
        if (!press(own)) return false;
        const hits = await until(() => { const now = [...(menuOf(item.el)?.querySelectorAll('[role="menuitem"]') || [])].filter((row) => want.test(line(row))); return now.length ? now : null; }, 2000) || [];
        if (hits.length === 1) { press(hits[0]); await until(() => want.test(text(item.el)), 900); }
        if (menuOf(item.el)) press(own);
        if (key === 'country') await wait(700);   // the list of states comes again with the country
        return want.test(text(item.el));
      }
      if (item.type === 'one') {
        const hits = item.inputs().filter((el) => want.test(line(el.closest('label'))));
        if (hits.length !== 1) return false;
        for (let round = 0; round < 2 && !hits[0].checked; round++) { press(hits[0].closest('label')); await until(() => hits[0].checked, 500); }
        return hits[0].checked && hits[0].isConnected;
      }
      if (item.type === 'tick') { const el = item.inputs()[0]; if (!want.test('Confirmed')) return false; if (!el.checked) { press(el.closest('label')); await wait(80); } return el.checked; }
      if (item.name === 'dateAvailable') {
        const day = want.text?.match(/^(\d{4})-(\d\d)-(\d\d)$/), shape = item.el.placeholder.toLowerCase();
        if (!day || !/^(mm|dd|yyyy)([/-])(mm|dd|yyyy)\2(mm|dd|yyyy)$/.test(shape)) return false;   // the order of day and month is the company's
        tools.put(item.el, shape.replace('yyyy', day[1]).replace('mm', day[2]).replace('dd', day[3]));
        tools.send(item.el, 'blur', 'focusout');
        await wait(60);
        return same(applySites.bamboohr.value(item), want.text);
      }
    },
    afterAttach: async (area, { until, wait }) => {   // the file goes up first and comes back as a number
      const holder = area.closest('[data-fabric-component="FileUpload"]')?.parentElement || area;
      await until(() => holder.querySelector('input[type="hidden"]')?.value, 15000);
      await wait(200);
    },
    // no required question of our own kinds is open. Also holds Autopilot back on an engine that does not know extra()
    done: () => { const own = applySites.bamboohr, form = own.form(); return !!form && own.extra(form).every((each) => each.drop || !each.required || !!own.value({ kind: 'own', ...each })); },
    submit: () => last(),
    received: (text) => !applySites.bamboohr.form() && !last() && text.match(/thank you[.!]?\s*your application was submitted successfully/i)?.[0] || '',
    closed: () => !applySites.bamboohr.form() && /no longer (available|open|accepting)|(has been|is) (closed|filled)/i.test(line(document.body).slice(0, 900)),
    refused: () => [...document.querySelectorAll('[role="alert"],[data-fabric-component="Banner"],[data-fabric-component="Toast"]')].filter((el) => shown(el) && /required|error|problem|robot|unable|missing/i.test(line(el))).map(line).join(' '),
    stop: () => [...document.querySelectorAll('iframe[src*="recaptcha"]')].some((frame) => { const area = frame.getBoundingClientRect(); return shown(frame) && area.width > 200 && area.height > 60 && !/size=invisible/.test(frame.src); }) ? 'captcha' : null
  };
})();
