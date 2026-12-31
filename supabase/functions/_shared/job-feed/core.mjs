// core.mjs (12-30): what the "Jobs for you" tab may ask, and what it gets. The same file runs in the Supabase function and in the local preview.
//   answer(ctx, user_id, body) -> { status, body }      ctx: { rpc(name, args), check(posting, resume), stillOpen(url, title), clock() }
// LIMITS LIVE HERE AND IN THE DATABASE, never on the page: a free person gets their few jobs of the day in full and, for the rest, one true number.
// What is shown of the employer's text: a short excerpt when a job is opened (about.mjs, 900 characters at most) and always the link to the posting. The list has only our short facts. The full text goes out only for the Tailor order (needs), never to be shown.
import { closeness, find, levelTier, mix, nearness, typeOf } from './find.mjs';
import { like, titlesOf } from './say.mjs';
import { firm, spots } from './sources.mjs';
import { aboutOf } from './about.mjs';
import { factsOf } from './facts.mjs';
import { isMiles, readFilters, unlistedOf } from './filters.mjs';
import { levelFit, levelSays, levelsOf } from './level.mjs';
import { sameJob } from './same.mjs';
import { systemAt } from './open.mjs';
import { easy, lift } from './easy.mjs';
import { isPaper, judge, personOf, rung } from './hard.mjs';
/** What this server can do that the one before could not. The page shows a filter, the count and "Closest" only when it reads their names here. */
export const KNOWS = ['filters', 'count', 'near', 'nowhere', 'miles'];      // nowhere: a search without a city. miles: any whole number from 1 to 250
export const PAGE = 30, POOL = 400, RESUMES = 5, WORK_MS = 900, ENGINE = '1230i', CHECKED_FOR = 6 * 3600000;   // ENGINE: change it when assets/posting-match.js counts differently

const sought = (title, mine) => { const { families, types: _, ...rest } = find(title, { mine }); return { families, find: rest }; }, flat = (o) => JSON.stringify(o, Object.keys(o || {}).sort());
/** One plain line under the search: what was added, and how a slip was read. '' when there is nothing to say. */
export function told(looks, { total, near = 0, far = 0, same = null, rel = 0 }, miles) {
  const say = [], name = looks.titles.length > 2 || looks.broad ? '' : looks.say.join(' or ').replace(/\b(ai|it|hr|rn|lpn|cna|hvac|cdl|ux|ui|qa|ml|rbt|emt)\b/g, (x) => x.toUpperCase()), n = (x) => x.toLocaleString('en-US'), exact = looks.level && same !== null ? same : total - near - far - rel, more = total - far - exact, wide = far || near || rel || (looks.level && same !== null && same < 20);
  if (looks.fixed) say.push(`We read ${looks.fixed.map((x) => `"${x[0]}" as ${x[1].replace(/\b(ai|it|hr|rn|lpn|cna|hvac|cdl|ux|ui|qa|ml|rbt|emt)\b/g, (y) => y.toUpperCase())}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')}.`); if (looks.more) say.push(`We look for 6 kinds of work at a time. Left out: ${looks.more.join(', ')}.`); if (looks.broad && total) say.push(`We looked for ${looks.titles.slice(0, 4).join(', ')}.`);
  if (wide && total) { say.push(exact ? `${n(exact)} exact ${exact === 1 ? 'match' : 'matches'}.` : 'No exact match today.'); const add = []; if (more > 0) add.push(`${n(more)} similar ${name ? name + ' ' : ''}${more === 1 ? 'job' : 'jobs'}`); if (far) add.push(`${n(far)} more than ${miles} miles away`); if (add.length) say.push(`We added ${add.join(' and ')}.`); }
  return say.join(' ');
}
const bad = (why, status = 400) => ({ status, body: { ok: false, why } });
const firstOf = async (list, ask, ok = Boolean) => { for (const q of list.slice(0, 8)) { const x = await ask(q); if (x && ok(x)) return x; } return null; };
const good = (body) => ({ status: 200, body: { ok: true, ...body } });
const uuid = (v) => typeof v === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);

const EMPTY = /^(?:ai|cloud|software|technology|tooling|data|security|automation|collection|applicable certifications?|certifications?|it|systems|equipment)$/i;      // one bare word says nothing a person could show
const HEAD = /\b(cabling|wiring|welding|soldering|plumbing|carpentry|painting|roofing|bookkeeping|payroll|invoicing|phlebotomy|charting|dispatching|forklifts?|scheduling|machining|troubleshooting|drywall|landscaping|tutoring|recruiting|budgeting|forecasting)$/i;
/** What the posting asks for against one resume. Required counts whole, preferred less than half; "A, B or C" is one thing; years, school and licenses are judged in hard.mjs.
 *  "form" lines (shifts, lifting) are not counted. part and whole: the weighed sum. */
