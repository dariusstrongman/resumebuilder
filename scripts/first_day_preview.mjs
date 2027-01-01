// first_day_preview.mjs (12-31): a new account to click through, on this computer only, with a made-up person. Nothing is ordered, graded or sent.
//   node scripts/first_day_preview.mjs [port]      http://127.0.0.1:4781/ opens on the first-day page, http://127.0.0.1:4783/ on the one of a person who has the Jobs tab; the logo leads to the home page
import { createServer, request } from 'node:http';
import { world } from './dashboard_world.mjs';
import { STATES } from './dash_states.mjs';
for (const [port, feed] of [[+(process.argv[2] || 4781), null], [+(process.argv[2] || 4781) + 2, STATES['chosen-new'].feed]]) {
const w = await world({ port: port + 1, mail: true, feed, readers: true, user: { id: '00000000-0000-4000-8000-000000000781', email: 'sample.person@example.com', user_metadata: { display_name: 'Jordan Sample' }, created_at: new Date().toISOString(), app_metadata: feed ? { job_feed: true } : {} }, t: { profiles: [{ id: '00000000-0000-4000-8000-000000000781', email: 'sample.person@example.com', display_name: null }] } });
setInterval(() => { w.log.length = 0; }, 60000);
createServer((q, s) => {
  if (q.url === '/' && !q.headers.referer) { s.writeHead(302, { location: '/account.html', 'cache-control': 'no-store' }); return s.end(); }      // the address typed in
  const r = request({ host: '127.0.0.1', port: port + 1, path: q.url, method: q.method, headers: q.headers }, (a) => { s.writeHead(a.statusCode, a.headers); a.pipe(s); }); r.on('error', () => s.destroy()); q.pipe(r);
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
}
