// Rebuilds a BambooHR application form: names, menus, hidden numbers of uploads and the trap field as the notes and the test page of atsfill (MIT)
// describe them, the fields from public job data. Guessed: the star behind required questions and the delays.
import { shape, held, ready } from '../../held.js';

const H = window.__form.hostile || {}, SLOW = H.slow || 0, F = shape.fields, store = window.__store ||= { lost: H.lose ? 1 : 0 };
window.touched = [];
const STATES = { 'United States': ['Alabama', 'Illinois', 'Texas', 'Virginia', 'Washington', 'Washington DC'], Canada: ['Alberta', 'Ontario'] };
let menus = 0;
const el = (tag, attrs = {}, ...inside) => { const node = document.createElement(tag); for (const [name, value] of Object.entries(attrs)) if (value !== undefined && value !== false) node.setAttribute(name, value === true ? '' : value); node.append(...inside); return node; };
const words = (field) => (H.odd ? '  ' + field.label.replace(/ /, '\u00a0') : field.label) + (field.required ? ' *' : '');
function menu(i, options, name) {
  const id = `fab-menu${++menus}`, empty = '\u2013Select\u2013', button = el('button', { type: 'button', 'data-menu-id': id }, store[i] || empty), native = el('select', { 'aria-hidden': 'true', name, tabindex: '-1', style: 'position:absolute;opacity:0;width:0;height:0' }, el('option', { value: '' }));
  button.addEventListener('click', () => {
    if (document.getElementById(id)) return document.getElementById(id).remove();
    if (store.lost-- > 0) return;
    setTimeout(() => { const box = el('div', { id, role: 'menu' }, ...options().map((text) => { const row = el('div', { role: 'menuitem' }, text); row.addEventListener('click', () => { store[i] = text; button.textContent = text; box.remove(); box.dispatchEvent(new Event('x')); if (name === 'countryId.value') setTimeout(states, 300 + SLOW); }); return row; })); document.body.append(box); }, 30 + SLOW / 3);
  });
  return el('div', { 'data-fabric-component': 'Select' }, button, native);
}
let stateBox;
const at = (name) => F.findIndex((field) => field.name === name);
function states() {   // drawn again with every country
  if (!stateBox) return;
  const i = at('state'), list = STATES[store[at('countryId')]];
  if (list && !list.includes(store[i]) || !list) store[i] = '';
  const old = stateBox.lastChild, box = list ? menu(i, () => list, 'state.value') : line(i, 'state.value');
  old.replaceWith(box);
}
function line(i, name, tag = 'input', more = {}) { const input = el(tag, { type: tag === 'input' ? 'text' : undefined, id: name, name, ...more }); input.value = store[i] || ''; input.addEventListener('input', () => { store[i] = input.value; }); return input; }
function one(field, i) {
  const { name } = field, label = (id) => el('label', id ? { for: id } : {}, words(field));
  if (['city', 'zip', 'streetAddress'].includes(name)) return el('div', {}, label(name + '.value'), line(i, name + '.value'));
  if (name === 'state') { stateBox = el('div', {}, label(), el('i')); return stateBox; }
  if (name === 'countryId') { store[i] ??= field.preset || ''; return el('div', {}, label(), menu(i, () => field.options, 'countryId.value')); }
  if (field.kind === 'select') return el('div', {}, label(), menu(i, () => field.options, name));
  if (field.kind === 'date') { const input = el('input', { type: 'text', id: 'date', name, placeholder: 'mm/dd/yyyy' }); input.value = store.day || ''; input.addEventListener('input', () => { store.day = input.value; store[i] = /^\d\d\/\d\d\/\d{4}$/.test(input.value) ? input.value.replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2') : ''; }); return el('div', {}, label('date'), input); }
  if (field.kind === 'textarea') return el('div', {}, label(name), line(i, name, 'textarea'));
  if (field.kind === 'file') {
    const input = el('input', { type: 'file', accept: '.pdf,.doc,.docx', style: 'display:none', 'aria-label': 'file-input' }), number = el('input', { type: 'hidden', name, value: store[i] ? '77' : '' }), holder = el('div', {}, el('div', { 'data-fabric-component': 'FileUpload' }, el('button', { type: 'button' }, 'Choose File'), input), number);
    const show = (text) => { holder.querySelector('[data-fabric-component="FileUploadList"]')?.remove(); holder.prepend(el('div', { 'data-fabric-component': 'FileUploadList' }, text)); };
    if (store[i]) show(store[i]);
    input.addEventListener('change', () => { const { name: file } = input.files[0]; show(file); setTimeout(() => { number.value = '77'; store[i] = file; }, 400 + SLOW); });
    return el('div', {}, label(), holder);
  }
  if (field.kind === 'yesno' || field.kind === 'radio') {
    const texts = field.kind === 'yesno' ? ['Yes', 'No'] : [...(field.options || []), ...(field.other ? ['Other'] : [])];
    const set = el('fieldset', { role: 'radiogroup' }, ...texts.map((text) => { const input = el('input', { type: 'radio', name, value: text }); input.checked = store[i] === text; input.addEventListener('change', () => { store[i] = text; }); return el('label', {}, input, el('span', {}, text)); }));
    return el('div', {}, el('legend', {}, words(field)), set);
  }
  if (field.kind === 'checkbox') { const input = el('input', { type: 'checkbox', id: name, name, value: '' }); input.checked = !!store[i]; input.addEventListener('change', () => { store[i] = input.checked ? 'Confirmed' : ''; }); return el('label', {}, input, words(field)); }
  return el('div', {}, label(name), line(i, name));
}
function page() {
  document.querySelectorAll('[role="menu"]').forEach((each) => each.remove());
  const trap = el('input', { name: 'nickname_hpcsaf', id: 'nickname_hpcsaf', style: 'position:absolute;left:-9999px' });
  trap.addEventListener('input', () => window.touched.push('trap'));
  const form = el('form', {}, el('div', {}, el('label', { for: 'nickname_hpcsaf' }, 'Please leave this field blank'), trap));
  F.forEach((field, i) => form.append(one(field, i)));
  form.addEventListener('submit', (event) => event.preventDefault());
  const send = el('button', { type: 'button' }, 'Submit Application');
  send.addEventListener('click', () => { window.sent++; setTimeout(() => {
    const how = window.__outcome || 'sent';
    if (how === 'sent') document.getElementById('root').innerHTML = '<main><h2>Thank You.</h2><p>Your application was submitted successfully.</p></main>';
    if (how === 'fix') form.prepend(el('div', { role: 'alert' }, 'There was a problem. Address is required.'));
    if (how === 'check') form.append(el('iframe', { title: 'reCAPTCHA', src: 'https://www.google.com/recaptcha/api2/anchor?x', width: '304', height: '78' }));
    if (how === 'blank') document.getElementById('root').innerHTML = '<main><h2>Careers</h2><p>Thank you for looking at our jobs.</p></main>';
  }, 200); });
  document.getElementById('root').replaceChildren(el('main', {}, form, send));
  states();
}
window.redraw = page;
window.pageWrites = (i, value) => { store[i] = value; const name = F[i].name, input = document.getElementsByName(name)[0] || document.getElementsByName(name + '.value')[0]; if (input && input.type === 'text') input.value = value; };
F.forEach((field, i) => { held[i] = () => store[i] || ''; });
setTimeout(() => { page(); ready(); }, H.late || 0);
