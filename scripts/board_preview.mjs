// board_preview.mjs (01-01): the tab Applications with a card in every state, the live steps of an application and the choice of the resume, with invented people. On this computer only: nothing is sent, nothing is bought.
//   node scripts/board_preview.mjs [port]      then open http://127.0.0.1:4700
//   all: every state at once (they stand still)     live: paste any link that holds "greenhouse" and press Apply: it runs as on the site, in about a minute     one, none, many, long: one resume, nothing yet, 60 jobs, very long names
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { applyStub } from './job_feed/apply_stub.mjs';
import { world, resume, job, manyJobs, sessions, PRO, NAME, TEXT } from './flow_world.mjs';
import { pdfOf } from './invented_pdf.mjs';
const DAY = 864e5, at = (n) => new Date(Date.now() + n * DAY).toISOString(), day = (n) => at(n).slice(0, 10), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const ME = { profile: { firstName: 'Riley', lastName: 'Example', email: 'riley@example.com', phone: '214-555-0136', city: 'Dallas', state: 'TX', zip: '75201' }, facts: { setup: 2 }, yes: null, approved: 1 };
const HERE = '<script>Object.defineProperty(window, "ATS_APPLY", { value: "/__apply" })</script>', MARK = '[Job details kept by ATSHack]\n';
const POSTING = 'Operations Manager\nBright Harbor Foods, Dallas, TX\n\nYou run a warehouse team of 20, plan shifts, keep inventory right and train new hires. You know Excel, safety rules and carrier scheduling. Three years of leading a team.\n\nPay: $68,000 a year.';
const LINK = 'https://job-boards.greenhouse.io/madeupfoods/jobs/4100', LONG_T = 'Senior Regional Director of Integrated Supply Chain Operations and Logistics (Bilingual Preferred)', LONG_C = 'Whitcombe, Ashgrove and Fennimore Family Department Stores of North Texas';
const cvs = (n) => Array.from({ length: n }, (_, i) => resume(i, { tailored_resume_text: TEXT + '\n\nSKILLS\nPlanning, set ' + i }));
const saved = (id, title, company, more = {}) => job(1, { id, role: title, company, status: 'applied', notes: MARK + 'Stage: Saved\n' + (more.meta || '') + 'Posting:\n' + POSTING, source_url: LINK + id.length, created_at: at(-1), updated_at: at(-1), applied_at: day(-1), ...more.row });
const row = (id, title, company, n, more = {}) => job(1, { id, role: title, company, applied_at: day(n), created_at: at(n), updated_at: at(n), ...more });
function everyState(stub, long) {
  const T = (t) => long ? LONG_T : t, C = (c) => long ? LONG_C : c, put = (id, title, company, more) => stub.jobs.set(id, { id, title: T(title), company: C(company), link: LINK, resume: 'Resume', tailored: null, state: 'working', step: 'open', code: '', why: '', proof: '', at: Date.now(), made: Date.now(), rows: [['First name', 'Riley']], asks: [], agrees: [], kind: 'plain', packet: { profile: ME.profile }, facts: {}, ...more });
  put('s-look', 'Store Manager', 'Northgate Home', { state: 'check', seen: 's0' }); put('s-ask', 'Shift Lead', 'Juniper Freight', { state: 'check', seen: 's1', asks: [{ ask: 'Can you work weekends?', kind: 'yesno', options: ['Yes', 'No'] }] });
  put('s-open', 'Fleet Manager', 'Redfern Medical', { step: 'open' }); put('s-fill', 'Supply Planner', 'Oakhollow Homes', { step: 'fill' }); put('s-line', 'Purchasing Agent', 'Maple & Main', { state: 'queued', line: 2, waitTo: 1 });
  return [row('a-due', T('Inventory Analyst'), C('Copperline Tools'), -12, { follow_up_at: day(0) }), row('a-new', T('Logistics Coordinator'), C('Tidewater Paper'), 0), row('a-week', T('Warehouse Supervisor'), C('Larkspur Supply Co.'), -9), row('a-off', T('Project Coordinator'), C('Fernbrook Dairy'), -4, { notes: 'Told me to wait.\n\n' + MARK + 'Tracking: Off' }),
    row('a-int', T('Store Manager'), C('Summit Lane Outfitters'), -6, { status: 'interview', notes: MARK + 'Interview: ' + day(4) + 'T14:00' }), row('a-int2', T('Shift Lead'), C('Maple & Main'), -8, { status: 'interview' }), row('a-offer', T('Operations Manager'), C('Redfern Medical'), -15, { status: 'offer' }),
    saved('b-one', T('Operations Manager'), C('Bright Harbor Foods')), saved('b-ten-four', T('Fleet Manager'), C('Oakhollow Homes'), { meta: 'Resume: r-1\n' }), row('a-past', T('Purchasing Agent'), C('Juniper Freight'), -20, { status: 'rejected' }), row('a-quiet', T('Supply Planner'), C('Tidewater Paper'), -45)];
}
/** who: one of WHO. slow: how long the writer and the numbers take, 1 is as on the site, less is for tests */
export async function person(who, port, slow = 1) {
  const live = who === 'live' || who === 'one', stub = applyStub({ me: structuredClone(ME), kinds: ['plain'] }); let list = who === 'all' ? everyState(stub) : who === 'long' ? everyState(stub, true) : who === 'many' ? manyJobs(60) : who === 'none' ? [] : [row('a-new', 'Logistics Coordinator', 'Tidewater Paper', -2), saved('b-one', 'Warehouse Supervisor', 'Juniper Freight')];
  stub.hold = !live; const n = who === 'one' ? 1 : who === 'none' ? 0 : 6, W = await world({ port, columns: false, inject: HERE, user: { id: 'u-1', email: 'riley@example.com', user_metadata: {}, app_metadata: { apply: true } }, t: { ...NAME, ...PRO, resumes: cvs(n), resumego_sessions: sessions(8), applications: list } });
  // what was really handed over, for the check: the words in the file itself and in the text, 'set 3' is resume r-3
  const gone = () => stub.log.filter(([m, p, b]) => m === 'POST' && b && b.applications).map(([, , b]) => { const r = b.applications[0].resume, all = JSON.stringify(b.applications[0]), set = (t) => (/set (\d+)/.exec(t) || [])[1] || (/Inventory, Excel/.test(t) ? 'made' : '?'); let file = '?'; JSON.stringify(r, (k, v) => { if (typeof v === 'string' && v.length > 400 && /^[A-Za-z0-9+/=]+$/.test(v)) file = set(Buffer.from(v, 'base64').toString('latin1')); return v; }); return { file, text: set(all), keys: Object.keys(r) }; });
  W.apply = (m, p, b) => (p === 'went-out' ? { status: 200, body: { gone: gone(), kept: W.t.applications.map((x) => [x.id, x.role, x.resume_id, (/^(Resume|Tracking): .*$/gm.exec(x.notes || '') || [])[0]]) } } : /look/.test(p) ? { status: 200, body: { ok: true, letter: '' } } : stub.answer(m, p, b)); W.stub = stub;
  W.feed = async (q) => {
    const say = (body) => ({ status: 200, body: { ok: true, ...body } });
    if (q.action === 'read_link') { await wait(900 * slow); return /closed/.test(q.link) ? say({ ok: false, reason: 'closed' }) : say({ job: { title: who === 'long' ? LONG_T : 'Operations Manager', company: who === 'long' ? LONG_C : 'Bright Harbor Foods', place: 'Dallas, TX', pay: '$68,000 a year', text: POSTING } }); }
    if (q.action === 'match_posting') { await wait(1800 * slow); const P = W.fits ? [44, 86, 51, 38, 62, 47] : [44, 62, 51, 38, 58, 47]; return say({ scores: W.t.resumes.map((r, i) => ({ resume: r.id, pct: P[i] ?? 81, have: 5, shown: 5, total: 9 })) }); } return say({ on: false });
  };
  // after a reload the page asks for the answer of the same order (tailor_result): the writer went on meanwhile
  const write = async (b) => { await wait(14000 * slow); const id = 'made-' + Date.now(); setTimeout(() => { W.t.resumes.unshift({ ...resume(0), id, target_role: 'Operations Manager', target_company: 'Bright Harbor Foods', created_at: new Date().toISOString(), tailored_resume_text: TEXT + '\n\nSKILLS\nInventory, Excel', cover_letter_text: null }); const j = W.t.applications.find((x) => x.id === b.job_id); if (j) j.resume_id = id; }, 4000 * slow); return { body: { resume_text: TEXT, resume_id: id } };
  };
  let last = null; W.order = async (b) => {
    if (b.mode === 'tailor') return last = write(b); if (b.mode === 'tailor_result' && last) return last;
    const r = W.t.resumes.find((x) => x.id === b.resume_id); return { body: r ? { ...r, resume_text: r.tailored_resume_text, resume_pdf_base64: pdfOf(r.tailored_resume_text).toString('base64'), resume_docx_base64: 'UEsDBA==' } : { ok: true } };
  };
  W.page = W.url + '/account-flow.html#jobs'; return W;
}
export const WHO = { all: 'Every state at once', live: 'Live: add a job and watch it', one: 'One resume', none: 'Nothing yet', many: '60 jobs', long: 'Very long names' };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +process.argv[2] || 4700, all = []; for (const [i, k] of Object.keys(WHO).entries()) all.push([WHO[k], (await person(k, port + 1 + i, +process.env.SLOW || 1)).page]);
  createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><html lang="en"><meta name=viewport content="width=device-width"><title>Applications, preview</title><body style="font:20px/1.6 system-ui;max-width:560px;margin:40px auto;padding:0 20px"><h1 style="font-size:28px">Applications, preview</h1><p>Everything here is made up. Nothing is sent to anyone.</p><p>To try it: Add a job, paste <code style="font-size:16px">' + LINK + '</code></p><ul>' + all.map(([w, u]) => `<li style="margin:12px 0"><a href="${u}">${w}</a></li>`).join('') + '</ul>'); }).listen(port, '127.0.0.1', () => console.log('ready http://127.0.0.1:' + port));
}
