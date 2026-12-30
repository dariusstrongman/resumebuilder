// Rebuilds an Ashby application page: React, no <form> tag, the class names and controls of the live pages and of Ashby's own public page code.
// Known from there: aria-pressed and data-checked are the page's state, a second press on a chosen answer takes it away, a typed place is dropped
// when the box is left without choosing, files show a delete button only once they are up, one box for success, one for failure, one for "blocked".
import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { createPortal, flushSync } from 'react-dom';
import { shape, lists, held, ready } from '../../held.js';

const H = window.__form.hostile || {}, SLOW = H.slow || 0, P = 'ashby-application-form-';
const store = window.__store ||= {};   // what Ashby holds on its side
const places = lists.city, schools = [...lists.school.filter((name) => name !== 'Other'), ...(H.ownSchool ? ['Prairie Oak College'] : [])];
window.touched = [];   // everything that must never be used by us
const useStored = (i, first) => { const [value, set] = useState(store[i] ?? first); useEffect(() => { const hear = () => set(store[i] ?? first); (window.__hear ||= new Set()).add(hear); return () => window.__hear.delete(hear); }, []); return [value, (next) => { store[i] = next; set(next); }]; };
window.pageWrites = (i, value) => { store[i] = value; window.__hear.forEach((hear) => hear()); };
const odd = (text) => H.odd ? '\u00a0' + text.replace(/ /, '  ') + ' ' : text;

const Title = ({ field, i, extra }) => <label className={`_heading_f7cvd_52 ${field.required ? '_required_f7cvd_91' : ''} _label_1jxsh_42 ${P}question-title`} htmlFor={extra || field.name}>{odd(field.label)}</label>;
const Note = ({ field }) => field.note ? <div className={`_description_1jxsh_48 ${P}question-description`}><p>{field.note}</p></div> : null;

function Auto({ value, onPick, search, placeholder, row }) {
  const [typed, setTyped] = useState(value || ''), [open, setOpen] = useState(false), [found, setFound] = useState(null), timer = useRef();
  useEffect(() => setTyped(value || ''), [value]);
  const find = (text) => {
    setTyped(text);
    if (!text) { onPick(null); setOpen(false); return; }
    setOpen(true); setFound(null); clearTimeout(timer.current);
    timer.current = setTimeout(() => setFound(search(text)), 250 + SLOW);
  };
  return <><div className="_inputContainer_6x934_28"><input className={`_input_6x934_28 ${P}input-autocomplete`} placeholder={placeholder || 'Start typing...'} aria-autocomplete="list" aria-expanded={open} aria-haspopup="listbox" role="combobox" value={typed}
    onChange={(event) => find(event.target.value)} onBlur={() => { setTyped(value || ''); setOpen(false); }} /><button className="_container_pjyt6_1 _toggleButton_6x934_32" type="button">v</button></div>
    {open && createPortal(<div className={P + 'input-autocomplete-popup'}><div className="_resultContainer_6x934_119" data-loading={found ? undefined : ''}>{!found ? <div className={P + 'input-autocomplete-popup-loading'}>Loading...</div> : !found.length ? <div className={P + 'input-autocomplete-popup-empty'}><p>No results</p></div> :
      found.map((each, n) => <div key={n} role="option" className={`_result_6x934_110 ${P}input-autocomplete-popup-result`} onMouseDown={(event) => event.preventDefault()} onClick={() => { onPick(each); setOpen(false); setTyped(each); }}>{row ? row(each) : <span>{each}</span>}</div>)}</div></div>, document.body)}</>;
}
const byWords = (list) => (text) => { const parts = text.toLowerCase().split(/[\s,]+/).filter(Boolean); return list.filter((each) => parts.every((part) => each.toLowerCase().includes(part) || (part.length === 2 && ({ wa: 'washington', il: 'illinois', tx: 'texas' })[part] && each.toLowerCase().includes(({ wa: 'washington', il: 'illinois', tx: 'texas' })[part])))).slice(0, 10); };