export function result(check, needs, resume, hard) {
  const r = check(needs, resume), low = String(resume || '').toLowerCase(), seen = new Map(), out = { have: [], near: [], miss: [], part: 0, whole: 0 };
  for (const s of r.skills.concat(r.conds.filter((c) => !c.form && c.kind === 'paper')).filter((c) => c.kind !== 'paper' || !isPaper(c.label, hard && hard.lic))) {
    if (EMPTY.test(s.label)) continue; const many = / or /.test(s.line) && s.kind !== 'paper', key = many ? s.line : s.label.toLowerCase(), h = HEAD.exec(s.label), status = s.status === 'miss' && h && s.label.includes(' ') && low.includes(h[1].toLowerCase()) ? 'near' : s.status || 'miss', old = seen.get(key);      // "structured cabling" beside "fiber and copper cabling": close, not the same
    const rank = { miss: 0, near: 1, have: 2 }; if (!old) seen.set(key, { status, label: many && status !== 'have' ? s.line.replace(/^[\s•-]+/, '') : s.label, pref: s.level === 'preferred' }); else if (many && rank[status] > rank[old.status]) Object.assign(old, { status, label: s.label });
  }
  for (const s of seen.values()) { const w = s.pref ? .4 : 1; out.whole += w; out.part += w * { have: 1, near: .5, miss: 0 }[s.status]; out[s.status].push(s.label); }
  return { ...out, total: seen.size };
}
const stampOf = (j, r) => ENGINE + j.mark + ((j.hard && Array.isArray(j.hard.lic) && j.hard.lic.join('+')) || '') + r.stamp;      // a license is counted in hard.mjs, so the count depends on it
/** judge, and one odd job never breaks the list. */
const number = (j, s, p) => { try { return judge(j, s, p); } catch { return { pct: null, gaps: [], unsure: [], facts: [] }; } };
/** The reasons in words (gaps, unsure, over) and the years, degree and license lines in the lists. Off (12-30): on new postings about 1 in 12 had one wrong line, so people see the number and the order only. */
export const REASONS = false;
/** One job, one resume, everything together: the number for the bar, the reasons and the lists. */
export function whole(check, job, r, person, reasons = REASONS) {
  const c = result(check, job.needs, r.text, job.hard), v = number(job, c, person), by = (s) => v.facts.filter((f) => f[0] === s).map((f) => f[1][0].toUpperCase() + f[1].slice(1));
  if (!reasons) return { have: c.have, near: c.near, miss: c.miss, total: c.total, pct: v.pct, gaps: [], unsure: [] };
  return { have: by('have').concat(c.have), near: by('near').concat(c.near), miss: by('miss').concat(c.miss), total: c.total + v.facts.length, pct: v.pct, gaps: v.gaps, unsure: v.unsure, over: v.over || undefined, low: v.low || undefined };
}
function asks(check, needs) { const r = check(needs, ''); return r.skills.map((s) => s.label).concat(r.conds.filter((c) => !c.form).map((c) => c.label)); }

