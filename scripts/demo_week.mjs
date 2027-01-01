// demo_week.mjs (12-31): the made-up person of scripts/demo_all.mjs after a week ("A week later" in the demo strip). Every company, job and answer is invented; nothing was sent to anyone.
// week({ jobs, uid, id }) -> { t, me, cards, gone }: what stands in their account, what they told us in My answers, and what the apply server has in hand.
//   jobs: made-up jobs of their own search (job_feed_jobs), so Jobs, Applications and Resumes talk about the same ones
import { resumeText, letterText } from './demo_engine.mjs';
const CONTACT = 'Dallas, TX | 214-555-0142 | sample.person@example.com | linkedin.com/in/jordan-sample-demo';
const DAY = 864e5, MIN = 6e4, pad = (n) => String(n).padStart(2, '0');
const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, word = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
/** a moment n days from now at this hour, never in the future for a day that is over or today */
const moment = (n, h = 10, m = 0) => { const d = new Date(); d.setDate(d.getDate() + n); d.setHours(h, m, 0, 0); return n <= 0 && +d > Date.now() ? new Date(Date.now() - 90 * MIN) : d; };
const workday = (n) => { const d = moment(n, 10, 30); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; };
export const SEARCH = { title: 'store manager', place: 'Dallas, TX', miles: 25, remote: 'also' };
export const OWN = ['Jordan Sample', 'Store Manager', CONTACT, '', 'PROFESSIONAL SUMMARY', 'Store manager with 6 years in retail. Runs a team of 12, the weekly schedule and the stock room.', '', 'PROFESSIONAL EXPERIENCE',
  'Store Manager, Sample Street Group, Dallas, TX | Apr 2022 - Present', '- Lead a team of 12 and plan the weekly schedule.', '- Train 4 new people a year on cash handling and customer service.', '- Cut repeat errors by 18% with a short daily checklist.', '- Count stock every month and order what runs low.',
  'Assistant Store Manager, Made-Up Partners, Irving, TX | Jun 2020 - Mar 2022', '- Opened and closed the store.', '- Helped customers and handled returns.', '- Built displays for each season.', '', 'SKILLS', 'Scheduling, cash handling, customer service, inventory management, Microsoft Excel', 'Languages: Spanish (conversational)', '', 'EDUCATION', 'Associate degree, Made-Up Community College, Dallas, TX, 2020'].join('\n');
