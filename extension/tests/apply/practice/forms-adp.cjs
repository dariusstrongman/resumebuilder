// Nine practice forms of ADP Workforce Now, each a wizard of several pages. "Harbor Co" is invented; the questions and the job blocks are ours.
const fs = require('fs'), path = require('path'), { asks, contact, job, school } = require('./asks.cjs');
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '../sites/adp/shapes.json')))['adp-01'].pages[0].fields;
const KIND = { yesno: 'sdfradio', select: 'sdfradio', tick: 'sdfradio', text: 'text', textarea: 'textarea' }, SIGNUP = '+1 202 555 0143';
const RIGHT = { personalInfomationMiddleName: contact.middle, PersonalAddress_country: contact.country, PersonalAddress_address_line1: contact.street, PersonalAddress_address_line2: contact.street2, PersonalAddress_city: contact.city, PersonalAddress_state: contact.state, PersonalAddress_postalCode: contact.zip };
const GIVEN = { personalInfomationFirstName: (p) => p.first, personalInfomationLastName: (p) => p.last, personalInfomationEmail: (p) => p.email, personalInfomationMobileNumberError: () => SIGNUP };
function build(name, n, { pages = [], selfid = false, work = 0, after = 'thanks', slow = 0, hostile }) {
  let count = 0; const fields = [];
  const own = (each) => { const id = `question_${count++}`; fields.push({ ...each, id }); return { id, kind: KIND[each.kind], label: each.label, required: !!each.required, date: each.date, ...(KIND[each.kind] === 'sdfradio' ? { options: each.options || ['I agree', 'I do not agree'] } : {}) }; };
  const personal = { step: 'personal', title: 'Personal Information', fields: base };
  fields.push(...base.map((each) => ({ ...each, a: RIGHT[each.id], ...(GIVEN[each.id] ? { page: GIVEN[each.id] } : {}) })), { id: 'resumeFile', label: 'Resume', required: true, a: contact.resume }, { id: 'optOut', label: 'I want to opt out' });
  const blocks = Array.from({ length: work }, (_, at) => { const j = job(at), text = (label, a, more) => own({ kind: 'text', label, a, ...more }); return [{ id: 'h' + at, kind: 'head', label: `Work Experience ${at + 1}` }, text('Employer', j.company), text('Job Title', j.title), text('Start Date', () => [], { date: true }), text('End Date', () => [], { date: true }), text('Reason for leaving', j.leaving)]; }).flat();
  if (work) { const s = school(0); blocks.push({ id: 'hs', kind: 'head', label: 'Education' }, own({ kind: 'text', label: 'School Name', a: s.name }), own({ kind: 'text', label: 'Field of Study', a: s.field })); }
  const shape = { job: 'Practice job ' + n, url: `https://workforcenow.adp.com/mascsr/applicant/mdf/recruitment/postLogin.html?cid=harbor-practice-${n}&ccId=19000101_000001&lang=en_US&jobId=${7000 + n}`,
    pages: [personal, { step: 'resume', title: 'Resume', fields: [] }, ...(work ? [{ step: 'history', title: 'Work Experience', fields: blocks }] : []), ...pages.map((ids) => ({ step: 'questions', title: 'Questions', fields: ids.split(' ').map((id) => own(asks[id])) }))] };
  if (selfid) { const g = { id: 'vsidGender', kind: 'react', label: 'Gender', options: ['Male', 'Female', 'I decline to say'] }, e = { id: 'vsidEthinicity', kind: 'react', label: 'Ethnicity', options: ['Hispanic or Latino', 'Not Hispanic or Latino', 'I decline to say'] };
    shape.pages.push({ step: 'selfid', title: 'Voluntary Self-ID', fields: [g, e] }); fields.push({ ...g, a: ({ facts }) => ({ man: ['Male'], woman: ['Female'], decline: ['I decline to say'] })[facts.gender] || [] }, { ...e, a: ({ facts: { race } }) => race === 'decline' ? ['I decline to say'] : !race ? [] : race.includes('hispanic') ? ['Hispanic or Latino'] : ['Not Hispanic or Latino'] }); }
  const attest = [{ id: 'self_att_agree_chk', kind: 'checkbox', label: 'Yes, I agree to sign electronically.', required: true, stop: true }, { id: 'electronicSignature', kind: 'text', label: 'Please type your full name.', required: true, stop: true }];
  shape.pages.push({ step: 'review', title: 'Review Your Application', fields: [] }, { step: 'attest', title: 'Self-Attest & Submit', fields: attest }); fields.push(...attest);
  return { name, job: shape.job, url: shape.url, shape, fields, after, slow, hostile };
}
module.exports = Object.fromEntries(Object.entries({
  'short': {},
  'yes-and-no': { pages: ['auth sponsor over18 driver transport worked'], after: 'thanks-signin' },
  'work-history': { pages: ['auth'], work: 2 },
  'voluntary': { pages: ['auth relatives'], selfid: true, after: 'thanks-slow' },
  'legal': { pages: ['auth certify terms'] },
  'record-and-health': { pages: ['felony crime crimeText functions vaccine medical background drugtest'], after: 'invalid' },
  'dates-and-license': { pages: ['startDate rnNumber pay heard'], after: 'oops' },
  'slow': { pages: ['over21 relocate'], slow: 4000, hostile: { slow: true } },
  'long': { pages: ['auth sponsor over18 driver transport relocate weekends nights lift education', 'heard why worked relatives referrer years under18 notAuth fired boss emergencyName referencePhone', 'felony birth ssn terms'], work: 1, selfid: true, after: 'silent' }
}).map(([name, more], n) => [name, build(name, n + 1, more)]));
