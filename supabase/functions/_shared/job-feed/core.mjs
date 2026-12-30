// core.mjs (12-30): what the "Jobs for you" tab may ask, and what it gets. The same file runs in the Supabase function and in the local preview.
//   answer(ctx, user_id, body) -> { status, body }      ctx: { rpc(name, args), check(posting, resume), stillOpen(url, title), clock() }
// LIMITS LIVE HERE AND IN THE DATABASE, never on the page: a free person gets their few jobs of the day in full and, for the rest, one true number.
// The employer's text is never sent to be shown: the page gets our short facts, our own list of what it asks for and the link to the posting.
import { families } from './family.mjs';
export const POOL = 60, RESUMES = 5, WORK_MS = 900, ENGINE = '1230c', CHECKED_FOR = 6 * 3600000;   // ENGINE: change it when assets/posting-match.js counts differently

const MILES = [10, 25, 50, 100], bad = (why, status = 400) => ({ status, body: { ok: false, why } });
const good = (body) => ({ status: 200, body: { ok: true, ...body } });
const uuid = (v) => typeof v === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);

/** The same count as the match in My jobs (assets/job-match.js): "form" lines (shifts, lifting) and "or" twins are not counted. */
export function result(check, needs, resume) {
  const r = check(needs, resume), all = r.skills.concat(r.conds.filter((c) => !c.form)).filter((s) => !s.or), of = (v) => all.filter((s) => s.status === v).map((s) => s.label);
  return { have: of('have'), near: of('near'), miss: of('miss'), total: all.length };
}
function asks(check, needs) { const r = check(needs, ''); return r.skills.map((s) => s.label).concat(r.conds.filter((c) => !c.form).map((c) => c.label)); }

const best = (list) => list.slice().sort((a, b) => b.have / (b.total || 1) - a.have / (a.total || 1))[0];   // the newest resume wins a tie
const row = (j, score, extra) => ({ id: j.id, title: j.title, company: j.company, place: j.city ? j.city + ', ' + j.state : j.state && !j.remote ? j.state : '', remote: j.remote, pay_min: j.pay_min, pay_max: j.pay_max, pay_unit: j.pay_unit, posted: j.posted,
  have: score && score.total ? score.have : null, total: score ? score.total : null, ...extra });

