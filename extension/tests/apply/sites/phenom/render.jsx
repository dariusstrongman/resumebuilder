// Rebuilds Phenom's apply wizard from a shape: React, one step in the page at a time, every value held by the page's own code.
// Fields, ids, labels, options and steps come from each employer's public form configuration (see hourly/REPORT.md). How each control
// behaves (country fields a moment later, react-datepicker, typeahead that only counts a pick) follows the notes of atsfill (MIT, see THIRD-PARTY.md).
import { useEffect, useReducer, useState, useRef } from 'react';
import { createRoot } from 'react-dom/client';

const { shape, lists, parsed, hostile = {} } = window.__form;
const number = +shape.url.match(/(\d\d)EXTERNAL/)[1];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const values = {}, entries = {}, wrote = {}, byPerson = {};
window.sent = 0; window.wrote = wrote; window.byPerson = byPerson;
let bump = () => {}, stepAt = 0, resume = '', busy = false, redraw = 0;
const usa = (field) => field.options.find((option) => /^United States( of America)?$/.test(option));
const fieldsOf = (page) => page.fields.flatMap((field) => field.kind !== 'group' ? [field] : (entries[field.id] ||= [{}]).flatMap((_, i) => field.entry.map((each) => ({ ...each, id: `${field.id}[${i}].${each.id}` }))));
const shown = (field) => !field.id.startsWith('cntryFields.') || values.country && values.country === values.__loaded;
const page = () => shape.pages[stepAt];
const set = (id, value) => { values[id] = value; bump(); };
const pageWrites = (id, value) => { if (value === undefined) return; values[id] = value; wrote[id] = value; };

for (const each of shape.pages.flatMap((one) => one.fields)) if (each.id === 'country' && number % 2) { values.country = values.__loaded = usa(each); wrote.country = values.country; }
if (hostile.extra) shape.pages[0].fields.push({ id: 'extra.nickname', kind: 'text', label: 'What do your friends call you?', required: true }, { id: 'extra.email2', kind: 'text', label: 'Email of your last supervisor', required: true }, { id: 'extra.phone2', kind: 'text', label: 'Phone Number', required: true, section: 'Emergency contact' });
if (hostile.labels) for (const one of shape.pages) for (const field of one.fields) if (field.kind !== 'group') field.label = field.label.replace(/^(First Name|Last Name|City|Email|Email Address|Phone Number|Postal Code)$/, '  $1 \u00a0');

function Label({ field, ...more }) { return <label className="control-label" htmlFor={field.id} {...more}>{field.label}{field.required ? <span className="required">*</span> : null}</label>; }
function Late({ field, children }) { const [there, show] = useState(!field.late); useEffect(() => { if (!there) { const timer = setTimeout(() => show(true), hostile.slow ? 1600 : 450); return () => clearTimeout(timer); } }, []); return children(there); }

