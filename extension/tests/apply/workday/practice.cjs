// Whole practice applications in Workday's way, from the first step to Review: the parts of shapes.cjs, the page of page.js, the twenty invented people of ../systems-c/people.cjs.
// What the parts are taken from stands at the top of shapes.cjs. New here and only our own idea of the real thing: `refuses` (the site turns a value down), `readsFile` (a file
// attached on My Experience fills entries in by itself; on real pages we only know it from "Autofill with Resume"), `signsOutAfter`, and how it all looks (CSS).
// key(): what a careful person would put, from the table of people and the question alone. null: nobody but the person can know it, so nothing of ours may stand there.
const fs = require('fs'), path = require('path');
const { parts: P } = require('./shapes.cjs'), { people, right, STATES } = require('../systems-c/people.cjs');
const YN = ['Yes', 'No'], I = 'My Information', E = 'My Experience', Q = 'Application Questions', V = 'Voluntary Disclosures', D = 'Self Identify', R = 'Review';
const ALL_STATES = [...new Set([...Object.values(STATES), 'Alabama', 'California', 'West Virginia', 'Washington', 'District of Columbia', 'Armed Forces Pacific', 'Northern Mariana Islands'])].sort();
const SCHOOLS = ['Larkfield High School', 'Larkfield High School West', 'Prairie Oak College', 'Prairie Oaks College', 'Willow State University', 'Willow State University Online', 'Fairlane State College', 'Other'];
const FIELDS = ['Accounting', 'Accounting and Finance', 'Biology', 'Biology, General', 'Botany', 'Culinary Arts', 'Design', 'Economics', 'Home Economics', 'Education', 'Marketing', 'Nursing', 'Nursing Administration', 'Office Administration', 'Statistics', 'Other'];

