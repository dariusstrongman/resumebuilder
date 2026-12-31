// Sixteen employers' variations of Workday's steps. `from` says what was seen and where; `guess` says what was filled in by us.
// A = the employer's public form definition (step list, parts of My Experience with required marks, the questions with types, options and follow-ups), read December 2026.
// G = the employer's own public guide for applicants (step names, fields, screenshots).
// D = field ids and control behavior: atsfill's notes and local pages (MIT, github.com/shbernal/atsfill, seen on live postings to November 2026) and berellevy/job_app_filler.
// Employer names inside questions are "Harbor Co". Long questions are cut. Options are the real ones where A is the source.
const YN = ['Yes', 'No'];
const STATES = ['Alabama', 'Arkansas', 'California', 'Illinois', 'Kansas', 'Massachusetts', 'Missouri', 'Oregon', 'Texas', 'Virginia', 'Washington', 'West Virginia', 'Armed Forces Pacific', 'District of Columbia'];
const CODES = ['Canada (+1)', 'Mexico (+52)', 'United Kingdom (+44)', 'United States of America (+1)', 'United States Minor Outlying Islands (+1)', 'Virgin Islands (U.S.) (+1)'];
const SOURCES = { 'Job Board': ['Indeed', 'LinkedIn', 'Linked Jobs', 'ZipRecruiter'], 'Company Website': ['Harbor Co Careers'], 'Employee Referral': null, Other: null };
const SCHOOLS = ['Central Washington University', 'George Washington University', 'University of Washington', 'University of Washington - Bothell', 'University of Washington - Tacoma', 'Washington State University', 'Texas State University', 'Texas State Technical College', 'University of Texas at Austin', 'University of Texas at Dallas', 'Oak Hills Christian College', 'Other'];
const FIELDS = ['Accounting', 'Business', 'Business Administration', 'Business Administration and Management', 'Computer Science', 'Economics', 'Home Economics', 'Nursing', 'Nursing Administration', 'Other'];
const SKILLS = ['Excel', 'Excel Macros', 'Routing', 'Routing Protocols', 'Phone Support', 'Patient Care', 'Scheduling'];
const DEG = { plain: ["Associate's Degree", "Bachelor's Degree", 'High School Diploma or GED', "Master's Degree", 'Doctorate Degree', 'Some College, No Degree'], split: ['BA', 'BS', 'MA', 'MBA', 'MS', 'PhD', 'GED'], word: ['Associates', 'Bachelors', 'Masters', 'MBA', 'Doctorate', 'High School', 'Other'] };
const CONSENT = 'I attest that all information provided in this employment application is true, complete and accurate.';

