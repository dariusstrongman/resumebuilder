// dash_people.mjs (12-30): the whole dashboard as five invented people, on this computer only: Pro where tailoring helps and an application runs through to Sent, Pro with many applications and Autopilot on, someone new, a ten-pack, and someone without a plan.
// Used by scripts/dashboard_all.sh (click through them), scripts/dash_all_walk.mjs (pictures) and scripts/test-dash-all.mjs. Nothing is bought, opened or sent.
import { readFileSync } from 'node:fs';
import { world, sessions, job } from './dashboard_world.mjs';
import { at, database } from './job_feed/local.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { autopilotStub, masterDay, ANSWERED } from './job_feed/autopilot_stub.mjs';
import { asLive, invented } from './job_feed/looks.mjs';
import { PEOPLE, tables } from './job_feed/people.mjs';
import { some, RUNS, ME } from './applications_preview.mjs';
import { cv } from './resumes_states.mjs';
import { apiStub } from './job_feed/api_stub.mjs';
import { approvedFeed, sidesFeed, applications, RUNNING, shelf, SEARCH } from './job_feed/approved_day.mjs';
const id = (n) => '00000000-0000-4000-8000-0000000001' + n, now = () => new Date().toISOString(), own = (n, l) => l.map((r, i) => ({ ...r, id: id(n + i) }));
const base = PEOPLE.free, letter = (i) => cv(i).cover_letter_text;
export const FOUR = {
  new: { name: 'New, nothing yet', who: { ...PEOPLE.new, id: id('01') } },
  none: { name: 'No plan', who: { ...base, id: id('02'), resumes: own('2', base.resumes) }, seed: (t) => { t.applications = [job(1), job(2, { status: 'saved', applied_at: null })]; } },
  pack: { name: 'Ten-pack, 7 left', who: { ...base, id: id('03'), resumes: own('3', PEOPLE.pro.resumes) }, seed: (t) => { t.resumego_packs = [{ id: 'p-1', user_id: 'x', code: 'PACK-TEST-0000', uses_remaining: 7, uses_total: 10, created_at: now() }]; t.resumego_sessions = sessions(3); t.applications = some(4); } },
  pro: { name: 'Pro, applying and Autopilot on', apply: true, who: { ...PEOPLE.pro, id: id('04'), resumes: own('4', PEOPLE.pro.resumes.concat({ ...PEOPLE.pro.resumes[0], title: 'Store Manager, Northgate Home', target_role: 'Store Manager', target_company: 'Northgate Home', cover_letter_text: letter(0), created_at: now() })).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)) }, seed: (t) => { t.resumego_sessions = Array.from({ length: 4 }, (_, i) => ({ id: 'ses-' + i, user_id: 'x', status: 'complete', stripe_session_id: 'PRO:' + i, created_at: now() })); t.applications = some(20); } }
};
// Pro where tailoring helps: this resume shows 5 of the 8 things the first job asks for clearly, 2 more in other words (displays, Google Sheets), and one is missing. An application of this
// person goes from the press to Sent without a question: every step is the stand-in's own, a few seconds each (scripts/job_feed/apply_stub.mjs)
const unclear = (r) => ({ ...r, tailored_resume_text: r.tailored_resume_text.replace('seasonal visual merchandising displays', 'seasonal displays').replace('visual merchandising, ', '').replace('Microsoft Excel', 'Google Sheets') });
const YES = { on: true, version: 1, words: 'Send my application to <company> without asking me again.', all: Date.now() };
export const FIVE = {
  approved: { name: 'Pro', apply: true, day: true, who: { ...PEOPLE.pro, id: id('06'), search: SEARCH, resumes: shelf(unclear(PEOPLE.pro.resumes[0])) }, seed: (t) => { t.resumego_sessions = Array.from({ length: 4 }, (_, i) => ({ id: 'ses-' + i, user_id: 'x', status: 'complete', stripe_session_id: 'PRO:' + i, created_at: now() })); t.applications = applications(); } },      // the person of the approved picture
  sides: { name: 'Pro, jobs near and remote', apply: true, day: true, sides: true, who: { ...PEOPLE.pro, id: id('07'), search: SEARCH, resumes: shelf(unclear(PEOPLE.pro.resumes[0])).map((r, i) => ({ ...r, id: r.id.slice(0, -5) + (70000 + i) })) }, seed: (t) => { t.resumego_sessions = Array.from({ length: 4 }, (_, i) => ({ id: 'ses-' + i, user_id: 'x', status: 'complete', stripe_session_id: 'PRO:' + i, created_at: now() })); t.applications = applications(); } },      // All, Near you and Remote are there only for a search with both
  go: { name: 'Pro, tailoring helps, Apply runs through to Sent', apply: true, plain: true, who: { ...PEOPLE.pro, id: id('05'), resumes: own('5', PEOPLE.pro.resumes.slice(0, 1).map(unclear)) }, seed: (t) => { t.resumego_sessions = Array.from({ length: 4 }, (_, i) => ({ id: 'ses-' + i, user_id: 'x', status: 'complete', stripe_session_id: 'PRO:' + i, created_at: now() })); t.applications = some(4); } },
  pro: { ...FOUR.pro, name: 'Pro, many applications, Autopilot on' }, new: FOUR.new, pack: FOUR.pack, none: FOUR.none
};
// how wide each letter of Helvetica and Helvetica-Bold is, from the space to the tilde, in thousandths
const WIDE = ['278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584', '278 333 474 556 556 889 722 238 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 333 333 584 584 584 611 975 722 722 722 722 667 611 778 722 278 556 722 611 833 722 778 667 778 722 667 611 722 667 944 667 667 611 333 278 333 584 556 333 556 611 556 611 556 333 611 611 278 278 556 278 889 611 611 611 611 389 556 333 611 556 778 556 556 500 389 280 389 584'].map((t) => t.split(' ').map(Number));
/** one page with the words of this very resume, so the picture on Resumes is of the same person as the page. It looks like a resume of ours: name and job title in the middle, ruled headings, the page
    filled to its edges. The measures are the ones of the page's own drawing (.svr-sheet), so the words and the file lie on each other; letters get smaller until everything fits on the page */
