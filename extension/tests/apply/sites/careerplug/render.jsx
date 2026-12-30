// Rebuilds a CareerPlug form from its shape: server HTML (formtastic), Bootstrap folds, the two upload boxes, and Submit with reCAPTCHA on it.
import { shape, held, ready } from '../../held.js';
import { stage, once, again, esc, held as holds, hostile } from '../../small-business/stage.js';

const star = (label) => /\*$/.test(label) ? `${esc(label.replace(/\s*\*$/, ''))}<span title="required">*</span>` : esc(label);
const wrap = (field, id, kind, inner) => `<div class="${kind} input ${field.required ? 'required' : 'optional'} form-group" id="${id}_input"><span class="form-label"><label for="${id}" class=" control-label">${star(field.label)}</label></span><span class="form-wrapper">${inner}</span></div>`;
function control(field, i) {
  const id = esc(field.id), name = esc(field.name), need = field.required && /\*$/.test(field.label) ? ' required="required"' : '', tag = `data-i="${i}" id="${id}" name="${name}"${need}`;
  if (field.kind === 'file') {
    const letter = /Cover/.test(field.label), what = letter ? 'cover_letter' : 'resume_text';
    return `<div class="form-group"><label class="form-label control-label">${esc(field.label)}</label><fieldset class="${letter ? 'inputs' : 'resume-area'}"><div class="file-area collapse in" data-name="${letter ? 'Cover Letter' : 'Resume'}"><div class="has-tooltip attach-link file input optional form-group"><span class="form-label"><label for="${id}" class=" control-label"><div class="file-area__text">Upload File</div></label></span><span class="form-wrapper"><input ${tag} class="reset" accept=".pdf,.doc,.docx,.rtf,.txt" type="file"></span></div><a class="paste-link" href="#${what}_input">Type/Paste Text</a><div class="file-area__paste-content collapse text input optional form-group" id="${what}_input" style="display:none"><textarea rows="20" class="reset form-control" id="app_applicant_attributes_${what}" name="app[applicant_attributes][${what}]"></textarea></div></div><div class="file-result-area collapse" style="display:none"><div class="filename"></div><a class="remove" href="#">x</a></div></fieldset></div>`;
  }
  if (field.id.includes('agrees_sms')) return `<fieldset class="sms-messaging"><legend class="sms-messaging_prompt">${esc(field.label)}</legend><input value="0" type="hidden" name="${name}">${field.options.map(([text, value]) => `<label class="sms-messaging_choice"><input data-i="${i}" type="radio" value="${esc(value)}" name="${name}"> ${esc(text)} </label>`).join('')}<small>Message and data rates may apply.</small></fieldset>`;
  if (field.id === 'app_referred') return `<div class="boolean input optional form-group checkbox" id="app_referred_input"><span class="form-wrapper"><input type="hidden" name="${name}" value="0"><label for="app_referred" class=" control-label"><input type="checkbox" data-i="${i}" name="${name}" id="app_referred" value="1">${esc(field.label)}</label></span></div>`;
  if (field.id === 'app_referred_by') return `<fieldset id="employee_referral" class="collapse" style="display:none">${wrap(field, id, 'string', `<input ${tag} class="form-control" type="text">`)}</fieldset>`;
  if (field.kind === 'checkbox' || field.kind === 'radio') return `<div class="answer_check_boxes input ${field.required ? 'required' : 'optional'} form-group"><span class="form-label"><label class=" control-label">${star(field.label)}</label></span><span class="form-wrapper"><input type="hidden" name="${name}" value="">${field.options.map(([text, value]) => `<div class="checkbox"><label class="choice"><input type="${field.kind}" data-i="${i}" name="${name}" value="${esc(value)}">${esc(text)}</label></div>`).join('')}</span></div>`;
  if (field.kind === 'select') return wrap(field, id, 'select', `<select ${tag} class="form-control">${field.options.map(([text, value]) => `<option value="${esc(value)}">${esc(text)}</option>`).join('')}</select>`);
  if (field.kind === 'textarea') return wrap(field, id, 'text', `<textarea ${tag} rows="20" class="form-control">\n</textarea>`);
  return wrap(field, id, 'string', `<input ${tag} maxlength="255" class="form-control" type="${field.kind}">`);
}
stage(() => {
  const html = shape.fields.map(control), at = shape.fields.map((field) => /_(address|city|state|zip)$/.test(field.id));
  const first = at.indexOf(true), last = at.lastIndexOf(true), all = shape.fields[first]?.section || 'Location';
  if (first >= 0) { html[first] = `<fieldset class="placeholder"><legend><span>${esc(all)}</span></legend>` + html[first]; html[last] += '</fieldset>'; }
  const form = document.createElement('form');
  Object.assign(form, { id: 'new_app', className: 'single_submit formtastic app', method: 'post', noValidate: true });
  form.innerHTML = `<p class="hint">* required fields</p>${html.join('')}<fieldset class="form-actions"><input type="submit" name="commit" value="Submit Application" class="btn g-recaptcha"><input name="g-recaptcha-response" type="hidden" id="recaptcha_response"></fieldset>`;
  document.getElementById('root').append(form);
  form.addEventListener('submit', (event) => { event.preventDefault(); window.sent++; });
  const forget = once(() => again(form, false), hostile.forget), redraw = once(() => again(form, true), hostile.redraw), wipe = once(() => { document.getElementById(hostile.wipe[0]).value = ''; }, hostile.wipe?.[1]);
  form.addEventListener('change', (event) => {
    forget(); redraw(); wipe();
    if (event.target.type === 'file') { const box = event.target.closest('fieldset'); const name = event.target.files[0]?.name || ''; box.querySelector('.filename').textContent = name.length > 20 ? name.slice(0, 20) + '...' : name; box.querySelector('.file-area').style.display = 'none'; box.querySelector('.file-result-area').style.display = ''; }
    if (event.target.id === 'app_referred') document.getElementById('employee_referral').style.display = event.target.checked ? '' : 'none';
  });
});
shape.fields.forEach((field, i) => { held[i] = () => holds(field, [...document.querySelectorAll(`[data-i="${i}"]`)]); });
ready();
