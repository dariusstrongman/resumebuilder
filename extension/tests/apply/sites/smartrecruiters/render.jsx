// Rebuilds one page of a SmartRecruiters application: Angular-like oc-* boxes around spl-* web components with open shadow roots.
// From captures of the real pages: names, ids, data-test marks, the label put into a slot, the input that stands two shadow roots deep in a list,
// aria-checked on spl-radio (no real radio inside), the phone's value as JSON, the file input that is emptied after it was read.
// Guessed: how a list takes a press, the small forms for jobs and schools (names from public code), the delays.
import { shape, lists, held, ready } from '../../held.js';

const H = window.__form.hostile || {}, SLOW = H.slow || 0, store = window.__store ||= {};
window.touched = [];
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const odd = (text) => H.odd ? ' ' + text.replace(/ /, '\u00a0') + '  ' : text;
const at = (host) => +host.dataset.i;
const star = (host) => host.hasAttribute('required') ? '<span aria-hidden="true">*</span>' : '';
let uid = 0;
class Base extends HTMLElement {
  connectedCallback() { if (this.shadowRoot) return; this.attachShadow({ mode: 'open' }); this.uid = this.id || 'spl-form-element_' + ++uid; this.draw(); }
  words() { return `<label slot="label" for="${this.uid}" id="${this.uid}-label"><spl-typography-label><span>${esc(this.getAttribute('label') || '')}<slot name="label-content"></slot>${star(this)}</span></spl-typography-label></label>`; }
  tell(value) { this.dispatchEvent(new CustomEvent('spl-change', { detail: value, bubbles: true, composed: true })); }
}
class Input extends Base {
  draw() {
    const combo = this.getAttribute('ariarole') === 'combobox', kind = this.getAttribute('type') || 'text';
    this.shadowRoot.innerHTML = `<spl-internal-form-field>${this.words()}<div><input id="${this.uid}" type="${kind}" placeholder="${esc(this.getAttribute('placeholder') || '')}" aria-required="${this.hasAttribute('required')}" aria-invalid="false"${combo ? ' role="combobox" aria-expanded="false" aria-autocomplete="list" autocomplete="off"' : ''}></div></spl-internal-form-field>`;
    this.input = this.shadowRoot.querySelector('input');
    this.input.value = this.getAttribute('value') || '';
    this.input.addEventListener('input', () => { if (!combo) this.tell(this.input.value); });
  }
}
class Area extends Base {
  draw() { this.shadowRoot.innerHTML = `${this.words()}<textarea id="${this.uid}" aria-required="${this.hasAttribute('required')}"></textarea>`; this.input = this.shadowRoot.querySelector('textarea'); this.input.value = this.getAttribute('value') || ''; this.input.addEventListener('input', () => this.tell(this.input.value)); }
}
class Auto extends Base {   // typed is not chosen: leaving the box puts back what was chosen
  draw() {
    this.shadowRoot.innerHTML = `<div><spl-internal-form-field><spl-dropdown><div slot="trigger"><spl-input ariarole="combobox" label="" ${this.hasAttribute('required') ? 'required' : ''} id="${this.uid}"><slot name="label-content" slot="label-content"></slot></spl-input></div><div slot="menu" id="menu-${this.uid}" role="listbox" style="display:none"></div></spl-dropdown></spl-internal-form-field></div>`;
    if (this.getAttribute('label')) this.shadowRoot.querySelector('spl-input').setAttribute('label', this.getAttribute('label'));
    this.menu = this.shadowRoot.querySelector('[role="listbox"]');
    this.input = this.shadowRoot.querySelector('spl-input').input;
    this.many = this.tagName === 'SPL-MULTISELECT-AUTOCOMPLETE';
    this.chosen = this.getAttribute('chosen') || '';
    if (!this.many) this.input.value = this.chosen;
    let timer;
    const show = (typed) => { clearTimeout(timer); this.menu.innerHTML = '<span role="status">Loading...</span>'; this.open(true); timer = setTimeout(async () => { const list = this.search(typed); this.menu.innerHTML = ''; for (const [value, text] of list) { const row = document.createElement('spl-select-option'); row.setAttribute('value', value); row.textContent = ` ${text} `; row.addEventListener('mousedown', (event) => event.preventDefault()); row.addEventListener('click', () => this.pick(value, text)); this.menu.append(row); } }, this.hasAttribute('remote') ? 300 + SLOW : 40 + SLOW / 3); };
    this.input.addEventListener('click', () => { if (!this.hasAttribute('remote')) show(''); });
    this.input.addEventListener('input', () => { if (this.hasAttribute('remote') && this.input.value.length < 3) return this.open(false); show(this.input.value); });
    this.input.addEventListener('blur', () => { this.open(false); if (!this.many) this.input.value = this.chosen; else this.input.value = ''; });
  }
  open(on) { this.menu.style.display = on ? '' : 'none'; this.input.setAttribute('aria-expanded', String(on)); }
  pick(value, text) {
    this.open(false);
    if (this.many) { const now = (this.getAttribute('value') || '').split(',').filter(Boolean); const next = now.includes(value) ? now.filter((each) => each !== value) : [...now, value]; this.setAttribute('value', next.join(',')); this.input.value = ''; return this.tell(next); }
    this.chosen = this.input.value = text; this.tell(text);
  }
}
class Phone extends Base {
  draw() {
    this.at = H.country || ['US', '+1'];
    this.shadowRoot.innerHTML = `<label>${esc(this.getAttribute('label'))}${star(this)}</label><div role="group"><spl-select><button type="button">${this.at.join(' ')}</button></spl-select><input type="search" aria-label="Search by country/region or code"><spl-input type="tel" label="" id="${this.uid}" value="${esc(this.dataset.typed || '')}"></spl-input></div>`;
    this.input = this.shadowRoot.querySelector('spl-input').input;
    const keep = () => { const raw = this.input.value.replace(/[^\d+]/g, ''); if (/^\+1/.test(raw)) this.at = ['US', '+1']; const number = !raw ? '' : raw.startsWith('+') ? raw : this.at[1] + raw.replace(/^0/, ''); this.setAttribute('value', JSON.stringify(number ? { country: this.at[0], number } : { country: this.at[0] })); this.dataset.typed = this.input.value; return number; };
    keep();
    this.input.addEventListener('input', () => this.tell(keep()));
  }
}
class Check extends Base { draw() { this.shadowRoot.innerHTML = `<div><input type="checkbox" id="${this.uid}" aria-required="${this.hasAttribute('required')}"><label for="${this.uid}">${esc(this.getAttribute('label') || '')}<slot name="label-content"></slot></label></div>`; this.input = this.shadowRoot.querySelector('input'); this.input.checked = this.hasAttribute('on'); this.input.addEventListener('change', () => this.tell(this.input.checked)); } }
class Group extends Base {
  draw() {
    this.shadowRoot.innerHTML = `${this.words()}<div role="radiogroup"><slot></slot></div>`;
    let lost = H.lose ? 1 : 0;
    this.addEventListener('click', (event) => { const radio = event.target.closest('spl-radio'); if (!radio || lost-- > 0) return; this.querySelectorAll('spl-radio').forEach((each) => each.setAttribute('aria-checked', String(each === radio))); this.tell(radio.getAttribute('label')); });
  }
}
class Drop extends Base {
  draw() {
    this.shadowRoot.innerHTML = `<div class="c-spl-dropzone-wrapper"><label>Choose a file</label><input type="file" id="file-input" accept=".pdf,.doc,.docx" style="opacity:0;width:1px;height:1px"></div><ul class="c-spl-file-list"></ul>`;
    const input = this.shadowRoot.querySelector('input'), list = (name) => { this.shadowRoot.querySelector('ul').innerHTML = `<li><span class="c-spl-file-list-item-name">${esc(name)}</span></li>`; this.setAttribute('files', JSON.stringify([{ fileName: name, fileId: '1' }])); };
    if (this.dataset.name) list(this.dataset.name);
    input.addEventListener('change', () => { const file = input.files[0]; if (!file) return; input.value = ''; if (this.dataset.test === 'apply-with-resume-container') return window.touched.push('easy apply'); setTimeout(() => { list(file.name); this.tell(file.name); }, 250 + SLOW); });
  }
}
class Press extends Base { draw() { this.shadowRoot.innerHTML = '<button type="button"><slot></slot></button>'; } }
for (const [name, kind] of Object.entries({ 'spl-input': Input, 'spl-number-field': class extends Input {}, 'spl-textarea': Area, 'spl-autocomplete': Auto, 'spl-multiselect-autocomplete': class extends Auto {}, 'spl-phone-field': Phone, 'spl-checkbox': Check, 'spl-radio-group': Group, 'spl-dropzone': Drop, 'spl-button': Press, 'spl-select-option': class extends HTMLElement {}, 'spl-radio': class extends HTMLElement {} })) customElements.define(name, kind);

