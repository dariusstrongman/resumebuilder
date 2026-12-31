// twins.mjs (12-30): one opening that stands in the list twice, under two names of the same employer (its own site and its hiring system, "PNC" and
// "For nearly 160 years, PNC"). Always the same title and town first, and then one of these, never less:
//   number   the same requisition number in both addresses, on two different sites
//   words    the whole posting is the same, word for word (60 words or more)
//   names    one company name is inside the other, on two different sites, and at least 95 of 100 five-word pieces of the posting are the same
// Two openings of one hiring system that only look alike stay: another shop, another owner. Measured on the real list of December 30 before it was written.
import { createHash } from 'node:crypto';
import { firm } from '../../supabase/functions/_shared/job-feed/sources.mjs';
const words = (t) => t.toLowerCase().match(/[a-z0-9]+/g) || [], short = (s) => createHash('sha1').update(s).digest('base64').slice(0, 14);
/** The requisition numbers in the path of an address: "/job/R0069534", "/Laborer_R-189944-1". Never from after the "?": those are the employer's own numbers. */
export function numbers(url) { let p; try { p = new URL(url).pathname; } catch { return []; } return p.split('/').map((s) => /(?:^|_)([a-z]{0,5}[-_]?\d{4,})(?:-\d{1,2})?$/i.exec(s)?.[1].toLowerCase().replace(/[^a-z0-9]/g, '')).filter((s) => s && s.length >= 5); }
const host = (u) => { try { return new URL(u).hostname; } catch { return ''; } };
/** How much a company name looks like the name of a page or a slogan; the lowest stays */
export const odd = (c) => (/\b(careers?|careersite|job board|jobs|portal|site|external|internal|recruit\w*|talent|page)\b/i.test(c) ? 4 : 0) + (/^for |\d{2,}|[|:]/i.test(c) ? 4 : 0) + (/\(|, /.test(c) ? 1 : 0) + (c.split(' ').length > 6 ? 2 : 0) + (c.length > 3 && c === c.toUpperCase() ? 1 : 0);
export const key = (j) => short(j.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + '|' + j.city + '|' + j.state);
export const card = (j) => { const w = words(j.posting); return { id: j.id, firm: firm(j.company), odd: odd(j.company), host: host(j.url), numbers: numbers(j.url), text: w.length >= 60 ? short(w.join(' ')) : '', easy: !/phenom|eightfold|career_site/.test(j.system) }; };
const related = (a, b) => a.host !== b.host && Math.min(a.firm.length, b.firm.length) >= 4 && (a.firm.includes(b.firm) || b.firm.includes(a.firm));
const pieces = (t) => { const w = words(t), s = new Set(); for (let i = 0; i + 5 <= w.length; i++) s.add(w.slice(i, i + 5).join(' ')); return s; };
export function alike(a, b) { const x = pieces(a), y = pieces(b); let n = 0; for (const p of x) if (y.has(p)) n++; const all = x.size + y.size - n; return all > 50 && n / all >= .95; }
/** group: cards with the same key. post(id): the posting. Gives back the ids that go, each with the reason. */
export function twins(group, post) {
  const kept = [], gone = []; group = group.slice().sort((a, b) => a.odd - b.odd || b.easy - a.easy || a.id - b.id);
  for (const c of group) {
    let why = ''; for (const k of kept) { why = k.host !== c.host && k.numbers.some((x) => c.numbers.includes(x)) ? 'number' : c.text && c.text === k.text ? 'words' : related(k, c) && post(k.id) && post(c.id) && alike(post(k.id), post(c.id)) ? 'names' : ''; if (why) break; }
    if (why) gone.push([c.id, why]); else kept.push(c);
  }
  return gone;
}
/** Two looks at the finished list: first the cards of all, then the postings of the few that need reading. each(): a fresh walk over the lines */
export async function find(each) {
  const all = new Map(), need = new Set(), text = new Map(), gone = new Map();
  for await (const l of each()) { const j = JSON.parse(l), k = key(j), c = card(j); const g = all.get(k); if (g) g.push(c); else all.set(k, [c]); }
  for (const [k, g] of all) if (g.length < 2) all.delete(k); else for (const a of g) for (const b of g) if (a.id < b.id && related(a, b)) { need.add(a.id); need.add(b.id); }
  for await (const l of each()) if (need.has(+/^\{"id":(\d+)/.exec(l)[1])) { const j = JSON.parse(l); text.set(j.id, j.posting); }
  for (const g of all.values()) for (const [id, why] of twins(g, (i) => text.get(i))) gone.set(id, why);
  return gone;
}