export async function answer(ctx, user, body) {
  const { rpc } = ctx, act = body && body.action;
  const who = await rpc('job_feed_person', { p_user: user, p_resumes: act === 'list' || act === 'job' ? RESUMES : 0 });
  if (!who.on) return act === 'status' ? good({ on: false }) : bad('off', 403);
  const resumes = who.resumes;

  async function scores(jobs) {     // every job against every resume, remembered; stops when the time for one request is used up
    const old = resumes.length ? await rpc('job_feed_scores_get', { p_user: user, p_ids: jobs.map((j) => j.id) }) : [], known = new Map(old.map((s) => [s.job + ':' + s.resume, s])), fresh = [], end = ctx.clock() + WORK_MS;
    const of = new Map(); let left = 0;
    for (const j of jobs) {
      const mine = [];
      for (const r of resumes) {
        const stamp = ENGINE + j.mark + r.stamp; let s = known.get(j.id + ':' + r.id);
        if (!s || s.stamp !== stamp) { if (ctx.clock() > end && fresh.length) break; const c = result(ctx.check, j.needs, r.text); s = { job: j.id, resume: r.id, stamp, have: c.have.length, total: c.total }; fresh.push(s); }
        mine.push(s);
      }
      if (mine.length < resumes.length) left++; else if (mine.length) of.set(j.id, best(mine));
    }
    if (fresh.length) await rpc('job_feed_scores_put', { p_user: user, p: fresh });
    return { of, left };
  }

  if (act === 'status') return good({ on: true, pro: who.pro });

  if (act === 'places') return good({ places: typeof body.q === 'string' ? await rpc('job_feed_places_like', { q: body.q.slice(0, 80) }) : [] });

  if (act === 'save') {
    const p = body.prefs || {}, title = typeof p.title === 'string' ? p.title.replace(/\s+/g, ' ').trim() : '', place = typeof p.place === 'string' ? p.place.trim().slice(0, 80) : '';
    if (title.length < 2 || title.length > 120 || !/[\p{L}\p{N}]/u.test(title)) return bad('title');
    const remote = ['no', 'also', 'only'].includes(p.remote) ? p.remote : 'also', spot = place ? await rpc('job_feed_place', { q: place }) : null;
    if (!spot && remote !== 'only') return bad('place');
    const pay = p.pay === null || p.pay === undefined || p.pay === '' ? null : Number(p.pay);
    if (pay !== null && !(pay > 0 && pay < 10000000)) return bad('pay');
    await rpc('job_feed_save_prefs', { p_user: user, p: { title, families: families(title), place: spot ? (/^\d/.test(spot.name) ? spot.name : spot.name + ', ' + spot.state) : '', lat: spot && spot.lat, lon: spot && spot.lon, state: spot ? spot.state : '',
      miles: MILES.includes(+p.miles) ? +p.miles : 25, pay, pay_unit: p.pay_unit === 'hour' ? 'hour' : 'year', remote } });
    return good({});
  }

  if (act === 'list') {
    if (!who.prefs) return good({ need: 'search', start: who.start, pro: who.pro });
    const pool = await rpc('job_feed_pool', { p_user: user, p_max: POOL }), s = await scores(pool.jobs);
    if (s.left) return good({ checking: s.left });                       // the page asks again; nothing is shown half-checked
    const base = { prefs: who.prefs, pro: who.pro, total: pool.total, resumes: resumes.map((r) => r.id), loaded_at: who.loaded_at };
    if (who.pro) return good({ ...base, jobs: pool.jobs.map((j) => row(j, s.of.get(j.id))), more: pool.total - pool.jobs.length });
    // free: the best matched of the newest jobs, picked once a day
    const rank = (j) => { const m = s.of.get(j.id); return m && m.total >= 3 ? m.have / m.total : m && m.total ? 0 : -1; };
    const order = pool.jobs.map((j, i) => [j.id, rank(j), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map((x) => x[0]);
    const ids = await rpc('job_feed_take', { p_user: user, p_best: order, p_cap: who.free_per_day }), today = await rpc('job_feed_jobs_by_id', { p_user: user, p_ids: ids }), theirs = await scores(today);
    return good({ ...base, jobs: today.map((j) => row(j, theirs.of.get(j.id), j.fits ? {} : { other: true })), more: pool.total - today.filter((j) => j.fits).length, free: who.free_per_day });
  }

  if (act === 'job' || act === 'check' || act === 'needs') {
    const id = Number(body.id); if (!Number.isSafeInteger(id)) return bad('job');
    if (!who.pro && !(await rpc('job_feed_today', { p_user: user })).includes(id)) return bad('limit', 403);
    const j = await rpc('job_feed_job', { p_id: id }); if (!j) return bad('gone', 404);
    // needs: for the match in My jobs, so its count is the same. lines: for the Tailor order. Asked for only when the person presses a button.
    if (act === 'needs') return good({ needs: j.needs, lines: [j.title + ' at ' + j.company, j.lines || j.needs].filter(Boolean).join('\n\n') });
    if (act === 'check') {                                                // one other resume, picked by hand
      if (!uuid(body.resume)) return bad('resume');
      const r = await rpc('job_feed_resume', { p_user: user, p_id: body.resume }); if (!r) return bad('resume', 404);
      return good({ match: { resume: r.id, ...result(ctx.check, j.needs, r.text) } });
    }
    // is it still open? The employer's page is asked once, then the answer is good for 6 hours, for everybody
    let state = j.closed_at ? 'closed' : 'open';
    if (!j.closed_at && !(j.checked_at && Date.now() - Date.parse(j.checked_at) < CHECKED_FOR)) { state = await ctx.stillOpen(j.url, j.title); if (state !== 'unknown') await rpc('job_feed_seen', { p_id: id, p_open: state === 'open' }); }
    const matches = resumes.map((r) => ({ resume: r.id, ...result(ctx.check, j.needs, r.text) })), top = best(matches.map((m) => ({ resume: m.resume, have: m.have.length, total: m.total })));
    return good({ job: { ...row(j, null), url: j.url, system: j.system, state }, matches, best: top ? top.resume : null, asks: matches.length ? undefined : asks(ctx.check, j.needs) });
  }
  return bad('action');
}