function Picker({ field }) {
  const [open, show] = useState(false), [year, turn] = useState(2026), [first, page_] = useState(2017), [month, go] = useState(11);
  useEffect(() => { if (!open) return; const out = (event) => { if (!event.target.closest?.('.react-datepicker')) show(false); }; document.addEventListener('mousedown', out); return () => document.removeEventListener('mousedown', out); }, [open]);
  const lists_ = number % 3 !== 0;   // two renderings seen: the years in a list, or a year with arrows
  const choose = (text) => { set(field.id, text); show(false); };
  const arrows = (by, step) => <><button type="button" className="react-datepicker__navigation react-datepicker__navigation--previous" onClick={() => by(-step)}>Previous Year</button><button type="button" className="react-datepicker__navigation react-datepicker__navigation--next" onClick={() => by(step)}>Next Year</button></>;
  const years = (name, from) => <select className={name} value={year} onChange={(event) => turn(+event.target.value)}>{Array.from({ length: 2030 - from }, (_, i) => <option key={i} value={from + i}>{from + i}</option>)}</select>;
  const two = (n) => String(n).padStart(2, '0');
  return <><div className="react-datepicker-wrapper"><div className="react-datepicker__input-container"><input id={field.id} type="text" className="form-control" autoComplete="off" placeholder={{ month: 'MM/YYYY', year: 'YYYY', day: 'MM/DD/YYYY' }[field.kind]} value={values[field.id] || ''} aria-required={field.required || undefined}
    onChange={() => {}} onClick={() => show(true)} /></div></div>
    {open ? <div className="react-datepicker-popper"><div className="react-datepicker">{
      field.kind === 'month' ? <><div className="react-datepicker__header">{lists_ ? years('range-select', 1980) : <><div className="react-datepicker-year-header">{year}</div>{arrows((by) => turn((now) => now + by), 1)}</>}</div><div className="react-datepicker__month react-datepicker__monthPicker">{MONTHS.map((name, i) => <div key={name} role="option" className={`react-datepicker__month-text react-datepicker__month-${i}`} aria-label={`Choose ${name} ${year}`} onClick={() => choose(`${two(i + 1)}/${year}`)}>{name.slice(0, 3)}</div>)}</div></>
        : field.kind === 'year' ? <>{arrows((by) => page_((now) => now + by), 12)}<div className="react-datepicker__year--container"><div className="react-datepicker__year-wrapper">{Array.from({ length: 12 }, (_, i) => <div key={i} className="react-datepicker__year-text" onClick={() => choose(String(first + i))}>{first + i}</div>)}</div></div></>
          : <><select className="react-datepicker__month-select" value={month} onChange={(event) => go(+event.target.value)}>{MONTHS.map((name, i) => <option key={name} value={i}>{name}</option>)}</select>{years('react-datepicker__year-select', 1980)}<div className="react-datepicker__month">{Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => <div key={i} role="option" className={`react-datepicker__day react-datepicker__day--0${two(i + 1)}`} onClick={() => choose(`${two(month + 1)}/${two(i + 1)}/${year}`)}>{i + 1}</div>)}</div></>
    }</div></div> : null}</>;
}

function Typeahead({ field }) {   // only a pick from the list counts. Text that was only typed is not an answer
  const [text, type] = useState(values[field.id] || ''), [menu, show] = useState([]), timer = useRef();
  useEffect(() => { type(values[field.id] || ''); }, [values[field.id]]);
  const all = /school/i.test(field.id) ? lists.school : /title/i.test(field.id) ? ['Registered Nurse', 'Registered Nurse Manager', 'Charge Nurse', 'Licensed Practical Nurse', 'Warehouse Clerk'] : ['Mount Alder Hospital', 'Mount Alder Hospital East', 'Fern Movers of Ohio', 'Bluebell Manor'];
  const look = (typed) => { type(typed); if (values[field.id]) { values[field.id] = ''; bump(); } clearTimeout(timer.current); show(typed ? ['Searching...'] : []); timer.current = setTimeout(() => show(typed ? all.filter((each) => each.toLowerCase().includes(typed.toLowerCase())) : []), hostile.slow ? 1200 : 350); };
  return <div className="rbt" tabIndex={-1}><input id={field.id} type="text" className="rbt-input-main form-control" data-attribute="typeAHead" role="combobox" autoComplete="off" placeholder="Please Select" value={text} aria-required={field.required || undefined} onChange={(event) => look(event.target.value)} onClick={() => look(text)} />
    {menu.length ? <div className="rbt-menu dropdown-menu show" id={field.id} role="listbox">{menu.map((each) => each === 'Searching...' ? <a key={each} className="dropdown-item disabled" role="option">{each}</a> : <a key={each} href="#" className="dropdown-item" role="option" onClick={(event) => { event.preventDefault(); values[field.id] = each; type(each); show([]); bump(); }}>{each}</a>)}</div> : null}</div>;
}

