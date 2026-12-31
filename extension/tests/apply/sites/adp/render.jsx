// Rebuilds the application wizard of ADP Workforce Now from a shape. Everything here follows the notes of atsfill (MIT, see THIRD-PARTY.md); no real
// page was opened for it, it stands behind a code sent by mail or phone. ADP's own elements (sdf-*, wfn-*) are simpler here than theirs.
const { shape, account = {}, hostile = {} } = window.__form;
const model = {}, wrote = {}, byPerson = {}; window.wrote = wrote; window.byPerson = byPerson; window.sent = 0;
let at = 0, resume = '';
const el = (html) => { const box = document.createElement('template'); box.innerHTML = html.trim(); return box.content.firstElementChild; };
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const all = shape.pages.flatMap((page) => page.fields), page = () => shape.pages[at], text = (id) => model[id] === true ? 'Yes' : model[id] || '';
// what the person gave when they signed up is already there
for (const [id, value] of Object.entries({ personalInfomationFirstName: account.first, personalInfomationLastName: account.last, ...(account.email ? { personalInfomationEmail: account.email } : {}), personalInfomationMobileNumberError: account.phone || '+1 202 555 0143' })) { model[id] = value; wrote[id] = value; }
const label = (field) => `<label for="${field.id}">${esc(hostile.labels ? field.label + ' \u00a0' : field.label)}${field.required ? '<span>*</span>' : ''}</label>`;