function Text({ field, i }) {
  const [value, set] = useStored(i, '');
  held[i] = value;
  const props = { name: field.name, id: field.name, required: field.required, value, onChange: (event) => set(event.target.value), className: `_input_80epu_28 ${P}input-text` };
  return field.kind === 'LongText' ? <textarea {...props} className={P + 'input-textarea'} placeholder="Type here..." /> : <input {...props} placeholder="Type here..." type={{ Email: 'email', Phone: 'tel', Number: 'number', Url: 'url' }[field.kind] || 'text'} />;
}
function Day({ field, i }) {   // reads month/day/year when it is left; anything else is dropped
  const [value, set] = useStored(i, ''), [typed, setTyped] = useState('');
  held[i] = value ? value.replace(/(\d+)\/(\d+)\/(\d+)/, '$3-$1-$2') : '';
  useEffect(() => setTyped(value), [value]);
  return <div><input type="text" placeholder="Pick date..." className={`_input_gc9ve_28 ${P}input-date`} required={field.required} value={typed} onChange={(event) => { setTyped(event.target.value); if (/^\d\d\/\d\d\/\d{4}$/.test(event.target.value)) set(event.target.value); }} onBlur={() => setTyped(store[i] || '')} /></div>;
}
function YesNo({ field, i }) {
  const [value, set] = useStored(i, null), lost = useRef(H.lose ? 1 : 0);
  held[i] = value || '';
  const press = (word) => { if (lost.current-- > 0) return; set(value === word ? null : word); };
  return <div role="group" className={`_container_1svni_28 ${P}input-yesno`}>{['Yes', 'No'].map((word) => <button key={word} className={`_option_1svni_32 ${P}input-yesno-option`} type="button" aria-pressed={value === word} data-option={word.toLowerCase()} onClick={() => press(word)}>{word}</button>)}
    <input type="checkbox" className="_input_1svni_78" tabIndex="-1" name={field.name} checked={value === 'Yes'} onChange={() => {}} style={{ opacity: 0, width: 1 }} /></div>;
}
function Choices({ field, i, many }) {
  const [value, set] = useStored(i, []);
  held[i] = value.join('; ');
  const kind = many ? 'checkbox-group' : 'radio-group', id = field.name + '_x', small = many ? 'checkbox' : 'radio';
  return <fieldset className={`_container_8c4kb_28 ${P}input-${kind}`}><Title field={field} i={i} /><Note field={field} />
    {(field.options || []).map((option, n) => { const on = value.includes(option); return <div key={n} className={`_option_8c4kb_34 ${on} ${P}input-${kind}-option`} data-checked={on ? '' : undefined}><span data-checked={on ? '' : undefined}>
      <input type={small} id={`${id}-labeled-${small}-${n}`} name={many ? option : id} className={`${P}input-${kind}-option-${small}`} checked={on} onChange={(event) => set(many ? (event.target.checked ? [...value, option] : value.filter((each) => each !== option)) : event.target.checked ? [option] : [])} onClick={() => { if (!many && on) set([]); }} /></span>
      <label htmlFor={`${id}-labeled-${small}-${n}`} className={`_label_8c4kb_42 ${P}input-${kind}-option-label`}>{option}</label></div>; })}</fieldset>;
}
const DropZone = ({ field, i }) => {
  const [value, set] = useStored(i, ''), [up, setUp] = useState(value);
  held[i] = value;
  return <div role="presentation" className={`_container_10xk4_70 ${P}input-file`}><input type="file" accept="application/pdf,.pdf,.doc,.docx,image/*" tabIndex="-1" id={field.name} required={field.required} style={{ height: 1, width: 1, position: 'absolute' }} onChange={(event) => { const file = event.target.files[0]; if (!file) return; setUp(file.name); event.target.value = ''; setTimeout(() => { set(file.name); H.afterFile?.(); }, 300 + SLOW); }} />
    {up && <div className={P + 'input-file-item'}><div className={P + 'input-file-item-name'}><p><span>{up}</span></p></div>{value && <button type="button" className={P + 'input-file-item-delete'}>x</button>}</div>}
    <div className={P + 'input-file-dropzone'}><button type="button">Upload File</button><p>or drag and drop here</p></div></div>;
};
const MONTHS = lists.month, YEARS = Array.from({ length: 60 }, (_, n) => String(2027 - n));
function When({ id, value = {}, onChange }) {
  const pick = (part, list, name) => <div className={P + 'input-dropdown'}><select className={P + 'input-dropdown-select'} value={value[part] || ''} onChange={(event) => onChange({ ...value, [part]: event.target.value })}><option disabled hidden value="">{name}</option>{list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
  return <div id={id}>{pick('month', MONTHS.map((name, n) => [String(n + 1), name]), 'Month...')}{pick('year', YEARS.map((year) => [year, year]), 'Year...')}</div>;
}
function Schools({ field, i }) {
  const { edu } = field, [list, set] = useStored(i, [{}]);
  const kept = list.filter((each) => each.school).map((each) => ({ school: each.school, degree: each.degree || '', field: each.major || '', start: '', end: each.end?.month && each.end?.year ? each.end.month.padStart(2, '0') + '/' + each.end.year : '', current: !!each.current }));
  held[i] = kept.length ? JSON.stringify(kept) : '';
  const has = (part) => edu[part] !== 'excluded', change = (n, more) => { const now = [...(store[i] || list)]; now[n] = { ...now[n], ...more }; set(now); };
  const one = (each, n) => <div><label className={P + 'question-title'} htmlFor={field.name + '-school'}>School</label><Auto placeholder="Search schools..." value={each.school} search={byWords(schools)} onPick={(name) => change(n, { school: name || undefined })} row={(name) => <div><div><span>{name}</span><span>United States</span></div><span>{name.toLowerCase().replace(/\W/g, '') + '.example'}</span></div>} />
    {['degree', 'major'].filter(has).map((part) => <div key={part}><label className={P + 'question-title'} htmlFor={`${field.name}-${part}`}>{part}</label><input id={`${field.name}-${part}`} type="text" value={each[part] || ''} onChange={(event) => change(n, { [part]: event.target.value })} /></div>)}
    {has('startDate') && <When id={field.name + '-startDate'} value={each.start} onChange={(start) => change(n, { start })} />}
    {has('endDate') && <><When id={field.name + '-endDate'} value={each.end} onChange={(end) => change(n, { end })} /><label htmlFor={field.name + '-isCurrent' + n}><span><input type="checkbox" id={field.name + '-isCurrent'} checked={!!each.current} onChange={(event) => change(n, { current: event.target.checked })} /></span>Still Student?</label></>}</div>;
  if (!edu.isRepeatable) return one(list[0], 0);
  return <div><div>{list.map((each, n) => <div key={n} className={P + 'input-education-entry'}><button type="button" className={P + 'input-education-entry-delete'}>Delete</button>{one(each, n)}</div>)}</div><button type="button" className={P + 'input-education-add'} onClick={() => set([...list, {}])}>+ Add Education</button></div>;
}
function Texting() {
  return <div className={P + 'texting-consent-description'}><p>Check <strong>Yes</strong> or <strong>No</strong> to receive text messages.</p><ul><li><p>SMS</p><div>{['given', 'notGiven'].map((v) => <label key={v}><input type="radio" name="smsConsent" value={v} onChange={() => window.touched.push('sms consent')} />{v === 'given' ? 'Yes' : 'No'} - consent</label>)}</div></li></ul></div>;
}
function Entry({ field, i }) {
  const group = ['ValueSelect', 'MultiValueSelect'].includes(field.kind) && (field.options || []).length < (field.kind === 'ValueSelect' ? 10 : 99);
  const inner = group ? <Choices field={field} i={i} many={field.kind === 'MultiValueSelect'} /> : <><Title field={field} i={i} /><Note field={field} />{
    field.kind === 'Boolean' ? <YesNo field={field} i={i} /> : field.kind === 'File' ? <DropZone field={field} i={i} /> : field.kind === 'EducationHistory' ? <Schools field={field} i={i} /> : field.kind === 'Date' ? <Day field={field} i={i} /> :
    field.kind === 'Location' || field.options ? <Place field={field} i={i} /> : <Text field={field} i={i} />}{field.kind === 'Phone' && H.texting && <Texting />}</>;
  return <div className={group ? '' : `_fieldEntry_1jxsh_28 ${P}field-entry`} data-field-path={field.name}>{inner}</div>;
}
function Place({ field, i }) {
  const [value, set] = useStored(i, '');
  held[i] = value;
  return <Auto value={value} onPick={(name) => set(name || '')} search={field.options ? (text) => field.options.filter((each) => each.toLowerCase().includes(text.toLowerCase())) : byWords(places)} />;
}
function Page() {
  const [end, setEnd] = useState(''), [draw, setDraw] = useState(0), [extra, setExtra] = useState(false);
  window.redraw = () => setDraw((n) => n + 1);
  useEffect(() => { const look = () => setExtra(!!H.follow && store[H.follow.at] === H.follow.when); (window.__hear ||= new Set()).add(look); const timer = setInterval(look, 60); return () => clearInterval(timer); }, []);
  const send = () => {
    window.sent++;
    const how = window.__outcome || 'sent';
    setTimeout(() => { setEnd(how); }, 200 + SLOW);
  };
  const own = shape.fields.map((field, i) => [field, i]).filter(([field]) => !field.survey), survey = shape.fields.map((field, i) => [field, i]).filter(([field]) => field.survey);
  if (end === 'sent') return <div className={P + 'success-container'}><div role="status" aria-live="polite" tabIndex="-1"><h2>Success</h2><p>{window.__thanks || "Your application was successfully submitted. We'll contact you if there are next steps."}</p></div></div>;
  return <div key={draw}>
    {shape.autofill && <div className={P + 'autofill-pane'}><div role="presentation" className={P + 'autofill-input-root'}><input type="file" accept=".pdf,.doc,.docx" tabIndex="-1" onChange={() => window.touched.push('autofill')} style={{ width: 1, height: 1 }} /><h3>Autofill from resume</h3><button type="button">Upload file</button></div></div>}
    <div className={P + 'container'}><div className={P + 'section-container'}>{own.map(([field, i]) => <Entry key={i} field={field} i={i} />)}{extra && <Entry field={H.follow.field} i={shape.fields.length} />}</div></div>
    {survey.length > 0 && <div className="ashby-survey-form-container"><div className={P + 'container'}><div className={P + 'section-container'}><div className={P + 'section-header'}><h2 className={P + 'section-header-title'}>Diversity Survey</h2></div>{survey.map(([field, i]) => <Entry key={i} field={field} i={i} />)}</div></div></div>}
    {end === 'spam' && <div className={P + 'failure-container'}><div role="alert"><h2>We couldn't submit your application</h2><p>Your application submission was flagged as possible spam. Please try again later.</p></div></div>}
    {end === 'limit' && <div className={P + 'blocked-application-container'}><div role="alert"><h2>We couldn't submit your application</h2><div>You applied for this job recently.</div></div></div>}
    {end === 'fix' && <div className={P + 'failure-container'}><div role="alert"><h2>Your form needs corrections</h2><p>Missing entry for required field: Location</p></div></div>}
    {end === 'check' && <iframe title="recaptcha challenge" src="https://www.recaptcha.net/recaptcha/enterprise/bframe?x" width="400" height="580" />}
    <button className={`_submitButton_1dcj3_413 ${P}submit-button`} onClick={send}><span>Submit Application</span></button></div>;
}
held[shape.fields.length] = '';
setTimeout(() => { flushSync(() => createRoot(document.getElementById('root')).render(<Page />)); ready(); }, H.late || 0);
