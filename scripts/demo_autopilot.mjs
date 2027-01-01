// demo_autopilot.mjs (01-01): Autopilot in the demo (scripts/demo_all.mjs). It picks from the demo's own list with the site's own search, tailors a made-up resume for each job,
// lets the jobs go out one after the other and writes each one into Applications, as our server would. Nothing is opened or sent; every job and company is made up.
import { autopilotStub } from './job_feed/autopilot_stub.mjs';
import { PERMIT } from './job_feed/apply_stub.mjs';
// "over 30,000": how many open jobs of the real list our server could apply to on 01-01-2027. The demo's own list is small, so it says the real number; live it is counted after every load (job_feed_loaded)
export const CAN_APPLY = 30001;
/** the one yes of the demo, letter for letter as its card says it (ONE_YES in assets/apply.js): another text is refused, as on our server */
export const ONE = { version: '2', words: ['ATSHack can apply for me', 'Fill in and send applications with my details.', 'Make an account on an employer\u2019s site when it needs one, and keep that password locked for me.', 'Save parts of an application as we go, like Workday does.', 'With Autopilot on, pick jobs that match and apply, up to the daily number I set.'].join('\n') };
const WEEKEND = { ask: 'Can you work one weekend day?', kind: 'yesno', options: ['Yes', 'No'] };
/** S: the apply stub of this person. d: the demo's database. o: { id() a new id, stock(prefs), person() the row of who is signed in, made(job) writes the resume and the application and gives back { resume, text }, pdf(text), before: what it sent earlier, rules } */
export function demoAutopilot(S, d, o) {
  const shadow = o.id(), sent = new Map(), seen = new Map(); let me = null;
  /** the jobs that fit these rules, asked the way the Jobs tab asks, as a second made-up person, so the search of the first stays as it is */
  const ids = new Map(); let turn = Promise.resolve(); const fitting = (r) => (turn = turn.then(() => fitting_(r), () => fitting_(r)));      // one question at a time
  async function fitting_(r) {
    const key = JSON.stringify([r.titles, r.place, r.miles, r.remote, r.pay, r.pay_unit, r.match, r.skip, o.applied ? o.applied().length : 0]); if (seen.has(key)) return seen.get(key);
    const prefs = { title: r.titles.map((t) => t.title).join(', '), place: r.place, miles: r.miles, remote: r.remote, pay: r.pay || null, pay_unit: r.pay ? r.pay_unit : undefined }, p = await o.person();
    await d.person({ ...p, resumes: p.resumes.map((x) => ({ ...x, id: ids.get(x.id) || (ids.set(x.id, o.id()), ids.get(x.id)) })), id: shadow, pro: true }); if (o.sync) { await o.sync(); await d.sql('delete from applications where user_id = $1', [shadow]); await d.sql('insert into applications (user_id, company, role, status, source_url, notes) select $1, company, role, status, source_url, notes from applications where user_id = $2', [shadow, o.me]); } await o.stock(prefs); const saved = await d.ask(shadow, { action: 'save', prefs }); if (saved.status >= 400) throw new Error('rules ' + JSON.stringify(saved.body));
    const page = async (n) => { for (let i = 0; i < 40; i++) { const a = await d.ask(shadow, { action: 'list', can: 'only', page: n }); if (!a.body.checking) return a.body; } return {}; }, a = await page(0), rest = []; for (let n = 1, x = a; x.more && n < 12; n++) rest.push(...((x = await page(n)).jobs || []));
    const skip = (r.skip || []).map((x) => x.toLowerCase()), gone = new Set([...[...sent.values()].map((x) => x.url), ...(o.applied ? o.applied() : [])]), open = [...(a.jobs || []), ...rest].filter((j) => j.url && !gone.has(j.url)), jobs = open.filter((j) => !skip.some((x) => j.company.toLowerCase().includes(x)) && (typeof j.pct !== 'number' || j.pct >= r.match));
    const out = { all: a.counts ? a.counts.all : 0, low: open.length - jobs.length, can: jobs.length, strong: jobs.filter((j) => j.pct >= r.alone).length, jobs: jobs.map((j) => ({ id: o.id(), feed: j.id, title: j.title, company: j.company, place: j.remote ? 'Remote' : j.place, remote: j.remote, miles: j.miles, pay_min: j.pay_min, pay_max: j.pay_max, pay_unit: j.pay_unit, est: j.est, pct: j.pct, url: j.url })) };
    let all = {}; for (let i = 0; i < 40; i++) { all = (await d.ask(shadow, { action: 'list', can: 'mark' })).body; if (!all.checking) break; } if (all.total) out.all = all.counts.all; seen.set(key, out); return out;
  }
  const real = {
    fits: fitting, first: async (r) => { seen.clear(); return (await fitting(r)).jobs.slice(); },
    ask: (y, n) => [...(me && me.facts && me.facts.workUS ? [] : [PERMIT]), ...(n === 2 ? [WEEKEND] : [])],      // the second company asks the one thing nobody but the person can know
    sent(y) { const to = S.mail ? S.mail.at() : ''; if (to) S.mail.sent({ id: y.id, title: y.title, company: y.company, place: y.place, at: Date.now(), address: to }); const x = { ...o.made(y, to), to }; sent.set(y.id, { ...y, ...x }); },
    copy(id) { const x = sent.get(id), p = me && me.profile || {}, f = me && me.facts || {}; return { at: Date.now(), link: x.url, files: [x.file], answers: [['First name', p.firstName || ''], ['Last name', p.lastName || ''], ['Email', x.to || p.email || ''], ['Phone', p.phone || ''], ['City', [p.city, p.state].filter(Boolean).join(', ')], [PERMIT.ask, f.workUS === 'no' ? 'No' : 'Yes'], ...Object.entries(x.said && x.said.answers || {}).map(([k, v]) => [k, Array.isArray(v) ? v.join(', ') : String(v)]), ['Resume', x.file]] }; },
    resume: (id) => o.pdf(sent.get(id).text), month: o.month,
  };
  const A = autopilotStub(S, { real, one: ONE, speed: 2, maxDay: 10, before: o.before, state: o.rules ? 'running' : 'new', rules: o.rules, log: { sent: (o.before || []).slice(), yours: [], asks: [], skipped: [], going: [], more: null }, start: { titles: [], place: '', miles: 25, remote: 'also', unsaid: 'apply', match: 40, mode: 'auto', most: 5 } }), inner = S.answer;
  S.answer = async (method, path, body) => { const a = await inner(method, path, body); if (/^me$/.test(path.split('?')[0])) me = method === 'GET' ? a.body.me : body && body.me || null; return a; };
  if (o.rules) S.answer('GET', 'me').then(() => real.first(A.rules)).then((q) => { A.queue = q; A.drive(); }).catch((e) => console.error('autopilot', e.message));
  return A;
}