const best = (list) => list.slice().sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0) || b.have / (b.total || 1) - a.have / (a.total || 1))[0];   // the newest resume wins a tie
/** A title as a person would write it: no store numbers, no shouting. Only for reading: matching, saving and applying use the original. */
export function readable(title) {
  let t = title.replace(/\s+/g, ' ').trim();
  t = t.replace(/^\s*(?:#?\d{3,}|[A-Z]{1,4}-?\d{3,})\s*[-–:|]?\s+(?=\p{L})/u, '').replace(/[\s,(–|-]*\b(?:store|location|branch|unit|site|req(?:uisition)?|job)?\s*(?:#|no\.?|id)?\s*:?\s*\d{4,}\)?\s*$/i, '').replace(/[\s,(–|-]*\bstore\s*#?\s*\d+\)?\s*$/i, '').replace(/[\s,(–|-]*#\s*\d+\)?\s*$/, '');
  const letters = t.replace(/[^\p{L}]/gu, '');
  if (letters.length > 5 && letters === letters.toUpperCase()) {
    const small = /^(and|or|of|the|for|to|in|at|a|an|with|on)$/i, state = /^(AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)$/, known = /^(RN|LPN|LVN|CNA|PRN|CDL|HVAC|IT|ICU|ER|PT|HR|CSR|II|III|IV|VP|QA|QC|FT|USA)$/;
    t = t.replace(/[\p{L}'’]+/gu, (w, at) => (known.test(w) || (state.test(w) && /,\s*$/.test(t.slice(0, at))) ? w : at && small.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase()));
  }
  return t.length >= 3 ? t : title;
}
const miles = (p, j) => { if (!p || p.lat === null || p.lat === undefined || j.lat === null) return null; const r = Math.PI / 180, a = Math.sin(p.lat * r) * Math.sin(j.lat * r) + Math.cos(p.lat * r) * Math.cos(j.lat * r) * Math.cos((j.lon - p.lon) * r); return Math.round(3959 * Math.acos(Math.min(1, a))); };
/** Best match first, but a posting loses half its weight in 30 days, and 3 of 3 does not beat 10 of 11. The level of the job counts on top (level.mjs). No date counts as 30 days, few details as a weak match. */
export const weight = (s, posted, now = Date.now()) => (s && s.total ? (s.have + 1) / (s.total + 3) : .25) * .5 ** ((posted ? Math.max(0, now - Date.parse(posted)) / 86400000 : 30) / 30);
/** How near a title is to the one they look for, 0 to 1: a part of the number. */
export const wanted = (looks, j) => Math.max(closeness(looks, j.title), .8 * nearness(looks, j.title));
/** Best match: the number on the card decides, and what misses a hard requirement stands under what fits. Then a little for what the number cannot know: how old the posting is, how near the title is to the typed one, the level they typed, one easy to apply to. */
/** Somebody who typed "junior" does not want staff, senior or level III jobs near the top. */
const tier = (looks, title, sr) => (looks.level === 1 && ((rung(title) || 0) >= 3 || sr || /\b(?:director|vp|vice president|chief|head of)\b/i.test(title)) ? 30 : [0, 2, 8][levelTier(looks, title)]);
export const rank = (m, j, fit, looks, now = Date.now()) => (m && m.pct ? m.pct : 40) - (m && m.low ? 15 : m && (m.miss || (m.gaps && m.gaps.length)) ? 5 : 0) - 6 * (1 - .5 ** ((j.posted ? Math.max(0, now - Date.parse(j.posted)) / 86400000 : 30) / 15)) - tier(typeOf(looks, j.title), j.title, !!(j.hard && j.hard.sr)) - 15 * (1 - fit) + (looks.remote && j.remote ? 10 : 0) + (lift(j, m, fit) > 1 ? 2 : 0);
/** Near and remote jobs take turns where they match about as well (3 points, their age left out); a clearly better match still goes first. Where they match about as well and only one misses something hard, the one that misses nothing goes first.
 *  list: [job, points, step, misses, points without age], best first; the steps stay in order. */
export function turns(list, close = 3) {
  const out = []; let last = null; const sides = new Map(); for (const x of list) { const k = x[2] ?? x[0].step; if (!sides.has(k)) sides.set(k, [[], []]); sides.get(k)[x[0].remote ? 1 : 0].push(x); }
  for (const k of [...sides.keys()].sort((a, b) => a - b)) { const [near, far] = sides.get(k); let a = 0, b = 0;
    while (a < near.length || b < far.length) { const take = a >= near.length ? 1 : b >= far.length ? 0 : Math.abs((near[a][4] ?? near[a][1]) - (far[b][4] ?? far[b][1])) <= close && !near[a][3] !== !far[b][3] ? (near[a][3] ? 1 : 0) : Math.abs((near[a][4] ?? near[a][1]) - (far[b][4] ?? far[b][1])) > close || last === null ? (far[b][1] > near[a][1] ? 1 : 0) : 1 - last; out.push(take ? far[b++] : near[a++]); last = take; } }
  return out;
}
const row = (j, score, extra) => ({ id: j.id, title: readable(j.title), company: j.company, place: j.city ? j.city + ', ' + j.state : j.state && !j.remote ? j.state : '', remote: j.remote, pay_min: j.pay_min, pay_max: j.pay_max, pay_unit: j.pay_unit, posted: j.posted,
  have: score && score.total ? score.have : null, total: score ? score.total : null, pct: score ? score.pct : null, gaps: score && score.gaps.length ? score.gaps : undefined, unsure: score && score.unsure.length ? score.unsure : undefined, over: (score && score.over) || undefined, kind: j.kind, shift: j.shift, few: !j.needs || undefined, near: j.step % 2 === 0 || undefined, easy: easy(j) || undefined, ...extra });

/** Did this row of the applications table really go out? Everything but Saved, as assets/jobs.js reads it (toJob): Saved is 'saved', or 'applied' with our own line "Stage: Saved" in the notes.
 *  saved: that line is there. The notes themselves are never read here: they can hold whole postings. */
export const wentOut = (row) => row.status !== 'saved' && !(row.status === 'applied' && row.saved === true);
/** Which kind each title is, remembered for the last few searches: 20,000 titles are sorted once and not with every page. */
const KINDS = new Map(), kindsOf = (types) => { const k = JSON.stringify(types); let m = KINDS.get(k); KINDS.delete(k); KINDS.set(k, m ||= new Map()); if (KINDS.size > 8) KINDS.delete(KINDS.keys().next().value); if (m.size > 60000) m.clear(); return m; };
/** A title as a tag: "Junior AI engineer". */
const shown = (t) => { const x = t.replace(/\b(ai|it|hr|rn|lpn|cna|hvac|cdl|ux|ui|qa|ml|rbt|emt|seo)\b/g, (y) => y.toUpperCase()); return x.charAt(0).toUpperCase() + x.slice(1); };
export async function answer(ctx, user, body) {
  const { rpc } = ctx, act = body && body.action;
  const appliedTo = async (rows) => { const p = (await rows || []).filter(wentOut).map((a) => ({ url: a.source_url || '', firm: firm(a.company || ''), title: a.role || '' })); return p.length ? rpc('job_feed_applied', { p_user: user, p }) : []; };
  const outOf = async () => [...new Set([...await appliedTo(rpc('job_feed_applications', { p_user: user })), ...(Array.isArray(body.not) ? body.not.slice(0, 60).filter((x) => Number.isSafeInteger(x) && x > 0) : [])])];
  const who = await rpc('job_feed_person', { p_user: user, p_resumes: act === 'list' || act === 'job' || (act === 'count' && body.best) ? RESUMES : 0 });
  if (!who.on) return act === 'status' ? good({ on: false }) : bad('off', 403);
  // Today is the day this list was loaded, not this moment: two pages of one search, asked a minute or a midnight apart, are cut from the same order, and a job's own page shows the same number
  const DAY = 86400000, since = Math.floor((Date.parse(who.loaded_at) || Date.now()) / DAY) * DAY;
  const resumes = who.resumes, people = new Map(), person = (r) => { let p = people.get(r.id); if (!p) people.set(r.id, p = personOf(r.text, new Date(since))); return p; };

  const looks_ = who.prefs ? find(who.prefs.title, {}) : null;
  async function scores(jobs, seek = looks_) {     // every job against every resume, remembered; stops when the time for one request is used up
    const old = resumes.length ? await rpc('job_feed_scores_get', { p_user: user, p_ids: jobs.map((j) => j.id) }) : [], known = new Map(old.map((s) => [s.job + ':' + s.resume, s])), fresh = [], is = (j, r) => { const s = known.get(j.id + ':' + r.id); return s && s.stamp === stampOf(j, r); };
    const done = ctx.turn && jobs.some((j) => resumes.some((r) => !is(j, r))) ? await ctx.turn() : null;      // our own server: one after the other (worker.mjs)
    let r; try { r = await count(); } finally { if (done) done(); }
    if (fresh.length) await rpc('job_feed_scores_put', { p_user: user, p: fresh });
    return r;
    async function count() { const end = ctx.clock() + WORK_MS; let rest = ctx.clock() + 20;
    const of = new Map(); let left = 0;
    for (const j of jobs) {
      if (done && ctx.clock() > rest) { await ctx.breathe(); rest = ctx.clock() + 20; }
      const mine = [];
      for (const r of resumes) {
        const stamp = stampOf(j, r); let s = known.get(j.id + ':' + r.id);
        if (!s || s.stamp !== stamp) { if (ctx.clock() > end && fresh.length) break; const c = result(ctx.check, j.needs, r.text, j.hard); s = { job: j.id, resume: r.id, stamp, have: c.have.length, total: c.total, part: c.part, whole: c.whole }; fresh.push(s); }
        if (seek) j.want = wanted(typeOf(seek, j.title), j); const v = number(j, s, person(r)); mine.push(!(ctx.reasons ?? REASONS) ? { ...s, pct: v.pct, gaps: [], unsure: [], low: v.low, miss: v.gaps.length > 0 } : { ...s, have: s.have + v.facts.filter((f) => f[0] === 'have').length, total: s.total + v.facts.length, pct: v.pct, gaps: v.gaps, unsure: v.unsure, over: v.over, low: v.low });
      }
      if (mine.length < resumes.length) left++; else if (mine.length) of.set(j.id, best(mine));
    }
    return { of, left }; }
  }

  if (act === 'status') return good({ on: true, pro: who.pro });

  if (act === 'places') return good({ places: typeof body.q === 'string' ? await firstOf(spots(body.q, true), (q) => rpc('job_feed_places_like', { q }), (x) => x.length) || [] : [] });

  /** What a person set in the search, checked. -> { bad } or the search as it is saved. */
  async function searchOf(p, mineOf, tried = false) { const no = (bad) => ({ bad }); if (p.filters && typeof p.filters === 'object' && !Array.isArray(p.filters)) p = { ...p.filters, ...p };      // a saved search sent back as it came: its filters stand in a part of their own, and none is lost in silence
    const title = (Array.isArray(p.titles) ? p.titles.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()).join(', ') : typeof p.title === 'string' ? p.title : '').replace(/\s*[\r\n]+\s*/g, ', ').replace(/\s+/g, ' ').trim(), place = typeof p.place === 'string' ? p.place.trim().slice(0, 80) : '';
    if (Array.isArray(p.titles) && (p.titles.length > 6 || p.titles.some((t) => typeof t !== 'string' || t.trim().length > 60))) return no(p.titles.length > 6 ? 'titles' : 'title');      // said, never cut in silence
    if (title.length < 2 || title.length > (/[,;/\n]/.test(title) ? 400 : 120) || !/[\p{L}\p{N}]/u.test(title)) return no('title');
    const remote = ['no', 'also', 'only'].includes(p.remote) ? p.remote : 'also', spot = place ? await firstOf(spots(place), (q) => rpc('job_feed_place', { q })) : null;
    if (!spot && remote !== 'only' && (place || (remote === 'no' && !tried))) return no('place');      // no city: nothing is guessed, only the remote jobs count. Near jobs only and no city finds nothing, so it is counted (0) but not saved
    const pay = p.pay === null || p.pay === undefined || p.pay === '' ? null : Number(p.pay);
    if (pay !== null && !(pay > 0 && pay < 10000000)) return no('pay');
    const far = p.miles ?? 25; if (!isMiles(far)) return no('miles');
    const filters = readFilters(p); if (filters && filters.bad) return no(filters.bad);
    return { title, ...sought(title, mineOf && await mineOf(title)), place: spot ? (/^\d/.test(spot.name) ? spot.name : spot.name + ', ' + spot.state) : '', lat: spot && spot.lat, lon: spot && spot.lon, state: spot ? spot.state : '',
      miles: far, pay, pay_unit: p.pay_unit === 'hour' ? 'hour' : 'year', remote, filters };
  }
  if (act === 'save') { const p = await searchOf(body.prefs || {}); if (p.bad) return bad(p.bad); await rpc('job_feed_save_prefs', { p_user: user, p }); return good({}); }

  // The open panel: how many jobs the search would show as it stands there. Saves nothing. hides: how many each filter leaves out. back: how many of them would come back without it.
  // best: true adds the first three jobs of the list this very search would show (jobs) and the titles from the resume that are not in it (also). checking: some of them are still being checked, ask again; the numbers are already right
  if (act === 'count') {
    // count and list must say the same number, always: the same reading of the title ("any job" looks for the titles on the newest resume), the same jobs left out because the person applied, both read fresh
    let mine = []; const p = await searchOf(body.prefs || {}, async (title) => { if (body.best) mine = resumes.length ? titlesOf(resumes[0].text) : []; else if (find(title, {}).broad) { const [r] = (await rpc('job_feed_person', { p_user: user, p_resumes: 1 })).resumes; mine = r ? titlesOf(r.text) : []; } return mine; }, true); if (p.bad) return bad(p.bad); const looks = find(p.title, { mine }), types = looks.types && !looks.broad && looks.types.length > 1 ? looks.types : null;
    const out = await outOf(), c = await rpc('job_feed_count', { p, p_not: out, p_titles: !!types });
    const known = types && kindsOf(types), n = types && types.map(() => 0); let rest = ctx.clock() + 20;
    for (const [t, k] of types ? c.titles : []) { let i = known.get(t); if (i === undefined) known.set(t, i = types.indexOf(typeOf({ types }, t))); n[i] += k; if (ctx.breathe && ctx.clock() > rest) { await ctx.breathe(); rest = ctx.clock() + 20; } }
    const top = body.best ? await firstThree(p, looks, types, out, c.total) : {};
    return good({ total: c.total, types: (types || [null]).map((t, i) => ({ title: t ? shown(t.title) : p.title, count: t ? n[i] : c.total })), near: c.near || undefined, far: c.far || undefined, unlisted: c.unlisted || undefined, nopay: c.nopay || undefined, hides: c.hides || {}, back: c.back || {}, ...top });
  }
  /** The titles on the newest resume that a search does not have yet, for "Your resume also fits". */
  function titlesIn(looks) { return (looks.broad ? [] : looks.titles || []).concat((looks.types || []).map((t) => t.title)); }
  function others(have) { const said = new Set(have.map((t) => t.toLowerCase())), l = resumes.length ? titlesOf(resumes[0].text).filter((t) => !said.has(t.toLowerCase())).slice(0, 4).map(shown) : []; return l.length ? l : undefined; }
  /** The first three of the list a search would show, by the very same order. A free member is only ever told of the jobs they were given today: here too. */
  async function firstThree(p, looks, types, out, total) {
    const more = { also: others(titlesIn(looks)) };
    if (!total) return { jobs: [], ...more };
    let jobs, of, tag = () => ({});
    if (who.pro) { const o = await ordered({ looks, types, side: 'all', sort: 'best', type: null, out, tried: p, pro: true }); if (o.left) return { checking: o.left, ...more }; jobs = o.order.slice(0, 3); of = o.of; if (o.kinds) tag = (j) => ({ type: o.kinds.of(j) }); }
    else {
      const ids = await rpc('job_feed_today', { p_user: user }), fits = ids.length ? await rpc('job_feed_among', { p, p_ids: ids, p_not: out }) : [], at = new Map(fits.map((x) => [x[0], x])), rows = fits.length ? (await rpc('job_feed_rows', { p_ids: fits.map((x) => x[0]) })).map((j) => ({ ...j, step: at.get(j.id)[1], rel: at.get(j.id)[2], un: at.get(j.id)[3], np: at.get(j.id)[4] })) : [];
      const s = await scores(rows, looks); if (s.left) return { checking: s.left, ...more }; of = s.of; jobs = sorted_(rows, of, looks).map((x) => x[0]).slice(0, 3);
    }
    return { jobs: jobs.map((j) => row(j, of.get(j.id), { ...tag(j), miles: j.remote ? null : miles(p, j) })), ...more };
  }

  // Is the job a person has open on another site also on the company's own site? The extension sends what is on their screen; nothing of it is kept.
  if (act === 'same') {
    const t = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), seen = { title: t(body.title, 200), company: t(body.company, 200), place: t(body.place, 120), remote: body.remote === true, text: t(body.text, 12000) }, key = firm(seen.company);
    if (seen.title.length < 3 || key.length < 2) return bad('job');
    const spot = seen.place ? await rpc('job_feed_place', { q: seen.place.split(',').slice(0, 2).join(',') }) : null, firms = [key]; for (let n = key.length - 1; n >= 6; n--) firms.push(key.slice(0, n));
    const r = sameJob(seen, await rpc('job_feed_firm', { p_firms: firms, p_state: spot ? spot.state : '', p_title: seen.title })), show = (j) => ({ ...row(j, null), url: j.url, system: j.system });
    return good(r.answer === 'found' ? { answer: 'found', job: show(r.best) } : r.answer === 'maybe' ? { answer: 'maybe', jobs: r.options.map(show) } : { answer: 'only' });
  }

  if (act === 'list') {
    if (!who.prefs) return good({ need: 'search', start: who.start, pro: who.pro, knows: KNOWS, also: others([]) });
    const out = await outOf();      // read every time: a job the person just applied to is gone with the next look. not: jobs whose application is running right now, only the page knows them; treated the same for this one answer, nothing kept
    const mine = resumes.length ? titlesOf(resumes[0].text) : [], looks = find(who.prefs.title, { mine }), again = sought(who.prefs.title, mine); if (flat(who.prefs.find) !== flat(again.find)) await rpc('job_feed_find_again', { p_user: user, p_title: who.prefs.title, p: again });      // a search saved before find.mjs knew more
    const { find: _, filters, ...prefs } = who.prefs, types = looks.types && !looks.broad && looks.types.length > 1 ? looks.types : null; prefs.titles = types ? types.map((t) => shown(t.title)) : [who.prefs.title]; if (filters) { const { q: _q, ...f } = filters; prefs.filters = f; }
    // where: all, or only the jobs near the place, or only the remote ones. A side without jobs, or a search that is one-sided anyway, answers as all
    const sort = body.sort === 'new' ? 'new' : body.sort === 'near' && who.pro && who.prefs.lat !== null && who.prefs.remote !== 'only' ? 'near' : 'best', side = who.prefs.remote === 'also' && ['near', 'remote'].includes(body.where) ? body.where : 'all';
    const { pool, kinds, where, of: scored, left, order } = await ordered({ looks, types, side, sort, type: types && Number.isInteger(body.type) && types[body.type] ? body.type : null, out, tried: null, pro: who.pro }), page = Math.min(1000, Math.max(0, Math.floor(+body.page) || 0)), levels = (j) => levelsFor(looks, j);
    const away = (j) => { const m = j.remote ? null : miles(who.prefs, j); return { miles: m, far: j.step > 2 ? m : undefined }; };
    if (left) return good({ checking: left });                       // the page asks again; nothing is shown half-checked
    const plain = pool.jobs.filter((j) => j.step === 1 && !j.rel).length, kin = plain < 5 ? pool.jobs.filter((j) => j.step === 1 && j.rel).length : 0, same = looks.level ? pool.jobs.filter((j) => j.step === 1 && !(kin && j.rel) && levelTier(looks, j.title) === 0).length : null, text = told(looks, { ...pool, same, rel: kin }, who.prefs.miles), base = { prefs, knows: KNOWS, also: others(titlesIn(looks)), note: text || undefined, offer: looks.offer && !(pool.total - pool.near - pool.far) ? looks.offer : pool.total ? undefined : like(who.prefs.title, 4).concat(mine).slice(0, 5), wider: pool.near || pool.far ? { exact: pool.total - (pool.near || 0) - (pool.far || 0), near: pool.near, far: pool.far } : undefined, pro: who.pro, total: pool.counts[where], where, counts: pool.counts, resumes: resumes.map((r) => r.id), loaded_at: who.loaded_at };
    const tag = (j) => (kinds ? { type: kinds.of(j) } : {});
    if (kinds) { base.types = types.map((t, key) => ({ key, title: shown(t.title), counts: kinds.counts[key], ...(resumes.length && kinds.weak(key, scored) && { noResume: true }) })); if (kinds.type !== null) base.type = kinds.type; }
    if (who.pro) {
      // The newest 400 are sorted by match; anything older follows by date, so every job that fits can be reached page by page.
      const PAGE_ = ctx.page || PAGE, from = page * PAGE_, list = sort === 'best' ? order : pool.jobs; let jobs = list.slice(from, from + PAGE_), of = scored;
      if (jobs.length < PAGE_ && pool.total > pool.jobs.length) { const skip = Math.max(from, pool.jobs.length), older = kinds ? await kinds.rows(skip, skip + PAGE_ - jobs.length) : (await poolOf({ where, sort, out, tried: null, pro: who.pro, max: PAGE_ - jobs.length, skip })).jobs, theirs = await scores(older); of = new Map([...of, ...theirs.of]); jobs = jobs.concat(older); }
      return good({ ...base, sort, sorts: who.prefs.lat !== null && who.prefs.remote !== 'only' ? ['best', 'new', 'near'] : ['best', 'new'], page, jobs: jobs.map((j) => row(j, of.get(j.id), { ...tag(j), url: j.apply_url || j.url, unlisted: unlistedOf(filters, j), ...away(j), level: levelSays(levels(j), j.title) || undefined })), more: Math.max(0, pool.total - from - jobs.length) });
    }
    // free: the first of the same order, picked once a day
    const ids = await rpc('job_feed_take', { p_user: user, p_best: order.map((j) => j.id), p_cap: who.free_per_day, p_not: out }), today = (await rpc('job_feed_jobs_by_id', { p_user: user, p_ids: ids, p_not: out })).filter((j) => (where === 'all' || j.remote === (where === 'remote')) && (!kinds || kinds.type === null || kinds.of(j) === kinds.type)), theirs = await scores(today);
    return good({ ...base, jobs: today.map((j) => row(j, theirs.of.get(j.id), { ...tag(j), url: j.apply_url || j.url, unlisted: unlistedOf(filters, j), ...away(j), level: levelSays(levels(j), j.title) || undefined, other: j.fits ? undefined : true })), more: Math.max(0, pool.counts[where] - today.filter((j) => j.fits).length), free: who.free_per_day });
  }

  /** Which block of the list a job stands in, the same as in the database (job_feed_pool_of): inside the chosen distance before farther away; there, when a lowest pay is asked, the jobs that list it before those that do not;
   *  then the typed title before similar ones, the jobs that say all the filters ask before those that leave something out, and the typed job itself before its relatives (forms.mjs). */
  function lineOf(j) { return Math.ceil(j.step / 2) * 16 + (j.np ? 8 : 0) + (j.step % 2 ? 0 : 4) + (j.un ? 2 : 0) + (j.rel ? 1 : 0); }
  function levelsFor(looks, j) { return levelsOf(looks.types ? typeOf(looks, j.title).title : looks.titles.join(', ')); }
  /** Best first inside its block: [job, points, block, misses something hard, points without its age]. */
  function sorted_(jobs, of, looks) { return jobs.map((j) => { const m = of.get(j.id), fit = levelFit(levelsFor(looks, j), j.title); return [j, rank(m, j, fit, looks, since), lineOf(j), !!(m && (m.low || m.miss)) || !!(j.hard && j.hard.sr), rank(m, { ...j, posted: null }, fit, looks, since)]; }).sort((a, b) => a[2] - b[2] || b[1] - a[1] || a[0].id - b[0].id); }
  /** One question to the list: the saved search (tried: null) or one that is only tried out in the open panel. */
  function poolOf({ where, sort, out, tried, pro, max = POOL, skip = 0 }) {
    const p_mix = where === 'all' && !(pro && sort !== 'best'); if (tried) return rpc('job_feed_pool_try', { p: tried, p_max: max, p_mix, p_not: out });
    return sort === 'near' ? rpc('job_feed_pool_near', { p_user: user, p_max: max, ...(skip && { p_skip: skip }), p_where: where, p_not: out }) : rpc('job_feed_pool', { p_user: user, p_max: max, ...(skip && { p_skip: skip }), p_where: where, p_mix, p_not: out });
  }
  /** The first jobs of a search, counted against the resumes and in order. The list and the three jobs in the open panel both come from here, so they cannot disagree.
   *  -> { pool, kinds, where, of: the scores, left: how many are still to be counted, order } */
  async function ordered({ looks, types, side, sort, type, out, tried, pro }) {
    const kinds = types ? await byKind(types, { sort, side, type, out, tried, seek: looks }) : null;
    let pool = kinds ? kinds.pool : await poolOf({ where: pro ? side : 'all', sort, out, tried, pro }); const where = kinds ? kinds.where : pool.counts[side] ? side : 'all', from_ = pro ? where : 'all';      // free: the day's jobs are picked from the whole list, the side only chooses among them
    if (!kinds && pro && where !== side) pool = await poolOf({ where: 'all', sort, out, tried, pro });
    const s = await scores(pool.jobs, looks); if (s.left) return { left: s.left };      // the page asks again; nothing is shown half-checked
    const sorted = sorted_(pool.jobs, s.of, looks), mixed = mix(sorted, looks, (x) => x[2], (x) => x[0].title);
    return { pool, kinds, where, of: s.of, left: 0, order: (kinds ? kinds.inTurn(sorted, (list) => (from_ === 'all' ? turns(list) : list)) : from_ === 'all' ? turns(mixed) : mixed).map((x) => x[0]) };
  }

  /** Several kinds of work: every job of the search goes to the one kind its title is nearest to, so the kinds add up to the whole. Then the same as with one kind: the newest first few are scored.
   *  In the list the kinds take turns, so 4,000 software jobs never bury 50 data center jobs, and a free day has one of each. */
  async function byKind(types, { sort, side, type, out, tried, seek }) {
    const all = await (tried ? rpc('job_feed_titles_try', { p: tried, p_not: out }) : rpc('job_feed_titles', { p_user: user, p_not: out })), known = kindsOf(types), kind = (title) => { let k = known.get(title); if (k === undefined) known.set(title, k = types.indexOf(typeOf({ types }, title))); return k; };
    const block = (x) => lineOf({ step: x[1], rel: x[5], un: x[6], np: x[7] }), zero = () => ({ all: 0, near: 0, remote: 0 }), counts = types.map(zero), whole_ = zero(); let rest = ctx.clock() + 20;
    for (const x of all) { x.k = kind(x[4]); for (const c of [counts[x.k], whole_]) { c.all++; c[x[2] ? 'remote' : 'near']++; } if (ctx.breathe && ctx.clock() > rest) { await ctx.breathe(); rest = ctx.clock() + 20; } }
    const c = type === null ? whole_ : counts[type], where = type !== null || c[side] ? side : 'all';      // a chosen kind keeps the chosen side, even an empty one: the page says so
    let ids = all.filter((x) => !who.pro || ((type === null || x.k === type) && (where === 'all' || x[2] === (where === 'remote'))));      // free: the day's jobs are picked from the whole list
    if (sort === 'near') ids.sort((a, b) => a[2] - b[2] || (a[8] ?? 1e9) - (b[8] ?? 1e9) || block(a) - block(b));
    else if (sort !== 'new' || !who.pro) { const seen = new Map(), n = (x) => { const key = block(x) + ':' + x.k + ':' + x[2], i = (seen.get(key) || 0) + 1; seen.set(key, i); return i; }; ids = ids.map((x) => [x, n(x)]).sort((a, b) => block(a[0]) - block(b[0]) || a[1] - b[1]).map((x) => x[0]); }
    else if (who.pro && ids.some((x) => x[7])) ids = ids.map((x, i) => [x, i]).sort((a, b) => Math.ceil(a[0][1] / 2) - Math.ceil(b[0][1] / 2) || !!a[0][7] - !!b[0][7] || a[1] - b[1]).map((x) => x[0]);      // newest first, but a lowest pay was asked: the jobs that list it before those that do not
    if (type === null && sort === 'best' && resumes.length) ids = await bestFirst(ids);
    const rows = async (a, b) => { const part = ids.slice(a, b), at = new Map(part.map((x) => [x[0], x])); return part.length ? (await rpc('job_feed_rows', { p_ids: part.map((x) => x[0]) })).map((j) => ({ ...j, step: at.get(j.id)[1], rel: !!at.get(j.id)[5], un: !!at.get(j.id)[6], np: !!at.get(j.id)[7] })) : []; }, jobs = await rows(0, POOL), of = (j) => kind(j.title);
    /** All kinds together: which 400 are counted? Not the newest of all, but from the first 400 of each kind (what a press on that kind counts) the ones that look best by what is quickly read: hard asks, level, title, age. */
    async function bestFirst(ids) {
      const lines = types.map((_, k) => ids.filter((x) => x.k === k).slice(0, POOL)), few = lines.flat(); if (few.length <= POOL) return ids;
      const facts = new Map((await rpc('job_feed_brief', { p_ids: few.map((x) => x[0]) })).map((j) => [j.id, j])), chosen = [];
      for (const [k, line] of lines.entries()) { const pts = new Map(), kind_ = { ...types[k], remote: seek.remote }, level = levelsOf(types[k].title), people_ = resumes.map(person); let rest_ = ctx.clock() + 20; if (line.length * lines.length <= POOL) continue;      // all of them are counted anyway
        for (const x of line) { const j = facts.get(x[0]); if (!j) { pts.set(x, -999); continue; } j.want = wanted(types[k], j); const none = j.few ? { have: 0, total: 0, part: 0, whole: 0 } : { have: 1, total: 3, part: 1, whole: 3 }, m = people_.map((p) => number(j, none, p)).sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0))[0];
          pts.set(x, rank({ ...m, miss: m.gaps && m.gaps.length > 0, gaps: [] }, { ...j, step: x[1] }, levelFit(level, j.title), kind_, since)); if (ctx.breathe && ctx.clock() > rest_) { await ctx.breathe(); rest_ = ctx.clock() + 20; } }
        line.sort((a, b) => block(a) - block(b) || pts.get(b) - pts.get(a) || a[0] - b[0]); }
      for (let i = 0; chosen.length < POOL; i++) for (const l of lines) if (i < l.length && chosen.length < POOL) chosen.push(l[i]);
      const is = new Set(chosen); return chosen.concat(ids.filter((x) => !is.has(x)));
    }
    return { type, where, counts, rows, of, pool: { jobs, total: ids.length, counts: c, near: ids.filter((x) => x[1] === 2).length, far: ids.filter((x) => x[1] > 2).length },
      /** Is even the best of this kind a low match for every resume? Known only for kinds among the scored jobs. */
      weak: (key, scored) => { const m = jobs.filter((j) => of(j) === key).map((j) => scored.get(j.id)).filter(Boolean); return m.length > 0 && !m.some((x) => x.pct >= 40); },
      inTurn: (sorted, one) => { const out_ = [], steps = [...new Set(sorted.map((x) => x[2]))].sort((a, b) => a - b); for (const s of steps) { const lines = types.map((_, k) => one(sorted.filter((x) => x[2] === s && of(x[0]) === k))); for (let i = 0; lines.some((l) => i < l.length); i++) for (const l of lines) if (i < l.length) out_.push(l[i]); } return out_; } };
  }

  if (act === 'job' || act === 'check' || act === 'needs') {
    const id = Number(body.id); if (!Number.isSafeInteger(id)) return bad('job');
    if (!who.pro && !(await rpc('job_feed_today', { p_user: user })).includes(id) && !((await rpc('job_feed_lately', { p_user: user })).includes(id) && (await appliedTo(rpc('job_feed_applications', { p_user: user }))).includes(id))) return bad('limit', 403);      // one they applied to still opens for some days, if it was theirs: the person writes the applications table themselves
    const j = await rpc('job_feed_job', { p_id: id }); if (!j) return bad('gone', 404);
    // needs: for the match in My jobs, so its count is the same. posting: the employer's whole text, for the Tailor order only, not to be shown. Asked for only when the person presses a button.
    if (act === 'needs') return good({ needs: j.needs, posting: [j.title + ' at ' + j.company + (j.city ? ', ' + j.city + ', ' + j.state : ''), j.posting || j.needs].filter(Boolean).join('\n\n') });
    if (act === 'check') {                                                // one other resume, picked by hand
      if (!uuid(body.resume)) return bad('resume');
      const r = await rpc('job_feed_resume', { p_user: user, p_id: body.resume }); if (!r) return bad('resume', 404);
      if (looks_) j.want = wanted(typeOf(looks_, j.title), j); return good({ match: { resume: r.id, ...whole(ctx.check, j, r, person(r), ctx.reasons ?? REASONS) } });
    }
    // is it still open? The employer's page is asked once, then the answer is good for 6 hours, for everybody
    let state = j.closed_at ? 'closed' : 'open';
    if (!j.closed_at && !(j.checked_at && Date.now() - Date.parse(j.checked_at) < CHECKED_FOR)) { const seen = await ctx.stillOpen(j.url, j.title); state = seen.state || seen; if (seen.apply) j.apply_url = seen.apply; if (state !== 'unknown' || seen.apply) await rpc('job_feed_seen', { p_id: id, p_open: state === 'unknown' ? null : state === 'open', p_apply: seen.apply || null }); }
    if (looks_) j.want = wanted(typeOf(looks_, j.title), j); const matches = resumes.map((r) => ({ resume: r.id, ...whole(ctx.check, j, r, person(r), ctx.reasons ?? REASONS) })), top = best(matches.map((m) => ({ resume: m.resume, pct: m.pct, have: m.have.length, total: m.total })));
    return good({ job: { ...row(j, null), original: j.title, url: j.apply_url || j.url, system: (j.apply_url && systemAt(j.apply_url)) || j.system, state, miles: miles(who.prefs, j), ...factsOf(j.title, j.posting || j.needs, j.hard) }, about: aboutOf(j.title, j.posting) || { start: '', duties: [] }, matches, best: top ? top.resume : null, asks: matches.length ? undefined : asks(ctx.check, j.needs) });
  }
  return bad('action');
}
