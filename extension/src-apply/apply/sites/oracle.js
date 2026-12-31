// Oracle Recruiting (Candidate Experience). One page or several. The person gives their email first and often a code from their mail; the form comes after.
// Oracle's lists forget text that was only typed: an option has to be chosen. Jobs and schools go into small forms that are saved one by one.
// Class names, names in the code and the thank-you words come from Oracle's public page code (release 2610, December 2026); field ids and draft behavior were
// checked against the notes of atsfill (github.com/shbernal/atsfill, MIT). Automatic sending: every employer has its own terms on the first page, which only
// the person can agree to, so it stays off.
(globalThis.applySites ||= {}).oracle = (() => {
  const JOB = /^(\/hcmUI\/CandidateExperience\/[\w-]+\/sites\/[^/]+)\/(?:job|jobs\/preview|requisitions\/preview|requisitions\/job)\/([^/]+)/;
  const EDUCATION = '106', WORK = '129';
  const line = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const shows = (el) => !!el && el.isConnected && el.checkVisibility({ visibilityProperty: true }) && el.getClientRects().length > 0;
  const all = (selector, inside = document) => [...inside.querySelectorAll(selector)];
  const first = (selector, inside = document) => all(selector, inside).find(shows) || null;

  // ---- where a field stands ----
  const blockOf = (el) => el.closest('.apply-flow-block')?.className.match(/apply-flow-block--([\w-]+)/)?.[1] || '';
  const rowOf = (el) => el.closest('.input-row');
  // Oracle adds a counter to every id on each load: lastName-14 is lastName, month-startDate-9 is startDate
  const nameOf = (el) => String(el.id || el.name || '').replace(/^(month|day|year|af-checkbox)-/, '').replace(/-\d+$/, '');
  const inTile = (el) => !!el.closest('.profile-item-content, .app-dialog__content');
  // blocks that are private whatever their headings say and in whatever language
  const PRIVATE = { 'apply-flow-e-signature': 'Signature', diversity: 'Diversity', disability: 'Disability', veteran: 'Veteran status', 'personal-identifying-information': 'National ID and date of birth',
    'candidate-citizenship': 'Citizenship', agreements: 'Your consent', 'job-alert-preferences': 'Your consent', 'inline-tax-credits': 'Tax credit, voluntary', 'work-preferences': 'Work preferences', 'extra-information': 'Extra information' };
  const isOld = (el) => !!el.closest?.('oj-combobox-one, oj-combobox-many, oj-select-one, oj-select-single');   // an older list, still used for free places
  const isBox = (el) => el.tagName === 'INPUT' && el.getAttribute('role') === 'combobox' && !isOld(el);
  const isPills = (el) => el.matches?.('ul.cx-select-pills-container');
  const isPrefix = (el) => !!el.closest?.('.phone-row__prefix');
  const isCity = (el) => isBox(el) && nameOf(el) === 'city' && blockOf(el).startsWith('personal-information-address');
  const labelOf = (row) => { const own = row?.querySelector('.input-row__label'); return own ? line((own.querySelector('.input-row__linebreak, .input-row__label-text') || own).textContent).replace(/\s*\*$/, '') : ''; };
  const needed = (row) => !!row?.querySelector('.input-row__label--required') || !!row?.querySelector('[aria-required="true"], [required]');
  const FILES = { 'RESUME-UPLOAD-BUTTON': 'Resume', 'COVER-LETTER-UPLOAD-BUTTON': 'Cover letter' };
  const hostOf = (el) => el.closest('resume-upload-button, cover-letter-upload-button');

  const isZip = (el) => isBox(el) && nameOf(el) === 'postalCode' && blockOf(el).startsWith('personal-information-address');
  function question(el) {
    if (el.type === 'file') {
      const host = hostOf(el);
      if (!host) return line(el.closest('.apply-flow-block')?.querySelector('.apply-flow-block__title')?.textContent) + ' (file)';
      return FILES[host.tagName] + (host.querySelector('[class*="label--required"]') ? ' *' : '');
    }
    const row = isPills(el) ? el.closest('.input-row') : rowOf(el), kind = blockOf(el);
    let text = labelOf(row) || line(el.closest('label')?.textContent) || line(el.getAttribute('aria-label'));
    if (isPrefix(el)) text = 'Phone country code';
    const part = el.id?.match(/^(month|day|year)-/)?.[1];
    if (part) text += ': ' + part;
    // Oracle has asked for name, phone and address in its own blocks. A second time, among the employer's questions, it is often a reference, a relative,
    // or the state of a license. "What state do you live in?" says whose it is and is answered
    if (/^(disqualification-questions|static-questionnaire)$/.test(kind) && /^(?:your )?(?:first|last|full|family|given)? ?name\b|\b(?:phone|mobile)\b|^(?:state|city|country|location|address|zip(?: code)?)$/i.test(text)) text += ' (asked again)';
    if (PRIVATE[kind]) text = PRIVATE[kind] + ': ' + text;
    return text + (needed(row) && !isPrefix(el) ? ' *' : '');
  }

  // ---- fixed names. They are the same for every employer and in every language ----
  function fields({ el }) {
    if (inTile(el) || isPrefix(el)) return '';
    const kind = blockOf(el), name = nameOf(el);
    if (kind === 'personal-information-basic') return el.type === 'tel' ? 'phone' : { lastName: 'last', firstName: 'first', email: 'email' }[name] || '';
    if (kind.startsWith('personal-information-address')) return { country: 'country', city: isBox(el) ? 'cityLine' : 'city', region2: 'state', stateProvince: 'state', postalCode: 'zip', addressLine1: isBox(el) ? '' : 'street' }[name] || '';
    return '';
  }
  // Oracle's other fixed names. Their label may read "Last Name" or "Name": they are not ours
  const OTHER = /^(middleNames|knownAs|previousLastName|suffix|title|honors|militaryRank|preNameAdjunct|nameInformation\d+|namInformation\d+|addressLine\d|postalCode|longPostalCode|region[13]|building|floorNumber|addlAddressAttribute\d|fullName|siteLink-\d+)$/;

  // ---- what a control holds ----
  const chosen = new WeakMap();   // city box -> the whole option that was chosen: the box itself then shows the city only
  const placeParts = (option) => line(option).split(/\s*,\s*/);
  function value(item) {
    const el = item?.el;
    if (!el) return '';
    if (item.kind === 'tile') return item.holds?.() || '';
    if (isPills(el)) return all('.cx-select-pill-section--selected .cx-select-pill-name', el).map((each) => line(each.textContent)).join(', ');
    if (el.type === 'tel' && el.closest('.phone-row')) return el.value.trim() ? line((el.closest('.phone-row').querySelector('.phone-row__prefix input')?.value || '').replace(/\(.*?\)/, '') + ' ' + el.value) : '';
    if (isCity(el)) {
      const city = el.value.trim();
      if (!city) return '';
      const state = first('.address-form input[name="region2"], .address-form input[name="stateProvince"]')?.value.trim();
      const whole = chosen.get(el);
      if (state) return city.split(',')[0] + ', ' + state;
      return whole && placeParts(whole)[0].toLowerCase() === city.split(',')[0].toLowerCase() ? placeParts(whole)[0] + ', ' + placeParts(whole).at(-1) : city;
    }
    if (isBox(el)) { const now = line(el.value), whole = chosen.get(el); return now && whole && placeParts(whole)[0].toLowerCase() === now.toLowerCase() ? whole : now; }   // "Pierce, WA" was chosen, the box shows "Pierce"
    if (item.kind === 'choice' && el.classList.contains('input-row__hidden-control')) return item.all.filter((each) => each.checked).map((each) => line(document.querySelector(`label[for="${CSS.escape(each.id)}"]`)?.textContent || each.closest('label')?.textContent)).join(', ');
    return undefined;
  }

  // ---- lists ----
  const optionsOf = (el) => all('[role="option"], [role="gridcell"]', document.getElementById(el.getAttribute('aria-controls') || el.id + '-listbox') || document.createElement('div')).filter(shows);
  // the list as it is once it has stopped changing. '' when Oracle has put the cursor somewhere else, which closes the list: then we start again
  async function settled(el, { wait }, ms, enough = () => true) {
    let last = null, since = Date.now();
    for (const end = Date.now() + ms; Date.now() < end; await wait(60)) {
      if (document.activeElement !== el) return '';
      const list = document.getElementById(el.getAttribute('aria-controls') || el.id + '-listbox');
      const now = !list || list.getAttribute('aria-busy') === 'true' ? null : line(list.textContent) + optionsOf(el).length;
      if (now !== last) { last = now; since = Date.now(); }
      else if (now !== null && Date.now() - since > (optionsOf(el).length ? 300 : 1200) && enough()) return 'ready';
    }
    return 'late';
  }
  // chooses the one option that is right. More than one that differ: none
  async function pick(el, right, tools, typed = '', search = false) {
    const { press, put, send, until, wait } = tools;
    const texts = () => optionsOf(el).filter((each) => right(line(each.textContent)));
    const before = el.value;
    const leave = async (keep) => { el.blur(); send(el, 'blur', 'focusout'); await wait(120); if (!keep && el.isConnected && el.value !== before) put(el, before); };   // Oracle takes back what was only typed. If not, we do
    for (let turn = 0; turn < 6; turn++) {
      if (!el.isConnected || el.readOnly || el.disabled) return '';
      el.focus();   // Oracle searches only for the box that has the cursor
      if (!optionsOf(el).length) { press(el); if (!await settled(el, tools, 6000)) continue; }
      if (typed && (search || !texts().length)) {
        put(el, typed);
        const begins = (each) => line(each.textContent).toLowerCase().includes(typed.toLowerCase());
        if (!await settled(el, tools, 7000, () => optionsOf(el).every(begins))) continue;
      }
      const hits = texts();   // twice the same words can be two places: Tacoma in Washington and in Virginia
      if (hits.length !== 1 || optionsOf(el).length >= 500) { await leave(); return ''; }   // 500 is where Oracle cuts a list off
      const text = line(hits[0].textContent);
      press(hits[0]);
      const took = await until(() => el.isConnected && line(el.value) && (text === line(el.value) || text.startsWith(line(el.value))) && !optionsOf(el).length, 1500);
      await leave(true);
      if (took && line(el.value)) return text;
    }
    return '';
  }

  const country = (el) => el.closest('address-form-v2, address-form, .apply-flow-block');
  async function phone(el, digits, tools) {
    const ten = digits.replace(/^1(?=\d{10}$)/, '');
    const prefix = el.closest('.phone-row')?.querySelector('.phone-row__prefix input');
    if (ten.length !== 10 || !prefix) return false;   // only numbers we can read for sure
    if (!/^\+1(\D|$)/.test(line(prefix.value)) && !/\(\+1\)/.test(prefix.value) && !await pick(prefix, (option) => /^\+1 \(United States\)$|^United States \(\+1\)$/.test(option), tools, 'United States')) return false;
    tools.put(el, ten);
    tools.send(el, 'blur', 'focusout');
    return !!await tools.until(() => el.value.replace(/\D/g, '') === ten, 800);
  }

  async function fill(item, want, key, tools) {
    const { el } = item, now = value(item) ?? el.value?.trim();
    // What stands there already is from the person, or from their own earlier application. Only Oracle's guess of the country may be corrected
    // the page's own "Pierce" and their "Pierce, WA" are the same when the list knows only one Pierce. Another one is chosen anew, because they said so
    if (now && want.own && isBox(el) && !isCity(el) && !isPrefix(el) && !want.test(now)) {
      el.focus(); if (!optionsOf(el).length) tools.press(el);
      await settled(el, tools, 5000);
      const rows = [...new Set(optionsOf(el).map((each) => line(each.textContent)))].filter((row) => placeParts(row)[0].toLowerCase() === now.toLowerCase());
      el.blur(); tools.send(el, 'blur', 'focusout'); await tools.wait(150);
      if (rows.length === 1 && want.test(rows[0]) && line(el.value).toLowerCase() === now.toLowerCase()) { chosen.set(el, rows[0]); return true; }
      tools.put(el, ''); await tools.wait(150);
    } else if (now) {
      const guess = key === 'country' && isBox(el) && !all('.address-form input', country(el)).some((each) => each !== el && each.value.trim());
      if (!guess) return false;
    }
    if (key === 'phone' && el.type === 'tel' && el.closest('.phone-row')) return phone(el, want.text.replace(/\D/g, ''), tools);
    if (isPills(el) && want.many) {   // each one they ticked, and no other
      for (const pill of all('.cx-select-pill-section', el)) if (!pill.disabled && want.many(line((pill.querySelector('.cx-select-pill-name') || pill).textContent)) !== pill.classList.contains('cx-select-pill-section--selected')) { tools.tap?.(pill); await tools.wait(120); }
      return !!await tools.until(() => want.all(value(item) || ''), 1000);
    }
    if (isPills(el)) {
      const pills = all('.cx-select-pill-section', el).filter((each) => !each.disabled && (want.test(line(each.textContent)) || want.also?.(line(each.textContent))));
      if (el.getAttribute('role') !== 'radiogroup' || pills.length !== 1 || !tools.tap?.(pills[0])) return false;   // a pill is a button: pressing it is the engine's to allow
      return !!await tools.until(() => value(item) && want.test(value(item)), 1000);
    }
    if (isOld(el)) return false;   // it offers "Tacoma" without the state, and keeps what is typed without looking it up
    if (!isBox(el)) return undefined;
    if (isPrefix(el) || el.closest('.datepicker-row') && !want.own) return false;
    if (isCity(el)) {
      const [city, state] = want.text.split(', ');
      const names = [state, applyPerson.STATES[state]].map((each) => String(each).toLowerCase());
      // "Tacoma, Pierce, WA". A city that lies in two counties is offered twice, and which one it is we don't know
      const text = await pick(el, (option) => { const parts = placeParts(option).map((each) => each.toLowerCase()); return parts[0] === city.toLowerCase() && names.includes(parts.at(-1)); }, tools, city, true);
      if (!text) return false;
      chosen.set(el, text);
      return !!await tools.until(() => want.test(value(item)), 1500);
    }
    if (isZip(el) && key === 'zip') {   // "98402, Tacoma, Pierce, WA": the same number can be two towns
      const zip = want.text.slice(0, 5), city = String(tools.me?.city || '').toLowerCase();
      return !!await pick(el, (option) => { const parts = placeParts(option).map((each) => each.toLowerCase()); return parts[0] === zip && (parts.length < 2 || parts.includes(city)); }, tools, zip, true);
    }
    const before = key === 'country' && document.querySelector('.address-form');
    const text = await pick(el, want.test, tools, want.text || '') || (want.also ? await pick(el, want.also, tools) : '');
    if (text && before) {   // the rows below are made anew for the new country
      await tools.until(() => !before.isConnected, 1500);
      await tools.until(() => first('.address-form .input-row') && !first('.skeleton, .cx-select--loading'), 10000);
    }
    if (text && placeParts(text).length > 1) chosen.set(el, text);
    return !!text;
  }

  async function choices(item, tools) {
    const { el } = item;
    if (isPills(el)) { item.many = el.getAttribute('role') !== 'radiogroup'; return all('.cx-select-pill-section', el).filter((each) => !each.disabled).map((each) => line((each.querySelector('.cx-select-pill-name') || each).textContent)); }
    if (!isBox(el) || isPrefix(el) || isCity(el) || el.value || el.readOnly || el.disabled) return [];
    el.focus();
    if (!optionsOf(el).length) tools.press(el);
    const whole = await settled(el, tools, 5000) === 'ready', out = optionsOf(el).map((each) => line(each.textContent));
    el.blur(); tools.send(el, 'blur', 'focusout'); await tools.wait(150);
    return whole ? out : [];
  }

  // ---- jobs and schools: one small form each, saved one by one ----
  const openForm = (block) => first('.profile-item-content', block);
  const tilesOf = (block) => all('.apply-flow-profile-item-tile', block).filter(shows);
  const DEGREE = { mba: /^master'?s?( degree)?$/i, highschool: /^high school diploma or (ged|equivalent)$/i };
  async function month(row, when, tools) {
    const boxes = { month: row.querySelector('[id^="month-"]'), year: row.querySelector('[id^="year-"]') };
    if (!when?.month || !when.year || !boxes.month || !boxes.year || row.querySelector('[id^="day-"]')) return false;
    const names = [applyPerson.MONTHS[when.month - 1], new Date(2000, when.month - 1, 1).toLocaleString(document.documentElement.lang || 'en', { month: 'long' })].map((each) => each.toLowerCase());
    if (!await pick(boxes.month, (option) => names.includes(option.toLowerCase()), tools)) return false;
    if (boxes.year.getAttribute('role') === 'combobox' ? !await pick(boxes.year, (option) => option === String(when.year), tools, String(when.year)) : (tools.put(boxes.year, String(when.year)), tools.send(boxes.year, 'blur', 'focusout'), false)) return false;
    return names.includes(line(boxes.month.value).toLowerCase()) && line(boxes.year.value) === String(when.year);
  }
  async function typeIn(el, text, tools) {
    if (!text || (el.maxLength > 0 && text.length > el.maxLength)) return false;
    tools.put(el, text);
    tools.send(el, 'blur', 'focusout');
    await tools.wait(60);
    return el.value === text;
  }
  async function schoolName(el, name, tools) {
    if (!isBox(el)) return typeIn(el, name, tools);
    if (await pick(el, (option) => tools.same(option, name), tools, name)) return true;
    if (nameOf(el) !== 'educationalEstablishment') return false;   // the other list takes only its own schools
    el.focus(); tools.put(el, name); await tools.wait(700);
    el.blur(); tools.send(el, 'blur', 'focusout'); await tools.wait(300);
    return tools.same(el.value, name);
  }
  async function fillRow(row, type, entry, tools) {
    const el = row.querySelector('input:not([type=hidden]), textarea'), name = el && nameOf(el);
    if (!el) return null;
    if (type === WORK) switch (name) {
      case 'employerName': return typeIn(el, entry.company, tools);
      case 'jobTitle': return typeIn(el, entry.title, tools);
      case 'startDate': return month(row, entry.start, tools);
      case 'endDate': return entry.current ? null : month(row, entry.end, tools);
      case 'currentJobFlag': {
        if (!entry.current || el.type !== 'checkbox') return null;
        if (!el.checked) tools.press(row.querySelector('label.apply-flow-input-checkbox'));
        return !!await tools.until(() => el.checked, 500);
      }
    } else switch (name) {
      case 'contentItemId': return entry.kind && isBox(el) ? !!(await pick(el, (option) => tools.degree(entry.kind, option) || !!DEGREE[entry.kind]?.test(option), tools)) : false;
      case 'major': return entry.field ? typeIn(el, entry.field, tools) : null;
      case 'educationalEstablishment': case 'educationalEstablishmentId': return schoolName(el, entry.school, tools);
      case 'endDate': return entry.open || !entry.end?.month ? null : month(row, entry.end, tools);
      case 'yearAcquired': return entry.open || !entry.end?.year ? null : isBox(el) ? !!(await pick(el, (option) => option === String(entry.end.year), tools, String(entry.end.year))) : typeIn(el, String(entry.end.year), tools);
    }
    return null;
  }
  const filledIn = (row) => all('input:not([type=hidden]), textarea', row).filter((el) => !el.closest('[aria-hidden="true"]') && el.getAttribute('aria-hidden') !== 'true').every((el) => el.type === 'checkbox' || el.type === 'radio' ? all('input', row).some((each) => each.checked) : el.value.trim());
  // Needs tools.tap from the engine (see REPORT.md). Without it the tiles are the person's
  const sent = new Set();   // names of the files we attached on this visit
  async function tiles({ form, me, tools, agreed = [] }) {
    const report = { filled: [], left: [] };
    // what a needed line of such a small form still has to know. The person says it on their card, and the next time round it goes in
    const theirs = (ask) => { const said = agreed.find((each) => each.kind === 'own' && each.ask === ask)?.said; return typeof said === 'string' ? said : ''; };
    const asWords = (one) => one.toLowerCase().replace(/\s+/g, ' ').trim();
    async function theirRow(row, said) {
      const el = row.querySelector('input:not([type=hidden]), textarea'), day = applyFill.dayOf(said);
      if (row.querySelector('[id^="month-"]')) return !!day && month(row, day, tools);
      return isBox(el) ? !!(await pick(el, (option) => asWords(option) === asWords(said), tools)) : /^(checkbox|radio)$/.test(el?.type) ? false : typeIn(el, said, tools);
    }
    async function rowAsk(row, ask) {
      const el = row.querySelector('input:not([type=hidden]), textarea');
      if (row.querySelector('[id^="month-"]')) return { ask, kind: 'date', options: [], max: 0 };
      if (!el || /^(checkbox|radio)$/.test(el.type)) return null;
      if (!isBox(el)) return { ask, kind: 'text', options: [], max: el.maxLength > 0 ? el.maxLength : 0 };
      const options = await choices({ el }, tools);
      return options.length && options.length <= 300 ? { ask, kind: 'choice', options, max: 0 } : null;
    }
    for (const block of all('.apply-flow-block--tile-profile-items, .apply-flow-block--unique-tile-profile-items, .apply-flow-block--skill, .apply-flow-block--work-and-education-timeline', form).filter(shows)) {
      const title = line(block.querySelector('.apply-flow-block__title')?.textContent) || 'Entries';
      const required = !!block.querySelector('.apply-flow-block__title--required');
      const add = () => first('.apply-flow-profile-item-tile__new-tile', block);
      const type = add()?.dataset.qa?.match(/^add(\d+)$/)?.[1];
      const forPerson = (what, must, holds, needs) => report.left.push({ ...(needs?.length ? { needs } : {}), label: what, why: '', open: false, required: must, el: add() || block, item: { el: add() || block, kind: 'tile', all: [], holds } });
      const entries = type === WORK ? me.jobs : type === EDUCATION ? me.schools : null;
      if (!entries?.length || !tools.tap) { if (!tilesOf(block).length) forPerson(title, required, () => tilesOf(block).map((each) => line(each.textContent)).join('; ')); continue; }
      if (openForm(block)) continue;   // the person is in it
      const there = tilesOf(block);
      if (there.length) { forPerson(title + ': check what is there from before', false, () => ''); continue; }
      let saved = 0;
      for (const entry of entries) {
        const name = type === WORK ? `${entry.title}, ${entry.company}` : [entry.kind && entry.field || '', entry.school].filter(Boolean).join(', ');
        const has = () => tilesOf(block).some((tile) => { const text = line(tile.textContent).toLowerCase(); return (type === WORK ? [entry.title, entry.company] : [entry.school]).every((each) => text.includes(line(each).toLowerCase())); });
        const count = tilesOf(block).length;
        let note = '', needs = [];
        let good = !!add() && tools.tap(add()) && !!await tools.until(() => openForm(block)?.querySelector('.input-row'), 6000);
        if (good) {
          await tools.until(() => !first('.skeleton, .cx-select--loading', block), 5000);
          await tools.wait(200);
          const rows = () => all('.input-row', openForm(block)).filter((row) => !row.querySelector('.input-row') && shows(row));
          const mine = [];
          for (const row of rows()) {
            const ask = `${title}: ${name}: ${labelOf(row)}`, said = theirs(ask);
            let done = await (said ? theirRow(row, said) : fillRow(row, type, entry, tools)).catch(() => false);
            if (!done && applyFill.told && labelOf(row) && needed(row) && !filledIn(row)) { const one = said ? null : await rowAsk(row, ask); needs.push(one); done = false; }
            if (done) mine.push([row, all('input, textarea', row).map((el) => el.type === 'checkbox' ? el.checked : el.value).join('|')]); else if (done === false) good = good && !needed(row) && !row.querySelector('[type="checkbox"]');
          }   // "Current job" left open would tell Oracle no
          const graduated = rows().find((row) => /^graduatedFlag$/.test(nameOf(row.querySelector('input') || row)));
          note = graduated && !entry.open && !filledIn(graduated) ? `${title}: ${name}. Tick "${labelOf(graduated) || line(graduated.textContent)}" if you finished` : '';
          await tools.wait(300);
          // read back before saving: every value still ours, and nothing that is needed is empty
          good = good && !!openForm(block) && mine.length > 1 && mine.every(([row, was]) => row.isConnected && all('input, textarea', row).map((el) => el.type === 'checkbox' ? el.checked : el.value).join('|') === was) && rows().every((row) => !needed(row) || filledIn(row));
          if (good) {
            tools.tap(first('.save-btn', block));
            // Oracle checks the entry on its own computer first, and the button is off meanwhile. On again with the form still open: refused
            const pressed = Date.now(), kept = () => !openForm(block) && tilesOf(block).length === count + 1 && has();
            await tools.until(() => kept() || Date.now() - pressed > 1200 && openForm(block) && first('.save-btn', block) && !first('.save-btn', block).disabled, 20000);
            good = kept();
          }
          if (!good && openForm(block)) { tools.tap(first('.cancel-btn', block)); await tools.until(() => !openForm(block), 3000); }
        }
        if (good) { if (note) forPerson(note, false, () => ''); saved++; report.filled.push({ key: 'tile', label: title, value: name, el: block }); } else forPerson(`${title}: ${name}`, required && !saved, () => has() ? name : '', needs.every(Boolean) ? needs : []);
      }
    }
    // a file from an earlier application stays until the person takes it away
    for (const old of all('.attachment-upload-button__download, .attachment-upload-button-mobile__download', form)) {
      const host = hostOf(old);
      if (host && shows(old) && !sent.has(line(old.textContent))) report.left.push({ label: `${FILES[host.tagName]}: ${line(old.textContent)} is attached from before. Remove it there to use the new one`, why: '', open: false, required: false, el: old, item: { el: old, kind: 'tile', all: [], holds: () => '' } });
    }
    return report;
  }

  // ---- the page ----
  // before page 1 stands a part with the same number, empty or with "Import your profile". That one is the person's
  const sections = () => all('.apply-flow-section').filter((el) => shows(el) && all('.apply-flow-block', el).some((block) => blockOf(block) !== 'profile-import'));
  let seen = { at: '', rows: -1, since: 0, from: 0 };
  const LATE = ['personal-information-basic', 'personal-information-address', 'disqualification-questions', 'static-questionnaire', 'file-upload', 'tile-profile-items'];
  function form() {
    const parts = sections();
    if (!parts.length || stop() || ended()) return null;
    // with a "Next" or page numbers only one page may show. If not, we don't know which one we are on
    if (parts.length > 1 && document.querySelector('[data-qa="applyFlowPaginationNextButton"], .apply-flow-navigation-pages__link')) return null;
    const box = parts.length > 1 ? parts[0].closest('form, .apply-flow__content, .apply-flow') || parts[0].parentElement : parts[0];
    // every block loads by itself. Wait until none is empty and nothing has been added for half a second, 15 seconds at most
    const at = location.pathname + parts.length + '/' + parts[0].dataset.sectionNumber, rows = all('.input-row, .apply-flow-profile-item-tile__new-tile, input[type="file"]', box).length;
    if (seen.at !== at) seen = { at, rows: -1, since: Date.now(), from: Date.now(), ok: false };
    if (seen.rows !== rows) { seen.rows = rows; seen.since = Date.now(); }
    if (seen.ok) return box;
    const waiting = first('.skeleton, .cx-select--loading, .address-form-element__skeleton', box) || all('.apply-flow-block', box).filter(shows).some((block) => LATE.some((kind) => blockOf(block).startsWith(kind)) && !block.querySelector('.apply-flow-block__form-list input, .apply-flow-block__form-list textarea, .apply-flow-block__form-list button, .apply-flow-block__form-list p')) ||
      all('.apply-flow-block', box).some((block) => blockOf(block).startsWith('personal-information-address') && block.querySelector('input[name="country"]')?.value && !block.querySelector('.address-form .input-row'));
    if (rows && !waiting && Date.now() - seen.since > 500 || rows && Date.now() - seen.from > 15000) { seen.ok = true; return box; }
    return null;
  }
  // 'signin': the email step and the questions Oracle asks to know the person again. 'code': the six boxes, also after sending
  function stop() {
    if (all('iframe[src*="hcaptcha.com"], iframe[src*="recaptcha"]').some((frame) => shows(frame) && frame.getBoundingClientRect().height > 60 && /challenge|checkbox|anchor|bframe/.test(frame.src) && getComputedStyle(frame).opacity !== '0')) return 'captcha';
    if (first('.pin-code-input, .pin-code-verification')) return 'code';
    if (sections().length) return null;
    return first('.email-verification, .apply-flow-email, .quick-apply-flow-email-verification, .apply-flow-last-name-check, .apply-flow-date-of-birth-check, .apply-flow-phone-check, .apply-flow-summary-token-expired, .apply-flow-summary-candidate-exists') || first('input[type="email"][name="primary-email"]') || /\/my-profile\/sign-in/.test(location.pathname) ? 'signin' : null;
  }
  // nothing to fill in any more: 'applied' before, or the job is 'closed'
  function ended() {
    if (first('.apply-flow-already-applied, .apply-flow-summary-already-applied, .apply-flow-unconfirmed-submission, .quick-apply-flow-already-applied, .quick-apply-flow-unconfirmed-submission')) return 'applied';
    return /\/404$/.test(location.pathname) ? 'closed' : '';
  }
  // Oracle's own words for a job application it has taken in, exactly as its page has them (en, es, fr, de, pt-BR, zh-CN). Any other language: we ask the person.
  // "We received your job application for ... you still need to confirm" and "You're almost done" are not among them
  const THANKS = ['Thank you for your job application.', 'Thank you for submitting your job application. You now need to provide additional info to be considered for this position.',
    'Gracias por su aplicación para puesto.', 'Gracias por su enviar su aplicación para puesto. Ahora debe proporcionar información adicional para que se lo considere para esta posición.',
    'Nous vous remercions pour votre candidature.', "Merci d'avoir soumis votre candidature. Vous devez maintenant fournir des informations supplémentaires afin de pouvoir être considéré pour ce poste.",
    'Vielen Dank für Ihre Bewerbung.', 'Vielen Dank für das Weiterleiten Ihrer Bewerbung. Damit Sie für diese Stelle berücksichtigt werden, müssen Sie jetzt weitere Infos angeben.',
    'Agradecemos sua candidatura.', 'Obrigado por enviar sua candidatura. É necessário fornecer informações adicionais para ser considerado para a posição.',
    '感谢您进行职务申请。', '感谢您提交职务申请。您现在需要提供附加信息，才会进入此职位的人选考虑范围。'];
  function received() {   // three things at once: their profile page, the form gone, and a green message with exactly these words
    if (!/^\/hcmUI\/CandidateExperience\/[\w-]+\/sites\/[^/]+\/my-profile\/?$/.test(location.pathname) || document.querySelector('.apply-flow-section')) return '';
    const said = all('.notifications__item--success .notifications__item-message, .cx-notifications__item--success').filter(shows).map((each) => line(each.textContent));
    return said.find((text) => THANKS.includes(text)) || '';
  }
  // "Go to Next Issue" turns into the send button when no error is left
  const SEND = '.apply-flow-pagination__submit-button, .fixer__go-to-next-button--submit';
  const isSend = (el) => !!el && el.matches(SEND);

  return {
    id: 'oracle', name: 'Oracle',
    skip: (el) => isPrefix(el) && !!el.closest('.phone-row')?.querySelector('.phone-row__input'),   // the country belongs to the number, and is read with it
    asks: { signin: 'Enter your email on this page first' },
  origins: ['https://*.oraclecloud.com/*'],
    host: /^[\w-]+\.fa(\.[\w-]+)?\.oraclecloud\.com$/,
    open: (url) => { const job = url.pathname.match(JOB); return job ? `${url.origin}${job[1]}/job/${job[2]}/apply/email` : ''; },
    key: (url) => decodeURIComponent(url.pathname.match(JOB)?.[2] || ''),   // REQ_794970, 2026-462138, 240966
    autopilot: false,
    form, stop, ended, received, question, fields, value, fill, tiles,
    step: () => { const parts = sections(); return !parts.length || !form() ? '' : parts.length > 1 ? 'one page' : 'page ' + parts[0].dataset.sectionNumber; },
    slot: (name) => OTHER.test(String(name).replace(/-\d+$/, '')) || OTHER.test(name) ? name : '',
    choices,
    options: '[role="option"], [role="gridcell"], input.cx-select-input, input[role="combobox"], .profile-item-content label.apply-flow-input-checkbox',
    inner: '.profile-item-footer',   // "Save" in here keeps one job or school, it does not send
    leave: (item) => item.kind === 'own' && item.el.getAttribute('role') !== 'radiogroup',
    controls: 'ul.cx-select-pills-container',   // answers that are not input fields
    taps: '.cx-select-pill-section, .apply-flow-profile-item-tile__new-tile, .profile-item-footer .save-btn, .profile-item-footer .cancel-btn',   // the only buttons the engine may press for us
    // the file goes up at once, and the box is made anew. Fields clicked or typed meanwhile can be lost
    afterAttach: async (area, { until, wait }) => {
      const name = area.querySelector?.('input[type="file"]')?.files?.[0]?.name;
      if (!name) return undefined;
      const up = () => all('.attachment-upload-button__download, .attachment-upload-button-mobile__download, .misc-attachment-list__item-name').some((each) => line(each.textContent) === name);
      const bad = () => first('.upload-input-row__validation');
      await until(() => up() || bad(), 45000, 150);
      await wait(300);
      if (up()) sent.add(name);
      return up();
    },
    next: () => { const hit = first('[data-qa="applyFlowPaginationNextButton"]'); return isSend(hit) ? null : hit; },
    submit: () => first(SEND),
    done: (box) => !!box && !first('.profile-item-content, .input-row--invalid, .input-row__validation', box) && all('.input-row', box).filter((row) => !row.querySelector('.input-row') && shows(row) && needed(row)).every(filledIn) &&
      all('.apply-flow-block', box).filter((block) => shows(block) && block.querySelector('.apply-flow-block__title--required')).every((block) => !block.querySelector('.profile-item-container') || tilesOf(block).length) && !first('[class*="drag-and-drop-label--required"]', box)
  };
})();
