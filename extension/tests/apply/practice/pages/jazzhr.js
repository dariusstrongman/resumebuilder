// A practice form of JazzHR. The markup of the ordinary parts is the one of ../../sites/jazzhr/render.jsx (ids, "-- No answer --", tick pairs, "Attach
// resume", the "Human Check", Submit as a link). NOT from a real page: steps, home-made lists, job blocks and what comes after Send.
import { esc, send } from './after.js';
const { form: shape } = window.__practice, root = document.getElementById('root');
const star = (field) => esc(field.label) + (field.required ? '<i class="asterisk">*</i>' : '');
const FIXED = { first: 'firstname', last: 'lastname', email: 'email', phone: 'phone', street: 'address', city: 'city', state: 'state', zip: 'postal', resume: 'resume', linkedin: 'linkedin' };
const idOf = (field) => FIXED[field.id] ? `resumator-${FIXED[field.id]}-value` : field.fixed ? `resumator-${field.fixed}-value` : `resumator-questionnaire-q${field.no}`;
const nameOf = (field) => FIXED[field.id] || field.fixed ? idOf(field) : `resumator-questionnaire[${field.no}]`;
const group = (field, inner) => `<div class='form-group'><label id='${idOf(field).replace(/-value$/, '')}-label' for='${idOf(field)}' class='control-label'>${star(field)}</label>${inner}</div>`;
const NONE = 'resumator_no_selection';
function control(field) {
  const at = `data-f="${field.id}" id="${idOf(field)}" name="${nameOf(field)}"`;
  if (field.kind === 'head') return `<h3>${esc(field.label)}</h3>`;
  if (field.kind === 'words') return `<p class="legal">${esc(field.label)}</p>`;
  if (field.id === 'street' && shape.fields.some((each) => each.id === 'city')) return `<div class="form-group" id="resumator-address"><label id='resumator-address-label' for='resumator-address-value' class='control-label'>${star({ label: 'Address', required: field.required })}</label><div class="resumator-input"><input type="text" ${at} class="form-control" placeholder="Address"><div class="row">${['city', 'state', 'zip'].map((id) => `<input type="text" data-f="${id}" id="resumator-${FIXED[id]}-value" name="resumator-${FIXED[id]}-value" class="form-control" placeholder="${{ city: 'City', state: 'State/Province', zip: 'Postal' }[id]}">`).join('')}</div></div></div>`;
  if (/^(city|state|zip)$/.test(field.id) && shape.fields.some((each) => each.id === 'street')) return '';
  if (field.kind === 'file') return `<div id="resumator-resume" class='form-group'><label id='resumator-resume-label' for='resumator-resume-value' class='control-label'>${star(field)}</label><div id="resumator-resume-options" class="resumator-resume-text"><a id="resumator-choose-upload" href="#">Attach resume</a> or <a id="resumator-choose-paste" href="#">Paste resume</a></div><div id="resumator-resume-upload-wrapper" class="none"><div class="resumator-input"><input type="file" ${at}></div></div><div id="resumator-resume-paste-wrapper" class="none"><textarea name="resumator-resumetext-value" id="resumator-resumetext-value" class="form-control" rows="5"></textarea></div></div>`;
  if (field.look === 'pair') return `<div class='form-group'><label class='control-label'>${star(field)}</label><input type="hidden" class="resumator-questionnaire-checkbox-answer" value="">${field.options.map((option, n) => `<label class="checkbox"><input type="checkbox" data-f="${field.id}" id="resumator-checkbox-${field.no}-${n + 1}" name="resumator-checkbox-${field.no}-${n + 1}" class="resumator-questionnaire-checkbox" value="${esc(option)}">${esc(option)}</label>`).join('')}</div>`;
  if (field.look === 'list') return `<div class='form-group'><label id="own-${field.no}-label" class='control-label'>${star(field)}</label><div class="own-list" data-f="${field.id}" id="own-${field.no}" role="combobox" tabindex="0" aria-haspopup="listbox" aria-expanded="false" aria-labelledby="own-${field.no}-label"><span class="own-now">Select...</span></div></div>`;
  if (field.kind === 'tick') return `<div class='form-group'><label class="checkbox"><input type="checkbox" ${at} value="1">${esc(field.label)}${field.required ? '<i class="asterisk">*</i>' : ''}</label></div>`;
  if (field.options) { const declined = field.private && field.look !== 'plain'; const options = declined ? [['Decline to answer', '0'], ...field.options.filter((each) => !/decline|not want|not wish/i.test(each)).map((each, n) => [each, n + 1])] : [['-- No answer --', NONE], ...field.options.map((each) => [each, each])];
    const list = `<select ${at} class="form-control">${options.map(([text, value]) => `<option value="${esc(value)}">${esc(text)}</option>`).join('')}</select>`;
    return declined ? `<div class='form-group'><div class="resumator-field-wrapper"><div class="resumator-label"></div><div class="resumator-input"><label for="${idOf(field)}">${esc(field.label)}${list}</label></div></div></div>` : group(field, list); }
  if (field.kind === 'textarea') return group(field, `<textarea ${at} class="form-control" rows="5"></textarea>`);
  return group(field, `<input type="${field.kind === 'email' ? 'email' : field.kind === 'tel' ? 'tel' : 'text'}" ${at} class="form-control${field.date ? ' resumator-datepicker' : ''}"${field.date ? ' placeholder="MM/DD/YYYY"' : ''}>`);
}
const all = shape.fields.filter((each) => !/^(head|words)$/.test(each.kind)), steps = Math.max(...shape.fields.map((each) => each.step || 1));
const now = (field) => {
  const [el, ...more] = document.querySelectorAll(`[data-f="${field.id}"]`);
  if (!el) return '';
  if (field.look === 'pair') return [el, ...more].filter((each) => each.checked).map((each) => each.value).join('; ');
  if (field.look === 'list') return el.dataset.now || '';
  if (el.type === 'file') return el.files[0]?.name || '';
  if (el.type === 'checkbox') return el.checked ? 'Yes' : '';
  if (el.tagName === 'SELECT') return /^(0|resumator_no_selection)$/.test(el.value) ? '' : el.selectedOptions[0].textContent;
  return el.value.trim();
};
let step = 1;
window.truth = () => Object.fromEntries(all.map((field) => [field.id, now(field)]));
const open = (upTo) => all.filter((field) => field.required && (field.step || 1) <= upTo && !now(field)).map((field) => field.label);
window.needed = () => open(steps);
window.go = () => { if (step >= steps) return false; step++; paint(); return true; };
const paint = () => { root.querySelectorAll('.part').forEach((each) => { each.style.display = +each.dataset.part === step ? '' : 'none'; }); root.querySelector('#part-of').textContent = steps > 1 ? `Step ${step} of ${steps}` : ''; const next = root.querySelector('#part-next'); if (next) next.style.display = step < steps ? '' : 'none'; root.querySelector('#resumator-submit').style.display = root.querySelector('#resumator-recaptcha').style.display = step === steps ? '' : 'none'; };
const build = () => {
  document.head.insertAdjacentHTML('beforeend', '<style>.none{display:none}.own-list{border:1px solid #999;padding:6px;width:260px}.own-menu{position:absolute;background:#fff;border:1px solid #999}[role=option]{padding:4px}</style>');
  root.innerHTML = `<h1>${esc(shape.job)}</h1><p>Harbor Co is an invented company.</p><form id="form_submit_new_resume" method="POST" enctype="multipart/form-data"><input type="hidden" id="dv_deputy" name="dv_deputy" value=""><p id="part-of"></p><div id="resumator-error"></div><div class='job-form-fields'>${Array.from({ length: steps }, (_, i) => `<div class="part" data-part="${i + 1}">${shape.fields.filter((each) => (each.step || 1) === i + 1).map(control).join('')}</div>`).join('')}
    ${steps > 1 ? '<a href="#" id="part-next" class="btn">Next</a>' : ''}
    <div class="resumator-field-wrapper" id="resumator-recaptcha"><div class="resumator-label">Human Check<i class="asterisk">*</i></div><div class="g-recaptcha" style="width:304px;height:78px;border:1px solid #ccc"><textarea id="g-recaptcha-response" name="g-recaptcha-response" style="display:none"></textarea></div></div><div id="resumator-submit" class="form-group"><a href="#" id="resumator-submit-resume" class="btn">Submit Application</a></div></div></form>`;
  const form = root.querySelector('form');
  paint();
  const press = send(shape, () => [...window.needed(), ...(form.querySelector('#g-recaptcha-response').value ? [] : ['Human Check'])], (text) => { root.querySelector('#resumator-error').innerHTML = `<p class="${/correct/.test(text) ? 'has-error' : 'notice'}">${esc(text)}</p>`; });
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('click', (event) => {
    if (event.target.closest('a')) event.preventDefault();
    if (event.target.id === 'resumator-submit-resume') press();
    if (event.target.id === 'part-next' && !open(step).length) window.go();
    const list = event.target.closest('.own-list'); if (!list) return;
    const field = all.find((each) => each.id === list.dataset.f), old = document.querySelector('.own-menu'); old?.remove(); list.setAttribute('aria-expanded', String(!old)); if (old) return;
    const menu = document.createElement('div'); menu.className = 'own-menu'; menu.setAttribute('role', 'listbox'); menu.id = 'own-menu'; list.setAttribute('aria-controls', 'own-menu');
    for (const each of field.options) { const row = document.createElement('div'); row.setAttribute('role', 'option'); row.textContent = each; row.addEventListener('click', () => { list.dataset.now = each; list.querySelector('.own-now').textContent = each; list.setAttribute('aria-expanded', 'false'); menu.remove(); }); menu.append(row); }
    document.body.append(menu);
  });
  if (shape.redraw) { let once = false; form.addEventListener('change', () => { if (once) return; once = true; setTimeout(() => { const box = root.querySelector('.part'), kept = [...box.querySelectorAll('input,select,textarea')].map((el) => [el.value, el.checked, el.files]); box.innerHTML = box.innerHTML; [...box.querySelectorAll('input,select,textarea')].forEach((el, i) => { if (el.type === 'file') el.files = kept[i][2]; else { el.value = kept[i][0]; el.checked = kept[i][1]; } }); }, 700); }); }
  document.documentElement.dataset.ready = '1';
};
setTimeout(build, shape.slow || 20);
