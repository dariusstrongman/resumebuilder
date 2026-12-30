// SuccessFactors' candidate pages, rebuilt from atsfill's notes on live employers (not copied): sign-in, sign-up with a code, the application, Quick Apply, thanks.
const { esc, page, options, label } = require('../../second-row/html.cjs');
const HOST = 'https://career4.successfactors.com', link = `${HOST}/career?career_ns=job_listing&company=harborco&navBarLevel=JOB_SEARCH&rcm_site_locale=en_US&career_job_req_id=4711`;
function control(field, i, shape, opts, state, n) {
  const text = label(field, opts), num = 60 + n * 7, star = field.req ? '<span class="requiredField">*</span>&nbsp;' : '', who = state.who || {};
  const wrap = (read, inner, to = num + ':_txtFld', cls = '') => `<div class="RCMFormField rcmFormElement ${cls}" data-i="${i}" data-read="${read}"><label for="${to}" class="rcmFormFieldLabel">${star}${esc(text)}</label>${inner}</div>`;
  const pre = field.account ? who[field.account] || '' : shape.holds?.[field.label] || '';
  switch (field.kind) {
    case 'attach': { const has = pre; return `<div class="RCMFormField rcmFormElement attachmentField" data-i="${i}" data-read="file" data-file="${esc(has)}"><label for="" class="rcmFormFieldLabel">${star}${esc(text)}</label><div class="attachmentComponentInput"><div class="attachmentLabel ${has ? '' : 'displayNone'}"><span id="${num}:_attachDownloadLabelLink">${esc(has)}</span></div><div class="attachActions"><span role="button" class="removeAttachments ${has ? '' : 'displayNone'}" data-danger>Delete</span><span role="button" id="${num}:_attachIcon" class="addAttachments ${has ? 'displayNone' : ''}" onclick="sources(this)">Upload</span></div></div></div>`; }
    case 'pick': return wrap('', `<span class="sfCascadingPicklist"><div class="paginatedPicklistContainer"><input aria-label="${esc(text)}" type="text" placeholder="No Selection" aria-owns="${num + 1}:_listSelect" role="combobox" class="rcmpaginatedselectinput" id="${num}:_input" value="${esc(pre)}"${field.req ? ' aria-required="true"' : ''}><button aria-label="${esc(text)}" type="button" id="${num}:_selectButton" class="rcmpaginatedselectbutton"${field.after ? ' disabled data-after="1"' : ''}${field.name === 'c' ? ' data-parent="1"' : ''} data-list="${esc(JSON.stringify(field.options))}" onclick="toggle(this)"></button></div></span>`, num + ':_input');
    case 'radio': return `<div class="RCMFormField rcmFormElement" data-i="${i}" data-read="choice"><label class="rcmFormFieldLabel">${star}${esc(text)}</label>${field.options.map((each, k) => `<input type="radio" id="${num}:_item_${k}" name="r${n}" value="${k}" data-t="${esc(each)}"><label for="${num}:_item_${k}">${esc(each)}</label>`).join('')}</div>`;
    case 'select': return wrap('select', `<select id="${num}:">${options(field.options, ['No Selection', ''])}</select>`, num + ':');
    case 'check': return wrap('choice', `<input type="checkbox" id="${num}:" data-t="Yes">`, num + ':');
    case 'area': return wrap('', `<textarea name="${field.name || ''}" id="${num}:_txtFld" maxlength="500"></textarea>`);
    default: return wrap('', `<input data-testid="sfTextField" name="${esc(field.name || 'cust_' + n)}" id="${num}:_txtFld" value="${esc(pre)}" class="fd-input" type="text" maxlength="1024">`);
  }
}
const SCRIPT = `<script>
function toggle(button) { const input = button.previousElementSibling, id = input.getAttribute('aria-owns'), open = document.getElementById(id); if (open) { open.remove(); return; }
  document.querySelectorAll('ul[role=listbox]').forEach((each) => each.remove());
  const ul = document.createElement('ul'); ul.id = id; ul.setAttribute('role', 'listbox'); button.parentElement.append(ul);
  later(() => { for (const text of [input.placeholder, ...JSON.parse(button.dataset.list)]) { const li = document.createElement('li'), a = document.createElement('a'); li.setAttribute('role', 'option'); a.title = a.textContent = text; a.onclick = () => { const now = button.previousElementSibling; now.value = text === now.placeholder ? '' : text; ul.remove(); if (button.dataset.parent) later(() => document.querySelectorAll('[data-after]').forEach((each) => { each.disabled = now.value !== 'United States'; each.previousElementSibling.value = ''; }), 400); now.dispatchEvent(new Event('change', { bubbles: true })); }; li.append(a); ul.append(li); } }, 250); }
function sources(plus) { const box = plus.closest('[data-i]'), out = document.createElement('div'); out.setAttribute('role', 'dialog'); out.innerHTML = '<span>Upload from Device</span><input type="file" class="fileUpload">'; document.body.append(out);
  out.querySelector('input').onchange = (e) => { const name = e.target.files[0].name; out.remove(); later(() => { box.dataset.file = name; box.querySelector('[id$=_attachDownloadLabelLink]').textContent = name; box.querySelector('.attachmentLabel').classList.remove('displayNone'); plus.classList.add('displayNone'); }, 700); }; }
let rows = {}; function addRow(button) { const kind = button.dataset.kind, n = rows[kind] = (rows[kind] ?? -1) + 1; const holder = document.createElement('div'); holder.innerHTML = document.getElementById('t-' + kind).innerHTML.replaceAll('ROW', n).replace(/(\\d+):/g, (_, x) => (+x + 1000 * (n + 1)) + ':'); later(() => button.before(holder), 200); }
</script>`;
function sections(shape, opts, state) {
  const parts = [];
  shape.fields.forEach((field, i) => { let last = parts.at(-1); if (last?.name !== field.section) parts.push(last = { name: field.section, list: [] }); last.list.push([field, i]); });
  return parts.map(({ name, list }, k) => {
    const adds = shape.adds && list[0][0].row !== undefined;
    const inner = list.map(([field, i]) => control(field, adds ? `${i}@ROW` : String(i), shape, opts, state, i)).join('');
    return `<div class="rcmFormSection"><h2>${esc(name)}</h2><div class="sectionContent ${shape.quick ? '' : 'collapsed'}">${adds ? `<template id="t-${k}">${inner}</template><span role="button" class="rcmAddEntry" data-kind="${k}" onclick="addRow(this)">Add</span>` : inner}</div></div>`;
  }).join('');
}
function respond(url, shape, opts, state) {
  const go = (to) => `location.href='${HOST}${to}'`;
  if (/done/.test(url.search)) { state.sent++; return page('Career Opportunities', '<h1>Career Opportunities</h1><p>Your application has been sent.</p><a href="#">Return to the job search</a>', opts); }
  if (shape.quick) return page('Career Opportunities: Quick Apply', `<h2>Quick Apply</h2><form onsubmit="return false">${sections(shape, opts, state)}<div class="RCMFormField"><label class="rcmFormFieldLabel" for="fbqa_email">Email<span class="requiredField">*</span></label><input type="text" id="fbqa_email" name="fbqa_email"></div><div class="RCMFormField"><label class="rcmFormFieldLabel" for="fbqa_pwd">Choose Password</label><input type="password" id="fbqa_pwd"></div><button type="button" id="fbqa_apply" data-next onclick="${go('/portalcareer?done=1')}">Apply</button></form>${SCRIPT}`, opts);
  if (url.searchParams.get('in')) state.in = true;
  if (!state.in) {
    if (url.searchParams.get('code')) return page('Verify Email Address', `<h2>Verify Email Address</h2><div id="otpContainer"><label for="passcode">Passcode</label><input id="passcode"><button data-person data-danger onclick="${go('/portalcareer?in=1')}">Continue</button></div>`, opts);
    return page('Career Opportunities: Sign In', `<h2>Already have an account?</h2><label for="username">Email Address:*</label><input id="username" name="username"><label for="password">Password:*</label><input type="password" id="password"><button data-person data-danger onclick="${go(shape.code ? '/career?company=harborco&career_ns=job_application&code=1' : '/portalcareer?in=1')}">Sign In</button>`, opts);
  }
  return page('Career Opportunities: Dispatch Coordinator (4711)', `<a role="button" id="30:_expandAllSections" onclick="document.querySelectorAll('.collapsed').forEach((each) => each.classList.remove('collapsed'))">Expand all sections</a><form onsubmit="return false">${sections(shape, opts, state)}</form><span role="button" id="165:_saveBtn" data-danger>Save</span><span role="button" id="165:_submitBtn" data-next onclick="${go('/portalcareer?done=1')}">Apply</span>${SCRIPT}`, opts);
}
module.exports = { link, respond, field: (shape, i) => { const [k, row] = i.split('@'); return { ...shape.fields[k], ...(row ? { row: +row } : {}) }; }, pages: () => 1 };