function Field({ field }) {
  const { id, kind, options, required } = field, value = values[id];
  if (kind === 'radio') return <fieldset className="form-group field" id={id + '-set'}><legend>{field.label}{required ? <span className="required">*</span> : null}</legend>{options.map((option, i) => <label key={option} className="radio-inline"><input type="radio" name={id} id={`${id}_${i}`} value={option} required={required} checked={value === option} onChange={() => set(id, option)} /><span>{option}</span></label>)}</fieldset>;
  if (kind === 'checkboxes') return <div className="form-group field"><label className="control-label">{field.label}{required ? <span className="required">*</span> : null}</label><div className="checkboxes" id={id}>{options.map((option, i) => <label key={option}><input type="checkbox" id={`${id}_${i}`} checked={(value || []).includes(option)} onChange={(event) => set(id, options.filter((each) => each === option ? event.target.checked : (value || []).includes(each)))} /><span>{option}</span></label>)}</div></div>;
  if (kind === 'checkbox') return <div className="form-group field"><div className="checkbox"><label><input type="checkbox" id={id} required={required} checked={!!value} onChange={(event) => set(id, event.target.checked)} /><span>{field.label}</span></label></div></div>;
  if (kind === 'select') return <Late field={field}>{(there) => <div className="form-group field"><Label field={field} /><select id={id} className="form-control" required={required} value={value || ''} onChange={(event) => {
    if (id !== 'country') return set(id, event.target.value);
    values.country = event.target.value; bump();   // the country's own fields come a moment later and start empty
    setTimeout(() => { for (const key of Object.keys(values)) if (key.startsWith('cntryFields.')) delete values[key]; values.__loaded = values.country; bump(); }, hostile.slow ? 1800 : 500);
  }}><option value="">Please Select</option>{there ? options.map((option, i) => <option key={i} value={option}>{option}</option>) : null}</select></div>}</Late>;
  if (/^(month|year|day)$/.test(kind)) return <div className="form-group field"><Label field={field} /><Picker field={field} /></div>;
  if (kind === 'typeahead') return <div className="form-group field"><Label field={field} /><Typeahead field={field} /></div>;
  const props = { id, className: 'form-control', required, value: value || '', maxLength: field.maxLength, onChange: (event) => set(id, event.target.value) };
  return <div className="form-group field"><Label field={field} />{kind === 'textarea' ? <textarea {...props} /> : <input type={kind === 'nativedate' ? 'date' : 'text'} autoComplete={/phoneNumber$/.test(id) ? 'tel-national' : undefined} {...props} />}</div>;
}
function Group({ field }) {
  const all = entries[field.id] ||= [{}];
  return <div className="form-group field field-array" id={field.id}><h3>{field.label}</h3>{all.map((_, i) => <div key={i} className="array-item" data-entry={`${field.id}[${i}]`}>{field.entry.map((each) => <Field key={each.id} field={{ ...each, id: `${field.id}[${i}].${each.id}` }} />)}</div>)}<button type="button" className="btn btn-add" onClick={() => { all.push({}); bump(); }}>Add another</button></div>;
}
const section = (field, i, all) => field.section && field.section !== all[i - 1]?.section ? <h4>{field.section}</h4> : null;

function read(file) {   // the page's own resume reader: writes what it thinks it found, some of it wrong
  busy = true; resume = ''; bump();
  setTimeout(() => {
    resume = file.name; busy = false;
    const ids = shape.pages.flatMap((one) => one.fields).map((field) => field.id), has = (id) => ids.includes(id) ? id : 'cntryFields.' + id;
    if (parsed) {
      pageWrites(has('firstName'), parsed.first); pageWrites(has('lastName'), parsed.last); pageWrites(has('city'), parsed.city); pageWrites(ids.includes('mobileNumber') ? 'mobileNumber' : 'phoneWidget.phoneNumber', parsed.phone);
      for (const [group, rows, names] of [['experienceData', parsed.jobs, { title: 'title', companyName: 'company', description: 'duties', 'fromTo.startDate': 'start', 'fromTo.endDate': 'end' }], ['educationData', parsed.schools, { schoolName: 'school', otherSchoolName: 'school', degree: 'degree', 'fromTo.endDate': 'end' }]]) {
        const field = shape.pages.flatMap((one) => one.fields).find((each) => each.id === group);
        if (!field || !rows?.length) continue;
        entries[group] = rows.map(() => ({}));
        rows.forEach((row, i) => { for (const each of field.entry) if (names[each.id] && row[names[each.id]] && !(each.kind === 'day') && !(each.kind === 'select' && !each.options.includes(row[names[each.id]]))) pageWrites(`${group}[${i}].${each.id}`, row[names[each.id]]); });
      }
    }
    bump();
  }, hostile.slow ? 5000 : 900);
}