// My Information. o: what differs per employer
const info = (o = {}) => [
  ...(o.sourceLast ? [] : [src(o)]),
  { id: 'previousWorker--candidateIsPreviousWorker', label: o.worked || 'Have you previously worked for Harbor Co?', kind: 'radio', req: true, options: YN },
  { id: 'previousWorker--email', label: 'What was your work email?', kind: 'text', req: true, when: ['previousWorker--candidateIsPreviousWorker', 'Yes'] },
  { id: 'previousWorker--manager', label: 'Who was your supervisor?', kind: 'text', when: ['previousWorker--candidateIsPreviousWorker', 'Yes'] },
  { id: 'country--country', label: 'Country', kind: 'list', req: true, value: o.country || 'United States of America', options: ['Canada', 'India', 'Ireland', 'United Kingdom', 'United States Minor Outlying Islands', 'United States of America'], redraws: ['address--countryRegion', 'address--city'] },
  ...(o.prefix ? [{ id: 'name--legalName--title', label: 'Prefix', kind: 'list', options: ['Dr.', 'Mr.', 'Ms.', 'Mx.'], section: 'Legal Name' }] : []),
  { id: 'name--legalName--firstName', label: o.first || 'First Name', kind: 'text', req: true, section: 'Legal Name' },
  ...(o.middle === false ? [] : [{ id: 'name--legalName--middleName', label: 'Middle Name', kind: 'text', section: 'Legal Name' }]),
  { id: 'name--legalName--lastName', label: o.last || 'Last Name', kind: 'text', req: true, section: 'Legal Name' },
  { id: 'name--preferredCheck', label: 'I have a preferred name', kind: 'box', section: 'Legal Name' },
  { id: 'name--preferredName--firstName', label: 'First Name', kind: 'text', req: true, section: 'Preferred Name', when: ['name--preferredCheck', true] },
  ...(o.noAddress ? [] : [
    { id: 'address--addressLine1', label: 'Address Line 1', kind: 'text', req: true, section: 'Address' },
    { id: 'address--city', label: 'City', kind: o.cityPrompt ? 'prompt' : 'text', searchOnly: true, options: ['Tacoma', 'West Tacoma', 'Springfield', 'Austin', 'Austinburg'], req: true, section: 'Address' },
    { id: 'address--countryRegion', label: o.state || 'State', kind: 'list', req: true, options: STATES, section: 'Address' },
    { id: 'address--postalCode', label: 'Postal Code', kind: 'text', req: true, max: 10, section: 'Address' },
    ...(o.county ? [{ id: 'address--regionSubdivision1', label: 'County', kind: 'text', req: o.county === 'req', section: 'Address' }] : [])]),
  ...(o.email ? [{ id: 'emailAddress--emailAddress', label: 'Email Address', kind: 'text', req: true, section: 'Email Address' }] : []),
  { id: 'phoneNumber--phoneType', label: 'Phone Device Type', kind: 'list', req: true, options: o.phoneTypes || ['Home', 'Mobile', 'Work'], section: 'Phone' },
  { id: 'phoneNumber--countryPhoneCode', label: 'Country Phone Code', kind: 'prompt', req: true, options: CODES, value: o.code || ['United States of America (+1)'], section: 'Phone' },
  { id: 'phoneNumber--phoneNumber', label: 'Phone Number', kind: 'text', req: true, section: 'Phone' },
  { id: 'phoneNumber--extension', label: 'Phone Extension', kind: 'text', section: 'Phone' },
  ...(o.more || []),
  ...(o.sourceLast ? [src(o)] : [])
];
const src = (o) => ({ id: 'source--source', label: o.sourceLabel || 'How Did You Hear About Us?', kind: 'prompt', req: true, tree: SOURCES });

// My Experience
const work = (o = {}) => ({ list: 'work', title: o.title || 'Work Experience', req: o.req, fields: [
  { id: 'jobTitle', label: 'Job Title', kind: 'text', req: true }, { id: 'companyName', label: 'Company', kind: 'text', req: true }, ...(o.place === false ? [] : [{ id: 'location', label: 'Location', kind: 'text' }]),
  { id: 'currentlyWorkHere', label: 'I currently work here', kind: 'box' }, { id: 'startDate', label: 'From', kind: 'month', req: true }, { id: 'endDate', label: 'To', kind: 'month', req: true, when: ['currentlyWorkHere', false] },
  ...(o.notes === false ? [] : [{ id: 'roleDescription', label: 'Role Description', kind: 'long', req: o.notes === 'req', max: 4000 }]) ] });
const school = (o = {}) => ({ list: 'school', title: o.title || 'Education', fields: [
  o.text ? { id: 'schoolName', label: 'School or University', kind: 'text', req: true } : { id: 'school', label: 'School or University', kind: 'prompt', req: true, searchOnly: true, options: o.schools || SCHOOLS },
  { id: 'degree', label: 'Degree', kind: 'list', req: true, options: DEG[o.deg || 'plain'] }, ...(o.field === false ? [] : [{ id: 'fieldOfStudy', label: 'Field of Study', kind: 'prompt', options: o.fields || FIELDS }]),
  ...(o.gpa === false ? [] : [{ id: 'gradeAverage', label: 'Overall Result (GPA)', kind: 'text' }]),
  ...(o.years === false ? [] : [{ id: 'firstYearAttended', label: 'From', kind: 'year' }, { id: 'lastYearAttended', label: 'To (Actual or Expected)', kind: 'year' }]) ] });
const langs = (o = {}) => ({ list: 'lang', title: 'Languages', fields: [{ id: 'language', label: 'Language', kind: 'list', req: true, options: ['English', 'French', 'Spanish', 'Spanish (Mexico)'] }, { id: 'native', label: 'I am fluent in this language.', kind: 'box' },
  ...(o.levels || ['Overall', 'Reading', 'Speaking', 'Writing']).map((name) => ({ id: 'level' + name, label: name, kind: 'list', req: true, options: ['1 - Beginner', '2 - Intermediate', '3 - Advanced', '4 - Fluent'] }))] });
