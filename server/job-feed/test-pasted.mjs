// test-pasted.mjs (01-01): a pasted job. 1) the real door and its thread (server.mjs, worker.mjs) with a stand-in for Supabase and no database: who gets an answer, and what. 2) the match
// percent of a pasted posting is the number the Jobs page shows for the same posting and resume (core.mjs, action job, in a real Postgres).
//   node server/job-feed/test-pasted.mjs      needs: npm ci in server/job-feed, npm i --prefix .job-feed @electric-sql/pglite
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { PEOPLE } from '../../scripts/job_feed/people.mjs';
let bad = 0, n = 0; const ok = (name, good, seen) => { n++; if (!good) bad++; console.log(good ? 'ok  ' : 'FAIL', name, good ? '' : JSON.stringify(seen ?? '').slice(0, 600)); };
const EVIO = JSON.parse(readFileSync(new URL('../../scripts/demo_evio.json', import.meta.url), 'utf8')), me = PEOPLE.pro, rows = me.resumes.map(({ id, tailored_resume_text }) => ({ id, tailored_resume_text }));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), ENDS = Math.round(Date.now() / 1000) + 600, token = (who) => `${b64({ alg: 'x' })}.${b64({ exp: ENDS, who })}.sig`, who = { [token('marked')]: { apply: true }, [token('feed')]: { job_feed: true }, [token('plain')]: {} }, HOME = 'https://www.atshack.com';
const supa = createServer((q, s) => { const mark = who[(q.headers.authorization || '').slice(7)], u = new URL(q.url, 'http://x'); s.writeHead(mark ? 200 : 401, { 'Content-Type': 'application/json' }).end(JSON.stringify(!mark ? {} : /resumes/.test(u.pathname) ? (u.searchParams.get('offset') === '0' ? rows : []) : { id: me.id, app_metadata: mark })); }); await new Promise((r) => supa.listen(0, '127.0.0.1', r));
const port = 20000 + (process.pid % 20000), start = (at, more) => { const k = spawn(process.execPath, [fileURLToPath(new URL('./server.mjs', import.meta.url))], { env: { ...process.env, LISTEN: '127.0.0.1:' + at, PGHOST: '127.0.0.1', PGPORT: '1', PGPASSWORD: 'x', SUPABASE_URL: 'http://127.0.0.1:' + supa.address().port, SUPABASE_KEY: 'k', THREADS: '1', CREDENTIALS_DIRECTORY: '', READ_LINKS: '', ...more }, windowsHide: true }); k.log = ''; k.stdout.on('data', (d) => { k.log += d; }); k.stderr.on('data', (d) => { k.log += d; }); return k; };
const on = start(port, { READ_LINKS: 'on' }), off = start(port + 1); for (let i = 0; i < 150 && !(on.log.includes('listening') && off.log.includes('listening')); i++) await new Promise((r) => setTimeout(r, 100));
const post = async (body, as, at = port) => { const r = await fetch(`http://127.0.0.1:${at}/job-feed`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: HOME, 'X-Forwarded-For': '9.9.9.9', ...(as ? { Authorization: 'Bearer ' + token(as) } : {}) }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };
const LINK = { action: 'read_link', link: 'https://www.linkedin.com/jobs/view/1' }, MATCH = { action: 'match_posting', job: { title: EVIO.title, company: EVIO.company, text: EVIO.text } }, says = (r) => r.status + ' ' + (r.body && (r.body.why || 'ok')); let r, direct;
try {
  ok('the mark apply: a link is read (this site forbids it, and it says so)', says(r = await post(LINK, 'marked')) === '200 never', r);
  ok('an address inside our network', says(r = await post({ action: 'read_link', link: 'https://10.0.0.1/' }, 'marked')) === '200 link', r);
  ok('01-01: without the mark a link is read too, for every account', says(r = await post(LINK, 'plain')) === '200 never' && says(await post(LINK, 'feed')) === '200 never', r);
  for (const b of [LINK, MATCH]) { if (b !== LINK) ok('without the mark, ' + b.action + ': off', says(r = await post(b, 'plain')) === '200 off' && says(await post(b, 'feed')) === '200 off', r); ok('without a sign-in, ' + b.action, says(r = await post(b)) === '401 sign-in', r); ok('switched off on the server, ' + b.action, says(r = await post(b, 'marked', port + 1)) === '200 off', r); }
  ok('everything else as before: the list stays shut for who is not chosen', says(r = await post({ action: 'list' }, 'plain')) === '403 off' && says(r = await post({ action: 'status' }, 'plain')) === '200 ok', r);
  direct = r = await post(MATCH, 'marked'); ok('the match: a number for every saved resume', r.status === 200 && r.body.scores?.length === rows.length && r.body.scores.every((s, i) => s.resume === rows[i].id && Number.isInteger(Math.round(s.pct)) && s.pct >= 0 && s.pct <= 100), r);
  const draft = (ask, resumes) => post({ action: 'draft_answer', ask, ...(resumes ? { resumes } : {}) }, 'marked').then((x) => x.body), own = rows.map((x) => x.tailored_resume_text).join('\n');
  ok('a draft: without the mark off', says(await post({ action: 'draft_answer', ask: 'Describe your experience with cash handling.' }, 'plain')) === '200 off');
  for (const ask of ['Please briefly describe your experience with inventory and scheduling.', 'Describe your experience with cash handling.']) { const d = await draft(ask); ok('a draft only from their own lines: ' + ask, d.ok && d.draft.length > 20 && d.from.length > 0 && d.from.every((x) => own.includes(x.line) && d.draft.includes(x.line.replace(/[.]$/, ''))), d); }
  for (const ask of [EVIO.asks[0].ask, EVIO.asks[1].ask, 'Why do you want to work at Evio?', 'What is your desired salary for this work?', 'Are you legally authorized to work in the United States?', '', 7]) { const d = await draft(ask); ok('their resume says nothing about it, or it is not that kind of question: empty: ' + String(ask).slice(0, 50), d.ok && d.draft === '' && !d.from.length, d); }
  ok('only the resumes they named, and only their own', (await draft('Describe your experience with cash handling.', ['somebody-else'])).draft === '');
  for (const job of [{}, { title: EVIO.title, text: 'short' }, { title: 7, text: EVIO.text }]) ok('a job that is no job: refused by its name', says(r = await post({ ...MATCH, job }, 'marked')) === '400 job', r);
  ok('nothing of a person, a link or a posting in the log', !/linkedin|10\.0\.0|Evio|Marisol|0000000/.test(on.log), on.log.slice(0, 600));
} finally { on.kill(); off.kill(); supa.closeAllConnections(); supa.close(); }

