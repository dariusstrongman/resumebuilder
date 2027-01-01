// demo_all.mjs (12-31): the dashboard of a brand-new, made-up person, to click through on this computer only. Branch demo-all-1231, never merged.
//   node scripts/demo_all.mjs [port]      http://127.0.0.1:4800/
// The real pages and the real job server code (a Postgres inside this process). The order server, the apply server, the sign-in and the checkout are stand-ins: nothing leaves this
// computer, nothing is bought or sent, and what is typed or uploaded stays in memory and is gone with "Start over as a new person" or when this process ends.
import { connect, createServer as door } from 'node:net';
import { readFileSync } from 'node:fs';
import { wages } from '../server/job-feed/pay.mjs';
import { randomUUID } from 'node:crypto';
import { free } from './job_feed/free_world.mjs';
import { world } from './dashboard_world.mjs';
import { applyStub, KINDS, PERMIT, SPONSOR, TRUE } from './job_feed/apply_stub.mjs';
import { apiStub } from './job_feed/api_stub.mjs';
import { kindOf, stocker } from './demo_jobs.mjs';
import { townsOpen } from './demo_town_open.mjs';
import { paper } from './dash_people.mjs';
import { docxFor, fileNames, letterText, pdfFor, resumeText } from './demo_engine.mjs';
import { demoMail } from './demo_mail.mjs';
import { week, OWN, tailored, letter, SEARCH as WEEK_SEARCH } from './demo_week.mjs';
import { CAN_APPLY, demoAutopilot } from './demo_autopilot.mjs';
import { CODE, demoReplies } from './demo_replies.mjs';
import { scoreText } from '../server/job-feed/score_text.mjs';
import { draftFrom } from '../server/job-feed/draft_answer.mjs';
import { suggestions } from './demo_suggest.mjs';
const PORT = +process.argv[2] || 4800, ORIGIN = 'http://127.0.0.1:' + PORT, DAY = 864e5, at = (n = 0) => new Date(Date.now() + n * DAY).toISOString();
process.on('unhandledRejection', (e) => console.error('demo:', e && e.code || e && e.message)); process.on('uncaughtException', (e) => console.error('demo:', e && e.code || e && e.message));