const root = document.getElementById('root'), F = shape.fields;
const put = (i, value) => { store[i] = value; };
const button = (test, text) => `<oc-button data-test="${test}"><spl-button><span>${text}</span></spl-button></oc-button>`;
const need = (field) => field.required ? ' required' : '', mark = (field) => field.required ? '<span data-test="section-required-mark">*</span>' : '';
const slot = (field) => `<span slot="label-content">\n  ${esc(odd(field.label))}\n </span>`;
const input = (field, i, more = '') => `<oc-input><spl-input data-i="${i}" id="${field.name}" type="${field.kind === 'email' ? 'email' : 'text'}" label="${esc(odd(field.label))}"${need(field)} value="${esc(store[i] || '')}" ${more}></spl-input></oc-input>`;
const PLACES = lists.leverCity;

function card(entry, kind) { const el = document.createElement(`oc-${kind}-entry`); el.innerHTML = `<div><b>${esc(entry.title || entry.school)}</b><div>${esc([entry.company || entry.degree, entry.start, entry.end || (entry.current ? 'Present' : '')].filter(Boolean).join(' '))}</div></div>`; return el; }
function history(section, i, kind) {
  const jobs = kind === 'experience', parts = jobs ? { title: 'job-title-autocomplete', company: 'company-autocomplete' } : { school: 'institution-autocomplete', field: 'education-major', degree: 'education-degree' };
  const list = section.querySelector('.list'), draw = () => { list.replaceChildren(...(store[i] || []).map((entry) => card(entry, kind))); };
  draw();
  section.querySelector(`[data-test="add-${kind}"]`).addEventListener('click', () => {
    if (section.querySelector(`oc-${kind}-edit-form`)) return;
    const form = document.createElement(`oc-${kind}-edit-form`);
    form.innerHTML = Object.entries(parts).map(([part, test], n) => `<oc-input data-test="${test}"><spl-input data-part="${part}" label="${part}"${n ? '' : ' required'}></spl-input></oc-input>`).join('') + `<oc-checkbox data-test="${kind}-current"><spl-checkbox data-part="current" label="I currently ${jobs ? 'work here' : 'attend'}"></spl-checkbox></oc-checkbox>` +
      ['from', 'to'].map((name) => `<oc-input data-test="${kind}-date-${name}"><spl-input data-part="${name === 'from' ? 'start' : 'end'}" label="${name}" placeholder="MM/YYYY"></spl-input></oc-input>`).join('') + button(kind + '-cancel', 'Cancel') + button(kind + '-save', 'Save');
    setTimeout(() => { section.append(form);
      form.querySelector(`[data-test="${kind}-cancel"]`).addEventListener('click', () => form.remove());
      form.querySelector(`[data-test="${kind}-save"]`).addEventListener('click', () => {
        const entry = Object.fromEntries([...form.querySelectorAll('[data-part]')].map((el) => [el.dataset.part, el.dataset.part === 'current' ? el.input.checked : el.input.value]));
        const bad = !(entry.title || entry.school) || ['start', 'end'].some((part) => entry[part] && !/^(0[1-9]|1[0-2])\/\d{4}$/.test(entry[part])) || (H.strict && !entry.start);
        if (bad) return;
        store[i] = [entry, ...(store[i] || [])]; form.remove(); draw();   // new ones go on top
      }); }, 60 + SLOW / 3);
  });
}
function profile() {
  const by = (name) => F.findIndex((field) => field.name === name), f = (name) => F[by(name)];
  const consents = F.map((field, i) => [field, i]).filter(([field]) => field.kind === 'consent');
  root.innerHTML = `<oc-app-root><oc-oneclick-form-root><main><oc-oneclick-form>
    <oc-apply-with-resume><h2>Easy Apply</h2><spl-dropzone data-test="apply-with-resume-container"></spl-dropzone></oc-apply-with-resume><oc-external-providers><button type="button">Apply With Indeed</button></oc-external-providers>
    <oc-personal-information><div data-test="personal-information"><spl-typography-title data-test="section-title"> Personal information </spl-typography-title>
    ${shape.avatar ? '<oc-avatar><button type="button" data-test="avatar-browse">Upload</button><input type="file" accept=".jpg,.png" aria-label="Upload profile image"></oc-avatar>' : ''}
    ${['first-name-input', 'last-name-input', 'email-input', 'confirm-email-input'].map((name) => input(f(name), by(name))).join('')}
    <oc-location-autocomplete><spl-autocomplete remote minquerylength="3" data-test="location-autocomplete" data-i="${by('location')}" label="${H.postal ? 'Postal code / zip code' : 'City'}"${need(f('location'))} chosen="${esc(store[by('location')] || '')}"></spl-autocomplete></oc-location-autocomplete>
    <oc-phone-number><spl-phone-field data-i="${by('phone')}" label="Phone number"${need(f('phone'))} data-typed="${esc(store.typed || '')}"></spl-phone-field></oc-phone-number></div></oc-personal-information>
    ${[['experience', 'Experience'], ['education', 'Education']].map(([kind, title]) => `<oc-${kind}><div data-test="${kind}"><spl-typography-title data-test="section-title"> ${title} </spl-typography-title>${mark(f(kind))}${button('add-' + kind, 'Add')}<div class="list"></div></div></oc-${kind}>`).join('')}
    <oc-web>${['linkedin-input', 'facebook-input', 'twitter-input', 'website-input'].map((name) => input(f(name), by(name))).join('')}</oc-web>
    <oc-resume-upload><div><spl-typography-title data-test="section-title"> Resume </spl-typography-title>${mark(f('resume'))}<spl-dropzone data-test="resume-upload" data-i="${by('resume')}" data-name="${esc(store[by('resume')] || '')}"></spl-dropzone></div></oc-resume-upload>
    <oc-hiring-manager-message><oc-textarea><spl-textarea data-i="${by('hiring-manager-message-input')}" id="hiring-manager-message-input" label="Let the company know about your interest working there"></spl-textarea></oc-textarea></oc-hiring-manager-message>
    ${agree(consents)}</oc-oneclick-form></main><footer data-test="footer">${shape.last ? button('footer-submit', 'Submit') : button('footer-next', 'Next')}</footer></oc-oneclick-form-root></oc-app-root>`;
  history(root.querySelector('oc-experience'), by('experience'), 'experience');
  history(root.querySelector('oc-education'), by('education'), 'education');
  root.querySelector('[data-test="resume-upload"]').addEventListener('spl-change', () => setTimeout(() => {   // the page reads the file and writes what it thinks it found
    if (!H.parse) return;
    window.pageWrites(by('first-name-input'), 'Dispatch'); window.pageWrites(by('last-name-input'), 'Coordinator'); window.pageWrites(by('confirm-email-input'), ''); window.pageWrites(by('location'), '');
    store[by('experience')] = [{ title: 'Fern Movers', company: 'Dispatch Coordinator', start: '', end: '', page: true }]; root.querySelector('oc-experience .list').replaceChildren(card(store[by('experience')][0], 'experience'));
  }, 500));
}
const agree = (list) => list.length ? `<oc-consent>${list.length > 1 ? '<oc-checkbox><spl-checkbox><div slot="label-content">Select all</div></spl-checkbox></oc-checkbox>' : ''}${list.map(([field, i]) => `<oc-checkbox data-test="consent-box"><spl-checkbox data-i="${i}"${need(field)}${store[i] ? ' on' : ''}><div slot="label-content"><span>${esc(field.label)}</span></div></spl-checkbox></oc-checkbox>`).join('')}</oc-consent>` : '';

