// Rebuilds one page of an Oracle form from its shape: Oracle's names for things and Oracle's reactions, our own code. The reactions were seen on Oracle's own page
// (app.cjs): text counts on "change"; a list forgets what is only typed; it searches only for the box that has the cursor, half a second later; a small form
// takes the cursor for itself just after it opens; a file box is made anew; a wrong month keeps the small form open.
import { shape, lists, held, ready } from '../../held.js';
const what = window.__hostile || {};
const h = (tag, props = {}, ...inside) => { const el = document.createElement(tag); for (const [name, value] of Object.entries(props)) if (name.startsWith('on')) el.addEventListener(name.slice(2), value); else if (value !== undefined && value !== false && value !== null) el.setAttribute(name, value === true ? '' : value); el.append(...inside.flat().filter((each) => each !== null && each !== undefined && each !== false)); return el; };
const pause = (ms) => new Promise((done) => setTimeout(done, ms * (what.slow || 1)));
let count = 10;
const labelled = (field, id, control, how = '') => h('div', { class: 'input-row ' + how }, h('label', { class: 'input-row__label' + (field.required ? ' input-row__label--required' : ''), for: id, id: id + '-label' }, h('span', { class: 'input-row__linebreak', id: 'labelText-' + id }, field.label), field.required && h('span', { class: 'input-row__label--required-star', 'aria-hidden': 'true' })), h('div', { class: 'input-row__control-container' }, control));

// a list. options(typed) gives [value, shown in the list, shown in the box]
function list(id, name, options, { required, search, free, start, onpick } = {}) {
  let chosen = start || null, open = false, timer;
  const box = h('div', { class: 'cx-select-container' });
  const input = h('input', { type: 'text', role: 'combobox', class: 'cx-select-input', id, name, autocomplete: 'none', 'aria-controls': id + '-listbox', 'aria-expanded': 'false', 'aria-required': required ? 'true' : null });
  if (chosen) input.value = chosen[2] || chosen[1];
  const close = () => { open = false; box.querySelector('.cx-select__options')?.remove(); input.setAttribute('aria-expanded', 'false'); };
  const show = async (typed) => {
    open = true; input.setAttribute('aria-expanded', 'true');
    box.querySelector('.cx-select__options')?.remove();
    const panel = h('div', { class: 'cx-select__options' }, h('div', { class: 'cx-select__list', role: 'status', id: id + '-listbox', 'aria-busy': 'true' }, h('div', { class: 'cx-select__list-item--loading' }, 'Loading')));
    box.append(panel);
    await pause(search ? 200 : 20);
    if (!open || !panel.isConnected) return;
    const rows = options(typed || '');
    panel.replaceChildren(h('div', { class: 'cx-select__list', role: rows.length ? 'listbox' : 'status', id: id + '-listbox', 'aria-busy': 'false' }, rows.length ? rows.map((row, i) => h('div', { role: 'option', class: 'cx-select__list-item', id: `${id}-listitem-${i}`, onclick: () => { chosen = row; input.value = row[2] || row[1]; close(); onpick?.(row); } }, h('span', {}, row[1]))) : h('div', { class: 'cx-select__list-item--no-results' }, 'No results')));
  };
  input.addEventListener('click', () => { if (!open) show(''); });
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { if (document.activeElement === input) show(input.value); }, search ? 500 : 0); });
  input.addEventListener('blur', () => setTimeout(() => { if (free && input.value && input.value !== (chosen?.[2] || chosen?.[1])) chosen = [input.value, input.value]; else if (!input.value && !open) chosen = null; else input.value = chosen ? chosen[2] || chosen[1] : ''; close(); }, 0));
  box.append(h('div', { class: 'input-field-container' }, input, h('button', { type: 'button', class: 'icon-dropdown-arrow', tabindex: '-1', onclick: () => { input.focus(); show(''); } })));
  return { el: box, get: () => chosen?.[2] || chosen?.[1] || '', set: (row) => { chosen = row; input.value = row ? row[2] || row[1] : ''; }, input };
}
const plain = (all) => (typed) => all.filter((each) => each.toLowerCase().includes(typed.toLowerCase())).map((each) => [each, each]);
const text = (field, id, tag = 'input') => { let kept = ''; const el = h(tag, { class: 'input-row__control', id, name: field.name, 'aria-required': field.required ? 'true' : null, type: tag === 'input' ? field.kind === 'url' ? 'url' : 'text' : null, maxlength: 150, onchange: (event) => { kept = event.target.value; } }); return { el, get: () => kept }; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], years = Array.from({ length: 80 }, (_, i) => String(2027 - i));
function date(field, id, parts) {
  const lists = { month: MONTHS, day: Array.from({ length: 31 }, (_, i) => String(i + 1)), year: years };
  const boxes = parts.map((part) => list(`${part}-${id}`, field.name, plain(lists[part])));
  return { el: h('div', { class: 'input-row-composite__inputs' }, boxes.map((box, i) => h('div', { class: 'datepicker-row__input--' + parts[i] }, box.el))), get: () => boxes.map((box) => box.get()).join(' ').trim() };
}
const pills = (field, many) => { const on = new Set(); const el = h('ul', { class: 'cx-select-pills-container', role: many ? 'list' : 'radiogroup' }, field.options.map((option) => h('li', {}, h('button', { type: 'button', role: many ? null : 'radio', class: 'cx-select-pill-section', onclick: (event) => { const pill = event.currentTarget; if (!many) { on.clear(); pill.closest('ul').querySelectorAll('button').forEach((each) => each.classList.remove('cx-select-pill-section--selected')); } on.has(option) ? on.delete(option) : on.add(option); pill.classList.toggle('cx-select-pill-section--selected', on.has(option)); } }, h('span', { class: 'cx-select-pill-name' }, ' ' + option))))); return { el, get: () => [...on].join('; ') }; };
const boxes = (field, id, type) => { const all = field.options.map((option, i) => { const own = type === 'radio' ? `${id}-${i}` : `dq-option-${field.name}${i}`; return [h('input', { type, class: 'input-row__hidden-control' + (type === 'radio' ? ' apply-flow-input-radio-control' : ''), id: own, name: type === 'radio' ? id : null, value: i, required: type === 'radio' && field.required }), h('label', { class: 'apply-flow-input-' + type, for: own }, h('span', { class: `apply-flow-input-${type}__button` }), h('span', { class: `apply-flow-input-${type}__label` }, option)), option]; }); return { el: h('div', {}, all.map(([input, label]) => h('div', { class: 'input-row__control-item' }, input, label))), get: () => all.filter(([input]) => input.checked).map(([, , option]) => option).join('; ') }; };

