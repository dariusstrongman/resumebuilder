// looks.mjs (12-30): the Jobs page with invented people and jobs on this computer, for the preview (scripts/jobs-preview.sh), the pictures and the test.
// The live job server sends a few facts more than the copy of its code in this repo (how far, hours, shift, the match number, the posting under its own
// name). asLive() adds them to an answer from the invented jobs, so the page is seen with the shape it really gets.
import { world } from '../dashboard_world.mjs';
import { readFileSync } from 'node:fs';
import { at, database } from './local.mjs';
import { madeUp } from './apply_world.mjs';
import { applyStub } from './apply_stub.mjs';
import { PEOPLE, tables } from './people.mjs';
const rad = (x) => x * Math.PI / 180, HOME = [32.79, -96.77], far = (j) => (j.lat == null || j.remote ? null : 3959 * Math.acos(Math.min(1, Math.sin(rad(HOME[0])) * Math.sin(rad(j.lat)) + Math.cos(rad(HOME[0])) * Math.cos(rad(j.lat)) * Math.cos(rad(j.lon - HOME[1])))));
/** jobs: the invented rows. o.pct: the match number too */
export const asLive = (jobs, o = {}) => { const by = new Map(jobs.map((j) => [j.id, j])), pct = (x, h) => { if (o.pct && x.total) x.pct = Math.round(100 * h / x.total); };
  return (a, body) => { const b = a.body; if (!b || !b.ok) return a; const more = (x) => { const j = by.get(x.id); if (j) x.miles = far(j); return j; };
    (b.jobs || []).forEach((x) => { more(x); if (x.have != null) pct(x, x.have); }); (b.matches || []).concat(b.match || []).forEach((m) => pct(m, m.have.length));
    if (b.job) { const j = more(b.job); if (j) { b.job.kind = j.kind || null; b.job.shift = j.shift || null; } } if (body.action === 'needs') b.posting = b.lines; return a; }; };
const SHIFTS = ['Days, some weekends', 'Evenings', null, 'Weekends', 'Mornings'];
export const invented = (many) => madeUp(many).map((j, i) => ({ ...j, posted: i % 7 === 5 ? null : j.posted, kind: i % 5 === 3 ? null : j.kind, shift: SHIFTS[i % 5] }));
let d = null, now = '';
/** o: { plan: 'pro' | 'pack' | 'none', apply, many, port, search, resumes, seed(tables), feed(body, ask) } */
export async function look(o = {}) {
  const { plan = 'pro', many = 24 } = o, jobs = invented(many); if (!d) { d = await database({ stillOpen: async (u) => (d.shut === u ? 'closed' : 'open') }); await d.on(true); }
  if (now !== many + '') { await d.sql('delete from job_feed_jobs'); for (let i = 0; i < jobs.length; i += 100) await d.rpc('job_feed_put', { p: jobs.slice(i, i + 100) }); await d.rpc('job_feed_loaded', {}); now = many + ''; }
  const who = plan === 'pro' ? 'pro' : 'free', p = { ...PEOPLE[who], ...(o.resumes ? { resumes: o.resumes } : {}) }; await d.person(p); await d.sql('delete from job_feed_prefs where user_id = $1', [p.id]); await d.sql('delete from job_feed_days where user_id = $1', [p.id]); if (o.search !== null) await d.ask(p.id, { action: 'save', prefs: { ...p.search, ...o.search } });
  const t = tables(p); t.user.app_metadata = { job_feed: true, ...(o.apply ? { apply: true } : {}) }; t.t.resumego_sessions = plan === 'pro' ? Array.from({ length: 4 }, (_, i) => ({ id: 'ses-' + i, user_id: p.id, status: 'complete', stripe_session_id: 'PRO:' + i, created_at: new Date().toISOString() })) : [];
  if (plan === 'pack') t.t.resumego_packs = [{ id: 'p-1', user_id: p.id, code: 'PACK-TEST-0000', uses_remaining: 7, uses_total: 10, created_at: new Date().toISOString() }]; if (o.seed) o.seed(t);
  const live = asLive(jobs, { pct: true }), ask = async (b) => live(await d.ask(p.id, b), b), stub = o.apply ? applyStub({ quick: true, me: { profile: {}, facts: { setup: 2 }, yes: null, approved: 4e12 } }) : null; if (stub) stub.pdf = readFileSync(at('tests/papers/one-page.pdf'));
  const w = await world({ ...t, port: o.port, inject: stub ? '<script>Object.defineProperty(window, "ATS_APPLY", { value: "/__apply" });window.ATSPaperBase = "/assets/vendor/pdfjs-3.11.174/"</script>' + (o.inject || '') : o.inject || '', apply: stub ? (...a) => stub.answer(...a) : undefined, feed: o.feed ? (b) => o.feed(b, ask) : ask });
  return Object.assign(w, { page: w.url + '/account.html#feed', me: p, db: d, jobs });
}
export const shut = async () => { if (d) await d.close(); d = null; now = ''; };
