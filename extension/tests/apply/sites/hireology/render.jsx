// Rebuilds a Hireology form from its shape in React: the state of the job is picked and the text message box is ticked before anyone touched it,
// and school fields appear once a grade is picked.
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { shape, held, ready } from '../../held.js';
import { stage, once, hostile } from '../../small-business/stage.js';

const start = () => Object.fromEntries(shape.fields.map((field, i) => [i, field.kind === 'file' ? null : field.kind === 'checkbox' ? !!field.preset : field.options ? (field.options.find(([text]) => field.preset && text === field.preset)?.[1] ?? '') : '']));
const base = (field) => field.id.replace(/-(yes|no)$/, '');
let model = start(), draw = () => {};
const set = (i, value) => { model = { ...model, [i]: value }; draw(); forget(); redraw(); wipe(); };
let round = 0;
const forget = once(() => { model = start(); round++; draw(); }, hostile.forget), redraw = once(() => { round++; draw(); }, hostile.redraw);
const wipe = once(() => { model = { ...model, [shape.fields.findIndex((field) => field.id === hostile.wipe[0])]: '' }; draw(); }, hostile.wipe?.[1]);

function Field({ field, i }) {
  const id = field.id, qa = base(field), value = model[i], on = (event) => set(i, event.target.value);
  const label = <label htmlFor={id} data-qa-id={qa + '-label'}>{field.label}</label>;
  if (field.kind === 'radio') return <fieldset data-qa-id={qa}><legend data-qa-id={qa + '-label'}>{field.label}</legend>{field.options.map(([text, each]) => <label key={each} htmlFor={`${qa}-${each}`}><input id={`${qa}-${each}`} data-qa-id={`${qa}-${each}`} type="radio" name={qa} value={each} checked={value === each} onChange={on} /><span>{text}</span></label>)}</fieldset>;
  if (field.kind === 'checkbox') return <div><span><input id={id} data-qa-id={qa} type="checkbox" checked={value} onChange={(event) => set(i, event.target.checked)} /></span>{label}</div>;
  if (field.kind === 'file') return <div><p data-qa-id={qa + '-label'}>{field.label}</p><p id={id + '-help'}>10MB limit; .pdf, .doc, and .docx file types are accepted.</p><label htmlFor={id} data-qa-id={qa + '-attach'}>{value ? <span data-qa-id={qa + '-filename'}>{value.name}</span> : <span>ATTACH FILE</span>}<input id={id} data-qa-id={qa} aria-label={field.label} type="file" accept="application/pdf, application/msword, application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={(event) => set(i, event.target.files[0] || null)} /></label></div>;
  const need = field.required && !/optional/.test(field.label);
  if (field.kind === 'select') {
    const month = /^(start|end)_date/.test(id), box = <select id={id} data-qa-id={qa} aria-label={month ? field.label : undefined} aria-required={need} value={value} onChange={on}>{field.options.map(([text, each], n) => <option key={n} value={each}>{text}</option>)}</select>;
    return month ? <div>{!/-year$/.test(id) && <span data-qa-id={qa + '-label'}>{field.label.replace(/ Month$/, '')}</span>}{box}</div> : <div>{box}{label}<span aria-hidden="true">{field.label}</span></div>;
  }
  if (field.kind === 'textarea') return <div>{label}<textarea id={id} data-qa-id={qa} rows="8" maxLength={field.max || 255} value={value} onChange={on} /></div>;
  return <div><input id={id} data-qa-id={qa} type={field.kind} placeholder=" " maxLength={field.max || 255} value={value} onChange={on} />{label}</div>;
}
const here = (field) => { if (!field.after) return true; const at = shape.fields.findIndex((each) => each.id === field.after); return !!model[at] && model[at] !== 'did not graduate'; };
function Form() {
  const [, tick] = useState(0); draw = () => tick((n) => n + 1);
  const sections = [];
  shape.fields.forEach((field, i) => { const last = sections.at(-1); if (field.after || (last && last.name === (field.section || '') )) last.items.push([field, i]); else sections.push({ name: field.section || '', items: [[field, i]] }); });
  return <form key={round} aria-label={'Apply for ' + shape.job} noValidate data-qa-id="apply-form" onSubmit={(event) => { event.preventDefault(); window.sent++; }}>
    {sections.map(({ name, items }, n) => <section key={n}>{name && (n ? <h3>{name}</h3> : <h2>{name}</h2>)}{items.filter(([field]) => here(field)).map(([field, i]) => <Field key={field.id} field={field} i={i} />)}</section>)}
    <button type="submit" data-qa-id="submit">SUBMIT YOUR APPLICATION</button></form>;
}
shape.fields.forEach((field, i) => { held[i] = () => { const value = model[i]; if (!here(field)) return ''; return field.kind === 'file' ? value?.name || '' : field.kind === 'checkbox' ? (value ? field.label : '') : field.options ? (value ? field.options.find(([, each]) => each === value)?.[0] || '' : '') : value.trim(); }; });
stage(() => createRoot(document.getElementById('root')).render(<Form />));
ready();
