// new_person_preview.mjs (12-31): the dashboard of somebody with nothing in it yet, on this computer only. Made-up people, nothing is ordered or sent.
//   node scripts/new_person_preview.mjs [port]     4781 without the Jobs tab, 4783 with it and no search saved, 4785 the same with Pro. The address alone opens the dashboard, the logo leads to the home page
import { createServer, request } from 'node:http';
import { fileURLToPath } from 'node:url';
import { world } from './dashboard_world.mjs';
const KNOWS = ['filters', 'count', 'near', 'nowhere', 'miles'], day = 864e5, at = (n) => new Date(Date.now() + n * day).toISOString();
/** our job server for somebody who never searched */
const SHOPS = ['Bluebird Market', 'North Oak Outfitters', 'Cedar Lane Hardware', 'Lakeside Books', 'Maple Street Grocery', 'Redwood Supply', 'Sunrise Home Goods'];
const made = (p, n) => Array.from({ length: n }, (_, i) => ({ id: 9100 + i, title: [p.title || 'Store Manager', 'Assistant ' + (p.title || 'store manager').toLowerCase()][i % 2], company: SHOPS[i % 7], place: p.place || 'Dallas, TX', miles: 2 + i * 1.5, remote: p.remote === 'only', pay_min: 22 + i % 5, pay_max: 27 + i % 5, pay_unit: 'hour', posted: at(-1 - i % 6).slice(0, 10), url: 'https://jobs.example.com/' + (9100 + i) }));
export function firstSearch(pro = false) {
  let prefs = null; const say = (b) => ({ status: 200, body: { ok: true, knows: KNOWS, ...b } });
  return (q) => { if (q.action === 'status') return say({ on: true, pro }); if (q.action === 'save') { prefs = q.prefs; return say({}); } if (q.action === 'forget') { prefs = null; return say({}); } if (q.action === 'job') { const j = made(prefs || {}, 14).find((x) => x.id === +q.id) || made({}, 1)[0]; return say({ job: { ...j, state: 'open', original: j.title }, matches: [] }); } if (q.action === 'needs') return say({ needs: [], posting: 'You open the store, lead a team of eight and keep the shelves full. Full-time, days and some weekends.' }); if (q.action === 'places') return say({ places: ['Dallas, TX', 'Denver, CO'] });
    if (q.action === 'count') return say({ total: 14, types: [], jobs: [], also: [] }); if (q.action === 'list') return prefs ? say({ prefs, pro, total: 14, jobs: made(prefs, pro ? 14 : 3), resumes: [], loaded_at: at(0) }) : say({ need: 'search', start: {} }); return say({}); };
}
export const newPerson = (jobs, pro) => { const id = '00000000-0000-4000-8000-00000000078' + (pro ? 3 : jobs ? 2 : 1); return { mail: true, readers: true, columns: true, feed: jobs ? firstSearch(!!pro) : null, user: { id, email: 'sample.person@example.com', user_metadata: { display_name: 'Jordan Sample' }, created_at: at(0), app_metadata: jobs ? { job_feed: true } : {} },
  t: { profiles: [{ id, email: 'sample.person@example.com', display_name: 'Jordan Sample' }], ...(pro ? { subscriptions: [{ id: 's-1', user_id: id, plan: 'pro_monthly', status: 'active', current_period_start: at(-1), current_period_end: at(29), cancel_at_period_end: false, created_at: at(-1) }] } : {}) } }; };
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const [port, ...who] of [[0], [2, true], [4, true, true]].map(([n, ...w]) => [+(process.argv[2] || 4781) + n, ...w])) {
  const w = await world({ ...newPerson(...who), port: port + 20 }); setInterval(() => { w.log.length = 0; }, 60000);
  createServer((q, s) => {
    if (q.url === '/' && !q.headers.referer) { s.writeHead(302, { location: '/account.html', 'cache-control': 'no-store' }); return s.end(); }
    const r = request({ host: '127.0.0.1', port: port + 20, path: q.url, method: q.method, headers: q.headers }, (a) => { s.writeHead(a.statusCode, a.headers); a.pipe(s); }); r.on('error', () => s.destroy()); q.pipe(r);
  }).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port + '/'));
}