/** the resume made for one job: the same two jobs, dates and numbers as in their own, never another past title; only the order and the words follow the posting */
const WORDS = { 'Visual merchandising': 'Built seasonal displays (visual merchandising) that kept the front of the store fresh.', 'Inventory management': 'Count stock every month and order what runs low (inventory management).', 'Scheduling': 'Plan the weekly schedule for a team of 12.', 'Cash handling': 'Train 4 new people a year on cash handling.', 'Customer service': 'Settle customer questions and returns on the spot (customer service).' };
// a job title goes on top only where the last job was that kind of work: a store manager does not become an engineer. said: what they confirmed themselves
const NEAR = /store|shop|retail|manager|supervisor|lead\b|cashier|sales|customer|front desk|guest|host|assistant|coordinator/i, FAR = /engineer|developer|software|data|nurse|clinical|electric|plumb|attorney|account|product|project|marketing|\bIT\b/i;
export function tailored(j, { said = [], contact = CONTACT } = {}) {
  const has = Object.keys(WORDS), first = [...j.needs.filter((x) => has.includes(x)), ...has.filter((x) => !j.needs.includes(x))], now = first.filter((x) => x !== 'Visual merchandising'), can = (x) => x.toLowerCase();
  return resumeText({ name: 'Jordan Sample', headline: NEAR.test(j.title) && !FAR.test(j.title) ? j.title : 'Store Manager', contact, summary: `Store manager with 6 years in retail. Strong in ${can(first[0])}, ${can(first[1])} and ${can(first[2])}.`,
    jobs: [{ role: 'Store Manager', org: 'Sample Street Group', place: 'Dallas, TX', dates: 'Apr 2022 - Present', bullets: ['Lead a team of 12 and open and close the store.', ...now.map((x) => WORDS[x]), 'Cut repeat errors by 18% with a short daily checklist.'] },
      { role: 'Assistant Store Manager', org: 'Made-Up Partners', place: 'Irving, TX', dates: 'Jun 2020 - Mar 2022', bullets: [WORDS['Visual merchandising'], 'Helped customers and handled returns.', 'Opened and closed the store.'] }],
    skills: [['Retail', [...first.map(can), ...said.filter((x) => !first.some((y) => can(y) === can(x)))].join(', ')], ['Tools', 'Microsoft Excel'], ['Languages', 'Spanish (conversational)']], education: [{ degree: 'Associate degree', school: 'Made-Up Community College', place: 'Dallas, TX', dates: '2020' }] });
}
export const letter = (j, date) => { const [a, b] = [...j.needs.filter((x) => WORDS[x]), 'Scheduling', 'Cash handling'].map((x) => x.toLowerCase()); return letterText({ name: 'Jordan Sample', contact: CONTACT, company: j.company, date, paragraphs: [`I would like to join ${j.company} as ${/^[aeiou]/i.test(j.title) ? 'an' : 'a'} ${j.title}. I have run a store in Dallas since 2022, with ${a} and ${b} in every week of it.`, 'Last year we cut repeat errors by 18% with a short checklist we filled in every morning. I would bring that habit with me, along with a calm way of training new people.', 'Thank you for reading. I would be glad to talk.'] }); };
export const ME = { profile: { firstName: 'Jordan', lastName: 'Sample', email: 'sample.person@example.com', phone: '214-555-0142', city: 'Dallas', state: 'TX', zip: '75201' }, facts: { workUS: 'yes', sponsor: 'never', anyEmployer: 'yes', age: '21plus', pay: { amount: 58000, unit: 'year' }, shifts: ['days', 'evenings'], start: 14, sms: 'yes', site: ['onsite'], certs: [], skills: [{ name: 'Scheduling', years: 6 }], education: 'associate', background: 'yes', crime: 'none', clearance: 'none', setup: 2 }, yes: null, picked: true, approved: 1 };

