// Taleo's pages, rebuilt from atsfill's notes on live zones (not copied): agreement, sign-in, one saved page after another, review, thanks.
const { esc, page, options, label } = require('../../second-row/html.cjs');
const ZONE = 'https://harborco.taleo.net/careersection/', link = `${ZONE}2/jobdetail.ftl?job=260001AB&lang=en`;
const PRE = 'et-ef-content-ftf-gp-j_id_id16pc9-page_0-';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const flow = (n) => `${ZONE}2/flow.jsf?at=${n}`;
const audible = '<span class="hidden-audible">.&nbsp;Required</span>', star = '<img class="requiredimg" alt="">';
function control(field, i, shape, opts) {
  const text = label(field, opts), id = PRE + (field.we ? `we-wei-${field.row}-frm-dv_cs_experience_${field.we}` : field.ed ? `edu-edui-${field.row}-frm-dv_cs_education_${field.ed}` : field.kind === 'place' ? `cpi-cfrmsub-frm-dv_cs_candidate_personal_info_ResidenceLocation-${field.level}` : field.id || `f${i}`);
  const pre = field.pre || (field.row === undefined && shape.pre?.[field.label]) || '', need = field.req, head = `<label for="${id}">${esc(text)}${need ? audible : ''}</label>`;
  const wrap = (read, inner) => `<div data-i="${i}" data-read="${read}">${inner}</div>`, name = PRE + `preq-q-${i}`;
  const legend = (end, inner, cls = '') => `<fieldset class="fs-508 ${cls}"><legend><label for="${name}${end}">${need ? star : ''}<span class="index">1. </span><span class="description">${esc(text)}</span>${need ? '<span class="hidden-audible">Required</span>' : ''}</label></legend>${inner}</fieldset>`;
  switch (field.kind) {
    case 'select': return wrap('select', `${head}<select id="${id}">${options(field.options, field.none || ['Not Specified', '-1'])}</select>`);
    case 'place': return wrap('select', `${head}<select id="${id}" onchange="levels(${field.level})" data-list="${esc(JSON.stringify(field.options))}">${options(field.level ? [] : field.options, ['Not Specified', '-1000'])}</select>`);
    case 'qsl': return wrap('select', `<label for="${name}-qsl">${need ? star : ''}${esc(text)}${need ? audible : ''}</label><select id="${name}-qsl">${options(field.options, ['Not Specified', '-1'])}</select>`);
    case 'qr': case 'qrx': return wrap('choice', legend('-qr', field.options.map((each, n) => `<span><label><input type="radio" name="${name}-qr" id="${name}-${n}" data-t="${esc(each)}"${field.kind === 'qrx' ? ` onclick="document.getElementById('x${i}').style.display='${n ? 'none' : ''}'"` : ''}> ${esc(each)}</label></span>`).join(''), 'possibleanswers')) + (field.kind === 'qrx' ? `<div id="x${i}" style="display:none"><label for="${name}-questionExplanationText">If yes, give the dates</label><textarea id="${name}-questionExplanationText"></textarea></div>` : '');
    case 'qboxes': return wrap('choice', legend('-qr', field.options.map((each, n) => `<label><input type="checkbox" id="${name}_com.taleo.PossibleAnswer__${n}" data-t="${esc(each)}"> ${esc(each)}</label>`).join('')));
    case 'monthyear': return wrap('monthyear', `<fieldset><legend>${head}</legend><select id="${id}.month"><option value="-1">Month</option>${MONTHS.map((each, n) => `<option value="${n}">${each}</option>`).join('')}</select><select id="${id}.year"><option value="-1">Year</option>${Array.from({ length: 40 }, (_, n) => `<option value="${2026 - n}">${2026 - n}</option>`).join('')}</select></fieldset>`);
    case 'check': return wrap('choice', `<input type="checkbox" id="${id}" data-t="Yes">${head}`);
    case 'area': case 'qarea': return wrap('', `${head}<textarea id="${id}"></textarea>`);
    case 'attach': case 'attach2': return wrap('file', `${head}<input type="file" id="${id}"><input type="button" id="${id}-attachFileCommand" value="Attach" onclick="attach(this)">`);
    case 'picker': return `<div><label for="${id}">${esc(text)}</label><a id="${id}.display" href="#">Not Specified</a></div>`;
    default: return wrap('', `${head}<input type="text" id="${id}" value="${esc(pre)}">`);
  }
}
const SCRIPT = `<script>
function levels(at) { const next = document.querySelector('[id$="Location-' + (at + 1) + '"]'), here = document.querySelector('[id$="Location-' + at + '"]'); if (!next) return; const on = +here.value !== -1000;
  const copy = next.cloneNode(false); copy.innerHTML = '<option value="-1000">Not Specified</option>'; next.replaceWith(copy);
  if (on) later(() => { copy.insertAdjacentHTML('beforeend', JSON.parse(copy.dataset.list).map((text, i) => '<option value="s' + i + '">' + text + '</option>').join('')); }, 500); }
function attach(button) { const box = button.closest('[data-i]'), file = box.querySelector('input[type=file]').files[0]; if (file) later(() => { box.dataset.file = file.name; box.insertAdjacentHTML('beforeend', '<p>' + file.name + '</p>'); box.querySelector('input[type=file]').value = ''; }, 800); }
document.querySelectorAll('[id$="Phone"]').forEach((el) => el.addEventListener('blur', () => { if (el.value && !/^\\(\\d{3}\\)\\d{3}-\\d{4}$|^\\+\\d+$/.test(el.value)) el.value = ''; }));
</script>`;
function respond(url, shape, opts, state) {
  const jsf = (body) => page('Harbor Co Careers', `<input type="hidden" id="x:flowHeader:Logged" value="${!!state.in}">${body}`, opts);
  if (/login\.jsf/.test(url.pathname)) return jsf(`<h1>Login</h1><form id="dialogTemplate-dialogForm" onsubmit="return false"><label for="u">User Name</label><input id="u"><label for="p">Password</label><input id="p" type="password"><input type="button" value="Login" data-person onclick="location.href='${ZONE}2/jobapply.ftl?job=260001AB&signed=1'"></form>`);
  if (/jobapply/.test(url.pathname)) {
    if (url.searchParams.get('signed')) state.in = true;
    if (shape.agree && !state.agreed && !state.in) { state.agreed = true; return page('Harbor Co Careers', `<h1>Privacy Agreement</h1><p>We keep what you enter here.</p><input type="button" value="I Accept" data-person data-danger onclick="location.href='${ZONE}2/jobapply.ftl?job=260001AB'">`, opts); }
    if (!state.in) return { go: `${ZONE}iam/accessmanagement/login.jsf?lang=en&redirectionURI=x` };
  }
  if (/thanks/.test(url.search)) { state.sent++; return jsf('<h1>Thank You</h1><p>Process completed. You have successfully completed your job submission.</p><a href="#">View my submissions</a>'); }
  const n = +(url.searchParams.get('at') || 0), step = shape.steps[n];
  let section = step.title, body = '';
  step.fields.forEach((field, i) => { if (field.section !== section) { body += `<h2>${esc(field.section)}</h2>`; section = field.section; } body += control(field, `${n}.${i}`, shape, opts); });
  const button = step.final ? `<input type="button" id="et-ef-content-ftf-submitCmdBottom" value="Submit" data-next onclick="location.href='${ZONE}2/flow.jsf?thanks=1'">` : `<input type="button" id="et-ef-content-ftf-saveContinueCmdBottom" value="Save and Continue" data-next onclick="location.href='${flow(n + 1)}'">`;
  return jsf(`<form id="et-ef" onsubmit="return false"><h1>${esc(step.title)}</h1>${body}${button}</form>${SCRIPT}`);
}
module.exports = { link, respond, field: (shape, i) => { const [n, k] = i.split('.'); return shape.steps[n].fields[k]; }, pages: (shape) => shape.steps.length };