// ---- the finished resume: Jordan's, made up, with the job's own title, company and needs in it
const clean = (t, n = 70) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
function jobOf(text, id) {
  const a = id && w.t.applications.find((x) => x.id === id); if (a) return { title: clean(a.role), company: clean(a.company), needs: needsOf(text || a.posting_text) };
  const lines = String(text || '').trim().split('\n'), first = clean(lines[0], 120), second = clean(lines[1], 60), m = /^(.{3,70}?) (?:at|with|-|\|) (.{2,60})$/.exec(first); return { title: m ? m[1] : first.length < 60 && first ? first : 'Office Administrator', company: m ? m[2].split(',')[0] : first.length < 60 && /^[A-Z][^.:,$]{2,50}$/.test(second) ? second : '', needs: needsOf(text) };
}
const needsOf = (t) => (String(t || '').split(/requirements:|^\W*requirements\W*$/im)[1] || '').split('\n').map((x) => x.replace(/^[-*•\s]+/, '').trim()).filter((x) => x && x.length < 40 && !/years|what you get|insurance|paid time|^pay\b|\$\s?\d/i.test(x)).slice(0, 6);
const CONTACT = 'Dallas, TX | 214-555-0142 | sample.person@example.com | linkedin.com/in/jordan-sample-demo', low = (x) => (/^[A-Z]{2}|^[A-Z]\w*[A-Z]|Microsoft|Spanish|Windows|Active/.test(x) ? x : x[0].toLowerCase() + x.slice(1));
/** the name and the contact line of the resume they gave, so what comes back is theirs at the top; Jordan's when there is none */
function topOf(text) {
  const own = typeof w === 'object' && w && w.t && (w.t.own_resumes || [])[0], l = String(text || own && own.body || '').replace(/\*\*/g, '').split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 8);
  const at = l.findIndex((x) => /\S+@\S+\.\S+|\b\d{3}\)?[ .-]?\d{3}[ .-]?\d{4}\b/.test(x)), name = l[0] || ''; if (at < 1 || l[at].length > 110 || !/^[\p{L}.' -]{4,40}$/u.test(name)) return ['Jordan Sample', CONTACT];
  const contact = l[at].split(/\s+[|\u2022\u00b7]\s+/).filter((x) => /@|\d{3}.*\d{4}|, ?[A-Z]{2}\b|linkedin|github|\.\w{2,}/i.test(x)).join(' | ');      // a job title in the same line is not part of it
  return [name === name.toUpperCase() ? name.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : name, contact || CONTACT];
}
/** the line assets/did-this.js puts into the order, and what the live engine is to do with it: always among the skills, and under a job only where that job is this kind of work and the work uses it */
const saidIn = (text) => (/^Confirmed skills: (.+)$/m.exec(String(text || '')) || ['', ''])[1].split(', ').filter(Boolean);
const fitting = (x, k, text) => [...k.needs, ...k.duties].some((n) => n.toLowerCase().includes(x.toLowerCase().split(' ')[0])) && String(text).split('\n').some((l) => l.length < 110 && /\b(19|20)\d\d\b/.test(l) && kindOf(l).duties[0] === k.duties[0]);
// the made-up person's own resume: what comes back is the same two jobs, in the order of the posting. Nothing is added that the resume does not say (for a job far from it too: the pasted link asks for Python)
const jordans = (text) => { const t = String(text || ((w && w.t && (w.t.own_resumes || [])[0]) || {}).body || ''); return /^\W*jordan sample/i.test(t) && /Sample Street Group/.test(t) && /Assistant Store Manager/.test(t); }, asks = (j) => ({ ...j, needs: [...new Set([...j.needs, ...kindOf(j.title).needs])] });
/** somebody else's resume, tried out in the demo: their own words come back, never Jordan's jobs under their name. Lines a PDF broke are joined, what the posting asks for moves up among the points of each job, and it stays on one page */
function theirs(j, text) {
  const own = String(text || ((w && w.t && (w.t.own_resumes || [])[0]) || {}).body || ''), said = saidIn(own), rows = [], head = (l) => /^[A-Z][A-Z &,/|()-]{4,50}$/.test(l), dot = (l) => /^[-*\u2022]\s+/.test(l), year = (l) => /\b(19|20)\d\d\b/.test(l) && l.length < 130;
  if (own.length < 500 || !/experience/i.test(own) || topOf(own)[0] === 'Jordan Sample') return '';
  for (const l of own.split('\n').map((x) => x.replace(/^\u2022\s*/, '* ').replace(/\t+/g, ' | ').trim()).filter((x) => x && !/^Confirmed skills:/.test(x))) { const was = rows[rows.length - 1]; if (rows.length > 3 && was && !dot(l) && !head(l) && !head(was) && !year(l) && !year(was) && !/^[A-Z][\w ,&\/-]{2,45}: /.test(l) && (/^[a-z]/.test(l) || was.length > 70 && !/[.!?:]$/.test(was))) rows[rows.length - 1] = was + (/\w-$/.test(was) ? '' : ' ') + l; else rows.push(l); }
  const asks_ = [...new Set([...j.needs, ...kindOf(j.title).needs])].map((x) => x.toLowerCase().split(' ')[0]), hits = (l) => asks_.filter((x) => l.toLowerCase().includes(x)).length, made_ = (most) => { const out = []; for (let i = 0; i < rows.length;) { if (!dot(rows[i])) { out.push(rows[i++]); continue; } const run = []; while (i < rows.length && dot(rows[i])) run.push(rows[i++]); out.push(...run.map((l, n) => [l, hits(l), n]).sort((x, y) => y[1] - x[1] || x[2] - y[2]).slice(0, most).map((x) => x[0])); } return out; };
  let out = made_(99); for (let most = 7; most > 0 && out.reduce((n, l) => n + Math.ceil(l.length / 105), 0) > 52; most--) out = made_(most);
  const k = out.findIndex((l) => /^(\w+ )?skills\b/i.test(l) && l.length < 50); if (said.length) k < 0 ? out.push('SKILLS', said.join(', ')) : out.splice(k + 1, 0, said.join(', ')); return out.join('\n');
}
function resumeOf(j, text) {
  if (jordans(text)) return tailored(asks(j), { said: saidIn(text), contact: topOf(text)[1] });
  const own_ = theirs(j, text); if (own_) return own_;
  const said = saidIn(text), k = kindOf(j.title), needs = [...new Set([...said, ...[...j.needs, ...k.needs].filter((n) => !said.some((x) => x !== n && x.split(' ').pop().toLowerCase() === n.split(' ').pop().toLowerCase()))])].slice(0, 8 + said.length), base = j.title.replace(/^(senior|lead) /i, '').replace(/,.*$/, ''), [name, contact] = topOf(text);
  return resumeText({ name, headline: j.title, contact, summary: `${base} with 6 years of experience in Dallas. Known for ${low(needs[0])} and ${low(needs[1])}, steady work and clear notes.`,
    jobs: [{ role: base, org: 'Sample Street Group', place: 'Dallas, TX', dates: 'Apr 2022 - Present', bullets: [...k.duties.map((x) => x + '.'), ...said.filter((x) => fitting(x, k, text)).map((x) => `Used ${low(x)} on the job.`), 'Cut repeat errors by 18% with a short daily checklist.', 'Train 4 new people a year.'] },
      { role: base, org: 'Made-Up Partners', place: 'Irving, TX', dates: 'Jun 2020 - Mar 2022', bullets: [`Used ${low(needs[2] || needs[0])} and ${low(needs[3] || needs[1])} every day.`, 'Answered questions the same day and followed up.', 'Kept records complete for two yearly reviews.', 'Filled in for the team lead during vacations.'] }],
    skills: [['Core', needs.join(', ')], ['Languages', 'Spanish (conversational)']], education: [{ degree: 'Associate degree', school: 'Made-Up Community College', place: 'Dallas, TX', dates: '2020' }] });
}
function letterOf(j, text) {
  if (jordans(text)) return letter({ ...asks(j), company: j.company || 'your team' }, new Date());
  if (theirs(j, text)) { const [name, contact] = topOf(text); return letterText({ name, contact, company: j.company, date: new Date(), paragraphs: [`I would like to join ${j.company || 'your team'} as ${/^[aeiou]/i.test(j.title) ? 'an' : 'a'} ${j.title}. My resume shows the work I have done and what came out of it.`, 'I would be glad to tell you more about the parts that matter most to you.', 'Thank you for reading. I hope we can talk soon.'] }); }
  const k = kindOf(j.title), [name, contact] = topOf(text); return letterText({ name, contact, company: j.company, date: new Date(), paragraphs: [`I would like to join ${j.company || 'your team'} as ${/^[aeiou]/i.test(j.title) ? 'an' : 'a'} ${j.title}. For the last four years I have done this work in Dallas, with ${low(k.needs[0])} and ${low(k.needs[1])} in every week of it.`,
    'Last year we cut repeat errors by 18% with a short checklist we filled in every morning. I would bring that habit with me, along with a calm way of training new people.', 'Thank you for reading. I would be glad to talk.'] });
}
const b64 = (x) => Buffer.from(x).toString('base64');
const made = (text) => pdfFor(text) || paper(text), nameOf = (text) => { const l = String(text).split('\n')[0].replace(/\*\*/g, ''); return l === l.toUpperCase() ? l.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : l; };
// the fields of the live answers: the files and their names, the letter only when there is one
const files = (r) => ({ resume_text: r.tailored_resume_text, file_names: fileNames(nameOf(r.tailored_resume_text)), resume_pdf_base64: b64(made(r.tailored_resume_text)), resume_docx_base64: b64(docxFor(r.tailored_resume_text)), ...(r.cover_letter_text ? { cover_letter_text: r.cover_letter_text, cover_pdf_base64: b64(made(r.cover_letter_text)), cover_docx_base64: b64(docxFor(r.cover_letter_text)) } : {}) });

// ---- what the made-up companies ask. The first one asks what we cannot know, the next ones only what is new
const START = { ask: 'When could you start?', kind: 'text', options: ['Right away', 'In two weeks', 'In a month'], group: 'company', input: 'tap' }, WHY = { ask: 'Why do you want to work with us?', kind: 'long', options: [], max: 600, aboutUs: true, group: 'words', input: 'long' };
const written = (ask) => ({ ask, kind: 'long', options: [], max: 600, group: 'words', input: 'long' });      // at most 2 of these at one company, and the first one asks none
Object.assign(KINDS, { demoFirst: { asks: [PERMIT, SPONSOR, START], agrees: [TRUE] }, demoWhy: { asks: [PERMIT, SPONSOR, WHY, written('Describe your customer service experience.')], agrees: [TRUE] }, demoPeople: { asks: [written('Tell us about a time you dealt with a difficult person.'), written('What is your greatest strength?')], agrees: [TRUE] }, demoSkill: { asks: [written('Describe your customer service experience.'), written('Describe your experience with training new people.')], agrees: [TRUE] }, demoCode: { asks: [], agrees: [], end: { ...KINDS.emailed.end, codeSentTo: 'sample.person@example.com', codeFrom: 'no-reply@mail.example.com' } } });
const EVIO = JSON.parse(readFileSync(new URL('demo_evio.json', import.meta.url), 'utf8')), sameJob = (a, b) => String(a || '').split(/[?#]/)[0].replace(/\/$/, '') === String(b || '').split(/[?#]/)[0].replace(/\/$/, '');      // one real public posting, read once on 01-01: its words and the questions of its form. Nothing ever goes to that company
KINDS.evio = { asks: EVIO.asks.map(({ ask, type, options }) => ({ ask, options, ...(/multi_select/.test(type) ? { kind: 'many', input: 'tap', group: 'facts' } : options.length ? { kind: options.join() === 'Yes,No' ? 'yesno' : 'text', input: 'tap', group: 'facts' } : /^LinkedIn/.test(ask) ? { kind: 'text', input: 'text', group: 'facts', from: 'linkedin', optional: true } : { kind: 'text', input: 'text', group: 'words', max: 255 }) })), agrees: [] }; // a second link to paste, made up: 1001 asks nothing, 1002 when to start and the permit, 1003 start, pay and two written questions, in free text
const HARBOR = /^https:\/\/job-boards\.greenhouse\.io\/harborsample\/jobs\/(\d+)/, PAY_ASK = { ask: 'What are your pay expectations?', kind: 'text', options: [], group: 'company', input: 'text' }, SOON = { ask: 'When can you start?', kind: 'text', options: [], group: 'company', input: 'text' };
const INN = { title: 'Front Desk Helper', company: 'Harbor Sample Inn', place: 'Dallas, TX', pay: '$18.00 - $22.00 an hour', text: 'We look for a friendly person at our front desk.\n\nRequirements:\n- Microsoft Excel\n- Phone skills\n- Scheduling\n- Customer service\n\nYou answer calls, greet guests and keep the calendar in order.\n\nPay: $18.00 - $22.00 an hour.' };
KINDS.innStart = { asks: [PERMIT, START], agrees: [TRUE] }; KINDS.innWords = { asks: [SOON, PAY_ASK, { ask: 'Please describe your experience with scheduling.', kind: 'long', options: [], max: 1000, group: 'words', input: 'long' }, WHY], agrees: [] };
const innKind = (u) => { const m = HARBOR.exec(u || ''); return !m ? '' : m[1] === '1002' ? 'innStart' : m[1] === '1003' ? 'innWords' : 'plain'; };
const pasted = (s) => Object.assign(s, { kindOf: (a) => (sameJob(a.url, EVIO.url) ? 'evio' : innKind(a.url)), look: (url) => (sameJob(url, EVIO.url) ? { letter: '' } : {}) });
const YES_ALL = 'Tick this standard box for me on every application: that my information is true and complete.';      // the live words also say "I see it each time before I press Send": they have to change before applications go out by themselves
const ASKING = ['demoFirst', 'plain', 'demoWhy', 'demoPeople', 'plain', 'demoCode', 'demoSkill'];
// ---- the original file of their own resume, in memory only: it is there as long as its row is (docs/demo-1231/original-file.md)
let original = null; const holds = (id, when) => !!original && (w.t.own_resumes || []).some((r) => r.user_id === me && r.id === original.id && r.added_at === original.at) && (!id || original.id === id && original.at === when);
async function ownFile(url, q) {
  const id = url.searchParams.get('id'), when = url.searchParams.get('at');
  if (q.method === 'PUT') { const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n <= 5 * 1024 * 1024) parts.push(c); } const mine = n > 0 && n <= 5 * 1024 * 1024 && (w.t.own_resumes || []).some((r) => r.user_id === me && r.id === id && r.added_at === when); if (mine) original = { id, at: when, bytes: Buffer.concat(parts) }; return { type: 'application/json', body: JSON.stringify({ ok: mine }) }; }
  return { type: 'application/octet-stream', body: holds(id, when) ? original.bytes : '' };
}

// ---- the person
const list = await free({ pay: { ...JSON.parse(readFileSync(new URL('job_feed/pay_sample.json', import.meta.url), 'utf8')), wages } }); await list.d.sql('delete from job_feed_jobs'); await townsOpen(list.d); let w, me, stub, auto, api, carts, tickets, later = null;      // later: the person after a week (scripts/demo_week.mjs), or null for the new one
const sub = () => w.t.subscriptions[0], pro = () => !!sub() && sub().status === 'active';
/** the copy for one application: the address where companies reply takes the place of their own email at the top */
const withEmail = (text, to) => { const own = to && (String(text).split('\n').filter((l) => l.trim()).slice(0, 8).join('\n').match(/[\w.+%-]+@[\w-]+(?:\.[\w-]+)+/) || [])[0]; return own ? String(text).replaceAll(own, to) : text; };
/** Autopilot for this person: what it sends gets its own tailored resume and stands in Applications by itself (scripts/demo_autopilot.mjs) */
function autopilot(s, more) {
  const id = me; return demoAutopilot(s, list.d, { id: randomUUID, pdf: made, stock: (p) => stock(p), me: id, sync, applied: () => w.t.applications.filter((a) => a.status !== 'saved' && a.source_url).map((a) => a.source_url), person: async () => ({ profile: w.t.profiles[0] || {}, resumes: resumesNow() }), month: () => ({ of: 50, left: Math.max(0, 50 - used()), again: (sub() ? Date.parse(sub().current_period_start) : Date.now()) + 30 * DAY }),
    made(y, to) {
      const j = jobOf([y.title, y.company].join(' at ')), text = resumeOf({ ...j, title: y.title, company: y.company }), row = { id: randomUUID(), user_id: id, title: [y.title, y.company].join(', '), target_role: y.title, target_company: y.company, tailored_resume_text: text, cover_letter_text: letterOf({ ...j, title: y.title, company: y.company }), builder_json: null, created_at: at(), updated_at: at() }; if (me !== id) return { file: '', text };
      w.t.resumes.push(row); w.t.resumego_sessions.push({ id: randomUUID(), user_id: id, status: 'complete', stripe_session_id: 'PRO:' + row.id, result_resume_id: row.id, created_at: at() });
      w.t.applications.push({ id: y.id, user_id: id, resume_id: row.id, company: y.company, role: y.title, status: 'applied', applied_at: at(), follow_up_at: null, notes: 'Sent by Autopilot', source_url: y.url, posting_text: '', interview_at: null, closed_reason: null, thanked_on: null, created_at: at(), updated_at: at() });
      return { text: withEmail(text, to), file: fileNames(nameOf(text)).resume ? fileNames(nameOf(text)).resume.pdf : 'Resume.pdf' };
    }, ...more });
}
function fresh() {
  const id = randomUUID(); me = id; later = null; carts = new Map(); tickets = new Map(); stub = pasted(applyStub({ yes: YES_ALL, kinds: ASKING, anyCode: true, limit: 10 })); api = apiStub({ key: false, email: 'sample.person@example.com', anyCode: true, checkout: (pack) => buy({ kind: 'credits', pack }).body.payment_url }); stub.given = true; stub.pdf = made(resumeOf({ title: 'Store Manager', company: '', needs: [] })); demoReplies(stub, { email: 'sample.person@example.com', first: 'Jordan', last: 'Sample' }); auto = autopilot(stub);
  return { user: { id, email: 'sample.person@example.com', user_metadata: { display_name: 'Jordan Sample' }, created_at: at(), app_metadata: { job_feed: true } }, t: { profiles: [{ id, email: 'sample.person@example.com', display_name: 'Jordan Sample' }], subscriptions: [], resumes: [], own_resumes: [], did_this: [], resumego_sessions: [], resumego_packs: [], applications: [] } };
}
function setPro(on, plan = 'pro_monthly') {
  if (!on && stub) for (const j of stub.jobs.values()) { const a = j.state === 'sent' && w.t.applications.find((x) => x.id === j.id && x.status === 'saved'); if (a) Object.assign(a, { status: 'applied', applied_at: new Date(j.at || Date.now()).toISOString(), updated_at: at() }); }      // what Pro sent stays sent when Pro ends
  const ago = later && on ? (Date.now() - later.since) / DAY : 0; w.t.subscriptions = on ? [{ id: 's-' + randomUUID(), user_id: me, plan, status: 'active', current_period_start: at(-ago), current_period_end: at((plan === 'pro_yearly' ? 365 : 30) - ago), cancel_at_period_end: false, created_at: at(-ago) }] : []; w.user.app_metadata = { job_feed: true, ...(on ? { apply: true } : {}) }; }
/** the same person after a week, with Pro: seven days of jobs, resumes and answers (scripts/demo_week.mjs) */
async function aWeekLater() {
  await list.d.sql('delete from job_feed_prefs where user_id = $1', [me]); Object.assign(w, fresh()); await feed({ action: 'save', prefs: WEEK_SEARCH });
  const jobs = await list.d.sql("select id, title, company, url, posting from job_feed_jobs where title ilike $1 and city = 'Dallas' and not remote order by posted desc, id limit 120", ['%' + WEEK_SEARCH.title + '%']);
  const x = week({ jobs, uid: me, id: randomUUID }); later = x; w.t = { ...w.t, ...x.t }; w.t.profiles[0].target_role = 'Store Manager'; w.t.profiles[0].target_location = WEEK_SEARCH.place; w.user.created_at = x.joined;
  const pdf = stub.pdf; stub = pasted(applyStub({ yes: YES_ALL, kinds: ASKING, anyCode: true, limit: 10, me: x.me })); stub.pdf = pdf; stub.given = true; for (const c of x.cards) stub.jobs.set(c.id, c); setPro(true); demoReplies(stub, { email: 'sample.person@example.com', first: 'Jordan', last: 'Sample' }).week(x.cards.filter((c) => c.state === 'sent').map((c) => ({ ...c, as: (x.t.applications.find((a) => a.id === c.id) || {}) }))); auto = autopilot(stub, { before: x.cards.filter((c) => c.state === 'sent').map((c) => ({ id: c.id, title: c.title, company: c.company, place: c.place, at: c.at, state: 'sent', proof: c.proof, copy: true, picture: false, old: true })).sort((a, b) => b.at - a.at), rules: { titles: [{ title: 'Store manager', level: 'any' }], place: WEEK_SEARCH.place, miles: WEEK_SEARCH.miles, remote: 'also', pay: null, shifts: [], hours: [], unsaid: 'apply', match: 40, mode: 'auto', most: 5, skip: [] } }); await list.d.sql('update job_feed_jobs set closed_at = now() where id = $1', [x.gone]); oneByOne(() => feed({ action: 'list' })).catch(() => {});      // the match numbers are worked out while the person looks at Applications
}
const textsNow = () => resumesNow().sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 40).map((r) => ({ id: r.id, text: r.tailored_resume_text })), resumesNow = () => [...w.t.resumes.filter((r) => r.tailored_resume_text), ...(w.t.own_resumes || []).map((r) => ({ id: r.id, tailored_resume_text: r.body, created_at: at(3650) }))];
/** what the job server may know of this person: the same tables it reads in the real database */
async function sync() {
  const p = w.t.profiles[0] || {}; await list.d.sql('update job_feed_settings set can_apply = $1', [CAN_APPLY]); await list.d.person({ id: me, pro: pro(), profile: p, resumes: resumesNow() });      /* their own resume always counts as the first one, however many we made after it */ await list.d.sql('delete from applications where user_id = $1', [me]);
  await list.d.sql('delete from did_this where user_id = $1', [me]); for (const r of w.t.did_this || []) await list.d.sql('insert into did_this (user_id, thing, created_at) values ($1, $2, $3)', [me, r.thing, r.created_at]);
  for (const a of w.t.applications) await list.d.sql('insert into applications (user_id, company, role, status, source_url, notes) values ($1, $2, $3, $4, $5, $6)', [me, a.company || null, a.role || null, a.status, a.source_url || null, a.notes || null]);
}
let turn = Promise.resolve(); const oneByOne = (run) => (turn = turn.then(run, run));

