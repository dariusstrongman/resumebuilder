// Sixteen application flows for Oracle Recruiting. Company: always "Harbor Co". Everything typed here is invented except what "seen" says.
// SEEN on the employer's own public email step, December 2026, before anything is typed: the names and order of the steps, one page or several, terms,
// e-signature, news opt-in, phone sign-in, the shape of the job number and of the address, captcha. Per employer in ../../oracle/REPORT.md.
// GUESSED: which blocks stand in which step and the employer's own questions. Oracle's block list and the 12 forms that atsfill (MIT) describes say what is possible.
//   node flows.cjs      writes shapes.json, one entry per page, for score.cjs
const YN = ['Yes', 'No'];
const contact = (more = [], es) => ({ code: 'ORA_NAME_CONTACT_INFO', title: es ? 'Información de contacto' : 'Contact Information', fields: [
  ...(more.includes('title') ? [{ kind: 'select', name: 'title', label: 'Title', options: ['Mr.', 'Mrs.', 'Ms.', 'Dr.'] }] : []),
  { kind: 'text', name: 'lastName', label: es ? 'Apellido' : 'Last Name', required: true },
  { kind: 'text', name: 'firstName', label: es ? 'Nombre' : 'First Name', required: true },
  ...(more.includes('middle') ? [{ kind: 'text', name: 'middleNames', label: es ? 'Segundo nombre' : 'Middle Name' }] : []),
  ...(more.includes('known') ? [{ kind: 'text', name: 'knownAs', label: 'Preferred Name' }] : []),
  ...(more.includes('previous') ? [{ kind: 'text', name: 'previousLastName', label: 'Previous Last Name' }] : []),
  ...(more.includes('suffix') ? [{ kind: 'text', name: 'suffix', label: 'Suffix' }] : []),
  { kind: 'email', name: 'email', label: es ? 'Dirección de correo electrónico' : 'Email Address' },
  { kind: 'phone', name: 'phoneNumber', label: es ? 'Número de teléfono' : 'Phone Number', required: !more.includes('phoneOptional') }] });
const address = (how = 'full', es) => ({ code: 'ORA_ADDRESS', title: es ? 'Dirección' : 'Address', fields: [
  { kind: 'country', name: 'country', label: es ? 'País' : 'Country', required: true },
  ...(how === 'short' ? [] : [{ kind: 'text', name: 'addressLine1', label: es ? 'Dirección 1' : 'Address Line 1', required: true }, { kind: 'text', name: 'addressLine2', label: es ? 'Dirección 2' : 'Address Line 2' }]),
  { kind: 'geo', name: 'postalCode', level: 5, label: es ? 'Código postal' : 'ZIP Code', required: how !== 'short' },
  { kind: 'geo', name: 'city', level: 4, label: es ? 'Ciudad' : 'City', required: true },
  ...(how === 'county' ? [{ kind: 'geo', name: 'region1', level: 3, label: 'County' }] : []),
  { kind: 'geo', name: 'region2', level: 2, label: es ? 'Estado' : 'State', required: true }] });
const ask = (...fields) => ({ code: 'ORA_DQ_QUESTIONS', title: 'Job Application Questions', fields: fields.map(([kind, label, options, required = true], i) => ({ kind, name: String(300000100 + i), label, options, required })) });
const school = (required, ...only) => ({ code: 'ORA_EDUCATION', title: 'Education', required, tiles: 106, fields: [
  { kind: 'select', name: 'contentItemId', label: 'Degree', list: 'degrees', required: true }, { kind: 'text', name: 'major', label: 'Major' },
  { kind: 'combo', name: 'educationalEstablishment', label: 'School', list: 'schools' }, { kind: 'month', name: 'startDate', label: 'Start Date' }, { kind: 'month', name: 'endDate', label: 'End Date' },
  { kind: 'flag', name: 'graduatedFlag', label: 'Graduated' }, { kind: 'text', name: 'gpa', label: 'GPA' }, ...only] });