// what happened to each job. day: when it was sent; r: a resume was made for it; l: with a cover letter; server: it went out through us
const STORY = [
  { as: 'talk', want: /^Store Manager$/, day: -6, h: 11, r: 1, l: 1, server: 1 },
  { as: 'asked', want: /^Retail Store Manager$/, day: -5, h: 9, r: 1, server: 1 },
  { as: 'no', want: /^Store Manager$/, day: -6, h: 15, r: 1, server: 1 },
  { as: 'late', want: /^Store Team Manager$/, day: -7, h: 13, r: 1 },
  { as: 'sent', want: /^Store Manager, Evenings$/, day: -4, h: 18, server: 1 },
  { as: 'sent', want: /^Assistant Store Manager$/, day: -3, h: 8, m: 40, server: 1 },
  { as: 'sent', want: /^Store Manager$/, day: -2, h: 12, m: 15, r: 1, l: 1, server: 1 },
  { as: 'sent', want: /^Retail Store Manager$/, day: -1, h: 17, m: 5, server: 1 },
  { as: 'ask', want: /^Store Manager$/, day: 0, r: 1 },
  { as: 'run', want: /^Assistant Store Manager$/, day: 0 },
  { as: 'saved', want: /^Store Manager$/, day: -1, r: 1 },
  { as: 'saved', want: /^Retail Store Manager$/, day: 0 },
  { as: 'gone', want: /^Store Manager, Evenings$/, day: -5 }
];
export function week({ jobs, uid, id }) {
  const left = [...jobs], seen = new Set(), take = (want, sent) => { const free = (j) => !seen.has(j.company.split(' ')[0]) && (!sent || /greenhouse/.test(j.url)); let i = left.findIndex((j) => want.test(j.title) && free(j)); if (i < 0) i = left.findIndex(free);      // sent: it went out through us, so it is on a system we can send to
      const j = left.splice(i < 0 ? 0 : i, 1)[0]; seen.add(j.company.split(' ')[0]); return j; };
  let gone = 0; const t = { applications: [], resumes: [], resumego_sessions: [], resumego_packs: [], own_resumes: [{ id: id(), user_id: uid, name: 'Jordan Sample resume.pdf', body: OWN, added_at: moment(-7, 9, 20).toISOString() }] }, cards = [];
  for (const s of STORY) {
    const j = take(s.want, s.server || /^(ask|run)$/.test(s.as)), at = s.day === 0 && s.as !== 'saved' ? new Date(Date.now() - 4 * MIN) : moment(s.day, s.h || 10, s.m || 0), row = { id: id(), user_id: uid, resume_id: null, company: j.company, role: j.title, status: 'applied', applied_at: key(at) + 'T00:00:00+00:00', follow_up_at: null, notes: null, source_url: j.url, posting_text: j.posting, interview_at: null, closed_reason: null, thanked_on: null, created_at: new Date(at - 25 * MIN).toISOString(), updated_at: at.toISOString() };
    if (s.r) { const needs = (String(j.posting).split(/requirements/i)[1] || '').split('\n').map((x) => x.replace(/^[-\s]+/, '').trim()).filter((x) => x && x.length < 40 && !/years|what you get|insurance|paid time/i.test(x)).slice(0, 6), of = { title: j.title, company: j.company, needs }, made = new Date(at - 15 * MIN).toISOString(), r = { id: id(), user_id: uid, title: [j.title, j.company].join(', '), target_role: j.title, target_company: j.company, tailored_resume_text: tailored(of), cover_letter_text: s.l ? letter(of, at) : null, builder_json: null, created_at: made, updated_at: made }; t.resumes.push(r); row.resume_id = r.id; t.resumego_sessions.push({ id: id(), user_id: uid, status: 'complete', stripe_session_id: s.day < -5 ? 'cs_test_week' + t.resumes.length : 'PRO:' + r.id, result_resume_id: r.id, created_at: made }); }
    const answers = [['First name', 'Jordan'], ['Last name', 'Sample'], ['Email', ME.profile.email], ['Phone', ME.profile.phone], ['City', 'Dallas, TX'], ['Are you authorized to work in the United States?', 'Yes'], ['When can you start?', 'In 2 weeks'], ['Resume', s.r ? `Jordan-Sample-${j.title.replace(/\W+/g, '-')}.pdf` : 'Jordan Sample resume.pdf']];
    const card = (x) => cards.push({ id: row.id, feed: j.id, title: j.title, company: j.company, link: j.url, place: 'Dallas, TX', pay: '', resume: answers.at(-1)[1], tailored: null, step: 'open', code: '', why: '', proof: '', at: +at, made: +at, rows: answers, asks: [], agrees: [], picture: false, live: false, copy: false, fileOut: 0, kind: 'plain', packet: { profile: ME.profile }, facts: ME.facts, ...x });
    if (s.server) { card({ state: 'sent', fileOut: at - 40000, copy: true, proof: 'Thank you for applying. Your application has been received.' }); row.notes = 'What was sent on ' + word(at) + '\n' + answers.map((a) => a.join(': ')).join('\n'); }
    if (s.as === 'talk') Object.assign(row, { status: 'interview', interview_at: workday(4).toISOString(), updated_at: moment(-1, 14, 10).toISOString() });
    if (s.as === 'asked') Object.assign(row, { notes: 'They asked a question on ' + word(moment(-1)) + '\n\n' + row.notes, updated_at: moment(-1, 15, 30).toISOString() });
    if (s.as === 'no') Object.assign(row, { status: 'rejected', updated_at: moment(-2, 9).toISOString() });
    if (s.as === 'gone') gone = j.id; if (s.as === 'gone') Object.assign(row, { status: 'closed', applied_at: null, updated_at: moment(-3, 9).toISOString() });
    if (/^(saved|ask|run)$/.test(s.as)) Object.assign(row, { status: 'saved', applied_at: null });
    if (s.as === 'ask') card({ state: 'check', seen: 's-week', kind: 'one', asks: [{ ask: 'Can you work weekends?', kind: 'yesno', options: ['Yes', 'No'] }, { ask: 'Why do you want to work at our stores?', kind: 'long', options: [], max: 600, aboutUs: true }] });
    if (s.as === 'run') card({ state: 'working', step: 'fill', made: Date.now() + 25000, consent: { kind: 'job' } });      // it goes on by itself: about half a minute after "A week later" was pressed it stands under Sent
    t.applications.push(row);
  }
  t.resumes.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return { t, cards, gone, me: structuredClone(ME), since: moment(-5, 8, 30), joined: moment(-7, 9).toISOString() };
}
