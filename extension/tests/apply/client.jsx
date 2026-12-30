// Rebuilds one application form from its shape, with the same parts the real site uses: React and react-select for Greenhouse, plain HTML
// with its own script for Lever. window.truth() tells what the form itself holds, which is what the site would send.
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Select from 'react-select';
import { flushSync } from 'react-dom';

const { shape, lists } = window.__form;
const held = window.__held = shape.fields.map(() => '');
window.truth = () => held.map((value, i) => typeof value === 'function' ? value() : value);
window.sent = 0;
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
      onChange={setValue} onInputChange={find} isMulti={!!field.multi} filterOption={remote ? () => true : undefined} /></div></div>;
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
  return <form id="application-form" className="application--form" onSubmit={(event) => { event.preventDefault(); window.sent++; }}><div className="application--questions">
    {runs.map(({ section, list }, r) => <div key={r} className={/^education$/i.test(section) ? 'education--container' : /^employment$/i.test(section) ? 'employment--container' : 'application--questions'}>
      {section && (/^(education|employment)$/i.test(section) ? <div className={section.toLowerCase() + '--header'}><p>{section}</p></div> : <h2 className="section-header">{section}</h2>)}
      {list.map(([field, i]) => {
      const Part = field.kind === 'pick' ? Pick : field.kind === 'file' ? File_ : field.kind === 'checkbox' || field.kind === 'radio' ? Checks : Line;
      return <Part key={i} field={field} i={i} />;
    })}</div>)}</div><div className="application--submit"><button type="submit" className="btn">Submit application</button></div></form>;
}

const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
function lever() {
  let html = '', section = null;
  shape.fields.forEach((field, i) => {
    if (field.section !== section) { html += (section === null ? '' : '</ul></div>') + `<div class="section page-centered application-form"><h4>${esc(field.section)}</h4><ul>`; section = field.section; }
    const need = field.required ? ' required' : '', star = field.required ? '<span class="required">\u2731</span>' : '';
    const custom = /^cards/.test(field.name || '');
    const label = custom ? `<div class="application-label full-width"><div class="text">${esc(field.label)}${star}</div></div>` : `<div class="application-label">${esc(field.label)} ${star}</div>`;
    let control;
    if (field.kind === 'file') control = `<a href="#" class="postings-btn visible-resume-upload"><span class="filename"></span><span class="default-label">ATTACH RESUME/CV</span><input data-i="${i}" class="application-file-input invisible-resume-upload" id="${esc(field.id)}" name="${esc(field.name)}" tabindex="-1" type="file"></a><span class="resume-upload-failure" style="display:none">Couldn't auto-read resume.</span><span class="resume-upload-working" style="display:none">Analyzing resume...</span><span class="resume-upload-success" style="display:none">Success!</span>`;
    else if (field.kind === 'textarea') control = `<textarea data-i="${i}" name="${esc(field.name)}"${need}></textarea>`;
    else if (field.kind === 'select') control = `<div class="application-dropdown"><select data-i="${i}" name="${esc(field.name)}"${need}>${field.options.map(([text, value]) => `<option value="${esc(value)}">${esc(text)}</option>`).join('')}</select></div>`;
    else if (field.kind === 'checkbox' || field.kind === 'radio') control = `<ul data-qa="choices">${field.options.map(([text, value]) => `<li><label><input data-i="${i}" type="${field.kind}" name="${esc(field.name)}"${field.id ? ` id="${esc(field.id)}"` : ''} value="${esc(value)}"><span class="application-answer-alternative">${esc(text)}</span></label></li>`).join('')}</ul>`;
    else if (field.name === 'location') control = `<input data-i="${i}" class="location-input" id="location-input" type="text" maxlength="100" name="location"${need}><input id="selected-location" type="hidden" name="selectedLocation" value=""><div class="dropdown-container"><div class="dropdown-results"></div><div class="dropdown-no-results" style="display:none">No location found. Try entering a different location</div></div>`;
    else control = `<input data-i="${i}" type="${field.kind}" name="${esc(field.name)}"${field.id ? ` id="${esc(field.id)}"` : ''}${need}>`;
    const inner = `${label}<div class="application-field">${control}</div>`;
    html += `<li class="application-question${custom ? ' custom-question' : ''}">${custom || field.kind === 'checkbox' || field.kind === 'radio' ? `<div>${inner}</div>` : `<label>${inner}</label>`}</li>`;
  });
  const form = document.createElement('form');
  form.id = 'application-form'; form.method = 'POST';
  form.innerHTML = html + '</ul></div><div class="section last-section-apply"><button id="btn-submit" type="submit" class="postings-btn">Submit application</button></div>';
  document.getElementById('root').append(form);
  form.addEventListener('submit', (event) => { event.preventDefault(); window.sent++; });
  shape.fields.forEach((field, i) => {
    const all = [...form.querySelectorAll(`[data-i="${i}"]`)];
    held[i] = () => field.kind === 'file' ? [...all[0].files].map((file) => file.name).join('') : /checkbox|radio/.test(field.kind) ? all.filter((el) => el.checked).map((el) => el.closest('label').textContent).join('; ') : field.kind === 'select' ? (all[0].value ? all[0].selectedOptions[0].textContent : '') : all[0].value;
  });
  // Lever reads the resume itself and writes what it thinks it found into the form
  const file = form.querySelector('[name=resume]');
  file?.addEventListener('change', () => {
    const box = file.closest('.application-field'), show = (name, on) => { box.querySelector('.resume-upload-' + name).style.display = on ? '' : 'none'; };
    box.querySelector('.filename').textContent = file.files[0].name; show('working', true);
    setTimeout(() => {
      const guess = window.__form.siteGuess || {};
      for (const [name, value] of Object.entries(guess)) { const el = form.querySelector(`[name="${name}"]`); if (el) el.value = value; }
      show('working', false); show('success', true);
    }, 900);
  });
  const place = form.querySelector('#location-input'), menu = form.querySelector('.dropdown-results');
  let timer;
  place?.addEventListener('input', () => {
    clearTimeout(timer); menu.replaceChildren();
    timer = setTimeout(() => {
      const typed = place.value.toLowerCase().split(',')[0];
      for (const text of lists.leverCity.filter((each) => typed.length > 1 && each.toLowerCase().startsWith(typed))) {
        const row = document.createElement('div'); row.className = 'dropdown-location'; row.textContent = text;
        row.addEventListener('click', () => { place.value = text; form.querySelector('#selected-location').value = JSON.stringify({ name: text }); menu.replaceChildren(); });
        menu.append(row);
      }
    }, 250);
  });
}
if (shape.site === 'greenhouse') flushSync(() => createRoot(document.getElementById('root')).render(<Greenhouse />)); else lever();
document.documentElement.dataset.ready = '1';
