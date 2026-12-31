// Nine practice forms of UKG Pro Recruiting. "Harbor Co" is invented; the questions are ours.
const fs = require('fs'), path = require('path'), { asks, contact, job, school } = require('./asks.cjs');
const common = JSON.parse(fs.readFileSync(path.join(__dirname, '../sites/ukg/common.json')));
const KIND = { yesno: 'radio', select: 'radio', tick: 'radio', text: 'textarea', textarea: 'textarea' }, SOURCE = { Indeed: 'Indeed', LinkedIn: 'LinkedIn', 'Company site': 'Company Website' };
const RIGHT = { MiddleName: contact.middle, Phone: contact.phone, Country: contact.country, AddressLine1: contact.street, AddressLine2: contact.street2, City: contact.city, State: contact.state, PostalCode: contact.zip };
const HISPANIC = ({ facts: { race } }) => race === 'decline' ? ['I decline to say'] : !race ? [] : race.includes('hispanic') ? ['Hispanic/Latino'] : ['Not Hispanic/Latino'];   // the setting offers "Hispanic or Latino" beside the others and takes several: left out means no
const today = () => new Date().toISOString().slice(0, 10);
function build(name, n, { questions, after = 'thanks', slow = 0, hostile, rows, ...more }) {
  const guid = (k) => `${k}0000000-0000-4000-8000-0000000004${String(n).padStart(2, '0')}`, list = questions.split(' ').filter(Boolean).map((id) => ({ id, ...asks[id] }));
  const shape = { url: `https://recruiting.ultipro.com/HAR10${40 + n}HBCO/JobBoard/${guid(0)}/OpportunityApply?opportunityId=${guid(1)}`, job: 'Practice job ' + n, resumeRequired: true, address: true, availability: null, referral: false, eeo: false, relocate: false, start: false, phone: true, captcha: false, ...more,
    questions: list.map(({ kind, label, options, required }) => ({ kind: KIND[kind], label, required: !!required, ...(KIND[kind] === 'radio' ? { options: options || ['I agree', 'I do not agree'] } : {}) })) };
  const fields = [{ id: 'documents', label: 'Attached file', a: contact.resume, required: true }, ...(shape.address ? common.contact.filter(({ kind }) => !/shown|readonly/.test(kind)).map((each) => ({ ...each, a: RIGHT[each.id], phone: /Phone/.test(each.id) })) : []), { ...common.questions[0], a: ({ here }) => [SOURCE[here.heard]].filter(Boolean) },
    ...(shape.referral ? [{ ...common.referral, a: ({ here }) => ({ no: ['No'], yes: ['Yes'] })[here.referral] || [] }] : []), ...(shape.start ? [{ ...common.start, id: 'start', label: 'When can you start?', a: (p) => p.startDate ? [p.startDate] : [], page: today }] : []), ...(shape.relocate ? [{ ...common.relocate, id: 'WillingToRelocate', a: () => [] }] : []),
    ...(shape.availability ? [{ id: 'availability_days', label: 'Which days are you available to work?' }, { id: 'notes', label: 'Notes' }] : []), ...(shape.eeo ? [{ id: 'Gender', label: 'Gender', required: true, a: ({ facts }) => ({ man: ['Male'], woman: ['Female'], decline: ['I decline to say'] })[facts.gender] || [] }, { id: 'HispanicOrigin', label: 'Ethnic Origin', required: true, a: HISPANIC }] : []), ...list.map((each, i) => ({ ...each, id: 'q' + i }))];
  const entries = (p) => [...p.jobs.flatMap((_, at) => { const j = job(at); return Object.entries({ title: j.title, company: j.company, location: j.place, fromMonth: j.startMonth, fromYear: j.startYear, toMonth: j.endMonth, toYear: j.endYear, description: j.duties }).map(([id, a]) => ({ id: `work${at}.${id}`, label: common.work.entry.find((each) => each.id === id).label, a, required: /title|company/.test(id) })); }),
    ...p.schools.flatMap((one, at) => { const s = school(at); return ['school', 'degree', 'major', 'minor', 'fromMonth', 'fromYear', 'toMonth', 'toYear'].map((id) => ({ id: `school${at}.${id}`, label: common.school.entry.find((each) => each.id === id).label, required: /school|degree/.test(id), a: { school: s.name, degree: s.degree, major: (q) => s.field(q).filter((each) => common.school.entry.find(({ id }) => id === 'major').options.includes(each)), toYear: (q) => /highschool|ged/.test(one.kind) ? [] : s.endYear(q) }[id] })); }),
    ...(p.licenses || []).flatMap((one, at) => Object.entries({ name: one.name, number: one.number, renewal: one.expires, achieved: '' }).map(([id, value]) => ({ id: `license${at}.${id}`, label: common.license.entry.find((each) => each.id === id).label, required: id === 'name', a: () => value ? [value] : [] })))];
  return { name, job: shape.job, url: shape.url, shape, common, fields, entries, after, slow, hostile, rows };
}
module.exports = Object.fromEntries(Object.entries({
  'short': { questions: '', address: false, rows: 0 },
  'yes-and-no': { questions: 'auth sponsor over18 driver transport worked', rows: 0, after: 'thanks-signin' },
  'editors': { questions: 'auth', relocate: true },
  'availability': { questions: 'weekends nights lift hours', availability: 'days', referral: true, start: true, rows: 1 },
  'voluntary': { questions: 'auth relatives', eeo: true, rows: 0, after: 'thanks-slow' },
  'signature-and-legal': { questions: 'auth certify terms sign signDate', rows: 0 },
  'record-and-health': { questions: 'felony crime crimeText functions vaccine medical background drugtest', rows: 0, after: 'invalid' },
  'slow-redraw': { questions: 'over21 relocate rnNumber', slow: 4000, hostile: { slow: true, redraw: true }, rows: 0, after: 'oops' },
  'long': { questions: 'auth sponsor over18 driver transport relocate weekends nights lift education heard why worked relatives referrer years under18 notAuth fired boss emergencyName referencePhone felony birth terms sign', availability: 'days', referral: true, start: true, eeo: true, rows: 2, after: 'silent' }
}).map(([name, more], n) => [name, build(name, n + 1, more)]));