function react(field) {
  const box = el(`<div>${label(field)}<div class="react"><div class="MDFSelectBox__value-container"><div class="MDFSelectBox__input-container"><input id="${field.id}" role="combobox" type="text" autocomplete="off"></div></div><div class="menu"></div></div></div>`), input = box.querySelector('input'), menu = box.querySelector('.menu'), values = box.querySelector('.MDFSelectBox__value-container');
  const paint = () => { values.querySelector('.MDFSelectBox__single-value')?.remove(); if (model[field.id]) values.prepend(el(`<div class="MDFSelectBox__single-value">${esc(model[field.id])}</div>`)); };
  const show = () => { menu.replaceChildren(...field.options.filter((one) => one.toLowerCase().includes(input.value.toLowerCase())).map((one, i) => { const option = el(`<div id="react-select-${field.id}-option-${i}">${esc(one)}</div>`); option.addEventListener('click', () => { model[field.id] = one; input.value = ''; menu.replaceChildren(); paint(); if (/_country$/.test(field.id)) setTimeout(state, hostile.slow ? 1500 : 300); }); return option; })); };
  input.addEventListener('mousedown', show); input.addEventListener('input', show); paint();
  input.addEventListener('blur', () => setTimeout(() => menu.replaceChildren(), 30));   // a real one closes when it is left
  return box;
}
const state = () => { const field = all.find((each) => each.kind === 'list'), old = document.getElementById(field.id); if (!old) return; model[field.id] = ''; old.closest('.state').replaceWith(list(field)); };
function list(field) {   // a plain box until the country is picked, then a list of ADP's own with its text inside a shadow root
  if (!model[field.after]) { const box = el(`<div class="state">${label(field)}<input id="${field.id}" type="text" aria-required="true"></div>`); box.querySelector('input').addEventListener('input', (event) => { model[field.id] = event.target.value; }); return box; }
  const box = el(`<div class="state">${label(field)}<wfn-dropdown-list id="${field.id}" style="display:inline-block;min-width:9em;min-height:1em"></wfn-dropdown-list></div>`), host = box.querySelector('wfn-dropdown-list'), root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<sdf-select-simple><span id="selected-label">${esc(model[field.id])}</span></sdf-select-simple>`;
  host.addEventListener('click', () => { const old = document.getElementById('floating'); if (old) return old.remove(); const menu = el('<div id="floating" role="listbox"></div>'); for (const one of field.options) { const option = el(`<div role="option">${esc(one)}</div>`); option.addEventListener('click', () => { model[field.id] = one; root.querySelector('#selected-label').textContent = one; menu.remove(); }); menu.append(option); } document.body.append(menu); });
  return box;
}
function control(field) {
  if (/^(head|words)$/.test(field.kind)) return el(field.kind === 'head' ? `<h3>${esc(field.label)}</h3>` : `<p>${esc(field.label)}</p>`);   // the practice forms
  if (field.kind === 'react') return react(field);
  if (field.kind === 'list') return list(field);
  if (field.kind === 'sdfradio') { const box = el(`<div>${label(field)}<sdf-radio-group id="${field.id}" label="${esc(field.label)}" style="display:block">${field.options.map((one) => `<sdf-radio-button role="radio" aria-checked="false" label="${esc(one)}" value="${esc(one)}" style="display:inline-block">${esc(one)}</sdf-radio-button>`).join('')}</sdf-radio-group></div>`); for (const one of box.querySelectorAll('sdf-radio-button')) one.addEventListener('click', () => { for (const each of box.querySelectorAll('sdf-radio-button')) each.setAttribute('aria-checked', String(each === one)); model[field.id] = one.getAttribute('value'); }); return box; }
  if (field.kind === 'sdfselect') {   // a person clicks it and picks a row
    const box = el(`<div>${label(field)}<sdf-select-simple id="${field.id}" placeholder="Choose an option" style="display:block"><span id="selected-label">Choose an option</span></sdf-select-simple></div>`), host = box.querySelector('sdf-select-simple');
    host.addEventListener('click', () => { document.getElementById('floating')?.remove(); const menu = el('<div id="floating" role="listbox"></div>'); for (const one of field.options || []) { const option = el(`<div role="option">${esc(one)}</div>`); option.addEventListener('click', () => { model[field.id] = one; host.querySelector('#selected-label').textContent = one; menu.remove(); }); menu.append(option); } document.body.append(menu); });
    return box;
  }
  if (field.kind === 'checkbox') { const box = el(`<span><input id="checkbox_1" type="checkbox" name="${field.id}"><label for="checkbox_1">${esc(field.label)}</label></span>`); box.firstElementChild.addEventListener('change', (event) => { model[field.id] = event.target.checked; }); return box; }
  const box = field.id === 'electronicSignature' ? el(`<div><input id="${field.id}" type="text" aria-label="${esc(field.label)}" aria-required="true"></div>`) : el(`<div>${label(field)}${field.kind === 'textarea' ? `<textarea id="${field.id}"></textarea>` : `<input id="${field.id}" type="text"${field.kind === 'readonly' ? ' readonly' : ''}${field.date ? ' placeholder="MM/DD/YYYY"' : ''}${field.maxLength ? ` maxlength="${field.maxLength}"` : ''} aria-required="${field.required}">`}</div>`);
  const input = box.querySelector('input,textarea'); input.value = text(field.id) || field.start || ''; input.addEventListener('input', () => { model[field.id] = input.value === field.start ? '' : input.value; });
  return box;
}
function draw() {
  const last = at === shape.pages.length - 1, main = document.querySelector('main');
  main.replaceChildren(el(`<h1>Applying for ${esc(shape.job)}</h1>`), el(`<ol>${shape.pages.map((each) => `<li>${esc(each.title)}</li>`).join('')}</ol>`), el(`<h2>${esc(page().title)}</h2>`), ...page().fields.map(control), el(last ? '<button id="submitApplication">Submit</button>' : '<button id="ja_sv_cw_next_footer_btn">Next</button>'));
  if (page().step === 'resume') { const part = el(`<div><p>Upload resume</p><input type="file" name="file" accept=".pdf,.doc,.docx"><p id="uploaded">${esc(resume)}</p></div>`); part.querySelector('input').addEventListener('change', (event) => { const file = event.target.files[0].name; setTimeout(() => { resume = file; part.querySelector('#uploaded').textContent = file; if (!document.getElementById('checkbox_2')) part.append(el('<div><input id="checkbox_2" type="checkbox" name="candidateProfileRelevanceOptionDivId"><label for="checkbox_2">I want to opt out from having my resume reviewed by artificial intelligence as part of the application process.</label></div>')); }, hostile.slow ? 3000 : 500); }); main.insertBefore(part, main.lastElementChild); }
  main.querySelector('#submitApplication')?.addEventListener('click', () => { window.sent++; });
}
window.truth = () => ({ ...(page().step === 'resume' ? { resumeFile: resume, optOut: document.getElementById('checkbox_2')?.checked ? 'Yes' : '' } : {}), ...Object.fromEntries(page().fields.filter((field) => !/^(head|words)$/.test(field.kind)).map((field) => [field.id, text(field.id)])) });
window.needed = () => page().fields.filter((field) => field.required && !text(field.id) && field.kind !== 'readonly').map((field) => ({ id: field.id, label: field.label }));
window.groups = () => []; window.finish = () => {}; window.pageName = () => page().step;
window.go = () => { if (at === shape.pages.length - 1) return false; at++; draw(); return true; };
document.getElementById('root').innerHTML = '<main id="app"></main>';
if (hostile.redraw) setTimeout(() => { if (at === 0) draw(); }, 2600);
if (hostile.revert) setTimeout(() => { if (at === 0) { model.PersonalAddress_city = wrote.PersonalAddress_city = 'Reverted by the page'; const box = document.getElementById('PersonalAddress_city'); if (box) box.value = model.PersonalAddress_city; } }, 3200);
draw(); setTimeout(() => { document.documentElement.dataset.ready = '1'; }, hostile.slow ? 1200 : 20);
