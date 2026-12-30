// inside.mjs (12-30): the search that our own Autopilot asks, on this server only. The door is a second local socket (server.mjs, INSIDE=<path>); without that line there is no door.
//   POST /search {person, search: {title, place, miles, remote, pay, pay_unit}, resume, rules: {systems, exact, max_age_days, not_companies, pay_must_be_known}, applied: [{url, company, title}], page}
// The answer comes from core.mjs, the same file, order and number as the page. The search stands in the database only inside one transaction that is always taken back; nothing is kept or logged.
import { createHash, randomUUID } from 'node:crypto';
import { answer } from '../../supabase/functions/_shared/job-feed/core.mjs';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs';
export const PAGE = 100, HOUR = 120, AT_ONCE = 2, BYTES = 1000000, TOP = 20;
const text = (v, n) => (typeof v === 'string' ? v.replace(/\0/g, '').slice(0, n) : ''), plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o), REMOTE = ['no', 'also', 'only'];

/** Reads what was asked. A rule we do not know, or one in the wrong form, is refused and never skipped: a skipped rule would let a job through that the person ruled out. */
export function read(b) {
  const no = (why) => ({ why }); if (!plain(b)) return no('body'); const { search: s, rules: r = {}, applied: a = [], page = 0 } = b;
  if (typeof b.person !== 'string' || b.person.length < 8 || b.person.length > 200) return no('person');
  if (!plain(s) || text(s.title, 200).trim().length < 2) return no('title');
  if (!REMOTE.includes(s.remote) || (s.remote !== 'only' && !text(s.place, 80).trim()) || (s.remote !== 'only' && ![10, 25, 50, 100].includes(s.miles))) return no('place');
  if (s.pay != null && (typeof s.pay !== 'number' || !(s.pay > 0) || !['hour', 'year'].includes(s.pay_unit))) return no('pay');
  if (typeof b.resume !== 'string' || b.resume.trim().length < 50) return no('resume');
  const names = (v, n) => v === undefined || (Array.isArray(v) && v.length <= n && v.every((x) => typeof x === 'string' && x.trim())), yes = (v) => v === undefined || typeof v === 'boolean';
  if (!plain(r) || Object.keys(r).some((k) => !['systems', 'exact', 'max_age_days', 'not_companies', 'pay_must_be_known', 'min_match'].includes(k)) || (r.min_match !== undefined && r.min_match !== 0)      // every job says its pct: the caller compares
    || !names(r.systems, 30) || !names(r.not_companies, 500) || !yes(r.exact) || !yes(r.pay_must_be_known) || (r.max_age_days != null && !(Number.isInteger(r.max_age_days) && r.max_age_days >= 0 && r.max_age_days <= 365))) return no('rules');
  const firms = (r.not_companies || []).map((x) => firm(x.slice(0, 200))); if (firms.some((x) => !x)) return no('rules');
  if (!Array.isArray(a) || a.length > 5000 || !a.every(plain)) return no('applied'); if (!Number.isInteger(page) || page < 0 || page > 1000) return no('page');
  return { search: { title: text(s.title, 200), place: text(s.place, 80), miles: s.miles, remote: s.remote, pay: s.pay ?? null, pay_unit: s.pay_unit }, resume: [...text(b.resume, 100000)].slice(0, 50000).join(''), page,
    applied: a.map((x) => ({ source_url: text(x.url, 1500), company: text(x.company, 300), role: text(x.title, 300), status: 'applied' })),
    rules: { systems: r.systems ? r.systems.map((x) => x.trim().toLowerCase()) : null, exact: r.exact !== false, days: r.max_age_days ?? null, firms, pay: r.pay_must_be_known === true } };
}

/** call: one line to the database that is inside a transaction. The person is a made-up number that lives as long as that transaction. */
export async function search(q, { call, check, clock, turn, breathe }) {
  const user = randomUUID(), known = new Map(), end = clock() + TOP * 1000, resumes = [{ id: user, text: q.resume, stamp: createHash('md5').update(q.resume).digest('hex') }];
  const rpc = async (name, args) => {
    if (name === 'job_feed_person') return { ...(await call('job_feed_who', { p_user: user })), pro: true, start: null, resumes: args.p_resumes ? resumes : [] };
    if (name === 'job_feed_applications') return q.applied;
    if (name === 'job_feed_pool') { const p = await call('job_feed_pool_ruled', { ...args, p: q.rules }); for (const j of p.jobs) known.set(j.id, j); return p; }
    if (!['job_feed_place', 'job_feed_places_like', 'job_feed_save_prefs', 'job_feed_find_again', 'job_feed_applied', 'job_feed_lately', 'job_feed_scores_get', 'job_feed_scores_put'].includes(name)) throw Object.assign(new Error(name), { code: 'not-allowed' });
    return call(name, args);
  }, ctx = { rpc, check, clock, turn, breathe, page: PAGE, stillOpen: async () => 'unknown' };
  const kept = await answer(ctx, user, { action: 'save', prefs: q.search }); if (!kept.body.ok) return { status: kept.status === 403 ? 503 : kept.status, body: { ok: false, why: kept.status === 403 ? 'busy' : kept.body.why } };
  for (;;) {
    const { status, body } = await answer(ctx, user, { action: 'list', page: q.page }); if (!body.ok) return { status, body: { ok: false, why: body.why } };
    if (body.checking) { if (clock() > end) return { status: 503, body: { ok: false, why: 'busy' } }; continue; }
    return { status: 200, body: { ok: true, page: body.page, total: body.total, more: body.more, counts: body.counts, place: body.prefs.place, note: body.note, loaded_at: body.loaded_at,
      jobs: body.jobs.map((j) => ({ id: j.id, url: j.url, title: j.title, company: j.company, place: j.place, remote: j.remote, miles: j.miles ?? null, pay_min: j.pay_min, pay_max: j.pay_max, pay_unit: j.pay_unit, kind: j.kind, shift: j.shift, posted: j.posted, system: known.get(j.id)?.system || '', step: known.get(j.id)?.step ?? null,      // 1: the typed job, inside the chosen miles
        pct: j.pct, have: j.have, total: j.total, level: j.level })) } };
  }
}

/** So many asks an hour for each person, two at once over all. The key is only counted, as a hash, and forgotten after the hour. */
export function gate({ now = Date.now, hour = HOUR, atOnce = AT_ONCE } = {}) {
  const asked = new Map(); let busy = 0;
  return { in(person) { const k = createHash('sha256').update(person).digest('base64'), t = now(); for (const [x, v] of asked) if (t - v.t >= 3600000) asked.delete(x); let v = asked.get(k); if (!v) asked.set(k, v = { t, n: 0 });
    if (v.n >= hour) return { wait: Math.ceil((v.t + 3600000 - t) / 1000) }; if (busy >= atOnce) return { wait: 2 }; v.n++; busy++; return { out: () => { busy--; } }; } };
}
