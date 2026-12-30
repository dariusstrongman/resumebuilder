// Rebuilds a Workable application form in React, with the markup of the captured pages: data-ui on every field, role=radio and role=checkbox boxes
// whose aria-checked is the page's state while the input inside lags behind, a read-only box for lists, the phone's country in front.
// Known from the notes of atsfill: the first press can get lost, a list stays a moment after it closes, a second file pushes out one still going up.
// Guessed: what stands in the small forms for education and experience (names from Workable's field list), and choices of closed lists.
import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { shape, held, ready } from '../../held.js';

const H = window.__form.hostile || {}, SLOW = H.slow || 0, F = shape.fields;
const store = window.__store ||= { lost: H.lose ? 1 : 0 };
window.touched = [];
const hears = new Set(), tell = () => hears.forEach((hear) => hear());
const useStored = (i, first) => { const [, draw] = useState(0); useEffect(() => { const hear = () => draw((n) => n + 1); hears.add(hear); return () => hears.delete(hear); }, []); return [store[i] ?? first, (next) => { store[i] = next; tell(); }]; };
const odd = (text) => H.odd ? ' ' + text.replace(/ /, '\u00a0') + ' ' : text;
let uid = 0;
const Label = ({ field, id }) => <span>{field.required && <span><strong>*</strong></span>}<span><span id={id || field.name + '_label'}><strong>{odd(field.label)}</strong></span></span>{!field.required && <span> (Optional)</span>}</span>;
const Help = ({ field }) => field.note ? <div><span id={field.name + '_helper'}>{field.note}</span></div> : null;

