// Rebuilds Apploi's application page (apply-jobs.apploi.com) from a shape. The markup and the behavior of every control follow the public
// client code of that page as read on 2026-12-30: labels in `label[for]`, lists as a button with aria-haspopup, options outside the form,
// a schedule with four presets, and a resume reader that rewrites the whole form. What each employer asks is a guess (see hourly/REPORT.md).
import { useEffect, useId, useReducer, useState } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';

const { shape, common, parsed, account = {}, hostile = {}, STATES } = window.__form;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], HOURS = Array.from({ length: 24 }, (_, i) => `${i % 12 || 12}:00 ${i < 12 ? 'AM' : 'PM'}`);
const full = shape.apply === 'full';
const wrote = {}, byPerson = {}; window.wrote = wrote; window.byPerson = byPerson; window.sent = 0;
const blankSchool = () => ({ school: '', qualification: '', startDate: '', endDate: '', major: '', graduated: 'Yes' }), blankJob = () => ({ title: '', employer: '', startDate: '', endDate: '', description: '', current: false });
const state = { resume: '', firstName: '', lastName: '', email: full ? account.email : '', phone: '', street: '', city: '', state: '', zipCode: '', agreed: false, education: [blankSchool()], experience: [blankJob()], answers: {} };
if (full) wrote['education[0].graduated'] = 'Yes';
let bump = () => {}, busy = false, modal = false, redraw = 0;
const phone = (text) => { let d = text.replace(/\D/g, ''); if (d.startsWith('1') && d.length > 10) d = d.slice(1); d = d.slice(0, 10); return !d ? '' : d.length <= 3 ? `(${d}` : d.length <= 6 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; };

function Input({ label, hideLabel, onChange, ...props }) { const own = useId(); return <div className="flex flex-col w-full gap-y-8">{label ? <div className={hideLabel ? 'sr-only' : ''}><label className="mr-auto" htmlFor={own}>{label}</label></div> : null}<div className="flex rounded-4 border"><input id={own} data-testid="screening-questions" type="text" className="appearance-none p-s" onChange={onChange || (() => {})} {...props} /></div></div>; }
function Area({ label, ...props }) { const own = useId(); return <div className="flex flex-col"><label htmlFor={own}>{label}</label><textarea id={own} {...props} /></div>; }
function Check({ label, ...props }) { const own = useId(); return <div className="inline-flex"><div className="h-32 w-32"><input id={own} type="checkbox" className="peer appearance-none" {...props} /></div><label htmlFor={own} className="pt-8 p-s">{label}</label></div>; }
function List({ label, hideLabel, value, options, onChange, placeholder }) {   // a button that opens a list, drawn at the end of the page
  const own = useId(), [open, show] = useState(false);
  return <div className="inline-flex flex-col">{label ? <label className={hideLabel ? 'min-w-max sr-only' : 'min-w-max'} htmlFor={own}>{label}</label> : null}
    <button type="button" id={own} aria-haspopup="listbox" aria-expanded={open} role="combobox" onClick={() => show(!open)}><span><span className={value ? 'truncate' : 'truncate text-gray-cool'}>{value || placeholder}</span></span><span><svg width="1em" height="1em" /></span></button>
    {open ? createPortal(<div role="listbox" className="rounded-4 border" id={own + '-list'}>{options.map((option) => <li key={option} role="option" aria-selected={value === option} className="p-8 list-none" onClick={() => { onChange(option); show(false); }}><div className="flex">{option}</div></li>)}</div>, document.body) : null}</div>;
}
function Search({ label, hideLabel, options, value, onChange, placeholder, many }) {   // a text box that searches in a list. Only a pick counts
  const [open, show] = useState(false), [text, type] = useState(many ? '' : options.find((each) => each.value === value)?.label || ''), own = useId();
  useEffect(() => { if (!many && value) type(options.find((each) => each.value === value)?.label || ''); }, [value]);
  const found = options.filter((each) => !text || each.label.toLowerCase().includes(text.trim().toLowerCase()));
  return <div className="flex flex-col w-full">{label ? <div className={hideLabel ? 'sr-only' : ''}><label htmlFor={own}>{label}</label></div> : null}{many ? value.map((each) => <span key={each} data-testid={`selection-chip:${each}`} className="chip">{each}</span>) : null}
    <input id={own} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-haspopup="listbox" autoComplete="off" type="text" placeholder={placeholder} value={text} onClick={() => show(true)} onChange={(event) => { type(event.target.value); show(true); if (!many) onChange(''); }} />
    {open ? createPortal(<div role="listbox" id={own + '-list'}>{(found.length ? found : [{ label: 'No Results', none: true }]).map((each) => <li key={each.label} role="option" aria-selected={many ? value.includes(each.value) : each.value === value} onClick={() => { if (each.none) return; onChange(each.value); if (!many) { type(each.label); show(false); } else type(''); }}><div className="flex">{each.label}</div></li>)}</div>, document.body) : null}</div>;
}
const Optional = () => <span className="text-gray-cool font-normal"> Optional</span>;
const change = (name, value) => { state[name] = value; bump(); };

