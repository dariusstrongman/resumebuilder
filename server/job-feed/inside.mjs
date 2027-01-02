// inside.mjs (12-30): the search that our own Autopilot asks, on this server only. The door is a second local socket (server.mjs, INSIDE=<path>); without that line there is no door.
//   POST /search {person, search: {title, place, miles, remote, pay, pay_unit}, resume, rules: {systems, exact, max_age_days, not_companies, pay_must_be_known}, applied: [{url, company, title}], page}
// The answer comes from core.mjs, the same file, order and number as the page. The search stands in the database only inside one short transaction that is always taken back (worker.mjs); nothing is kept or logged.
// Applying twice, or against a rule, is the worst that can happen here. So anything we cannot read refuses the whole question, and every doubt leaves the job out (on the page a doubt keeps it in).
import { createHash, randomUUID } from 'node:crypto';
import { answer } from '../../supabase/functions/_shared/job-feed/core.mjs';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs';
import '../../assets/job-care.js';      // the signs of a fake job: the same file as on the page and on the apply server
export const PAGE = 100, HOUR = 120, AT_ONCE = 1, BYTES = 1000000, TOP = 20;
const plain = (o) => !!o && typeof o === 'object' && !Array.isArray(o), REMOTE = ['no', 'also', 'only'];
const SYSTEMS = new Set('adp amazon apple applicantpro applicantstack applitrack apploi ashby avature bamboohr betterteam brassring breezy career_site careerplug catsone clearcompany comeet cornerstone crelate dayforce edjoin eightfold gem google gr8people greenhouse gusto hireology hiretrue hiringthing icims isolved_hire jazzhr jobscore jobvite lever manatal meta neogov oracle paradox paradox_olivia paycom paycor paylocity pageup peopleadmin phenom pinpoint recruiterbox recruiterflow recruitee rippling smartrecruiters successfactors talentbrew taleo taleo_enterprise teamtailor tesla ukg workable workday zoho_recruit'.split(' '));      // the names in the list; a slip is refused, not answered with nothing

const only = (o, keys) => Object.keys(o).find((k) => !keys.includes(k));
/** A company the person ruled out, as a pattern on the plain name (job_feed_name in schema.mjs): it stands at the start of the name or of a part of it, as whole words, spelled together or apart.
 *  "Amazon": Amazon.com Services LLC, Amazon Fulfillment, Careers at Amazon, Whole Foods (Amazon). Not Amazonia Foods, not Rio Amazon Tours. */
