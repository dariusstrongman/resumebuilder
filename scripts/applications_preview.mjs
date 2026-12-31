// applications_preview.mjs (12-30): the tab Applications, to click through, with 0, 1, 3, 4, 20, 60 and 300 jobs. Invented people, jobs and companies; nothing is opened or sent.
//   node scripts/applications_preview.mjs [port]      PGlite must be in .job-feed (sh scripts/apply-preview.sh fetches it)
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { world, day, job, manyJobs, resume, sessions, PRO, NAME } from './dashboard_world.mjs';
import { applyWorld } from './job_feed/apply_world.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { autopilotStub } from './job_feed/autopilot_stub.mjs';
export const ME = { profile: { firstName: 'Marisol', lastName: 'Vega', email: 'marisol.vega@example.com', phone: '214-555-0136', city: 'Dallas', state: 'TX', zip: '75201' }, facts: { setup: 2 }, yes: null, approved: 1 };
const LONG = 'Senior Regional Operations and Overnight Replenishment Manager, Multi-Unit Distribution (Weekend Rotation, Second Shift, Bilingual Preferred) for the Greater Dallas and Fort Worth Area';
export const some = (n) => {
  const a = n > 3 ? manyJobs(n) : [job(1), job(2, { status: 'saved', applied_at: null }), job(3)].slice(0, n), at = (i, x) => a[i] && Object.assign(a[i], x); if (n < 10) return a;
  at(1, { follow_up_at: day(0) + 'T00:00:00+00:00' }); at(4, { follow_up_at: day(-3) + 'T00:00:00+00:00' }); for (const i of [5, 13, 17]) at(i, { status: 'saved' }); at(5, { source_url: 'https://job-boards.greenhouse.io/madeup/jobs/100200' }); at(17, { source_url: null });
  at(0, { applied_at: day(0) + 'T00:00:00+00:00', notes: 'Ask about the parking.\n\nWhat was sent on ' + new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '\nFirst name: Marisol\nAre you authorized to work in the United States?: Yes\nLinkedIn: Left empty' }); at(3, { interview_at: day(7) + 'T14:00:00' }); at(6, { role: LONG, company: 'The Invented Consolidated Warehousing and Refrigerated Transportation Company of North Texas' }); return a;
};
// what our apply server has in hand: a code to type, a form with questions, one being filled in, one in line. They stay as they are until someone answers or stops them
export const RUNS = (stub) => {
  const put = (id, title, company, kind, x) => stub.jobs.set(id, { id, feed: 0, title, company, link: 'https://job-boards.greenhouse.io/madeup/jobs/9' + stub.jobs.size, place: 'Dallas, TX', pay: '', resume: 'Resume.pdf', tailored: null, state: 'queued', step: 'open', code: '', why: '', proof: '', at: Date.now(), made: Date.now() + 1e10, rows: [], asks: [], agrees: [], picture: false, live: false, copy: false, fileOut: 0, kind, packet: { profile: ME.profile }, facts: {}, ...x });
  put('l-code', 'Shift Lead', 'Copper Lane', 'emailed', { state: 'confirm with employer', live: true, code: 'emailed', codeTries: 0, codeNew: 0, codeTill: Date.now() + 1.1e6, codeSentTo: ME.profile.email, codeKind: { length: 8, letters: true }, codeAgain: true });
  put('l-ask', 'Store Manager', 'Northgate Home', 'one', { state: 'check', seen: 's0', rows: [['First name', 'Marisol'], ['Last name', 'Vega']], asks: [{ ask: 'Can you work weekends?', kind: 'yesno', options: ['Yes', 'No'] }, { ask: 'Why do you want to work at our stores?', kind: 'long', options: [], max: 600, aboutUs: true }] });
  put('l-run', 'Team Manager', 'Harbor & Pine', 'plain', { state: 'working', step: 'fill' }); put('l-line', 'Retail Manager', 'Oak & Ember', 'plain', { line: 1, waitTo: 1 });
};
/** jobs: 0 to 300. feed: with Jobs for you, Apply and Autopilot */
export async function applications(jobs, feed, port, more = {}) {
  if (!feed) return world({ columns: true, t: { ...NAME, ...PRO, resumes: [0, 1].map((i) => resume(i)), applications: some(jobs), resumego_sessions: sessions(4) }, port });
  const stub = applyStub({ me: ME }); autopilotStub(stub, jobs ? { state: 'running', cards: jobs > 3 ? 2 : 0 } : {}); if (jobs > 3) RUNS(stub); if (more.slow) { const was = stub.answer; stub.answer = async (...a) => { await new Promise((ok) => setTimeout(ok, more.slow)); return was(...a); }; }
  return applyWorld({ port, stub, seed: (t) => { t.columns = true; t.t.applications = some(jobs).map((j) => ({ ...j, user_id: t.user.id, resume_id: null })); } });
}
export const KINDS = [['0 applications', 0, true], ['1 application', 1, true], ['3 applications', 3, true], ['4 applications', 4, true], ['20 applications', 20, true], ['60 applications', 60, true], ['300 applications', 300, true], ['0, without Jobs for you', 0, false], ['20, without Jobs for you', 20, false]];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +process.argv[2] || 4620, all = []; for (const [i, k] of KINDS.entries()) all.push([k[0], (await applications(k[1], k[2], port + 1 + i)).url]);
  createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><html lang="en"><meta name=viewport content="width=device-width"><title>Applications, preview</title><body style="font:20px/1.6 system-ui;max-width:560px;margin:40px auto;padding:0 20px"><h1 style="font-size:28px">Applications, preview</h1><p>Everything here is made up. Nothing is sent to anyone.</p><ul>' + all.map(([w, u]) => `<li style="margin:12px 0"><a href="${u}/account.html#jobs">${w}</a></li>`).join('') + '</ul>'); }).listen(port, '127.0.0.1', () => console.log('ready http://127.0.0.1:' + port + '/'));
}