function Resume() { return <div className="mb-24"><div><div className="flex mb-8"><p className="text-14 font-medium"><span className="font-bold">Resume</span> <span className="font-normal">{shape.resumeRequired ? 'Required' : 'Optional'}</span></p></div>
  <input type="file" name={full ? undefined : 'resume'} accept=".pdf,.doc,.docx" className="sr-only" onChange={(event) => { const [file] = event.target.files; if (!file) return; if (!full) return change('resume', file.name); busy = true; bump(); setTimeout(() => { busy = false; state.resume = file.name; modal = true; prefill(); bump(); }, hostile.slow ? 6000 : 1100); }} />
  {state.resume ? <div className="flex"><Input readOnly value={state.resume} aria-label="Resume" /><button type="button" aria-label="Remove resume">x</button></div> : <button type="button" disabled={busy}>{busy ? 'Uploading...' : 'Upload'}</button>}</div>{full ? <p>Review this section as it may be pre-filled from a resume.</p> : null}
  {modal ? <div role="dialog" className="fixed"><h3>Resume Uploaded</h3><p>Part of your application have been filled using your resume. Some details may need updating.</p><button type="button" onClick={() => { modal = false; bump(); }}>Continue</button></div> : null}</div>; }
function prefill() {   // the whole form is rewritten from what the reader thinks it found
  if (!parsed) return;
  const day = (when) => when ? when.replace(/^(\d\d)\/(\d{4})$/, '$2-$1-01') : '';
  for (const [name, value] of Object.entries({ firstName: parsed.first, lastName: parsed.last, phone: phone(parsed.phone || ''), city: parsed.city })) if (value) { state[name] = value; wrote[name] = value; }
  state.experience = parsed.jobs.map((job, i) => { const row = { ...blankJob(), title: job.title, employer: job.company, startDate: day(job.start), endDate: day(job.end), description: job.duties }; for (const [name, value] of Object.entries(row)) if (value) wrote[`experience[${i}].${name}`] = value; return row; });
  state.education = parsed.schools.map((one, i) => { const row = { ...blankSchool(), school: one.school, qualification: one.degree?.replace(/ Degree$/, '').replace(/^High School.*/, 'High School') || '' }; for (const [name, value] of Object.entries(row)) if (value) wrote[`education[${i}].${name}`] = value; return row; });
}

