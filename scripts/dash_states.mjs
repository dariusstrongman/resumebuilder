// dash_states.mjs (12-30): the dashboard in every state a person can be in, with invented people. Used by scripts/dash_preview.mjs (click through them) and scripts/dash_pictures.mjs.
import { applyStub } from './job_feed/apply_stub.mjs';
import { resume, manyJobs, sessions, PACK } from './dashboard_world.mjs';
const day = 864e5, at = (n) => new Date(Date.now() + n * day).toISOString();
const sub = (more = {}) => ({ subscriptions: [{ id: 's-1', user_id: 'u-1', plan: 'pro_monthly', status: 'active', current_period_start: at(-10), current_period_end: at(20), cancel_at_period_end: false, created_at: at(-40), ...more }] });
const who = (name, role = 'Operations Manager') => ({ profiles: [{ id: 'u-1', display_name: name, target_role: role }] });
const used = (n) => ({ resumego_sessions: sessions(n) });
const cvs = (n) => ({ resumes: Array.from({ length: n }, (_, i) => resume(i)) });
// the job server's answers, invented: one search, no jobs in it
const applies = () => { const stub = applyStub(); return (...a) => stub.answer(...a); };
const HERE = '<script>Object.defineProperty(window, "ATS_APPLY", { value: "/__apply" })</script>';   // the stand-in for our apply server, never the real one
function feedOf(first) {
  let prefs = first; const say = (b) => ({ status: 200, body: { ok: true, ...b } });
  return (q) => { if (q.action === 'status') return say({ on: true, pro: true }); if (q.action === 'save') { prefs = q.prefs; return say({}); } if (q.action === 'forget') { prefs = null; return say({}); } if (q.action === 'places') return say({ places: [] });
    if (q.action === 'list') return prefs ? say({ prefs, pro: true, total: 0, jobs: [], resumes: [], loaded_at: new Date().toISOString() }) : say({ need: 'search', start: {}, pro: true }); return say({}); };
}
const LONG = 'Maximiliana-Theodora Featherstonehaugh-W';
export const STATES = {
  'free-new': { name: 'Free, brand new', t: { ...who('Riley', null) } },
  'free-pack': { name: 'Free with a 10-pack', t: { ...who('Riley'), ...PACK } },
  'free-one': { name: 'Bought one resume', t: { ...who('Riley'), ...used(1) } },
  'pack-low': { name: '10-pack, 1 left', t: { ...who('Riley'), ...used(9), resumego_packs: PACK.resumego_packs.map((p) => ({ ...p, uses_remaining: 1 })) } },
  'pro-fresh': { name: 'Pro monthly, just started', t: { ...who('Riley'), ...sub({ current_period_start: at(-.02), current_period_end: at(30), created_at: at(-.02) }) } },
  'pro-busy': { name: 'Pro, many jobs', t: { ...who('Riley'), ...sub(), ...used(19), ...cvs(8), applications: manyJobs(46), ...PACK } },
  'pro-limit': { name: 'Pro, 2 left', t: { ...who('Riley'), ...sub(), ...used(48), ...cvs(6), applications: manyJobs(9) } },
  'pro-out': { name: 'Pro, all 50 used', t: { ...who('Riley'), ...sub(), ...used(50), ...cvs(6), applications: manyJobs(9) } },
  'pro-yearly': { name: 'Pro yearly', t: { ...who('Riley'), ...sub({ plan: 'pro_yearly', current_period_start: at(-100), current_period_end: at(265) }), ...used(6), ...cvs(3), applications: manyJobs(4) } },
  'pro-cancelled': { name: 'Pro cancelled, still running', t: { ...who('Riley'), ...sub({ cancel_at_period_end: true }), ...used(12), ...cvs(4), applications: manyJobs(5) } },
  'pay-failed': { name: 'Payment failed', t: { ...who('Riley'), ...sub({ status: 'past_due', current_period_start: at(-32), current_period_end: at(-2) }), ...cvs(4), applications: manyJobs(5) } },
  'long-names': { name: 'Very long names', user: { id: 'u-1', email: 'maximiliana.theodora.featherstonehaugh-wellington@a-very-long-company-name.example.com', user_metadata: {} }, t: { ...who(LONG, 'Senior Regional Director of Integrated Supply Chain Operations and Logistics'), ...sub(), ...used(7), ...PACK, resumes: [resume(0, { title: 'Senior Regional Director of Integrated Supply Chain Operations and Logistics, final version 7' }), resume(1)], applications: manyJobs(3).map((j) => ({ ...j, role: 'Senior Regional Director of Integrated Supply Chain Operations and Logistics (Bilingual Preferred)', company: 'Whitcombe, Ashgrove and Fennimore Family Department Stores of North Texas' })) } },
  'pro-no-resume': { name: 'Pro, no resume yet', t: { ...who('Riley'), ...sub(), applications: manyJobs(2).map((j) => ({ ...j, resume_id: null })) } },
  'chosen': { name: 'Chosen for Jobs for you', user: { id: 'u-1', email: 'riley@example.com', user_metadata: {}, app_metadata: { job_feed: true, apply: true } }, inject: HERE, apply: applies(), feed: feedOf({ title: 'Operations Manager', place: 'Dallas, TX', miles: 25, pay: 60000, pay_unit: 'year', remote: 'also' }), t: { ...who('Riley'), ...sub(), ...used(19), ...cvs(3), applications: manyJobs(6) } },
  'chosen-new': { name: 'Chosen, brand new', user: { id: 'u-1', email: 'riley@example.com', user_metadata: {}, app_metadata: { job_feed: true, apply: true } }, inject: HERE, apply: applies(), feed: feedOf(null), t: { ...who('Riley', null) } },
  'not-loaded': { name: 'The plan does not load', fail: (q) => q.table === 'subscriptions', t: { ...who('Riley') } }
};