export function paper(text) {
  const X = 45.9, IN = 612 - 2 * X, plain = (t) => t.replace(/[\u2018\u2019]/g, "'").replace(/[^\x20-\x7e]/g, '-'), wide = (t, z, b) => [...t].reduce((n, c) => n + WIDE[b ? 1 : 0][c.charCodeAt(0) - 32], 0) * z / 1000;
  const lines = String(text || '').split('\n').map((l) => l.trim()).filter(Boolean); let out = [];
  for (const z of [14.38, 13.7, 13, 12.35, 11.7, 11, 10.4, 9.6, 8.8]) {
    const L = z * 1.42; let y = 42.8, top = true, after = false; out = [];
    const put = (t, x, size, b, h, dark = '0.106') => { out.push(`${dark} g BT /${b ? 'B' : 'R'} ${size.toFixed(2)} Tf ${x.toFixed(2)} ${(792 - y - h / 2 - size * .345).toFixed(2)} Td (${t.replace(/[\\()]/g, '\\$&')}) Tj ET`); y += h; };
    const wrap = (t, b, x = X, first = x) => { let l = '', at = first; for (const w of t.match(/ ?[^ -]*-+| ?[^ -]+/g)) { if (l && at + wide(l + w, z, b) > X + IN) { put(l, at, z, b, L); at = x; l = w.trim(); } else l += l ? w : w.trim(); } if (l) put(l, at, z, b, L); }, mid = (t, size, b, h, dark) => put(t, Math.max(X, (612 - wide(t, size, b)) / 2), size, b, h, dark);
    lines.forEach((raw, i) => {
      const t = plain(raw.replace(/\*\*/g, '')), caps = t === t.toUpperCase() && /[A-Z]{3}/.test(t), bullet = /^[-*]\s+(.*)$/.exec(t), head = i && caps && t.length < 60 && !/[|@]/.test(t);
      if (!i) return mid(t, z * 2.298, true, z * 2.298 * 1.2);
      if (top && !head && !bullet && i < 5 && /@|\||\d{3}/.test(t)) return mid(t, z, caps, L, caps ? '0.106' : '0.267');
      if (i === 1 && !head && !bullet && t.length < 60 && !/[.!?:]$/.test(t)) { y += z * .255; return mid(t, z, true, L); }
      if (head) { y += z * 1.106; put(t, X, z, true, L); out.push(`0.2 G ${(z * .106).toFixed(2)} w ${X} ${(792 - y - z * .053).toFixed(2)} m ${612 - X} ${(792 - y - z * .053).toFixed(2)} l S`); y += z * .616; top = false; after = true; return; }
      if (top) y += z * 1.02; top = false;
      if (bullet) { const y0 = y; put('\x95', X + z * .426, z, false, L); y = y0; wrap(bullet[1], false, X + z * 1.106, X + z * 1.054); } else { const post = /^\*\*[^*]+\*\*$/.test(raw); if (post && !after) y += z * .596; wrap(t, post); }
      after = false;
    });
    if (y <= 792 - 42.8) break;
  }
  const body = out.join('\n'), font = (n) => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`, parts = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /R 5 0 R /B 6 0 R >> >> >>', `<< /Length ${body.length} >>\nstream\n${body}\nendstream`, font('Helvetica'), font('Helvetica-Bold')];
  let s = '%PDF-1.4\n'; const at_ = parts.map((p, i) => { const n = s.length; s += `${i + 1} 0 obj\n${p}\nendobj\n`; return n; }), x = s.length; return Buffer.from(s + `xref\n0 7\n0000000000 65535 f \n${at_.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer << /Size 7 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`, 'latin1');
}
let d = null;
/** one of FIVE by its short name. o: { port, seen: false for the first visit ever on this browser, slow: ms our servers take, seed(tables) } */
export async function person(name, o = {}) {
  const p = FIVE[name], jobs = invented(24); if (!d) { d = await database({ stillOpen: async () => 'open' }); await d.on(true); await d.rpc('job_feed_put', { p: jobs }); await d.rpc('job_feed_loaded', {}); }
  await d.person(p.who); await d.sql('delete from job_feed_prefs where user_id = $1', [p.who.id]); await d.sql('delete from job_feed_days where user_id = $1', [p.who.id]); if (p.who.search) await d.ask(p.who.id, { action: 'save', prefs: p.who.search });
  const t = tables(p.who); t.columns = true; t.user.app_metadata = { job_feed: true, ...(p.apply ? { apply: true } : {}) }; t.t.resumego_sessions = []; if (p.seed) p.seed(t.t); if (o.seed) o.seed(t.t);
  for (const k of ['applications', 'resumego_sessions', 'resumego_packs']) (t.t[k] || []).forEach((r) => { r.user_id = p.who.id; if (k === 'applications') r.resume_id = null; });
  let stub = null; if (p.apply) { stub = applyStub({ me: structuredClone(p.day ? ANSWERED : ME), ...(p.plain ? { kinds: ['plain'] } : {}) }); if (p.plain) stub.consent = { ...YES }; else if (p.day) { autopilotStub(stub, { state: 'running', live: true, fits: 14, sendable: 7, log: masterDay(), today: { sent: 2, skipped: 1, waiting: 1, yours: 1 }, rules: { shifts: [] } }); RUNNING(stub, ANSWERED.profile); } else { autopilotStub(stub, { state: 'running', cards: 2, today: { sent: 1, skipped: 2, waiting: 1, yours: 2 } }); RUNS(stub); } stub.pdf = paper(p.who.resumes[0].tailored_resume_text); }
  const live = asLive(jobs, { pct: true, steady: true }), feed = async (b) => live(await d.ask(p.who.id, b), b), late = (f) => async (...a) => { if (o.slow) await new Promise((ok) => setTimeout(ok, o.slow)); return f(...a); }, tag = o.seen === false ? '' : `<script>try { localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'invented', user: { id: '${p.who.id}', app_metadata: ${JSON.stringify(t.user.app_metadata)} } })); localStorage.setItem('atsJobFeed', '${p.who.id}'); ${p.apply && !p.plain ? `if (!localStorage.getItem('atsAutopilot')) localStorage.setItem('atsAutopilot', '${p.who.id}|running');` : ''} } catch (e) {}</script>`;
  const w = await world({ ...t, port: o.port, pdf: (r) => paper(r.tailored_resume_text), inject: (o.head || '') + tag + `<script>window.ATSPaperBase = "/assets/vendor/pdfjs-3.11.174/";Object.defineProperty(window, "ATS_APPLY", { value: "/__apply" })</script>`, apply: late((...a) => (stub ? stub.answer(...a) : { status: 403, body: { ok: false } })), feed: late(p.day ? (p.sides ? sidesFeed : approvedFeed)(feed, p.who.resumes[0].id) : feed) });
  if (p.day) w.api = apiStub().answer;
  return Object.assign(w, { stub, who: p.who, title: p.name, db: d });
}
export const shut = async () => { if (d) await d.close(); d = null; };
