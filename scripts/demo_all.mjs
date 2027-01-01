// demo_all.mjs (12-31): the dashboard of a brand-new, made-up person, to click through on this computer only. Branch demo-all-1231, never merged.
//   node scripts/demo_all.mjs [port]      http://127.0.0.1:4800/
// The real pages and the real job server code (a Postgres inside this process). The order server, the apply server, the sign-in and the checkout are stand-ins: nothing leaves this
// computer, nothing is bought or sent, and what is typed or uploaded stays in memory and is gone with "Start over as a new person" or when this process ends.
import { connect, createServer as door } from 'node:net';
import { randomUUID } from 'node:crypto';
import { deflateRawSync, crc32 } from 'node:zlib';
import { free } from './job_feed/free_world.mjs';
import { world } from './dashboard_world.mjs';
import { applyStub, KINDS, PERMIT, SPONSOR, TRUE } from './job_feed/apply_stub.mjs';
import { apiStub } from './job_feed/api_stub.mjs';
import { jobsFor, kindOf, real } from './demo_jobs.mjs';
import { spots } from '../supabase/functions/_shared/job-feed/sources.mjs';
import { paper } from './dash_people.mjs';
import { pdfOf } from './invented_pdf.mjs';
import { demoMail } from './demo_mail.mjs';
import { week, SEARCH as WEEK_SEARCH } from './demo_week.mjs';
const PORT = +process.argv[2] || 4800, ORIGIN = 'http://127.0.0.1:' + PORT, DAY = 864e5, at = (n = 0) => new Date(Date.now() + n * DAY).toISOString();
process.on('unhandledRejection', (e) => console.error('demo:', e && e.code || e && e.message)); process.on('uncaughtException', (e) => console.error('demo:', e && e.code || e && e.message));

