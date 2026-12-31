// same.mjs (12-30): is a job a person looks at on LinkedIn, Indeed, ZipRecruiter, Glassdoor or Google also on the company's own site?
// The extension sends what the person has open: title, company, place, pay, text. Nothing is fetched from those sites.
//   sameJob(seen, candidates) -> { answer: 'found' | 'maybe' | 'only', best?, options? }
// A WRONG MATCH IS WORSE THAN NONE. "found" needs four things at once: the same company, the same town (or both remote), a title without a contradiction,
// and the same wording. Anything short of that is "maybe", and the person picks. candidates: rows of job_feed_jobs with their posting.
import { firm, tidy } from './sources.mjs';

const SHORT = { sr: 'senior', jr: 'junior', asst: 'assistant', assoc: 'associate', mgr: 'manager', mngr: 'manager', supv: 'supervisor', spec: 'specialist', rep: 'representative', eng: 'engineer', dev: 'developer', admin: 'administrative', tech: 'technician', coord: 'coordinator', dir: 'director', ft: 'fulltime', pt: 'parttime', cna: 'nursing assistant', rn: 'registered nurse', lvn: 'vocational nurse', lpn: 'practical nurse', ops: 'operations', mfg: 'manufacturing', maint: 'maintenance', '1st': 'first', '2nd': 'second', '3rd': 'third' };
// words that make it another job when only one side has them
const MATTERS = new Set('senior junior lead principal staff head chief director manager supervisor assistant associate intern internship trainee apprentice i ii iii iv v 1 2 3 4 first second third night nights day days evening evenings weekend weekends overnight prn perdiem parttime fulltime seasonal temporary contract remote hybrid bilingual spanish icu er or pediatric pediatrics oncology surgical cardiac emergency dialysis cdl forklift sales service'.split(' '));
const QUIET = new Set('a an and at for in of on or the to with job opening position role hiring now urgently immediate new join our team location store'.split(' '));
export function titleWords(title) {
  return new Set(String(title || '').toLowerCase().replace(/full[- ]?time/g, 'fulltime').replace(/part[- ]?time/g, 'parttime').replace(/per[- ]diem/g, 'perdiem').replace(/\$[\d.,k/ -]+(hr|hour|year|yr)?/g, ' ').replace(/#?\b\d{3,}\b/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').flatMap((w) => (SHORT[w] || w).split(' ')).filter((w) => w && !QUIET.has(w)));
}
/** 1 the same, 0 nothing in common. clash: a word that makes it another job stands on one side only */
export function titleLike(a, b, place = '') {
  const town = new Set(String(place).toLowerCase().split(/[^a-z]+/)), clean = (s) => new Set([...titleWords(s)].filter((w) => !town.has(w))), x = clean(a), y = clean(b), both = [...x].filter((w) => y.has(w)).length;
  const alone = [...x].filter((w) => !y.has(w)).concat([...y].filter((w) => !x.has(w)));
  return { like: both ? (2 * both) / (x.size + y.size) : 0, clash: alone.filter((w) => MATTERS.has(w)), onlyA: alone.filter((w) => x.has(w)), onlyB: alone.filter((w) => y.has(w)) };
}
/** "Advance Auto Parts, Inc", "Advance Auto Parts": 1. "Baylor Scott & White" and "Baylor Scott & White Health - Dallas": .9. Otherwise 0. */
export function firmLike(a, b) {
  const x = firm(a), y = firm(b); if (!x || !y) return 0; if (x === y) return 1;
  const [s, l] = x.length < y.length ? [x, y] : [y, x]; if (s.length >= 6 && l.startsWith(s)) return .9;
  const words = (v) => v.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter((w) => w.length > 2 && !/^(the|and|inc|llc|ltd|corp|company|group|holdings|services|solutions|usa)$/.test(w)), p = words(a), q = words(b), n = p.filter((w) => q.includes(w)).length;
  return n >= 2 && n >= Math.min(p.length, q.length) ? .85 : 0;
}
const words = (t) => tidy(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
export function runs(text, n = 5) { const w = words(text), out = new Set(); for (let i = 0; i + n <= w.length; i++) out.add(w.slice(i, i + n).join(' ')); return out; }
/** How much of the shorter text stands word for word in the other. -1: too little text to tell */
export function wording(a, b) { const x = a instanceof Set ? a : runs(a), y = runs(b), [s, l] = x.size < y.size ? [x, y] : [y, x]; if (s.size < 40) return -1; let n = 0; for (const r of s) if (l.has(r)) n++; return n / s.size; }

// A word that only one title has must at least stand in the other side's posting. "Uniform", "Android", store 4719: boards cut titles short, and the
// next branch or the sister job has the same text. If nobody mentions it, we do not know, and we say so.
const plainText = (t) => ' ' + words(t).flatMap((w) => (SHORT[w] ? [w, ...SHORT[w].split(' ')] : [w])).join(' ') + ' ';
// "7a-7p" and "7p-7a" are two jobs with the same words
const hours = (t) => (String(t || '').toLowerCase().match(/\d{1,2}(?::\d\d)?\s*[ap]\.?m?\.?\s*(?:-|–|to)\s*\d{1,2}(?::\d\d)?\s*[ap]/g) || []).map((x) => x.replace(/[^\dap-]/g, '')).sort().join();
const numbers = (t) => new Set((String(t || '').match(/\b\d{3,6}\b/g) || []));
function explained(seen, c, t) {
  if (hours(seen.title) && hours(c.title) && hours(seen.title) !== hours(c.title)) return false;
  const mine = plainText(seen.title + ' ' + seen.text), theirs = plainText(c.title + ' ' + c.posting), has = (text, w) => text.includes(' ' + w + ' ') || text.includes(' ' + w + 's ');
  if (!t.onlyB.every((w) => has(mine, w)) || !t.onlyA.every((w) => has(theirs, w))) return false;
  const p = numbers(seen.title), q = numbers(c.title); return [...q].every((n) => p.has(n) || mine.includes(' ' + n + ' ')) && [...p].every((n) => q.has(n) || theirs.includes(' ' + n + ' '));
}

const town = (p) => String(p || '').toLowerCase().split(',')[0].replace(/^(greater|city of|metro) |[- ](metro\w*|area|metropolitan area)$/g, '').replace(/^saint /, 'st ').replace(/[^a-z ]/g, '').trim();
export function sameJob(seen, candidates) {
  const own = runs(seen.text || ''), list = [], here = town(seen.place), far = !!seen.remote;
  for (const c of candidates) {
    const f = firmLike(seen.company, c.company); if (!f) continue;
    const t = titleLike(seen.title, c.title, [seen.place, c.city, c.state].join(' ')); if (t.like < .34) continue;
    const at = far && c.remote ? 'same' : !here ? 'unknown' : town(c.city) === here ? 'same' : 'other', w = wording(own, c.posting || '');
    if (at === 'other' && !(w > .8 && t.like > .6)) continue;                                        // another branch with the same text is another job
    const clashPay = seen.pay_max && c.pay_max && seen.pay_unit === c.pay_unit && (seen.pay_max < c.pay_max * .8 || seen.pay_max > c.pay_max * 1.25);
    list.push({ c, f, t, at, w, clashPay, score: f + t.like * 1.5 + Math.max(0, w) * 3 + (at === 'same' ? 1 : 0) - (t.clash.length ? 1 : 0) - (clashPay ? .5 : 0) });
  }
  if (!list.length) return { answer: 'only' };
  list.sort((a, b) => b.score - a.score); const [a, b] = list;
  const sure = a.at === 'same' && explained(seen, a.c, a.t) && a.f >= .9 && a.at === 'same' && a.w >= (a.t.onlyA.length + a.t.onlyB.length ? .92 : .7) && a.t.like >= .6 && !a.t.clash.length && !a.clashPay && !!seen.company;
  // two postings of one firm in one town that read alike: only the title can tell them apart, and it has to do so clearly
  const alone = !b || b.at !== 'same' || b.w < a.w - .15 || (a.t.like > b.t.like + .1 && !explained(seen, b.c, b.t));
  if (sure && alone) return { answer: 'found', best: a.c, how: { wording: +a.w.toFixed(2), title: +a.t.like.toFixed(2) } };
  const options = list.filter((x) => x.w > .35 || (x.t.like >= .75 && x.at !== 'other')).slice(0, 3); return options.length ? { answer: 'maybe', options: options.map((x) => x.c) } : { answer: 'only' };
}
