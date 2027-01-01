// core.mjs (12-30): what the "Jobs for you" tab may ask, and what it gets. The same file runs in the Supabase function and in the local preview.
//   answer(ctx, user_id, body) -> { status, body }      ctx: { rpc(name, args), check(posting, resume), stillOpen(url, title), clock(), pay (optional: the table of pay_guess.mjs) }
// A free account sees and opens every job, like Pro. Two things differ, here and in the database, never on the page: a row carries its link only once the job was opened, and high daily caps (job_feed_look, job_feed_open) keep the whole list from being copied.
// The employer's text is never sent to be shown: the page gets our short facts, our own list of what it asks for and the link to the posting.
import { closeness, find, levelTier, mix, nearness, typeOf } from './find.mjs';
import { alone, like, titlesOf } from './say.mjs';
import { TITLES } from './titles.mjs';
import { STATES, firm, inState, spots, townLike, townOf, wholeState } from './sources.mjs';
import { levelFit, levelSays, levelsOf } from './level.mjs';
import { sameJob } from './same.mjs';
import { systemAt } from './open.mjs';
import { easy, lift } from './easy.mjs';
import { guesser } from './pay_guess.mjs';
import { isPaper, judge, personOf, rung } from './hard.mjs';
export const PAGE = 30, POOL = 400, RESUMES = 10, WORK_MS = 900, ENGINE = '1230i', CHECKED_FOR = 6 * 3600000;   // ENGINE: change it when assets/posting-match.js counts differently

const sought = (title, mine) => { const { families, types: _, ...rest } = find(title, { mine }); return { families, find: rest }; }, flat = (o) => JSON.stringify(o, Object.keys(o || {}).sort());
/** Nothing fits every part of the search: the closest jobs there are (steps 9 and 10 of job_feed_fit). 'work': the same work, farther, remote or for other pay. 'place': other work, near them. */
const closestOf = (jobs) => { const step = jobs.length ? jobs[0].step : 0; return step >= 10 ? 'place' : step >= 9 ? 'work' : undefined; };
const money = (p) => '$' + p.pay.toLocaleString('en-US') + (p.pay_unit === 'hour' ? ' an hour' : ' a year'), YEAR = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
/** What was asked for, in quotation marks when it is short enough to be read. */
const quoted = (looks, prefs) => (looks.titles.length > 2 || looks.broad || prefs.title.length > 44 ? 'jobs like this' : `jobs for "${prefs.title}"`);
/** Says which part of the search was let go, and nothing more: the pay, "only remote", or how far. jobs: what is shown instead. */
export function toldClosest(closest, prefs, looks, jobs) {
  const town = String(prefs.place || ''), by = wholeState(town) ? 'in ' : 'near ', what = quoted(looks, prefs);
  if (closest === 'place') return `We have no ${what} today. These are ${prefs.remote === 'only' || !town ? 'other remote jobs' : 'other jobs ' + by + town}.`;
  const own = jobs.some((j) => wanted(typeOf(looks, j.title), j) >= .6), these = own ? 'These' : 'These are similar jobs. They', floor = prefs.pay ? prefs.pay * YEAR[prefs.pay_unit] : 0;
  const less = floor ? jobs.filter((j) => j.pay_unit && (j.pay_max || j.pay_min || 0) * YEAR[j.pay_unit] < floor) : [], where = (j) => (j.remote ? prefs.remote !== 'no' : prefs.remote !== 'only' && (by === 'in ' ? j.state === prefs.state : (miles(prefs, j) ?? 9999) <= 600)), only = less.some(where);
  if (only) return `We have no ${what} that pay ${money(prefs)} today. ${these} pay less.`;
  if (prefs.remote === 'only') return `We have no remote ${what} today. ${these} are in person${town && by === 'near ' ? ', the nearest first' : ''}.`;
  const away = jobs.some((j) => !j.remote), home = jobs.some((j) => j.remote);
  return `We have no ${what} ${by}${town} today. ${these} are ${away && home ? 'farther away or remote' : home ? 'remote' : 'farther away'}.`;
}
/** Titles to tap when nothing fits: the near ones of find.mjs first, then known ones with the same word. Never a guess, and never one that was typed. */
export function offered(looks, prefs, mine) {
  const typed = new Set([prefs.title.trim().toLowerCase(), ...looks.titles, ...looks.say]), near = String(looks.near || '').split(' or ').filter((x) => !/ -/.test(x) && (x.includes(' ') || alone(x)) && (TITLES.get(x) || 0) >= 30);
  return [...new Set([...near.slice(0, 4), ...like(prefs.title, 4), ...looks.words.split(' or ').filter((x) => !/ -/.test(x)).flatMap((x) => like(x, 2)), ...mine, ...(looks.offer || [])])].filter((x) => !typed.has(x)).map(shown).slice(0, 5);
}
/** One plain line under the search: what was added, and how a slip was read. '' when there is nothing to say. */
export function told(looks, { total, near = 0, far = 0, same = null }, miles) {
  const say = [], n = (x) => x.toLocaleString('en-US'), exact = looks.level && same !== null ? same : total - near - far, more = total - far - exact, wide = far || near || (looks.level && same !== null && same < 20);
  if (looks.fixed) say.push(`We read ${looks.fixed.map((x) => `"${x[0]}" as ${x[1].replace(/\b(ai|it|hr|rn|lpn|cna|hvac|cdl|ux|ui|qa|ml|rbt|emt)\b/g, (y) => y.toUpperCase())}`).join(', ').replace(/, (?=[^,]*$)/, ' and ')}.`); if (looks.more) say.push(`We look for 6 kinds of work at a time. Left out: ${looks.more.join(', ')}.`); if (looks.broad && total) say.push(`We looked for ${looks.titles.slice(0, 4).join(', ')}.`);
  if (wide && total) { say.push(exact ? `${n(exact)} exact ${exact === 1 ? 'match' : 'matches'}.` : far && !looks.level ? `No exact match within ${miles} miles today.` : 'No exact match today.'); const add = []; if (more > 0) add.push(`${n(more)} similar ${more === 1 ? 'job' : 'jobs'}`); if (far) add.push(`${n(far)} ${more > 0 ? '' : far === 1 ? 'job ' : 'jobs '}farther away`); if (add.length) say.push(`We added ${add.join(' and ')}.`); }
  return say.join(' ');
}
const MILES = [10, 25, 50, 100], bad = (why, status = 400) => ({ status, body: { ok: false, why } });
const firstOf = async (list, ask, ok = Boolean) => { for (const q of list.slice(0, 8)) { const x = await ask(q); if (x && ok(x)) return x; } return null; };
const good = (body) => ({ status: 200, body: { ok: true, ...body } });
const uuid = (v) => typeof v === 'string' && /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(v);