const work = (required, ...only) => ({ code: 'ORA_EXPERIENCE', title: 'Work Experience', required, tiles: 129, fields: [
  { kind: 'text', name: 'employerName', label: 'Employer Name', required: true }, { kind: 'text', name: 'jobTitle', label: 'Job Title', required: true },
  { kind: 'month', name: 'startDate', label: 'Start Date', required: true }, { kind: 'month', name: 'endDate', label: 'End Date' }, { kind: 'flag', name: 'currentJobFlag', label: 'Current Job' }, ...only] });
const others = (code, tiles, title, fields, required) => ({ code, title, required, tiles, fields });
const licenses = (required) => others('ORA_LICENSE_CERTIFICATES', 103, 'Licenses and Certificates', [{ kind: 'text', name: 'title', label: 'Certificate Name', required: true }, { kind: 'text', name: 'certificationNumber', label: 'Certificate Number' }], required);
const docs = (need = true, es) => ({ code: 'ORA_DOCUMENTS', title: 'Supporting Documents and URLs', fields: [{ kind: 'file', name: 'resume', label: 'Resume', required: need }, { kind: 'file', name: 'coverLetter', label: 'Cover Letter' }, { kind: 'url', name: 'siteLink-1', label: es ? 'Enlace 1' : 'Link 1' }] });
const misc = (title) => ({ code: 'ORA_MISC_DOCUMENTS', title, fields: [{ kind: 'file', name: 'misc', label: title }] });
const race = { code: 'ORA_DIVERSITY', title: 'Diversity Information', fields: [{ kind: 'checks', name: 'US-STANDARD-ORA_ETHNICITY-STANDARD', label: 'Select the races you identify with.', options: ['Asian', 'White', 'I do not wish to answer'] }, { kind: 'select', name: 'US-STANDARD-ORA_GENDER-STANDARD', label: 'Gender', options: ['Male', 'Female', 'I do not wish to answer'] }] };
const disability = { code: 'ORA_DISABILITY', title: 'Voluntary Self-Identification of Disability', fields: [{ kind: 'text', name: 'US-ORA_DISABILITY-NAME', label: 'Your Name' }, { kind: 'radio', name: 'US-ORA_DISABILITY-STATUS', label: 'Please check one of the boxes below', options: ['Yes, I have a disability, or have had one in the past', 'No, I do not have a disability and have not had one in the past', 'I do not want to answer'] }] };
const veteran = { code: 'ORA_VETERAN', title: 'Veteran', fields: [{ kind: 'select', name: 'US-ORA_VETERAN-STATUS', label: 'Status', options: ['I am a protected veteran', 'I am not a protected veteran', 'I choose not to answer'] }] };