const certs = () => ({ list: 'cert', title: 'Certifications', fields: [{ id: 'certification', label: 'Certification', kind: 'prompt', req: true, options: ['Certified Nursing Assistant', 'Other'] }, { id: 'certificationNumber', label: 'Certification Number', kind: 'text' }, { id: 'issuedDate', label: 'Issued Date', kind: 'date' }] });
const webs = () => ({ list: 'web', title: 'Websites', fields: [{ id: 'url', label: 'URL', kind: 'text', req: true }] });
const skills = () => ({ id: 'skills--skills', label: 'Type to Add Skills', kind: 'prompt', multi: true, options: SKILLS, section: 'Skills' });
const resume = (o = {}) => ({ id: 'resumeAttachments--attachments', label: o.label || 'Upload a file (5MB max)', kind: 'file', req: o.req, section: o.section || 'Resume/CV' });
const social = () => ({ id: 'socialNetworkAccounts--linkedInAccount', label: 'LinkedIn', kind: 'text', section: 'Social Network URLs' });
const extra = () => ({ id: 'additionalAttachments--attachments', label: 'Upload a file (5MB max)', kind: 'file', section: 'Additional Attachments' });

// questions: [key, label, type, options or more]. Type * = required
const ask = (page, rows) => rows.map(([id, label, kind, options, more]) => ({ id: `${page}Questionnaire--${id}`, label, kind: kind.replace('*', ''), req: kind.endsWith('*'), ...(Array.isArray(options) ? { options } : {}), ...more }));
const after = (page, id, answer) => ({ when: [`${page}Questionnaire--${id}`, answer] });

// Voluntary Disclosures and Self Identify
const us = (o = {}) => [
  { id: 'personalInfoUS--gender', label: 'Gender', kind: 'list', req: o.req, options: ['Female', 'Male', 'I do not wish to answer'] },
  { id: 'personalInfoUS--ethnicity', label: 'Please select the ethnicity which most accurately describes how you identify yourself.', kind: 'list', req: o.req, options: ['Asian', 'Black or African American', 'Hispanic or Latino', 'White', 'I do not wish to answer'] },
  { id: 'personalInfoUS--veteranStatus', label: 'Please select the veteran status which most accurately describes your status.', kind: 'list', req: o.req, options: ['I AM NOT A VETERAN', 'I IDENTIFY AS A VETERAN, JUST NOT A PROTECTED VETERAN', 'I DO NOT WISH TO SELF-IDENTIFY'] }
];
const terms = (o = {}) => ({ id: 'termsAndConditions--acceptTermsAndAgreements', label: o.label || 'Yes, I have read and consent to the terms and conditions', kind: 'box', req: true, notice: o.notice || CONSENT });
const cc305 = () => [
  { id: 'selfIdentifiedDisabilityData--disabilityForm', label: 'Language', kind: 'list', req: true, value: 'English', options: ['English', 'Spanish'], section: 'Voluntary Self-Identification of Disability' },
  { id: 'selfIdentifiedDisabilityData--name', label: 'Name', kind: 'text', req: true, section: 'Voluntary Self-Identification of Disability' },
  { id: 'selfIdentifiedDisabilityData--employeeId', label: 'Employee ID (if applicable)', kind: 'text', section: 'Voluntary Self-Identification of Disability' },
  { id: 'selfIdentifiedDisabilityData--dateSignedOn', label: 'Date', kind: 'date', req: true, section: 'Voluntary Self-Identification of Disability' },
  { id: 'selfIdentifiedDisabilityData--disabilityStatus', label: 'Please check one of the boxes below:', kind: 'boxes', req: true, options: ['Yes, I have a disability, or have had one in the past', 'No, I do not have a disability and have not had one in the past', 'I do not want to answer'], section: 'Voluntary Self-Identification of Disability' }];

