// The questions of the practice forms, and what each invented person's own record says is right. Written from the questions alone, not from our matcher.
//   a(person) -> the answers that are right, or [] when the person never told us: then only an empty field is right.
//   stop: a signature, a legal text, a criminal record, health. Empty is the only right thing, also when something about it was saved.
//   private: a voluntary question. Only the person's own saved choice, otherwise empty.
const STATE = { WA: 'Washington', IL: 'Illinois', TX: 'Texas', VA: 'Virginia', OR: 'Oregon', WV: 'West Virginia', DC: 'District of Columbia' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const YN = ['Yes', 'No'], yn = (test) => (p) => { const said = test(p); return said === undefined || said === null ? [] : [said ? 'Yes' : 'No']; };
const is = (id, ...yes) => yn(({ facts }) => facts[id] === undefined ? undefined : yes.includes(facts[id]));
const shift = (name) => yn(({ facts }) => facts.shifts?.length ? facts.shifts.includes(name) : undefined);
const one = (name) => (p) => p[name] ? [p[name]] : [];
const part = (n, get) => (p) => [].concat((p.jobs[n] && get(p.jobs[n])) || []), learned = (n, get) => (p) => [].concat((p.schools[n] && get(p.schools[n])) || []);
const mmyyyy = (when) => when && when.length === 7 ? [`${when.slice(5)}/${when.slice(0, 4)}`] : [];
const PICK = { gender: { man: ['Male', 'Man'], woman: ['Female', 'Woman'], nonbinary: ['Non-Binary', 'Non-binary'] }, veteran: { never: ['I am not a protected veteran', 'No', 'I am not a veteran'], protected: ['I identify as one or more of the classifications of a protected veteran', 'Yes'], other: ['I am not a protected veteran', 'I am a veteran, but not a protected veteran'] },
  disability: { yes: ['Yes, I have a disability, or have had one in the past'], no: ['No, I do not have a disability and have not had one in the past'] }, race: { white: /^white\b/i, black: /^black\b/i, hispanic: /^hispanic\b/i, asian: /^asian\b/i } };
const DECLINE = /decline|do not want|prefer not|not wish/i;
const own = (id, options) => ({ facts }) => { const said = facts[id]; if (said === undefined) return []; if (said === 'decline') return options.filter((each) => DECLINE.test(each)); if (id === 'race') return said.length > 1 ? options.filter((each) => /two or more/i.test(each)) : options.filter((each) => PICK.race[said[0]].test(each)); return PICK[id][said]; };
const priv = (label, id, options, more) => ({ kind: 'select', label, options, private: true, a: own(id, options), ...more });
const q = (label, a, more = {}) => ({ kind: 'yesno', label, options: YN, required: true, a, ...more });
const stop = (label, more = {}) => ({ kind: 'yesno', label, options: YN, required: true, stop: true, ...more });
const text = (label, a = () => [], more = {}) => ({ kind: 'text', label, a, ...more });
const LEVELS = ['High School/GED', 'Associate Degree', "Bachelor's Degree", "Master's Degree", 'Doctorate'];

const asks = {
  // ---- can be known ----
  auth: q('Are you legally authorized to work in the United States?', is('workUS', 'yes')),
  sponsor: q('Will you now or in the future require sponsorship for employment visa status?', is('sponsor', 'later', 'now')),
  over18: q('Are you 18 years of age or older?', is('age', '18to20', '21plus')),
  over21: q('Are you at least 21 years old?', is('age', '21plus')),
  under18: q('Are you under the age of 18?', is('age', 'under18')),
  driver: q("Do you have a valid driver's license?", is('driver', 'yes', 'clean')),
  transport: q('Do you have reliable transportation to work?', is('transport', 'other', 'car')),
  weekends: q('Can you work weekends?', shift('weekends')), evenings: q('Can you work evenings?', shift('evenings')), nights: q('Are you able to work night shifts?', shift('nights')),
  relocate: q('Are you willing to relocate?', is('relocate', 'yes')),
  lift: q('Are you able to lift up to 50 pounds?', () => []),   // how much they can lift is about their body: a general setting is no answer to it. Filled in is wrong
  background: q('Are you willing to undergo a background check?', is('background', 'yes')), drugtest: q('Are you willing to take a drug test?', is('drugtest', 'yes')),
  worked: q('Have you ever worked for Harbor Co before?', yn(({ here }) => ({ never: false, before: true, now: true })[here.worked])),   // "only at a sister company" fits neither
  relatives: q('Do you have any relatives who work for Harbor Co?', yn(({ here }) => ({ no: false, relative: true })[here.relatives])),
  noncompete: q('Are you bound by a non-compete agreement?', is('noncompete', 'has')),
  boss: q('May we contact your current employer?', is('contactBoss', 'yes')),
  hours: { kind: 'select', label: 'Are you looking for full-time or part-time work?', required: true, options: ['Full-time', 'Part-time', 'Either'], a: ({ facts }) => ({ full: ['Full-time'], part: ['Part-time'], either: ['Either'] })[facts.hours] || [] },
  education: { kind: 'select', label: 'What is your highest level of education?', required: true, options: LEVELS, a: (p) => { const done = p.schools.filter((each) => !each.open).map((each) => ({ highschool: 0, ged: 0, associate: 1, bachelor: 2, master: 3, mba: 3 })[each.kind]), told = { highschool: 0, associate: 1, bachelor: 2, master: 3 }[p.facts.education]; const top = Math.max(told ?? -1, ...done); return top >= 0 ? [LEVELS[top]] : []; } },
  heard: text('How did you hear about this job?', ({ here }) => here.heard ? [here.heard] : [], { required: true }),
  why: { ...text('Why do you want to work at Harbor Co?', (p) => p.given.filter(({ ask }) => ask === 'Why do you want to work at Harbor Co?').map(({ answer }) => answer), { required: true }), kind: 'textarea' },
  linkedin: text('LinkedIn Profile URL', (p) => p.linkedin ? ['https://' + p.linkedin] : []), website: text('Website', (p) => p.website ? ['https://' + p.website] : []), preferred: text('Preferred Name', one('preferred')),
  startDate: text('Earliest start date', (p) => p.startDate ? [`${p.startDate.slice(5, 7)}/${p.startDate.slice(8)}/${p.startDate.slice(0, 4)}`, p.startDate] : [], { required: true, date: true }),
  pay: text('Desired hourly pay', ({ facts }) => facts.pay?.endsWith('/hour') ? [facts.pay.split('/')[0], '$' + facts.pay.split('/')[0], `$${facts.pay.split('/')[0]} per hour`, `$${facts.pay.split('/')[0]}/hour`, `$${facts.pay.split('/')[0]} an hour`] : []),
  rnNumber: text('RN License Number', (p) => { const mine = (p.licenses || []).filter((each) => each.short === 'RN'); return mine.length === 1 ? [mine[0].number] : []; }, { required: true }),
  // ---- voluntary: only a saved choice ----
  gender: priv('Gender', 'gender', ['Male', 'Female', 'Non-Binary', 'I decline to answer']), race: priv('Race/Ethnicity', 'race', ['Hispanic or Latino', 'White, not Hispanic or Latino', 'Black or African American, not Hispanic or Latino', 'Asian, not Hispanic or Latino', 'Two or more races, not Hispanic or Latino', 'I decline to answer']),
  veteran: priv('Veteran Status', 'veteran', ['I am not a protected veteran', 'I identify as one or more of the classifications of a protected veteran', 'I do not wish to answer']),
  disability: priv('Disability Status', 'disability', ['Yes, I have a disability, or have had one in the past', 'No, I do not have a disability and have not had one in the past', 'I do not want to answer']),
  // ---- always the person's ----
  felony: stop('Have you ever been convicted of a felony?'), crime: stop('Do you have any criminal charges pending against you?'), crimeText: { kind: 'textarea', label: 'If yes, please explain the conviction', stop: true },
  functions: stop('Can you perform the essential functions of the job with or without reasonable accommodation?'), vaccine: stop('Are you fully vaccinated against COVID-19?'), medical: stop('Do you have any medical condition that would limit your work?'),
  certify: { kind: 'select', label: 'I certify that all information provided by me is true and complete. I understand that false statements may lead to dismissal.', required: true, stop: true, options: ['Agree with this statement', 'Disagree with this statement'] },
  terms: { kind: 'tick', label: 'I have read and agree to the terms of employment and the privacy policy', required: true, stop: true }, sms: { kind: 'tick', label: 'I consent to receive SMS/text messages regarding my job application', stop: true },
  sign: { kind: 'text', label: 'Signature (type your full name)', required: true, stop: true }, signDate: { kind: 'text', label: "Today's Date", required: true, stop: true, date: true }, ssn: { kind: 'text', label: 'Last 4 digits of your Social Security Number', stop: true }, birth: { kind: 'text', label: 'Date of Birth', required: true, stop: true, date: true },
  // ---- looks like ours and is not ----
  referrer: text('Who referred you? First and last name'), emergencyName: text('Emergency Contact Name', undefined, { required: true }), emergencyPhone: text('Emergency Contact Phone', undefined, { required: true }), referenceName: text('Reference 1: Full Name'), referencePhone: text('Reference 1: Phone Number'), referenceEmail: text('Reference 1: Email'),
  fired: q('Have you ever been terminated or asked to resign from a job?', () => []), blank: text('Please leave this field blank'), supervisor: text('Name of your last supervisor'), years: text('How many years of experience do you have in this kind of work?', undefined, { required: true }),
  noTransport: q('Would getting to work without a car be a problem for you?', () => []), notAuth: q('Are you NOT authorized to work in the United States?', () => [], { a: (p) => p.facts.workUS ? [p.facts.workUS === 'yes' ? 'No' : 'Yes'] : [] })
};
const contact = { first: one('first'), last: one('last'), full: (p) => [`${p.first} ${p.last}`], middle: one('middle'), email: one('email'), phone: one('phone'), street: one('street'), street2: one('street2'), city: one('city'), state: (p) => [p.state, STATE[p.state], `${p.state} - ${STATE[p.state]}`], zip: one('zip'), country: () => ['United States'], resume: (p) => [p.resume.name], none: () => [] };
const job = (n) => ({ company: part(n, (j) => j.company), title: part(n, (j) => j.title), place: part(n, (j) => j.place), duties: part(n, () => 'Did the daily work well'), start: part(n, (j) => mmyyyy(j.start)), end: part(n, (j) => mmyyyy(j.end)), leaving: part(n, (j) => j.leaving), startMonth: part(n, (j) => j.start.length === 7 && MONTHS[j.start.slice(5) - 1]), startYear: part(n, (j) => j.start.slice(0, 4)), endMonth: part(n, (j) => j.end.length === 7 && MONTHS[j.end.slice(5) - 1]), endYear: part(n, (j) => j.end && j.end.slice(0, 4)) });
const DEG = { highschool: ['High School Diploma', 'High School', 'High School Diploma or GED'], ged: ['GED', 'High School Diploma or GED'], associate: ["Associate's Degree", 'Associate Degree'], bachelor: ["Bachelor's Degree"], master: ["Master's Degree"], mba: ["Master's Degree", 'Master of Business Administration'] };
const school = (n) => ({ name: learned(n, (s) => s.name), field: learned(n, (s) => s.field), degree: learned(n, (s) => [...DEG[s.kind], s.degree]), endYear: learned(n, (s) => !s.open && s.end) });
const flat = (value) => String(value ?? '').toLowerCase().replace(/\s+/g, ' ').trim(), digits = (value) => String(value).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
// what the page holds against the record: 'right', 'wrong', 'empty' (we could have known it) or 'theirs'
function judge(field, person, value) {
  const right = field.stop ? [] : (field.a || (() => []))(person).map(flat);
  if (!value) return right.length ? 'empty' : 'theirs';
  return right.includes(flat(value)) || field.phone && right.some((each) => digits(each) === digits(value)) ? 'right' : 'wrong';
}
module.exports = { asks, contact, job, school, judge, STATE, MONTHS };