// ---- the finished resume: Jordan's, made up, with the job's own title, company and needs in it
const clean = (t, n = 70) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);
function jobOf(text, id) {
  const a = id && w.t.applications.find((x) => x.id === id); if (a) return { title: clean(a.role), company: clean(a.company), needs: needsOf(text || a.posting_text) };
  const first = clean(String(text || '').trim().split('\n')[0], 120), m = /^(.{3,70}?) (?:at|with|-|\|) (.{2,60})$/.exec(first); return { title: m ? m[1] : first.length < 60 && first ? first : 'Office Administrator', company: m ? m[2].split(',')[0] : '', needs: needsOf(text) };
}
const needsOf = (t) => (String(t || '').split(/requirements:?/i)[1] || '').split('\n').map((x) => x.replace(/^[-*•\s]+/, '').trim()).filter((x) => x && x.length < 40 && !/years/.test(x)).slice(0, 6);
function resumeOf(j) {
  const k = kindOf(j.title), needs = [...new Set([...j.needs, ...k.needs])].slice(0, 8), base = j.title.replace(/^(senior|lead) /i, '').replace(/,.*$/, '');
  return ['**Jordan Sample**', j.title, 'Dallas, TX | 214-555-0142 | sample.person@example.com', '', 'PROFESSIONAL SUMMARY',
    `${base} with 6 years of experience, ready for the ${j.title} role${j.company ? ' at ' + j.company : ''}. Known for ${needs[0]} and ${needs[1]}, steady work and clear notes.`, '', 'PROFESSIONAL EXPERIENCE',
    `**${base}, Sample Street Group, Dallas, TX** | Apr 2022 - Present`, ...k.duties.map((x) => '- ' + x + '.'), '- Cut repeat errors by 18% with a short daily checklist.', '- Train 4 new people a year.',
    `**${base}, Made-Up Partners, Irving, TX** | Jun 2020 - Mar 2022`, `- Used ${needs[2] || needs[0]} and ${needs[3] || needs[1]} every day.`, '- Answered questions the same day and followed up.', '- Kept records complete for two yearly reviews.', '- Filled in for the team lead during vacations.', '',
    'SKILLS', 'Core: ' + needs.join(', '), 'Languages: Spanish (conversational)', '', 'EDUCATION', 'Associate degree, Made-Up Community College, Dallas, TX, 2020'].join('\n');
}
const letterOf = (j) => { const k = kindOf(j.title); return `Jordan Sample\nDallas, TX | 214-555-0142 | sample.person@example.com\n\nDear Hiring Manager,\n\nI would like to join ${j.company || 'your team'} as ${/^[aeiou]/i.test(j.title) ? 'an' : 'a'} ${j.title}. For the last four years I have done this work in Dallas, with ${k.needs[0]} and ${k.needs[1]} in every week of it.\n\nLast year we cut repeat errors by 18% with a short checklist we filled in every morning. I would bring that habit with me, along with a calm way of training new people.\n\nThank you for reading. I would be glad to talk.\n\nSincerely,\nJordan Sample`; };
// a small, real Word file: stored parts in a zip
function docx(text) {
  const x = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), run = (t, b, z) => `<w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>${b ? '<w:b/>' : ''}<w:sz w:val="${z}"/></w:rPr><w:t xml:space="preserve">${x(t)}</w:t></w:r>`;
  const rows = String(text || '').split('\n').map((l, i) => { const head = /^[A-Z][A-Z ]{4,}$/.test(l), bullet = /^- /.test(l), bold = head || i === 0 || /^\*\*/.test(l), t = l.replace(/\*\*/g, '').replace(/^- /, '\u2022 '); return `<w:p><w:pPr><w:spacing w:before="${head ? 160 : 0}" w:after="40"/>${bullet ? '<w:ind w:left="300" w:hanging="180"/>' : ''}${i < 3 && !/^Dear/.test(l) ? '<w:jc w:val="center"/>' : ''}</w:pPr>${run(t, bold, i === 0 ? 36 : 20)}</w:p>`; }).join('');
  const parts = [['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${rows}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="900" w:right="1000" w:bottom="900" w:left="1000"/></w:sectPr></w:body></w:document>`]];
  const files = [], list = []; let off = 0;
  for (const [n, body] of parts) { const name = Buffer.from(n), raw = Buffer.from(body), z = deflateRawSync(raw), h = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc32(raw);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(sum, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(raw.length, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); h.copy(c, 10, 8, 30); c.writeUInt32LE(off, 42); files.push(h, name, z); list.push(c, name); off += 30 + name.length + z.length; }
  const dir = Buffer.concat(list), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(3, 8); end.writeUInt16LE(3, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(off, 16); return Buffer.concat([...files, dir, end]);
}
const b64 = (x) => Buffer.from(x).toString('base64');
const files = (r) => ({ id: r.id, title: r.title, target_role: r.target_role, target_company: r.target_company, resume_text: r.tailored_resume_text, tailored_resume_text: r.tailored_resume_text, resume_pdf_base64: b64(paper(r.tailored_resume_text)), resume_docx_base64: b64(docx(r.tailored_resume_text)), ...(r.cover_letter_text ? { cover_letter_text: r.cover_letter_text, cover_pdf_base64: b64(pdfOf(r.cover_letter_text)), cover_docx_base64: b64(docx(r.cover_letter_text)) } : {}) });

// ---- what the made-up companies ask. The first one asks what we cannot know, the next ones only what is new
const START = { ask: 'When could you start?', kind: 'text', options: ['Right away', 'In two weeks', 'In a month'], group: 'company', input: 'tap' }, WHY = { ask: 'Why do you want to work with us?', kind: 'long', options: [], max: 600, aboutUs: true, group: 'words', input: 'long' };
Object.assign(KINDS, { demoFirst: { asks: [PERMIT, SPONSOR, START], agrees: [TRUE] }, demoWhy: { asks: [WHY], agrees: [TRUE] }, demoCode: { asks: [], agrees: [], end: { ...KINDS.emailed.end, codeSentTo: 'sample.person@example.com', codeFrom: 'no-reply@mail.example.com' } } });
const ASKING = ['demoFirst', 'plain', 'demoWhy', 'plain', 'demoCode', 'plain'];
// ---- the original file of their own resume, in memory only: it is there as long as its row is (docs/demo-1231/original-file.md)
let original = null; const holds = (id, when) => !!original && (w.t.own_resumes || []).some((r) => r.user_id === me && r.id === original.id && r.added_at === original.at) && (!id || original.id === id && original.at === when);
async function ownFile(url, q) {
  const id = url.searchParams.get('id'), when = url.searchParams.get('at');
  if (q.method === 'PUT') { const parts = []; let n = 0; for await (const c of q) { n += c.length; if (n <= 5 * 1024 * 1024) parts.push(c); } const mine = n > 0 && n <= 5 * 1024 * 1024 && (w.t.own_resumes || []).some((r) => r.user_id === me && r.id === id && r.added_at === when); if (mine) original = { id, at: when, bytes: Buffer.concat(parts) }; return { type: 'application/json', body: JSON.stringify({ ok: mine }) }; }
  return { type: 'application/octet-stream', body: holds(id, when) ? original.bytes : '' };
}

// ---- the person
const list = await free(), made = new Set(); await list.d.sql('delete from job_feed_jobs'); let w, me, stub, api, carts, tickets, later = null;      // later: the person after a week (scripts/demo_week.mjs), or null for the new one
const sub = () => w.t.subscriptions[0], pro = () => !!sub() && sub().status === 'active';
function fresh() {
  const id = randomUUID(); me = id; later = null; carts = new Map(); tickets = new Map(); stub = applyStub({ kinds: ASKING, anyCode: true }); api = apiStub({ key: false }); stub.given = true; stub.pdf = paper(resumeOf({ title: 'Store Manager', company: '', needs: [] }));
  return { user: { id, email: 'sample.person@example.com', user_metadata: { display_name: 'Jordan Sample' }, created_at: at(), app_metadata: { job_feed: true } }, t: { profiles: [{ id, email: 'sample.person@example.com', display_name: 'Jordan Sample' }], subscriptions: [], resumes: [], own_resumes: [], resumego_sessions: [], resumego_packs: [], applications: [] } };
}
function setPro(on, plan = 'pro_monthly') { const ago = later && on ? (Date.now() - later.since) / DAY : 0; w.t.subscriptions = on ? [{ id: 's-' + randomUUID(), user_id: me, plan, status: 'active', current_period_start: at(-ago), current_period_end: at((plan === 'pro_yearly' ? 365 : 30) - ago), cancel_at_period_end: false, created_at: at(-ago) }] : []; w.user.app_metadata = { job_feed: true, ...(on ? { apply: true } : {}) }; }
/** the same person after a week, with Pro: seven days of jobs, resumes and answers (scripts/demo_week.mjs) */
async function aWeekLater() {
  await list.d.sql('delete from job_feed_prefs where user_id = $1', [me]); Object.assign(w, fresh()); await feed({ action: 'save', prefs: WEEK_SEARCH });
  const jobs = await list.d.sql("select id, title, company, url, posting from job_feed_jobs where family = $1 and city = 'Dallas' and not remote order by posted desc, id limit 120", [familyOf(WEEK_SEARCH.title)]);
  const x = week({ jobs, letterOf, uid: me, id: randomUUID }); later = x; w.t = { ...w.t, ...x.t }; w.t.profiles[0].target_role = 'Store Manager'; w.t.profiles[0].target_location = WEEK_SEARCH.place; w.user.created_at = x.joined;
  const pdf = stub.pdf; stub = applyStub({ kinds: ASKING, anyCode: true, me: x.me }); stub.pdf = pdf; stub.given = true; for (const c of x.cards) stub.jobs.set(c.id, c); setPro(true); await list.d.sql('update job_feed_jobs set closed_at = now() where id = $1', [x.gone]); oneByOne(() => feed({ action: 'list' })).catch(() => {});      // the match numbers are worked out while the person looks at Applications
}
/** what the job server may know of this person: the same tables it reads in the real database */
async function sync() {
  const p = w.t.profiles[0] || {}; await list.d.person({ id: me, pro: pro(), profile: p, resumes: [...w.t.resumes.filter((r) => r.tailored_resume_text), ...(w.t.own_resumes || []).map((r) => ({ id: r.id, tailored_resume_text: r.body, created_at: at(3650) }))] });      /* their own resume always counts as the first one, however many we made after it */ await list.d.sql('delete from applications where user_id = $1', [me]);
  for (const a of w.t.applications) await list.d.sql('insert into applications (user_id, company, role, status, source_url, notes) values ($1, $2, $3, $4, $5, $6)', [me, a.company || null, a.role || null, a.status, a.source_url || null, a.notes || null]);
}
let turn = Promise.resolve(); const oneByOne = (run) => (turn = turn.then(run, run));

/** Any job title near any US city: its made-up jobs are put in the list the moment it is searched, and the search is told that they belong to it. */
const familyOf = (t) => 'demo:' + t.toLowerCase().trim(), titlesIn = (p) => (Array.isArray(p.titles) ? p.titles : String(p.title || '').split(/[,;/\n]+/)).map((t) => String(t).trim()).filter((t) => t && real(t)).slice(0, 6);
async function stock(prefs) {
  let spot = null; for (const q of spots(prefs.place || '')) { spot = await list.d.rpc('job_feed_place', { q }); if (spot) break; }
  if (!spot) spot = { name: 'Dallas', state: 'TX', lat: 32.79, lon: -96.77 }; const a = spot.lat, b = spot.lon;
  const near = (await list.d.sql("select name, state, lat, lon from job_feed_places where name !~ '^\\d' and lat between $1::real - 0.32 and $1::real + 0.32 and lon between $2::real - 0.38 and $2::real + 0.38 order by size desc limit 9", [a, b])).filter((x) => x.name !== spot.name), zip = /^\d/.test(spot.name), towns = zip ? near.length ? near : [{ ...spot, name: 'Downtown' }] : [spot, ...near];
  for (const t of titlesIn(prefs)) { const key = t.toLowerCase() + '|' + towns[0].name + towns[0].state; if (made.has(key)) continue; made.add(key); const jobs = jobsFor(t, towns, familyOf(t)).map((j) => ({ ...j, id: j.id + (made.size % 1000) * 4e9 })); for (let i = 0; i < jobs.length; i += 200) await list.d.rpc('job_feed_put', { p: jobs.slice(i, i + 200) }); }
  await list.d.rpc('job_feed_loaded', {});
}
const withFamily = async (name, args) => { if (args && args.p && Array.isArray(args.p.families)) args = { ...args, p: { ...args.p, families: [...args.p.families, ...titlesIn({ title: args.p.title || args.p_title || prefsTitle }).map(familyOf)] } }; return list.d.rpc(name, args); };
let prefsTitle = '';
async function feed(b) {
  await sync();
  if (b.action === 'save' && b.prefs) { const p = b.prefs; prefsTitle = Array.isArray(p.titles) ? p.titles.join(', ') : p.title || ''; await stock(p); await list.d.sql("update job_feed_days set searches = '{}', job_ids = opened, slots = opened where user_id = $1", [me]); }      // the site stops at 3 different searches a day; the demo does not, so every title can be looked at
  const r = await list.d.ask(me, b, { rpc: withFamily }); if (r.status >= 400) console.error('feed', b.action, r.status, r.body && r.body.why); return r;
}

// ---- the order server
const buy = (what) => { const id = 'cs_test_' + randomUUID().replace(/-/g, ''); carts.set(id, { id, ...what }); return { body: { payment_url: ORIGIN + '/demo-checkout/' + id } }; };
function finish(c) {      // the order is paid: make the resume once, save it, tie it to its job
  if (c.done) return c.done; const o = c.order, j = jobOf(o.job_posting, o.job_id), tidy = !o.job_posting;
  const row = { id: randomUUID(), user_id: me, title: tidy ? 'Cleaned-up resume' : [j.title, j.company].filter(Boolean).join(', '), target_role: j.title, target_company: j.company || null, tailored_resume_text: resumeOf(j), cover_letter_text: o.include_cover_letter ? letterOf(j) : null, builder_json: null, created_at: at(), updated_at: at() };
  w.t.resumes.push(row); w.t.resumego_sessions.push({ id: randomUUID(), user_id: me, status: 'complete', stripe_session_id: c.id || 'PRO:' + row.id, result_resume_id: row.id, created_at: at() }); const a = o.job_id && w.t.applications.find((x) => x.id === o.job_id); if (a) a.resume_id = row.id;
  return c.done = { ...files(row), resume_id: row.id, email: o.user_email || w.user.email, ats_report: undefined };
}
const again = new Map(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function order(b, to) {
  const ok = (body) => ({ body });
  if (/export/.test(to)) { const t = b.resume_text || b.text || (w.t.resumes.find((r) => r.id === b.resume_id) || {}).tailored_resume_text || ''; return ok({ ok: true, resume_pdf_base64: b64(paper(t)), resume_docx_base64: b64(docx(t)), pages: 1 }); }
  if (b.mode === 'tailor') {
    const pack = b.promo_code && w.t.resumego_packs.find((p) => p.code === b.promo_code && p.uses_remaining > 0);
    if (!pack && !pro()) return buy({ kind: 'tailor', order: b }); const key = [me, b.resume, b.job_posting, !!b.include_cover_letter].join('|'), had = again.get(key); if (had && Date.now() - had.at < 3e5) { await wait(Math.max(0, had.at + 5000 - Date.now())); return ok(had.out || { pending: true }); } const mine = { at: Date.now(), out: null }; again.set(key, mine);      // the same order sent again within five minutes gets the first answer, as on the live server
    await wait(5000); if (pack) pack.uses_remaining--; const out = mine.out = finish({ order: b }); if (b.result_ticket) tickets.set(b.result_ticket, out); return ok(pack ? { ...out, pack_code: pack.code, pack_uses_remaining: pack.uses_remaining } : out);
  }
  if (b.mode === 'tailor_result') return ok(tickets.get(b.result_ticket) || { pending: true });
  if (b.mode === 'fulfill') { const c = carts.get(b.session_id); if (!c || !c.paid) return ok({ error: 'This order was not paid.' }); return ok(Date.now() - c.paid < 5000 ? { processing: true } : finish(c)); }
  if (b.mode === 'create_subscription') return buy({ kind: 'pro', plan: b.plan === 'pro_yearly' ? 'pro_yearly' : 'pro_monthly' });
  if (b.mode === 'fulfill_subscription') { const c = carts.get(b.session_id); if (!c || !c.paid) return ok({ ok: false, error: 'not paid' }); return ok({ ok: true, plan: c.plan }); }
  if (b.mode === 'buy_pack') return buy({ kind: 'pack', deal: !!b.deal_session });
  if (b.mode === 'fulfill_pack') { const c = carts.get(b.session_id); return ok(c && c.pack ? { code: c.pack.code, uses_remaining: c.pack.uses_remaining, uses_total: c.pack.uses_total, user_email: w.user.email } : { error: 'This order was not paid.' }); }
  if (b.mode === 'validate_promo') { const p = w.t.resumego_packs.find((x) => x.code === b.code && x.uses_remaining > 0); return ok(p ? { valid: true, uses_remaining: p.uses_remaining } : { valid: false }); }
  if (b.mode === 'claim_pack') return ok({ error: 'We could not find that code.' });
  if (b.mode === 'pack_status') return ok({});
  if (b.mode === 'customer_portal') return ok({ portal_url: ORIGIN + '/demo-portal' });
  if (b.mode === 'get_resume') {
    const r = w.t.resumes.find((x) => x.id === b.resume_id), mine = !r && (w.t.own_resumes || []).find((x) => x.id === b.resume_id);      // mine: the resume they brought along, as a file again, so Apply can send it
    if (!mine) return ok(r ? files(r) : { error: 'not found' });
    const file = original && holds(mine.id, mine.added_at) ? original.bytes : null, pdf = file && file.subarray(0, 4).toString() === '%PDF', word = file && !pdf;      // their own file goes as it is. Without it, a plain one from its words
    return ok({ id: mine.id, own: true, title: mine.name, resume_text: mine.body, ...(word ? {} : { resume_pdf_base64: b64(pdf ? file : paper(mine.body)) }), resume_docx_base64: b64(word ? file : docx(mine.body)) });
  }
  if (b.mode === 'grade') return ok(b.gap_report ? { gap_report: { score: 88, grade: 'B+', summary: 'Made-up report for this demo. Your resume now names most of what this job asks for.', issues: [], skills_matched: (() => { const c = carts.get(b.session_id), n = needsOf(c && c.order ? c.order.job_posting : b.job_posting); return n.length ? n : ['Scheduling', 'Customer service']; })(), skills_missing: [], recommendations: [] } } : { score: 71, grade: 'C', summary: 'Made-up score for this demo. The layout is clear; the results need numbers.', issues: ['Add a number to your first two bullets; say how many people or orders.', 'Name the tools you use, like Microsoft Excel.', 'Shorten the summary to two lines.'], strengths: ['Dates are clear', 'One simple column'] });
  return ok({ ok: true });
}

// ---- the demo's own pages
const CSS = `<style>@font-face{font-family:Fig;src:url(/assets/fonts/figtree.woff2);font-weight:300 900}*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;background:#F6F7F9;color:#0B1F3A;font:16px/1.5 Fig,system-ui,sans-serif}main{width:min(460px,100%);padding:28px;border:1px solid #DDE2EC;border-radius:16px;background:#fff}h1{margin:0 0 10px;font-size:24px;line-height:1.25}p{margin:0 0 14px;color:#4A5468}.flag{margin:0 0 18px;padding:10px 14px;border-radius:10px;background:#FFF1D6;color:#5C3B00;font-weight:600}dl{display:flex;justify-content:space-between;gap:16px;margin:0 0 20px;padding:14px 0;border-block:1px solid #DDE2EC;font-weight:600}dd{margin:0;white-space:nowrap}a,button{display:block;width:100%;min-height:48px;margin:0 0 10px;padding:11px 16px;border:1.5px solid #0B1F3A;border-radius:10px;background:#0B1F3A;color:#fff;font:600 16px/1.5 Fig,system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}a.l,button.l{background:#fff;color:#0B1F3A;border-color:#C9D0DE}</style>`;
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const sheet = (title, body) => ({ body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${CSS}</head><body><main><h1>${esc(title)}</h1>${body}</main></body></html>` });
const back = '<a href="/account.html">Back to the dashboard</a>';
function checkout(c) {
  const j = c.order && jobOf(c.order.job_posting, c.order.job_id), what = c.kind === 'pro' ? ['ATSHack Pro, ' + (c.plan === 'pro_yearly' ? 'yearly' : 'monthly'), c.plan === 'pro_yearly' ? '$99.00' : '$15.00'] : c.kind === 'pack' ? [c.deal ? '9 more resumes' : '10-pack of resumes', c.deal ? '$4.00' : '$5.00'] : [(c.order.job_posting ? 'Tailored resume' + (j.title ? ' for ' + j.title : '') : 'Resume cleanup') + (c.order.include_cover_letter ? ' and cover letter' : ''), c.order.include_cover_letter ? '$1.50' : '$1.00'];
  return sheet('Checkout', `<p class="flag">Demo: no card, nothing is charged.</p><p>On the live site this is Stripe&rsquo;s payment page.${c.kind === 'tailor' ? ' The finished resume here is a made-up one for Jordan Sample, whatever you pasted or uploaded.' : ''}</p><dl><dt>${esc(what[0])}</dt><dd>${what[1]}</dd></dl><a href="/demo-pay/${c.id}">Continue as if paid</a><button class="l" onclick="history.back()">Go back without paying</button>`);
}
function pay(c) {
  if (!c.paid) { c.paid = Date.now(); if (c.kind === 'pro') setPro(true, c.plan); if (c.kind === 'pack') { const n = c.deal ? 9 : 10, x = () => randomUUID().slice(0, 4).toUpperCase(); w.t.resumego_packs.push(c.pack = { id: randomUUID(), user_id: me, code: `PACK-${x()}-${x()}`, uses_remaining: n, uses_total: n, created_at: at() }); } }
  return { to: c.kind === 'pro' ? '/account.html?upgrade=1&session_id=' + c.id : '/success.html?' + (c.kind === 'pack' ? 'pack=1&' : '') + 'session_id=' + c.id };
}
const shell = () => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ATSHack dashboard demo</title><link rel="icon" href="/favicon.svg"><style>@font-face{font-family:Fig;src:url(/assets/fonts/figtree.woff2);font-weight:300 900}*{box-sizing:border-box}html,body{height:100%}body{margin:0;height:100dvh;display:flex;flex-direction:column;background:#F6F7F9;font:600 14px/1.4 Fig,system-ui,sans-serif}iframe{flex:1;min-height:0;width:100%;border:0}
#s{flex:none;display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 14px;background:#2B2140;color:#E9E2F7}#s span{margin-right:auto;font-weight:500}#s button{min-height:32px;padding:5px 12px;border:1px solid #6B5A93;border-radius:8px;background:none;color:inherit;font:inherit;cursor:pointer}#s button:hover{background:#43345F}#s button[aria-pressed=true]{background:#E9E2F7;border-color:#E9E2F7;color:#2B2140}#s button:focus-visible{outline:2px solid #FFB547;outline-offset:1px}#s.shut{min-height:24px;padding:0 14px}#s.shut button:not(#h),#s.shut span{display:none}#s.shut #h{min-height:24px;margin-left:auto;padding:0 10px;border:0;font-size:12px}@media(max-width:1100px){#s:not(.shut) span{display:none}#s #n{margin-left:auto}}@media(max-width:700px){#s{gap:6px;padding:6px 8px}#s #n{margin-left:0}#s button{padding:5px 9px;font-size:13px}#s:not(.shut){flex-wrap:wrap}}</style></head><body>
<iframe id="f" title="The dashboard"></iframe><div id="s"><span>Demo strip, not part of the site. Made-up people and jobs; nothing is bought or sent.</span><button id="n">New person</button><button id="k">A week later</button><button id="p"></button><button id="m">Their emails</button><button id="h" aria-expanded="true">Hide</button></div>
<script>const f=document.getElementById('f'),s=document.getElementById('s'),p=document.getElementById('p'),h=document.getElementById('h'),KEY='demo:at';let pro=${pro()},week=${!!later};
const word=()=>{p.textContent=pro?'See it as free':'See it as Pro';document.getElementById('n').setAttribute('aria-pressed',!week);document.getElementById('k').setAttribute('aria-pressed',week)},shut=(on)=>{s.classList.toggle('shut',on);h.textContent=on?'Show demo strip':'Hide';h.setAttribute('aria-expanded',!on);try{localStorage.setItem('demo:shut',on?'1':'')}catch(e){}};word();shut(localStorage.getItem('demo:shut')==='1');h.onclick=()=>shut(!s.classList.contains('shut'));
const ask=(what)=>fetch('/demo-state',{method:'POST',body:what}).then(r=>r.json()),go=(to)=>{f.src='about:blank';setTimeout(()=>{f.src=to},60)};
const person=async(what)=>{const k=localStorage.getItem('demo:shut');const r=await ask(what);week=r.week;localStorage.clear();sessionStorage.clear();if(k)localStorage.setItem('demo:shut',k);pro=r.pro;word();go('/account.html'+(what==='week'?'#jobs':''))};document.getElementById('n').onclick=()=>person('new');document.getElementById('k').onclick=()=>person('week');
const m=document.getElementById('m'),onMail=()=>{try{return f.contentWindow.location.pathname==='/demo-mail'}catch(e){return false}},mailWord=()=>{m.textContent=onMail()?'Back to the dashboard':'Their emails'};m.onclick=()=>{f.src=onMail()?'/account.html':'/demo-mail'};f.addEventListener('load',mailWord);
p.onclick=async()=>{const r=await ask(pro?'free':'pro');pro=r.pro;word();let to='/account.html';try{const l=f.contentWindow.location;if(l.pathname==='/account.html')to+=l.hash}catch(e){}for(const k of ['atsPlan','resumegoProStatus'])localStorage.removeItem(k);go(to)};
setInterval(async()=>{try{const l=f.contentWindow.location;if(l.pathname!=='blank'&&l.origin===location.origin)sessionStorage.setItem(KEY,l.pathname+l.search+l.hash)}catch(e){}},500);f.onload=()=>ask('').then(r=>{pro=r.pro;week=r.week;word()});
f.src=sessionStorage.getItem(KEY)||'/account.html';</script></body></html>`;
// inside every page: a link or a window to another website opens a plain note instead of that website
const GUARD = `<script>window.ATSPaperBase="/assets/vendor/pdfjs-3.11.174/";Object.defineProperty(window,"ATS_APPLY",{value:"/__apply"});window.ATS_APPLY_LAUNCHED=true;(function(){var out=function(u){try{u=new URL(u,location.href)}catch(e){return ''}return /^https?:$/.test(u.protocol)&&u.origin!==location.origin?(/(^|\\.)atshack\\.com$/.test(u.hostname)?u.pathname+u.search+u.hash:'/demo-outside?to='+encodeURIComponent(u.href)):''};document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href]');if(!a)return;if(/^mailto:/i.test(a.getAttribute('href'))){e.preventDefault();window.open('/demo-outside?to='+encodeURIComponent(a.href),'_blank');return}var t=out(a.href);if(t){a.href=t};var base=document.querySelector('base[target]');if((a.target||base&&base.target)==='_top'&&window.top!==window)a.target=window.parent===window.top?'_self':'_parent'},true);var o=window.open;window.open=function(u,n,f){return o.call(window,u&&out(u)||u,n,f)}})()</script><script src="/scripts/demo_own_file.js"></script>`;
const body = async (q) => { let s = ''; for await (const c of q) s += c; return s; };
async function page(path, q) {
  const url = new URL(q.url, ORIGIN), frame = q.headers['sec-fetch-dest'] === 'iframe';
  if (path === '/' && !frame) return { body: shell() };
  if (path === '/demo-state') { const what = await body(q); await oneByOne(async () => { if (what.startsWith('{')) { const o = JSON.parse(what); me = o.user.id; w.user = o.user; w.t = { ...w.t, ...o.t }; if (o.prefs) await feed({ action: 'save', prefs: o.prefs }); } if (what === 'new') { await list.d.sql('delete from job_feed_prefs where user_id = $1', [me]); Object.assign(w, fresh()); w.t.applications ||= []; } if (what === 'week') await aWeekLater(); if (what === 'pro') setPro(true); if (what === 'free') setPro(false); }); return { type: 'application/json', body: JSON.stringify({ pro: pro(), week: !!later }) }; }
  if (path === '/demo-file') return ownFile(url, q);
  if (path === '/login.html') return sheet('You are signed out', '<p>The sign-in page is not part of this demo. On the live site you would sign in here.</p>' + back.replace('Back to', 'Sign in again and open'));
  if (path === '/demo-outside' && /^https:\/\/(mail\.|outlook\.|www\.icloud\.)/.test(url.searchParams.get('to') || '')) return sheet('Your email', '<p class="flag">Demo: this opens your own inbox on the live site.</p><p>The made-up company wrote: <b>Your code is 12AB34CD</b></p><p>Type it in ATSHack to finish the application.</p><button class="l" onclick="window.opener||history.length<2?window.close():history.back()">Close this page</button>' + back);
  if (path === '/demo-outside') return sheet('This opens something outside ATSHack', `<p>On the live site this would open <b style="overflow-wrap:anywhere">${esc(url.searchParams.get('to') || '').slice(0, 300)}</b></p><p>The jobs and companies here are made up, so there is nothing to open.</p><button class="l" onclick="window.opener||history.length<2?window.close():history.back()">Close this page</button>${back}`);
  let m = /^\/demo-(checkout|pay)\/(cs_test_\w+)$/.exec(path); if (m) { const c = carts.get(m[2]); return !c ? sheet('This checkout is over', '<p>Start the order again from the dashboard.</p>' + back) : m[1] === 'pay' ? pay(c) : checkout(c); }
  if (path.startsWith('/__rest/')) {      // the few plain reads the site's own menu makes of our tables
    const rows = (w.t[path.slice(8)] || []).filter((r) => [...url.searchParams].every(([k, v]) => ['select', 'order', 'limit'].includes(k) || (v.startsWith('eq.') ? String(r[k]) === v.slice(3) : v.startsWith('gt.') ? r[k] > +v.slice(3) : true)));
    return { type: 'application/json', body: JSON.stringify(rows.slice(0, +url.searchParams.get('limit') || 100)) };
  }
  if (path.startsWith('/demo-mail')) { const last = w.t.resumes.filter((r) => r.target_role && r.title !== 'Cleaned-up resume').pop(); return demoMail(path, url.searchParams.get('look'), { email: w.user.email, first: w.user.user_metadata.display_name.split(' ')[0], role: last ? last.target_role : 'Office Administrator' }); }
  if (path === '/demo-portal') { const a = url.searchParams.get('do'); if (a && sub()) { sub().cancel_at_period_end = a === 'cancel'; return { to: '/account.html#plan' }; } const ends = sub() && sub().cancel_at_period_end; return sheet('Manage billing', `<p class="flag">Demo: no card, nothing is charged.</p><p>On the live site this is Stripe&rsquo;s page for the card, the receipts and canceling.</p><a href="/demo-portal?do=${ends ? 'keep">Keep Pro' : 'cancel">Cancel Pro at the end of the month'}</a><a class="l" href="/account.html#plan">Back to the dashboard</a>`); }
  return null;
}
w = {}; w = await world({ ...fresh(), port: 0, columns: true, mail: true, inject: GUARD, ids: randomUUID, order, page, api: null,
  apply: async (...a) => (w.user.app_metadata.apply ? stub.answer(...a) : { status: 403, body: { ok: false } }), feed: (b) => oneByOne(() => feed(b)) });
w.api = (...a) => api.answer(...a); setInterval(() => { if (original && !holds()) original = null; w.log.length = 0; if (w.asked) w.asked.length = 0; stub.log.length = 0; api.log.length = 0; }, 5000);
// the address is taken last and as soon as it is free, so a new copy can be warmed up and given the person before the old one goes: nobody sees a gap
const inner = +w.url.split(':').pop(), front = door((a) => { const b = connect(inner, '127.0.0.1'); a.on('error', () => b.destroy()); b.on('error', () => a.destroy()); a.pipe(b); b.pipe(a); });
console.log('warm ' + inner); front.on('error', () => setTimeout(take, 30)); front.on('listening', () => console.log('ready ' + ORIGIN + '/ pid ' + process.pid)); function take() { front.listen(PORT, '127.0.0.1'); } take();
