// Rebuilds a UKG Pro Recruiting application page from a shape: one page of plain controls held by Knockout, web components (ukg-input,
// ukg-select) for dates and for the editors that open over the page. Ids, data-automation names and words come from UKG's public page code and
// word list; how the controls behave follows the notes of atsfill (MIT, see THIRD-PARTY.md). The page itself is behind a sign-in, so which
// tenant shows which part is put together from what those notes counted on 14 to 16 tenants, not from one tenant's page.
const { shape, common, parsed, account = {}, hostile = {} } = window.__form;
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const number = +shape.url.match(/HAR10(\d\d)/)[1];
const model = {}, wrote = {}, byPerson = {}, labels = {}, needs = {}; window.wrote = wrote; window.byPerson = byPerson; window.sent = 0;
const lists = { work: [], school: [], license: [] };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const page = (id, value) => { model[id] = value; wrote[id] = value; };

// ---- UKG's web components: what counts is the component's own value, the box inside is only what one sees ----
class UkgInput extends HTMLElement {
  connectedCallback() {
    if (this.ready) return; this.ready = true;
    const id = this.dataset.bind, date = this.getAttribute('type') === 'date', set = (value) => { this.setAttribute('value', value); model[id] = value; };
    if (date) {
      const [y = '', m = '', d = ''] = (this.getAttribute('value') || '').split('-');
      this.innerHTML = `<input data-automation="ukg-date-input-text-month" aria-label="Month" maxlength="2" value="${m}">/<input data-automation="ukg-date-input-text-day" aria-label="Day" maxlength="2" value="${d}">/<input data-automation="ukg-date-input-text-year" aria-label="Year" maxlength="4" value="${y}">`;
      this.addEventListener('input', () => { const [mm, dd, yy] = [...this.querySelectorAll('input')].map((each) => each.value); if (mm && dd && yy.length === 4) set(`${yy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`); });
    } else {
      this.innerHTML = `<input type="${this.getAttribute('type') === 'number' ? 'number' : 'text'}" value="${esc(this.getAttribute('value'))}">`;
      this.addEventListener('input', (event) => { if (hostile.typed) return; set(event.target.value); });   // hostile.typed: only real keys reach the component, as atsfill saw on the sign-up page
    }
  }
}
class UkgSelect extends HTMLElement {
  connectedCallback() {
    if (this.ready) return; this.ready = true;
    const id = this.dataset.bind, show = document.createElement('span'); show.className = 'shown'; this.prepend(show);
    const paint = () => { const now = [...this.querySelectorAll('ukg-select-option')].find((each) => each.getAttribute('value') === this.getAttribute('value')); show.textContent = now?.getAttribute('label') || ''; this.toggleAttribute('open', false); };
    for (const option of this.querySelectorAll('ukg-select-option')) { option.textContent = option.getAttribute('label'); option.addEventListener('click', (event) => { event.stopPropagation(); if (!this.hasAttribute('open')) return; this.setAttribute('value', option.getAttribute('value')); model[id] = option.getAttribute('label'); paint(); }); }
    this.addEventListener('click', () => this.toggleAttribute('open'));
    paint();
  }
}
customElements.define('ukg-input', UkgInput); customElements.define('ukg-select', UkgSelect);

