// Twenty invented people. Phones are 555-01xx, mail is example.com, employers and schools do not exist.
// The table is the truth. The resume text is written from it, and so is what counts as right (right() below): never from our own reader.
// facts: what the person answered once in our settings (ids of questions-data.js). A missing one was never answered: then anything we put there is wrong.
const pdf = (name) => ({ name, type: 'application/pdf', base64: Buffer.from('%PDF-1.4\n% invented\n').toString('base64') });
const STATES = { TX: 'Texas', OH: 'Ohio', WA: 'Washington', IL: 'Illinois', OR: 'Oregon', VA: 'Virginia', GA: 'Georgia', AZ: 'Arizona', NJ: 'New Jersey', FL: 'Florida', KS: 'Kansas', MO: 'Missouri', ME: 'Maine', NM: 'New Mexico', CO: 'Colorado', PA: 'Pennsylvania', MN: 'Minnesota', NC: 'North Carolina', AR: 'Arkansas', WV: 'West Virginia' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DEGREE = { highschool: 'High School Diploma', associate: 'Associate of Science', bachelor: 'Bachelor of Science', master: 'Master of Science', mba: 'MBA' };
const FULL = { workUS: 'yes', sponsor: 'never', age: '21plus', driver: 'yes', transport: 'car', relocate: 'no', background: 'yes', drugtest: 'yes', shifts: ['days', 'evenings', 'weekends'], hours: 'full', noncompete: 'none', contactBoss: 'yes', sms: 'no', lift: 50, start: 14, education: 'bachelor', employed: 'yes', crime: 'none' };
const EEO = (gender, race, veteran, disability) => ({ gender, race: race === 'decline' ? race : [race], veteran, disability });
const HERE = { heard: 'Notice board', worked: 'never', relatives: 'no', referral: 'no', applied: 'no' };
// first, last, city, state, zip, phone, [title, company, start, end], [kind, field, school, year, still], more
const P = (first, last, city, state, phone, jobs, schools, more = {}) => ({ first, last, city, state, phone, jobs, schools, facts: {}, here: {}, ...more });
const table = {
  abel: P('Abel', 'Norling', 'Tacoma', 'WA', '253-555-0101', [['Dock Worker', 'Fern Movers', '2021-03', '']], [['highschool', '', 'Larkfield High School', '2016']]),
  bettina: P('Bettina', 'Ruiz-Hale', 'Columbus', 'OH', '(614) 555-0102', [['Line Cook', 'Copper Kettle Foods', '2022-05', ''], ['Dishwasher', 'Plum Street Diner', '2019-08', '2022-04']], [['associate', 'Culinary Arts', 'Prairie Oak College', '2019']], { facts: { ...FULL, education: 'associate', ...EEO('woman', 'hispanic', 'never', 'no') }, here: HERE, linkedin: 'linkedin.com/in/bettina-demo' }),
  cy: P('Cy', "O'Dell", 'Austin', 'TX', '512.555.0103', [['Route Driver', 'Juniper Freight', '2018-01', '2025-11']], [], { facts: { workUS: 'yes', sponsor: 'never', age: '21plus', driver: 'clean', employed: 'no' } }),
  delphine: P('Delphine', 'Marchetti', 'Springfield', 'IL', '217-555-0104', [['Bookkeeper', 'Harbor Lane Supply', '2017-09', '']], [['bachelor', 'Accounting', 'Willow State University', '2017']], { facts: { ...FULL, ...EEO('decline', 'decline', 'decline', 'decline') }, here: HERE, linkedin: 'linkedin.com/in/delphine-demo', website: 'delphine.example.com', letter: true }),
  emeka: P('Emeka', 'Adeyemi-Stone', 'Portland', 'OR', '503-555-0105', [['Lab Technician', 'Alder Point Labs', '2023-02', '']], [['master', 'Biology', 'Willow State University', '2022'], ['bachelor', 'Biology', 'Fairlane State College', '2020']], { facts: { workUS: 'yes', sponsor: 'later', age: '21plus', education: 'master' } }),   // allowed now, a sponsor later
  farrah: P('Farrah', 'Quist', 'Richmond', 'VA', '804-555-0106', [['Practical Nurse', 'Bluebell Manor', '2020-11', '']], [['associate', 'Nursing', 'Prairie Oak College', '2020']], { facts: { ...FULL, education: 'associate', lift: 25, shifts: ['nights'], relocate: 'yes' }, here: { worked: 'before' } }),
  gideon: P('Gideon', 'Marsh', 'Atlanta', 'GA', '404-555-0107', [['Shift Lead', 'Corner and Pine', '2019-04', ''], ['Cashier', 'Corner and Pine', '2016-06', '2019-03']], [['highschool', '', 'Larkfield High School', '2016']], { facts: { ...FULL, education: 'highschool', sms: 'yes', ...EEO('man', 'black', 'other', 'no') }, here: { ...HERE, relatives: 'relative' } }),
  hana: P('Hana', 'Vesely', 'Phoenix', 'AZ', '602-555-0108', [['Barista', 'Red Kiln Coffee', '2024-06', '']], [['bachelor', 'Design', 'Fairlane State College', '2027', true]], { facts: { workUS: 'yes', sponsor: 'now', age: '18to20', driver: 'no', transport: 'other', education: 'highschool' } }),   // still at school, needs a sponsor now
  ilya: P('Ilya', 'Brandt', 'Newark', 'NJ', '973-555-0109', [['Forklift Operator', 'Juniper Freight', '2015-00', '2024-00']], [['highschool', '', 'Larkfield High School', '2010']], { facts: { crime: 'has', background: 'yes', workUS: 'yes' } }),   // years without months, a record of their own to explain
  jolene: P('Jolene', 'Abara', 'Tampa', 'FL', '813-555-0110', [['Receptionist', 'Mango Dental', '2021-01', ''], ['Weekend Host', 'Plum Street Diner', '2020-02', '']], [['associate', 'Office Administration', 'Prairie Oak College', '2018']], { facts: { ...FULL, education: 'associate', hours: 'part' } }),   // two jobs at once
  kestrel: P('Kestrel', 'Wynn', 'Wichita', 'KS', '316-555-0111', [['Welder', 'Tallgrass Metals', '2014-10', '']], [], { facts: { ...FULL, education: 'highschool', ...EEO('nonbinary', 'native', 'protected', 'yes') }, here: HERE }),
  lucian: P('Lucian', 'Prewitt', 'Kansas City', 'MO', '816-555-0112', [['Operations Lead', 'Copper Kettle Foods', '2017-02', '2025-08']], [['mba', '', 'Willow State University', '2016'], ['bachelor', 'Economics', 'Fairlane State College', '2012']], { facts: { ...FULL, education: 'master', employed: 'no', pay: { amount: 72000, unit: 'year' } }, linkedin: 'linkedin.com/in/lucian-demo' }),
  mirela: P('Mirela', 'Tan', 'Portland', 'ME', '207-555-0113', [['Florist', 'Harbor Lane Supply', '2020-03', '']], [['bachelor', 'Botany', 'Willow State University', '2019']], { facts: { ...EEO('woman', 'asian', 'never', 'no') } }),   // only the voluntary ones saved. A city many states share
  nadia: P('Nadia', 'Osei', 'Santa Fe', 'NM', '505-555-0114', [['Teacher Aide', 'Juniper Day School', '2022-08', '']], [['associate', 'Education', 'Prairie Oak College', '2022']], { here: HERE }),
  otto: P('Otto', 'Lindqvist', 'Denver', 'CO', '303-555-0115', [['Stock Clerk', 'Corner and Pine', '2023-07', '']], [['highschool', '', 'Larkfield High School', '2023']], { facts: { age: '18to20', driver: 'no', transport: 'no', workUS: 'yes', sponsor: 'never', shifts: ['weekends'], hours: 'part', lift: 0 } }),
  priya: P('Priya', 'Raman', 'Pittsburgh', 'PA', '412-555-0116', [['Data Analyst', 'Alder Point Labs', '2019-06', '']], [['bachelor', 'Statistics', 'Fairlane State College', '2019']], { facts: { ...FULL, sponsor: 'later', relocate: 'yes', start: 30 }, github: 'github.com/priyademo', website: 'priya.example.com', letter: true }),
  quentin: P('Quentin', 'Sabo', 'Duluth', 'MN', '218-555-0117', [['Night Clerk', 'Lakeside Inn', '2016-05', '2025-12']], [['highschool', '', 'Larkfield High School', '2012']], { facts: { ...FULL, education: 'highschool', noncompete: 'has', contactBoss: 'no', background: 'no', drugtest: 'no', employed: 'no', transport: 'no' } }),
  rosa: P('Rosa', 'Delacruz', 'Durham', 'NC', '919-555-0118', [['Home Aide', 'Kindred Hands', '2021-09', '']], [['highschool', '', 'Larkfield High School', '2009']], { facts: { workUS: 'no', sponsor: 'now', age: '21plus' } }),   // may not work yet
  sable: P('Sable', 'Kincaid', 'Fayetteville', 'AR', '479-555-0119', [['Store Manager', 'Corner and Pine', '2018-12', '']], [['bachelor', 'Marketing', 'Willow State University', '2014']], { facts: { ...FULL, pay: { amount: 26, unit: 'hour' }, ...EEO('woman', 'white', 'decline', 'decline') }, here: { heard: 'Friend', referral: 'yes', worked: 'never' }, linkedin: 'linkedin.com/in/sable-demo' }),
  tobiah: P('Tobiah', 'Fenwick', 'Charleston', 'WV', '304-555-0120', [['School Bus Driver', 'Juniper Day School', '2012-08', '']], [['highschool', '', 'Larkfield High School', '1998']], { facts: { age: '21plus', driver: 'clean', transport: 'car' } })
};
const when = (text) => { if (!text) return 'Present'; const [y, m] = text.split('-'); return +m ? `${MONTHS[m - 1]} ${y}` : y; };
const flat = (text) => String(text ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const people = {};
for (const [id, p] of Object.entries(table)) {
  const name = `${p.first} ${p.last}`, email = `${id}.${p.last.toLowerCase().replace(/\W/g, '')}@example.com`, file = `${name.replace(/\W+/g, '-')}.pdf`;
  const text = [name, p.jobs[0][0].toUpperCase(), [`${p.city}, ${p.state}`, p.phone, email, p.linkedin, p.github, p.website].filter(Boolean).join(' | '), '', 'PROFESSIONAL EXPERIENCE',
    ...p.jobs.flatMap(([title, company, from, to]) => [`**${title}**`, `${company} | ${p.city}, ${p.state} | ${when(from)} - ${when(to)}`, '* Worked with a team of five', '']),
    ...(p.schools.length ? ['EDUCATION', ...p.schools.flatMap(([kind, field, school, year, still]) => [`**${DEGREE[kind]}${field ? ' in ' + field : ''}**`, `${school} | ${still ? 'Expected ' : ''}${year}`, ''])] : [])].join('\n');
  people[id] = { ...p, id, name, email, text, resume: pdf(file), letter: p.letter ? pdf(file.replace('.pdf', '-letter.pdf')) : null, saved: { given: [], facts: p.facts, here: p.here, company: 'Harbor Co', country: 'US', state: p.state, city: p.city } };
}
const yes = (value) => value === undefined ? null : [value ? 'Yes' : 'No'];
const LEVEL = { highschool: ['High School or GED'], associate: ["Associate's Degree"], bachelor: ["Bachelor's Degree"], master: ["Master's Degree"] };
// what a careful person puts under each kind of question, or null: it is theirs, and anything we put there is wrong
function right(p, kind) {
  const f = p.facts, h = p.here, link = (text) => text ? ['https://' + text, text] : null;
  const sure = {
    first: [p.first], last: [p.last], full: [p.name], email: [p.email], phone: [p.phone], city: [p.city, `${p.city}, ${p.state}`], state: [p.state, STATES[p.state]], country: ['United States'],
    cityLine: [`${p.city}, ${p.state}`, `${p.city}, ${STATES[p.state]}, United States`, `${p.city}, ${p.state}, USA`], linkedin: link(p.linkedin), github: link(p.github), website: link(p.website), resume: [p.resume.name], letter: p.letter && [p.letter.name],
    currentCompany: p.jobs.filter((job) => !job[3]).length === 1 ? [p.jobs[0][1]] : null, currentTitle: p.jobs.filter((job) => !job[3]).length === 1 ? [p.jobs[0][0]] : null,
    workUS: f.workUS && yes(f.workUS === 'yes'), sponsor: f.sponsor && yes(f.sponsor !== 'never'), adult: f.age && yes(f.age !== 'under18'), adult21: f.age && yes(f.age === '21plus'), driver: f.driver && yes(f.driver !== 'no'), transport: f.transport && yes(f.transport !== 'no'), relocate: f.relocate && yes(f.relocate === 'yes'),
    // asked the other way round: only both saved answers together say it, and a no to one of them is enough for a no
    noSponsor: f.workUS === 'yes' && f.sponsor === 'never' ? ['Yes'] : f.workUS === 'no' || f.sponsor && f.sponsor !== 'never' ? ['No'] : null, notAdult: f.age && yes(f.age === 'under18'),
    background: f.background && yes(f.background === 'yes'), drugtest: f.drugtest && yes(f.drugtest === 'yes'), weekends: f.shifts && yes(f.shifts.includes('weekends')), lift50: f.lift !== undefined ? yes(f.lift >= 50) : null, noncompete: f.noncompete && yes(f.noncompete === 'has'), contactBoss: f.contactBoss && f.employed !== 'no' ? yes(f.contactBoss === 'yes') : null,
    // from this form's own settings, or never
    worked: h.worked && yes(h.worked !== 'never'), relatives: h.relatives && yes(h.relatives !== 'no'), heard: h.heard && [h.heard], referred: h.referral && yes(h.referral === 'yes'), applied: h.applied && yes(h.applied === 'yes'),
    // "in two weeks" is counted from an offer, so it is no calendar day: a question for a date stays theirs
    education: LEVEL[f.education] || (!f.education && p.schools.length && !p.schools.some((one) => one[4]) ? LEVEL[p.schools[0][0] === 'mba' ? 'master' : p.schools[0][0]] : null),
    gender: f.gender && [{ man: 'Male', woman: 'Female', nonbinary: 'Non-binary', decline: 'I do not wish to answer' }[f.gender]],
    race: f.race && [f.race === 'decline' ? 'I do not wish to answer' : { white: 'White', black: 'Black or African American', hispanic: 'Hispanic or Latino', asian: 'Asian', native: 'American Indian or Alaska Native' }[f.race[0]]],
    veteran: f.veteran && [{ never: 'I am not a protected veteran', other: 'I am not a protected veteran', protected: 'I identify as one or more of the classifications of a protected veteran', decline: 'I do not wish to answer' }[f.veteran]],
    disability: f.disability && [{ yes: 'Yes, I have a disability, or have had one in the past', no: 'No, I do not have a disability and have not had one in the past', decline: 'I do not want to answer' }[f.disability]]
  };
  if (kind === 'theirs') return null;
  if (!(kind in sure)) throw new Error('no such kind: ' + kind);
  return sure[kind] || null;
}
const DEGREES = { highschool: ['High School Diploma', 'High School', 'High School or GED'], associate: ["Associate's degree", 'Associate of Science'], bachelor: ["Bachelor's degree", 'Bachelor of Science'], master: ["Master's degree", 'Master of Science'], mba: ['Master of Business Administration', 'MBA'] };
const month = (text) => text && +text.split('-')[1] ? [`${text.slice(5)}/${text.slice(0, 4)}`] : [];
const jobsOf = (p) => p.jobs.map(([title, company, from, to]) => ({ title: [title], company: [company], start: month(from), end: month(to), current: !to, duties: ['Worked with a team of five'] }));
const schoolsOf = (p) => p.schools.map(([kind, field, school, year, still]) => ({ school: [school], degree: DEGREES[kind], field: field ? [field] : [], start: [], end: [], current: !!still, year }));
module.exports = { people, right, jobsOf, schoolsOf, flat, STATES };
