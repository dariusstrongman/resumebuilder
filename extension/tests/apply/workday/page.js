// A local copy of Workday's apply pages, built from a shape (shapes.cjs). It behaves like the real controls as far as public code and guides show:
// values live in the page's own state, a field counts only when the state took it, and a redraw builds every element anew.
// window.wd.truth() is what the site would send. Nothing here talks to a network.
(() => {
  const { shape, parsed, account } = window.__wd;
  const Q = shape.quirks || {}, dom = shape.dom || 'now';
  const S = { step: -1, values: {}, saved: {}, entries: {}, at: shape.at || 'wizard', sent: 0, presses: [], number: 3, wiped: {}, errors: [], signedIn: !shape.signin, authTyped: 0, resume: shape.resume };
  const h = (tag, attrs = {}, ...inside) => { const el = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== false && v !== null) k.startsWith('on') ? el.addEventListener(k.slice(2), v) : el.setAttribute(k, v === true ? '' : v); el.append(...inside.flat().filter((x) => x !== null && x !== undefined)); return el; };
  const auto = (id) => dom === 'bare' ? {} : { 'data-automation-id': id };
  const root = document.getElementById('root');
  const later = (ms, work) => setTimeout(work, ms);
  let deaf = !!Q.deaf, popups = [];
  const closePopups = () => { popups.forEach((each) => each.close()); popups = []; };
  document.addEventListener('mousedown', (e) => { for (const each of [...popups]) if (!each.box.contains(e.target) && !each.owner.contains(e.target)) { each.close(); popups = popups.filter((x) => x !== each); } }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePopups(); });

  // ---- fields of the step showing ----
  const stepOf = () => shape.flow[S.step];
  const LISTS = { work: 'workExperience', school: 'education', lang: 'language', web: 'webAddress', cert: 'certification' };
  function fieldsNow() {
    const step = stepOf(), out = [];
    if (!step) return out;
    for (const f of shape.steps[step] || []) {
      if (!f.list) { out.push(f); continue; }
      (S.entries[f.list] || []).forEach((n, i) => f.fields.forEach((g) => out.push({ ...g, id: `${LISTS[f.list]}-${n}--${g.id}`, part: g.id, entry: n, index: i, list: f.list, when: g.when && [`${LISTS[f.list]}-${n}--${g.when[0]}`, g.when[1]] })));
    }
    return out.filter((f) => !f.when || (f.when[1] === false ? !get(f.when[0]) : [].concat(get(f.when[0]) ?? '').includes(f.when[1])));
  }
  const get = (id) => S.values[id];
  const EMPTY = { box: false, boxes: [], prompt: [], file: [] };
  const valueOf = (f) => S.values[f.id] ?? f.value ?? EMPTY[f.kind] ?? '';
  function set(f, value, { redraw = true } = {}) {
    S.values[f.id] = value;
    if (f.kind !== 'text' && f.kind !== 'long' && redraw) {
      if (/^Application Questions/.test(stepOf()) && Q.slowDefinition) {   // the site answers later and draws over what was given meanwhile
        const then = JSON.parse(JSON.stringify(S.values));
        if (!S.defs || S.defs < Q.slowDefinition) { S.defs = (S.defs || 0) + 1; later(420, () => { S.values = then; render(); }); return; }
      }
      if (f.redraws || shape.steps[stepOf()].some((g) => g.when?.[0] === f.id) || f.part === 'currentlyWorkHere') later(Q.slow ? 700 : 120, () => { for (const id of f.redraws || []) { delete S.values[id]; } render(); });
    }
    const wipe = (Q.wipe || {})[f.id];   // a redraw that loses a value: that many times
    if (wipe && (S.wiped[f.id] || 0) < wipe) { S.wiped[f.id] = (S.wiped[f.id] || 0) + 1; later(Q.wipeAfter || 300, () => { delete S.values[f.id]; render(); }); }
  }

  // ---- controls ----
  function tracked(el, f, value) {   // as React does: a value written past it, without its own setter, is not seen
    const proto = Object.getPrototypeOf(el), native = Object.getOwnPropertyDescriptor(proto, 'value');
    let known = String(value);
    native.set.call(el, known);
    Object.defineProperty(el, 'value', { configurable: true, get() { return native.get.call(this); }, set(v) { known = String(v); native.set.call(this, v); } });
    let dirty = false;
    const shapeIt = (v) => f.id.endsWith('phoneNumber') && Q.phoneFormat && /^\D*(?:\d\D*){10}$/.test(v) ? v.replace(/\D/g, '').replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3') : v;
    el.addEventListener('input', () => { const now = native.get.call(el); if (now === known) return; known = now; dirty = true; if (!Q.blurCommits) set(f, now); });
    el.addEventListener('focusout', () => { const now = shapeIt(native.get.call(el)); if (dirty || !Q.blurCommits) { native.set.call(el, now); known = now; if (now !== valueOf(f)) set(f, now); } });
  }
  const label = (f, id) => {
    const marks = { star: ['*'], span: [h('span', { 'aria-hidden': 'true', class: 'req' }, '*')], abbr: [h('abbr', { title: 'required' }, '*')], word: [' (Required)'], none: [] };
    return h(['radio', 'boxes'].includes(f.kind) ? 'legend' : 'label', { for: id, id: id + '-label' }, f.label, ...(f.req ? marks[shape.marks || 'span'] : []));
  };
  const aria = (f) => ({ 'aria-required': f.req && (shape.marks === 'none' || dom === 'bare') ? 'true' : undefined, 'aria-invalid': S.errors.some((e) => e.id === f.id) ? 'true' : undefined });

  function text(f, id) {
    const el = h(f.kind === 'long' ? 'textarea' : 'input', { id, type: f.kind === 'long' ? undefined : 'text', maxlength: f.max, name: f.id.split('--').pop(), ...auto(dom === 'classic' ? classicId(f) : f.id.split('--').pop()), ...aria(f), readonly: f.readonly });
    tracked(el, f, valueOf(f));
    return el;
  }
  function list(f, id) {
    const now = valueOf(f);
    const button = h('button', { type: 'button', id, 'aria-haspopup': 'listbox', 'aria-labelledby': dom === 'bare' ? id + '-label' : undefined, 'aria-label': dom === 'bare' ? undefined : `${f.label} ${now || 'Select One'}${f.req ? ' Required' : ''}`, name: f.id.split('--').pop(), ...aria(f) }, now || 'Select One');
    button.addEventListener('click', () => {
      if (deaf) { deaf = false; return; }
      const open = popups.find((each) => each.owner === button);
      closePopups();
      if (open) return;
      const box = h('ul', { role: 'listbox', id: id + '-list', tabindex: '-1' });
      const close = () => { box.remove(); button.removeAttribute('aria-expanded'); };
      const draw = () => box.replaceChildren(...['Select One', ...f.options].map((option) => h('li', { role: 'option', id: 'o' + Math.random().toString(36).slice(2), 'aria-selected': String(option === now), 'aria-disabled': option === 'Select One' ? 'true' : undefined, onclick: () => { if (option === 'Select One') return; closePopups(); button.textContent = option; set(f, option); } }, h('div', {}, option))));
      popups.push({ box, owner: button, close });
      button.setAttribute('aria-expanded', 'true');
      later(Q.slow ? 900 : 150, () => { if (!popups.some((each) => each.box === box)) return; document.body.append(box); button.setAttribute('aria-controls', box.id); if (Q.slow) later(500, draw); else draw(); });
    });
    return button;
  }
  function prompt(f, id) {
    const boxId = 'ms-' + id, picked = h('ul', { role: 'listbox', ...auto('selectedItemList'), 'aria-label': 'items selected' });
    const paint = () => picked.replaceChildren(...valueOf(f).map((name) => h('li', { role: 'presentation', ...auto('menuItem') }, h('div', { ...auto('selectedItem'), role: 'option', title: name, 'aria-label': `${name}, press delete to clear value.` }, h('p', { ...auto('promptOption') }, name), h('div', { ...auto('DELETE_charm'), role: 'button', 'aria-label': 'delete ' + name, onclick: () => { set(f, valueOf(f).filter((x) => x !== name)); paint(); } }, '\u00d7')))));
    const input = h('input', { id, type: 'text', 'data-uxi-widget-type': dom === 'bare' ? undefined : 'selectinput', 'data-uxi-multiselect-id': boxId, role: dom === 'bare' ? 'combobox' : undefined, placeholder: 'Search', autocomplete: 'off', ...aria(f) });
    const box = h('div', { id: boxId, ...auto('multiSelectContainer') }, h('div', { ...auto('multiselectInputContainer') }, picked, input, h('span', { ...auto('promptIcon') }, '\u2261')));
    paint();
    const leaves = f.tree ? Object.entries(f.tree).flatMap(([name, inside]) => inside || [name]) : f.options;
    const pick = (name) => { const now = valueOf(f); set(f, f.multi ? [...now.filter((x) => x !== name), name] : [name]); paint(); };
    const show = (rows, back) => {
      closePopups();
      const area = h('div', { ...auto('activeListContainer'), role: 'listbox', style: 'height:160px;overflow:auto' });
      const pop = h('div', { 'data-automation-widget': 'wd-popup', 'data-associated-widget': boxId }, back ? h('button', { type: 'button', ...auto('backButton'), onclick: () => show(Object.keys(f.tree)) }, 'Back') : null, area);
      const draw = () => {
        const first = Q.virtual ? Math.floor(area.scrollTop / 20) : 0, part = Q.virtual ? rows.slice(first, first + 10) : rows;
        area.replaceChildren(h('div', { style: `height:${first * 20}px` }), ...part.map((name) => {
          const inside = !back && f.tree?.[name];
          return h('div', { role: 'option', 'aria-label': name, 'aria-setsize': rows.length, style: 'height:20px', onclick: () => { if (inside) return show(inside, true); if (!f.multi) closePopups(); pick(name); } }, h('div', { ...auto('promptLeafNode'), 'data-uxi-multiselectlistitem-hassidecharm': String(!!inside) }, h('div', { ...auto('promptOption'), 'data-automation-label': name }, name), inside ? '\u203a' : ''));
        }), h('div', { style: `height:${Math.max(0, rows.length - first - part.length) * 20}px` }));
        if (!rows.length) area.append('No Items.');
      };
      popups.push({ box: pop, owner: box, close: () => pop.remove() });
      document.body.append(pop); draw();
      if (Q.virtual) { let last = 0; area.addEventListener('scroll', () => { const now = Math.floor(area.scrollTop / 20); if (now !== last) { last = now; draw(); } }); }
    };
    let typed = '', native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    input.addEventListener('input', () => { typed = native.get.call(input); });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const word = typed;
      later(Q.slow ? 1200 : 250, () => {
        if (!input.isConnected) return;
        if (!word) return show(f.searchOnly ? [] : f.tree ? Object.keys(f.tree) : f.options);
        const found = leaves.filter((name) => name.toLowerCase().includes(word.toLowerCase()) && !(Q.bracketsMissed && name.includes('(')));
        if (found.length === 1 && !Q.neverAutoPick) { native.set.call(input, ''); typed = ''; pick(found[0]); if (Q.leavesListOpen) show(found); } else show(found);
      });
    });
    return box;
  }
  function when(f, id) {
    const parts = { month: ['Month', 'Year'], date: ['Month', 'Day', 'Year'], year: ['Year'] }[f.kind];
    const now = valueOf(f) || {}, wrap = h('div', { ...auto('dateInputWrapper'), id });
    for (const part of parts) {
      const size = part === 'Year' ? 4 : 2, blank = { Month: 'MM', Day: 'DD', Year: 'YYYY' }[part];
      const shown = h('div', { ...auto(`dateSection${part}-display`), 'aria-hidden': 'true', class: 'over' });
      const input = h('input', { type: 'text', role: 'spinbutton', 'aria-label': part, id: `${id}-dateSection${part}-input`, ...auto(`dateSection${part}-input`) });
      const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
      const paint = () => { const v = (valueOf(f) || {})[part]; shown.textContent = v ? String(v).padStart(size, '0') : blank; input.setAttribute('aria-valuetext', v ? String(v) : blank); if (v) input.setAttribute('aria-valuenow', v); else input.removeAttribute('aria-valuenow'); native.set.call(input, v ? String(v) : ''); };
      const take = (v) => { const next = { ...(valueOf(f) || {}) }; if (v) next[part] = v; else delete next[part]; S.values[f.id] = next; paint(); };
      if (Q.dates === 'arrow') input.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') take((parseInt(native.get.call(input)) || 0) + (e.key === 'ArrowUp' ? 1 : -1)); });
      else input.addEventListener('input', () => { const v = parseInt(native.get.call(input)); take(!v ? 0 : part === 'Month' ? Math.min(12, v) : part === 'Day' ? Math.min(31, v) : v); });
      input.addEventListener('focusout', paint);
      wrap.append(input, shown, part === parts.at(-1) ? '' : '/');
      paint();
    }
    return h('div', {}, wrap, h('button', { type: 'button', ...auto('dateIcon'), 'aria-label': 'Calendar' }, '\u25a6'));
  }
  function ticks(f, id) {
    const radio = f.kind === 'radio', now = valueOf(f);
    return h('div', { role: radio ? 'radiogroup' : 'group', id }, f.options.map((option, i) => {
      const each = h('input', { type: radio ? 'radio' : 'checkbox', id: `${id}-${i}`, name: f.id, value: String(i) });
      each.checked = radio ? now === option : now.includes(option);
      each.addEventListener('change', () => set(f, radio ? option : each.checked ? [...valueOf(f), option] : valueOf(f).filter((x) => x !== option)));
      return h('div', {}, each, h('label', { for: each.id }, option));
    }));
  }
  function box(f, id) { const el = h('input', { type: 'checkbox', id, ...aria(f) }); el.checked = !!valueOf(f); el.addEventListener('change', () => set(f, el.checked)); return el; }
  function file(f, id) {
    const items = h('div', {});
    const paint = () => items.replaceChildren(...valueOf(f).map((name) => h('div', { ...auto('file-upload-item') }, h('div', { ...auto('file-upload-item-name') }, name), h('div', { ...auto('file-upload-successful') }, 'Successfully Uploaded!'), h('button', { type: 'button', ...auto('delete-file'), 'aria-label': 'Delete ' + name, onclick: () => { S.values[f.id] = valueOf(f).filter((x) => x !== name); paint(); } }, 'Delete'))));
    const input = h('input', { type: 'file', id, multiple: true, ...auto('file-upload-input-ref'), style: 'display:none', accept: f.accept });
    input.addEventListener('change', () => { const names = [...input.files].map((each) => each.name); later(Q.slow ? 1500 : 250, () => { if (Q.uploadFails) { S.errors = [{ id: f.id, text: 'The file could not be uploaded.' }]; render(); return; } S.values[f.id] = [...valueOf(f), ...names]; if (Q.readsFile && parsed && !S.readOnce) { S.readOnce = true; later(500, () => { apply(parsed); render(); }); } paint(); if (input.isConnected) input.value = ''; else render(); }); });
    paint();
    return h('div', { ...auto('attachments-FileUpload') }, h('div', { ...auto('file-upload-drop-zone') }, 'Drop files here or ', h('button', { type: 'button', ...auto('select-files') }, 'Select files'), input), items);
  }
  const MAKE = { text, long: text, list, prompt, month: when, date: when, year: when, radio: ticks, boxes: ticks, box, file };
  const classicId = (f) => ({ 'name--legalName--firstName': 'legalNameSection_firstName', 'name--legalName--lastName': 'legalNameSection_lastName', 'address--addressLine1': 'addressSection_addressLine1', 'address--city': 'addressSection_city', 'address--countryRegion': 'addressSection_countryRegion', 'address--postalCode': 'addressSection_postalCode', 'phoneNumber--phoneType': 'phone-device-type', 'phoneNumber--countryPhoneCode': 'country-phone-code', 'phoneNumber--phoneNumber': 'phone-number', 'source--source': 'sourcePrompt' }[f.id] || (f.part === 'schoolName' ? 'schoolItem' : f.part === 'fieldOfStudy' ? 'field-of-study' : f.id.split('--').pop()));
  let count = 0;
  function draw(f) {
    const id = dom === 'now' ? f.id : 'input-' + ++count;
    const attrs = dom === 'now' ? { 'data-automation-id': 'formField-' + f.id.split('--').pop(), 'data-fkit-id': f.id } : dom === 'classic' ? { 'data-automation-id': 'formField-' + classicId(f) } : { class: 'css-1x' };
    const inside = [label(f, id), f.help ? h('div', { ...auto('helpText'), class: 'help' }, f.help) : null, MAKE[f.kind](f, id)];
    const wrong = S.errors.find((e) => e.id === f.id);
    if (wrong) inside.push(h('div', { ...auto('inputAlert'), role: 'alert' }, 'Error: ' + wrong.text));
    const out = h(['radio', 'boxes'].includes(f.kind) ? 'fieldset' : 'div', attrs, ...inside);
    return f.notice ? h('div', { role: 'group', 'aria-labelledby': 'Terms-and-Conditions-section' }, h('h3', { id: 'Terms-and-Conditions-section' }, 'Terms and Conditions'), h('div', { ...auto('instructionalText') }, h('p', {}, f.notice)), out) : out;
  }

  // ---- the page ----
  function addEntry(name) { S.entries[name] = [...(S.entries[name] || []), S.number]; S.number += Q.jumpyNumbers ? 7 : 1; return S.entries[name].at(-1); }
  function wizard() {
    const step = stepOf(), last = /^Review\b/.test(step);
    const bar = h('ol', { ...auto('progressBar'), 'aria-label': 'progress' }, shape.flow.map((name, i) => h('li', { ...auto(i === S.step ? 'progressBarActiveStep' : i < S.step ? 'progressBarCompletedStep' : 'progressBarInactiveStep'), 'aria-current': i === S.step ? 'step' : undefined }, h('label', {}, `${i === S.step ? 'current ' : ''}step ${i + 1} of ${shape.flow.length}`), h('div', {}), h('label', {}, name))));
    const body = h('div', {}), page = h('div', { ...auto('applyFlowPage') }, h('h2', {}, step), h('p', {}, '* Indicates a required field'), body);
    if (S.errors.length) page.prepend(h('div', { ...auto('errorBanner'), role: 'alert' }, h('div', { ...auto('errorHeading') }, 'Errors Found'), ...S.errors.map((e) => h('div', {}, `Error - ${e.label || 'Page'}: ${e.text}`))));
    const now = fieldsNow(), parts = [];
    const group = (title, ...inside) => { const id = title.replace(/\s+/g, '-') + '-section'; return h('div', { role: 'group', 'aria-labelledby': id }, h(dom === 'bare' ? 'h4' : 'h3', { id }, title), ...inside); };
    if (last) body.append(...Object.entries(S.saved).filter(([, v]) => typeof v === 'string').map(([id, v]) => h('p', {}, v)));
    let section = null, holder = body;
    for (const f of shape.steps[step] || []) {
      if (f.list) {
        section = null; holder = body;
        const numbers = S.entries[f.list] || [];
        const add = h('button', { type: 'button', ...auto('add-button'), 'aria-label': dom === 'bare' ? `Add ${f.title}` : undefined, onclick: () => { addEntry(f.list); later(Q.slow ? 800 : 150, render); } }, numbers.length ? 'Add Another' : 'Add');
        const g = group(f.title, ...numbers.map((n, i) => { const id = `${f.title.replace(/\W+/g, '-')}-${i + 1}-panel`; return h('div', { role: 'group', 'aria-labelledby': id, ...(dom === 'classic' ? { 'data-automation-id': `${LISTS[f.list]}-${i + 1}` } : {}) }, h('h4', { id }, `${f.title.replace(/ \(Optional\)$/, '')} ${i + 1}`), h('button', { type: 'button', ...auto('panel-set-delete-button'), onclick: () => { S.deleted = (S.deleted || 0) + 1; S.entries[f.list] = numbers.filter((x) => x !== n); render(); } }, 'Delete'), ...now.filter((g2) => g2.list === f.list && g2.entry === n).map(draw)); }), add);
        parts.push(g); continue;
      }
      if (!now.some((g) => g.id === f.id)) continue;
      if (f.section && f.section !== section) { section = f.section; holder = group(section); parts.push(holder); }
      else if (!f.section) { section = null; holder = body; }
      const el = draw(f);
      holder === body ? parts.push(el) : holder.append(el);
    }
    const press = h('button', { type: Q.typeSubmit ? 'submit' : undefined, ...(dom === 'bare' ? {} : { 'data-automation-id': dom === 'classic' ? 'bottom-navigation-next-button' : 'pageFooterNextButton' }), onclick: (e) => { e.preventDefault(); S.presses.push(step); last ? submit() : save(); } }, last ? 'Submit' : step === shape.flow[0] && /Autofill|Quick Apply/.test(step) ? 'Continue' : shape.nextText || 'Save and Continue');
    root.replaceChildren(h('div', { ...auto('applyFlowContainer') }, h('a', { href: '#', ...auto('backToJobPosting') }, 'Back to Job Posting'), h('h3', { ...auto('jobTitleHeading') }, 'Dispatch Coordinator'), bar, page, h('div', { ...auto('pageFooter') }, h('button', { type: 'button', ...auto('pageFooterBackButton') }, 'Back'), press)));
    if (S.fresh && Q.slow) { S.fresh = false; const [now_, ...rest] = parts; if (now_) body.append(now_); rest.forEach((part, i) => later(500 + i * 260, () => body.append(part))); } else body.append(...parts);
  }
  function render() { closePopups(); if (S.at === 'wizard') wizard(); else PLACES[S.at](); }
  const filled = (f, v) => f.kind === 'box' ? !!v : Array.isArray(v) ? v.length > 0 : v && typeof v === 'object' ? { month: ['Month', 'Year'], date: ['Month', 'Day', 'Year'], year: ['Year'] }[f.kind].every((p) => v[p]) : !!v;
  function save() {
    const now = fieldsNow();
    S.errors = now.filter((f) => f.req && !filled(f, valueOf(f))).map((f) => ({ id: f.id, label: f.label, text: 'The field ' + f.label + ' is required and must have a value.' }));
    for (const f of now) { const v = valueOf(f); if (f.kind === 'month' && v && (!!v.Month !== !!v.Year)) S.errors.push({ id: f.id, label: f.label, text: 'Enter a full date.' }); }
    if (!S.errors.length && Q.saveFailsOnce === stepOf() && !S.failed) { S.failed = true; S.errors = [{ id: '', text: 'Something went wrong. Please try again.' }]; }
    const no = (Q.refuses || []).find((each) => each.step === stepOf() && (S.refused?.[each.id] || 0) < (each.times || 99));   // the site itself does not like a value that is there
    if (!S.errors.length && no) { (S.refused ||= {})[no.id] = (S.refused[no.id] || 0) + 1; S.errors = [{ id: no.id, label: now.find((f) => f.id === no.id)?.label, text: no.text }]; }
    if (S.errors.length) { window.__wd.tell?.('errors', stepOf(), S.errors.map((e) => e.text)); return render(); }
    window.__wd.tell?.('save', stepOf(), window.wd.fields().map(({ id, part, list, index, label, req, value }) => ({ id, part, list, index, label, req, value })));
    for (const f of now) S.saved[f.id] = JSON.parse(JSON.stringify(valueOf(f)));
    (S.log ||= {})[stepOf()] = now.map((f) => f.id);
    if (/Autofill|Quick Apply/.test(stepOf()) && valueOf(now[0]).length) apply(parsed);
    if (!Q.neverDisabled) [...root.querySelectorAll('button')].at(-1)?.setAttribute('disabled', '');
    later(Q.slow ? 1500 : 250, () => { S.step++; S.errors = []; S.fresh = true; if (Q.signsOutAfter === shape.flow[S.step - 1]) S.at = 'signin'; render(); });
  }
  function apply(more) {   // what the site itself writes: the account, an earlier application, or its reading of the resume
    for (const [id, v] of Object.entries(more?.fields || {})) S.values[id] = v;
    for (const [name, entries] of Object.entries(more?.entries || {})) for (const each of entries) { const n = addEntry(name); for (const [part, v] of Object.entries(each)) S.values[`${LISTS[name]}-${n}--${part}`] = v; }
  }
  function submit() {
    window.__wd.tell?.('SUBMIT', stepOf(), {});
    S.sent++; window.sent = (window.sent || 0) + 1;
    later(200, () => { S.at = 'sent'; render(); });
  }
  const login = (...more) => h('div', { ...auto('signInContent') }, h('h2', {}, 'Create Account'), h('form', { onsubmit: (e) => e.preventDefault() }, h('label', { for: 'em' }, 'Email Address*'), h('input', { id: 'em', type: 'text', ...auto('email'), oninput: () => S.authTyped++ }), h('label', { for: 'pw' }, 'Password*'), h('input', { id: 'pw', type: 'password', ...auto('password'), oninput: () => S.authTyped++ }), h('label', { for: 'pw2' }, 'Verify New Password*'), h('input', { id: 'pw2', type: 'password', ...auto('verifyPassword'), oninput: () => S.authTyped++ }), h('input', { type: 'text', name: 'website', ...auto('beecatcher'), style: 'display:none', oninput: () => S.authTyped++ }),
    h('input', { type: 'checkbox', id: 'cr', ...auto('createAccountCheckbox'), onchange: () => S.authTyped++ }), h('label', { for: 'cr' }, 'I agree to the privacy notice'), h('div', { ...auto('noCaptchaWrapper') }, h('button', { type: 'submit', ...auto('createAccountSubmitButton') }, 'Create Account'), h('div', { ...auto('click_filter'), role: 'button', 'aria-label': 'Create Account', onclick: () => { S.presses.push('account'); S.signedIn = true; if (shape.verify && !S.verified) S.at = 'verify'; else enter(); render(); } }, 'Create Account'))), ...more);
  const PLACES = {
    posting: () => root.replaceChildren(h('h2', { ...auto('jobPostingHeader') }, 'Dispatch Coordinator'), h('a', { role: 'button', href: '#', ...auto('adventureButton'), onclick: (e) => { e.preventDefault(); S.presses.push('apply'); S.at = 'choice'; render(); } }, 'Apply'), h('p', {}, 'Harbor Co is an equal opportunity employer. Thank you for your interest.')),
    choice: () => root.replaceChildren(h('h2', {}, 'Dispatch Coordinator'), h('div', { role: 'dialog', ...auto('wd-popup-frame') }, h('h2', {}, 'Start Your Application'), ...[['autofillWithResume', 'Autofill with Resume'], ['applyManually', 'Apply Manually'], ['useMyLastApplication', 'Use My Last Application']].map(([id, name]) => h('a', { role: 'button', href: '#', ...auto(id), onclick: (e) => { e.preventDefault(); S.presses.push(id); S.at = S.signedIn ? 'wizard' : 'signin'; if (S.at === 'wizard') enter(); render(); } }, name)))),
    signin: () => root.replaceChildren(shape.signin === 'social' && !S.mail ? h('div', { ...auto('signInContent') }, h('button', { ...auto('GoogleSignInButton') }, 'Sign in with Google'), h('button', { ...auto('SignInWithEmailButton'), onclick: () => { S.mail = true; render(); } }, 'Sign in with email')) : login()),
    verify: () => root.replaceChildren(h('div', { ...auto('signInContent') }, h('p', { role: 'alert' }, 'An email has been sent to you. Verify your account before you sign in.'))),
    code: () => root.replaceChildren(h('h2', {}, 'Verify it is you'), h('label', { for: 'otp' }, 'Enter the verification code we sent'), h('input', { id: 'otp', autocomplete: 'one-time-code', type: 'text' })),
    captcha: () => root.replaceChildren(h('h2', {}, 'One more step'), h('iframe', { title: 'reCAPTCHA', src: 'about:blank#recaptcha/api2/anchor', width: 300, height: 74 })),
    applied: () => root.replaceChildren(h('h2', {}, 'Dispatch Coordinator'), h('div', { ...auto('alreadyApplied') }, "You've already applied for this job."), h('a', { href: '#' }, 'View My Applications')),
    closed: () => root.replaceChildren(h('h2', {}, "The page you are looking for doesn't exist."), h('a', { href: '#' }, 'Search for Jobs')),
    broken: () => root.replaceChildren(h('h2', {}, 'Workday is currently unavailable.'), h('p', {}, 'We are experiencing a service interruption. Your service will be restored as quickly as possible.')),
    home: () => root.replaceChildren(h('h2', {}, 'Candidate Home'), h('h3', {}, 'My Applications'), h('p', {}, 'Warehouse Clerk: Application Submitted. Thank you for applying.')),
    account: () => root.replaceChildren(h('div', { role: 'dialog' }, h('h2', {}, 'Congratulations!'), h('p', {}, 'Your account has been created. Thank you for joining.'))),
    sent: () => root.replaceChildren(h('h2', {}, 'Candidate Home'), h('div', { role: 'dialog', ...auto('wd-popup-frame') }, h('button', { 'aria-label': 'Close' }, '\u00d7'), h('h2', {}, shape.thanks?.[0] ?? 'Congratulations!'), h('p', {}, shape.thanks?.[1] ?? 'Thank you for applying! Stay connected and keep track of your progress on your candidate home page.'), shape.tasks ? h('p', {}, 'There are 1 or more tasks for this job that require your attention. Close this message to complete your next task.') : null))
  };
  const enter = () => { S.at = 'wizard'; S.step = S.resume ?? shape.flow.findIndex((name) => name !== 'Create Account/Sign In'); S.fresh = true; };
  window.wd = {
    S, render, go(at) { S.at = at; render(); }, enter() { enter(); render(); },
    step: () => stepOf(), fields: () => fieldsNow().map((f) => ({ id: f.id, part: f.part, list: f.list, index: f.index, entry: f.entry, label: f.label, notice: f.notice, req: !!f.req, kind: f.kind, multi: f.multi, options: f.tree ? Object.entries(f.tree).flatMap(([n, i]) => i || [n]) : f.options, value: valueOf(f), filled: filled(f, valueOf(f)) })),
    person(id, value) { S.values[id] = value; }, prefill: apply
  };
  if (S.at === 'wizard') { if (S.signedIn) enter(); else S.at = 'signin'; }
  if (account) apply(account);
  later(Q.slow ? 1200 : 30, render);
})();
