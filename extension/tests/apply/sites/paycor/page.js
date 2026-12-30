// Paycor's pages, rebuilt from atsfill's notes on live postings (not copied). respond() is the invented company's server.
const { esc, page, options, label } = require('../../second-row/html.cjs');
const BASE = 'https://recruitingbypaycor.com/career/', ID = '8a7883c69999000001', CLIENT = '8a7883c60000aaaa01';
const link = `${BASE}JobIntroduction.action?clientId=${CLIENT}&id=${ID}&source=&lang=en`;
const pages = (shape) => [...(shape.selfid ? ['intro', 'gender', 'veteran'] : []), ...(shape.questions ? ['questions'] : []), 'form'];
const at = (n) => `${BASE}SubmitResume.action?clientId=${CLIENT}&id=${ID}&m=t&at=${n}`;
const go = (n) => `location.href='${n === 'sent' ? BASE + 'ApplyJob.action' : at(n)}'`;
const selfid = (which) => {
  const group = (i, name, list) => `<div class="sub_section" data-i="s${i}" data-read="choice">${list.map((text, n) => `<label for="${name}-${n}" class="radio"><input type="radio" name="${name}" id="${name}-${n}" value="${n}" required data-t="${esc(text)}"><span class="radio-button"></span><span class=radio-label>${esc(text)}</span></label>`).join('')}</div>`;
  return which === 'intro' ? '<p>Because we do business with the US Government, we invite you to self-identify.</p>' : which === 'gender' ? 'Gender:' + group(0, 'gender', ['Male', 'Female', 'I decline to identify']) + 'Ethnicity/Race:' + group(1, 'race', ['Hispanic or Latino', 'White', 'I decline to identify']) : group(2, 'veteran', ['I IDENTIFY AS A PROTECTED VETERAN', 'I DO NOT WISH TO IDENTIFY AT THIS TIME']);
};
function form(shape, opts) {
  let out = '', section = '';
  shape.form.forEach((field, i) => {
    const text = label(field, opts), q = `gnewton_section_${50 + (field.section || '').length}_question_${i}_answer`, need = field.req ? ' gnewtonRequired' : '';
    if (field.kind === 'upload') return;
    if (field.section !== section) { out += `${section ? '</dd></dl></div>' : ''}<div class="gnewtonSectionClass"><dl><dt class="gnewtonSectionTitleClass">${esc(field.section)}</dt><dd>`; section = field.section; }
    const wrap = (read, inner) => { out += `<div data-i="${i}" data-read="${read}">${inner}</div>`; };
    const asked = (read, inner, head = text) => wrap(read, `<div class="gnewtonQuestionLabelClass">${head ? `${field.req ? '<span class="gnewtonStar">*</span>' : ''}<label>${esc(head)}</label>` : ''}</div><div class="gnewtonQuestionInputClass">${inner}</div>`);
    const many = (type, list) => list.map((each) => `<div><input type="${type}" value="${esc(each)}" name="${q}" class="${need}" data-t="${esc(each)}">${esc(each)}</div>`).join('');
    const kind = field.kind;
    if (field.name === 'originalComments') wrap('', `<div class="gnewtonQuestionInputClass"><textarea id="originalComments" name="originalComments"></textarea></div>`);
    else if (kind === 'optin') wrap('choice', `<div class="gnewtonTextMessagingText">Would you like to receive SMS messages from Harbor Co?</div>${['true', 'false'].map((value) => `<div><input type="radio" name="candidateTextMessagingOptIn" class="disabled gnewtonRequired" value="${value}" disabled data-t="${value === 'true' ? 'Yes' : 'No'}">${value === 'true' ? 'Yes' : 'No'}</div>`).join('')}`);
    else if (kind === 'agree') asked('choice', `<div><input type="checkbox" name="${field.name || q}" value="I have read and agree to this statement" class="gnewtonRequired" required data-t="agreed"> I have read and agree to this statement</div>`, field.name ? 'Acceptance' : 'I have read and agree to this statement');
    else if (field.name && kind === 'select') wrap('select', `<label for="${field.name}">${esc(text)}</label><select id="${field.name}" name="${field.name}">${options(field.options)}</select>`);
    else if (kind === 'gcountry') wrap('select', `<label for="country">${esc(text)}</label><select id="country" name="country">${options(field.options)}</select>`);
    else if (field.name && kind === 'file') wrap('file', `<label for="${field.name}">${esc(text)}</label><input type="file" id="${field.name}" name="${field.name}" class="gnewtonAttachment">`);
    else if (field.name) wrap('', `<label for="${field.name}">${esc(text)}</label><input type="${kind}" id="${field.name}" name="${field.name}" class="${need}${kind === 'tel' ? ' gnewtonPhone' : ''}" maxlength="75">`);
    else if (kind === 'radio' && field.section === 'Voluntary Self-Identification') { const name = { G: 'gender', R: 'race', V: 'veteran' }[text[0]]; wrap('choice', `<div class="sub_section">${field.options.map((each, n) => `<label for="${name}${n}" class="radio"><input type="radio" name="${name}" id="${name}${n}" value="${n}" required data-t="${esc(each)}"><span class="radio-button"></span><span class=radio-label>${esc(each)}</span></label>`).join('')}</div>`); }
    else if (kind === 'radio') asked('choice', many('radio', field.options));
    else if (kind === 'checks') asked('choice', many('checkbox', field.options));
    else if (kind === 'select') asked('select', `<select name="${q}" class="${need}">${options(field.options)}</select>`);
    else if (kind === 'money') asked('select', `<select name="${q}" title="Currency">${options(['USD - $', 'EUR'])}</select>`);
    else if (kind === 'amount') asked('', `<input type="number" step="any" name="${q}" title="Amount" placeholder="0.00" class="${need}">`, /: Amount$/.test(text) ? '' : text);
    else if (kind === 'area') asked('', `<textarea name="${q}" maxlength="2000"></textarea>`);
    else if (kind === 'date') asked('', `<input type="date" name="${q}_date" class="gnewtonDate${need}">`);
    else if (kind === 'gdate') asked('', `<input type="text" name="${q}_date" class="gnewtonDate" value="mm/dd/yyyy">`);
    else asked('', `<input type="${kind === 'email' ? 'email' : 'text'}" name="${q}" maxlength="200" class="${need}${kind === 'gphone' ? ' gnewtonPhone' : ''}"${kind === 'gphone' ? ' placeholder="(ddd) ddd-dddd"' : ''}>`);
  });
  const up = shape.form.findIndex((field) => field.kind === 'upload');
  return `<form id="uploadResume" class="gnewtonSectionClass" data-i="${up}" data-read="file"><input id="uploadResumeInput" name="fileUpload" type="file" style="position:absolute;left:-1000000em" class="${shape.form[up].req ? 'gnewtonRequired' : ''}"><label for="uploadResumeInput">Choose a File</label><div id="resumeDropped" style="display:none"><span class="filename"></span></div></form>
  <form id="gnewtonForm" onsubmit="return false"><input type="hidden" name="ajaxResumeFilename" value=""><div aria-hidden="true"><label for="fax_number">Fax Number</label><input type="text" id="fax_number" name="fax_number" tabindex="-1"></div><div id="resumeRequiredWrapper" style="display:none"><label for="resume">Resume</label><input type="file" name="attachmentA" id="resume" class="gnewtonRequired"></div>${out}</dd></dl></div>
  <button type="submit" class="gnewtonBlueBtn gnewtonSubmitBtn" data-next onclick="${go('sent')}"><span>Submit</span></button></form>
  <script>const PARSE=${JSON.stringify(shape.parse || {})};
  document.getElementById('uploadResumeInput').addEventListener('change', (e) => { const name = e.target.files[0].name; later(() => { for (const [id, value] of Object.entries(PARSE)) document.getElementById(id).value = value; document.querySelector('[name=ajaxResumeFilename]').value = name; document.querySelector('.filename').textContent = name; document.getElementById('resumeDropped').style.display = ''; document.getElementById('uploadResume').dataset.file = name; }, 900); });
  document.getElementById('mobile').addEventListener('input', (e) => { const d = e.target.value.replace(/\\D/g, '').replace(/^1(?=\\d{10}$)/, ''); if (d.length === 10) e.target.value = '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6); for (const r of document.getElementsByName('candidateTextMessagingOptIn')) r.disabled = d.length !== 10; });</script>`;
}
function respond(url, shape, opts, state) {
  if (/ApplyJob/.test(url.pathname)) { state.sent++; return page('Careers', '<div id="gnewtonCareerBody"><p>Thank you for applying. Harbor Co will review your resume.</p></div>', opts); }
  const list = pages(shape), n = +(url.searchParams.get('at') || 0), now = list[n], next = n + 1;
  if (now === 'form') return page('Careers', `<div id="gnewtonCareerBody">${form(shape, opts)}</div>`, opts);
  if (now === 'questions') return page('Careers', `<div id="gnewtonCareerBody"><form name="gnewtonForm">${shape.questions.map((field, i) => `<div class="gnewtonQuestionWrapper" data-i="q${i}" data-read="yn"><div class="gnewtonQuestion">${esc(field.label)}</div><div class="gnewtonQuestionYes"><div id="y_q${i}" class="gnewtonYes">Yes</div></div><div class="gnewtonQuestionNo"><div id="n_q${i}" class="gnewtonNo">No</div></div><input type="hidden" id="q${i}" name="q${i}"></div>`).join('')}<div id="saveBtn" class="gnewtonContinueBtn" data-next onclick="${go(next)}">Continue</div></form></div><script>document.querySelectorAll('.gnewtonYes,.gnewtonNo').forEach((el) => el.onclick = () => { document.getElementById(el.id.slice(2)).value = el.id[0] === 'y' ? 'true' : 'false'; });</script>`, opts);
  return page('Careers', `<div id="gnewtonCareerBody"><form id="gnewton-vevraa-form" name="gnewton-vevraa-form" onsubmit="return false"><div data-page="${now}">${selfid(now)}</div><button id="gnewton-submit" type="button" data-next onclick="${go(next)}">Continue</button></form></div>`, opts);
}
const S = { s0: { label: 'Gender' }, s1: { label: 'Race/Ethnicity' }, s2: { label: 'Veteran Status' } };   // their choices differ from the usual ones, so a saved answer may not fit: then empty is right
module.exports = { link, respond, field: (shape, i) => S[i] ? { ...S[i], loose: true } : i[0] === 'q' ? shape.questions[i.slice(1)] : shape.form[i], pages: (shape) => pages(shape).length };
