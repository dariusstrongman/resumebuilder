// stand.mjs (01-01): "paste a link, Apply" against our REAL server code, whole, on this computer. Real: the page (account.html, account-flow.html), the link reader, the match and the
// draft of the job server, the apply server with its door, its line and its browser. Made up: the person, the sign-in and the tables, the resume writer's answer (shaped like the live
// one), Greenhouse's public address (scripts/demo_evio.json) and the company's form. The page's own application goes through as it is. Nothing leaves this computer.
//   APPLY_SERVER = a checkout of the apply server's branch, built for tests
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import { world } from '../flow_world.mjs';
import { pdfOf } from '../invented_pdf.mjs';
import { serve } from '../job_feed/fast.mjs';
import { linkDoor } from '../../server/job-feed/link_door.mjs';
import { readLink } from '../../server/job-feed/links.mjs';
import { scoreText } from '../../server/job-feed/score_text.mjs';
import { draftFrom } from '../../server/job-feed/draft_answer.mjs';
vm.runInThisContext(serve(fs.readFileSync(new URL('../../assets/posting-match.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n')));      // as in server/job-feed/worker.mjs
const check = globalThis.ATSPosting.check; delete globalThis.document;

export const ME = 'aaaaaaaa-0000-4000-8000-000000000001', EVIO = JSON.parse(fs.readFileSync(new URL('../demo_evio.json', import.meta.url), 'utf8')), NUMBER = 4765515005, CODE = '12AB34CD';
const DAY = 864e5, ago = (d) => new Date(Date.now() - d * DAY).toISOString(), html = (t) => t.split(/\n\n+/).map((p) => '<p>' + p.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>') + '</p>').join('');
export const resume = (role, skills, extra = '') => `JORDAN SAMPLE\nAustin, TX 78701 | 512-555-0142 | sample.person@example.com${extra}\n\nSUMMARY\n${role} with 5 years of experience.\n\nEXPERIENCE\n${role}, Sample Street Group, Austin, TX\nApr 2022 - Present\n${skills.map((s) => '- ' + s).join('\n')}\n\n${role}, Made-Up Partners, Irving, TX\nJun 2020 - Mar 2022\n- Kept records complete for two yearly reviews.\n- Trained 4 new people a year.\n\nEDUCATION\nAssociate degree, Made-Up Community College, 2020`;
export const DEVELOPER = resume('Support Developer', ['Built Python scripts that cleaned 200 customer files a week.', 'Wrote SQL queries that joined five tables and checked the results.', 'Connected two REST APIs and kept the code in Git.'], ' | linkedin.com/in/jordan-sample'), CASHIER = resume('Store Cashier', ['Handled cash for 90 guests a day.', 'Trained new cashiers on the register.']);

// the form as Greenhouse draws it: the basics, no place for a letter, then the five questions of this posting. many: how "select all that apply" is drawn
export function evioShape({ many = 'checkbox', linkedin = true, letter = false } = {}) {
  const f = [{ kind: 'text', id: 'first_name', label: 'First Name', required: true, ac: 'given-name' }, { kind: 'text', id: 'last_name', label: 'Last Name', required: true, ac: 'family-name' }, { kind: 'text', id: 'preferred_name', label: 'Preferred First Name', required: false }, { kind: 'text', id: 'email', label: 'Email', required: true, ac: 'email' },
    { kind: 'pick', id: 'country', label: 'Country', required: true, options: [], multi: false, remote: 'country' }, { kind: 'tel', id: 'phone', label: 'Phone', required: true, ac: 'off' }, { kind: 'pick', id: 'candidate-location', label: 'Location (City)', required: true, options: [], multi: false, remote: 'city' }, { kind: 'file', id: 'resume', label: 'Resume/CV', required: true }];
  if (letter) f.push({ kind: 'file', id: 'cover_letter', label: 'Cover Letter', required: false });
  EVIO.asks.forEach((a, i) => { const id = 'question_' + (66801001 + i), base = { label: a.ask, required: !/^LinkedIn/.test(a.ask) || linkedin };
    if (/multi_select/.test(a.type)) f.push(many === 'checkbox' ? { kind: 'checkbox', id: id + '[]_1', name: id + '[]', ...base, options: a.options.map((o, k) => [o, String(900 + k)]) } : { kind: 'pick', id, ...base, multi: true, options: a.options.map((o, k) => [o, 900 + k]) });
    else if (a.options.length) f.push({ kind: 'pick', id, ...base, multi: false, options: a.options.map((o, k) => [o, 1 - k]) }); else f.push({ kind: 'text', id, ...base }); });
  return { url: EVIO.url, from: 'made from demo_evio.json', job: EVIO.title, fields: f.map((x) => ({ section: '', ...x })) };
}

/** o.posts: [{ url, title, company, place, text, shape }] instead of the one posting (scripts/real_flow/prefill_forms.mjs); o.town12: the stand-in's place list only knows its dozen of towns
 * o.mark: app_metadata of the person; o.pro; o.resumes: texts; o.plan: for the company; o.only: the job the door allows (the one address), as "dash.sh real <url>" sets it */
export async function stand(o = {}) {
  const root = process.env.APPLY_SERVER, src = (n) => import(pathToFileURL(path.join(root, 'apply-runner', n)).href);
  const [{ chromium, fake }, { Box }, { dashboard }, { door, supabase }, { loadEngine }, { Runner }, { Store }, { jobOf }] = await Promise.all(['test/kit.mjs', 'src/box.mjs', 'src/dashboard.mjs', 'src/door.mjs', 'src/engine.mjs', 'src/runner.mjs', 'src/store.mjs', 'src/way.mjs'].map(src));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-')), secret = randomBytes(32).toString('hex'), socket = path.join(dir, 's.sock'), ways = new Map(), company = await fake.start(), engine = await loadEngine(fake.ENGINE), errors = [];
  company.plan[NUMBER] = { code: CODE, shape: evioShape(o.form), ...o.plan };
  const posts = o.posts || [], numberOf = (url) => +url.match(/jobs\/(\d+)/)[1]; posts.forEach((x) => { company.plan[numberOf(x.url)] = { shape: x.shape }; }); company.anyTown = !o.town12;
  const clock = { ahead: 0 }, store = new Store(path.join(dir, 'queue.db'), new Box(randomBytes(32).toString('hex')), engine, { switches: { greenhouse: { server: 'on', why: 'test' } }, modes: { review: { open: true } }, now: () => Date.now() + clock.ahead, stopFile: path.join(dir, 'STOP'), laneFile: path.join(dir, 'lane.json') });
  const runner = new Runner({ store, engine, chromium, ways: (id) => ways.get(id) || null, trust: 'fake', name: 'flow', slots: 1, perHost: 1, mostWaiting: 2, holdMs: 45000, temp: path.join(dir, 'temp'), sandbox: process.getuid() !== 0, hooks: { error: (x) => errors.push(String(x.stack || x)) } });
  const web = dashboard({ store, runner, secret, ways, real: true, well: { mail: () => o.mails === true } }); await web.listen(socket); runner.start();
  const mark = o.mark || { job_feed: true, apply: true }, b64 = (v) => Buffer.from(JSON.stringify(v)).toString('base64url'), ENDS = Math.round(Date.now() / 1000) + 86400, token = ['e30', b64({ sub: ME, exp: ENDS }), 'sig'].join('.');
  const get = async (url) => Response.json(url.includes('/subscriptions?') ? (o.pro === false ? [] : [{ plan: 'pro_monthly', status: 'active' }]) : { id: ME, app_metadata: mark, user_metadata: { full_name: o.name || 'Jordan Sample' } });
  const front = door({ who: supabase({ url: 'https://supabase.example', key: 'public', get, keep: 0 }), runner: socket, secret, real: true, only: posts.length ? null : jobOf(o.only || EVIO.url), ports: true, folder: dir, minutes: 20, dial: async () => net.connect(company.port, '127.0.0.1') }); await front.listen(0);
  const S = { clock, company, runner, store, errors, asked: [], drafts: [], tailored: [], reads: 0, lose: null, get jobs() { return S.call('GET', 'jobs').then((r) => r.body.jobs || []); }, count: () => company.count(NUMBER), got: () => (company.got[NUMBER] || []).at(-1), over: () => { for (const s of runner.sessions.values()) s.way.until = Date.now() + 300; } };
  S.call = (method, at, body) => new Promise((done, fail) => { const data = body === undefined ? null : Buffer.from(JSON.stringify(body)), to = http.request({ host: '127.0.0.1', port: front.server.address().port, path: '/apply/' + at, method, headers: { authorization: 'Bearer ' + token, origin: 'https://www.atshack.com', 'x-forwarded-for': '9.9.9.9', ...(data ? { 'content-length': data.length } : {}) } }, async (r) => { const all = []; for await (const c of r) all.push(c); const raw = Buffer.concat(all); if (/pdf|image/.test(r.headers['content-type'])) return done({ pdf: raw }); let v = {}; try { v = JSON.parse(raw); } catch (_) { /* no answer in it */ } done({ status: r.statusCode, body: v }); }); to.on('error', fail); to.end(data); });
  // the job server's three calls, its own code; the only address it may ask is Greenhouse's public one, answered here
  const links = linkDoor({ on: true, read: (link) => { S.reads++; return readLink(link, { get: async (url) => { const at = posts.find((x) => url.startsWith('https://boards-api.greenhouse.io/v1/boards/' + x.url.match(/io\/([\w-]+)/)[1] + '/jobs/' + numberOf(x.url))); return at ? { status: 200, text: JSON.stringify({ title: at.title, company_name: at.company, location: { name: at.place }, content: html(at.text), absolute_url: at.url, id: numberOf(at.url) }) } : (/^https:\/\/boards-api\.greenhouse\.io\/v1\/boards\/evio\/jobs\/4765515005/.test(url) ? { status: 200, text: JSON.stringify({ title: EVIO.title, company_name: EVIO.company, location: { name: EVIO.place }, content: html(EVIO.text + (o.text || '')), absolute_url: EVIO.url, id: NUMBER }) } : { status: 404, text: '' }); } }); } });
  const mine = () => w.t.resumes.map((r) => ({ id: r.id, text: r.tailored_resume_text })), post = globalThis.ATSPosting;
  const feed = async (b) => { S.asked.push(b.action); if (b.action === 'draft_answer') S.drafts.push(...(b.resumes || ['all of them'])); if (['read_link', 'match_posting', 'draft_answer'].includes(b.action)) { if (!mark.apply) return { status: 200, body: { ok: false, why: 'off' } };
      if (b.action === 'read_link') return links(b.link, ME, '9.9.9.9'); if (b.action === 'match_posting') return scoreText({ posting: post, body: b, turn: async () => () => {}, breathe: async () => {}, person: async () => ({ resumes: mine() }) });
      return { status: 200, body: { ok: true, ...draftFrom(check, b.ask, b.resumes ? b.resumes.map((id) => mine().find((r) => r.id === id)).filter(Boolean) : mine()) } }; }
    return b.action === 'status' ? { status: 200, body: { ok: true, on: false } } : { status: 403, body: { ok: false, why: 'off' } }; };
  // the resume writer, answered as the live one answers. Their own words with the new headline; nothing is made up
  const again = new Map(), tickets = new Map(), ok = (body) => ({ status: 200, body }), files = (r) => ({ resume_text: r.tailored_resume_text, resume_pdf_base64: pdfOf(r.tailored_resume_text).toString('base64'), ...(o.letterLate ? { resume_docx_base64: 'UEsDBA==' } : {}), ...(r.cover_letter_text ? { cover_letter_text: r.cover_letter_text, cover_pdf_base64: pdfOf(r.cover_letter_text).toString('base64') } : {}), file_names: { resume: 'Jordan_Sample_Resume', cover: 'Jordan_Sample_Cover_Letter' } });
  const order = async (b) => {
    if (b.mode === 'tailor') { const key = [b.resume, b.job_posting, !!b.include_cover_letter].join('|'); if (again.has(key)) return ok(await again.get(key)); S.tailored.push(b);
      const made = (async () => { await new Promise((r) => setTimeout(r, o.writes || 2500)); const its = w.t.applications.find((x) => x.id === b.job_id) || { role: EVIO.title, company: EVIO.company }, row = { id: randomUUID(), user_id: ME, title: its.role + ', ' + its.company, target_role: its.role, target_company: its.company, tailored_resume_text: b.resume.replace(/^SUMMARY\n.*/m, 'SUMMARY\nDeveloper with 5 years of Python, SQL and REST API work.'), cover_letter_text: b.include_cover_letter && !o.letterLate ? 'Dear hiring team,\n\nI build small Python tools.\n\nJordan Sample' : null, builder_json: null, created_at: ago(0), updated_at: ago(0) };
        if (o.letterLate && b.include_cover_letter) S.letterNow = () => { row.cover_letter_text = 'Dear hiring team,\n\nI build small Python tools.\n\nJordan Sample'; };      // as the live order server does now and then: the resume is ready, its letter comes later
        w.t.resumes.push(row); const a = w.t.applications.find((x) => x.id === b.job_id); if (a) a.resume_id = row.id; return { status: 'complete', ...files(row), check_before_send: [], resume_id: row.id, email: b.user_email, promo: true, pro_used: 4, pro_limit: 50 }; })(); again.set(key, made); const out = await made; if (b.result_ticket) tickets.set(b.result_ticket, out); return ok(out); }
    if (b.mode === 'tailor_result') return ok(tickets.get(b.result_ticket) || { pending: true });
    if (b.mode === 'get_resume') { const r = w.t.resumes.find((x) => x.id === b.resume_id); return ok(r ? { id: r.id, title: r.title, target_role: r.target_role, target_company: r.target_company, created_at: r.created_at, cover_letter_text: '', ...files(r) } : { error: 'Resume not found.' }); }
    return ok(b.mode === 'grade' ? { score: 71, grade: 'C', summary: 'Clear.', issues: [] } : { pending: true }); };
  const SESSION = JSON.stringify({ access_token: token, expires_at: ENDS, user: { id: ME, email: 'sample.person@example.com', app_metadata: mark } });
  const INJECT = `<script>(() => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', ${JSON.stringify(SESSION)}); } const f = window.fetch, off = () => { try { return sessionStorage.getItem('off') === '1'; } catch (e) { return false; } }; window.fetch = (...a) => (off() ? Promise.reject(new TypeError('Failed to fetch')) : f(...a)); Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => !off() }); window.__line = (on) => { if (on) sessionStorage.removeItem('off'); else sessionStorage.setItem('off', '1'); dispatchEvent(new Event(on ? 'online' : 'offline')); }; })();</script>${o.head || ''}`;
  let w; w = await world({ user: { id: ME, email: 'sample.person@example.com', user_metadata: { display_name: o.name || 'Jordan Sample' }, created_at: ago(40), app_metadata: mark }, columns: true, ids: randomUUID, inject: INJECT, order, feed,
    apply: async (method, at, body) => { const why = S.lose && S.lose(method, at); if (why === 'before') return { status: 502, body: {} }; const a = await S.call(method, at, body); S.log.push([method, at, body]); return why ? { status: 502, body: {} } : a; },
    t: { profiles: [{ id: ME, email: 'sample.person@example.com', display_name: o.name || 'Jordan Sample' }], subscriptions: o.pro === false ? [] : [{ id: 's-1', user_id: ME, plan: 'pro_monthly', status: 'active', current_period_start: ago(5), current_period_end: ago(-25), cancel_at_period_end: false, created_at: ago(5) }],
      resumes: (o.resumes || [DEVELOPER, CASHIER]).map((text, i) => ({ id: `20000000-0000-4000-8000-00000000000${i + 1}`, user_id: ME, title: ['Support Developer, Cloud Sample', 'Store Cashier, Willow Market'][i], target_role: ['Support Developer', 'Store Cashier'][i], target_company: ['Cloud Sample', 'Willow Market'][i], tailored_resume_text: text, cover_letter_text: null, builder_json: null, created_at: ago(i + 1), updated_at: ago(i + 1) })) } });
  S.log = []; S.w = w; S.url = w.url; S.stop = async () => { await runner.stop(); web.stop(); front.stop(); company.stop(); store.db.close(); await w.close?.(); fs.rmSync(dir, { recursive: true, force: true }); };
  return S;
}
