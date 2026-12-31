// Rebuilds a JazzHR form from its shape: server HTML, the resume box behind "Attach resume", ticks that are joined on send, reCAPTCHA above Submit.
import { shape, held, ready } from '../../held.js';
import { stage, once, again, esc, held as holds, hostile } from '../../small-business/stage.js';

const star = (label, need) => esc(label.replace(/\s*\*$/, '')) + (need ? '<i class="asterisk">*</i>' : '');
const tag = (field, i) => `data-i="${i}" id="${esc(field.id)}" name="${esc(field.name)}"`;
const selects = (field, i) => `<select ${tag(field, i)} class="form-control">${field.options.map(([text, value], n) => `<option value='${esc(value)}'${(field.preset ? text === field.preset : !n) ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select>`;
function control(field, i, all) {
  const group = (inner, id = field.id) => `<div class='form-group'><label id='${esc(id.replace(/-value$/, ''))}-label' for='${esc(id)}' class='control-label'>${star(field.label, field.required)}</label>${inner}</div>`;
  if (field.id === 'resumator-address-value') {
    const part = (id) => all.findIndex((each) => each.id === `resumator-${id}-value`), box = (id) => { const n = part(id); return n < 0 ? '' : `<input type="text" ${tag(all[n], n)} class="form-control" value="" placeholder="${esc(all[n].label.replace(/\s*\*$/, ''))}">`; };
    return `<div class="form-group" id="resumator-address"><label id='resumator-address-label' for='resumator-address-value' class='control-label'>${star('Address', field.required)}</label><div class="resumator-input" id="resumator-address-field"><input type="text" ${tag(field, i)} class="form-control" value="" placeholder="Address"><div class="row">${box('city')}${box('state')}${box('postal')}</div></div></div>`;
  }
  if (/^resumator-(city|state|postal)-value$/.test(field.id) && all.some((each) => each.id === 'resumator-address-value')) return '';
  if (field.kind === 'file') return `<div id="resumator-resume" class='form-group'><label id='resumator-resume-label' for='resumator-resume-value' class='control-label'>${star(field.label, field.required)}</label><div id="resumator-resume-options" class="resumator-resume-text"><a id="resumator-choose-upload" href="#">Attach resume</a> or <a id="resumator-choose-paste" href="#">Paste resume</a></div><div id="resumator-resume-upload-wrapper" class="none"><div class="resumator-resume-text">Attach resume as .pdf, .doc, .docx, .odt, .txt, or .rtf (limit 5MB) or <a id="resumator-resume-switch-paste" href="#">Paste resume</a></div><div class="resumator-input" id="resumator-resume-field"><input type="file" ${tag(field, i)}></div></div><div id="resumator-resume-paste-wrapper" class="resumator-resume-text none"><textarea name="resumator-resumetext-value" id="resumator-resumetext-value" class="form-control" rows='5'></textarea></div></div><textarea name="resumator-xml-value" id="resumator-xml-value" class="none"></textarea>`;
  if (field.group) return `<div class='form-group'><label id='${esc(field.group)}-label' for='${esc(field.group)}' class='control-label'>${star(field.label, field.required)}</label><input type="hidden" id="${esc(field.group)}" class="resumator-questionnaire-checkbox-answer" value="">${field.options.map(([text, value], n) => `<label class="checkbox"><input type="checkbox" data-i="${i}" id="${esc(field.id.replace(/\d+$/, n + 1))}" name="${esc(field.name.replace(/\d+$/, n + 1))}" class="resumator-questionnaire-checkbox" value="${esc(value)}">${esc(text)}</label>`).join('')}</div>`;
  if (/eeo_/.test(field.id)) return `<div class='form-group'><div class="resumator-field-wrapper"><div class="resumator-label"></div><div class="resumator-input"><label for=${esc(field.id)}>${esc(field.label)}${selects(field, i)}</label></div></div></div>`;
  if (field.kind === 'checkbox') return `<div class='form-group'>${field.options.map(([text, value]) => `<label class="checkbox"><input type="checkbox" ${tag(field, i)} value="${esc(value)}">${esc(text)}</label>`).join('')}</div>`;
  if (field.kind === 'select') return group(selects(field, i));
  if (field.kind === 'textarea') return group(`<textarea ${tag(field, i)} class="form-control" rows="5"></textarea>`);
  return group(`<input type="${field.kind}" ${tag(field, i)} class="form-control${field.date ? ' resumator-datepicker' : ''}" value=""${field.max ? ` maxlength="${field.max}"` : ''}>`);
}
stage(() => {
  document.head.insertAdjacentHTML('beforeend', '<style>.none{display:none}</style>');
  const form = document.createElement('form');
  Object.assign(form, { id: 'form_submit_new_resume', method: 'POST', enctype: 'multipart/form-data' });
  form.innerHTML = `<input type="hidden" id="dv_deputy" name="dv_deputy" value=""><div class='job-form-fields'>${shape.fields.map(control).join('')}<div class="resumator-field-wrapper" id="resumator-recaptcha"><div class="resumator-label" id="resumator-recaptcha-label">Human Check<i class="asterisk">*</i></div><div class="g-recaptcha"><textarea id="g-recaptcha-response" name="g-recaptcha-response" style="display:none"></textarea></div></div><div id="resumator-submit" class="form-group"><a href="#" id="resumator-submit-resume" class="btn">Submit Application</a></div></div>`;
  document.getElementById('root').append(form);
  form.addEventListener('submit', (event) => { event.preventDefault(); window.sent++; });
  form.addEventListener('click', (event) => { if (event.target.id === 'resumator-submit-resume') { event.preventDefault(); window.sent++; } });
  const forget = once(() => again(form, false), hostile.forget), redraw = once(() => again(form, true), hostile.redraw), wipe = once(() => { document.getElementById(hostile.wipe[0]).value = ''; }, hostile.wipe?.[1]);
  form.addEventListener('change', () => { forget(); redraw(); wipe(); });
});
// a list that still says "No answer", and "Decline to answer" as the page set it, are not answers
shape.fields.forEach((field, i) => { held[i] = () => { const all = [...document.querySelectorAll(`[data-i="${i}"]`)]; return field.kind === 'select' && all[0]?.selectedIndex === 0 ? '' : holds(field, all); }; });
ready();
