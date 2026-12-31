// Apploi: one page. Some jobs take a short form at once, most ask for the email first and mail a link (or take a password): that part is the person's.
// Built from the page's own public client code (apply-jobs.apploi.com, read 2026-12-30). Terms: apploi.com/terms-of-use has nothing on automatic
// sending (read 2026-12-30), but its sign-in has a Cloudflare check, so sending by itself stays off.
// Apploi has an official way in for partners with a key: POST partners.apploi.com/easy-apply (integrate.apploi.com/docs/full-apply). Not used here.
(() => {
  const words = (el) => (el?.textContent || '').replace(/\s+/g, ' ').trim();
  const cut = (text) => text.replace(/\s*\(?\b(optional|required)\)?$/i, '').trim();
  const part = (el) => el.closest('[data-field^="question."]');
  const form = () => [...document.querySelectorAll('form')].find((each) => each.querySelector('input[type="file"]') && each.querySelector('button[type="submit"]') && !each.querySelector('input[type="password"]')) || null;
  const WEEK = '[data-field^="question."] > div:has(input.sr-only)', DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const LIST = 'button[type="button"][aria-haspopup="listbox"]', SEARCH = 'input[role="combobox"]';
  const shown = (button) => { const span = button.querySelector('span.truncate') || button; return span.classList.contains('text-gray-cool') || /^(select|start|end)$/i.test(words(span)) ? '' : words(span); };
  const named = (el) => { const label = el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`); return words(label); };
  const JOB = { 'job title': 'title', 'employer name': 'company', 'start date': 'start', 'end date': 'end', description: 'duties', 'this is my current role': 'current' };
  const SCHOOL = { 'school name': 'name', 'education level': 'degree', major: 'field', graduated: 'graduated', 'end date': 'end' };
  const spot = (el) => { const hit = el.closest('[data-field^="experience."],[data-field^="education."]')?.dataset.field.match(/^(experience|education)\.(\d+)\./); return hit && { list: hit[1] === 'experience' ? 'job' : 'school', at: +hit[2], part: (hit[1] === 'experience' ? JOB : SCHOOL)[cut(named(el)).toLowerCase()] || '' }; };
  const day = (box, name) => { const label = [...box.querySelectorAll('span')].find((span) => words(span) === name); return label?.parentElement; };
  const hours = (row) => { const all = row?.querySelector('input[type="checkbox"]'); return !row ? '' : all?.checked ? 'all day' : [...row.querySelectorAll(LIST)].map(shown).join('-').replace(/^-$/, ''); };
  const week = (box) => DAYS.map((name) => [name, hours(day(box, name))]).filter(([, time]) => time).map(([name, time]) => `${name} ${time}`).join('; ');

  async function choose(button, test, { press, until, wait, seen }) {   // the options are drawn outside the form, only while the list is open
    const lists = () => [...document.querySelectorAll('[role="listbox"]')].filter(seen), before = lists();
    if (!press(button)) return false;
    const list = await until(() => lists().find((each) => !before.includes(each)), 1500);
    const hits = list ? [...list.querySelectorAll('[role="option"]')].filter((option) => test(words(option))) : [];
    if (hits.length === 1) press(hits[0]); else if (list) press(button);
    await until(() => !list?.isConnected, 800); await wait(40);
    return hits.length === 1 && test(shown(button));
  }

  (globalThis.applySites ||= {}).apploi = {
    id: 'apploi', name: 'Apploi',
  origins: ['https://apply-jobs.apploi.com/*'],
    host: /^(apply-jobs|jobs)\.apploi\.com$/,   // jobs.apploi.com/view/123 is the older address of the same job
    open: (url) => { const id = url.pathname.match(/^\/(?:job|view|apply)\/(\d+)(?:\/|$)/)?.[1]; return id ? `https://apply-jobs.apploi.com/job/${id}` : ''; },
    key: (url) => url.pathname.match(/^\/(?:job|view|apply)\/(\d+)(?:\/|$)/)?.[1] || '',
    // after a send the address no longer names the job. received() asks for the words, and only the tab that just sent this form ever gets here
    receiptAt: (url) => /^\/submission-confirmation\/?$/.test(url.pathname) || /^\/jobs\//.test(url.pathname) && /[?&]applied=/.test(url.search),
    inside: (url) => globalThis.applySites.apploi.receiptAt(url),
    form,
    step: () => form() ? 'form/' + ['experience', 'education'].map((name) => document.querySelectorAll(`[data-field^="${name}."]`).length).join('/') : '',   // "+ Add Another Role" is the person's, the new role is then filled in
    submit: (box) => box.querySelector('button[type="submit"]'),
    done: (box) => !box.querySelector('[aria-invalid="true"],[role="alert"]') && ![...box.querySelectorAll('input:not([type="hidden"]):not([type="file"]):not(.sr-only),textarea,' + LIST)].some((el) => { const site = globalThis.applySites.apploi; return !el.disabled && site.required({ el, kind: el.matches(LIST) ? 'own' : 'text' }) && !(el.type === 'checkbox' ? el.checked : el.matches(LIST) ? shown(el) : el.value); }),
    autopilot: false, signInBeside: true,
    // the bare page says "Application Submitted" to anyone who opens it. Only with the job's name behind it did something arrive
    received: () => { const text = document.body.innerText; return !form() && (/^\/submission-confirmation\/?$/.test(location.pathname) && /thanks for applying/i.test(text) || /^\/jobs\//.test(location.pathname) && /[?&]applied=/.test(location.search)) && /application submitted for \S/i.test(text) && !/couldn't submit/i.test(text) ? text : ''; },
    stop: () => {
      if (/check your email/i.test(document.querySelector('h2')?.textContent || '')) return 'code';   // a link in the mail, which may open another tab
      if (document.querySelector('form input[type="password"]')) return 'signin';                       // has its own Cloudflare check, the person's too
      return [...document.querySelectorAll('iframe[src*="challenges.cloudflare.com"]')].some((el) => el.offsetHeight > 40) ? 'captcha' : null;
    },

    // "Upload" before, the x beside the file's name after. Without it the attached resume counts as a box nobody can see, and the form is never finished
    shownBy: (el) => el.type === 'file' ? el.parentElement?.querySelector('button') : null,
    question: (el) => {
      if (el.type === 'file') return 'Resume';
      if (el.readOnly && el.getAttribute('aria-label') === 'Resume') return 'Attached file';
      const own = part(el);
      if (own) return cut(words(own.querySelector('b') || own.querySelector('label,p')));   // the question itself, without "Optional"
      return cut(named(el));
    },
    controls: `${LIST},canvas,.ziggeo-apploi-theme,[data-testid="date-picker"],${WEEK}`,
    skip: (el) => { const week_ = el.closest(WEEK); return !!week_ && week_ !== el || !!el.closest('[role="listbox"],[role="dialog"]') || /^H\d$/.test(el.tagName) && !!el.closest('button'); },
    group: (el) => el.id,   // "This is my current role" stands in every role
    isWeek: (item) => item.el.matches(WEEK),
    required: (item) => { const { el } = item; if (item.kind === 'file') return /\bRequired\b/.test(words(el.parentElement)); const own = part(el); return !/\bOptional\b/.test(own ? words(own.querySelector('b')?.parentElement) : named(el)) && !/current role/.test(named(el)); },
    fields: (item) => spot(item.el) ? 'none' : item.kind === 'text' && part(item.el) ? undefined : { firstName: 'first', lastName: 'last', email: 'email', street: 'street', city: 'city', zipCode: 'zip' }[item.el.name],
    row: (item) => spot(item.el),
    rows: (list) => [...document.querySelectorAll(`[data-field^="${list === 'job' ? 'experience' : 'education'}."]`)].map((box) => Object.fromEntries([...box.querySelectorAll('input')].map((el) => [(list === 'job' ? JOB : SCHOOL)[cut(named(el)).toLowerCase()], el.value]).filter(([name]) => /^(title|company|name)$/.test(name)))),
    options: `${SEARCH},form input[type="checkbox"]`,
    openers: LIST,
    value: (item) => {
      const { el } = item;
      if (item.kind === 'own') return el.matches(LIST) ? shown(el) : el.matches(WEEK) ? week(el) : '';
      if (item.kind === 'pick' && part(el)) return [...part(el).querySelectorAll('[data-testid^="selection-chip:"]')].map(words).join(', ');
      if (item.kind === 'pick') return el.value.trim();   // the state: the page empties it again when what was typed is no choice
      if (item.kind === 'choice') return el.checked ? 'Yes' : '';
      return el.type === 'range' ? (el.value === '0' ? '' : el.value) : undefined;
    },
    fill: async (item, want, key, tools) => {
      const { el } = item, { press, put, until, wait, norm, seen } = tools;
      if (item.kind === 'choice') { if (!!want.off === el.checked) press(el); await wait(60); return want.off ? !el.checked : el.checked; }
      if (item.kind === 'own' && el.matches(WEEK)) {
        if (!want.week) return false;
        const undo = async (row) => { const all = row.querySelector('input[type="checkbox"]'); if (!all.checked) { press(all); await wait(40); } press(row.querySelector('input[type="checkbox"]')); await wait(40); };
        for (const [name, time] of Object.entries(want.week)) {
          const row = () => day(el, name);
          if (!row()) return false;
          if (time.all) { if (!row().querySelector('input[type="checkbox"]').checked) press(row().querySelector('input[type="checkbox"]')); await wait(60); continue; }
          for (const [n, hour] of [time.from, time.to].entries()) if (!row().querySelectorAll(LIST)[n] || !await choose(row().querySelectorAll(LIST)[n], (option) => norm(option) === norm(hour), tools)) break;
        }
        if (want.test(week(el))) return true;
        for (const name of DAYS) if (day(el, name) && hours(day(el, name))) await undo(day(el, name));   // half a week is a wrong week
        return false;
      }
      if (item.kind === 'own') return el.matches(LIST) && want.test ? choose(el, want.test, tools) : false;
      if (item.kind === 'pick') {
        const many = !!part(el), before = () => [...document.querySelectorAll('[role="listbox"] [role="option"]')].filter(seen);
        const tests = many ? String(want.text).split(/\s*,\s*/).map((one) => (option) => norm(option) === norm(one)) : [want.test];
        if (!many && el.value) put(el, '');
        press(el);
        const list = await until(() => before().length && before(), 1500) || [];
        if (tests.some((test) => list.filter((option) => test(words(option))).length !== 1)) { document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); return false; }
        for (const test of tests) { const hit = before().find((option) => test(words(option))); if (hit && hit.getAttribute('aria-selected') !== 'true') press(hit); await wait(80); }
        return many ? true : want.test(el.value);
      }
      if (el.type === 'date') { if (!/^\d{4}-\d\d-\d\d$/.test(want.text || '')) return false; put(el, want.text); await wait(40); return el.value === want.text; }
      return undefined;
    },
    afterAttach: async (area, { wait, until }) => {   // the reader rewrites names, jobs and schools at once when it comes back
      await wait(300);
      await until(() => !/uploading/i.test([...area.querySelectorAll('button')].map(words).join(' ')), 25000);
      await wait(600);
    }
  };
})();
