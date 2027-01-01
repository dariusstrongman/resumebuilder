// locked.mjs (12-31): which of the jobs a free person does not get may be named by their title, and which must not because the title gives the company away.
// Used by core.mjs, which sends the title, the match and the distance (or Remote) of these and nothing else. In doubt a job is left out: there are hundreds to choose from.
export const LOCKED = 5;
const plain = (t) => String(t || '').normalize('NFKD').replace(/[\u0300-\u036f'’.™®℠]/g, '').toLowerCase().replace(/&/g, ' and ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const EMPTY = new Set('a an and at by co corp corporation company for group holdings in inc incorporated limited llc llp lp ltd of on or plc the to us usa with'.split(' '));
// the hiring systems' own names say nothing about the employer
const SYSTEMS = /(?:^|\.)(?:greenhouse\.io|lever\.co|ashbyhq\.com|myworkdayjobs\.com|myworkdaysite\.com|icims\.com|smartrecruiters\.com|workable\.com|ultipro\.com|ukg\.net|adp\.com|paycor\.com|paylocity\.com|paycomonline\.net|oraclecloud\.com|taleo\.net|jobvite\.com|breezy\.hr|bamboohr\.com|applytojob\.com|recruitee\.com|successfactors\.com|dayforcehcm\.com)$/, WAYS = new Set('www jobs job careers career boards job boards apply search en us en-us com net org io co external recruiting hiring j o p details view'.split(' '));
/** The employer's name as the address of the posting writes it: the host without the hiring system, and the first part of the path. */
function inLink(url) { try { const u = new URL(url), host = u.hostname.replace(SYSTEMS, '').split('.').slice(0, -1), own = SYSTEMS.test(u.hostname) ? u.hostname.replace(SYSTEMS, '').split('.').concat(u.pathname.split('/')[1] || '') : host; return own.flatMap((x) => [x, ...x.split(/[-_]/)]).map((x) => plain(x).replace(/ /g, '')).filter((x) => x.length >= 3 && !WAYS.has(x) && !/^wd\d+$/.test(x)); } catch { return []; } }
/** Does this title say, or nearly say, who the employer is? */
export function named(title, company, urls = []) {
  const t = plain(title), words = t.split(' '), set = new Set(words), flat = words.join(''), c = plain(company), parts = c.split(' ').filter((x) => x && !EMPTY.has(x));
  if (!parts.length) return true;                                                                  // a company we cannot read cannot be looked for
  if (parts.some((x) => set.has(x) || (x.length >= 4 && flat.includes(x)))) return true;            // any word of its name, also written together
  if (flat.includes(parts.join('')) || (parts.join('').length >= 4 && flat.includes(c.replace(/ /g, '')))) return true;
  const first = [c.split(' ').map((x) => x[0]).join(''), parts.map((x) => x[0]).join('')]; if (first.some((x) => x.length >= 2 && set.has(x))) return true;      // IBM for its full name
  const links = urls.filter(Boolean).flatMap(inLink); return links.some((x) => flat.includes(x) || words.some((w) => w.length >= 5 && x.includes(w)));      // "Old Navy" in a title of Gap, whose page is at oldnavy
}
export const locked = (jobs, most) => { const out = []; for (const j of jobs) { if (!named(j.title, j.company, [j.url, j.apply_url])) out.push(j); if (out.length >= most) break; } return out; };