const values = (field) => (field.options || []).map((text, n) => [`o${n}`, text]);
const shows = (field) => !field.when || String(store[F.findIndex((each) => each.name === field.when[0])] || '').split('; ').some((each) => field.when[1].includes(each));
function questions() {
  root.innerHTML = `<oc-app-root><oc-oneclick-form-root><main><sr-screening-questions-form></sr-screening-questions-form>${agree(F.map((field, i) => [field, i]).filter(([field]) => field.kind === 'consent'))}</main><footer data-test="footer">${button('footer-back', 'Back')}${button('footer-submit', 'Submit')}</footer></oc-oneclick-form-root></oc-app-root>`;
  const inner = root.querySelector('sr-screening-questions-form').attachShadow({ mode: 'open' });
  const one = (field, i) => {
    const id = 'question_' + field.name, name = `data-i="${i}" id="${id}" name="${id}"`;
    if (field.kind === 'input') return `<sr-question-field-text><spl-input ${name}${need(field)} value="${esc(store[i] || '')}">${slot(field)}</spl-input></sr-question-field-text>`;
    if (field.kind === 'number') return `<sr-question-field-currency><spl-number-field type="number" ${name}${need(field)} value="${esc(store[i] || '')}">${slot(field)}</spl-number-field> USD</sr-question-field-currency>`;
    if (field.kind === 'textarea') return `<sr-question-field-textarea><spl-textarea ${name}${need(field)} value="${esc(store[i] || '')}">${slot(field)}</spl-textarea></sr-question-field-textarea>`;
    if (field.kind === 'radio') return `<sr-question-field-radio><spl-radio-group data-i="${i}"${need(field)}>${slot(field)}${values(field).map(([v, t]) => `<spl-radio role="radio" value="${v}" label="${esc(t)}" aria-checked="${store[i] === t}">${esc(t)}</spl-radio>`).join('')}</spl-radio-group></sr-question-field-radio>`;
    if (field.kind === 'checkbox') return `<sr-question-field-checkbox><spl-checkbox name="${id}" data-i="${i}"${need(field)}${store[i] ? ' on' : ''}>${slot(field)}</spl-checkbox></sr-question-field-checkbox>`;
    if (field.kind === 'files') return `<sr-question-field-files><spl-typography-title>${esc(field.label)}</spl-typography-title><spl-dropzone></spl-dropzone></sr-question-field-files>`;
    if (field.kind === 'languages' || field.kind === 'work_shifts') return `<sr-question-field-${field.kind.replace('_', '')}><spl-autocomplete id="${id}-0-day"${need(field)}>${slot(field)}</spl-autocomplete></sr-question-field-${field.kind.replace('_', '')}>`;
    const tag = field.kind === 'multi' ? 'spl-multiselect-autocomplete' : 'spl-autocomplete';
    const picked = field.kind === 'multi' ? `value="${String(store[i] || '').split('; ').map((text) => values(field).find(([, t]) => t === text)?.[0]).filter(Boolean).join(',')}"` : `chosen="${esc(store[i] || '')}"`;
    return `<${tag} data-i="${i}" ${field.part ? `aria-label="Select ${esc(field.label)}"` : name}${need(field)} ${picked}>${slot(field)}</${tag}>`;
  };
  const draw = () => {
    inner.innerHTML = '<main></main>';
    F.forEach((field, i) => {
      if (field.kind === 'consent' || !shows(field)) return;
      const first = field.name.split('.')[0], last = inner.querySelector('main').lastElementChild;
      const kind = field.part ? 'eeo' : 'select', body = one(field, i), wrapped = /^<sr-/.test(body) ? body : `<sr-question-field-${kind}>${body}</sr-question-field-${kind}>`;
      if (field.part && last?.dataset.q === first) last.firstElementChild.insertAdjacentHTML('beforeend', body);
      else inner.querySelector('main').insertAdjacentHTML('beforeend', `<div data-test="question-container" data-q="${first}">${wrapped}</div>`);
    });
    inner.querySelectorAll('spl-autocomplete,spl-multiselect-autocomplete').forEach((el) => { el.search = (typed) => values(F[at(el)] || {}).filter(([, text]) => text.toLowerCase().includes(typed.toLowerCase())); });
  };
  draw();
  inner.addEventListener('spl-change', (event) => {
    const host = event.composedPath().find((el) => el.dataset?.i), i = host && +host.dataset.i;
    if (i === undefined || i === null) return;
    const field = F[i], before = F.map(shows).join();
    put(i, field.kind === 'multi' ? event.detail.map((id) => values(field).find(([v]) => v === id)[1]).join('; ') : field.kind === 'checkbox' ? (event.detail ? 'Confirmed' : '') : event.detail);
    if (F.map(shows).join() !== before) setTimeout(() => { const now = inner.querySelector('main').cloneNode(false); void now; draw(); }, 120);
  });
  return draw;
}
let again;
function page() {
  again = shape.page === 'profile' ? (profile(), profile) : questions();
  root.querySelectorAll('spl-autocomplete[remote]').forEach((el) => { el.search = (typed) => [...PLACES.filter((name) => name.toLowerCase().includes(typed.toLowerCase())).map((name) => [name, name]), ['other', 'My city is not in the list']]; });
}
root.addEventListener('spl-change', (event) => {
  const host = event.composedPath().find((el) => el.dataset?.i); if (!host || shape.page !== 'profile' && F[at(host)].kind !== 'consent') return;
  const i = at(host); put(i, F[i].kind === 'consent' ? (event.detail ? 'yes' : '') : event.detail); if (F[i].kind === 'phone') store.typed = host.dataset.typed;
});
root.addEventListener('click', (event) => {
  if (!event.composedPath().some((el) => el.dataset?.test === 'footer-submit')) return;
  window.sent++;
  const how = window.__outcome || 'sent';
  setTimeout(() => {
    if (how === 'sent') { window.history.pushState(null, '', location.pathname.replace(/\/screening$/, '') + '/success'); root.innerHTML = '<oc-app-root><oc-success-page><div data-test="success-page"><div data-test="success-page-confirmation">Application submitted!</div></div></oc-success-page></oc-app-root>'; }
    if (how === 'fix') root.querySelector('main').insertAdjacentHTML('afterbegin', '<oc-validation-summary><ul><li>Please make sure that you answered all questions marked as required.</li></ul></oc-validation-summary>');
    if (how === 'check') document.body.insertAdjacentHTML('beforeend', '<iframe title="DataDome CAPTCHA" src="https://geo.captcha-delivery.com/captcha/?x" width="400" height="500"></iframe>');
    if (how === 'blank') root.innerHTML = '<oc-app-root></oc-app-root>';
  }, 200);
});
window.pageWrites = (i, value) => { put(i, value); const host = [...root.querySelectorAll(`[data-i="${i}"]`), ...(root.querySelector('sr-screening-questions-form')?.shadowRoot?.querySelectorAll(`[data-i="${i}"]`) || [])][0]; if (!host?.input) return; host.input.value = value; if ('chosen' in host) host.chosen = value; };
window.redraw = () => { if (shape.page === 'profile') page(); else again(); };
F.forEach((field, i) => { held[i] = () => field.when && !shows(field) ? '' : Array.isArray(store[i]) ? (store[i].length ? JSON.stringify(store[i]) : '') : store[i] || ''; });
setTimeout(() => { page(); ready(); }, H.late || 0);