function Line({ field, i }) {
  const place = field.name === 'address' ? 'Paris, France' : '';   // guessed from where the browser is
  const [value, set] = useStored(i, place);
  held[i] = () => store[i] ?? place;
  const number = field.kind === 'number', day = field.kind === 'date';
  const change = (event) => { const typed = event.target.value; set(number ? (/^\d+$/.test(typed.replace(/[^\d.]/g, '')) ? Number(typed.replace(/[^\d.]/g, '')).toLocaleString('en-US') : typed.replace(/[^\d.]/g, '')) : typed); };
  const props = { 'aria-required': !!field.required, id: number || day ? undefined : field.name, 'data-ui': field.name, name: field.name, 'aria-labelledby': field.name + '_label', required: field.required, value, onChange: change };
  return <div><label><Label field={field} /><div data-role="illustrated-input">{field.kind === 'paragraph' ? <textarea {...props} rows="5" /> : <input {...props} type={field.kind === 'email' ? 'email' : 'text'} placeholder={field.placeholder} maxLength={day ? undefined : 255} />}{day && <span data-ui="calendar-icon" />}</div></label><Help field={field} /></div>;
}
function Phone({ field, i }) {
  const [value, set] = useStored(i, ''), [at, setAt] = useState(store.at || H.country || ['US', '+1']);
  held[i] = () => store[i] ? (store.at || H.country || ['US', '+1'])[1] + ' ' + store[i] : '';
  const change = (event) => { let typed = event.target.value; if (/^\+1/.test(typed)) { store.at = ['US', '+1']; setAt(store.at); typed = typed.slice(2); } set(typed.trim()); };
  return <div><label><Label field={field} /><div data-ui="phone" data-ignore-focus="true"><div data-role="illustrated-input"><div><div role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Telephone country code" tabIndex="0" title={at[0]}><div>{at[1]}</div></div><ul role="listbox" style={{ display: 'none' }}><li role="option"><span>Albania</span><span>+355</span></li></ul></div><input aria-required={!!field.required} aria-labelledby="phone_label" name="phone" type="tel" value={value} onChange={change} /></div></div></label><Help field={field} /></div>;
}
function Upload({ field, i }) {
  const [name, set] = useStored(i, ''), [busy, setBusy] = useState(''), id = useRef('up' + ++uid), token = useRef(0);
  held[i] = () => store[i] || '';
  const photo = field.name === 'avatar';
  useEffect(() => { const off = (event) => { if (event.detail !== id.current && token.current) { token.current = 0; setBusy(''); } }; window.addEventListener('newfile', off); return () => window.removeEventListener('newfile', off); }, []);
  const take = (event) => { const file = event.target.files[0]; if (!file) return; if (photo) return window.touched.push('photo'); window.dispatchEvent(new CustomEvent('newfile', { detail: id.current })); setBusy(file.name); const mine = token.current = ++uid; setTimeout(() => { if (token.current !== mine) return; token.current = 0; set(file.name); setBusy(''); }, 500 + SLOW); };
  const shown = busy || name;
  return <div><span><Label field={field} id={id.current + '_label'} /></span><div data-role="dropzone">{shown && <section><div data-id="filename"><span>{shown}</span></div><button type="button" data-action={busy ? 'abort' : 'delete'} /></section>}<label tabIndex="0" role="button" htmlFor={id.current}>Choose file</label><input data-ui={field.name} tabIndex="-1" id={id.current} type="file" aria-labelledby={id.current + '_label'} accept={field.accept} onChange={take} /></div></div>;
}
function Box({ role, on, words, id, lead, press, value, name }) {
  const shown = useRef(on);
  const click = (event) => { event.preventDefault(); if (store.lost-- > 0) return; setTimeout(press, 60 + SLOW / 6); };
  return <label role="presentation" onClick={click}><div aria-labelledby={`${lead} ${id}`} role={role} aria-checked={on} tabIndex="0"><input tabIndex="-1" aria-hidden="true" type={role} name={name} value={value} checked={shown.current} onChange={() => {}} style={{ opacity: 0, width: 1, height: 1 }} /></div><span id={id}>{words}</span></label>;
}
function Choices({ field, i }) {
  const [value, set] = useStored(i, []);
  held[i] = () => (store[i] || []).join('; ');
  const yes = field.kind === 'boolean', many = field.kind === 'checks', options = yes ? ['Yes', 'No'] : field.options, lead = field.name + '_label';
  const inner = options.map((option, n) => <Box key={n} role={many ? 'checkbox' : 'radio'} on={value.includes(option)} words={yes ? option.toUpperCase() : option} id={`${field.name}_o${n}`} lead={lead} name={field.name} value={yes ? String(n === 0) : String(100 + n)} press={() => { const now = store[i] || []; set(many ? (now.includes(option) ? now.filter((each) => each !== option) : [...now, option]) : [option]); }} />);
  return <div><Label field={field} />{many ? <div role="group" data-ui={field.name} aria-labelledby={lead}>{inner}</div> : <fieldset role="radiogroup" data-ui={field.name} aria-labelledby={lead}>{inner}</fieldset>}</div>;
}
function List({ field, i }) {
  const [value, set] = useStored(i, ''), [open, setOpen] = useState(false), id = `input_${field.name}`;
  held[i] = () => (store[i] || '').trim();
  return <div><Label field={field} /><div data-ui={field.name} data-open={open} data-input-type="select"><label><div data-role="illustrated-input"><input id={id + '_input'} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={id + '_listbox'} aria-labelledby={field.name + '_label'} placeholder="Select an option..." readOnly value={value.trim()} onClick={() => setTimeout(() => setOpen((now) => !now), SLOW / 3)} /></div></label><input name={field.name} tabIndex="-1" aria-hidden="true" value={value} onChange={() => {}} style={{ opacity: 0, width: 1 }} />
    {open && <ul role="listbox" id={id + '_listbox'}>{field.options.map((option) => <li key={option} role="option" onClick={() => { set(option); setTimeout(() => setOpen(false), 200); }}><span data-role="option-label">{option}</span></li>)}</ul>}</div></div>;
}
function Consent({ field, i }) {
  const [on, set] = useStored(i, '');
  held[i] = () => store[i] || '';
  return <div data-ui="gdpr"><label data-ui="gdpr"><Box role="checkbox" on={!!on} words={<span>I have read and accept the <a href="#x">Privacy Notice</a></span>} id="gdpr_words" lead="" name="gdpr" press={() => set(on ? '' : 'yes')} /></label></div>;
}
const PARTS = { experience: [['title', 'Title'], ['company', 'Company'], ['industry', 'Industry'], ['summary', 'Summary'], ['start', 'Start date'], ['end', 'End date']], education: [['school', 'School'], ['field', 'Field of study'], ['degree', 'Degree'], ['start', 'Start date'], ['end', 'End date']] };
function Group({ field, i }) {
  const [list, set] = useStored(i, []), [draft, setDraft] = useState(null), jobs = field.name === 'experience';
  held[i] = () => store[i]?.length ? JSON.stringify(store[i]) : '';
  const save = () => { if (!(draft.title || draft.school) || ['start', 'end'].some((part) => draft[part] && !/^(0[1-9]|1[0-2])\/\d{4}$/.test(draft[part]))) return; set([...list, { start: '', end: '', current: false, ...draft }]); setDraft(null); };
  return <div><div data-ui={field.name}><div><p id={field.name + '_label'}>{field.label}&nbsp;{!field.required && <small>(Optional)</small>}</p>{!draft && <button data-ui="add-section" aria-label={'Add ' + field.label} type="button" onClick={() => setTimeout(() => setDraft({}), SLOW / 3)}>+ Add</button>}</div>
    {list.map((each, n) => <div key={n} data-ui={field.name + '-entry'}><strong>{each.title || each.school}</strong> {each.company || each.degree}<button type="button" data-ui="edit-entry">Edit</button></div>)}
    {draft && <div>{PARTS[field.name].map(([part, words]) => <div key={part}><label htmlFor={field.name + '-' + part}>{words}</label><input id={field.name + '-' + part} value={draft[part] || ''} disabled={part === 'end' && !!draft.current} placeholder={/start|end/.test(part) ? 'MM/YYYY' : ''} onChange={(event) => { const { value } = event.target; setDraft((now) => ({ ...now, [part]: value })); }} /></div>)}
      {jobs && <label><input type="checkbox" checked={!!draft.current} onChange={(event) => { const { checked } = event.target; setDraft((now) => ({ ...now, current: checked, end: '' })); }} />I currently work here</label>}
      <button type="button" data-ui="cancel-section" onClick={() => setDraft(null)}>Cancel</button><button type="button" data-ui="save-section" onClick={save}>Save</button></div>}</div></div>;
}
const PART = { phone: Phone, file: Upload, boolean: Choices, radio: Choices, checks: Choices, dropdown: List, consent: Consent, group: Group };
function Page() {
  const [draw, setDraw] = useState(0), [end, setEnd] = useState('');
  window.redraw = () => setDraw((n) => n + 1);
  const sections = []; F.forEach((field, i) => { if (sections.at(-1)?.name !== field.section) sections.push({ name: field.section, list: [] }); sections.at(-1).list.push([field, i]); });
  const send = (event) => { event.preventDefault(); window.sent++; setTimeout(() => { const how = window.__outcome || 'sent'; if (how === 'sent') history.replaceState(null, '', location.pathname + '?success'); setEnd(how); }, 200); };
  if (end === 'sent') return <main role="main"><h2>Thank you!</h2><p>Your application has been submitted successfully.</p></main>;
  if (end === 'blank') return <main role="main"><h2>Thank you for your interest</h2><p>This job is no longer available.</p></main>;
  return <main role="main"><form data-ui="application-form" noValidate key={draw} onSubmit={send}><div data-ui="autofill-button"><button type="button">Import resume from</button></div>
    {sections.map(({ name, list }, n) => <section key={n} data-ui="section"><div><h2>{name}</h2></div><div data-ui="section-fields">{list.map(([field, i]) => { const Part = PART[field.kind] || Line; return <React.Fragment key={i}><Part field={field} i={i} />{field.name === 'address' && ['city', 'postcode', 'country'].map((hidden) => <div key={hidden} style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}><label><input id={hidden} aria-hidden="true" tabIndex="-1" name={hidden} type="text" defaultValue="" /></label></div>)}</React.Fragment>; })}</div></section>)}
    <div id="turnstile-container-1" hidden={end !== 'check'} style={{ width: 300, height: 65 }}>Verify you are human</div>{end === 'fix' && <div role="alert">There are some issues with your application</div>}<button data-ui="apply-button" type="submit">Submit application</button></form></main>;
}
window.pageWrites = (i, value) => { store[i] = value; tell(); };
setTimeout(() => { flushSync(() => createRoot(document.getElementById('root')).render(<Page />)); ready(); }, H.late || 0);
