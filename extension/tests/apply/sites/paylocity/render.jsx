// Rebuilds one page of a Paylocity form from its shape in React: boxes the page holds itself, lists without an input, a state list that only
// opens after typing, and its own resume reader (shape.parsed: what that reader writes in, block by block).
import { useState, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { shape, held, ready } from '../../held.js';
import { stage, once, hostile } from '../../small-business/stage.js';

const STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const start = () => Object.fromEntries(shape.fields.map((field, i) => [i, field.kind === 'file' ? null : field.kind === 'checkbox' ? [] : field.preset || '']));
let model = start(), draw = () => {}, round = 0;
const set = (i, value) => { model = { ...model, [i]: value }; draw(); forget(); redraw(); wipe(); };
const forget = once(() => { model = start(); round++; draw(); }, hostile.forget), redraw = once(() => { round++; draw(); }, hostile.redraw);
const wipe = once(() => { model = { ...model, [shape.fields.findIndex((field) => field.id === hostile.wipe[0])]: '' }; draw(); }, hostile.wipe?.[1]);
const plain = (label) => label.replace(/\s*\((required|optional)\)$/, '');
const Need = ({ field }) => /\(required\)$/.test(field.label) ? <span><em> (required)</em></span> : null;

function List({ field, i }) {   // react-widgets: opens on a click, a choice is a click on its row
  const [open, show] = useState(false), id = field.id, value = model[i] || '--', options = field.options?.map(([text]) => text) || (/smsOptedIn/.test(id) ? ['--', 'Yes*', 'No'] : ['--', 'Yes', 'No']);
  return <div className="form-group"><label>{plain(field.label)}<Need field={field} /></label><div>
    <div data-for={plain(field.label)} id={id} role="combobox" aria-owns={id + '__listbox'} aria-expanded={open} tabIndex="0" className="rw-dropdownlist rw-widget" onClick={() => show(!open)}><span className="rw-dropdownlist-picker rw-select rw-btn" /><div className="rw-input">{value}</div></div>
    {open && <div className="rw-popup rw-widget"><ul id={id + '__listbox'} role="listbox" className="rw-list">{options.map((text, n) => <li key={text} role="option" className="rw-list-option" id={`${id}__listbox__option__${n}`} onClick={() => { set(i, text === '--' ? '' : text); show(false); }}>{text}</li>)}</ul></div>}</div></div>;
}
function Search({ field, i }) {   // their own searching list: rows appear after typing, a row is taken on mouse down, the typed text goes on leaving
  const [typed, type] = useState(''), [rows, offer] = useState([]), timer = useRef(), id = field.id;
  const all = /state$/.test(id) ? STATES : /country$/.test(id) ? ['United States', 'Canada', 'Mexico', 'United Kingdom'] : field.options?.length ? field.options.map(([text]) => text) : /ethnicity/.test(id) ? ['Hispanic or Latino', 'Not Hispanic or Latino'] : [];
  useEffect(() => { clearTimeout(timer.current); if (!typed) { offer([]); return; } timer.current = setTimeout(() => offer(all.filter((each) => each.toLowerCase().startsWith(typed.toLowerCase()) && typed.length > 1)), hostile.lists || 200); }, [typed]);
  return <div data-automation-id={id + '-wrapper'}><label htmlFor={id} data-automation-id={id + '-label'}><span data-automation-id={id + '-label-span'}>{plain(field.label)}{/optional/.test(field.label) && <em>(optional)</em>}</span>
    <div className="pcty-input-select-full-container" id={id + '-select-wrapper'}><div className="input-select-input-single-value">{typed ? '' : model[i] || (/state$/.test(id) ? 'Select a state' : 'Select an Item')}</div>
      <input aria-autocomplete="list" id={id} maxLength={field.max || 250} required={!/optional/.test(field.label)} type="text" value={typed} onChange={(event) => type(event.target.value)} onBlur={() => type('')} /></div></label>
    {rows.length > 0 && <div id={id + '-dropdown-list-container'} role="list">{rows.map((text, n) => <div key={text} className="ListItemEven" id={`${id}-select-row-${n}`} role="listitem" title={text} onMouseDown={() => { set(i, text); offer([]); }}>{text}</div>)}</div>}</div>;
}
let reading = false, reader = true;
function upload(i, file) {
  set(i, file);
  if (!shape.parsed || !(reader || hostile.stubborn)) return;
  reading = true; draw();
  setTimeout(() => {
    for (const [id, value] of Object.entries(shape.parsed)) { const at = shape.fields.findIndex((field) => field.id === id); if (at >= 0) model = { ...model, [at]: value }; }
    reading = false; draw();
  }, 1400);
}
function Field({ field, i }) {
  const { id, kind } = field, value = model[i], on = (event) => set(i, event.target.value);
  if (kind === 'rw') return <List field={field} i={i} />;
  if (kind === 'pcty') return <Search field={field} i={i} />;
  if (kind === 'file') return <div className="rounded-box">{id !== 'btn-resume' && <div className="form-group"><label>{field.label}</label></div>}{value ? <div className="no-wrap">{value.name} <button type="button">Remove</button></div> : null}<input accept=".doc,.docx,.pdf" id={id} style={{ display: 'none' }} type="file" onChange={(event) => event.target.files[0] && upload(i, event.target.files[0])} /><button type="button" data-automation-id={id}>{id === 'btn-resume' ? 'Select Resume to Upload' : 'Select File'}</button>{id === 'btn-resume' && <div><input id="useAttachedResumeToFillOutApplication" type="checkbox" defaultChecked onChange={(event) => { reader = event.target.checked; }} /><label htmlFor="useAttachedResumeToFillOutApplication">Fill out application with my resume</label></div>}</div>;
  if (/^multiQuestion/.test(id)) { const name = field.name; return <div className="form-group multi-question"><p><span className="type-semibold">{field.label}</span></p>{field.options.map(([text], n) => <div key={n} className="drag-edit-radios"><input id={`${name}_${n}`} name={name} type={kind} checked={value.includes(text)} onChange={(event) => set(i, kind === 'radio' ? [text] : event.target.checked ? [...value, text] : value.filter((each) => each !== text))} /><label htmlFor={`${name}_${n}`}>{text}</label></div>)}</div>; }
  if (kind === 'radio') return <div className="form-group"><div className="radio"><label htmlFor={field.name}><span className="radio" data-automation-id={field.name + '-label-span'}>{plain(field.label)}{/optional/.test(field.label) && <em>(optional)</em>}</span><div role="radiogroup">{field.options.map(([text]) => <label key={text}><input name={field.name} type="radio" value={text} checked={value === text} onChange={on} /><div>{text}</div></label>)}</div></label></div></div>;
  if (kind === 'checkbox') return <div className={/acknow/i.test(id) ? 'form-group form-required' : ''}><input id={id} type="checkbox" checked={value.length > 0} onChange={(event) => set(i, event.target.checked ? [plain(field.label)] : [])} /><label htmlFor={id}> {plain(field.label)}</label></div>;
  if (/^screener/.test(id)) return <div className="form-group text-question"><p><label>{field.label}</label></p><textarea id={id} rows="4" value={value} onChange={on} /></div>;
  if (/^public-/.test(id)) return <div data-automation-id={id + '-wrapper'}><label htmlFor={id} data-automation-id={id + '-label'}><span data-automation-id={id + '-label-span'}>{plain(field.label)}{/optional/.test(field.label) && <em>(optional)</em>}</span><input id={id} role={/address-1$/.test(id) ? 'combobox' : undefined} maxLength={field.max} required={!/optional/.test(field.label)} type="text" value={value} onChange={on} /></label></div>;
  const Tag = kind === 'textarea' ? 'textarea' : 'input';
  return <div className={'form-group' + (/\(required\)$/.test(field.label) ? ' form-required' : '')}><label>{plain(field.label)}<Need field={field} /></label><Tag data-for={plain(field.label)} id={id} type={kind === 'textarea' ? undefined : 'text'} value={value} onChange={on} /></div>;
}
function Page() {
  const [, tick] = useState(0); draw = () => tick((n) => n + 1);
  const [, at = '1', of] = (shape.page || '').match(/(\d) of (\d)/) || [], last = !of || at === of, rows = [];
  shape.fields.forEach((field, i) => { const text = field.section || ''; if (rows.at(-1)?.[0] !== text) rows.push([text, []]); rows.at(-1)[1].push([field, i]); });
  return <div id="app">{of && <p className="progress-header"><span className="type-bold float-right">Step {at} of {of}</span></p>}
    <div id="forceUploadResumeModal" role="dialog" aria-hidden="true" style={{ display: 'none' }}><input id="btn-forceResume" type="file" /></div>{reading && <div className="loader">Analyzing work history...</div>}
    <div key={round}>{rows.map(([text, items], n) => <div key={n}>{text && <div className="section-heading">{text}</div>}{items.map(([field, i]) => <Field key={field.id || field.name} field={field} i={i} />)}</div>)}</div>
    {last ? <button type="button" data-automation-id="btnSubmit" id="btn-submit" onClick={() => { window.sent++; }}>Submit</button> : <button type="button" data-automation-id="btnNext" id="btn-submit" onClick={() => { window.sent++; }}>Next Step</button>}</div>;
}
const settings = document.createElement('script'); settings.type = 'text/plain';
settings.textContent = 'window.pageData = ' + JSON.stringify({ screener: { questions: shape.fields.filter((field) => /^(multiQ|screener)/.test(field.id)).map((field, n) => ({ screenerQuestionId: 500 + n, screenerId: 1, title: field.label, data: '<data></data>', isRequired: field.required })) } });
document.body.append(settings);
shape.fields.forEach((field, i) => { held[i] = () => { const value = model[i]; return field.kind === 'file' ? value?.name || '' : Array.isArray(value) ? value.join('; ') : value.trim(); }; });
stage(() => createRoot(document.getElementById('root')).render(<Page />));
ready();