// ---- the same number as on the Jobs page
const { database, check } = await import('../../scripts/job_feed/local.mjs'), { scoreText } = await import('./score_text.mjs'), { fromStapply } = await import('../../supabase/functions/_shared/job-feed/sources.mjs'), { asksOf } = await import('../../supabase/functions/_shared/job-feed/hard.mjs');
const db = await database({ stillOpen: async () => 'open' }); await db.on(true);
const posting = globalThis.ATSPosting, towns = new Map([['dallas|TX', ['Dallas', 32.79, -96.77]]]), NURSE = '<p>Registered Nurse for a busy clinic.</p><h3>Requirements</h3><ul><li>Active Texas RN license</li><li>BLS certification</li><li>2+ years of nursing experience</li><li>Wound care and EHR charting</li></ul><h3>Preferred</h3><ul><li>Bachelor\'s degree in nursing</li></ul>', STORE = 'Store Manager\n\nRequirements\n\u2022 3 years of retail management experience\n\u2022 Cash handling, scheduling, inventory management and payroll\n\u2022 Visual merchandising and Microsoft Excel\n\u2022 High school diploma\n\nPreferred\n\u2022 P&L reporting\n\u2022 Spanish', DOCK = 'Warehouse Lead\n\nWhat you need\n- Forklift certification\n- Inventory management, cycle counts and receiving\n- 5+ years in a warehouse\n- Lead a team of ten';
const ads = [[EVIO.title, 'Evio', EVIO.text], ['Registered Nurse', 'Cedar Clinic', NURSE], ['Store Manager', 'Willow Market', STORE], ['Warehouse Lead', 'Oak Supply', DOCK]].map(([title, company, body], i) => { const j = fromStapply({ title, company, body, apply_url: 'https://jobs.example.com/' + i, url: 'https://jobs.example.com/' + i, global_id: 'g' + i, location: 'Dallas, TX', is_remote: false, posted: new Date().toISOString(), ats_type: 'greenhouse' }, { towns, read: posting.read, known: posting.known }); return { j: { ...j, hard: asksOf(j.title, j.posting), keys: undefined }, title, company, body }; });
await db.rpc('job_feed_put', { p: ads.map((a) => a.j) }); await db.rpc('job_feed_loaded', {});
for (const p of [PEOPLE.pro, PEOPLE.nurse]) {
  await db.person(p); await db.ask(p.id, { action: 'save', prefs: p.search }); const resumes = p.resumes.map((x) => ({ id: x.id, text: x.tailored_resume_text })), w = await db.rpc('job_feed_who', { p_user: p.id }).catch(() => db.rpc('job_feed_person', { p_user: p.id, p_resumes: 0 }));
  for (const a of ads) {
    const page = (await db.ask(p.id, { action: 'job', id: a.j.id })).body, mine = (await scoreText({ posting, body: { job: { title: a.title, text: a.body } }, person: async () => ({ resumes, prefs: w.prefs, loaded_at: w.loaded_at }), turn: async () => () => {}, breathe: async () => {} })).body.scores, list = page.matches || page.job?.matches || [];
    const same = list.length === mine.length && list.every((m) => mine.find((s) => s.resume === m.resume)?.pct === m.pct); ok(`${p.name}, ${a.title}: the same percent as the Jobs page (${mine.map((s) => s.pct).join(', ')})`, same, { page: Object.keys(page), list, mine });
  }
}
await db.close(); void direct; void check;
console.log(bad ? `${bad} of ${n} failed` : `ALL ${n} PASS`); process.exit(bad ? 1 : 0);