/** Any job near any US city: its made-up jobs are put in the list the moment it is searched (demo_jobs.mjs), and the site's own search finds them. */
const stock = stocker(list.d);
async function feed(b) {
  await sync();
  // the two calls of the real job server for a pasted link (server/job-feed): the same code, so a number and a draft here are what the live ones would be
  if (b.action === 'match_posting' && b.job && b.job.url) {      // a job of our own list: the number that stands on its card, also after a refresh. The live server does not know the address yet (docs/demo-handoff/dad-free.md)
    const row = (await list.d.sql('select id from job_feed_jobs where url = $1 limit 1', [String(b.job.url)]))[0], seen = row && await list.d.ask(me, { action: 'job', id: Number(row.id) }), m = seen && seen.status === 200 && seen.body.matches; if (m && m.length) return { status: 200, body: { ok: true, scores: m.map((x) => ({ resume: x.resume, pct: x.pct })) } };
  }
  if (b.action === 'match_posting') return scoreText({ posting: globalThis.ATSPosting, body: b, turn: async () => () => {}, breathe: async () => {}, person: async () => ({ resumes: textsNow(), prefs: (await list.d.sql('select * from job_feed_prefs where user_id = $1', [me]))[0] || null, loaded_at: new Date().toISOString() }) });
  if (b.action === 'suggest_answer') { const ids = Array.isArray(b.resumes) ? b.resumes.slice(0, 10) : [], mine = textsNow().filter((r) => ids.includes(r.id)), own = mine.filter((r) => (w.t.own_resumes || []).some((x) => x.id === r.id)); return { status: 200, body: { ok: true, ...suggestions(b, (own.length ? own : mine).map((r) => r.text)) } }; }      // from the resume they brought: the ones the demo makes name what the posting asks for
  if (b.action === 'draft_answer') { const mine = textsNow(), ids = Array.isArray(b.resumes) ? b.resumes.slice(0, 10) : []; return { status: 200, body: { ok: true, ...draftFrom(globalThis.ATSPosting.check, b.ask, ids.map((id) => mine.find((r) => r.id === id)).filter(Boolean)) } }; }
  if (b.action === 'save' && b.prefs) await stock(b.prefs);      // the server's own limit holds here too: without Pro, 30 different searches and 100 opened jobs a day. "New person" starts over
  const r = await list.d.ask(me, b); if (b.action === 'list' && b.sort !== 'new' && r.body && Array.isArray(r.body.jobs)) { const at_ = (j) => (b.can === 'mark' && j.ours ? 1000 : 0) + (j.pct ?? -1); r.body.jobs.sort((x, y) => at_(y) - at_(x)); }      // the best match stands first, as its button says
   if (r.status >= 400) console.error('feed', b.action, r.status, r.body && r.body.why); return r;
}

