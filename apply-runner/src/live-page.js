// Runs next to the company's page while the person has it on their phone. It says what is still theirs, where it is, and what a list offers.
// Lists and date boxes that belong to the browser, not to the page, are in no picture. So their choices go to the phone, and the answer into the real field.
// It decides nothing and presses nothing: live.mjs moves the mouse, and only where the person said. It never reads a password, a code or a signature back.
globalThis.applyHands ||= (() => {
  const ids = new Map(), kept = new Map(); let count = 0;   // element -> number; number -> what was open when they came, so that Back finds it again
  const clean = (text) => String(text || '').replace(/\s+/g, ' ').trim(), wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const seen = (el) => { const box = el.getBoundingClientRect(); return el.isConnected && (el.checkVisibility?.({ visibilityProperty: true, opacityProperty: true }) ?? true) && box.width > 3 && box.height > 3; };
  const CHECKS = 'iframe[src*="hcaptcha.com"],iframe[src*="recaptcha"],iframe[src*="challenges.cloudflare.com"],iframe[src*="arkoselabs"]';
  const OPTION = '[role="option"],.select__option,[role="menuitemradio"],[role="listbox"] li:not([role])', NATIVE = /^(date|month|week|time|datetime-local)$/;
  const PROMISE = /signature|\bsign\b|initials|certif|attest|\bagree|acknowledg|consent|\bi (have read|understand|confirm|declare|authori[sz]e|accept)\b/i;
  // the page and every frame of the same address in it
  const docs = (doc = document, out = []) => { out.push(doc); for (const frame of doc.querySelectorAll('iframe,frame')) { let inner = null; try { inner = frame.contentDocument; } catch (_) { /* another address */ } if (inner?.body && seen(frame)) docs(inner, out); } return out; };
  const all = (css) => docs().flatMap((doc) => [...doc.querySelectorAll(css)]);
  function boxOf(el) {
    const { x, y, width, height } = el.getBoundingClientRect(); let dx = 0, dy = 0;
    for (let frame = el.ownerDocument.defaultView?.frameElement; frame; frame = frame.ownerDocument.defaultView?.frameElement) { const at = frame.getBoundingClientRect(); dx += at.x + frame.clientLeft; dy += at.y + frame.clientTop; }
    return [x + dx, y + dy, width, height].map(Math.round);
  }
  const secret = (el) => el.type === 'password' || /one-time-code|password/.test(el.autocomplete || '') || /otp|passcode|verification.?code|security.?code/i.test(`${el.name} ${el.id}`) || el.name === 'code';
  const byId = (el, name) => (el.getAttribute(name) || '').split(/\s+/).map((id) => id && el.ownerDocument.getElementById(id)?.textContent).filter(Boolean).join(' ');
  const labelOf = (el) => clean(byId(el, 'aria-labelledby') || [...(el.labels || [])].map((each) => each.innerText).join(' ') || el.getAttribute('aria-label') || el.closest('fieldset')?.querySelector('legend')?.innerText || el.placeholder || el.title || el.name || '').slice(0, 400);
  const face = (el) => seen(el) ? el : [...(el.labels || [])].find(seen) || el.closest('label') || el.parentElement;   // a round button that is drawn by something else
  const optionText = (el) => clean([...(el.labels || [])][0]?.innerText || el.closest('label')?.innerText || el.getAttribute('aria-label') || el.value);
  const starred = (el) => el.required || el.getAttribute('aria-required') === 'true' || /[*\u2731]\s*$|\(required\)/i.test(labelOf(el));
  const shape = (el, ask) => {   // how a date is written here. '' where it is no date
    const said = `${el.placeholder || ''} ${el.getAttribute('aria-label') || ''} ${ask}`.toLowerCase(), hit = said.match(/\b(mm|dd|yyyy)\s?([/.-])\s?(mm|dd|yyyy)(?:\s?[/.-]\s?(yyyy|dd))?\b/);
    if (hit) return hit[0].replace(/\s/g, '');
    return el.closest('.react-datepicker-wrapper,[class*="datepicker" i],[class*="date-picker" i]') || /\bdate\b/i.test(ask) && (el.getAttribute('aria-haspopup') || el.readOnly) ? 'mm/dd/yyyy' : '';
  };
  const parts = (item) => { const home = item.el.closest('[role="group"],[data-automation-id*="date" i],fieldset') || item.el.parentElement; return [...home.querySelectorAll('input[role="spinbutton"],input[data-automation-id^="dateSection"]')].filter(seen); };

  // ---- one thing on the page, however it was found: { el, all, ask, need, value(), kind, item } ----
  function of({ el, all: group = [el], ask, need, item, value }) {
    const type = el.type || '', tag = el.tagName, vow = !!item?.pledge || PROMISE.test(ask);
    const kind = el.matches(CHECKS) ? 'check' : tag === 'CANVAS' ? 'sign' : tag === 'SELECT' ? el.multiple ? 'many' : 'choice' : type === 'file' ? 'file'
      : type === 'checkbox' && group.length === 1 || type === 'radio' && vow || type === 'checkbox' && vow || el.matches('[role="checkbox"],[role="switch"]') ? 'tick' : type === 'radio' ? 'choice' : type === 'checkbox' ? 'many'
      : NATIVE.test(type) || el.matches('[role="spinbutton"]') && parts({ el }).length > 1 ? 'date' : el.matches('[role="combobox"],[aria-haspopup="listbox"],[aria-haspopup="menu"],[data-uxi-widget-type="selectinput"]') || /^(pick|own)$/.test(item?.kind || '') && !/^(TEXTAREA)$/.test(tag) ? 'list'
      : shape(el, ask) ? 'date' : el.matches('input,textarea,[contenteditable="true"],[contenteditable=""],[role="textbox"]') ? 'text' : 'touch';
    const own = () => group.length > 1 || /^(radio|checkbox)$/.test(type) ? group.filter((each) => each.checked).map(optionText).join(', ') : tag === 'SELECT' ? el.value && clean(el.selectedOptions[0]?.textContent) : el.matches('[role="checkbox"],[role="switch"]') ? (el.getAttribute('aria-checked') === 'true' ? 'yes' : '')
      : el.matches(CHECKS) || tag === 'CANVAS' ? '' : clean(el.value ?? el.innerText);
    return { el, all: group, ask, need, item, kind, vow, value: () => (value ? value() : own()) || (tag === 'CANVAS' && drawn.has(el) ? 'yes' : '') };
  }
  const drawn = new WeakSet();
  for (const type of ['pointerup', 'mouseup']) document.addEventListener(type, (event) => { const el = event.composedPath()[0]; if (event.isTrusted && el?.tagName === 'CANVAS') drawn.add(el); }, true);
  function find() {
    const out = [], had = new Set(), fill = globalThis.applyFill, form = (() => { try { return fill?.formOf(); } catch (_) { return null; } })();
    const add = (one) => { if (one.all.some((el) => had.has(el))) return; one.all.forEach((el) => had.add(el)); out.push(of(one)); };
    if (form) {
      const items = fill.collect(form);
      for (const item of items) {
        const group = item.all?.length ? item.all : [item.el];
        if (item.trap) { group.forEach((el) => had.add(el)); continue; }
        if (group.some((el) => el?.nodeType === 1)) add({ el: group[0], all: group, ask: clean(item.label || item.ask), need: !!(item.required || item.pledge), item, value: () => { try { return clean(fill.valueNow(item)); } catch (_) { return ''; } } });
      }
    }
    for (const el of all(CHECKS)) if (seen(el) && el.getBoundingClientRect().height > 40 && !/size=invisible/i.test(el.src)) add({ el, ask: 'The page asks if you are a person', need: true });
    for (const el of all('canvas')) if (seen(el) && (/sign/i.test(`${el.id} ${el.className} ${el.getAttribute('aria-label')} ${el.parentElement?.innerText}`))) add({ el, ask: labelOf(el) || 'Your signature', need: true });
    const groups = new Map();
    for (const el of all('input,select,textarea,[role="combobox"],[role="checkbox"],[role="switch"],[contenteditable="true"],button[aria-haspopup="listbox"]')) {
      if (had.has(el) || /^(hidden|submit|button|image|reset|search)$/.test(el.type) && el.tagName === 'INPUT' || el.disabled || !seen(face(el) || el) || el.tagName !== 'INPUT' && el.querySelector('input,select,textarea') || el.getAttribute('aria-hidden') === 'true' || el.tabIndex < 0 && !/^(radio|checkbox)$/.test(el.type)) continue;
      const group = /^(radio|checkbox)$/.test(el.type) && el.name && [...(el.form || el.ownerDocument).querySelectorAll(`input[type="${el.type}"]`)].filter((each) => each.name === el.name);
      if (group?.length > 1) { if (!groups.has(group[0])) { groups.set(group[0], true); add({ el: group[0], all: group, ask: clean(group[0].closest('fieldset,[role="radiogroup"],[role="group"]')?.querySelector('legend,[id]')?.textContent) || labelOf(group[0]), need: group.some((each) => each.required) || !!group[0].closest('[aria-required="true"]') }); } continue; }
      // a page that is no application form (a sign-in, a code): every open box on it is what they came for
      add({ el, ask: labelOf(el), need: starred(el) || !form && /^(text|email|tel|password|number|)$/.test(el.type || '') && /^(INPUT)$/.test(el.tagName) });
    }
    if (form) for (const label of fill.unread(form, fill.collect(form)) || []) if (!out.some((each) => each.ask === clean(label))) {   // something there that we can't read. They look for themselves
      const el = [...form.querySelectorAll('label,legend,h1,h2,h3,h4,p,span,div')].find((each) => clean(each.innerText) === clean(label) && seen(each)); if (el && !had.has(el)) out.push({ el, all: [el], ask: clean(label), need: true, kind: 'touch', vow: false, value: () => '' });
    }
    return out;
  }
  const number = (el) => { if (!ids.has(el)) ids.set(el, ++count); return ids.get(el); };
  const same = (one) => [...kept.values()].find((each) => !each.el.isConnected && each.ask === one.ask && each.kind === one.kind);   // the page drew its fields anew
  let now = [];
  function scan() {
    now = find();
    for (const one of now) {
      const old = !ids.has(one.el) && same(one); if (old) { ids.set(one.el, old.id); }
      one.id = number(one.el); one.open = one.need && !one.value();
      if (one.open || kept.has(one.id)) kept.set(one.id, one);
    }
    return now;
  }
  const get = (id) => now.find((each) => each.id === id && each.el.isConnected) || scan().find((each) => each.id === id);
  const MODE = { tel: 'tel', email: 'email', url: 'url', number: 'decimal' };
  const about = (one) => {
    const { el, kind, ask, vow } = one, hush = kind === 'text' && secret(el), font = parseFloat(getComputedStyle(el).fontSize) || 16, said = { id: one.id, ask: ask.slice(0, 400), kind, open: one.need && !one.value(), box: boxOf(kind === 'tick' || kind === 'choice' ? face(el) || el : el), font: Math.round(font) };
    if (vow) said.vow = true;
    if (hush) said.secret = true; else if (!vow) said.now = one.value().slice(0, 300);
    if (kind === 'text') {
      const type = el.type || '', words = `${el.autocomplete || ''} ${ask}`;
      Object.assign(said, { type: hush ? el.type === 'password' ? 'password' : 'code' : MODE[type] ? type : /e-?mail/i.test(words) ? 'email' : /\b(phone|mobile|tel)\b/i.test(words) ? 'tel' : 'text', mode: el.inputMode || (/\b(zip|postal)\b|how many|\b(years?|number) of\b|\bsalary\b|\bpay\b|hourly/i.test(words) ? 'decimal' : ''), long: el.tagName === 'TEXTAREA' || el.isContentEditable, max: el.maxLength > 0 ? el.maxLength : 0 });
    }
    if (kind === 'date') Object.assign(said, NATIVE.test(el.type) ? { type: el.type, min: el.min, max: el.max } : { type: /dd/.test(shape(el, ask) || 'dd') ? 'date' : 'month' });
    if (kind === 'choice' || kind === 'many') said.options = choices(one).slice(0, 400);
    return said;
  };
  const choices = ({ el, all: group }) => el.tagName === 'SELECT' ? [...el.options].filter((each) => each.value && !each.disabled).map((each) => clean(each.textContent)) : group.filter((each) => !each.disabled).map(optionText);
  // the button that ends this page. They press it themselves; we only show where it is
  function last() {
    const fill = globalThis.applyFill, form = (() => { try { return fill?.formOf(); } catch (_) { return null; } })(); let el = null;
    try { el = form && fill.site.submit?.(form); } catch (_) { /* none */ }
    if (!el || !seen(el)) el = all('button,input[type="submit"],[role="button"]').filter((each) => seen(each) && !each.disabled).find((each) => /^(submit|send|apply|sign in|log ?in|continue|next|confirm|verify|finish|save and continue)\b/i.test(clean(each.innerText || each.value)));
    return el ? { name: clean(el.innerText || el.value).slice(0, 60), box: boxOf(el), el } : null;
  }
  // only what is left for them, and what they have done since they came
  function left() { const list = scan().filter((each) => each.open || kept.has(each.id)).map(about), button = last(); return { left: list.slice(0, 80), send: button && { name: button.name, box: button.box } }; }

  const middle = (el) => { const [x, y, width, height] = boxOf(el); return { x: x + Math.min(width / 2, 160), y: y + height / 2 }; };
  const show = async (el, block = 'center') => { el.scrollIntoView({ block, inline: 'nearest', behavior: 'instant' }); await wait(60); return el; };
  async function jump(id) { const el = id === 'send' ? last()?.el : get(id)?.el; if (!el) return null; await show(face(el) || el); return { box: boxOf(face(el) || el) }; }
  // where to press for this thing, or for one of its choices
  async function aim(id, option) {
    const one = get(id); if (!one) return null;
    let el = one.el;
    if (option !== undefined) { const hits = one.all.filter((each) => optionText(each) === option); if (hits.length !== 1) return null; el = face(hits[0]); }
    else if (one.kind === 'list') el = seen(el) && el.getBoundingClientRect().width > 12 ? el : el.closest('.select__control,[class*="control"]') || el.parentElement;
    await show(el); return { ...middle(el), on: option === undefined ? undefined : one.all.find((each) => optionText(each) === option).checked };
  }
  function set(el, value) {   // the browser's own lists and calendars: the value itself, and the page hears of it as always
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true }));
    el.dispatchEvent(new Event('blur')); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
  }
  // -> { took } when it is in the real field, { press } or { keys } when it takes a hand, null when it can't be done from here
  async function put(id, value) {
    const one = get(id); if (!one) return null;
    const { el, kind } = one;
    if (kind === 'choice' && el.tagName === 'SELECT') { const hits = [...el.options].filter((each) => each.value && !each.disabled && clean(each.textContent) === value); if (!hits.length) return null; set(el, hits[0].value); await wait(60); return { took: el.value === hits[0].value }; }
    if (kind === 'many' && el.tagName === 'SELECT') { for (const each of el.options) each.selected = value.includes(clean(each.textContent)); for (const type of ['input', 'change']) el.dispatchEvent(new Event(type, { bubbles: true })); return { took: true }; }
    if (kind === 'date' && NATIVE.test(el.type)) { set(el, value); await wait(60); return { took: !!value && el.value === value }; }
    if (kind === 'date') {
      const [year, month, day = '01'] = value.split('-'), PART = { yyyy: year, mm: month, dd: day }, spin = parts(one);
      if (spin.length > 1) { await show(spin[0]); return { sections: spin.map((each) => ({ ...middle(each), keys: PART[/year/i.test(each.getAttribute('aria-label') + each.dataset.automationId) ? 'yyyy' : /day/i.test(each.getAttribute('aria-label') + each.dataset.automationId) ? 'dd' : 'mm'] })) }; }
      if (el.readOnly) return { byHand: true };
      await show(el); focus(el); return { keys: (shape(el, one.ask) || 'mm/dd/yyyy').replace(/yyyy|mm|dd/g, (name) => PART[name]), leave: true };
    }
    if (kind === 'text') { await show(el); focus(el); return { text: String(value) }; }
    return null;
  }
  function focus(el) { el.focus({ preventScroll: true }); if (el.select && !el.isContentEditable) el.select(); else { const range = document.createRange(); range.selectNodeContents(el); const chosen = getSelection(); chosen.removeAllRanges(); chosen.addRange(range); } }
  const holds = (id) => { const one = get(id); return !!one?.value(); };
  const leave = () => { let at = document.activeElement; while (at?.contentDocument || at?.shadowRoot?.activeElement) at = at.contentDocument?.activeElement || at.shadowRoot.activeElement; at?.blur?.(); };

  // ---- lists the page draws itself ----
  const shut = () => all(OPTION).filter(seen).forEach((el) => before.add(el));
  let before = new WeakSet(), found = [];
  const own = (one) => ['aria-controls', 'aria-owns'].map((name) => one?.el.getAttribute(name) || one?.el.closest('[aria-owns]')?.getAttribute(name)).filter(Boolean).flatMap((ids) => ids.split(/\s+/)).map((id) => document.getElementById(id)).filter(Boolean).flatMap((el) => [...el.querySelectorAll(OPTION)]).filter(seen);
  const drawnNow = (one) => { const mine = own(one), list = mine.length ? mine : all(OPTION).filter((el) => seen(el) && !before.has(el)); return list.filter((el) => el.getAttribute('aria-disabled') !== 'true' && !/no (options|results|matches)|^loading/i.test(clean(el.innerText)) && clean(el.innerText)); };
  const typing = () => { const at = document.activeElement; return !!at && at.matches('input:not([type="radio"]):not([type="checkbox"]):not([readonly])') && !/^none$/.test(at.inputMode); };
  function before_() { before = new WeakSet(); shut(); }
  async function offers(id, ms = 2500, but = '') {
    const one = get(id); let list = [], was = '';
    for (const end = Date.now() + ms; Date.now() < end; await wait(120)) {   // until it stands still
      list = drawnNow(one); const said = list.map((el) => clean(el.innerText)).join('\n');
      if (list.length && said === was && said !== but) break; was = said;
    }
    found = [...new Set(list.map((el) => clean(el.innerText)))];
    const size = Math.max(0, ...list.map((el) => +el.getAttribute('aria-setsize') || 0));
    return { options: found.slice(0, 400), search: typing(), more: size > found.length || found.length > 400 };
  }
  // one of them, by its words. A long list draws only what is on the screen, so it is moved until it is there
  async function choice(id, text) {
    const one = get(id); let hit = null;
    const look = () => drawnNow(one).find((el) => clean(el.innerText) === text), roll = () => { let at = drawnNow(one)[0]; while (at && !(at.scrollHeight > at.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(at).overflowY))) at = at.parentElement; return at; };
    if (!(hit = look())) { const box = roll(); if (box) { box.scrollTop = 0; for (let i = 0; i < 60 && !hit; i++) { await wait(80); hit = look(); if (hit || box.scrollTop + box.clientHeight >= box.scrollHeight - 2) break; box.scrollTop += box.clientHeight * 0.8; } } }
    if (!hit) return null;
    await show(hit, 'nearest'); return middle(hit);
  }
  async function more(id) { const one = get(id), had = [...found]; let at = drawnNow(one).at(-1); at?.scrollIntoView({ block: 'nearest' }); while (at && !(at.scrollHeight > at.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(at).overflowY))) at = at.parentElement; if (at) at.scrollTop += at.clientHeight * 0.9; await wait(350); const said = await offers(id, 1000); found = [...new Set([...had, ...said.options])]; return { ...said, options: found }; }

  // what is under a finger. native: a press would open a list that is in no picture, so none is made
  function under(x, y) {
    let doc = document, el = null;
    for (;;) { el = doc.elementFromPoint(x, y); while (el?.shadowRoot?.elementFromPoint(x, y) && el.shadowRoot.elementFromPoint(x, y) !== el) el = el.shadowRoot.elementFromPoint(x, y); let inner = null; try { inner = el?.contentDocument; } catch (_) { /* another address */ } if (!inner) break; const at = el.getBoundingClientRect(); x -= at.x + el.clientLeft; y -= at.y + el.clientTop; doc = inner; }
    if (!el) return null;
    scan();
    const real = el.closest('label')?.control || el, one = now.find((each) => each.all.some((own) => own === real || own.contains(el))) || now.find((each) => each.kind === 'list' && each.item?.kind === 'pick' && each.el.closest('.select-shell,.select__container,.select__control')?.contains(el));
    if (!one) return null;
    kept.set(one.id, one);
    return { native: el.closest('select') === one.el || one.kind === 'date' && NATIVE.test(one.el.type), about: about(one) };
  }
  const kinds = () => scan().filter((each) => each.open).reduce((sum, { kind }) => ({ ...sum, [kind]: (sum[kind] || 0) + 1 }), {});
  return { left, jump, aim, put, holds, leave, offers, before: before_, choice, more, under, kinds };
})();