const group = (inner, extra = '') => `<div class="form-group"${extra}>${inner}</div>`;
const label = (field) => { labels[field.id] = field.label; needs[field.id] = !!field.required; return `<label for="${field.id}" id="${field.id}Label" class="control-label${field.required ? ' required' : ''}">${esc(hostile.labels ? '\u00a0 ' + field.label + ' ' : field.label)}</label>`; };
const plain = (field) => {
  model[field.id] ??= '';
  if (field.kind === 'shown') return group(`<label for="Email">Email</label><span id="Email">${esc(account.email)}</span>`);
  if (field.kind === 'readonly') { const value = { FirstName: account.first, FamilyName: account.last }[field.id] || ''; page(field.id, value); return group(label({ ...field, required: false }) + `<input type="text" readonly class="form-control" id="${field.id}"${field.required ? ' required' : ''} value="${esc(value)}">`); }
  if (field.kind === 'select') return group(label(field) + `<select id="${field.id}" data-bind="${field.id}"${field.required ? ' required' : ''}><option value="">Choose...</option>${(field.after ? [] : field.options).map((option, i) => `<option value="${i + 1}">${esc(option)}</option>`).join('')}</select>` + (field.decline ? `<div class="checkbox"><label><input type="checkbox" data-automation="${field.id.toLowerCase()}-decline-checkbox" data-decline="${field.id}"> <span>${field.decline}</span><span class="sr-only">${esc(field.label)}</span></label></div>` : ''), field.after ? ` id="${field.id}Group" style="display:none"` : '');
  if (field.kind === 'radio') { labels[field.id] = field.label; needs[field.id] = !!field.required; return `<div class="form-group" role="group" aria-labelledby="${field.id}Title"><label id="${field.id}Title" data-automation="question-title" class="control-label${field.required ? ' required' : ''}">${esc(field.label)}</label>${field.options.map((option, i) => `<div class="radio"><label class="radio"><input type="radio"${field.required ? ' required' : ''} name="${field.id}" value="${i}" data-text="${esc(option)}"> <span class="radio-text">${esc(option)}</span></label></div>`).join('')}</div>`; }
  if (field.kind === 'textarea') return group(label(field) + `<textarea id="${field.id}" data-bind="${field.id}" maxlength="4000"></textarea>`);
  return group(label(field) + `<input class="form-control" type="${field.kind === 'tel' ? 'tel' : 'text'}" id="${field.id}" data-bind="${field.id}"${field.required ? ' required' : ''}${field.maxLength ? ` maxlength="${field.maxLength}"` : ''}>`);
};
const today = new Date().toISOString().slice(0, 10);
const start = () => { labels.start = common.start.label; page('start', today); return group(`<label for="ApplicationAvailableStartDateInput" class="control-label required">${common.start.label}</label><div data-automation="available-start-date-datepicker"><span id="AvailableStartDate" class="sr-only">When can you start?</span><ukg-input required="true" type="date" data-bind="start" value="${today}"></ukg-input></div>`); };
const days = () => { labels.availability_days = common.days.label; model.availability_days = ''; return `<div class="panel" id="Availability"><h3>Availability</h3><div role="group" aria-labelledby="AvailabilityDaysQuestion"><label id="AvailabilityDaysQuestion">${common.days.label}</label><table><tr>${DAYS.map((day) => `<td class="day-btn" data-automation="day-btn">${day}</td>`).join('')}</tr></table></div>${shape.availability === 'hours' ? `<div><label id="AvailabilityHoursQuestion">${common.hours.label}</label><table class="hours" aria-labelledby="AvailabilityHoursQuestion"><tbody>${DAYS.map((day) => `<tr><th>${day}</th>${Array.from({ length: 24 }, (_, hour) => `<td class="hour-cell" data-day="${day}" data-hour="${hour}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}${plain({ ...common.notes, id: 'notes' })}</div>`; };
const questions = shape.questions.map((one, i) => ({ ...one, id: { radio: 'MultipleChoiceResponse', textarea: 'TextResponse', number: 'NumericResponse' }[one.kind] + i }));

const card = (kind, title, add) => `<div class="panel profile" data-kind="${kind}"><h3>${title}</h3><div class="cards" data-automation="${kind}-list"></div><ukg-button data-automation="${{ work: 'work-exp-add-button', school: 'education-add-button', license: 'licenses-and-certifications-add-button' }[kind]}" data-add="${kind}">${add}</ukg-button></div>`;
const contact = shape.address ? common.contact.map((field) => plain(field.id === 'Phone' ? { ...field, required: shape.phone } : field)).join('') : `<div class="panel readonly-contact"><p>${esc(account.first)} ${esc(account.last)}</p><p>${esc(account.email)}</p><ukg-button>Edit</ukg-button></div>`;
document.getElementById('root').innerHTML = `<div id="OpportunityApply"><h1>${esc(shape.job)}</h1>
  <div data-automation="upload-resume"><h2>Upload Resume</h2><p>You can use a resume to fill out your application faster and it will be added automatically as an attachment.</p><form action="${new URL(shape.url).pathname.replace(/OpportunityApply.*/, 'Documents/UploadResume')}"><input type="file" name="file" class="hidden" style="display:none"></form></div>
  <div class="apply-form"><h2>Contact Information</h2>${contact}${shape.relocate ? `<div class="checkbox"><label><input type="checkbox" id="WillingToRelocate" data-check="WillingToRelocate"> <span>Willing to relocate</span></label></div>` : ''}
  ${card('work', 'Work Experience', 'Add experience')}${card('school', 'Education', 'Add education')}${card('license', 'Licenses and certifications', 'Add license or certification')}
  <div class="panel" id="Documents"><h3>Documents</h3><form action="${new URL(shape.url).pathname.replace(/OpportunityApply.*/, 'Documents/UploadFile')}"><input type="file" name="file" class="hidden" style="display:none" accept="application/pdf,application/msword"><label data-automation="upload-file-btn">Upload a file</label></form><div id="Files"></div></div>
  ${shape.availability ? days() : ''}<div id="Questions"><h2>Questions</h2>${common.questions.map(plain).join('')}
  ${shape.referral ? plain(common.referral) + `<div id="ReferralRow" style="display:none">${group('<label for="ReferralName" class="control-label required">Name</label><input type="text" class="form-control" id="ReferralName" required>')}${group('<label for="ReferralEmail" class="control-label">Email</label><input type="text" class="form-control" id="ReferralEmail">')}${group('<label for="ReferralPhone" class="control-label">Phone</label><input type="text" class="form-control" id="ReferralPhone">')}</div>` : ''}
  ${shape.start ? start() : ''}<div id="ApplicationQuestions">${questions.map((one) => `<div data-automation="application-knockout-question">${plain(one.kind === 'number' ? { ...one, kind: 'text' } : one)}</div>`).join('')}</div>
  ${shape.eeo ? `<div id="CountryQuestions"><h3>Voluntary questions</h3>${common.eeo.map(plain).join('')}</div>` : ''}</div>
  ${shape.captcha ? '<div class="cf-turnstile" style="width:300px;height:65px"><iframe title="Widget containing a Cloudflare security challenge" src="about:blank" width="300" height="65"></iframe></div>' : ''}
  <ukg-button data-automation="btn-submit">Submit</ukg-button></div></div><div id="over"></div>`;

const $ = (selector) => document.querySelector(selector);
document.addEventListener('change', (event) => {
  const el = event.target;
  if (el.dataset.bind) model[el.dataset.bind] = el.tagName === 'SELECT' ? (el.value ? el.selectedOptions[0].textContent : '') : el.value;
  if (el.type === 'radio' && el.checked) { model[el.name] = el.dataset.text; if (el.name === 'employeereferral') $('#ReferralRow').style.display = el.dataset.text === 'Yes' ? '' : 'none'; }
  if (el.dataset.check) model[el.dataset.check] = el.checked ? 'Yes' : '';
  if (el.dataset.decline) { model[el.dataset.decline] = el.checked ? 'I decline to say' : ''; if (el.checked) $('#' + el.dataset.decline).value = ''; }
  if (el.id === 'Country') { const state = $('#State'); state.length = 1; model.State = ''; setTimeout(() => { if (/United States/.test(model.Country)) { common.contact.find((field) => field.id === 'State').options.forEach((name, i) => state.add(new Option(name, 'S' + i))); $('#StateGroup').style.display = ''; } else $('#StateGroup').style.display = 'none'; }, hostile.slow ? 1800 : 400); }
  if (el.type === 'file') {
    const [file] = el.files; if (!file) return;
    const parse = /UploadResume/.test(el.form.getAttribute('action'));
    setTimeout(() => { $('#Files').insertAdjacentHTML('beforeend', `<div data-automation="file-name"><input type="checkbox" data-automation="select-document-checkbox" checked><strong class="hidden">File Name</strong><span id="FileName0">${esc(file.name)}</span></div>`); model.documents = file.name; if (parse) window.usedParser = true; }, hostile.slow ? 3000 : 500);
  }
});
document.addEventListener('focusout', (event) => { if (/^NumericResponse/.test(event.target.id) && event.target.value) event.target.value = Number(event.target.value.replace(/,/g, '')).toLocaleString('en-US'); });
document.addEventListener('click', (event) => {
  const day = event.target.closest('.day-btn'); if (day) { day.classList.toggle('selected'); model.availability_days = [...document.querySelectorAll('.day-btn.selected')].map((each) => each.textContent).join(', '); }
  const add = event.target.closest('[data-add]'); if (add) window.add(add.dataset.add);
  if (event.target.closest('[data-automation="btn-submit"]')) window.sent++;
});

// ---- the editors: open over the page, one entry at a time, saved by the person ----
const MODAL = { work: 'edit-work-experience-modal', school: 'edit-education-modal', license: 'edit-license-modal' };
const AUTO = { 'work.title': 'work-experience-job-title', 'work.company': 'work-experience-organization-input', 'work.location': 'work-experience-location-input', 'work.fromMonth': 'select-input-options-work-experience-from', 'work.fromYear': 'work-experience-from-date-year', 'work.toMonth': 'select-input-options-work-experience-to', 'work.toYear': 'work-experience-to-date-year', 'work.description': 'work-experience-description-textarea',
  'school.school': 'education-school-name-input', 'school.degree': 'education-degree-name-input', 'school.major': 'select-input-options-major', 'school.minor': 'select-input-options-minor', 'school.fromMonth': 'select-input-options-education-from', 'school.fromYear': 'education-from-date-year-input', 'school.toMonth': 'select-input-options-education-to', 'school.toYear': 'education-to-date-year-input',
  'license.name': 'license-name-input', 'license.number': 'license-number-input', 'license.achieved': 'license-date-achieved-input', 'license.renewal': 'license-renewal-date-input' };
let open = '';
window.add = (kind) => {
  if (open) window.save();
  open = kind;
  for (const field of common[kind].entry) model[`${kind}.${field.id}`] = '';
  $('#over').innerHTML = `<ukg-modal id="${MODAL[kind]}" role="dialog"><h2>${common[kind].label}</h2>${common[kind].entry.map((field) => {
    const auto = AUTO[`${kind}.${field.id}`], bind = `${kind}.${field.id}`, title = /Month$/.test(field.id) ? 'Month' : /Year$/.test(field.id) ? 'Year (YYYY)' : field.label;
    const inner = /^(select|month)$/.test(field.kind) ? `<ukg-select data-bind="${bind}" role="combobox" data-automation="${auto}" aria-label="${esc(field.label)}">${(field.kind === 'month' ? MONTHS : field.options).map((option, i) => `<ukg-select-option role="option" value="${i + 1}" label="${esc(option)}"></ukg-select-option>`).join('')}</ukg-select>`
      : field.kind === 'textarea' ? `<textarea data-bind="${bind}" data-automation="${auto}"></textarea>` : `<ukg-input data-bind="${bind}" data-automation="${auto}" type="${field.kind === 'date' ? 'date' : field.kind === 'year' ? 'number' : 'text'}"${/Year$/.test(field.id) ? ` aria-label="${esc(field.label)}"` : ''}></ukg-input>`;
    return `<ukg-input-field data-automation="${auto}-field"><ukg-label slot="label">${esc(title)}</ukg-label>${inner}</ukg-input-field>`; }).join('')}<ukg-button data-automation="save">Save</ukg-button></ukg-modal>`;
  return true;
};
window.save = () => {
  if (!open) return; const row = Object.fromEntries(common[open].entry.map((field) => [field.id, model[`${open}.${field.id}`] || '']));
  lists[open].push(row); const title = { work: `${row.title}, ${row.company}`, school: row.school, license: `${row.name} #${row.number}` }[open];
  $(`[data-kind="${open}"] .cards`).insertAdjacentHTML('beforeend', `<div class="card" data-automation="${open}-card"><h4>${esc(title)}</h4></div>`);
  $('#over').innerHTML = ''; open = '';
};
document.addEventListener('input', (event) => { const { bind } = event.target.dataset; if (bind && event.target.tagName !== 'SELECT') model[bind] = event.target.value; });

const shown = (id) => { const el = document.getElementById(id); return !el || el.getClientRects().length > 0; };
window.truth = () => {
  if (open) return Object.fromEntries(common[open].entry.map((field) => [`${open}.${field.id}`, model[`${open}.${field.id}`] || '']));
  const out = { documents: model.documents || '' };
  for (const { id, kind } of shape.address ? common.contact : []) if (!/shown|readonly/.test(kind) && shown(id)) out[id] = model[id] || '';
  for (const id of [...(shape.relocate ? ['WillingToRelocate'] : []), ...(shape.availability ? ['availability_days', 'notes'] : []), 'ApplicantSource', ...(shape.referral ? ['employeereferral'] : []), ...(shape.start ? ['start'] : []), ...(shape.eeo ? ['Gender', 'HispanicOrigin'] : [])]) out[id] = model[id] || '';
  if (shape.availability === 'hours') out.availability_hours = [...document.querySelectorAll('.hour-cell.selected')].map((cell) => cell.dataset.day + cell.dataset.hour).join(',');
  questions.forEach((one, i) => { out['q' + i] = model[one.id] || ''; });
  return out;
};
window.needed = () => { if (open) return common[open].entry.filter((field) => field.required && !model[`${open}.${field.id}`]).map((field) => ({ id: `${open}.${field.id}`, label: field.label })); const now = window.truth(); return Object.keys(now).filter((id) => !now[id] && (id === 'documents' ? shape.resumeRequired : needs[/^q\d/.test(id) ? questions[+id.slice(1)].id : id])).map((id) => ({ id, label: id === 'documents' ? 'Documents' : /^q\d/.test(id) ? questions[+id.slice(1)].label : labels[id] })); };
window.groups = () => open ? [] : ['work', 'school', 'license'].map((id) => ({ id, count: lists[id].length }));
window.finish = () => {}; window.go = () => false; window.pageName = () => open || 'form';
if (hostile.revert) setTimeout(() => { const el = $('#City'); if (el) { el.value = 'Reverted by the page'; model.City = wrote.City = el.value; } }, 3000);
if (hostile.redraw) setTimeout(() => { const old = $('#PostalCode')?.closest('.form-group'); if (old) { const now = model.PostalCode; old.outerHTML = old.outerHTML; $('#PostalCode').value = now; } }, 2600);
setTimeout(() => { document.documentElement.dataset.ready = '1'; }, hostile.slow ? 1500 : 30);
