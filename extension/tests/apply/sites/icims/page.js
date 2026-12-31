// An iCIMS portal, rebuilt from public notes on field names and behaviour (nothing copied): the career page, and inside its frame the email step with a check, the account and the form.
const { esc, page, options, label } = require('../../second-row/html.cjs');
const HOST = 'https://careers-harborco.icims.com', JOB = `${HOST}/jobs/5551/dispatch-coordinator/`, link = JOB + 'job?mode=view';
const inside = (path, more = '') => `${JOB}${path}?in_iframe=1${more}`;
const FACE = '_fakeSelected_icimsDropdown', NONE = '\u2014 Make a Selection \u2014';
function control(field, i, state, opts) {
  const text = label(field, opts), id = field.name || 'x' + i, need = field.req;
  const row = (read, inner, more = '') => `<div class="iCIMS_TableRow" data-i="${i}" data-read="${read}"${more}><div class="iCIMS_FieldLabel"><label for="${id}">${esc(text)}${need ? ' <span class="iCIMS_RequiredField">*</span>' : ''}</label></div>${inner}</div>`;
  const pre = state.read && { 'PersonProfileFields.FirstName': 'RESUME', 'PersonProfileFields.PhoneNumber': '000', 'PersonProfileFields.Jobs0.CurrentEmployer': 'Fern Movers' }[id] || '';
  switch (field.kind) {
    case 'select': return row('select', `<select id="${id}" name="${id}"${need ? ' aria-required="true"' : ''}>${options(field.options, [NONE, '-1'])}</select>`);
    case 'menu': return row('menu', `<select id="${id}" name="${id}" style="display:none"><option value="-1">${NONE}</option></select><div class="dropdown-container" data-id="${id}" data-after="${field.after || ''}" data-list="${esc(JSON.stringify(field.options))}"><a class="dropdown-select" role="combobox" tabindex="0"><span id="${id}${FACE}" class="dropdown-text">${NONE}</span></a><div class="dropdown-drop" style="display:none"><input class="dropdown-search" type="text"><ul class="dropdown-results"></ul></div></div>`);
    case 'radio': case 'checks': return `<fieldset data-i="${i}" data-read="choice"><legend>${esc(text)}${need ? ' *' : ''}</legend>${field.options.map((each, n) => `<input type="${field.kind === 'radio' ? 'radio' : 'checkbox'}" name="${id}" id="${id}_${n}" value="${n}" data-t="${esc(each)}"><label for="${id}_${n}">${esc(each)}</label>`).join('')}</fieldset>`;
    case 'check': return row('choice', `<input type="checkbox" id="${id}" name="${id}" data-t="Yes">`);
    case 'area': return row('', `<textarea id="${id}" name="${id}"></textarea>`);
    case 'month': return row('', `<input type="text" id="${id}" name="${id}" placeholder="MM/YYYY">`);
    case 'resume': { const has = state.file || ''; return `<div class="iCIMS_ResumeSection" role="group" aria-labelledby="label_${id}" data-i="${i}" data-read="file" data-file="${esc(has)}"><label id="label_${id}">Or please select your resume from one of the following:</label><div id="PortalProfileFields.Resume_Loading" class="iCIMS_NoDisplay">Parsing resume, please wait...</div><input id="PortalProfileFields.Resume" type="hidden" value="${!!has}"><input id="PortalProfileFields.Resume_FileName" type="hidden" value="${esc(has)}"><div class="${has ? '' : 'iCIMS_NoDisplay'}"><span>${esc(has)}</span><button type="button" data-danger>Replace Resume</button></div><div><span>My Computer (Opens new window)</span><input type="file" id="${id}" name="${id}" aria-required="true" onchange="took(this)"></div></div>`; }
    case 'letter': return row('file', `<input type="file" id="${id}" name="${id}">`);
    default: return row('', `<input type="${field.kind === 'email' ? 'email' : 'text'}" id="${id}" name="${id}" value="${esc(pre)}"${need ? ' aria-required="true"' : ''}>`);
  }
}
const SCRIPT = (path) => `<script>
function took(el) { document.getElementById('PortalProfileFields.Resume_Loading').classList.remove('iCIMS_NoDisplay'); const name = el.files[0].name; later(() => { location.href = '${inside(path)}&resumeSubmitted=1&file=' + encodeURIComponent(name); }, 900); }
document.querySelectorAll('.dropdown-container').forEach((box) => {
  const id = box.dataset.id, drop = box.querySelector('.dropdown-drop'), search = box.querySelector('input'), list = box.querySelector('ul'), select = document.getElementById(id), face = box.querySelector('span');
  const show = () => { list.replaceChildren(); const parent = box.dataset.after && document.getElementById(box.dataset.after); if (parent && parent.value === '-1') { list.innerHTML = '<li>Please select a country</li>'; return; }
    later(() => { const typed = search.value.toLowerCase(), all = JSON.parse(box.dataset.list).filter((text) => text.toLowerCase().includes(typed)); list.replaceChildren(...all.map((text) => { const li = document.createElement('li'); li.className = 'dropdown-result'; li.setAttribute('role', 'option'); li.textContent = text; li.onclick = () => { select.innerHTML = '<option value="' + text + '">' + text + '</option>'; select.value = text; face.textContent = text; drop.style.display = 'none'; }; return li; })); }, 300); };
  box.querySelector('a').onclick = () => { const on = drop.style.display === 'none'; drop.style.display = on ? '' : 'none'; if (on) { search.value = ''; show(); } };
  let timer; search.oninput = () => { clearTimeout(timer); timer = setTimeout(show, 200); };
});</script>`;
function respond(url, shape, opts, state) {
  if (/hcaptcha/.test(url.hostname)) return '<body>Pick every bus</body>';
  const path = url.pathname.split('/').pop();
  if (url.searchParams.get('in_iframe') !== '1') return page('Dispatch Coordinator', `<h1>Harbor Co careers</h1><iframe id="icims_content_iframe" src="${inside('job')}" style="width:1000px;height:900px"></iframe>`, opts);
  const go = (to, more) => `location.href='${inside(to, more)}'`;
  if (path === 'job') return page('Job', `<h1>Dispatch Coordinator</h1><p>Plans routes.</p><a class="iCIMS_ApplyOnlineButton" href="#" data-person data-danger onclick="${go('login')};return false">Apply for this job online</a>`, opts);
  if (path === 'login') {
    if (url.searchParams.get('account')) return page('Login', `<h2>Create a login</h2><form onsubmit="return false"><label for="PersonProfileFields.FirstName">First Name</label><input id="PersonProfileFields.FirstName" name="PersonProfileFields.FirstName"><label for="PersonProfileFields.Password">Password</label><input type="password" id="PersonProfileFields.Password" name="PersonProfileFields.Password"><button type="button" data-person data-danger onclick="${go(shape.steps[0].path)}">Submit Profile</button></form>`, opts);
    const check = url.searchParams.get('check') ? `<iframe src="https://newassets.hcaptcha.com/captcha/v1/x/static/hcaptcha.html#frame=challenge" title="hCaptcha challenge" style="width:400px;height:500px"></iframe><button type="button" data-person data-danger onclick="${go('login', '&account=1')}">I did the check</button>` : `<button id="enterEmailSubmitButton" type="button" data-person data-danger onclick="${go('login', '&check=1')}">Next</button>`;
    return page('Login', `<h2>Enter Your Information</h2><form id="enterEmailForm" class="iCIMS_SignIn" onsubmit="return false"><label for="email">Email</label><input id="email" name="css_loginName" type="email">${shape.eu ? '<input type="checkbox" id="eu"><label for="eu">Are you a resident of the EU or UK?</label>' : ''}${check}</form>`, opts);
  }
  if (path === 'done') { state.sent++; return page('Done', '<h2>Harbor Co</h2><p>Thank you for applying. Your application was submitted successfully.</p><a href="#">Share this job</a>', opts); }
  const n = shape.steps.findIndex((each) => each.path === path), step = shape.steps[n], last = n === shape.steps.length - 1;
  if (url.searchParams.get('file')) { state.file = url.searchParams.get('file'); state.read = !!shape.parse; }
  let section = '', body = '';
  step.fields.forEach((field, i) => { if ((field.section || '') !== section) { section = field.section || ''; body += `<h3 class="iCIMS_SectionTitle">${esc(section || 'More')}</h3>`; } body += control(field, `${n}.${i}`, state, opts); });
  return page(step.title, `<h2 class="iCIMS_SubHeader">${esc(step.title)}</h2><form id="cp_form" onsubmit="return false">${body}<button type="button" data-next onclick="${last ? go('done') : go(shape.steps[n + 1].path)}">${last ? 'Submit' : n ? 'Submit' : 'Update Profile'}</button></form>${SCRIPT(path)}`, opts);
}
module.exports = { link, respond, frame: true, field: (shape, i) => { const [n, k] = i.split('.'); return shape.steps[n].fields[k]; }, pages: (shape) => shape.steps.length };