function Schedule({ value, onChange }) {
  const rows = value?.length ? value : DAYS.map((day) => ({ day, startHour: '', endHour: '', allDay: false }));
  const edit = (i, change_) => onChange(rows.map((row, at) => at === i ? { ...row, ...change_ } : row));
  return <div><p>Select a preset to fill the schedule below. You can adjust any day.</p><div className="flex">{['Anytime', 'Weekdays', 'Weeknights', 'Weekends'].map((name) => <label key={name} className="font-bold"><input type="checkbox" className="sr-only peer" checked={false} onChange={() => onChange(rows.map((row) => { const inWeek = !/^S/.test(row.day); return name === 'Anytime' ? { ...row, allDay: true, startHour: '', endHour: '' } : (name === 'Weekends') !== inWeek ? { ...row, allDay: false, startHour: name === 'Weeknights' ? '6:00 PM' : '8:00 AM', endHour: name === 'Weeknights' ? '11:00 PM' : '6:00 PM' } : { ...row, allDay: false, startHour: '', endHour: '' }; }))} /><span>{name}</span></label>)}</div>
    <div className="space-y-8">{rows.map((row, i) => <div key={row.day} className="border border-neutral-light rounded-8 px-16 py-16"><div className="flex items-center gap-8"><span className="text-14 w-[100px]">{row.day}</span>
      {row.allDay ? <span>Available All Day</span> : <><List value={row.startHour} placeholder="Start" options={HOURS} onChange={(hour) => edit(i, { startHour: hour, endHour: HOURS.indexOf(row.endHour) <= HOURS.indexOf(hour) ? '' : row.endHour })} /><span>—</span><List value={row.endHour} placeholder="End" options={row.startHour ? HOURS.slice(HOURS.indexOf(row.startHour) + 1) : HOURS} onChange={(hour) => edit(i, { endHour: hour })} /></>}
      <Check checked={row.allDay} onChange={(event) => edit(i, { allDay: event.target.checked, startHour: '', endHour: '' })} label="All Day" /></div></div>)}</div></div>;
}
function Question({ one }) {
  const title = <><b>{hostile.labels ? ' ' + one.label.replace(/ /, '\u00a0') + '  ' : one.label}</b>{one.optional ? <Optional /> : null}</>, value = state.answers[one.id], put = (next) => { state.answers[one.id] = next; bump(); };
  if (one.type === 'Text') return <Area label={title} rows={4} placeholder="Enter an answer" value={value || ''} onChange={(event) => put(event.target.value)} />;
  if (one.type === 'Calendar') return <div><p className="text-14 mb-8">{title}</p><div data-testid="date-picker"><button type="button" aria-label="Open calendar">{value || 'MM/DD/YYYY'}</button></div></div>;   // a calendar of buttons
  if (one.type === 'Slider') return <div><p>{title}</p><input type="range" min="0" max="100" value={value ?? 0} onChange={(event) => put(+event.target.value)} /><p>{value ?? 0}</p></div>;
  if (one.type === 'TimeAvailability') return <div><p className="mb-4">{title}</p><Schedule value={value} onChange={put} /></div>;
  if (one.type === 'Signature') return <div><p className="mb-8">{title}</p><div className="relative"><canvas width="300" height="100" /><button type="button">Clear</button></div><p>Drag the cursor for a signature.</p></div>;
  if (one.type === 'Video') return <div><p className="mb-4">{title}</p><div className="ziggeo-apploi-theme" /></div>;
  if (one.type === 'MultipleChoice' && one.multi) return <div><p className="mb-8">{title}</p><Search label={one.label} hideLabel many options={one.options.map((each) => ({ value: each, label: each }))} value={value || []} placeholder="Search or Select..." onChange={(each) => put((value || []).includes(each) ? value.filter((other) => other !== each) : [...(value || []), each])} /></div>;
  return <div className="w-full"><p className="mb-8">{title}</p><List label={one.label} hideLabel value={value || ''} placeholder="Select" options={one.options} onChange={put} /></div>;
}

const Terms = () => <Check checked={state.agreed} onChange={(event) => change('agreed', event.target.checked)} label={<>I agree to the <a href="#">Terms of Use</a>, <a href="#">Cookies</a> and <a href="#">Privacy Policy</a>. I also consent to receive SMS messages from Harbor Co</>} />;
const Send = () => <button type="submit" className="w-full mt-16">Submit Application</button>;
const text = (name, label, more = {}) => <Input label={label} name={name} value={state[name]} onChange={(event) => change(name, more.shape ? more.shape(event.target.value) : event.target.value)} {...more.props} />;
const row = (group, i, name) => ({ value: state[group][i][name], onChange: (event) => { state[group][i][name] = event.target.value; bump(); } });
function App() {
  const [, tick] = useReducer((n) => n + 1, 0); bump = tick;
  const submit = (event) => { event.preventDefault(); window.sent++; };
  if (!full) return <div className="w-full"><form className="space-y-16" key={redraw} onSubmit={submit}><h2>Apply Instantly</h2><input type="hidden" name="jobId" value="1" />{text('firstName', 'First name')}{text('lastName', 'Last name')}{text('email', 'Email', { props: { type: 'email', placeholder: 'you@example.com' } })}{text('phone', <><b>Phone</b> <span>Optional</span></>, { props: { type: 'tel', placeholder: '(XXX) XXX-XXXX' } })}<Resume /><Terms /><Send /></form></div>;
  return <div className="w-full"><nav aria-label="Breadcrumb"><a href="#">All Jobs</a></nav><h1>Apply For This Role</h1><form key={redraw} onSubmit={submit}><Resume />
    <div className="mb-24"><h3>Personal Details</h3><div className="grid">{text('firstName', 'First name')}{text('lastName', 'Last name')}{text('email', 'Email', { props: { type: 'email', readOnly: true, disabled: true } })}<div data-field="phone"><Input label="Mobile" type="tel" autoComplete="tel" placeholder="(XXX) XXX-XXXX" value={state.phone} onChange={(event) => change('phone', phone(event.target.value))} /></div>{text('street', 'Street Address')}{text('city', 'City')}<div data-field="state"><Search label="State" placeholder="Select" options={STATES} value={state.state} onChange={(value) => change('state', value)} /></div>{text('zipCode', 'ZIP Code')}</div></div>
    <div className="mb-24"><button type="button"><h3>Education</h3></button><p>Review this section as it may be pre-filled from a resume.</p>{state.education.map((_, i) => <div key={i} className="mb-16" data-field={`education.${i}.school`}><div><p className="uppercase">School {i + 1}</p></div><div className="border"><div className="grid"><Input label="School Name" {...row('education', i, 'school')} /><List label="Education Level" placeholder="Select" value={state.education[i].qualification} options={common.education.entry[1].options} onChange={(value) => { state.education[i].qualification = value; bump(); }} /><Input label="Start Date" type="date" {...row('education', i, 'startDate')} /><Input label="End Date" type="date" {...row('education', i, 'endDate')} /><Input label={<>Major<Optional /></>} {...row('education', i, 'major')} /><List label="Graduated" value={state.education[i].graduated} options={['Yes', 'No']} onChange={(value) => { state.education[i].graduated = value; bump(); }} /></div></div></div>)}<button type="button" onClick={() => window.add('education')}>+ Add Another School</button></div>
    <div className="mb-24"><button type="button"><h3>Experience</h3></button><p>Review this section as it may be pre-filled from a resume.</p>{state.experience.map((one, i) => <div key={i} className="mb-16" data-field={`experience.${i}.title`}><div><p className="uppercase">Role {i + 1}</p></div><div className="border"><div className="grid"><Input label="Job Title" {...row('experience', i, 'title')} /><Input label="Employer Name" {...row('experience', i, 'employer')} /><Input label="Start Date" type="date" {...row('experience', i, 'startDate')} /><Input label="End Date" type="date" disabled={one.current} {...row('experience', i, 'endDate')} /></div><div className="mt-16"><Area label="Description" placeholder="Responsibilities" {...row('experience', i, 'description')} /></div><div className="mt-16"><Check checked={one.current} onChange={(event) => { one.current = event.target.checked; bump(); }} label="This is my current role" /></div></div></div>)}<button type="button" onClick={() => window.add('experience')}>+ Add Another Role</button></div>
    {shape.questions.length ? <div className="mb-24"><div><h3>Role-Specific Questions</h3></div><div className="space-y-24">{shape.questions.map((one) => <div key={one.id} data-field={`question.${one.id}`}><Question one={one} /></div>)}</div></div> : null}
    <div className="mt-24"><Terms /><Send /></div></form></div>;
}

