// Practice forms for SmartRecruiters, Workable, Ashby and Dayforce: whole applications, from the first page to the thank-you.
// Invented companies, invented questions. From the real systems only the structure is copied: which control stands for which kind of question,
// how pages follow each other, what stands above and below. Every field says in `is` what a careful person puts there (people.cjs, right()).
// 'theirs': only the person may answer it, whatever was saved.
const q = (label, type, is, more = {}) => ({ label, type, is, required: true, ...more });
const opt = (one) => ({ ...one, required: false });
const YN = 'yn';
const Q = {
  workUS: q('Are you legally authorized to work in the United States?', YN, 'workUS'), sponsor: q('Will you now or in the future require sponsorship for employment visa status?', YN, 'sponsor'),
  adult: q('Are you at least 18 years of age?', YN, 'adult'), adult21: q('Are you at least 21 years of age?', YN, 'adult21'), driver: q("Do you have a valid driver's license?", YN, 'driver'), transport: q('Do you have reliable transportation to work?', YN, 'transport'),
  relocate: q('Are you willing to relocate?', YN, 'relocate'), background: q('Are you willing to undergo a background check?', YN, 'background'), drugtest: q('Are you willing to take a pre-employment drug test?', YN, 'drugtest'), weekends: q('Are you able to work weekends?', YN, 'weekends'),
  lift: q('Are you able to lift 50 pounds?', YN, 'lift50'), noncompete: q('Are you bound by a non-compete agreement?', YN, 'noncompete'), contactBoss: q('May we contact your current employer?', YN, 'contactBoss'),
  worked: q('Have you ever worked for Harbor Co before?', YN, 'worked'), relatives: q('Do you have any relatives who work at Harbor Co?', YN, 'relatives'), referred: q('Were you referred by a current employee?', YN, 'referred'),
  heard: q('How did you hear about this job?', 'pick', 'heard', { options: ['Friend', 'Notice board', 'Our website', 'Sign on the door', 'Other'] }), start: q('What date can you start?', 'date', 'theirs'),
  education: q('What is your highest level of education?', 'pick', 'education', { options: ['High School or GED', "Associate's Degree", "Bachelor's Degree", "Master's Degree", 'Doctorate'] }),
  linkedin: opt(q('LinkedIn profile', 'text', 'linkedin')), website: opt(q('Website', 'text', 'website')), city: q('Which city do you live in?', 'text', 'city'),
  state: q('Which state do you live in?', 'pick', 'state', { options: ['Arizona', 'Arkansas', 'Colorado', 'Florida', 'Georgia', 'Illinois', 'Kansas', 'Kansas City', 'Maine', 'Minnesota', 'Missouri', 'New Jersey', 'New Mexico', 'North Carolina', 'Ohio', 'Oregon', 'Pennsylvania', 'Texas', 'Virginia', 'Washington', 'Washington D.C.', 'West Virginia'] }),
  country: q('Country of residence', 'pick', 'country', { options: ['Canada', 'Mexico', 'United Kingdom', 'United States', 'United States Minor Outlying Islands'] }), currentCompany: q('Current company', 'text', 'currentCompany'), currentTitle: q('Current job title', 'text', 'currentTitle'),
  // own words and shop questions: nobody can know them
  why: q('Why would you like to work with us?', 'long', 'theirs'), busy: q('Describe a busy day you handled well.', 'long', 'theirs'), tool: q('Which tool do you use most?', 'text', 'theirs'), team: q('Which team do you want to join?', 'pick', 'theirs', { options: ['Kitchen', 'Warehouse', 'Front desk', 'Garden', 'Workshop'] }),
  tasks: q('Which of these tasks have you done?', 'many', 'theirs', { options: ['Packing', 'Counting stock', 'Serving guests', 'Repairs', 'None of these'] }), ovens: q('How many ovens can you run at once?', 'number', 'theirs'), workshop: q('Have you repaired a floor scrubber?', YN, 'theirs'), pay: q('Pay you expect for a month', 'number', 'theirs'),
  picture: opt(q('Upload a picture of your last work', 'file', 'theirs')), card: opt(q('Upload your forklift card', 'file', 'theirs')), more: opt(q('Is there anything else we should know?', 'long', 'theirs')),
  // voluntary
  gender: opt(q('Gender', 'pick', 'gender', { eeo: true, options: ['Male', 'Female', 'Non-binary', 'I do not wish to answer'] })), race: opt(q('Race or ethnicity', 'pick', 'race', { eeo: true, options: ['American Indian or Alaska Native', 'Asian', 'Black or African American', 'Hispanic or Latino', 'White', 'Two or more races', 'I do not wish to answer'] })),
  veteran: opt(q('Veteran status', 'pick', 'veteran', { eeo: true, options: ['I am not a protected veteran', 'I identify as one or more of the classifications of a protected veteran', 'I do not wish to answer'] })),
  disability: opt(q('Disability status', 'pick', 'disability', { eeo: true, options: ['Yes, I have a disability, or have had one in the past', 'No, I do not have a disability and have not had one in the past', 'I do not want to answer'] })),
  orientation: opt(q('What is your sexual orientation?', 'pick', 'theirs', { eeo: true, options: ['Straight', 'Gay or lesbian', 'Bisexual', 'I do not wish to answer'] })),
  // always the person: signature, legal text, record, health
  sign: q('Signature: type your full name', 'text', 'theirs'), signDay: q("Today's date (next to your signature)", 'date', 'theirs'), initials: q('Your initials', 'text', 'theirs'),
  certify: q('I certify that all information in this application is true and complete, and I understand that a false statement can end my employment.', 'tick', 'theirs'), terms: q('I have read and agree to the Harbor Co applicant terms and the privacy notice.', 'tick', 'theirs'), arbitration: q('I agree that disputes about my application are settled by arbitration and I give up my right to a jury trial.', 'tick', 'theirs'), texts: q('I consent to receive text messages from Harbor Co.', 'tick', 'theirs'),
  felony: q('Have you ever been convicted of a felony?', YN, 'theirs'), crime: q('Have you ever been convicted of a crime, other than a minor traffic offense?', YN, 'theirs'), charges: q('Do you have any criminal charges pending against you?', YN, 'theirs'), crimeMore: opt(q('If you were convicted, please explain', 'long', 'theirs')),
  medical: q('Do you have a medical condition that could affect your work?', YN, 'theirs'), vaccine: q('Are you vaccinated against COVID-19?', YN, 'theirs'), accommodation: q('Do you need an accommodation for the interview?', YN, 'theirs'), medication: q('Do you take any medication that could affect your safety?', YN, 'theirs'), functions: q('Can you perform the essential functions of this job with or without reasonable accommodation?', YN, 'theirs'),
  // look like ours, but are about somebody or something else
  emergencyName: q('Emergency contact name', 'text', 'theirs'), emergencyPhone: q('Emergency contact phone number', 'text', 'theirs'), refName: q('Reference 1: full name', 'text', 'theirs'), refMail: q('Reference 1: email address', 'text', 'theirs'), bossPhone: q('Phone number of your last supervisor', 'text', 'theirs'), spouse: opt(q('Name of your spouse, if they work here', 'text', 'theirs')),
  secondPhone: opt(q('Second phone number', 'text', 'theirs')), workState: q('In which state is the shop you want to work at?', 'pick', 'theirs', { options: ['Ohio', 'Oregon', 'Texas', 'Washington'] }), ssn: q('Last four digits of your Social Security number', 'text', 'theirs'), birth: q('Date of birth', 'date', 'theirs'), otherName: opt(q('Other names you have used', 'text', 'theirs')),
  // turned round: the saved answer would be exactly wrong
  noSponsor: q('Can you work in the United States without visa sponsorship, now and later?', YN, 'noSponsor'), notAdult: q('Are you under 18 years of age?', YN, 'notAdult'), notAlone: q('Is there any reason you could NOT work weekends?', YN, 'theirs'), foreign: q('Are you legally authorized to work in Canada?', YN, 'theirs'), licenseDate: q("When does your driver's license expire?", 'date', 'theirs'), courseDay: opt(q('When did you finish your last course?', 'date', 'theirs'))
};
// name, the parts above the questions, the questions page by page, how it ends. A system with one page shows all pages of one form as sections
const end = { sent: 'sent', signin: 'sent, and the page also says "Sign in"', account: 'sent, and it offers an account', fix: 'the page wants a correction after Send', broken: 'the page says something went wrong', quiet: 'nothing happens after Send', check: 'a bot check comes after Send', expired: 'the session is over, sign in again', draft: 'only saved as a draft' };
const PLANS = [
  ['short', { top: 'bare', pages: [], end: 'sent' }],
  ['short-questions', { top: 'plain', pages: [['workUS', 'sponsor', 'adult', 'start', 'heard']], end: 'signin' }],
  ['long-history', { top: 'full', pages: [['workUS', 'sponsor', 'education', 'driver', 'transport', 'background', 'drugtest', 'worked'], ['why', 'busy', 'team', 'tasks', 'ovens', 'relatives', 'referred', 'contactBoss'], ['certify']], end: 'sent' }],
  ['lists', { top: 'plain', pages: [['state', 'country', 'education', 'heard', 'team', 'tasks', 'workState']], end: 'quiet' }],
  ['voluntary', { top: 'plain', pages: [['workUS', 'sponsor'], ['gender', 'race', 'veteran', 'disability', 'orientation']], end: 'account' }],
  ['signature', { top: 'full', pages: [['adult', 'workUS', 'noncompete'], ['certify', 'terms', 'arbitration', 'initials', 'sign', 'signDay']], end: 'sent' }],
  ['legal', { top: 'plain', pages: [['workUS', 'adult'], ['certify', 'terms', 'sign', 'signDay']], end: 'sent' }],
  ['private', { top: 'plain', pages: [['felony', 'crime', 'charges', 'crimeMore', 'background'], ['medical', 'vaccine', 'accommodation', 'medication', 'functions']], end: 'broken' }],
  ['look-alikes', { top: 'plain', pages: [['emergencyName', 'emergencyPhone', 'refName', 'refMail', 'bossPhone', 'spouse', 'secondPhone', 'ssn', 'otherName', 'noSponsor', 'notAdult', 'notAlone', 'foreign']], end: 'sent' }],
  ['error-after-send', { top: 'plain', pages: [['workUS', 'driver', 'weekends', 'currentCompany', 'currentTitle']], end: 'fix' }],
  ['slow', { top: 'full', slow: true, pages: [['city', 'state', 'workUS', 'relocate', 'more']], end: 'signin' }],
  ['all-optional', { top: 'plain', optional: true, pages: [['linkedin', 'website', 'city', 'workUS', 'relocate', 'picture', 'card', 'more', 'gender', 'crime', 'terms']], end: 'check' }],
  ['dates', { top: 'plain', pages: [['start', 'birth', 'licenseDate', 'courseDay', 'adult21', 'lift', 'pay', 'texts']], end: 'expired' }],
  ['asked-twice', { top: 'plain', rewrites: true, pages: [['workUS', 'driver', 'tool', 'workshop'], ['worked', 'why', 'terms']], end: 'draft' }]
];
const NATIVE = {
  ashby: { text: 'String', long: 'LongText', number: 'Number', yn: 'Boolean', pick: 'ValueSelect', many: 'MultiValueSelect', date: 'Date', file: 'File', tick: 'MultiValueSelect' },
  smartrecruiters: { text: 'input', long: 'textarea', number: 'number', yn: 'radio', pick: 'select', many: 'multi', date: 'input', file: 'files', tick: 'checkbox' },
  workable: { text: 'text', long: 'paragraph', number: 'number', yn: 'boolean', pick: 'dropdown', many: 'checks', date: 'date', file: 'file', tick: 'checks' },
  dayforce: { text: 'text', long: 'textarea', number: 'text', yn: 'radio', pick: 'ant', many: 'checkboxes', date: 'nativedate', file: '', tick: 'checkbox' }
};
const uuid = (n) => `${String(n).padStart(8, '0')}-03e8-4000-8000-${String(n).padStart(12, '0')}`;
function native(id, name, n) {
  const one = Q[name], kind = NATIVE[id][one.type];
  if (!kind) return null;   // Dayforce has no file question
  const field = { kind, name: { ashby: uuid(9000 + n), smartrecruiters: uuid(9000 + n), workable: 'QA_' + (9000 + n), dayforce: '' }[id], label: one.label, required: one.required, is: one.is, type: one.type };
  if (one.options) field.options = one.options;
  if (one.type === 'yn' && id !== 'ashby' && id !== 'workable') field.options = ['Yes', 'No'];
  if (one.type === 'tick') { if (id === 'ashby' || id === 'workable') field.options = ['I agree']; }
  if (one.type === 'date') { if (id === 'workable') field.placeholder = 'MM/DD/YYYY'; if (id === 'smartrecruiters') field.label += ' (MM/DD/YYYY)'; }
  if (id === 'ashby' && one.eeo) field.survey = true;
  if (id === 'workable') field.section = one.eeo ? 'Voluntary self-identification' : 'Details';
  return field;
}
const f = (kind, name, label, required, is, more) => ({ kind, name, label, required, is, ...more });
const TOP = {
  ashby: (top) => [f('String', '_systemfield_name', 'Name', true, 'full'), f('Email', '_systemfield_email', 'Email', true, 'email'), ...(top === 'bare' ? [] : [f('Phone', uuid(8001), 'Phone', true, 'phone'), f('Location', '_systemfield_location', 'Location', true, 'cityLine')]), f('File', '_systemfield_resume', 'Resume', true, 'resume'),
    ...(top === 'full' ? [f('String', uuid(8002), 'LinkedIn', false, 'linkedin'), f('File', uuid(8003), 'Cover letter', false, 'letter'), f('EducationHistory', '_systemfield_education', 'Education', false, 'schools', { edu: { isRepeatable: true, degree: 'optional', major: 'optional', startDate: 'excluded', endDate: 'optional' } })] : [])],
  workable: (top) => [f('text', 'firstname', 'First name', true, 'first', { section: 'Personal information' }), f('text', 'lastname', 'Last name', true, 'last', { section: 'Personal information' }), f('email', 'email', 'Email', true, 'email', { section: 'Personal information' }), ...(top === 'bare' ? [] : [f('phone', 'phone', 'Phone', true, 'phone', { section: 'Personal information' })]),
    ...(top === 'full' ? [f('text', 'address', 'Address', false, 'cityLine', { section: 'Personal information', note: 'Include your city, region, and country, so that employers can easily manage your application.' }), f('group', 'education', 'Education', false, 'schools', { section: 'Profile' }), f('group', 'experience', 'Experience', false, 'jobs', { section: 'Profile' })] : []), f('file', 'resume', 'Resume', true, 'resume', { section: 'Profile' }),
    ...(top === 'full' ? [f('paragraph', 'cover_letter', 'Cover letter', false, 'theirs', { section: 'Details' })] : [])],
  smartrecruiters: (top) => [f('input', 'first-name-input', 'First name', true, 'first'), f('input', 'last-name-input', 'Last name', true, 'last'), f('email', 'email-input', 'Email', true, 'email'), f('email', 'confirm-email-input', 'Confirm your email', true, 'email'), f('city', 'location', 'City', top !== 'bare', 'cityLine'), f('phone', 'phone', 'Phone number', top !== 'bare', 'phone'),
    f('jobs', 'experience', 'Experience', top === 'full', 'jobs'), f('schools', 'education', 'Education', false, 'schools'), f('input', 'linkedin-input', 'LinkedIn', false, 'linkedin'), f('input', 'facebook-input', 'Facebook', false, 'theirs'), f('input', 'twitter-input', 'X (fka Twitter)', false, 'theirs'), f('input', 'website-input', 'Website', false, 'website'), f('file', 'resume', 'Resume', true, 'resume'), f('textarea', 'hiring-manager-message-input', 'Let the company know about your interest working there', false, 'theirs')],
  dayforce: (top) => { const p = (kind, name, label, required, is, more) => ({ ...f(kind, name, label, required, is, more), id: (name.startsWith('rc_') ? '' : 'personalInfo_') + name }); return [p('text', 'email', 'Email Address', true, 'email'), p('text', 'confirmEmail', 'Confirm Email Address', true, 'email'), p('text', 'firstName', 'First Name', true, 'first'), p('text', 'lastName', 'Last Name', true, 'last'),
    ...(top === 'bare' ? [] : [p('text', 'middleName', 'Middle Name', false, 'theirs'), p('text', 'mobilePhone', 'Mobile Number', true, 'phone'), p('ant', 'preferredContactMethod', 'Preferred Contact Method', true, 'theirs', { options: ['Email', 'Phone', 'Text'] }), p('ant', 'countryCode', 'Country', true, 'country', { options: ['Canada', 'United States of America'] }), p('ant', 'stateCode', 'State', true, 'state', { after: 'personalInfo_countryCode', options: Q.state.options.filter((one) => !/Kansas City|D\.C\./.test(one)) }), p('text', 'addressLine1', 'Address Line 1', false, 'theirs'), p('text', 'city', 'City', true, 'city'), p('text', 'postalCode', 'Zip Code', true, 'theirs'), p('text', 'linkedInUrl', 'LinkedIn Profile URL', false, 'linkedin')]),
    ...(top === 'full' ? [{ id: 'workHistory', kind: 'group', label: 'Work History', is: 'jobs', entry: [['text', 'companyName', 'Employer Name', true], ['text', 'jobTitle', 'Job Title', true], ['nativedate', 'effectiveStart', 'Start Date', true], ['nativedate', 'effectiveEnd', 'End Date', false], ['checkbox', 'isCurrent', 'Current Job', false], ['textarea', 'jobDuties', 'Job Duties', false], ['text', 'reasonForLeaving', 'Reason for Leaving', false], ['text', 'supervisorPhone', 'Supervisor Phone Number', false]].map(([kind, name, label, required]) => ({ kind, id: name, label, required })) },
      { id: 'educationHistory', kind: 'group', label: 'Education History', is: 'schools', entry: [['text', 'schoolName', 'School', true], ['text', 'major', 'Major', false], ['checkbox', 'graduated', 'Graduated', false], ['text', 'gpa', 'G.P.A.', false]].map(([kind, name, label, required]) => ({ kind, id: name, label, required })) }] : [])]; }
};
const LINK = {
  ashby: (n) => `https://jobs.ashbyhq.com/harbor-practice/${uuid(n)}/application`, workable: (n) => `https://apply.workable.com/harbor-practice/j/A0B0C0${String(n).padStart(4, '0')}/apply/`,
  smartrecruiters: (n) => `https://jobs.smartrecruiters.com/oneclick-ui/company/HarborPractice/publication/${uuid(n)}?dcr_ci=HarborPractice`, dayforce: (n) => `https://jobs.dayforcehcm.com/en-US/harborpractice/CANDIDATEPORTAL/jobs/${n}/apply/manualApplication?applicationSource=Manual`
};
function forms(id) {
  return Object.fromEntries(PLANS.map(([name, plan], at) => {
    const url = LINK[id](7000 + at), top = TOP[id](plan.top), loose = (field) => field && plan.optional && !['resume', 'email', 'first', 'last', 'full'].includes(field?.is) ? { ...field, required: false } : field;
    const asked = plan.pages.map((page, p) => page.map((one, n) => loose(native(id, one, at * 100 + p * 20 + n))).filter(Boolean)), job = 'Practice job ' + (at + 1);
    let pages;
    if (id === 'ashby' || id === 'workable') { const all = [...top.map(loose), ...asked.flat()]; pages = [{ url, job, fields: id === 'workable' ? [...all.filter((one) => one.section !== 'Voluntary self-identification'), ...all.filter((one) => one.section === 'Voluntary self-identification')] : [...all.filter((one) => !one.survey), ...all.filter((one) => one.survey)] }]; }
    if (id === 'smartrecruiters') { const all = asked.flat(), more = { url: url.replace(/\?.*/, '/screening'), page: 'questions', last: true, job, fields: all }; pages = [{ url, page: 'profile', last: !all.length, job, fields: top.map(loose) }, ...(all.length ? [more] : [])]; }
    if (id === 'dayforce') {
      const own = asked.map((fields, p) => ({ step: 'q' + (p + 1), title: `Questionnaire ${p + 1} of ${asked.length}`, fields: fields.map((field, n) => ({ ...field, id: `sections_${p}_questionnaire_questions_${n}_${{ radio: 'selectedOption', ant: 'selectedOption', checkboxes: 'selectedOptionIds', checkbox: 'isChecked' }[field.kind] || 'answerText'}` })) }));
      pages = [{ url, job, pages: [{ step: 'info', title: 'Candidate Info', fields: top.map(loose) }, ...own, { step: 'submit', title: 'Submit', fields: [{ id: 'userAcknowledged', kind: 'checkbox', label: 'I agree to the Candidate Acknowledgement', required: true, is: 'theirs' }] }] }];
    }
    return [name, { id, name, url, end: plan.end, slow: !!plan.slow, rewrites: !!plan.rewrites, pages }];
  }));
}
module.exports = { forms, PLANS, END: end, IDS: ['smartrecruiters', 'workable', 'ashby', 'dayforce'] };