function App() {
  const [, tick] = useReducer((n) => n + 1, 0); bump = tick;
  const last = stepAt === shape.pages.length - 1;
  const file = useRef();
  if (window.sent) return <main><h1>Thank you for applying</h1><p>Your application has been submitted.</p></main>;
  return <main id="apply-page"><h2>You are applying for {shape.job}</h2>
    {stepAt === 0 ? <div className="resume-section"><p><span className="required">*</span> Upload either DOC, DOCX, PDF or TXT file types (1MB max)</p><div className="resume-upload-wrapper"><input ref={file} type="file" style={{ display: 'none' }} onChange={(event) => { const [one] = event.target.files; if (one) { read(one); if (number % 2) setTimeout(() => { if (file.current) file.current.value = ''; }, 950); } }} /><button type="button" className="upload-resume-btn">Upload Resume</button></div><div className="resume-name">{resume}</div>{busy ? <div className="overlaybg">Loading</div> : null}</div> : null}
    <form className="rjsf" key={stepAt + ':' + redraw} onSubmit={(event) => { event.preventDefault(); window.sent++; }}><h3>{page().title}</h3>
      {page().fields.map((field, i, all) => <div key={field.id} className="col-md-12">{section(field, i, all)}{!shown(field) ? null : field.kind === 'group' ? <Group field={field} /> : <Field field={field} />}</div>)}
      {last ? <button type="submit" id="submit" className="btn btn-submit">Submit</button> : <button type="button" id="next" className="btn btn-next">Next</button>}</form></main>;
}

const text = (field) => { const value = values[field.id]; return Array.isArray(value) ? value.join(', ') : value === true ? 'Yes' : value || ''; };
window.truth = () => ({ ...(stepAt === 0 ? { resumeFile: resume } : {}), ...Object.fromEntries(fieldsOf(page()).filter(shown).map((field) => [field.id, text(field)])) });
window.needed = () => fieldsOf(page()).filter(shown).filter((field) => field.required && !text(field)).map((field) => ({ id: field.id, label: field.label }));
window.finish = () => { for (const field of fieldsOf(page())) if (field.required && !text(field)) { values[field.id] = field.kind === 'checkbox' ? true : field.kind === 'checkboxes' ? [field.options[0]] : field.options ? field.options.at(-1) : 'by the person'; byPerson[field.id] = true; } bump(); };
window.add = (id) => { const field = page().fields.find((each) => each.kind === 'group' && (!id || each.id === id)); if (!field) return false; entries[field.id].push({}); bump(); return true; };
window.groups = () => page().fields.filter((field) => field.kind === 'group').map((field) => ({ id: field.id, count: (entries[field.id] ||= [{}]).length }));
window.go = () => { if (stepAt === shape.pages.length - 1) return false; stepAt++; history.pushState({}, '', shape.url + `&step=${stepAt + 1}&stepname=${encodeURIComponent(page().step)}`); bump(); return true; };
window.pageName = () => page().step;
if (hostile.redraw) setTimeout(() => { redraw++; bump(); }, 2600);
if (hostile.revert) { let done = 0; const wait = setInterval(() => { const id = Object.keys(values).find((key) => /lastName$/.test(key) && values[key]); if (id && !busy && resume && ++done > 3) { values[id] = 'Reverted by the page'; wrote[id] = values[id]; bump(); clearInterval(wait); } }, 250); }

const box = document.getElementById('root');
box.insertAdjacentHTML('beforebegin', `<header><form id="site-search"><label for="q">Search jobs</label><input id="q" type="text"><label for="alerts">Email</label><input id="alerts" type="email" required></form></header><script type="application/json" id="phapp">var phApp = {"refNum":"HBRCUS","locale":"en_us"}</script>`);
setTimeout(() => { createRoot(box).render(<App />); setTimeout(() => { document.documentElement.dataset.ready = '1'; }, 60); }, hostile.slow ? 1500 : 0);
