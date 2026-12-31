// app_panel_demo.mjs (12-30): the side panel for one application (assets/app-panel.js) on an invented board, with every state it knows. The apply server is the stand-in
// scripts/job_feed/apply_stub.mjs, asked through the real assets/apply-calls.js. People, companies and texts are invented. It opens no company's page and sends nothing.
//   node scripts/app_panel_demo.mjs [port]      then open the address it prints
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyStub } from './job_feed/apply_stub.mjs';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR, FAR = 9e15;
const PERMIT = { ask: 'Are you authorized to work in the United States?', kind: 'yesno', options: ['Yes', 'No'] }, WEEKENDS = { ask: 'Can you work weekends?', kind: 'yesno', options: ['Yes', 'No'] };
const WHY = { ask: 'Why do you want to work at our stores?', kind: 'long', options: [], max: 600, aboutUs: true }, SHIFTS = { ask: 'Which shifts can you work?', kind: 'many', options: ['Mornings', 'Afternoons', 'Nights'] };
const TRUE = { id: 0, text: 'I certify that the information in this application is true and complete to the best of my knowledge.', kind: 'tick', standing: true }, SIGN = { id: 1, text: 'By typing my name I confirm that I wrote these answers myself.', kind: 'sign' };
const ROWS = [['First name', 'Marisol'], ['Last name', 'Vega'], ['Email', 'marisol.vega@example.com'], ['Phone', '214-555-0136'], ['City', 'Dallas, TX'], ['LinkedIn', ''], [PERMIT.ask, 'Yes'], ['When can you start?', 'In 2 weeks'], [WHY.ask, 'I managed a team of nine at a home and garden store for four years.\nYour Plano store is ten minutes from my home.'], ['Resume', 'Marisol-Vega-Store-Manager.pdf']];
const day = (n) => { const d = new Date(Date.now() + n * DAY), p = (x) => String(x).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
const LONG = 'Senior Assistant Store Manager for Home, Garden and Seasonal Departments, Evenings and Weekends (Bilingual Spanish Preferred)';
/** every state: id -> { col: the column of the board, line: the words on the card, card: what our server knows (none: null), job: the row of My jobs } */
export function states() {
  const now = Date.now(), SENT = { state: 'sent', at: now - 3 * HOUR, fileOut: now - 3 * HOUR - 40000, proof: 'Northgate Home Careers. Thank you for applying. Your application has been received and our team will look at it.', copy: true, picture: true };
  const S = (id, col, line, title, company, card, job = {}) => ({ id, col, line, title, company, card, job: { stage: card && card.state === 'sent' || !card ? 'applied' : 'saved', created_at: new Date(now - 2 * DAY).toISOString(), ...job } });
  return [
    S('ask', 0, '4 questions', 'Store Manager', 'Northgate Home', { state: 'check', asks: [WEEKENDS, SHIFTS, WHY], agrees: [TRUE] }), S('sign', 0, 'Sign your name', 'Key Holder', 'Bramble Books', { state: 'check', agrees: [SIGN] }),
    S('code', 0, 'They emailed you a code', 'Shop Lead', 'Oak & Ember', { state: 'confirm with employer', code: 'emailed', live: true, codeTries: 0, codeNew: 0, codeSentTo: 'marisol.vega@example.com', codeKind: { length: 8, letters: true }, codeAgain: true, codeTill: now + 18 * MIN, fileOut: now - 2 * MIN }),
    S('ready', 0, 'Ready to send', 'Assistant Manager', 'Willow Market', { state: 'check', rows: ROWS }), S('live', 0, 'One more step', 'Floor Manager', 'Quill & Paper', { state: 'confirm with employer', live: true, fileOut: now - MIN, why: 'They sent an 8-letter code to your email. Type it on their page.' }),
    S('hand', 0, 'This one needs you', 'Team Lead', 'Sundry Lane', { state: 'needs you', code: 'signin', why: 'The company asks you to sign in to its own site first.' }), S('unsure', 0, 'Not sure it arrived', 'Retail Supervisor', 'Tilden Supply', { state: 'not confirmed', why: 'We pressed Submit, but the page showed no confirmation.', at: now - HOUR, fileOut: now - HOUR, picture: true }),
    S('run', 1, 'Filling in the form', 'Assistant Store Manager', 'Harbor & Pine', { state: 'working', step: 'fill' }), S('auto', 1, 'Filling in the form', LONG, 'Whitcombe, Ashgrove and Fennimore Family Department Stores of North Texas', { state: 'working', step: 'open', consent: { kind: 'job' } }), S('sending', 1, 'Sending', 'Retail Manager', 'Copper Lane', { state: 'sending', step: 'attach', sentAt: FAR, fileOut: now - 5000 }),
    S('line', 1, 'Number 3 in line', 'Team Manager', 'Fieldhouse Outdoor', { state: 'queued', line: 3, waitFrom: 4, waitTo: 7 }), S('later', 1, 'For tomorrow', 'Evening Lead', 'Marlow Kitchen', { state: 'queued', from: now + DAY }),
    S('sent', 2, 'Sent today', 'Supply Planner', 'Northgate Home', SENT), S('mine', 2, 'Sent Dec 21', 'Purchasing Agent', 'Tidewater Paper', null, { applied: day(-9) }), S('asked', 2, 'They asked a question', 'Inventory Lead', 'Juniper Row', { ...SENT, at: now - 6 * DAY, fileOut: now - 6 * DAY - 40000, picture: false }, { applied: day(-6), notes: 'Spoke with Dana at the store.\n\nThey asked a question on ' + new Date(now - 2 * DAY).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), created_at: new Date(now - 8 * DAY).toISOString() }),
    S('interview', 3, 'Interview', 'Operations Lead', 'Bright Harbor', { ...SENT, at: now - 8 * DAY, fileOut: now - 8 * DAY - 40000 }, { stage: 'interview', interview_at: new Date(day(7) + 'T14:00').toISOString(), applied: day(-8), created_at: new Date(now - 9 * DAY).toISOString() }), S('offer', 3, 'Offer', 'Department Manager', 'Larkspur Home', { ...SENT, at: now - 20 * DAY, fileOut: now - 20 * DAY - 40000 }, { stage: 'offer', interview_at: day(-6), applied: day(-20), created_at: new Date(now - 21 * DAY).toISOString() }),
    S('stopped', 4, 'Stopped', 'Night Lead', 'Pepperell Shoes', { state: 'needs you', code: 'stopped' }), S('halfway', 4, 'Stopped', 'Stock Lead', 'Hollis Hardware', { state: 'needs you', code: 'stopped', fileOut: now - 4 * MIN }), S('unknown', 4, 'Stopped', 'Front End Lead', 'Fernbrook Dairy', { state: 'needs you', code: 'stopped', fileOut: undefined }),
    S('nocode', 4, 'Not sent', 'Shift Manager', 'Maple & Main', { state: 'needs you', code: 'nocode', canAgain: true, codeNew: 1, fileOut: now - 40 * MIN, why: 'Not sent. The code was not entered in time.' }), S('failed', 4, 'Not sent', 'Visual Lead', 'Copperline Tools', { state: 'failed', code: 'page', why: 'The company\u2019s page did not load.' }),
    { ...S('refused', 4, 'Not started', 'Store Lead', 'Juniper Freight', null, { stage: 'saved' }), refused: 'daily', next: now + DAY }, { ...S('twin', 4, 'Not started', 'Store Manager', 'Redfern Medical', null, { stage: 'saved' }), refused: 'duplicate' }, { ...S('closed', 4, 'Job closed', 'Area Manager', 'Summit Lane Outfitters', null, { stage: 'saved' }), closed: true },
    S('no', 4, 'They said no', 'Cash Office Lead', 'Oakhollow Homes', { ...SENT, at: now - 15 * DAY, fileOut: now - 15 * DAY - 40000 }, { stage: 'closed', reason: 'rejected', applied: day(-15), created_at: new Date(now - 16 * DAY).toISOString() })
  ];
}
export async function demo({ port = 0 } = {}) {
  const stub = applyStub({ kinds: ['plain'] }), list = states(); stub.pdf = readFileSync(join(ROOT, 'tests/papers/one-page.pdf')); stub.codeTakes = 700;
  for (const z of list) if (z.card) stub.jobs.set(z.id, { id: z.id, title: z.title, company: z.company, link: 'https://job-boards.greenhouse.io/madeup/jobs/1001', place: 'Dallas, TX', pay: '$22 an hour', resume: 'Marisol-Vega-Store-Manager.pdf', step: 'open', code: '', why: '', proof: '', at: Date.now(), made: FAR, rows: ROWS.slice(), asks: [], agrees: [], picture: false, live: false, copy: false, fileOut: 0, kind: 'plain', seen: 's-' + z.id, packet: { profile: {} }, facts: {}, ...z.card });
  const shot = readFileSync(join(ROOT, 'apple-touch-icon.png'));
  const server = createServer(async (q, r) => {
    const at = new URL(q.url, 'http://x'), path = decodeURIComponent(at.pathname), json = (b, s = 200) => { r.writeHead(s, { 'Content-Type': 'application/json' }); r.end(JSON.stringify(b)); };
    if (path === '/__states') return json(states().map(({ card, ...z }) => z));
    if (path.startsWith('/__apply/')) {
      let body = ''; for await (const c of q) body += c; const p = path.slice(9); if (q.method === 'GET' && /\/picture$/.test(p)) { r.writeHead(200, { 'Content-Type': 'image/png' }); return r.end(shot); }
      const a = await stub.answer(q.method, p, body ? JSON.parse(body) : {}); if (a.html) { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return r.end(a.html); } if (a.pdf) { r.writeHead(200, { 'Content-Type': 'application/pdf' }); return r.end(a.pdf); } return json(a.body, a.status);
    }
    const file = normalize(join(ROOT, path === '/' ? 'reports/glide-panel-1230/demo.html' : path)); if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(readFileSync(file));
  });
  await new Promise((ok) => server.listen(port, '127.0.0.1', ok));
  return { stub, url: 'http://127.0.0.1:' + server.address().port + '/', close: () => { server.closeAllConnections(); server.close(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log('Every state of the panel, invented data: ' + (await demo({ port: +process.argv[2] || 4177 })).url);