const week = (rows) => (rows || []).filter((one) => one.allDay || one.startHour || one.endHour).map((one) => `${one.day} ${one.allDay ? 'all day' : `${one.startHour}-${one.endHour}`}`).join('; ');
const answer = (one) => { const value = state.answers[one.id]; return one.type === 'TimeAvailability' ? week(value) : Array.isArray(value) ? value.join(', ') : value === undefined ? '' : String(value); };
const flat = () => { const out = {}; for (const { id } of common[full ? 'full' : 'quick']) if (!(full && id === 'email')) out[id] = state[id] === true ? 'Yes' : state[id] || ''; if (full) { for (const group of ['education', 'experience']) state[group].forEach((one, i) => { for (const [name, value] of Object.entries(one)) out[`${group}[${i}].${name}`] = value === true ? 'Yes' : value || ''; }); for (const one of shape.questions) out['q' + one.id] = answer(one); } return out; };
window.truth = flat;
window.needed = () => { const now = flat(), label = (id) => [...common.full, ...common.quick].find((each) => each.id === id)?.label || shape.questions.find((one) => 'q' + one.id === id)?.label || common[id.split('[')[0]]?.entry.find((each) => each.id === id.split('.')[1])?.label;
  return Object.keys(now).filter((id) => !now[id] && !(id === 'resume' && !shape.resumeRequired) && !(id === 'phone' && !full) && !/\.(major|current)$/.test(id) && !(/endDate$/.test(id) && now[id.replace('endDate', 'current')] === 'Yes') && !shape.questions.find((one) => 'q' + one.id === id)?.optional).map((id) => ({ id, label: label(id) })); };
window.finish = () => {}; window.go = () => false; window.pageName = () => shape.apply;
window.groups = () => full ? [{ id: 'education', count: state.education.length }, { id: 'experience', count: state.experience.length }] : [];
window.add = (id) => { if (id === 'education') { wrote[`education[${state.education.length}].graduated`] = 'Yes'; state.education.push(blankSchool()); } else state.experience.push(blankJob()); bump(); return true; };
if (hostile.redraw) setTimeout(() => { redraw++; bump(); }, 2600);
if (hostile.revert) setTimeout(() => { state.lastName = 'Reverted by the page'; wrote.lastName = state.lastName; bump(); }, 3200);
setTimeout(() => { createRoot(document.getElementById('root')).render(<App />); setTimeout(() => { document.documentElement.dataset.ready = '1'; }, 60); }, hostile.slow ? 1500 : 0);