/** the link reader: the one real posting from its copy here, and the made-up jobs of this demo. Every other link is not opened, and the page says so */
async function links(link) {
  const ok = (job) => ({ body: { ok: true, job } }); if (sameJob(link, EVIO.url)) return ok({ title: EVIO.title, company: EVIO.company, place: EVIO.place, pay: EVIO.pay, text: EVIO.text }); if (HARBOR.test(link)) return ok(INN);
  const u = String(link).split(/[?#]/)[0], r = (await list.d.sql('select title, company, city, state, remote, posting, closed_at from job_feed_jobs where url = $1 or url = $2 limit 1', [u, String(link)]))[0]; if (!r) return { body: { ok: false, why: 'off' } };
  return ok({ title: r.title, company: r.company, place: r.remote ? 'Remote' : [r.city, r.state].filter(Boolean).join(', '), text: r.posting, closed: !!r.closed_at });
}

// ---- the order server
const buy = (what) => { const id = 'cs_test_' + randomUUID().replace(/-/g, ''); carts.set(id, { id, ...what }); return { body: { payment_url: ORIGIN + '/demo-checkout/' + id } }; };
function finish(c) {      // the order is paid: make the resume once, save it, tie it to its job
  if (c.done) return c.done; const o = c.order, j = jobOf(o.job_posting, o.job_id), tidy = !o.job_posting;
  const row = { id: randomUUID(), user_id: me, title: tidy ? 'Cleaned-up resume' : [j.title, j.company].filter(Boolean).join(', '), target_role: j.title, target_company: j.company || null, tailored_resume_text: resumeOf(j, o.resume), cover_letter_text: o.include_cover_letter || o.buy === 'pack' && o.include_cover_letter !== false ? letterOf(j, o.resume) : null, builder_json: null, created_at: at(), updated_at: at() };
  w.t.resumes.push(row); w.t.resumego_sessions.push({ id: randomUUID(), user_id: me, status: 'complete', stripe_session_id: c.id || (o.promo_code ? 'PROMO:' + o.promo_code + ':' : 'PRO:') + row.id, result_resume_id: row.id, created_at: at() }); const a = o.job_id && w.t.applications.find((x) => x.id === o.job_id); if (a) a.resume_id = row.id;
  return c.done = { status: 'complete', ...files(row), check_before_send: [], resume_id: row.id, email: o.user_email || w.user.email, ...(c.pack ? { pack_code: c.pack.code, pack_uses_remaining: c.pack.uses_remaining } : {}) };
}
const again = new Map(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
/** the 9 more for $4, as the order server decides it: 24 hours after a $1 or $1.50 order, once for each order, not for somebody with resumes left or Pro. The third such order within 7 days gets the Pro offer instead, once */
function dealOf(id) {
  const c = carts.get(id); if (!c || c.kind !== 'tailor' || !c.paid || c.order.buy === 'pack' || c.dealt || pro() || w.t.resumego_packs.some((p) => p.uses_remaining > 0)) return null; const until = c.paid + DAY; if (Date.now() >= until) return null;
  const bought = [...carts.values()].filter((x) => x.kind === 'tailor' && x.paid > Date.now() - 7 * DAY).length; if (bought >= 3 && (c.proOffer || ![...carts.values()].some((x) => x.proOffer))) { c.proOffer = true; return { pro: { bought } }; }
  return { deal: { jobs: 9, price: 4, until: new Date(until).toISOString(), letter: !c.order.include_cover_letter && String(c.order.job_posting || '').length >= 10 } };
}
const used = () => { const from = sub() ? Date.parse(sub().current_period_start) : 0; return w.t.resumego_sessions.filter((x) => /^PRO:/.test(x.stripe_session_id || '') && Date.parse(x.created_at) >= from).length; };
async function order(b, to) {
  const ok = (body) => ({ body });
  if (/export/.test(to)) { const t = b.resume_text || b.text || (w.t.resumes.find((r) => r.id === b.resume_id) || {}).tailored_resume_text || ''; return ok({ ok: true, resume_pdf_base64: b64(made(t)), resume_docx_base64: b64(docxFor(t)), pages: 1 }); }
  if (b.mode === 'tailor') {
    const pack = b.promo_code && w.t.resumego_packs.find((p) => p.code === b.promo_code && p.uses_remaining > 0);
    if (b.promo_code && !pack) return ok({ error: 'This pack code has no uses remaining. Buy another pack to continue.' }); const full = !pack && pro() && used() >= 50;
    if (!pack && (!pro() || full)) { const a = buy({ kind: 'tailor', order: b }); Object.assign(a.body, { pro_cap_reached: full, pro_used: pro() ? used() : 0, pro_limit: 50 }); return a; } const key = [me, b.resume, b.job_posting, !!b.include_cover_letter].join('|'), had = again.get(key); if (had && Date.now() - had.at < 3e5) { await wait(Math.max(0, had.at + 5000 - Date.now())); return ok(had.out || { pending: true }); } const mine = { at: Date.now(), out: null }; again.set(key, mine);      // the same order sent again within five minutes gets the first answer, as on the live server
    await wait(5000); if (pack) pack.uses_remaining--; const out = mine.out = finish({ order: b }); if (b.result_ticket) tickets.set(b.result_ticket, out); return ok(pack ? { ...out, promo: true, pack_code: pack.code, pack_uses_remaining: pack.uses_remaining } : { ...out, promo: true, pro_used: used(), pro_limit: 50 });
  }
  if (b.mode === 'tailor_result') return ok(tickets.get(b.result_ticket) || { pending: true });
  if (b.mode === 'fulfill') { const c = carts.get(b.session_id); if (!c || !c.paid) return ok({ error: 'Payment not completed.' }); return ok(Date.now() - c.paid < 5000 ? { error: 'Your resume is still processing. Please try again shortly.', processing: true } : finish(c)); }      // live: about a minute
  if (b.mode === 'create_subscription') return buy({ kind: 'pro', plan: b.plan === 'pro_yearly' ? 'pro_yearly' : 'pro_monthly' });
  if (b.mode === 'fulfill_subscription') { const c = carts.get(b.session_id); if (!c || !c.paid) return ok({ error: 'Payment not completed.' }); return ok({ ok: true, plan: c.plan, status: 'active', current_period_end: sub() && sub().current_period_end }); }
  if (b.mode === 'buy_pack') { if (!b.deal_session) return buy({ kind: 'pack' }); const d = dealOf(b.deal_session); return d && d.deal ? buy({ kind: 'pack', deal: b.deal_session }) : ok({ error: 'This offer has ended. The 10-pack is $5 on the pricing page.', deal_over: true }); }
  if (b.mode === 'fulfill_pack') { const c = carts.get(b.session_id); return ok(c && c.pack ? { code: c.pack.code, uses_remaining: c.pack.uses_remaining, uses_total: c.pack.uses_total, user_email: w.user.email } : { error: 'Payment not completed.' }); }
  if (b.mode === 'validate_promo') { const p = w.t.resumego_packs.find((x) => x.code === b.code && x.uses_remaining > 0); return ok(p ? { valid: true, source: 'pack', uses_remaining: p.uses_remaining, uses_total: p.uses_total } : { valid: false, reason: 'unknown' }); }
  if (b.mode === 'claim_pack') { const code = String(b.code || '').toUpperCase().replace(/\s+/g, ''), p = w.t.resumego_packs.find((x) => x.code === code); return ok(p ? { ok: true, claimed: false, code: p.code, uses_remaining: p.uses_remaining, uses_total: p.uses_total } : { error: /^PACK-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code) ? 'That code could not be added. Check it, or it may already be on an account.' : 'That does not look like a pack code (PACK-XXXX-XXXX).' }); }
  if (b.mode === 'pack_status') { if (b.deal_session) return ok({ deal: null, pro: null, ...dealOf(b.deal_session) }); const packs = w.t.resumego_packs.filter((p) => p.uses_remaining > 0); return ok({ packs, total_credits: packs.reduce((n, p) => n + p.uses_remaining, 0) }); }
  if (b.mode === 'customer_portal') return ok(sub() ? { portal_url: ORIGIN + '/demo-portal' } : { error: 'No subscription found for this account.' });
  if (b.mode === 'get_resume') {
    const r = w.t.resumes.find((x) => x.id === b.resume_id), mine = !r && (w.t.own_resumes || []).find((x) => x.id === b.resume_id);      // mine: the resume they brought along, as a file again, so Apply can send it
    if (b.contact_email) {      // a copy for one application, with the address where companies reply
      const t = r ? r.tailored_resume_text : mine && mine.body, text = withEmail(t || '', b.contact_email); if (!t || !text.includes(b.contact_email)) return ok({ error: 'No email address was found at the top of this resume.', code: 'no_contact' });
      return ok({ id: b.resume_id, contact_email: b.contact_email, resume_text: text, file_names: fileNames(nameOf(text)), resume_pdf_base64: b64(made(text)), resume_docx_base64: b64(docxFor(text)) });
    }
    if (!mine) return ok(r ? { id: r.id, title: r.title, target_role: r.target_role, target_company: r.target_company, created_at: r.created_at, cover_letter_text: '', ...files(r) } : { error: 'Resume not found.' });
    const file = original && holds(mine.id, mine.added_at) ? original.bytes : null, pdf = file && file.subarray(0, 4).toString() === '%PDF', word = file && !pdf;      // their own file goes as it is. Without it, a plain one from its words
    return ok({ id: mine.id, own: true, title: mine.name, resume_text: mine.body, ...(word ? {} : { resume_pdf_base64: b64(pdf ? file : paper(mine.body)) }), resume_docx_base64: b64(word ? file : docxFor(mine.body)) });
  }
  if (b.mode === 'grade' && b.gap_report) {      // like the live one: the words of the posting, looked up in the finished resume. Nothing is called matched that is not there
    const c = carts.get(b.session_id), r = c && c.done || tickets.get(b.result_ticket) || { resume_text: b.resume }, n = needsOf(c ? c.order.job_posting : b.job_posting), has = n.filter((x) => String(r.resume_text || '').toLowerCase().includes(x.toLowerCase())), not = n.filter((x) => !has.includes(x)); if (!n.length) return ok({ error: 'gap_report_failed' });
    return ok({ gap_report: { score: Math.round(58 + 34 * has.length / n.length), summary: 'Made-up report for this demo. ' + (not.length ? 'Your resume names part of what this job asks for.' : 'Your resume names everything this job lists.'), skills_matched: has, skills_missing: not, recommendations: not.map((x) => `If you have done it, add ${x} to your skills and to one line of your last job.`) } });
  }
  if (b.mode === 'grade') return ok({ document_type: 'resume', score: 71, grade: 'C', summary: 'Made-up score for this demo. Your dates are clear; the results need numbers.', strengths: ['Every job has dates', 'The skills fit the work'], issues: [{ title: 'Few numbers in your first job', severity: 'high', description: 'Your first two bullets say what you did, not how much; say how many people or orders.' }, { title: 'Tools are missing', severity: 'medium', description: 'No tool is named; add the ones you use, like Microsoft Excel.' }, { title: 'Long summary', severity: 'low', description: 'The summary runs over three lines; cut it to two.' }] });
  return ok({ ok: true });
}

// ---- the demo's own pages
const CSS = `<style>@font-face{font-family:Fig;src:url(/assets/fonts/figtree.woff2);font-weight:300 900}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#F6F7F9;color:#0B1F3A;font:16px/1.5 Fig,system-ui,sans-serif}main{width:min(460px,100%);padding:28px;border:1px solid #DDE2EC;border-radius:16px;background:#fff}h1{margin:0 0 10px;font-size:24px;line-height:1.25}p{margin:0 0 14px;color:#4A5468}.flag{margin:0 0 18px;padding:10px 14px;border-radius:10px;background:#FFF1D6;color:#5C3B00;font-weight:600}dl{display:flex;justify-content:space-between;gap:16px;margin:0 0 20px;padding:14px 0;border-block:1px solid #DDE2EC;font-weight:600}dd{margin:0;white-space:nowrap}a,button{display:block;width:100%;min-height:48px;margin:0 0 10px;padding:11px 16px;border:1.5px solid #0B1F3A;border-radius:10px;background:#0B1F3A;color:#fff;font:600 16px/1.5 Fig,system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}a.l,button.l{background:#fff;color:#0B1F3A;border-color:#C9D0DE}</style>`;
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const sheet = (title, body) => ({ body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${CSS}</head><body><main><h1>${esc(title)}</h1>${body}</main></body></html>` });
const back = '<a href="/account.html">Back to the dashboard</a>';
function checkout(c) {
  const j = c.order && jobOf(c.order.job_posting, c.order.job_id), all = c.order && c.order.buy === 'pack', letter = c.order && c.order.include_cover_letter, credits = { p10: ['40 API credits', '$10.00'], p25: ['100 API credits', '$25.00'], p50: ['200 API credits', '$50.00'] };      // the names and prices the live checkout shows
  const what = c.kind === 'pro' ? ['ATSHack Pro, ' + (c.plan === 'pro_yearly' ? 'yearly' : 'monthly'), c.plan === 'pro_yearly' ? '$99.00' : '$15.00'] : c.kind === 'credits' ? credits[c.pack] : c.kind === 'pack' ? (c.deal ? ['9 more tailored resumes', '$4.00'] : ['10-pack code', '$5.00']) : all ? ['10 resumes: this one + 9 more', '$5.00'] : [c.order.job_posting ? 'Resume rewritten for ' + (j.title || 'this job') : 'Your resume, cleaned up and rewritten', letter ? '$1.50' : '$1.00'];
  return sheet('Checkout', `<p class="flag">Demo: no card, nothing is charged.</p><p>On the live site this is Stripe&rsquo;s payment page.${c.kind === 'tailor' ? ' It takes about a minute there, a few seconds here.' + (jordans(c.order.resume) || theirs(j, c.order.resume) ? '' : ' The finished resume here is made up: only the name and the contact line are taken from yours, and the live one uses your own jobs.') : ''}</p><dl><dt>${esc(what[0])}</dt><dd>${what[1]}</dd></dl>${letter && !all ? '<p>Cover letter included.</p>' : ''}<a href="/demo-pay/${c.id}">Continue as if paid</a><button class="l" onclick="history.back()">Go back without paying</button>`);
}
function pay(c) {
  if (!c.paid) {
    c.paid = Date.now(); if (c.kind === 'pro') setPro(true, c.plan); if (c.kind === 'credits') api.credit({ p10: 40, p25: 100, p50: 200 }[c.pack]); const all = c.kind === 'tailor' && c.order.buy === 'pack', from = c.deal && carts.get(c.deal); if (from) from.dealt = true;
    if (from && !from.order.include_cover_letter && from.done && from.order.job_posting) { const r = w.t.resumes.find((x) => x.id === from.done.resume_id); if (r && !r.cover_letter_text) r.cover_letter_text = letterOf(jobOf(from.order.job_posting, from.order.job_id), from.order.resume); }      // the $4 also brings the letter for the first job
    if (c.kind === 'pack' || all) { const n = c.deal ? 9 : 10, abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', x = () => Array.from({ length: 4 }, () => abc[Math.floor(Math.random() * abc.length)]).join(''); w.t.resumego_packs.push(c.pack = { id: randomUUID(), user_id: me, code: `PACK-${x()}-${x()}`, uses_remaining: all ? 9 : n, uses_total: n, created_at: at() }); }
  }
  return { to: c.kind === 'tailor' && c.order.return_to === 'job' ? '/account.html?job_paid=' + c.id + '#jobs/' + c.order.job_id : c.kind === 'credits' ? '/account.html?credits=1#api' : c.kind === 'pro' ? '/account.html?upgrade=1&session_id=' + c.id : '/success.html?' + (c.kind === 'pack' ? 'pack=1&' : '') + (c.deal && !carts.get(c.deal).order.include_cover_letter ? 'letter=1&' : '') + 'session_id=' + c.id };
}
const shell = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ATSHack dashboard demo</title><link rel="icon" href="/favicon.svg"><style>@font-face{font-family:Fig;src:url(/assets/fonts/figtree.woff2);font-weight:300 900}*{box-sizing:border-box}html,body{height:100%}body{margin:0;height:100dvh;display:flex;flex-direction:column;background:#F6F7F9;font:600 14px/1.4 Fig,system-ui,sans-serif}iframe{flex:1;min-height:0;width:100%;border:0}
#s{flex:none;display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px;background:#2B2140;color:#E9E2F7}#s span{margin-right:auto;font-weight:500}#s em{font-style:normal;font-weight:650;color:#FFD58A}#s button{min-height:32px;padding:5px 12px;border:1px solid #6B5A93;border-radius:8px;background:none;color:inherit;font:inherit;cursor:pointer}#s button:hover{background:#43345F}#s button[aria-pressed=true]{background:#E9E2F7;border-color:#E9E2F7;color:#2B2140}#s button:focus-visible{outline:2px solid #FFB547;outline-offset:1px}#s.shut{min-height:24px;padding:0 14px}#s.shut button:not(#h),#s.shut span{display:none}#s.shut #h{min-height:24px;margin-left:auto;padding:0 10px;border:0;font-size:12px}@media(max-width:1100px){#s:not(.shut) span{display:none}#s #n{margin-left:auto}}@media(max-width:700px){#s{gap:6px;padding:6px 8px}#s #n{margin-left:0}#s button{padding:5px 9px;font-size:13px}#s:not(.shut){flex-wrap:wrap}}</style></head><body>
<iframe id="f" title="The dashboard"></iframe><div id="s"><span>Demo strip, not part of the site. Jobs, companies and finished resumes are made up, Autopilot too; nothing is bought or sent.</span><em id="c" hidden></em><button id="n">New person</button><button id="k">A week later</button><button id="p"></button><button id="m">Their emails</button><button id="h" aria-expanded="true">Hide</button></div>
<script>const f=document.getElementById('f'),s=document.getElementById('s'),p=document.getElementById('p'),h=document.getElementById('h'),KEY='demo:at';let going=false,pro=${pro()},week=${!!later};
const word=()=>{p.textContent=pro?'See it as free':'See it as Pro';document.getElementById('n').setAttribute('aria-pressed',!week);document.getElementById('k').setAttribute('aria-pressed',week)},shut=(on)=>{s.classList.toggle('shut',on);h.textContent=on?'Show demo strip':'Hide';h.setAttribute('aria-expanded',!on);try{localStorage.setItem('demo:shut',on?'1':'')}catch(e){}};word();shut(localStorage.getItem('demo:shut')==='1');h.onclick=()=>shut(!s.classList.contains('shut'));
const ask=(what)=>fetch('/demo-state',{method:'POST',body:what}).then(async r=>{const a=await r.json();if(a.error)alert('The demo could not switch: '+a.error+'. Press New person to start over.');return a}),go=(to)=>{going=true;f.contentWindow.location.replace('about:blank');setTimeout(()=>{f.contentWindow.location.replace(to);going=false},60)};
const busy=(on)=>{s.inert=on;s.style.opacity=on?.6:'';f.inert=on;f.style.opacity=on?.35:''};
const person=async(what)=>{const k=localStorage.getItem('demo:shut'),b=document.getElementById(what==='week'?'k':'n'),was=b.textContent;busy(true);b.textContent='One moment';const r=await ask(what).finally(()=>{busy(false);b.textContent=was});week=r.week;localStorage.clear();sessionStorage.clear();if(k)localStorage.setItem('demo:shut',k);if(r.yes)localStorage.setItem('atshack:yes',JSON.stringify(r.yes));pro=r.pro;word();go('/account.html'+(what==='week'?'#jobs':''))};document.getElementById('n').onclick=()=>person('new');document.getElementById('k').onclick=()=>person('week');
const m=document.getElementById('m'),onMail=()=>{try{return f.contentWindow.location.pathname==='/demo-mail'}catch(e){return false}},mailWord=()=>{m.textContent=onMail()?'Back to the dashboard':'Their emails'};m.onclick=()=>{f.src=onMail()?'/account.html':'/demo-mail'};f.addEventListener('load',mailWord);
p.onclick=async()=>{const r=await ask(pro?'free':'pro');pro=r.pro;word();let to='/account.html';try{const l=f.contentWindow.location;if(l.pathname==='/account.html')to+=pro&&!week&&/^(#feed.*)?$/.test(l.hash)&&!f.contentDocument.querySelector('.js-win--page')?'#autopilot':l.hash}catch(e){}for(const k of ['demo:out','atsPlan','resumegoProStatus'])localStorage.removeItem(k);go(to)};
const c=document.getElementById('c');setInterval(()=>ask('').then(r=>{c.hidden=!r.code;c.textContent=r.code?'The code in their email: '+r.code:''},()=>{}),2000);setInterval(async()=>{try{const l=f.contentWindow.location;if(l.pathname!=='blank'&&l.origin===location.origin)sessionStorage.setItem(KEY,l.pathname+l.search+l.hash)}catch(e){}},500);f.onload=()=>{let u='';try{u=f.contentWindow.location.href}catch(e){}if(u==='about:blank'&&!going)return f.contentWindow.location.replace('/account.html');return ask('').then(r=>{pro=r.pro;week=r.week;word()})};
f.src=sessionStorage.getItem(KEY)||'/account.html';</script></body></html>`;
// inside every page: a link or a window to another website opens a plain note instead of that website
const GUARD = `<script>window.ATSPaperBase="/assets/vendor/pdfjs-3.11.174/";Object.defineProperty(window,"ATS_APPLY",{value:"/__apply"});window.ATS_APPLY_LAUNCHED=true;window.ATS_APPLY_GO=true;window.ATS_ONE_YES=true;window.ATS_SUGGEST=true;window.ATS_REPLY_EVERY=4000;window.__canLeave=true;(function(){var out=function(u){try{u=new URL(u,location.href)}catch(e){return ''}return /^https?:$/.test(u.protocol)&&u.origin!==location.origin?(/(^|\\.)atshack\\.com$/.test(u.hostname)?u.pathname+u.search+u.hash:'/demo-outside?to='+encodeURIComponent(u.href)):''};document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;if(/^mailto:/i.test(a.getAttribute('href'))){e.preventDefault();window.open('/demo-outside?to='+encodeURIComponent(a.href),'_blank');return}var t=out(a.href);if(t){a.href=t};var base=document.querySelector('base[target]');if((a.target||base&&base.target)==='_top'&&window.top!==window)a.target=window.parent===window.top?'_self':'_parent'},true);var o=window.open;window.open=function(u,n,f){return o.call(window,u&&out(u)||u,n,f)}})()</script><script src="/scripts/demo_own_file.js"></script>`;
const body = async (q) => { let s = ''; for await (const c of q) s += c; return s; };
async function page(path, q) {
  const url = new URL(q.url, ORIGIN), frame = q.headers['sec-fetch-dest'] === 'iframe';
  if (path === '/' && !frame) return { body: shell() };
  if (path === '/demo-state') { const what = await body(q); let error = ''; await oneByOne(async () => { try { if (what.startsWith('{')) { const o = JSON.parse(what); me = o.user.id; w.user = o.user; w.t = { ...w.t, ...o.t }; if (o.prefs) await feed({ action: 'save', prefs: o.prefs }); } if (what === 'new') { await list.d.sql('delete from job_feed_prefs where user_id = $1', [me]); Object.assign(w, fresh()); w.t.applications ||= []; } if (what === 'week') await aWeekLater(); if (what === 'pro') setPro(true); if (what === 'free') setPro(false); if (what === 'used') while (used() < 50) w.t.resumego_sessions.push({ id: randomUUID(), user_id: me, status: 'complete', stripe_session_id: 'PRO:used', result_resume_id: null, created_at: at() }); } catch (e) { error = String(e && e.message || e); console.error('demo-state', what.slice(0, 20), error); } }); return { type: 'application/json', body: JSON.stringify({ pro: pro(), week: !!later, yes: later ? { me, version: '2', at: Date.parse(later.joined) } : null, error, code: stub.mail && stub.mail.confirm ? CODE : '' }) }; }
  if (path === '/demo-file') return ownFile(url, q);
  if (path === '/demo-resume') return { type: 'application/pdf', body: paper(OWN) };      // the made-up person's own resume, for somebody who has no file at hand
  if (path === '/login.html') return sheet('You are signed out', '<p>The sign-in page is not part of this demo. On the live site you would sign in here.</p>' + back.replace('Back to', 'Sign in again and open').replace('<a ', '<a onclick="localStorage.removeItem(\'demo:out\')" '));
  if (path === '/demo-outside' && /^https:\/\/(mail\.|outlook\.|www\.icloud\.)/.test(url.searchParams.get('to') || '')) return sheet('Your email', '<p class="flag">Demo: this opens your own inbox on the live site.</p><p>The made-up company wrote: <b>Your code is 12AB34CD</b></p><p>Type it in ATSHack to finish the application.</p><button class="l" onclick="window.opener||history.length<2?window.close():history.back()">Close this page</button>' + back);
  if (path === '/demo-outside') return sheet('This opens something outside ATSHack', `<p>On the live site this would open <b style="overflow-wrap:anywhere">${esc(url.searchParams.get('to') || '').slice(0, 300)}</b></p><p>The jobs and companies here are made up, so there is nothing to open.</p><button class="l" onclick="window.opener||history.length<2?window.close():history.back()">Close this page</button>${back}`);
  let m = /^\/demo-(checkout|pay)\/(cs_test_\w+)$/.exec(path); if (m) { const c = carts.get(m[2]); return !c ? sheet('This checkout is over', '<p>Start the order again from the dashboard.</p>' + back) : m[1] === 'pay' ? pay(c) : checkout(c); }
  if (path.startsWith('/__rest/')) {      // the few plain reads the site's own menu makes of our tables
    const rows = (w.t[path.slice(8)] || []).filter((r) => [...url.searchParams].every(([k, v]) => ['select', 'order', 'limit'].includes(k) || (v.startsWith('eq.') ? String(r[k]) === v.slice(3) : v.startsWith('gt.') ? r[k] > +v.slice(3) : true)));
    return { type: 'application/json', body: JSON.stringify(rows.slice(0, +url.searchParams.get('limit') || 100)) };
  }
  if (path.startsWith('/demo-mail')) { const last = w.t.resumes.filter((r) => r.target_role && r.title !== 'Cleaned-up resume').pop(); return demoMail(path, url.searchParams.get('look'), { email: w.user.email, first: w.user.user_metadata.display_name.split(' ')[0], role: last ? last.target_role : 'Office Administrator', more: stub.mail.box() }); }
  if (path === '/demo-portal') { const a = url.searchParams.get('do'); if (a && sub()) { sub().cancel_at_period_end = a === 'cancel'; return { to: '/account.html#plan' }; } const ends = sub() && sub().cancel_at_period_end; return sheet('Manage billing', `<p class="flag">Demo: no card, nothing is charged.</p><p>On the live site this is Stripe&rsquo;s page for the card, the receipts and canceling.</p><a href="/demo-portal?do=${ends ? 'keep">Keep Pro' : 'cancel">Cancel Pro. It stays until ' + new Date(sub() ? sub().current_period_end : Date.now()).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</a><a class="l" href="/account.html#plan">Back to the dashboard</a>`); }
  return null;
}
w = {}; w = await world({ ...fresh(), port: 0, columns: true, reminderRule: true, mail: true, mail_auto: true, inject: GUARD, ids: randomUUID, order, page, links, api: null,
  apply: async (...a) => (w.user.app_metadata.apply ? stub.answer(...a) : { status: 403, body: { ok: false } }), feed: (b) => oneByOne(() => feed(b)) });
w.api = (...a) => api.answer(...a); setInterval(() => { if (original && !holds()) original = null; w.log.length = 0; if (w.asked) w.asked.length = 0; stub.log.length = 0; api.log.length = 0; }, 5000);
// the address is taken last and as soon as it is free, so a new copy can be warmed up and given the person before the old one goes: nobody sees a gap
const inner = +w.url.split(':').pop(), front = door((a) => { const b = connect(inner, '127.0.0.1'); a.on('error', () => b.destroy()); b.on('error', () => a.destroy()); a.pipe(b); b.pipe(a); });
console.log('warm ' + inner); front.on('error', () => setTimeout(take, 30)); front.on('listening', () => console.log('ready ' + ORIGIN + '/ pid ' + process.pid)); function take() { front.listen(PORT, '127.0.0.1'); } take();
