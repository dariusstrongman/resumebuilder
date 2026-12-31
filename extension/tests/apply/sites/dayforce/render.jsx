// Rebuilds Dayforce's guest application from a shape: Ant Design controls, lists drawn at the end of the page, entries that open when the person
// adds one. Everything here follows the notes of atsfill (MIT, see THIRD-PARTY.md). No real page was opened for it.
const { shape, parsed, hostile = {} } = window.__form;
const ID = 'jobPostingApplication_', model = {}, wrote = {}, byPerson = {}, entries = {}; window.wrote = wrote; window.byPerson = byPerson; window.sent = 0;
let at = 0, resume = '', letter = '';
const el = (html) => { const box = document.createElement('template'); box.innerHTML = html.trim(); return box.content.firstElementChild; };
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const name = (field) => field.dial ? field.id : ID + field.id;
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const text = (id) => model[id] === true ? 'Yes' : Array.isArray(model[id]) ? model[id].join(', ') : model[id] || '';

function ant(field) {
  const box = el(`<div class="ant-select"><div class="ant-select-selector"><span class="ant-select-selection-search"><input id="${name(field)}" type="search" role="combobox" autocomplete="off"${field.dial ? ' aria-label="Country dialing code"' : ''}></span><span class="shown"></span></div></div>`);
  const input = box.querySelector('input'), show = box.querySelector('.shown'), drop = el(`<div class="ant-select-dropdown ant-select-dropdown-hidden" style="display:none"><div role="listbox" id="${name(field)}_list"></div></div>`), list = drop.firstElementChild;
  document.body.append(drop);
  const paint = () => { const value = model[field.id]; show.className = value ? 'shown ant-select-selection-item' : 'shown'; show.textContent = value ? field.dial ? value.split(' ').slice(0, 2).join(' ') : value : ''; if (value && !field.dial) show.title = value; };
  const draw = () => { list.replaceChildren(...field.options.filter((one) => one.toLowerCase().includes(input.value.toLowerCase())).map((one) => { const option = el(`<div role="option" class="ant-select-item ant-select-item-option"${field.dial ? '' : ` title="${esc(one)}"`}><div class="ant-select-item-option-content">${esc(one)}</div></div>`); option.addEventListener('click', () => { model[field.id] = one; input.value = ''; paint(); shut(); if (field.id === 'personalInfo_countryCode') setTimeout(() => { after(); }, hostile.slow ? 1500 : 350); }); return option; })); };
  const shut = () => { drop.style.display = 'none'; drop.classList.add('ant-select-dropdown-hidden'); };
  const after = () => { model.personalInfo_stateCode = ''; const state = document.getElementById(ID + 'personalInfo_stateCode'); if (state) { state.disabled = false; state.closest('.ant-select').classList.remove('ant-select-disabled'); } };
  if (field.after && !model[field.after]) { input.disabled = true; box.classList.add('ant-select-disabled'); }
  box.querySelector('.ant-select-selector').addEventListener('mousedown', () => { if (input.disabled) return; if (drop.style.display === '') return shut(); draw(); drop.style.display = ''; drop.classList.remove('ant-select-dropdown-hidden'); });
  input.addEventListener('input', draw);
  document.addEventListener('mousedown', (event) => { if (!box.contains(event.target) && !drop.contains(event.target)) shut(); });
  paint();
  return box;
}
function control(field) {
  const id = name(field), set = (value) => { model[field.id] = value; };
  if (field.kind === 'ant') return ant(field);
  if (field.kind === 'radio' || field.kind === 'checkboxes') { const kind = field.kind === 'radio' ? 'radio' : 'checkbox', box = el(`<div id="${id}" class="ant-${kind}-group">${field.options.map((one) => `<label class="ant-${kind}-wrapper"><input type="${kind}"${kind === 'radio' ? ` name="${id}"` : ''}> <span>${esc(one)}</span></label>`).join('')}</div>`); box.addEventListener('change', () => { const on = [...box.querySelectorAll('input')].map((each, i) => each.checked && field.options[i]).filter(Boolean); set(kind === 'radio' ? on[0] : on); }); return box; }
  if (field.kind === 'checkbox') { const box = el(`<input id="${id}" type="checkbox"${model[field.id] ? ' checked' : ''}>`); box.addEventListener('change', () => set(box.checked)); return box; }
  const box = field.kind === 'textarea' ? el(`<textarea id="${id}"></textarea>`) : el(`<input id="${id}" type="${field.kind === 'nativedate' ? 'date' : 'text'}"${field.maxLength ? ` maxlength="${field.maxLength}"` : ''}>`);
  box.value = model[field.id] || ''; box.addEventListener('input', () => set(box.value));
  return box;
}
function item(field) {
  if (field.dial) return control(field);
  const line = el(`<div class="ant-form-item"><div class="ant-form-item-label"><label for="${name(field)}" class="${field.required ? 'ant-form-item-required' : ''}">${esc(hostile.labels ? ` ${field.label}\u00a0` : field.label)}</label></div></div>`);
  line.append(control(field)); return line;
}
function week() {
  const box = el('<div class="hours"></div>');
  for (const day of DAYS) { const id = `${ID}workHoursAvailability_${day}_`, tick = el(`<input id="${id}isChecked" type="checkbox">`), line = el(`<div class="ant-form-item"><label for="${id}isChecked">${day[0].toUpperCase() + day.slice(1)}</label></div>`); line.append(tick); tick.addEventListener('change', () => { line.querySelectorAll('input[type=time]').forEach((each) => each.remove()); if (tick.checked) setTimeout(() => line.append(el(`<input id="${id}start" type="time">`), el(`<input id="${id}end" type="time">`)), 60); }); box.append(line); }
  box.append(el(`<div class="ant-form-item"><label for="${ID}workHoursAvailability_comment">Comments</label><textarea id="${ID}workHoursAvailability_comment"></textarea></div>`));
  return box;
}
const clock = (time) => { const [hour, minute] = time.split(':'); return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`; };
const weekNow = () => [...DAYS.slice(1), 'sunday'].filter((day) => document.getElementById(`${ID}workHoursAvailability_${day}_isChecked`)?.checked).map((day) => { const [from, to] = ['start', 'end'].map((part) => document.getElementById(`${ID}workHoursAvailability_${day}_${part}`)?.value); return `${day[0].toUpperCase() + day.slice(1)} ${from && to ? `${clock(from)}-${clock(to)}` : '?'}`; }).join('; ');
const page = () => shape.pages[at], groups = () => page().fields.filter((field) => field.kind === 'group');
const expand = (field) => field.kind !== 'group' ? [field] : (entries[field.id] || []).flatMap((_, i) => i < entries[field.id].length - 1 ? [] : field.entry.map((each) => ({ ...each, path: `${field.id}[${i}].${each.id}`, id: `${field.id}_${i}_${each.id}` })));

function draw() {
  document.querySelectorAll('.ant-select-dropdown').forEach((each) => each.remove());
  const main = document.querySelector('main'), body = [];
  let personal = null;
  for (const field of page().fields) {
    if (/^personalInfo_|^rc_/.test(field.id)) { if (!personal) { personal = el('<section><h2 test-id="personal-info-title">Personal Information</h2></section>'); body.push(personal); } personal.append(item(field)); }
    else if (field.kind === 'week') { const part = el('<section><h2>Availability</h2></section>'); part.append(week()); body.push(part); }
    else if (field.kind === 'group') { const add = { workHistory: 'workhistory', educationHistory: 'educationhistory' }[field.id], part = el(`<section><h2 test-id="${add}-title">${field.label}</h2><button type="button" test-id="add-${add}-record">Add ${field.label}</button></section>`), rows = entries[field.id] || []; rows.slice(0, -1).forEach((_, i) => part.append(el(`<p>${esc(text(`${field.id}_${i}_companyName`) || text(`${field.id}_${i}_schoolName`))}</p>`))); for (const each of expand(field)) part.append(item(each)); if (rows.length) part.append(el('<button type="submit">Update</button>')); body.push(part); }
    else if (field.kind === 'file2') { const part = el(`<section><h2 test-id="cover-letter-upload-title">Cover Letter</h2><div class="ant-form-item"><input id="${ID}files_coverLetter" type="file" accept="pdf"><div class="name">${esc(letter)}</div></div></section>`); part.querySelector('input').addEventListener('change', (event) => { letter = event.target.files[0].name; part.querySelector('.name').textContent = letter; }); body.push(part); }
    else body.push(item(field));
  }
  if (at === 0) { const part = el(`<section><h2 test-id="resume-upload-title">Resume Upload</h2><div class="ant-form-item"><label for="${ID}files_resume">Attachment:</label><input id="${ID}files_resume" type="file" accept="doc,docx,pdf"><div class="name">${esc(resume)}</div></div></section>`); part.querySelector('input').addEventListener('change', (event) => { const file = event.target.files[0].name; setTimeout(() => { resume = file; if (parsed) for (const [id, value] of Object.entries({ firstName: parsed.first, lastName: parsed.last, city: parsed.city, mobilePhone: parsed.phone })) { model['personalInfo_' + id] = value; wrote['personalInfo_' + id] = value; } draw(); }, hostile.slow ? 4000 : 800); }); body.splice(1, 0, part); }
  main.replaceChildren(el(`<h1>${esc(shape.job)}</h1>`), el(`<h2 class="page">${esc(page().title)}</h2>`), ...body, el(`<div class="bar"><button type="button" test-id="application-next-step" class="ant-btn">${at === shape.pages.length - 1 ? 'Submit' : 'Next'}</button></div>`));
  main.querySelector('.bar button').addEventListener('click', () => { if (at === shape.pages.length - 1) window.sent++; });
}
const flat = () => page().fields.flatMap(expand);
window.truth = () => ({ ...(at === 0 ? { resumeFile: resume } : {}), ...Object.fromEntries(flat().map((field) => [field.path || field.id, field.kind === 'week' ? weekNow() : field.kind === 'file2' ? letter : text(field.id)])) });
window.needed = () => flat().filter((field) => field.required && !text(field.id)).map((field) => ({ id: field.path || field.id, label: field.label }));
window.groups = () => groups().map((field) => ({ id: field.id, count: entries[field.id]?.length || 0 }));
window.add = (id) => { (entries[id] ||= []).push({}); draw(); return true; };
window.finish = () => {}; window.pageName = () => page().step;
window.go = () => { if (at === shape.pages.length - 1) return false; at++; for (const id in entries) delete entries[id]; draw(); return true; };
document.getElementById('root').innerHTML = '<main></main>';
if (hostile.redraw) setTimeout(() => { if (at === 0) draw(); }, 2600);
if (hostile.revert) setTimeout(() => { if (at === 0) { model.personalInfo_city = wrote.personalInfo_city = 'Reverted by the page'; const box = document.getElementById(ID + 'personalInfo_city'); if (box) box.value = model.personalInfo_city; } }, 3200);
draw(); setTimeout(() => { document.documentElement.dataset.ready = '1'; }, hostile.slow ? 1200 : 20);