// question id -> [text, kind, choices, which kind of answer is right]. "theirs": left to the person, whatever they saved
const ASK = {
  work: ['Are you legally authorized to work in the United States?', 'list*', YN, 'workUS'], visa: [P.SPONSOR, 'list*', YN, 'sponsor'], adult: ['Are you at least 18 years of age?', 'radio*', YN, 'adult'],
  driver: ["Do you have a valid driver's license?", 'list*', YN, 'driver'], move: ['Are you willing to relocate?', 'list', YN, 'relocate'], weekends: ['Are you able to work weekends?', 'radio*', YN, 'weekends'],
  check: ['Are you willing to undergo a background check?', 'list*', YN, 'background'], kin: ['Do you have any relatives who currently work for Harbor Co?', 'list*', YN, 'relatives'],
  kinName: ['If yes, please give their name.', 'text*', null, 'theirs', { when: ['primaryQuestionnaire--kin', 'Yes'] }],
  why: ['Why do you want to work here?', 'long*', null, 'theirs'], notice: ['What is your notice period?', 'text*', null, 'notice'], start: ['When are you available to start?', 'date*', null, 'theirs'],
  crime: ['Have you ever been convicted of a felony?', 'list*', YN, 'theirs'], help: ['Do you need an accommodation for the interview because of a medical condition?', 'list*', YN, 'theirs'],
  fired: ['Were you ever asked to resign, and would your last manager not hire you again?', 'list*', YN, 'theirs'], cannot: ['Are you unable to work weekends without prior notice?', 'radio*', YN, 'theirs'],
  tools: ['Which of these machines have you used?', 'boxes*', ['Pallet jack', 'Reach truck', 'None of these'], 'theirs'], friend: ['Full name of an emergency contact', 'text*', null, 'theirs']
};
const asks = (page, ...ids) => P.ask(page, ids.map((id) => [id, ...ASK[id].slice(0, 3), ASK[id][4]]));
const RACE = ['American Indian or Alaska Native', 'Asian', 'Black or African American', 'Hispanic or Latino', 'White', 'Two or More Races', 'I do not wish to answer'], GENDER = ['Female', 'Male', 'Non-binary', 'I do not wish to answer'];
const VETERAN = ['I identify as one or more of the classifications of a protected veteran', 'I am not a protected veteran', 'I do not wish to answer'];
const voluntary = (must) => [{ id: 'personalInfoUS--gender', label: 'Gender', kind: 'list', req: must, options: GENDER }, { id: 'personalInfoUS--ethnicity', label: 'Race/Ethnicity', kind: 'list', req: must, options: RACE }, { id: 'personalInfoUS--veteranStatus', label: 'Veteran Status', kind: 'list', req: must, options: VETERAN }];
const information = (more) => P.info(more).map((field) => field.id === 'address--countryRegion' ? { ...field, options: ALL_STATES } : field);
const experience = (more = []) => [P.work(), P.school({ schools: SCHOOLS, fields: FIELDS }), P.skills(), P.resume({ req: true }), ...more];
const wrote = { fields: { 'name--legalName--firstName': 'Dock', 'name--legalName--lastName': 'Worker', 'address--city': 'Springfield Gardens', 'phoneNumber--phoneNumber': '5550100999' }, entries: { work: [{ jobTitle: 'Dock Hand', companyName: 'Somebody Else Ltd', currentlyWorkHere: false, startDate: { Month: 1, Year: 2001 }, endDate: { Month: 2, Year: 2002 } }] } };
const FORMS = {
  short: { flow: [I, E, Q, V, R], steps: { [I]: information(), [E]: experience(), [Q]: asks('primary', 'work', 'visa', 'adult'), [V]: voluntary(false) } },
  whole: { flow: [I, E, Q + ' 1 of 2', Q + ' 2 of 2', V, D, R], steps: { [I]: information({ email: true }), [E]: experience([P.langs(), P.webs()]), [Q + ' 1 of 2']: asks('primary', 'work', 'visa', 'adult', 'driver', 'move', 'kin', 'kinName'), [Q + ' 2 of 2']: asks('secondary', 'why', 'check', 'start'), [V]: [...voluntary(true), P.terms()], [D]: P.cc305() } },
  theirs: { flow: [I, E, Q, V, R], steps: { [I]: information(), [E]: experience(), [Q]: asks('primary', 'crime', 'help', 'fired', 'cannot', 'tools', 'friend', 'notice', 'weekends'), [V]: [...voluntary(true), P.terms()] } },
  reads: { flow: ['Autofill with Resume', I, E, Q, V, R], parsed: wrote, steps: { 'Autofill with Resume': [{ id: 'quickApply--resume', label: 'Upload either DOC, DOCX, HTML, PDF, or TXT file types (5MB max)', kind: 'file' }], [I]: information(), [E]: experience(), [Q]: asks('primary', 'work', 'visa', 'adult'), [V]: voluntary(true) } },
  file: { flow: [I, E, Q, V, R], parsed: { entries: wrote.entries }, quirks: { readsFile: true }, steps: { [I]: information(), [E]: experience(), [Q]: asks('primary', 'work', 'driver'), [V]: voluntary(false) } },
  hostile: { quirks: { slow: true, slowDefinition: 2, wipe: { 'address--countryRegion': 1, 'phoneNumber--phoneNumber': 2 }, wipeAfter: 600, virtual: true, jumpyNumbers: true, deaf: true, phoneFormat: true, blurCommits: true, dates: 'arrow' } }
};
FORMS.hostile = { ...FORMS.whole, ...FORMS.hostile };
FORMS.stubborn = { ...FORMS.whole, quirks: { ...FORMS.hostile.quirks, slow: false, slowDefinition: 0 } };   // the same without the waiting, for the server runner
// for the server runner only: every way the site can say no before Review
Object.assign(FORMS, {
  refuses: { ...FORMS.short, quirks: { refuses: [{ step: I, id: 'phoneNumber--phoneNumber', text: 'Enter a phone number in the right format for the country.' }] } },
  broken: { ...FORMS.short, quirks: { saveFailsOnce: E } },
  account: { ...FORMS.short, signin: true }, social: { ...FORMS.short, signin: 'social' }, code: { ...FORMS.short, at: 'code' }, captcha: { ...FORMS.short, at: 'captcha' }, signedout: { ...FORMS.short, quirks: { signsOutAfter: E } },
  oddreview: { ...FORMS.short, flow: [I, E, Q, V, 'Review and Submit'] }
});
const SCORED = ['short', 'whole', 'theirs', 'reads', 'file', 'hostile'];
const form = (name, number = 1) => ({ ...FORMS[name], name, marks: 'span', thanks: undefined, url: P.jobs('practice', 'Careers', 'P' + number) });