const EMPTY = /^(?:ai|cloud|software|technology|tooling|data|security|automation|collection|applicable certifications?|certifications?|it|systems|equipment)$/i;      // one bare word says nothing a person could show
const HEAD = /\b(cabling|wiring|welding|soldering|plumbing|carpentry|painting|roofing|bookkeeping|payroll|invoicing|phlebotomy|charting|dispatching|forklifts?|scheduling|machining|troubleshooting|drywall|landscaping|tutoring|recruiting|budgeting|forecasting)$/i;
/** What the posting asks for against one resume. Required counts whole, preferred less than half; "A, B or C" is one thing; years, school and licenses are judged in hard.mjs.
 *  "form" lines (shifts, lifting) are not counted. part and whole: the weighed sum. */
export function result(check, needs, resume, hard, said) {
  const r = check(needs, resume), low = String(resume || '').toLowerCase(), seen = new Map(), out = { have: [], mine: [], near: [], miss: [], papers: [], oneOf: {}, part: 0, whole: 0 }, theirs = own(check, needs, said);
  for (const s of r.skills.concat(r.conds.filter((c) => !c.form && c.kind === 'paper')).filter((c) => c.kind !== 'paper' || !isPaper(c.label, hard && hard.lic))) {
    if (EMPTY.test(s.label)) continue; const many = / or /.test(s.line) && s.kind !== 'paper', key = many ? s.line : s.label.toLowerCase(), h = HEAD.exec(s.label), shown = s.status === 'miss' && h && s.label.includes(' ') && low.includes(h[1].toLowerCase()) ? 'near' : s.status || 'miss', status = shown !== 'have' && theirs.has(s.label) ? 'mine' : shown, old = seen.get(key); if (PAPER.test(s.kind)) out.papers.push(s.label); else if (many) (out.oneOf[s.line.replace(/^[\s•-]+/, '')] ??= []).push(s.label);      // "structured cabling" beside "fiber and copper cabling": close, not the same
    const rank = { miss: 0, near: 1, mine: 2, have: 3 }; if (!old) seen.set(key, { status, label: many && rank[status] < 2 ? s.line.replace(/^[\s•-]+/, '') : s.label, pref: s.level === 'preferred' }); else if (many && rank[status] > rank[old.status]) Object.assign(old, { status, label: s.label });
  }
  for (const s of seen.values()) { const w = s.pref ? .4 : 1; out.whole += w; out.part += w * { have: 1, mine: 1, near: .5, miss: 0 }[s.status]; out[s.status].push(s.label); }
  return { ...out, total: seen.size };
}
/** What they told us once that they have done (did_this): the asks of this posting it answers, by the same matcher, so another common name for it counts too. Never a license, a certificate, a degree or years: one tap proves none of them. */
const PAPER = /^(?:paper|school|years)$/, bare = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, ' ').trim();
function own(check, needs, said) { if (!said || !said.length) return new Set(); const same = new Set(said.map(bare)); return new Set(check(needs, said.join('\n')).skills.filter((s) => !PAPER.test(s.kind) && (s.status === 'have' || same.has(bare(s.label)))).map((s) => s.label)); }
/** What the numbers of an answer were counted with: the resumes, their words and what the person told us. The list and a job carry it, so a page sees when a resume was made or changed in between (Autopilot, another tab) and asks for both again. */
const countedWith = (resumes) => { let h = 5381; for (const c of resumes.map((r) => r.id + r.stamp).join()) h = (h * 33 + c.charCodeAt(0)) >>> 0; return resumes.length + '-' + h.toString(36); };
const stampOf = (j, r) => ENGINE + j.mark + ((j.hard && Array.isArray(j.hard.lic) && j.hard.lic.join('+')) || '') + r.stamp;      // a license is counted in hard.mjs, so the count depends on it
/** judge, and one odd job never breaks the list. */
const number = (j, s, p) => { try { return judge(j, s, p); } catch { return { pct: null, gaps: [], unsure: [], facts: [] }; } };
/** The reasons in words (gaps, unsure, over) and the years, degree and license lines in the lists. Off (12-30): on new postings about 1 in 12 had one wrong line, so people see the number and the order only. */
export const REASONS = false;
/** One job, one resume, everything together: the number for the bar, the reasons and the lists. */
export function whole(check, job, r, person, reasons = REASONS) {
  const c = result(check, job.needs, r.text, job.hard, r.said), mine = { mine: c.mine, papers: c.papers, one_of: c.oneOf }, v = number(job, c, person), by = (s) => v.facts.filter((f) => f[0] === s).map((f) => f[1][0].toUpperCase() + f[1].slice(1));
  if (!reasons) return { have: c.have, near: c.near, miss: c.miss, ...mine, total: c.total, rest: v.rest, pct: v.pct, gaps: [], unsure: [] };
  return { have: by('have').concat(c.have), near: by('near').concat(c.near), miss: by('miss').concat(c.miss), ...mine, total: c.total + v.facts.length, pct: v.pct, gaps: v.gaps, unsure: v.unsure, over: v.over || undefined, low: v.low || undefined };
}
function asks(check, needs) { const r = check(needs, ''); return r.skills.map((s) => s.label).concat(r.conds.filter((c) => !c.form).map((c) => c.label)); }

