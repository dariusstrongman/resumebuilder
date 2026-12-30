// job_feed_preview.mjs (12-30): the dashboard with "Jobs for you" switched on, on this computer only. Real open jobs (.job-feed/tx/jobs.ndjson), invented people.
//   node scripts/job_feed_preview.mjs [port]      then open  http://127.0.0.1:4390/   (a page with a link for each person)
// Nothing is sent anywhere, except one request to the employer's page when a job is opened, to see if it is still there.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { world } from './dashboard_world.mjs';
import { at, database } from './job_feed/local.mjs';
import { PEOPLE, tables } from './job_feed/people.mjs';
import { STUB } from './job_feed/extension_stub.mjs'; import { LINE } from './job_feed/line_stub.mjs';
const PORT = +process.argv[2] || 4390, dir = at('.job-feed/pg'), jobs = at('.job-feed/tx/jobs.ndjson');
console.log(existsSync(dir) ? 'opening the job list' : 'loading the job list, a few minutes the first time');
const d = await database({ dir, jobs, only: (j) => j.state === 'TX' }); await d.on(true);
PEOPLE.auto = { ...PEOPLE.pro, id: '00000000-0000-4000-8000-000000000006', resumes: PEOPLE.pro.resumes.map((r, i) => ({ ...r, id: '00000000-0000-4000-8000-00000000011' + i })) };
PEOPLE.line = { ...PEOPLE.pro, id: '00000000-0000-4000-8000-000000000007', resumes: PEOPLE.pro.resumes.map((r, i) => ({ ...r, id: '00000000-0000-4000-8000-00000000012' + i })) };
const names = Object.keys(PEOPLE), words = { line: 'Line up my 10, with a stand-in for the extension: nothing is opened or sent', auto: 'Autopilot, with a stand-in for the extension: nothing is sent', pro: 'Pro, store manager', free: 'Free, store manager', nurse: 'Pro, registered nurse', new: 'New account, nothing set yet', noresume: 'Free, no resume yet, warehouse' };
for (const [i, k] of names.entries()) {
  const p = PEOPLE[k]; await d.person(p); if (p.search) await d.ask(p.id, { action: 'save', prefs: p.search });
  await world({ ...tables(p), inject: '<script>window.ATS_JOB_FEED = 1</script>' + (k === 'auto' ? STUB : k === 'line' ? LINE : ''), port: PORT + 1 + i, feed: (body) => d.ask(p.id, body).catch((e) => { console.error(body.action, e.message); return { status: 500, body: { ok: false, why: 'server' } }; }) });
}
createServer((q, s) => { s.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); s.end('<!doctype html><meta name=viewport content="width=device-width"><title>Jobs for you, preview</title><body style="font:18px/1.6 system-ui;max-width:560px;margin:48px auto;padding:0 20px"><h1 style="font-size:26px">Jobs for you, preview</h1><p>Real open jobs, invented people. Only on this computer.</p><ul>' + names.map((k, i) => `<li><a href="http://127.0.0.1:${PORT + 1 + i}/account.html#feed">${words[k]}</a></li>`).join('') + '</ul>'); }).listen(PORT, '127.0.0.1', () => console.log('ready http://127.0.0.1:' + PORT + '/'));