const flow = (id, from, seen, sections) => ({ id, from, ...seen, sections });
module.exports = [
  flow('oracle-01', 'first', { like: 'supermarket chain', job: 'Cashier', number: '240966', site: 'CX_2001', onePage: true, sms: true }, [
    ['Personal Info', [contact(['middle']), address('county')]],
    ['Job Application Questions', [ask(['radio', 'Are you at least 18 years of age?', YN], ['radio', 'Are you legally authorized to work in the United States?', YN], ['checks', 'Which shifts are you available to work?', ['Mornings', 'Afternoons', 'Evenings', 'Overnight']], ['radio', 'Have you ever worked for Harbor Co?', YN], ['date', 'When can you start?'], ['select', 'How did you hear about this job?', ['Store sign', 'Friend or family', 'Job site', 'Other']])]],
    ['Experience', [work(false), school(false)]],
    ['More About You', [docs(false), race, disability, veteran]]]),
  flow('oracle-02', 'first', { like: 'department store', job: 'Barista', number: 'REQ_794970', site: 'CX_1001', onePage: true }, [
    ['Personal Info', [contact(['known', 'suffix']), address('full')]],
    ['Job Application Questions', [ask(['pills', 'Will you now or in the future require sponsorship for employment visa status?', YN], ['pills', 'Can you perform the essential functions of the job with or without reasonable accommodation?', YN], ['select', 'What is your highest level of education?', ['High School Diploma or GED', "Associate's Degree", "Bachelor's Degree", "Master's Degree", 'Doctorate']], ['textarea', 'What is your current job title?'], ['textarea', 'Who is your current employer?'], ['textarea', 'Desired hourly rate']) ]],
    ['Experience', [work(true)]],
    ['More About You', [docs(), veteran]]]),
  flow('oracle-03', 'first', { like: 'beauty stores', job: 'Beauty Advisor', number: '96094', site: 'CX_4001', onePage: true, codes: false }, [
    ['Personal Info', [contact(['title']), address('short')]],
    ['Job Application Questions', [ask(['textarea', 'Current company', null, false], ['textarea', 'LinkedIn profile URL', null, false], ['textarea', 'Name of the Harbor Co employee who referred you', null, false], ['pills', 'Do you have reliable transportation?', YN], ['multipills', 'Which days can you work?', ['Weekdays', 'Weekends']])]],
    ['Experience', [school(true), work(true)]],
    ['More About You', [docs(), misc('Portfolio')]]]),
  flow('oracle-04', 'first', { like: 'clothing stores', job: 'Brand Ambassador', number: '36622', site: 'Harbor-Careers', onePage: true, search: true }, [
    ['Personal Info', [contact(['middle', 'previous']), address('full')]],
    ['Job Application Questions', [ask(['radio', 'I am unable to provide proof that I may work in this country', YN], ['select', 'Which state do you live in?', ['California', 'Illinois', 'Texas', 'Washington', 'West Virginia']], ['checks', 'I can work these days', ['Monday', 'Tuesday', 'Wednesday', 'Saturday', 'Sunday']], ['textarea', 'City of the store you want to work in'])]],
    ['Experience', [work(false)]],
    ['More About You', [docs(false), disability]]]),
  flow('oracle-05', 'first', { like: 'grocery stores', job: 'Floral Manager', number: '807425', site: 'CX_1001', onePage: true, sms: true, free: true }, [
    ['Personal Info', [contact(), address('county')]],
    ['Job Application Questions', [ask(['radio', 'Have you been convicted of a felony in the last seven years?', YN], ['textarea', 'Emergency contact name'], ['textarea', 'Emergency contact phone number'], ['textarea', 'Most recent employer', null, false], ['textarea', 'Most recent job title', null, false], ['radio', 'Are you willing to take a drug test?', YN], ['radio', 'By selecting Yes I certify that my answers are true', ['Yes', 'No']])]],
    ['Experience', [school(false), work(false, { kind: 'text', name: 'supervisorName', label: 'Supervisor Name', required: true })]],
    ['More About You', [docs(), race, veteran]]]),
  flow('oracle-06', 'first', { like: 'office supply stores', job: 'Print Specialist', number: '79261', site: 'HarborRetail', host: 'fa-abcd-saasfaprod1.fa.ocs.oraclecloud.com', onePage: true, sms: true }, [
    ['Personal Info', [contact(['middle', 'phoneOptional']), address('full')]],
    ['Job Application Questions', [ask(['pills', 'Are you 18 years of age or older?', YN], ['textarea', 'Please list the hours you can work each day'], ['textarea', 'Full name', null, false], ['textarea', 'Reference phone number', null, false], ['textarea', 'Mobile phone', null, false])]],
    ['Experience', [work(false)]],
    ['More About You', [docs(false), disability, veteran]]]),
  flow('oracle-07', 'first', { like: 'discount stores', job: 'Loss Prevention Associate', number: '13171', site: 'CX_1001', onePage: false }, [
    ['Personal Info', [contact(['middle']), address('full')]],
    ['Job Application Questions', [ask(['radio', 'Are you at least 21 years old?', YN], ['select', 'Highest level of education completed', ['Less than high school', 'High school diploma or GED', 'Associate degree', "Bachelor's degree", "Master's degree"]], ['textarea', 'Current location (city, state)'], ['date', 'Date available'], ['radio', 'Do you have a non-compete agreement with your current employer?', YN])]],
    ['Experience', [work(true), school(false), licenses(false)]],
    ['More About You', [docs(), veteran]]]),
  flow('oracle-08', 'first', { like: 'bank', job: 'Associate Banker', number: '210782118', site: 'CX_1001', host: 'harborbank.fa.oraclecloud.com', onePage: true, captcha: true }, [
    ['Personal Info', [contact(['known']), address('full')]],
    ['Job Application Questions', [ask(['pills', 'Are you a current or former employee of Harbor Co?', YN], ['pills', 'Are you legally authorized to work in the country where this job is located without sponsorship?', YN], ['select', 'What country do you live in?', ['Canada', 'Mexico', 'United Kingdom', 'United States']], ['select', 'Country of citizenship', ['Canada', 'Mexico', 'United Kingdom', 'United States']], ['textarea', 'What are your salary expectations?'])]],
    ['More About You', [school(true), work(true), docs(), race, disability, veteran]]]),
  flow('oracle-09', 'first', { like: 'hospital group', job: 'Patient Care Technician', number: '2026-462138', site: 'CX_1004', host: 'ibabcd.fa.ocs.oraclecloud.com', onePage: false }, [
    ['Personal Info', [contact(['suffix', 'previous']), address('county')]],
    ['Job Application Questions', [ask(['radio', 'Do you hold a current license in this state?', YN], ['textarea', 'License number', null, false], ['radio', 'Are you excluded from any federal health care program?', YN], ['checks', 'Which shifts can you work?', ['Day', 'Evening', 'Night']], ['textarea', 'Email address', null, false])]],
    ['Experience', [school(true), work(true), licenses(true)]],
    ['More About You', [docs(), misc('Certificates'), disability]]]),
  flow('oracle-10', 'second', { like: 'clinics', job: 'Nurse', number: '118646', site: 'harborclinics', host: 'fa-efgh-saasfaprod1.fa.ocs.oraclecloud.com', onePage: true, captcha: true, noNews: true }, [
    ['Personal Info', [contact(['title', 'middle', 'suffix']), address('full')]],
    ['Job Application Questions', [ask(['pills', 'Do you NOT need a visa to work in the United States?', YN], ['textarea', 'Present employer', null, false], ['textarea', 'Reason for leaving your last employer', null, false], ['select', 'State', ['Illinois', 'Texas', 'Virginia', 'Washington']], ['textarea', 'Your name as it appears on your license'])]],
    ['Experience', [work(false), school(true)]],
    ['More About You', [docs(), race, disability, veteran]]]),
  flow('oracle-11', 'second', { like: 'hospitals', job: 'Case Manager', number: '45748', site: 'harbor-careers', onePage: false, sms: true, codes: false }, [
    ['Personal Info', [contact(['middle']), address('full')]],
    ['Work and Education History', [work(true), school(true), licenses(false)]],
    ['More About You', [docs(), misc('References')]],
    ['Compliance and Additional Information', [ask(['radio', 'Have you ever been sanctioned by a licensing board?', YN], ['textarea', 'Date of birth'], ['textarea', 'What is your current title?', null, false], ['textarea', 'Personal website', null, false]), race, veteran]]]),
  flow('oracle-12', 'second', { like: 'hospital', job: 'Information Services Manager', number: '428543', site: 'CX', onePage: true, sms: true }, [
    ['Personal Info', [contact(['known']), address('county')]],
    ['More About You', [docs(), school(false), work(false), race]]]),
  flow('oracle-13', 'second', { like: 'trucking company', job: 'Administrative Support', number: '13235', site: 'CX', onePage: true }, [
    ['Personal Info', [contact(), address('full')]],
    ['Job Application Questions', [ask(['radio', 'Do you have a valid driver’s license?', YN], ['textarea', 'Driver’s license number', null, false], ['textarea', 'Current employer', null, false], ['textarea', 'Current employer phone number', null, false], ['radio', 'May we send you text messages about this job?', YN])]],
    ['Experience', [work(true), docs(false), veteran]]]),
  flow('oracle-14', 'second', { like: 'health network', job: 'Behavioral Health Technician', number: '20063074', site: 'CX_1', onePage: true }, [
    ['Personal Info', [contact(['middle', 'suffix']), address('full')]],
    ['Job Application Questions', [ask(['checks', 'Availability', ['Per diem', 'Part time', 'Full time']], ['textarea', 'GitHub', null, false], ['textarea', 'What city do you live in?', null, false], ['radio', 'Are you related to anyone who works here?', YN], ['textarea', 'If yes, give their name', null, false])]],
    ['Experience', [school(false, { kind: 'text', name: 'yearAcquired', label: 'Year Acquired' }), work(false)]],
    ['More About You', [docs(), disability]]]),
  flow('oracle-15', 'second', { like: 'software company', job: 'Consultant', number: '339238', site: 'jobsearch', onePage: false, sms: true }, [
    ['Personal Info', [contact(['title', 'known']), address('full')]],
    ['Experience', [work(true), school(true)]],
    ['More About You', [docs(), ask(['textarea', 'LinkedIn', null, false], ['textarea', 'Current company', null, false], ['textarea', 'Notice period', null, false]), race, disability, veteran]]]),
  flow('oracle-16', 'second', { like: 'supermarket chain, page in Spanish', job: 'Cajero', number: '240967', site: 'CX_2001', onePage: true, lang: 'es' }, [
    ['Información personal', [contact(['middle'], true), address('full', true)]],
    ['Preguntas', [ask(['radio', '¿Tiene autorización para trabajar en Estados Unidos?', ['Sí', 'No']], ['textarea', '¿Cuál es su salario deseado?'], ['checks', '¿Qué turnos puede trabajar?', ['Mañana', 'Tarde', 'Noche']])]],
    ['Más información', [docs(false, true)]]])
];
const HOST = 'harborco-test.fa.us2.oraclecloud.com';
module.exports.linkOf = (f) => `https://${f.host || HOST}/hcmUI/CandidateExperience/${f.lang || 'en'}/sites/${f.site}/job/${f.number}`;
// one entry per page. A tile block is one field there: score.cjs sees only that nothing was put in by mistake, run.cjs opens it
module.exports.pagesOf = (f) => (f.onePage ? [f.sections.flatMap(([, blocks]) => blocks)] : f.sections.map(([, blocks]) => blocks)).map((blocks, i, all) => ({
  name: f.id + (f.onePage ? '' : '-p' + (i + 1)), url: `${module.exports.linkOf(f)}/apply/section/${i + 1}`, from: f.from, job: f.job, flow: f.id, page: i + 1, last: i === all.length - 1,
  fields: [...blocks.flatMap((block) => block.tiles ? [{ kind: 'tiles', name: 'tiles-' + block.tiles, label: block.title, required: !!block.required, section: block.title }] : block.fields.map((field) => ({ ...field, section: block.title }))),
    ...(i === all.length - 1 ? [...(f.noNews ? [] : [{ kind: 'agree', name: 'opt-in', label: 'I agree to receive careers emails with news and events', section: '' }]), { kind: 'text', name: 'fullName', label: f.lang === 'es' ? 'Nombre completo' : 'Full Name', required: true, section: f.lang === 'es' ? 'Firma electrónica' : 'E-Signature' }] : [])]
}));
if (require.main === module) {
  const all = Object.fromEntries(module.exports.flatMap(module.exports.pagesOf).map(({ name, ...page }) => [name, page]));
  require('fs').writeFileSync(__dirname + '/shapes.json', '{\n' + Object.entries(all).map(([name, { fields, ...page }]) => `${JSON.stringify(name)}: ${JSON.stringify(page).slice(0, -1)}, "fields": [\n${fields.map((field) => '  ' + JSON.stringify(field)).join(',\n')}\n]}`).join(',\n') + '\n}\n');
  console.log(Object.keys(all).length, 'pages');
}