/** The name on the first line of a resume, '' when that line is no name. */
export function nameIn(text) { const l = (String(text || '').split('\n').map((x) => x.replace(/[*#]/g, '').trim()).find(Boolean) || '').split(/[,|]/)[0].trim(); return /^[\p{L}][\p{L}.'\u2019 -]{3,40}$/u.test(l) && /^\S+( \S+){1,3}$/.test(l) && !/resume|curriculum|summary|engineer|manager/i.test(l) ? l.toLowerCase().replace(/[^\p{L} ]/gu, '') : ''; }
/** Resumes in another name (a friend, a parent) are not this person's: they give no number and are never picked. name: who the person said they are; without it the name that stands on most of them, the newest first. One without a name stays. */
export function theirs(resumes, name) {
  const key = (n) => { const w = n.split(' '); return w[0] + ' ' + w[w.length - 1]; }, of = resumes.map((r) => { const n = nameIn(r.text); return n && key(n); }), count = {}; of.forEach((k) => { if (k) count[k] = (count[k] || 0) + 1; });
  const me = (name && nameIn(name) && key(nameIn(name))) || Object.keys(count).sort((a, b) => count[b] - count[a])[0]; const left = me ? resumes.filter((r, i) => !of[i] || of[i] === me) : resumes; return left.length ? left : resumes;
}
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
  const out = []; let last = null; const sides = new Map(); for (const x of list) { const k = x[0].step; if (!sides.has(k)) sides.set(k, [[], []]); sides.get(k)[x[0].remote ? 1 : 0].push(x); }
  for (const k of [...sides.keys()].sort((a, b) => a - b)) { const [near, far] = sides.get(k); let a = 0, b = 0;
    while (a < near.length || b < far.length) { const take = a >= near.length ? 1 : b >= far.length ? 0 : Math.abs((near[a][4] ?? near[a][1]) - (far[b][4] ?? far[b][1])) <= close && !near[a][3] !== !far[b][3] ? (near[a][3] ? 1 : 0) : Math.abs((near[a][4] ?? near[a][1]) - (far[b][4] ?? far[b][1])) > close || last === null ? (far[b][1] > near[a][1] ? 1 : 0) : 1 - last; out.push(take ? far[b++] : near[a++]); last = take; } }
  return out;
}
/** Our own server can apply to this one for a Pro member (job_feed_ours in job_feed.sql says the same). */
const ours = (j) => /^https:\/\/(job-boards|boards)\.greenhouse\.io\/[\w-]+\/jobs\/\d+\/?(?:[?#]|$)/.test(j.apply_url || j.url || '') || undefined;
const row = (j, score, extra) => ({ id: j.id, title: readable(j.title), company: j.company, place: j.city ? j.city + ', ' + j.state : j.state && !j.remote ? j.state : '', remote: j.remote, pay_min: j.pay_min, pay_max: j.pay_max, pay_unit: j.pay_unit, posted: j.posted,
  have: score && score.total ? score.have : null, total: score ? score.total : null, pct: score ? score.pct : null, gaps: score && score.gaps.length ? score.gaps : undefined, unsure: score && score.unsure.length ? score.unsure : undefined, over: (score && score.over) || undefined, kind: j.kind, shift: j.shift, few: !j.needs || undefined, near: (j.step % 2 === 0 && j.step < 9) || undefined, easy: easy(j) || undefined, ...extra });

/** Did this row of the applications table really go out? Everything but Saved, as assets/jobs.js reads it (toJob): Saved is 'saved', or 'applied' with our own line "Stage: Saved" in the notes.
 *  saved: that line is there. The notes themselves are never read here: they can hold whole postings. */
export const wentOut = (row) => row.status !== 'saved' && !(row.status === 'applied' && row.saved === true);
/** One resume against a posting that is not in the list (server/job-feed/score_text.mjs): the same count, the same day and the same search of theirs as in answer() below. */
export function against(check, j, r, who) {
  const looks = who.prefs && who.prefs.title ? find(who.prefs.title, {}) : null, since = Math.floor((Date.parse(who.loaded_at) || Date.now()) / 86400000) * 86400000, job = looks ? { ...j, want: wanted(typeOf(looks, j.title), j) } : j;
  return whole(check, job, r, personOf(r.text, new Date(since))).pct;
}
/** Which kind each title is, remembered for the last few searches: 20,000 titles are sorted once and not with every page. */
const KINDS = new Map(), kindsOf = (types) => { const k = JSON.stringify(types); let m = KINDS.get(k); KINDS.delete(k); KINDS.set(k, m ||= new Map()); if (KINDS.size > 8) KINDS.delete(KINDS.keys().next().value); if (m.size > 60000) m.clear(); return m; };
/** A title as a tag: "Junior AI engineer". */
const shown = (t) => { const x = t.replace(/\b(ai|it|hr|rn|lpn|cna|hvac|cdl|ux|ui|qa|ml|rbt|emt|seo)\b/g, (y) => y.toUpperCase()); return x.charAt(0).toUpperCase() + x.slice(1); };
export async function answer(ctx, user, body) {
  const { rpc } = ctx, act = body && body.action;
  const appliedTo = async (rows) => { const p = (await rows || []).filter(wentOut).map((a) => ({ url: a.source_url || '', firm: firm(a.company || ''), title: a.role || '' })); return p.length ? rpc('job_feed_applied', { p_user: user, p }) : []; };
  const who = await rpc('job_feed_person', { p_user: user, p_resumes: act === 'list' || act === 'job' ? RESUMES : 0 });
  if (!who.on) return act === 'status' ? good({ on: false }) : bad('off', 403);
  // Today is the day this list was loaded, not this moment: two pages of one search, asked a minute or a midnight apart, are cut from the same order, and a job's own page shows the same number
  const DAY = 86400000, since = Math.floor((Date.parse(who.loaded_at) || Date.now()) / DAY) * DAY;
  const resumes = theirs(who.resumes || [], body.name), people = new Map(), person = (r) => { let p = people.get(r.id); if (!p) people.set(r.id, p = personOf(r.text, new Date(since))); return p; };

  const looks_ = who.prefs ? find(who.prefs.title, {}) : null;
  async function scores(jobs) {     // every job against every resume, remembered; stops when the time for one request is used up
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
        if (!s || s.stamp !== stamp) { if (ctx.clock() > end && fresh.length) break; const c = result(ctx.check, j.needs, r.text, j.hard, r.said); s = { job: j.id, resume: r.id, stamp, have: c.have.length + c.mine.length, total: c.total, part: c.part, whole: c.whole }; fresh.push(s); }
        if (looks_) j.want = wanted(typeOf(looks_, j.title), j); const v = number(j, s, person(r)); mine.push(!(ctx.reasons ?? REASONS) ? { ...s, pct: v.pct, gaps: [], unsure: [], low: v.low, miss: v.gaps.length > 0 } : { ...s, have: s.have + v.facts.filter((f) => f[0] === 'have').length, total: s.total + v.facts.length, pct: v.pct, gaps: v.gaps, unsure: v.unsure, over: v.over, low: v.low });
      }
      if (mine.length < resumes.length) left++; else if (mine.length) of.set(j.id, best(mine));
    }
    return { of, left }; }
  }

  if (act === 'status') return good({ on: true, pro: who.pro });

  // the two fields of "Where?": the towns of one state, the ones with the most open jobs first; a ZIP code says its own state; a slip finds the larger town of that state
  if (act === 'places' && typeof body.q === 'string' && /^\d{5}$/.test(body.q.trim())) { const x = await rpc('job_feed_place', { q: body.q.trim() }); return good({ places: x ? [x.name + ', ' + x.state] : [] }); }
  if (act === 'places' && typeof body.q === 'string' && Object.hasOwn(STATES, String(body.state))) { const st = body.state, l = await firstOf(inState(body.q.slice(0, 80), st), (q) => rpc('job_feed_towns', { q, p_state: st }), (x) => x.length), like = !l && townLike(body.q.slice(0, 80) + ', ' + st); return good({ places: l || (like ? [like] : []) }); }
  if (act === 'places') return good({ places: typeof body.q === 'string' ? await firstOf(spots(body.q, true), (q) => rpc('job_feed_places_like', { q }), (x) => x.length) || [] : [] });

  if (act === 'save') {
    const p = body.prefs || {}, title = (Array.isArray(p.titles) ? p.titles.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()).join(', ') : typeof p.title === 'string' ? p.title : '').replace(/\s*[\r\n]+\s*/g, ', ').replace(/\s+/g, ' ').trim(), place = typeof p.place === 'string' ? p.place.trim().slice(0, 80) : '';
    if (Array.isArray(p.titles) && (p.titles.length > 6 || p.titles.some((t) => typeof t !== 'string' || t.trim().length > 60))) return bad(p.titles.length > 6 ? 'titles' : 'title');      // said, never cut in silence
    if (title.length < 2 || title.length > (/[,;/\n]/.test(title) ? 400 : 120) || !/[\p{L}\p{N}]/u.test(title)) return bad('title');
    const remote = ['no', 'also', 'only'].includes(p.remote) ? p.remote : 'also', spot = place ? await townOf(place, (q) => rpc('job_feed_place', { q }), (q) => rpc('job_feed_places_like', { q })) : null;      // a town typed with a slip: the larger town that is meant
    if (!spot && remote !== 'only') return bad('place');
    const pay = p.pay === null || p.pay === undefined || p.pay === '' ? null : Number(p.pay);
    if (pay !== null && !(pay > 0 && pay < 10000000)) return bad('pay');
    const at = spot ? (spot.whole ? spot.name : spot.name + ', ' + spot.state) : '';      // always with its state, a ZIP code too
    await rpc('job_feed_save_prefs', { p_user: user, p: { title, ...sought(title), place: at, lat: spot && spot.lat, lon: spot && spot.lon, state: spot ? spot.state : '',
      miles: MILES.includes(+p.miles) ? +p.miles : 25, pay, pay_unit: p.pay_unit === 'hour' ? 'hour' : 'year', remote } });
    return good({ place: at });
  }

  // Is the job a person has open on another site also on the company's own site? The extension sends what is on their screen; nothing of it is kept.
  if (act === 'same') {
    const t = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), seen = { title: t(body.title, 200), company: t(body.company, 200), place: t(body.place, 120), remote: body.remote === true, text: t(body.text, 12000) }, key = firm(seen.company);
    if (seen.title.length < 3 || key.length < 2) return bad('job');
    const spot = seen.place ? await rpc('job_feed_place', { q: seen.place.split(',').slice(0, 2).join(',') }) : null, firms = [key]; for (let n = key.length - 1; n >= 6; n--) firms.push(key.slice(0, n));
    const r = sameJob(seen, await rpc('job_feed_firm', { p_firms: firms, p_state: spot ? spot.state : '', p_title: seen.title })), show = (j) => ({ ...row(j, null), url: j.url, system: j.system });
    if (!who.pro) return good({ answer: r.answer === 'found' || r.answer === 'maybe' ? r.answer : 'only' });      // free: yes or no. The job itself is found and opened on the page, where opening is counted
    return good(r.answer === 'found' ? { answer: 'found', job: show(r.best) } : r.answer === 'maybe' ? { answer: 'maybe', jobs: r.options.map(show) } : { answer: 'only' });
  }

  if (act === 'list') {
    if (!who.prefs) return good({ need: 'search', start: who.start, pro: who.pro });
    const now_ = who.pro && Array.isArray(body.not) ? body.not.slice(0, 60).filter((x) => Number.isSafeInteger(x) && x > 0) : [], out = [...new Set([...await appliedTo(rpc('job_feed_applications', { p_user: user })), ...now_])];      // read every time: a job the person just applied to is gone with the next look. not: jobs whose application is running right now, only the page knows them; treated the same for this one answer, nothing kept. Pro only: a free page has none
    const mine = resumes.length ? titlesOf(resumes[0].text) : [], looks = find(who.prefs.title, { mine }), again = sought(who.prefs.title, mine); if (flat(who.prefs.find) !== flat(again.find)) await rpc('job_feed_find_again', { p_user: user, p_title: who.prefs.title, p: again });      // a search saved before find.mjs knew more
    const { find: _, ...prefs } = who.prefs, types = looks.types && !looks.broad && looks.types.length > 1 ? looks.types : null; prefs.titles = types ? types.map((t) => shown(t.title)) : [who.prefs.title];
    // where: all, or only the jobs near the place, or only the remote ones. A side without jobs, or a search that is one-sided anyway, answers as all
    const sort = body.sort === 'new' ? 'new' : 'best', side = who.prefs.remote === 'also' && ['near', 'remote'].includes(body.where) ? body.where : 'all', can = who.pro && ['mark', 'only'].includes(body.can) ? body.can : '', which = (w) => ({ p_where: w, p_mix: w === 'all' && sort !== 'new', p_not: out, ...(can && { p_apply: can === 'only', p_first: can === 'mark' && sort === 'best' }) });      // can: Pro only. mark: say which jobs we can apply to, and put them first. only: nothing but those
    let kinds = types ? await byKind(types, { sort, side, type: Number.isInteger(body.type) && types[body.type] ? body.type : null, out, can }) : null;
    if (kinds && kinds.pool.jobs.length && closestOf(kinds.pool.jobs)) kinds = null;      // the closest jobs are of no kind they asked for
    let pool = kinds ? kinds.pool : await rpc('job_feed_pool', { p_user: user, p_max: POOL, ...which(side) }); const where = kinds ? kinds.where : pool.counts[side] ? side : 'all';
    if (!kinds && where !== side) pool = await rpc('job_feed_pool', { p_user: user, p_max: POOL, ...which('all') });
    const s = await scores(pool.jobs), levels = (j) => levelsOf(looks.types ? typeOf(looks, j.title).title : looks.titles.join(', ')), page = Math.min(1000, Math.max(0, Math.floor(+body.page) || 0));
    const away = (j) => { const m = j.remote ? null : miles(who.prefs, j); return { miles: m, far: j.step > 2 ? m : undefined }; }, est = guesser(ctx.pay, pool.jobs);      // est: our estimate where the company lists no pay. Only shown: no filter, order, match or application reads it
    if (s.left) return good({ checking: s.left });                       // the page asks again; nothing is shown half-checked
    const same = looks.level ? pool.jobs.filter((j) => j.step === 1 && levelTier(looks, j.title) === 0).length : null, closest = closestOf(pool.jobs), text = closest ? toldClosest(closest, who.prefs, looks, pool.jobs) : [told(looks, { ...pool, same }, who.prefs.miles), who.prefs.pay && pool.jobs.length && !pool.jobs.some((j) => j.pay_unit) && (pool.jobs.length > 1 ? 'None of these jobs lists its pay.' : 'This job does not list its pay.')].filter(Boolean).join(' '), base = { prefs, note: text || undefined, closest, offer: pool.total - pool.near - pool.far > 0 && closest !== 'place' || closest === 'work' ? undefined : offered(looks, who.prefs, mine), wider: !closest && (pool.near || pool.far) ? { exact: pool.total - (pool.near || 0) - (pool.far || 0), near: pool.near, far: pool.far } : undefined, pro: who.pro, apply: can ? pool.apply : undefined, total: pool.counts[where], where, counts: pool.counts, against: countedWith(resumes), resumes: resumes.map((r) => r.id), loaded_at: who.loaded_at, can_all: who.can_apply || undefined };      // can_all: how many open jobs in the whole list we can apply to, for everybody: the page says "over 30,000" from it
    const before = (a, b) => a.step - b.step || !!ours(b) - !!ours(a);      // Autopilot is the point of Pro: inside each step the jobs it can apply to come first, best match first among them
    const sorted = pool.jobs.map((j) => { const m = s.of.get(j.id), fit = levelFit(levels(j), j.title); return [j, rank(m, j, fit, looks, since), j.step, !!(m && (m.low || m.miss)) || !!(j.hard && j.hard.sr), rank(m, { ...j, posted: null }, fit, looks, since)]; }).sort((a, b) => a[2] - b[2] || b[1] - a[1] || a[0].id - b[0].id), mixed = mix(sorted, looks, (x) => x[2], (x) => x[0].title), order = kinds ? kinds.inTurn(sorted, (list) => (where === 'all' ? turns(list) : list)).map((x) => x[0]) : (where === 'all' ? turns(mixed) : mixed).map((x) => x[0]).sort((a, b) => (can === 'mark' ? before(a, b) : 0)), tag = (j) => (kinds ? { type: kinds.of(j) } : {});
    if (kinds) { base.types = types.map((t, key) => ({ key, title: shown(t.title), counts: kinds.counts[key], ...(resumes.length && kinds.weak(key, s.of) && { noResume: true }) })); if (kinds.type !== null) base.type = kinds.type; }
    if (!who.pro && !await rpc('job_feed_look', { p_user: user })) return bad('day', 403);
    const seen = who.pro ? null : new Set(await rpc('job_feed_opened', { p_user: user })), url = (j) => (!seen || seen.has(j.id) ? j.apply_url || j.url : undefined);
    // The newest 400 are sorted by match; anything older follows by date, so every job that fits can be reached page by page.
    const PAGE_ = ctx.page || PAGE, from = page * PAGE_, list = sort === 'new' ? pool.jobs : order; let jobs = list.slice(from, from + PAGE_), of = s.of;
    if (jobs.length < PAGE_ && pool.total > pool.jobs.length) { const skip = Math.max(from, pool.jobs.length), older = kinds ? await kinds.rows(skip, skip + PAGE_ - jobs.length) : (await rpc('job_feed_pool', { p_user: user, p_max: PAGE_ - jobs.length, p_skip: skip, ...which(where) })).jobs, theirs = await scores(older); of = new Map([...of, ...theirs.of]); jobs = jobs.concat(older); }
    return good({ ...base, sort, page, jobs: jobs.map((j) => row(j, of.get(j.id), { ...tag(j), est: est(j), url: url(j), ours: can ? ours(j) : undefined, ...away(j), level: levelSays(levels(j), j.title) || undefined })), more: Math.max(0, pool.total - from - jobs.length) });
  }

  /** Several kinds of work: every job of the search goes to the one kind its title is nearest to, so the kinds add up to the whole. Then the same as with one kind: the newest first few are scored.
   *  In the list the kinds take turns, so 4,000 software jobs never bury 50 data center jobs. */
  async function byKind(types, { sort, side, type, out, can }) {
    const found = await rpc('job_feed_titles', { p_user: user, p_not: out }), known = kindsOf(types), kind = (title) => { let k = known.get(title); if (k === undefined) known.set(title, k = types.indexOf(typeOf({ types }, title))); return k; };
    const all = can === 'only' ? found.filter((x) => x[5]) : found, zero = () => ({ all: 0, near: 0, remote: 0 }), counts = types.map(zero), whole_ = zero(); let rest = ctx.clock() + 20;
    for (const x of all) { x.k = kind(x[4]); for (const c of [counts[x.k], whole_]) { c.all++; c[x[2] ? 'remote' : 'near']++; } if (ctx.breathe && ctx.clock() > rest) { await ctx.breathe(); rest = ctx.clock() + 20; } }
    const c = type === null ? whole_ : counts[type], where = type !== null || c[side] ? side : 'all';      // a chosen kind keeps the chosen side, even an empty one: the page says so
    let ids = all.filter((x) => (type === null || x.k === type) && (where === 'all' || x[2] === (where === 'remote')));
    if (sort !== 'new') { const seen = new Map(), n = (x) => { const key = x[1] + ':' + x.k + ':' + x[2], i = (seen.get(key) || 0) + 1; seen.set(key, i); return i; }; ids = ids.map((x) => [x, n(x)]).sort((a, b) => a[0][1] - b[0][1] || (can === 'mark' ? !!b[0][5] - !!a[0][5] : 0) || a[1] - b[1]).map((x) => x[0]); }
    const rows = async (a, b) => { const part = ids.slice(a, b), step = new Map(part.map((x) => [x[0], x[1]])); return part.length ? (await rpc('job_feed_rows', { p_ids: part.map((x) => x[0]) })).map((j) => ({ ...j, step: step.get(j.id) })) : []; }, jobs = await rows(0, POOL), of = (j) => kind(j.title);
    const apply = can ? found.filter((x) => x[5] && (type === null || kind(x[4]) === type) && (where === 'all' || x[2] === (where === 'remote'))).length : undefined;
    return { type, where, counts, rows, of, pool: { jobs, apply, total: ids.length, counts: c, near: ids.filter((x) => x[1] === 2).length, far: ids.filter((x) => x[1] > 2).length },
      /** Is even the best of this kind a low match for every resume? Known only for kinds among the scored jobs. */
      weak: (key, scored) => { const m = jobs.filter((j) => of(j) === key).map((j) => scored.get(j.id)).filter(Boolean); return m.length > 0 && !m.some((x) => x.pct >= 40); },
      inTurn: (sorted, one) => { const out_ = [], steps = [...new Set(sorted.map((x) => x[2]))].sort((a, b) => a - b); for (const s of steps) { const lines = types.map((_, k) => one(sorted.filter((x) => x[2] === s && of(x[0]) === k))); for (let i = 0; lines.some((l) => i < l.length); i++) for (const l of lines) if (i < l.length) out_.push(l[i]); } return out_; } };
  }

  if (act === 'job' || act === 'check' || act === 'needs') {
    const id = typeof body.id === 'object' ? NaN : Number(body.id); if (!Number.isSafeInteger(id)) return bad('job');
    if (!who.pro && !await rpc('job_feed_open', { p_user: user, p_id: id })) return bad('day', 403);      // all three hand over what the list keeps back, so each of them counts; the same job again costs nothing
    const j = await rpc('job_feed_job', { p_id: id }); if (!j) return bad('gone', 404);
    // needs: for the match in My jobs, so its count is the same. posting: the employer's text, for the Tailor order. Asked for only when the person presses a button.
    if (act === 'needs') return good({ needs: j.needs, posting: [j.title + ' at ' + j.company + (j.city ? ', ' + j.city + ', ' + j.state : ''), j.posting || j.needs].filter(Boolean).join('\n\n') });
    if (act === 'check') {                                                // one other resume, picked by hand
      if (!uuid(body.resume)) return bad('resume');
      const r = await rpc('job_feed_resume', { p_user: user, p_id: body.resume }); if (!r) return bad('resume', 404);
      if (looks_) j.want = wanted(typeOf(looks_, j.title), j); return good({ match: { resume: r.id, ...whole(ctx.check, j, r, person(r), ctx.reasons ?? REASONS) } });
    }
    // is it still open? The employer's page is asked once, then the answer is good for 6 hours, for everybody
    let state = j.closed_at ? 'closed' : 'open';
    if (!j.closed_at && !(j.checked_at && Date.now() - Date.parse(j.checked_at) < CHECKED_FOR)) { const seen = await ctx.stillOpen(j.url, j.title); state = seen.state || seen; if (seen.apply) j.apply_url = seen.apply; if (state !== 'unknown' || seen.apply) await rpc('job_feed_seen', { p_id: id, p_open: state === 'unknown' ? null : state === 'open', p_apply: seen.apply || null }); }
    if (looks_) j.want = wanted(typeOf(looks_, j.title), j); const matches = resumes.map((r) => ({ resume: r.id, ...whole(ctx.check, j, r, person(r), ctx.reasons ?? REASONS) })), top = best(matches.map((m) => ({ resume: m.resume, pct: m.pct, have: m.have.length + m.mine.length, total: m.total })));
    return good({ job: { ...row(j, null), ours: who.pro ? ours(j) : undefined, est: guesser(ctx.pay)(j), original: j.title, url: j.apply_url || j.url, system: (j.apply_url && systemAt(j.apply_url)) || j.system, state, miles: miles(who.prefs, j) }, matches, best: top ? top.resume : null, against: countedWith(resumes), asks: matches.length ? undefined : asks(ctx.check, j.needs) });
  }
  return bad('action');
}