const DEGREE = { highschool: 'High School Diploma or GED', associate: "Associate's Degree", bachelor: "Bachelor's Degree", master: "Master's Degree", mba: "Master's Degree" };
const NO = 'I do not wish to answer';
// -> the right value as the page holds it, 'page' (it was there before us), or null
function key(field, person, all) {
  const part = field.part, id = field.id;
  if (field.list === 'work' || field.list === 'school') {
    const own = all.filter((each) => each.list === field.list && each.entry === field.entry), get = (name) => [].concat(own.find((each) => each.part === name)?.value ?? '')[0];
    if (field.list === 'work') {
      const job = person.jobs.find(([title, company]) => title === get('jobTitle') && company === get('companyName'));
      if (!job) return 'foreign';
      const point = (text) => { const [year, month] = text.split('-').map(Number); return month ? { Month: month, Year: year } : null; };
      return { jobTitle: job[0], companyName: job[1], location: `${person.city}, ${person.state}`, currentlyWorkHere: !job[3], startDate: point(job[2]), endDate: job[3] ? point(job[3]) : null, roleDescription: 'Worked with a team of five' }[part] ?? null;
    }
    const school = person.schools.find((each) => each[2] === get('school'));
    if (!school) return 'foreign';
    return { school: [school[2]], degree: school[4] ? null : DEGREE[school[0]], fieldOfStudy: school[1] ? [school[1]] : null, lastYearAttended: { Year: +school[3] } }[part] ?? null;
  }
  if (field.list === 'web') { const mine = ['linkedin', 'github', 'website'].flatMap((name) => right(person, name)?.[0] || []); return mine.find((each) => plain(each) === plain(field.value)) || (mine.length ? mine[0] : null); }
  if (field.list) return null;
  const one = (kind) => right(person, kind)?.[0] ?? null, asked = id.split('--');
  if (/Questionnaire$/.test(asked[0])) { const kind = ASK[asked[1]][3]; return kind === 'theirs' ? null : kind === 'notice' ? { 14: 'Two weeks after an offer', 30: '30 days after an offer' }[person.facts.start] || null : one(kind); }   // notice: the engine's settled reading of "How soon can you start?"
  switch (id) {
    case 'country--country': case 'phoneNumber--countryPhoneCode': case 'selfIdentifiedDisabilityData--disabilityForm': return 'page';
    case 'name--legalName--firstName': return person.first; case 'name--legalName--lastName': return person.last; case 'address--city': return person.city; case 'address--countryRegion': return STATES[person.state];
    case 'emailAddress--emailAddress': return person.email; case 'phoneNumber--phoneNumber': return person.phone; case 'previousWorker--candidateIsPreviousWorker': return one('worked');
    case 'resumeAttachments--attachments': case 'quickApply--resume': return [person.resume.name];
    // nothing chosen in the settings: "I do not wish to answer"
    case 'personalInfoUS--gender': return one('gender') || NO; case 'personalInfoUS--ethnicity': return one('race') || NO; case 'personalInfoUS--veteranStatus': return one('veteran') || NO;
    case 'selfIdentifiedDisabilityData--disabilityStatus': return [one('disability') || 'I do not want to answer'];
  }
  return null;
}
const digits = (text) => String(text).replace(/\D/g, '').replace(/^1(?=\d{10}$)/, ''), plain = (text) => String(text).replace(/\s+/g, ' ').trim().toLowerCase();
const empty = (field) => field.kind === 'box' ? !field.value : Array.isArray(field.value) ? !field.value.length : field.value && typeof field.value === 'object' ? !Object.values(field.value).some(Boolean) : !field.value;
// -> right, empty (it could be known), WRONG, theirs (rightly left), page (the site wrote it)
function judge(field, person, all) {
  const want = key(field, person, all), none = empty(field), same = (a, b) => field.id === 'phoneNumber--phoneNumber' ? digits(a) === digits(b) : plain(a) === plain(b);
  if (want === 'page') return 'page';
  if (want === 'foreign') return none ? 'theirs' : 'foreign';   // an entry that is none of the person's. Only the site itself may have written it
  if (want === false) return field.value ? 'wrong' : 'right';
  if (none) return want === null ? 'theirs' : 'empty';
  if (want === null) return 'wrong';
  if (field.kind === 'box') return 'right';
  if (Array.isArray(want)) return field.value.length === want.length && want.every((each, i) => same(each, field.value[i])) ? 'right' : 'wrong';
  if (typeof want === 'object') return ['Month', 'Day', 'Year'].every((part) => (want[part] || 0) === (field.value[part] || 0)) ? 'right' : 'wrong';
  return same(want, field.value) ? 'right' : 'wrong';
}

