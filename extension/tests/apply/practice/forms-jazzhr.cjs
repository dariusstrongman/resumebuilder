// Fourteen practice forms of JazzHR. All companies are "Harbor Co". Which questions real employers ask was read from ../sites/jazzhr/shapes.json;
// the wording here is our own.
const { asks, contact, job, school } = require('./asks.cjs');
const base = (need = true) => [{ id: 'first', kind: 'text', label: 'First Name', required: true, a: contact.first }, { id: 'last', kind: 'text', label: 'Last Name', required: true, a: contact.last }, { id: 'email', kind: 'email', label: 'Email Address', required: true, a: contact.email }, { id: 'phone', kind: 'tel', label: 'Phone', required: need, phone: true, a: contact.phone },
  { id: 'street', kind: 'text', label: 'Address', a: contact.street }, { id: 'city', kind: 'text', label: 'City', a: contact.city }, { id: 'state', kind: 'text', label: 'State/Province', a: contact.state }, { id: 'zip', kind: 'text', label: 'Postal', a: contact.zip }, { id: 'resume', kind: 'file', label: 'Resume', required: true, a: contact.resume }];
const head = (label, more) => ({ kind: 'head', label, id: 'head-' + label, ...more }), words = (label) => ({ kind: 'words', label, id: 'words' });
const get = (names, more) => names.split(' ').map((name) => ({ id: name, ...asks[name], ...more }));
const work = (n, title, more) => { const j = job(n), id = `job${n}`; return [head(title, more), { id: id + 'company', kind: 'text', label: 'Employer', a: j.company }, { id: id + 'title', kind: 'text', label: 'Job Title', a: j.title }, { id: id + 'start', kind: 'text', label: 'Start Date', date: true, a: () => [] }, { id: id + 'end', kind: 'text', label: 'End Date', date: true, a: () => [] }, { id: id + 'leaving', kind: 'text', label: 'Reason for leaving', a: j.leaving }].map((each) => ({ ...each, ...more })); };
const learn = (more) => { const s = school(0); return [head('Education'), { id: 'schoolname', kind: 'text', label: 'School Name', a: s.name }, { id: 'major', kind: 'text', label: 'Field of Study', a: s.field }].map((each) => ({ ...each, ...more })); };
const forms = {
  'short': { fields: base(), after: 'thanks' },
  'short-optional-phone': { fields: [...base(false), ...get('linkedin website')], after: 'thanks-signin' },
  'shop': { fields: [...base(), ...get('over18 weekends evenings hours startDate pay heard')], after: 'thanks' },
  'ticks': { fields: [...base(), ...get('auth sponsor driver transport worked relocate', { look: 'pair' })], after: 'thanks-slow' },
  'own-lists': { fields: [...base(), ...get('auth driver education', { look: 'list' }), ...get('nights')], after: 'thanks' },
  'work-history': { fields: [...base(), ...work(0, 'Work Experience 1'), ...work(1, 'Work Experience 2'), ...learn()], after: 'thanks' },
  'voluntary': { fields: [...base(), ...get('auth'), head('Voluntary Self-Identification'), words('Answering is voluntary and has no effect on your application.'), { ...asks.gender, id: 'gender', fixed: 'eeo_gender' }, { ...asks.race, id: 'race', fixed: 'eeo_race' }, ...get('veteran disability', { look: 'plain' })], after: 'thanks' },
  'signature': { fields: [...base(), ...get('auth certify terms sign signDate')], after: 'thanks' },
  'record-and-health': { fields: [...base(), ...get('felony crime crimeText functions vaccine medical background drugtest')], after: 'thanks' },
  'three-steps': { fields: [...base(), ...get('auth sponsor over18 driver lift', { step: 2 }), ...get('why education', { step: 2 }), ...get('heard certify', { step: 3 })], after: 'thanks' },
  'error-after-send': { fields: [...base(), ...get('auth over21')], after: 'invalid' },
  'slow-redraw': { fields: [...base(), ...get('transport weekends')], after: 'thanks', slow: 5000, redraw: true },
  'turned-round': { fields: [...base(), ...get('under18 notAuth noTransport fired noncompete boss blank supervisor preferred sms')], after: 'oops' },
  'long': { fields: [...base(), ...get('auth sponsor over18 driver transport relocate weekends nights lift hours education startDate heard worked relatives referrer years why'), ...work(0, 'Employment History 1'), ...learn(), head('Emergency Contact'), ...get('emergencyName emergencyPhone'), head('References'), ...get('referenceName referencePhone referenceEmail'), ...get('felony birth ssn terms sign')], after: 'silent' }
};
Object.entries(forms).forEach(([name, form], n) => { form.fields.forEach((field, i) => { field.no = 700000 + n * 100 + i; }); Object.assign(form, { name, job: 'Practice job ' + (n + 1), url: `https://harborco.applytojob.com/apply/PrAcT1ce${String(n).padStart(2, '0')}/Practice-Job` }); });
module.exports = forms;