const A = 'Create Account/Sign In', I = 'My Information', E = 'My Experience', Q0 = 'Application Questions', Q1 = 'Application Questions 1 of 2', Q2 = 'Application Questions 2 of 2', V = 'Voluntary Disclosures', D = 'Self Identify', R = 'Review';
const SPONSOR = 'Will you now or in the future require sponsorship for employment visa status (e.g., H-1B visa status, spouse visa, etc)?';
const jobs = (tenant, site, number) => `https://${tenant}.wd5.myworkdayjobs.com/en-US/${site}/job/Tacoma-WA/Dispatch-Coordinator_R-${number}`;

module.exports = {
  'workday-01': { from: 'A: Target, warehouse worker, US (8 steps, 22 questions). D for ids', guess: 'My Information and disclosures; where the assessment sits', url: jobs('alpha', 'careers', '1001'), signin: true, flow: [A, I, E, Q1, Q2, V, 'Take Assessment', R], quirks: { slowDefinition: 1 },
    steps: { [I]: info(), [E]: [work({ place: false }), school({ field: true, years: false }), langs()], [V]: [...us(), terms()], 'Take Assessment': [{ id: 'assessment--q1', label: 'How often do you finish work before the deadline?', kind: 'radio', req: true, options: ['Always', 'Sometimes'] }],
      [Q1]: ask('primary', [['a', 'You must be 18 years old to work in a warehouse operations position. Are you at least 18 years old?', 'list*', YN], ['q', 'By selecting YES you are granting Harbor Co permission to contact you via text message on the mobile phone number provided on your application.', 'list*', ['YES, I consent to receive text messages', 'NO, I do not consent to receive text messages']],
        ['n', 'We are currently seeking candidates who can start in the next 2-4 week. Do you need to provide a two week notice from time of offer ?', 'list*', YN], ['m', 'Please select all powered industrial truck(s) you have experience operating.', 'boxes*', ['I do not wish to operate a powered industrial truck', 'Pallet Rider (Single, Double, Triple)', 'Stand Up Forklift']],
        ['f', 'Enter the date you read the note about job instruction and training materials.', 'date*'], ['c', 'Have you ever worked at a Harbor Co Distribution facility in a temporary worker or vendor capacity?', 'list*', YN], ['ca', 'If yes, please enter the name of Staffing Agency or Vendor you were employed by.', 'text*', 0, after('primary', 'c', 'Yes')],
        ['b', 'Are you legally authorized for employment in the United States?', 'list*', ['Yes, I am legally authorized for employment in the United States', 'No, I am not legally authorized for employment in the United States']], ['ba', 'If hired, are you able to provide proof of legal eligibility to work?', 'list*', ['Yes, I am able to provide proof of legal eligibility', 'No, I am not able to provide proof of legal eligibility'], after('primary', 'b', 'Yes, I am legally authorized for employment in the United States')]]),
      [Q2]: ask('secondary', [['a', 'My First Preference is:', 'list*', ['I am willing and available to work ANY of the shifts', 'Sunday, Monday, Tuesday, Wednesday: Days']], ['d', 'If your preferred shift is not available, please select any of the following shifts you would be willing and able to work:', 'boxes', ['I am willing and available to work ANY of the shifts', 'Sunday, Monday, Tuesday, Wednesday: Days']], ['e', 'Can you commit to your availability for at least 90 days upon hire?', 'list', YN]]) } },

  'workday-02': { from: 'A: NVIDIA, engineer, US (6 steps, 2 questions)', guess: 'My Information and disclosures', url: jobs('bravo', 'ExternalSite', '1002'), signin: 'social', flow: [A, I, E, Q0, V, R], quirks: { deaf: true },
    steps: { [I]: info({ email: true }), [E]: [work(), school(), skills(), resume(), webs()], [Q0]: ask('primary', [['b', 'Will you require employer support to obtain or maintain authorization to work in that country? e.g. (work permit)', 'list*', YN], ['a', 'Are you legally authorized to work in the country where this position is located?', 'list*', YN]]), [V]: [...us(), terms()] } },

  'workday-03': { from: 'A: Salesforce (parts named "Work History (Optional)", "Education (Optional)"; 8 questions with follow-ups two deep)', guess: 'My Information; the disclosures', url: jobs('charlie', 'External_Career_Site', '1003'), signin: true, flow: [A, I, E, Q0, V, R], quirks: { slowDefinition: 2, neverAutoPick: true },
    steps: { [I]: info({ first: 'Given Name(s)', last: 'Family Name', state: 'State' }), [E]: [work({ title: 'Work History (Optional)' }), school({ title: 'Education (Optional)', deg: 'split' }), skills(), resume({ req: true }), social()], [V]: [...us(), terms()],
      [Q0]: ask('primary', [['d', 'As a U.S. company that exports software and technology internationally, we must comply with U.S. export control laws. Do any of these apply to you?', 'list*', YN], ['da', 'Do you hold an ADDITIONAL citizenship, nationality, or permanent residency of any other country?', 'list*', YN, after('primary', 'd', 'Yes')],
        ['c', 'Will you now or could you in the future require sponsorship to obtain work authorization or to transfer or extend your current visa?', 'list*', YN], ['b', "Do you have the permanent/indefinite unrestricted right to work in the country to which you're applying?", 'list*', YN], ['a', 'What is your preferred geographic location?', 'text'],
        ['f', 'I acknowledge that I have read, reviewed and answered the above questions truthfully and accurately.', 'list*', YN], ['e', 'Regarding future positions at Harbor Co, please select one of the following options', 'list*', ['Yes, I would like to receive communications', 'No, please do not contact me']]]) } },

  'workday-04': { from: 'A: Adobe, US (5 steps, no account step in the bar; background check, multi select of past roles)', guess: 'My Information; the disclosures', url: jobs('delta', 'external_experienced', '1004'), flow: [I, E, Q0, V, R], quirks: { virtual: true, dates: 'arrow' },
    steps: { [I]: info({ county: true }), [E]: [work({ req: true }), school(), skills(), certs(), resume({ req: true })], [V]: [...us({ req: true }), terms()],
      [Q0]: ask('primary', [['c', 'Are you willing to submit a background check during the hiring process?', 'list*', YN], ['b', 'Have you ever worked at Harbor Co in the following capacity:', 'boxes*', ['Employee', 'Intern', 'Temporary Agency or Vendor', 'Other', 'I have not worked for Harbor Co in the past.']], ['a', 'Are you of legal age to work in the country in which this position will be based?', 'list*', YN], ['f', SPONSOR, 'list*', YN],
        ['e', 'Are you able to work on a daily basis in the work location listed for this position? If not, are you willing to relocate at your own expense to accept a position with Harbor Co?', 'list*', YN], ['d', 'If you are offered employment by Harbor Co, can you provide documentation establishing your identity and right to work in the country where this position will be based?', 'list*', YN]]) } },

  'workday-05': { from: 'A: Capital One (7 steps, 26 questions, "No" options with hidden zero-width characters)', guess: 'My Information; the disclosures', url: jobs('echo', 'Capital', '1005'), signin: true, flow: [A, I, E, Q1, Q2, V, R], quirks: { slow: true },
    steps: { [I]: info({ sourceLast: true }), [E]: [resume({ req: true }), work(), school({ deg: 'word' }), langs({ levels: ['Overall'] }), skills(), webs()], [V]: [...us(), terms()],
      [Q1]: ask('primary', [['i', "Do you currently work for, or have you in the past two years worked for, Harbor Co's independent accounting firm?", 'list*', YN], ['g', 'Do you have a second job, outside business, or other employment that you will continue or that you plan to engage in while employed by Harbor Co?', 'list*', YN], ['ga', 'If yes, provide the business\u2019s name and website (if applicable), as well as a description of your role.', 'long*', 0, after('primary', 'g', 'Yes')], ['c', 'Do you have any relatives employed by Harbor Co?', 'list*', YN],
        ['b', 'Do you currently, or have you previously, worked at Harbor Co or a company acquired by Harbor Co as an employee, contractor, consultant, or temp?', 'list*', ['\u200b\u200bNo, I have never worked at Harbor Co', 'Yes, I have previously worked at Harbor Co']], ['a', 'Do you meet all of the Basic Qualifications for this role as specified in the job description?', 'list*', YN]]),
      [Q2]: ask('secondary', [['c', 'Are you age 18 or over?', 'list*', YN], ['b', 'Will you, now or in the future, require any immigration related support or sponsorship from Harbor Co to maintain U.S. work authorization?', 'list*', YN], ['a', 'Are you eligible to work in the country in which this position is located?', 'list*', YN], ['h', 'Are you currently under any form of agreement or policy, with your current or previous employer(s), which would prohibit or restrict you?', 'list*', YN],
        ['g', 'Are you a spouse or partner of someone serving, or who served in the Armed Forces of the United States of America (including the Reserves and National Guard)?', 'list', YN], ['e', 'Do you meet the Preferred Qualifications for this role as specified in the job description?', 'list*', ['Yes, All', 'Yes, Some', 'No, None']], ['d', 'Are you able to perform the essential functions of the job, with or without reasonable accommodations?', 'list*', YN]]) } },

  'workday-06': { from: 'A: Wells Fargo (6 steps, pay question as free text, certifications, no school years)', guess: 'My Information; the disclosures', url: jobs('foxtrot', 'WellsJobs', '1006'), signin: true, flow: [A, I, E, Q0, V, R], quirks: { blurCommits: true, phoneFormat: true },
    steps: { [I]: info({ prefix: true }), [E]: [work(), school({ years: false }), langs(), skills(), certs(), resume()], [V]: [...us(), terms()],
      [Q0]: ask('primary', [['a', 'Are you a current or former Harbor Co employee? (Contractors/Contingent Resources are not employees of Harbor Co.)', 'list*', ['Yes, current employee', 'Yes, former employee', 'No']], ['c', 'Will you now or in the future require sponsorship for employment visa to work in the country you are applying to work in?', 'list*', YN], ['ca', 'Enter current or future visa requirements.', 'text*', 0, after('primary', 'c', 'Yes')], ['b', 'What is your desired annual compensation? Please enter in the currency of the country where this position is located.', 'text*']]) } },

  'workday-07': { from: 'A: CVS Health, nurse (step list and parts of My Experience)', guess: 'the questions (the site answered "too many requests" and we stopped), My Information', url: jobs('golf', 'CVS_Health_Careers', '1007'), signin: true, flow: [A, I, E, Q0, V, D, R], quirks: { wipe: { 'address--countryRegion': 1, 'name--legalName--lastName': 1, 'phoneNumber--phoneNumber': 1 }, wipeAfter: 500 },
    steps: { [I]: info(), [E]: [work(), school({ years: false }), langs(), skills(), certs(), webs(), resume()], [V]: [...us(), terms()], [D]: cc305(),
      [Q0]: ask('primary', [['a', 'Are you legally authorized to work in the United States?', 'list*', YN], ['b', SPONSOR, 'list*', YN], ['c', 'Can you work in the United States without sponsorship from Harbor Co, now and in the future?', 'list*', YN], ['d', 'What is your highest level of education?', 'list*', ['High School Diploma', "Associate's Degree", "Bachelor's Degree", "Master's Degree"]], ['e', 'What state do you live in?', 'list*', STATES]]) } },

  'workday-08': { from: 'A: Johnson & Johnson (step list; work experience and resume required, additional attachments shown, skills hidden)', guess: 'the questions, My Information', url: jobs('hotel', 'JJ', '1008'), signin: true, flow: [A, I, E, Q0, V, R], quirks: { jumpyNumbers: true, wipe: { 'address--city': 9 } },
    steps: { [I]: info({ state: 'State/Province' }), [E]: [work({ req: true, notes: 'req' }), school(), langs(), certs(), resume({ req: true }), extra()], [V]: [...us(), terms({ label: 'I Agree' })],
      [Q0]: ask('primary', [['a', 'Current employer', 'text'], ['b', 'Please provide your LinkedIn URL', 'text'], ['c', 'Have you ever been convicted of a crime?', 'list*', YN], ['d', 'Is it true that you have never been convicted of a crime?', 'list*', YN]]) } },

  'workday-09': { from: 'G: State of Oregon ("Autofill with Resume" step, county, yes/no as two ticks, gender with 3 choices, tasks after sending)', guess: 'ids; what its resume reader gets wrong', url: jobs('india', 'SOR_External_Career_Site', '1009'), flow: ['Autofill with Resume', I, E, Q0, V, R], tasks: true, quirks: { slow: true, dates: 'type' }, reads: true,
    steps: { 'Autofill with Resume': [{ id: 'quickApply--resume', label: 'Upload either DOC, DOCX, HTML, PDF, or TXT file types (5MB max)', kind: 'file' }], [I]: info({ county: 'req', worked: 'Have you previously worked for Harbor Co in the last 3 years?' }), [E]: [work(), school(), skills(), resume({ req: true })], [V]: [{ id: 'personalInfoUS--gender', label: 'Gender', kind: 'list', options: ['Female', 'Male', 'Nonbinary/Other'] }, terms()],
      [Q0]: ask('primary', [['a', 'Do you have an Associate in Science Degree (or higher) in property appraisal, real estate, technology or a related field?', 'list*', YN], ['b', 'Do you have any combination of experience or education equivalent to two years in a field that would demonstrate the capacity to work as a property appraiser?', 'boxes*', YN]]) } },

  'workday-10': { from: 'G: State of Nebraska (phone types, previous worker follow-ups, school prompt with "School Not Found", "Some College, No Degree", CC-305 step)', guess: 'ids; the required marks as seen in its screenshots', url: jobs('juliet', 'NebraskaStateCareers', '1010'), flow: ['Autofill with Resume', I, E, Q1, Q2, V, D, R], reads: true, quirks: { leavesListOpen: true },
    steps: { 'Autofill with Resume': [{ id: 'quickApply--resume', label: 'Upload either DOC, DOCX, HTML, PDF, or TXT file types (5MB max)', kind: 'file' }], [I]: info({ phoneTypes: ['Mobile', 'Telephone'], worked: 'Have you previously worked for Harbor Co? If yes, please select yes and then answer the questions below. If no, please select no and continue to the next section.' }), [E]: [work(), school(), certs(), langs({ levels: ['Comprehension', 'Overall', 'Reading', 'Speaking', 'Writing'] }), skills(), resume()], [V]: [...us(), terms()], [D]: cc305(),
      [Q1]: ask('primary', [['a', "Are you requesting veterans' preference?", 'list*', ['Yes', 'Yes, already submitted documentation', 'No']]]), [Q2]: ask('secondary', [['a', 'Are you willing to travel?', 'list*', YN]]) } },

  'workday-11': { from: 'G: McGill University, Canada ("Quick Apply", 7 steps, survey as questions 2 of 2, consent wording)', guess: 'ids; Canadian address left out as the guide lists none', url: 'https://wd3.myworkdaysite.com/en-US/recruiting/kilo/kilo_careers/job/Montreal/Business-Analyst_JR-1011', flow: ['Quick Apply', I, E, Q1, Q2, V, R], nextText: 'Next', thanks: ['Congratulations!', 'Thank you for your interest in Harbor Co, your application has been successfully submitted!'],
    steps: { 'Quick Apply': [{ id: 'quickApply--resume', label: 'Upload either DOC, DOCX, HTML, PDF, or TXT file types (5MB max)', kind: 'file' }], [I]: info({ country: 'Canada', code: ['Canada (+1)'], noAddress: true, sourceLast: true, worked: 'If you are a current/former student or a former employee of Harbor Co please fill in the information below if applicable.' }), [E]: [work(), school({ text: true }), skills(), langs(), resume({ req: true }), social(), webs()], [V]: [terms()],
      [Q1]: ask('primary', [['a', 'Please rate your ability with Microsoft Excel', 'list*', ['Beginner', 'Intermediate', 'Advanced']], ['b', 'Are you legally entitled to work in Canada?', 'list*', YN]]), [Q2]: ask('secondary', [['a', 'Do you wish to complete this survey?', 'list', YN]]) } },

  'workday-12': { from: 'G: Penn State (two guides: affiliation follow-ups, SERS/PSERS question, 18 years, sponsorship wording)', guess: 'ids; an older markup with other marks (D: job_app_filler, Autofill-Jobs) is used here', dom: 'classic', url: jobs('lima', 'PSU_Staff', '1012'), signin: true, flow: [A, I, E, Q0, V, D, R], thanks: ['Thank you!', 'Your application has been submitted.'],
    steps: { [I]: info({ sourceLast: true, worked: 'Have you been previously affiliated with Harbor Co?' }), [E]: [work(), school({ text: true, years: false }), skills(), langs(), resume(), webs()], [V]: [...us(), terms()], [D]: cc305(),
      [Q0]: ask('primary', [['a', 'Are you at least 18 years of age?', 'list*', YN], ['b', 'Are you legally authorized to work in the United States?', 'list*', YN], ['c', 'Do you now or in the future require immigration sponsorship from Harbor Co to obtain, retain or extend your authorization to work in the US?', 'list*', YN], ['d', 'Have you ever made contributions to SERS or PSERS?', 'list*', YN]]) } },

  'workday-13': { from: 'G: Howard County schools (no "Self Identify", up to three question pages, sponsorship note)', guess: 'ids; the questions', url: jobs('mike', 'External', '1013'), flow: [I, E, 'Application Questions 1 of 3', 'Application Questions 2 of 3', 'Application Questions 3 of 3', V, R], marks: 'none', tasks: true, quirks: { bracketsMissed: true, saveFailsOnce: I, neverDisabled: true },
    steps: { [I]: info(), [E]: [work({ notes: 'req' }), school(), resume({ label: 'Upload your resume and cover letter' })], [V]: [...us(), terms()],
      'Application Questions 1 of 3': ask('primary', [['a', 'Are you 18 years of age or older?', 'list*', YN]]), 'Application Questions 2 of 3': ask('secondary', [['a', 'Do you need sponsorship to work in the United States?', 'list*', YN], ['b', 'I do not need sponsorship to work in the United States.', 'list*', ['True', 'False']]]), 'Application Questions 3 of 3': ask('third', [['a', 'Upload your transcript', 'file*']]) } },

  'workday-14': { from: 'G: University of Virginia ("Quick Apply", "Personal Information" in place of disclosures, "Next")', guess: 'ids; the questions; required "Name" and "Date" boxes as in the federal form', url: jobs('november', 'UVAJobs', '1014'), signin: true, verify: true, flow: ['Quick Apply', I, E, Q0, 'Personal Information', D, R], nextText: 'Next', marks: 'abbr', thanks: ['Application Submitted', 'Your application was submitted successfully.'],
    steps: { 'Quick Apply': [{ id: 'quickApply--resume', label: 'Upload either DOC, DOCX, HTML, PDF, or TXT file types (5MB max)', kind: 'file' }], [I]: info({ cityPrompt: true }), [E]: [work(), school({ schools: ['University of Washington - Bothell', 'Texas State University - Round Rock', 'University of Texas at Austin', 'Other'], fields: ['Business Administration and Management', 'Home Economics', 'Nursing Administration'] }), skills(), resume({ section: 'Resume / CV' })], [D]: cc305(), 'Personal Information': [...us(), terms()],
      [Q0]: ask('primary', [['a', 'What is your phone number for text messages?', 'text*'], ['b', "What is your current supervisor's name?", 'text*'], ['c', 'Emergency contact phone number', 'text']]) } },

  'workday-15': { from: 'G: SOCCCD, a college district ("Use My Last Application"; documents at the foot of My Experience; attachments among questions)', guess: 'ids; what an earlier application left behind', url: jobs('oscar', 'SOCCCD', '1015'), flow: [I, E, Q0, V, D, R], marks: 'word', last: true,
    steps: { [I]: info({ email: true }), [E]: [work(), school(), skills(), resume({ req: true }), webs()], [V]: [...us(), terms()], [D]: cc305(), [Q0]: ask('primary', [['a', 'Do you meet the minimum qualifications for this position?', 'list*', YN], ['b', 'Which languages do you speak?', 'boxes', ['English', 'Spanish']], ['c', 'Attach your transcripts', 'file']]) } },

  'workday-16': { from: 'G: Bryn Mawr College (LinkedIn links, self-identification, final summary, status notice)', guess: 'everything about the markup: no Workday marks at all, labels and roles only, to test the fallback', dom: 'bare', url: jobs('papa', 'BrynMawr', '1016'), flow: [I, E, Q0, V, D, R],
    steps: { [I]: info(), [E]: [work(), school({ text: true }), resume(), social()], [V]: [...us(), terms()], [D]: cc305(), [Q0]: ask('primary', [['a', 'Are you legally authorized to work in the United States?', 'list*', YN], ['b', 'Why do you want to work here?', 'long*']]) } }
};
// the parts, for whole applications (practice.cjs). Not one of the employers above
Object.defineProperty(module.exports, 'parts', { value: { info, work, school, langs, certs, webs, skills, resume, social, extra, ask, after, us, terms, cc305, jobs, SPONSOR } });