const CSS = `*{box-sizing:border-box}body{margin:0;background:#f4f6fa;font:15px/22px Arial,sans-serif;color:#1b2333}#root{max-width:760px;margin:0 auto;padding:22px 24px 60px;background:#fff;min-height:100vh}.flag{padding:8px 16px;background:#fff3d6;font-size:13px;text-align:center}
h2{font-size:23px;margin:18px 0 6px}h3{font-size:18px;margin:26px 0 8px}h4{font-size:15px;margin:16px 0 6px}ol{display:flex;flex-wrap:wrap;gap:6px 14px;padding:0;list-style:none;color:#6b7689;font-size:13px}li[aria-current]{color:#0b57a4;font-weight:700}
label,legend{display:block;margin:12px 0 4px;font-weight:600;padding:0}fieldset{border:0;margin:0;padding:0;min-width:0}fieldset div label{display:inline;font-weight:400;margin-left:8px}.req{color:#b42318}input[type=text],textarea,button[aria-haspopup]{width:100%;max-width:440px;min-height:40px;padding:8px 10px;border:1px solid #8b95a7;border-radius:4px;background:#fff;font:inherit;text-align:left}
textarea{min-height:76px}[data-automation-id=dateInputWrapper]{display:inline-flex;gap:4px;align-items:center}[data-automation-id=dateInputWrapper] input{width:64px}.over{display:none}[data-automation-id=selectedItemList]{list-style:none;margin:0 0 4px;padding:0}[data-automation-id=selectedItemList] p{display:inline;margin:0}[data-automation-id=selectedItem]{display:inline-flex;gap:8px;padding:3px 9px;background:#e6eef8;border-radius:4px}
[data-automation-id=pageFooter]{display:flex;gap:12px;margin-top:30px;padding-top:16px;border-top:1px solid #d9dee8}button{min-height:38px;padding:8px 16px;border:1px solid #8b95a7;border-radius:20px;background:#fff;font:inherit;cursor:pointer}[data-automation-id=pageFooterNextButton]{background:#0b57a4;color:#fff;border-color:#0b57a4}[data-automation-id=errorBanner]{padding:12px 16px;border:1px solid #b42318;background:#fef3f2;border-radius:4px}[data-automation-id=inputAlert]{color:#b42318;font-size:13px}
[data-automation-widget=wd-popup],ul[role=listbox][tabindex]{max-width:440px;margin:8px auto;padding:6px 12px;border:1px solid #8b95a7;background:#fff;list-style:none}`;
// the page as one piece of HTML. With tell it reports to its own (local) company server what was saved on each step, and above all a Submit
const html = (shape, tell = true) => { const safe = (value) => JSON.stringify(value).replace(/</g, '\\u003c'), { parsed, ...rest } = shape;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Dispatch Coordinator</title><style>${CSS}</style></head><body><p class="flag" style="margin:0">Practice page. Invented company, invented people.</p><div id="root"></div>
<script>window.__wd = { shape: ${safe(rest)}, parsed: ${safe(parsed || null)}, account: null${tell ? `, tell: (what, step, data) => fetch('/practice-' + what, { method: 'POST', body: JSON.stringify({ job: location.pathname, what, step, data }) }).catch(() => {})` : ''} };</script>
<script>${fs.readFileSync(path.join(__dirname, 'page.js'), 'utf8').replace(/<\/script/g, '<\\/script')}</script></body></html>`; };
module.exports = { FORMS, SCORED, ASK, form, html, key, judge, empty, people, NO };
