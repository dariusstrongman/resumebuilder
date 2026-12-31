// filters.mjs (12-30): the filters of a search. All of them optional; a search without them is exactly the search from before.
//   readFilters(prefs) -> null (none), { bad: 'which one' } or { hours, shift, level, days, never, keep_no_pay: false, q }      what is saved; q: "never show" as patterns for the database, not sent to the page
//   unlistedOf(filters, job) -> what the posting does not say of what was asked: ['hours', 'shift', 'level'], for "not listed" on the card. Never a guess: such a job stays, under those that say it
import { levelOf } from './level.mjs';
import { firm } from './sources.mjs';
/** How far, in miles: any whole number a person types. Nothing else is guessed into one. */
export const FAR = 250, isMiles = (v) => Number.isInteger(v) && v >= 1 && v <= FAR;
export const HOURS = { full: 'Full time', part: 'Part time' }, SHIFT = { day: 'Days', evening: 'Evenings', night: 'Nights', weekend: 'Weekends' }, LEVEL = { entry: [0, 1], lead: [2], manager: [3], director: [4, 5] }, DAYS = [1, 3, 7], NEVER = 30;

/** A company the person ruled out, as a pattern on the plain name (job_feed_name in migrations/job_feed.sql): it stands at the start of the name or of a part of it, as whole words, spelled together or apart.
 *  "Amazon": Amazon.com Services LLC, Amazon Fulfillment, Careers at Amazon, Whole Foods (Amazon). Not Amazonia Foods, not Rio Amazon Tours. */
const LEGAL = /^(?:llc|inc|incorporated|corp|corporation|co|company|companies|ltd|limited|lp|llp|plc|gmbh|usa|us)$/, WIDE = /^(?:group|holdings?|platforms|stores|services|international|global|enterprises)$/, PLAIN = /^(?:general|national|american|united|first|global|international|universal|advanced|premier|professional|medical|health|care|home|community|city|state|public|business|total|best|new|great)$/;
/** The words that make the name: "Meta Platforms, Inc." is meta, "The Acme Group" acme. "General Services" stays whole: "general" alone names nobody. */
export function core(company) {
  const words = company.replace(/[™℠®]/g, '').normalize('NFKD').toLowerCase().replace(/\.(com|net|org|io|ai)\b/g, ' $1').replace(/[\u0300-\u036f'’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w && w !== 'and'); if (words[0] === 'the' && words.length > 1) words.shift();
  for (;;) { const last = words.at(-1); if (words.length > 1 && (LEGAL.test(last) || (last === 'com' && !PLAIN.test(words[0])) || (WIDE.test(last) && !(words.length === 2 && PLAIN.test(words[0]))))) words.pop(); else return words; }
}
export function named(company) {
  const all = [company, ...(/[,;]/.test(company) ? company.split(/[,;]/) : [])].map(core).filter((w) => w.length && !LEGAL.test(w.join('')));      // "Amazon, Walmart" in one line: the whole and each part
  return [...new Set(all.map((w) => [...w.join('')].join('[ ;]*')))].map((x) => x + '( ?s)?( |$)').join('|');
}

const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** "commission" also hides "commissions"; whole words only, whatever stands between them. */
const inTitle = (x) => { const w = x.toLowerCase().split(/[^\p{L}\p{N}+#]+/u).filter(Boolean); return w.length ? w.map(esc).join('[^[:alnum:]+#]+') + (/[a-z]{3}$/.test(w.at(-1)) ? '(s|es)?' : '') : ''; };
export function readFilters(p) {
  const f = {}, set = (k, all) => { const v = p[k]; if (v === undefined || v === null || (Array.isArray(v) && !v.length)) return true; if (!Array.isArray(v) || v.length > 10 || v.some((x) => typeof x !== 'string' || !Object.hasOwn(all, x))) return false; const l = Object.keys(all).filter((x) => v.includes(x)); if (l.length < Object.keys(all).length) f[k] = l; return true; };      // all of them chosen says the same as none
  for (const [k, all] of [['hours', HOURS], ['shift', SHIFT], ['level', LEVEL]]) if (!set(k, all)) return { bad: k };
  if (p.days !== undefined && p.days !== null) { if (!DAYS.includes(p.days)) return { bad: 'days' }; f.days = p.days; }
  if (p.never !== undefined && p.never !== null) {
    if (!Array.isArray(p.never) || p.never.length > NEVER || p.never.some((x) => typeof x !== 'string' || x.length > 60 || x.includes('\0'))) return { bad: 'never' };
    const l = [...new Map(p.never.map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).map((x) => [x.toLowerCase(), x])).values()], t = l.map(inTitle); if (t.some((x) => !x)) return { bad: 'never' };
    if (l.length) { const c = l.map((x) => [named(x), firm(core(x)[0] || '')]).filter((x) => x[0] && x[1]); f.never = l; f.q = { title: '(^|[^[:alnum:]+#])(' + t.join('|') + ')($|[^[:alnum:]+#])', ...(c.length && { name: '(^|; | (by|at|for|via|an|dba|aka|formerly) )((the|a|an|at|by|for|with|careers|jobs|team|part|of) )*(' + c.map((x) => x[0]).join('|') + ')', first: [...new Set(c.map((x) => x[1]))].join('|') }) }; }
  }
  if (p.keep_no_pay !== undefined && p.keep_no_pay !== null) { if (typeof p.keep_no_pay !== 'boolean') return { bad: 'keep_no_pay' }; if (!p.keep_no_pay) f.keep_no_pay = false; }
  return Object.keys(f).length ? f : null;
}
export function unlistedOf(f, j) {
  if (!f) return undefined; const l = [f.hours && !Object.values(HOURS).includes(j.kind) && 'hours', f.shift && !j.shift && 'shift', f.level && levelOf(j.title) === null && 'level'].filter(Boolean); return l.length ? l : undefined;
}
