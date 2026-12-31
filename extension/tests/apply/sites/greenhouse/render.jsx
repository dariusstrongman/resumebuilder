// Rebuilds a Greenhouse form from its shape, with the parts the real page uses: React and react-select.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Select from 'react-select';
import { shape, lists, held, ready, deliver } from '../../held.js';

const byText = (list) => list.map((text, i) => ({ label: text, value: String(i) }));

function Pick({ field, i }) {
  const [value, setValue] = useState(null);
  const [shown, setShown] = useState([]);
  held[i] = value ? [].concat(value).map((each) => each.label).join('; ') : '';
  const remote = field.remote === 'city' || field.remote === 'school';
  const options = remote ? shown : field.remote ? byText(lists[field.remote]) : (field.options || []).map(([label, id]) => ({ label, value: String(id) }));
  const find = (typed, { action }) => {
    if (!remote || action !== 'input-change') return;
    setShown([]);
    setTimeout(() => setShown(byText(typed.length < 2 ? [] : lists[field.remote].filter((each) => each.toLowerCase().includes(typed.toLowerCase())).slice(0, 20))), 350);
  };
  return <div className="select"><div className="select__container"><label id={field.id + '-label'} htmlFor={field.id} className="label select__label">{field.label}{field.required && <span aria-hidden="true">*</span>}</label>
    <Select inputId={field.id} instanceId={field.id} className="select-shell" classNamePrefix="select" aria-labelledby={field.id + '-label'} aria-required={!!field.required} placeholder="" options={options} value={value}
      onChange={setValue} onInputChange={find} isMulti={!!field.multi} formatOptionLabel={field.id === 'country' ? (option, { context }) => context === 'value' ? option.label.match(/\+\d+$/)?.[0] || option.label : option.label : undefined} filterOption={remote ? () => true : undefined} /></div></div>;
}
function Line({ field, i }) {
  const [value, setValue] = useState('');
  held[i] = value;
  const props = { id: field.id, value, onChange: (event) => setValue(event.target.value), 'aria-label': field.label, 'aria-required': !!field.required, autoComplete: field.ac };
  return <div className="field-wrapper"><div className="text-input-wrapper"><div className="input-wrapper"><label id={field.id + '-label'} htmlFor={field.id} className="label">{field.label}{field.required && <span aria-hidden="true">*</span>}</label>
    {field.kind === 'textarea' ? <textarea {...props} className="input input__multi-line" rows="4" /> : <input {...props} className="input input__single-line" type={field.kind} maxLength={field.kind === 'number' ? undefined : 255} />}</div></div></div>;
}
function File_({ field, i }) {
  const [name, setName] = useState('');
  held[i] = name;
  return <div className="field-wrapper"><div role="group" aria-labelledby={'upload-label-' + field.id} aria-required={!!field.required} className="file-upload"><div id={'upload-label-' + field.id} className="label upload-label">{field.label}{field.required && <span className="required">*</span>}</div>
    {name ? <div className="file-upload__filename"><p>{name}</p><button type="button" aria-label="Remove file">x</button></div> : <div className="button-container"><button type="button" className="btn">Attach</button><label className="visually-hidden" htmlFor={field.id}>Attach</label>
      <input id={field.id} className="visually-hidden" type="file" accept=".pdf,.doc,.docx,.txt,.rtf" onChange={(event) => { const file = event.target.files[0]; if (file) setTimeout(() => setName(file.name), 200); }} /></div>}</div></div>;
}
function Checks({ field, i }) {
  const [on, setOn] = useState([]);
  held[i] = on.join('; ');
  return <div className="field-wrapper"><fieldset className="checkbox" id={field.name} aria-required={!!field.required}><legend className="label">{field.label}{field.required && <span className="required">*</span>}</legend>
    {field.options.map(([label, id]) => <div className="checkbox__wrapper" key={id || label}><input type={field.kind} id={field.name + '_' + id} name={field.name} value={id || ''} checked={on.includes(label)} onChange={(event) => setOn(event.target.checked ? [...on, label] : on.filter((each) => each !== label))} /><label htmlFor={field.name + '_' + id}>{label}</label></div>)}</fieldset></div>;
}
function Greenhouse() {
  // runs of fields with the same heading; schools and jobs sit in a box of their own
  const runs = [];
  shape.fields.forEach((field, i) => { if (!runs.length || runs.at(-1).section !== field.section) runs.push({ section: field.section, list: [] }); runs.at(-1).list.push([field, i]); });
  return <form id="application-form" className="application--form" onSubmit={(event) => { event.preventDefault(); deliver((text) => { const p = document.createElement('p'); p.className = 'helper-text--error'; p.textContent = text; document.querySelector('.field-wrapper').append(p); }); }}><div className="application--questions">
    {runs.map(({ section, list }, r) => <div key={r} className={/^education$/i.test(section) ? 'education--container' : /^employment$/i.test(section) ? 'employment--container' : 'application--questions'}>
      {section && (/^(education|employment)$/i.test(section) ? <div className={section.toLowerCase() + '--header'}><p>{section}</p></div> : <h2 className="section-header">{section}</h2>)}
      {list.map(([field, i]) => {
      const Part = field.kind === 'pick' ? Pick : field.kind === 'file' ? File_ : field.kind === 'checkbox' || field.kind === 'radio' ? Checks : Line;
      return <Part key={i} field={field} i={i} />;
    })}</div>)}</div><div className="application--submit"><button type="submit" className="btn">Submit application</button></div></form>;
}

flushSync(() => createRoot(document.getElementById('root')).render(<Greenhouse />));
ready();