const geo = {};
const AT = { postalCode: 4, city: 3, region1: 2, region2: 0 };
function place(field, id) {   // choosing one level fills in the levels above it
  const at = AT[field.name], above = [4, 3, 2, 0].filter((level) => level < at);
  const options = (typed) => { const rows = lists.places.filter((each) => each[at].toLowerCase().startsWith(typed.toLowerCase())).map((each) => [each, [each[at], ...above.map((level) => each[level])].join(', '), each[at]]); return rows.filter((row, i) => rows.findIndex((other) => other[1] === row[1]) === i); };
  geo[field.name] = list(id, field.name, options, { required: field.required, search: true, onpick: ([where]) => { for (const [name, level] of Object.entries(AT)) if (level < at && geo[name]) geo[name].set([where, where[level], where[level]]); } });
  return geo[field.name];
}
function phone(field, id) {
  const prefix = list('country-codes-dropdownphoneNumber', field.name, plain(what.prefix ? ['+1 (Canada)', '+1 (United States)', '+48 (Poland)'] : ['+1 (Canada)', '+1 (United States)']), { start: [0, what.prefix || '+1'] });
  let kept = '';
  const tel = h('input', { type: 'tel', class: 'input-row__control phone-row__input', maxlength: 30, 'aria-label': 'Phone Number', 'aria-required': 'true', oninput: (event) => { const ten = event.target.value.replace(/\D/g, ''); event.target.value = ten.length === 10 ? `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}` : event.target.value; kept = event.target.value; } });
  return { el: h('div', { class: 'phone-row', role: 'group' }, h('div', { class: 'phone-row__prefix' }, prefix.el), h('div', { class: 'phone-row__number' }, tel)), get: () => kept && prefix.get().replace(/ \(.*/, '') + ' ' + kept };
}
function file(field) {
  let kept = '';
  const own = { resume: 'resume-upload-button', coverLetter: 'cover-letter-upload-button' }[field.name] || 'attachment-upload-button', host = h(own);
  const waiting = () => host.replaceChildren(h('div', { class: 'attachment-upload-button', role: 'application' }, h('span', { class: 'attachment-upload-button__drag-and-drop-label' + (field.required ? ' attachment-upload-button__drag-and-drop-label--required' : '') }, 'Drop here'), h('div', { class: 'file-form-element' }, h('input', { type: 'file', class: 'file-form-element__input', accept: '.txt, .doc, .docx, .pdf', id: 'attachment-upload-' + ++count, onchange: async (event) => {
    const name = event.target.files[0].name;
    host.replaceChildren(h('div', { class: 'attachment-upload-button__uploading' }, 'Uploading'));
    await pause(600);
    if (what.failUpload) { waiting(); host.append(h('p', { class: 'input-row__validation upload-input-row__validation' }, 'The file could not be uploaded.')); return; }
    kept = name;
    host.replaceChildren(h('div', { class: 'attachment-upload-button__filled' }, h('button', { type: 'button', class: 'attachment-upload-button__download' }, name), h('button', { type: 'button', class: 'attachment-upload-button__bottom-button', onclick: () => { kept = ''; waiting(); } }, 'Remove')));
  } }), h('label', { class: 'file-form-element__label' }, 'Upload')))); 
  waiting();
  return { el: host, get: () => kept };
}
const FORMS = { 106: [['contentItemId', 'Degree', 'degrees', true], ['major', 'Major', 'text'], ['educationalEstablishment', 'School', 'schools'], ['startDate', 'Start Date', 'month'], ['endDate', 'End Date', 'month'], ['graduatedFlag', 'Graduated', 'flag']], 129: [['employerName', 'Employer Name', 'text', true], ['jobTitle', 'Job Title', 'text', true], ['startDate', 'Start Date', 'month', true], ['endDate', 'End Date', 'month'], ['currentJobFlag', 'Current Job', 'flag']], 103: [['title', 'Certificate Name', 'text', true]] };
window.tiles = [];
function tiles(type) {
  const area = h('div', { class: 'profile-item-container' }), rows = h('div', { class: 'profile-item-list' }), add = h('button', { type: 'button', class: 'button apply-flow-profile-item-tile__new-tile', 'data-qa': 'add' + type }, 'Add');
  add.addEventListener('click', async () => {
    add.remove();
    const parts = FORMS[type].map(([name, label, kind, required]) => {
      const field = { name, label, required }, id = (kind === 'flag' ? 'af-checkbox-' : '') + name + '-' + ++count;
      const part = kind === 'text' ? text(field, id) : kind === 'month' ? date(field, id, ['month', 'year']) : kind === 'degrees' ? list(id, name, plain(lists.degrees.map((each) => each[1])), { required }) : kind === 'schools' ? list(id, name, plain(lists.schools), { search: true, free: true }) : (() => { const input = h('input', { type: 'checkbox', class: 'input-row__hidden-control', id }); return { el: h('div', {}, input, h('label', { class: 'apply-flow-input-checkbox', for: id }, label)), get: () => input.checked ? 'Y' : 'N' }; })();
      return { name, required, ...part, row: labelled(field, id, part.el, kind === 'month' ? 'datepicker-row' : '') };
    });
    const form = h('div', { class: 'profile-item-content' }, parts.map((part) => part.row));
    const shut = () => { form.remove(); foot.remove(); area.append(add); };
    const foot = h('div', { class: 'profile-item-footer' }, h('button', { class: 'button app-dialog__footer-button cancel-btn', type: 'button', onclick: shut }, 'Cancel'), h('button', { class: 'button app-dialog__footer-button save-btn', type: 'button', onclick: async () => {
      await pause(80);
      const values = Object.fromEntries(parts.map((part) => [part.name, part.get()]));
      const half = Object.entries(values).some(([name, value]) => /Date$/.test(name) && value && !/^\w+ \d{4}$/.test(value));
      if (half || what.refuse || parts.some((part) => part.required && !part.get())) return form.append(h('p', { class: 'input-row__validation' }, 'Check this.'));
      window.tiles.push({ type, ...values }); shut();
      rows.append(h('article', { class: 'apply-flow-profile-item-tile' }, h('div', { class: 'apply-flow-profile-item-tile__summary' }, type === 129 ? `${values.jobTitle} ${values.employerName} ${values.startDate}` : `${values.major || values.contentItemId || values.title} ${values.educationalEstablishment || ''}`)));
    } }, 'Save'));
    area.append(form, foot);
    setTimeout(() => form.querySelector('input')?.focus(), 250);   // Oracle takes the cursor a moment later
  });
  area.append(rows, add);
  return { el: area, get: () => '' };
}
const KIND = { 'Contact Information': 'personal-information-basic', 'Información de contacto': 'personal-information-basic', Address: 'personal-information-address-v2', Dirección: 'personal-information-address-v2', 'Job Application Questions': 'disqualification-questions', Preguntas: 'disqualification-questions', 'Supporting Documents and URLs': 'file-upload', 'Diversity Information': 'diversity', 'Voluntary Self-Identification of Disability': 'disability', Veteran: 'veteran', 'E-Signature': 'apply-flow-e-signature', 'Firma electrónica': 'apply-flow-e-signature', '': 'agreements' };
function build() {
  const blocks = [];
  shape.fields.forEach((field, i) => {
    let block = blocks.at(-1);
    if (!block || block.title !== field.section) {
      const kind = field.kind === 'tiles' ? 'tile-profile-items' : field.name === 'misc' ? 'misc-attachments' : KIND[field.section];
      const body = h('div', { class: 'apply-flow-block__form-list' + (kind.startsWith('personal-information-address') ? ' address-form' : '') });
      block = { title: field.section, body, el: h('div', { class: 'apply-flow-block apply-flow-block--' + kind }, field.section && h('h2', { class: 'apply-flow-block__title' + (field.kind === 'tiles' && field.required ? ' apply-flow-block__title--required' : '') }, h('span', {}, field.section)), body) };
      blocks.push(block);
    }
    const id = field.name + '-' + ++count;
    let part, how = '';
    switch (field.kind) {
      case 'tiles': part = tiles(+field.name.split('-')[1]); break;
      case 'file': part = file(field); break;
      case 'agree': { const input = h('input', { type: 'checkbox', class: 'input-row__hidden-control' }); part = { el: h('div', { class: 'input-row' }, h('label', { class: 'apply-flow-input-checkbox', id: 'opt-in-checkbox-label' }, input, h('span', { class: 'apply-flow-input-checkbox__label' }, field.label))), get: () => input.checked ? 'yes' : '' }; break; }
      case 'email': { const el = h('input', { class: 'input-row__control communication-channel__email-control', type: 'email', id, name: 'email', readonly: true }); part = { el, get: () => '' }; break; }
      case 'phone': part = phone(field, id); break;
      case 'country': part = list(id, field.name, plain(lists.countries.map((each) => each[1])), { required: true, start: [0, what.country || 'United States'] }); break;
      case 'geo': part = place(field, id); break;
      case 'select': part = list(id, field.name, plain(field.options), { required: field.required }); break;
      case 'pills': case 'multipills': part = pills(field, field.kind === 'multipills'); break;
      case 'radio': case 'checks': part = boxes(field, id, field.kind === 'radio' ? 'radio' : 'checkbox'); break;
      case 'date': part = date(field, id, ['month', 'day', 'year']); how = 'datepicker-row'; break;
      case 'textarea': part = text(field, id, 'textarea'); break;
      default: part = text(field, id);
    }
    held[i] = part.get;
    block.body.append(['tiles', 'file', 'agree'].includes(field.kind) ? part.el : labelled(field, id, part.el, how));
  });
  const section = h('div', { class: 'apply-flow-section', 'data-section-number': shape.page }, blocks.map((block) => h('apply-flow-block', {}, block.el)));
  const go = h('button', { type: 'button', class: 'button apply-flow-pagination__button' + (shape.last ? ' apply-flow-pagination__submit-button' : ''), 'data-qa': shape.last ? null : 'applyFlowPaginationNextButton', onclick: () => { window.sent++; } }, shape.last ? 'Submit' : 'Next');
  document.head.append(h('style', {}, '.input-row__hidden-control{position:absolute;opacity:0}'));
  document.getElementById('root').append(h('form', { class: 'apply-flow__content apply-flow__content-form', novalidate: true, onsubmit: (event) => { event.preventDefault(); window.sent++; } }, section, h('div', { class: 'apply-flow-pagination' }, go)));
}
build();
ready();
