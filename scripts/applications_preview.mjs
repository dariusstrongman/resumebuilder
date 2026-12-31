// applications_preview.mjs (12-30): the tab Applications, to click through, with 0, 3 and 20 jobs. Invented people, jobs and companies; nothing is opened or sent.
//   node scripts/applications_preview.mjs [port]      PGlite must be in .job-feed (sh scripts/apply-preview.sh fetches it)
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { world, day, job, manyJobs, resume, sessions, PRO, NAME } from './dashboard_world.mjs';
import { applyWorld } from './job_feed/apply_world.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { autopilotStub } from './job_feed/autopilot_stub.mjs';
const ME = { profile: { firstName: 'Marisol', lastName: 'Vega', email: 'marisol.vega@example.com', phone: '214-555-0136', city: 'Dallas', state: 'TX', zip: '75201' }, facts: { setup: 2 }, yes: null, approved: 1 };
export const some = (n) => { const a = n > 3 ? manyJobs(n) : [job(1), job(2, { status: 'saved', applied_at: null }), job(3)].slice(0, n); if (n > 9) { a[1].follow_up_at = day(0) + 'T00:00:00+00:00'; a[4].follow_up_at = day(-3) + 'T00:00:00+00:00'; for (const i of [5, 13, 17]) Object.assign(a[i], { status: 'saved', applied_at: null }); a[5].source_url = 'https://job-boards.greenhouse.io/madeup/jobs/100200'; a[17].source_url = null; } return a; };
/** jobs: 0, 3 or 20. feed: with Jobs for you, Apply and Autopilot */
export async function applications(jobs, feed, port) {
  if (!feed) return world({ t: { ...NAME, ...PRO, resumes: [0, 1].map((i) => resume(i)), applications: some(jobs), resumego_sessions: sessions(4) }, port });
  const stub = applyStub({ me: ME }); autopilotStub(stub, jobs ? { state: 'running', cards: jobs > 3 ? 3 : 1 } : {});
  return applyWorld({ port, stub, seed: (t) => { t.t.applications = some(jobs).map((j) => ({ ...j, user_id: t.user.id, resume_id: null })); } });
}
export const KINDS = [['0 applications', 0, true], ['3 applications', 3, true], ['20 applications', 20, true], ['0, without Jobs for you', 0, false], ['20, without Jobs for you', 20, false]];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = +process.argv[2] || 4620, all = []; for (const [i, k] of KINDS.entries()) all.push([k[0], (await applications(k[1], k[2], port + 1 + i)).url]);
  createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><html lang="en"><meta name=viewport content="width=device-width"><title>Applications, preview</title><body style="font:20px/1.6 system-ui;max-width:560px;margin:40px auto;padding:0 20px"><h1 style="font-size:28px">Applications, preview</h1><p>Everything here is made up. Nothing is sent to anyone.</p><ul>' + all.map(([w, u]) => `<li style="margin:12px 0"><a href="${u}/account.html#jobs">${w}</a></li>`).join('') + '</ul>'); }).listen(port, '127.0.0.1', () => console.log('ready http://127.0.0.1:' + port + '/'));
}