const LEGAL = /^(?:llc|inc|incorporated|corp|corporation|co|company|companies|ltd|limited|lp|llp|plc|gmbh|usa|us)$/, WIDE = /^(?:group|holdings?|platforms|stores|services|international|global|enterprises)$/, PLAIN = /^(?:general|national|american|united|first|global|international|universal|advanced|premier|professional|medical|health|care|home|community|city|state|public|business|total|best|new|great)$/;
/** The words that make the name: "Meta Platforms, Inc." is meta, "The Acme Group" acme. "General Services" stays whole: "general" alone names nobody. */
function core(company) {
  const words = company.replace(/[™℠®]/g, '').normalize('NFKD').toLowerCase().replace(/\.(com|net|org|io|ai)\b/g, ' $1').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && w !== 'and'); if (words[0] === 'the' && words.length > 1) words.shift();
  for (;;) { const last = words.at(-1); if (words.length > 1 && (LEGAL.test(last) || (last === 'com' && !PLAIN.test(words[0])) || (WIDE.test(last) && !(words.length === 2 && PLAIN.test(words[0]))))) words.pop(); else return words; }
}
export function named(company) {
  const all = [company, ...(/[,;]/.test(company) ? company.split(/[,;]/) : [])].map(core).filter((w) => w.length && !LEGAL.test(w.join('')));      // "Amazon, Walmart" in one line: the whole and each part
  return [...new Set(all.map((w) => [...w.join('')].join('[ ;]*')))].map((x) => x + '( ?s)?( |$)').join('|');
}
/** Reads what was asked. why: the part that is wrong, what: the word or row in it. */
export function read(b) {
  const no = (why, what) => ({ why, ...(what !== undefined && { what }) }); if (!plain(b)) return no('body'); const { search: s, rules: r = {}, applied: a = [], page = 0 } = b; let x;
  if ((x = only(b, ['person', 'search', 'resume', 'rules', 'applied', 'page']))) return no('body', x);
  if (typeof b.person !== 'string' || b.person.length < 8 || b.person.length > 200) return no('person');
  if (!plain(s)) return no('search'); if ((x = only(s, ['title', 'place', 'miles', 'remote', 'pay', 'pay_unit']))) return no('search', x);
  if (typeof s.title !== 'string' || s.title.includes('\0') || s.title.trim().length < 2 || s.title.length > 400) return no('title');
  if (!REMOTE.includes(s.remote)) return no('place', 'remote'); if (s.remote !== 'only' && (typeof s.place !== 'string' || s.place.includes('\0') || !s.place.trim() || s.place.length > 80)) return no('place', 'place'); if (s.remote !== 'only' && ![10, 25, 50, 100].includes(s.miles)) return no('place', 'miles');
  if (s.pay != null && (typeof s.pay !== 'number' || !(s.pay > 0 && s.pay < 10000000) || !['hour', 'year'].includes(s.pay_unit))) return no('pay');
  if (typeof b.resume !== 'string' || b.resume.trim().length < 50) return no('resume');
  const names = (v, n) => v === undefined || (Array.isArray(v) && v.length <= n && v.every((y) => typeof y === 'string' && y.trim() && y.length <= 80)), yes = (v) => v === undefined || typeof v === 'boolean';
  if (!plain(r)) return no('rules'); if ((x = only(r, ['systems', 'exact', 'max_age_days', 'not_companies', 'pay_must_be_known', 'min_match']))) return no('rules', x);
  if (r.min_match !== undefined && r.min_match !== 0) return no('rules', 'min_match');      // every job says its pct: the caller compares
  if (!names(r.systems, 30) || (r.systems || []).some((y) => !SYSTEMS.has(y))) return no('rules', 'systems'); if (!yes(r.exact)) return no('rules', 'exact'); if (!yes(r.pay_must_be_known)) return no('rules', 'pay_must_be_known');
  if (r.max_age_days != null && !(Number.isInteger(r.max_age_days) && r.max_age_days >= 0 && r.max_age_days <= 365)) return no('rules', 'max_age_days');
  const out = names(r.not_companies, 200) ? (r.not_companies || []).map(named) : ['']; if (out.some((y) => !y)) return no('rules', 'not_companies');
  if (!Array.isArray(a) || a.length > 5000) return no('applied'); const links = [], pairs = [];
  for (const [i, row] of a.entries()) {      // a row must be able to find its job: by a web address, or by company and title
    if (!plain(row) || only(row, ['url', 'company', 'title']) || ['url', 'company', 'title'].some((k) => row[k] != null && (typeof row[k] !== 'string' || row[k].includes('\0')))) return no('applied', i);
    const url = (row.url || '').trim(), co = firm((row.company || '').slice(0, 300)), t = (row.title || '').trim().slice(0, 300); if (url && (!/^https?:\/\/[^/?#\s]+\.[^/?#\s]/i.test(url) || url.length > 3000)) return no('applied', i);
    if (url) links.push(url); if (co && /[\p{L}\p{N}]/u.test(t)) pairs.push({ firm: co, name: core(row.company.slice(0, 300)).join(' '), title: t }); else if (!url) return no('applied', i);
  }
  if (!Number.isInteger(page) || page < 0 || page > 1000) return no('page');
  return { search: { title: s.title, place: s.remote === 'only' ? '' : s.place, miles: s.miles, remote: s.remote, pay: s.pay ?? null, pay_unit: s.pay_unit }, resume: [...b.resume.replace(/\0/g, '').slice(0, 100000)].slice(0, 50000).join(''), page,
    rules: { systems: r.systems || null, exact: r.exact !== false, days: r.max_age_days ?? null, names: out.length ? '(^|; | (by|at|for|via|an|dba|aka|formerly) )((the|a|an|at|by|for|with|careers|jobs|team|part|of) )*(' + out.join('|') + ')' : null, pay: r.pay_must_be_known === true, links, pairs } };
}

/** call: one question to the database. pool(name, user, prefs, args): the ruled question to the list, asked with the search written down and taken back in the same breath. Between two questions nothing is held, so the nightly change of the list never waits for our counting. */
export async function search(q, { call, pool, check, clock, turn, breathe }) {
  const user = randomUUID(), known = new Map(), steps = new Map(), scores = new Map(), end = clock() + TOP * 1000, resumes = [{ id: user, text: q.resume, stamp: createHash('md5').update(q.resume).digest('hex') }]; let prefs = null;
  const rpc = async (name, args) => {
    switch (name) {
      case 'job_feed_person': return { ...(await call('job_feed_who', { p_user: user })), prefs, pro: true, start: null, resumes: args.p_resumes ? resumes : [] };
      case 'job_feed_applications': return [];      // the rows are a rule here (links, pairs), with the doubt on the other side
      case 'job_feed_save_prefs': prefs = args.p; return;
      case 'job_feed_find_again': prefs = { ...prefs, families: args.p.families, find: args.p.find }; return;
      case 'job_feed_pool': { const p = await pool('job_feed_pool_ruled', user, prefs, { ...args, p: q.rules }); for (const j of p.jobs) { known.set(j.id, j); steps.set(j.id, j.step); } return p; }
      case 'job_feed_titles': { const p = await pool('job_feed_titles_ruled', user, prefs, { ...args, p: q.rules }); for (const x of p) steps.set(x[0], x[1]); return p; }      // several kinds of work: the same rules
      case 'job_feed_brief': case 'job_feed_rows': { if (args.p_ids.some((id) => !steps.has(id))) throw Object.assign(new Error(name), { code: 'not-ruled' }); const p = await call(name, args); if (name === 'job_feed_rows') for (const j of p) known.set(j.id, j); return p; }      // only jobs that came through the rules
      case 'job_feed_scores_get': return args.p_ids.map((id) => scores.get(id)).filter(Boolean);
      case 'job_feed_scores_put': for (const s of args.p) scores.set(s.job, s); return;
      case 'job_feed_place': return call(name, args);
      default: throw Object.assign(new Error(name), { code: 'not-allowed' });
    }
  }, ctx = { rpc, check, clock, turn, breathe, page: PAGE, stillOpen: async () => 'unknown' };
  const kept = await answer(ctx, user, { action: 'save', prefs: q.search }); if (!kept.body.ok) return { status: kept.status === 403 ? 503 : kept.status, body: { ok: false, why: kept.status === 403 ? 'busy' : kept.body.why } };
  for (;;) {
    const { status, body } = await answer(ctx, user, { action: 'list', page: q.page }); if (!body.ok) return { status, body: { ok: false, why: body.why } };
    if (body.checking) { if (clock() > end) return { status: 503, body: { ok: false, why: 'busy' } }; continue; }
    // Autopilot never sees the posting's words, so what they say about money, papers and chat apps is looked at here. One that cannot be read is no clean one: it says so, and is left out there
    const signs = new Map(); for (const j of body.jobs) { const whole = await call('job_feed_job', { p_id: j.id }).catch(() => null); signs.set(j.id, whole ? globalThis.ATSJobCare.signs({ ...whole, text: whole.posting || whole.needs || '' }).map((x) => x.say) : ['Nobody could read its posting.']); if (breathe) await breathe(); }
    return { status: 200, body: { ok: true, page: body.page, total: body.total, more: body.more, counts: body.counts, place: body.prefs.place, types: body.types, note: body.note, loaded_at: body.loaded_at,
      jobs: body.jobs.map((j) => ({ id: j.id, url: j.url, title: j.title, company: j.company, place: j.place, remote: j.remote, miles: j.miles ?? null, pay_min: j.pay_min, pay_max: j.pay_max, pay_unit: j.pay_unit, kind: j.kind, shift: j.shift, posted: j.posted, system: known.get(j.id)?.system || '', step: steps.get(j.id) ?? null, type: j.type,      // 1: the typed job, inside the chosen miles
        pct: j.pct, have: j.have, total: j.total, level: j.level, signs: signs.get(j.id) })) } };
  }
}

/** So many asks an hour for each person, one at a time over all, so members on the page always have the other thread. The key is only counted, as a hash, and forgotten after the hour. */
export function gate({ now = Date.now, hour = HOUR, atOnce = AT_ONCE } = {}) {
  const asked = new Map(); let busy = 0;
  return { in(person) { const k = createHash('sha256').update(person).digest('base64'), t = now(); for (const [x, v] of asked) if (t - v.t >= 3600000) asked.delete(x); let v = asked.get(k); if (!v) asked.set(k, v = { t, n: 0 });
    if (v.n >= hour) return { wait: Math.ceil((v.t + 3600000 - t) / 1000) }; if (busy >= atOnce) return { wait: 2 }; v.n++; busy++; return { out: () => { busy--; } }; } };
}
