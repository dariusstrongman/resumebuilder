// dash_people.mjs (12-30): the whole dashboard as four invented people, on this computer only: someone new, someone without a plan, a ten-pack, and Pro with applying and Autopilot on.
// Used by scripts/dashboard_all.sh (click through them), scripts/dash_all_walk.mjs (pictures) and scripts/test-dash-all.mjs. Nothing is bought, opened or sent.
import { readFileSync } from 'node:fs';
import { world, sessions, job } from './dashboard_world.mjs';
import { at, database } from './job_feed/local.mjs';
import { applyStub } from './job_feed/apply_stub.mjs';
import { autopilotStub } from './job_feed/autopilot_stub.mjs';
import { asLive, invented } from './job_feed/looks.mjs';
import { PEOPLE, tables } from './job_feed/people.mjs';
import { some, RUNS, ME } from './applications_preview.mjs';
import { cv } from './resumes_states.mjs';
const id = (n) => '00000000-0000-4000-8000-0000000001' + n, now = () => new Date().toISOString(), own = (n, l) => l.map((r, i) => ({ ...r, id: id(n + i) }));
const base = PEOPLE.free, letter = (i) => cv(i).cover_letter_text;
export const FOUR = {
  new: { name: 'New, nothing yet', who: { ...PEOPLE.new, id: id('01') } },
  none: { name: 'No plan', who: { ...base, id: id('02'), resumes: own('2', base.resumes) }, seed: (t) => { t.applications = [job(1), job(2, { status: 'saved', applied_at: null })]; } },
  pack: { name: 'Ten-pack, 7 left', who: { ...base, id: id('03'), resumes: own('3', PEOPLE.pro.resumes) }, seed: (t) => { t.resumego_packs = [{ id: 'p-1', user_id: 'x', code: 'PACK-TEST-0000', uses_remaining: 7, uses_total: 10, created_at: now() }]; t.resumego_sessions = sessions(3); t.applications = some(4); } },
  pro: { name: 'Pro, applying and Autopilot on', apply: true, who: { ...PEOPLE.pro, id: id('04'), resumes: own('4', PEOPLE.pro.resumes.concat({ ...PEOPLE.pro.resumes[0], title: 'Store Manager, Northgate Home', target_role: 'Store Manager', target_company: 'Northgate Home', cover_letter_text: letter(0), created_at: now() })).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)) }, seed: (t) => { t.resumego_sessions = Array.from({ length: 4 }, (_, i) => ({ id: 'ses-' + i, user_id: 'x', status: 'complete', stripe_session_id: 'PRO:' + i, created_at: now() })); t.applications = some(20); } }
};
let d = null;
/** one of FOUR by its short name. o: { port, seen: false for the first visit ever on this browser, slow: ms our servers take, seed(tables) } */
export async function person(name, o = {}) {
  const p = FOUR[name], jobs = invented(24); if (!d) { d = await database({ stillOpen: async () => 'open' }); await d.on(true); await d.rpc('job_feed_put', { p: jobs }); await d.rpc('job_feed_loaded', {}); }
  await d.person(p.who); await d.sql('delete from job_feed_prefs where user_id = $1', [p.who.id]); await d.sql('delete from job_feed_days where user_id = $1', [p.who.id]); if (p.who.search) await d.ask(p.who.id, { action: 'save', prefs: p.who.search });
  const t = tables(p.who); t.columns = true; t.user.app_metadata = { job_feed: true, ...(p.apply ? { apply: true } : {}) }; t.t.resumego_sessions = []; if (p.seed) p.seed(t.t); if (o.seed) o.seed(t.t);
  for (const k of ['applications', 'resumego_sessions', 'resumego_packs']) (t.t[k] || []).forEach((r) => { r.user_id = p.who.id; if (k === 'applications') r.resume_id = null; });
  let stub = null; if (p.apply) { stub = applyStub({ me: structuredClone(ME) }); autopilotStub(stub, { state: 'running', cards: 2, today: { sent: 1, skipped: 2, waiting: 1, yours: 2 } }); RUNS(stub); stub.pdf = readFileSync(at('tests/papers/one-page.pdf')); }
  const live = asLive(jobs, { pct: true }), late = (f) => async (...a) => { if (o.slow) await new Promise((ok) => setTimeout(ok, o.slow)); return f(...a); }, tag = o.seen === false ? '' : `<script>try { localStorage.setItem('sb-jjiizicwjldusuteffnb-auth-token', JSON.stringify({ access_token: 'invented', user: { id: '${p.who.id}', app_metadata: ${JSON.stringify(t.user.app_metadata)} } })); localStorage.setItem('atsJobFeed', '${p.who.id}'); ${p.apply ? `if (!localStorage.getItem('atsAutopilot')) localStorage.setItem('atsAutopilot', '${p.who.id}|running');` : ''} } catch (e) {}</script>`;
  const w = await world({ ...t, port: o.port, inject: (o.head || '') + tag + `<script>window.ATSPaperBase = "/assets/vendor/pdfjs-3.11.174/";Object.defineProperty(window, "ATS_APPLY", { value: "/__apply" })</script>`, apply: late((...a) => (stub ? stub.answer(...a) : { status: 403, body: { ok: false } })), feed: late(async (b) => live(await d.ask(p.who.id, b), b)) });
  return Object.assign(w, { stub, who: p.who, title: p.name });
}
export const shut = async () => { if (d) await d.close(); d = null; };
