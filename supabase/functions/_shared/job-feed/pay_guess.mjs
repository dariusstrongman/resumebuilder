// pay_guess.mjs (12-31): an honest estimate for a job that lists no pay, from jobs of the same kind that do list it.
//   build(rows) -> a small table, made once a day with the list.   guess(table, job) -> { lo, hi, unit, area, place, n } or null
// A group is: kind of work (the words of the title) x level x area (around a large city, then the state, then the US). The estimate is the middle half of what
// the group lists. Too few jobs, too few companies, or pay that differs too much: no estimate, and the page keeps saying "Not listed".
// Every pay is first put on one US level, place by place (placeOf), so a small town learns from everywhere without being priced like a large city.
// Tested on hidden companies and left out (1-1): a number for each occupation in each place, groups by federal occupation, and the federal wage levels themselves (today's listings are within 1 percent of May 2025, and closer to the pay of hidden jobs).
// It is OURS, never the company's: it lives in its own field (est), and pay_min, pay_max, pay_unit stay empty. Nothing that filters, sorts, matches, applies or writes reads est.
import { levelOf } from './level.mjs';

export const RULE = { jobs: 10, firms: 5, wide: 1.55, near: .74, keep: .65, split: .3, aim: .81, least: .7, last: .75, lastAim: .82, own: 1.6, ownKeep: .85, miles: 45 };
const YEAR = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
// what nobody earns in a full year of work in the US: a wrong unit, a sign-on bonus or a typing mistake
const LOW = 15080, HIGH = 600000;
const STATES = 'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming'.split(' ');
const CODES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA TN TX UT VT VA WA WI WY'.split(' ');
const NAMES = Object.fromEntries([...'Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Tennessee,Texas,Utah,Vermont,Virginia,Washington,Wisconsin,Wyoming'.split(',').map((n, i) => [CODES[i], n]), ['DC', 'Washington, DC'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['WV', 'West Virginia']]);
const SAME = { purchaser: 'buyer', buyers: 'buyer', engineers: 'engineer', electricians: 'electrician', sr: 'senior', jr: 'junior', asst: 'assistant', assoc: 'associate', mgr: 'manager', supv: 'supervisor', rep: 'representative', reps: 'representative', eng: 'engineer', tech: 'technician', techs: 'technician', rn: 'registered nurse', lpn: 'licensed practical nurse', lvn: 'licensed practical nurse', cna: 'certified nursing assistant', np: 'nurse practitioner', admin: 'administrative', hha: 'home health aide', pct: 'patient care technician', csr: 'customer service representative', dsp: 'direct support professional', ft: '', pt: '', nurses: 'nurse', drivers: 'driver', caregivers: 'caregiver', teachers: 'teacher', associates: 'associate', managers: 'manager', assistants: 'assistant', technicians: 'technician' };
// not the kind of work: when, how much, how soon, and the level, which is its own part of the group
const QUIET = new Set(('a an and at for in of on or the to with per by our we you new now hiring immediate immediately urgently urgent need needed wanted join team opening openings position positions job jobs role career opportunity location locations store city area region usa us united states '
  + 'full part time fulltime parttime prn diem perdiem temporary temp seasonal permanent contract casual flexible flex remote hybrid onsite site home based shift shifts day days night nights evening evenings weekend weekends overnight morning afternoon am pm noc hour hours hourly hr hrs week weekly daily year pay rate salary bonus sign up paid start starting benefits '
  + 'senior junior lead principal entry level i ii iii iv v 1st 2nd 3rd first second third experienced bilingual spanish speaking m f d w').split(' '));
// a day care and a school both look for a teacher, and the school pays about twice as much: two kinds of work
const EARLY = /pre-?school|\bpre-?k\b|infant|toddler|child ?care|day ?care|early (child|learn|head)|nursery|montessori/i, SCHOOL = /elementary|(middle|high|upper|lower|secondary|public|charter) school|school teacher|\bgrades?\b|\bk-?\d|kindergarten|special ed|math|science|english|history|social studies|spanish|music|\bart\b|\besl\b|bilingual|physical ed/i;
// the license sets this pay, not the words around it: a "charge nurse" can be an RN or an LPN
const LICENSED = new Set(['registered-nurse', 'licensed-practical-nurse', 'nurse-practitioner']);
const wordsOf = (title, place = '') => {
  const own = new Set(String(place).toLowerCase().split(/[^a-z]+/).filter(Boolean)); let t = String(title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']s\b/g, 's').replace(/\bc\.n\.a\b\.?/g, 'cna').replace(/\br\.n\b\.?/g, 'rn').replace(/\b(data|call|contact) ?(center|centre)s?\b/g, '$1center').replace(/\$[\d.,k/ -]+/g, ' ');
  return t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' | ').split(/\s[-–—]+\s|[|,:;/–—•]|\s-|-\s| at | in | for | with /).map((part) => part.split(/[^a-z0-9+#&.]+/).flatMap((w) => (Object.hasOwn(SAME, w) ? SAME[w].split(' ') : [w])).filter((w) => w && !/^[\d.&]+$|\d{2}/.test(w) && !QUIET.has(w) && !own.has(w) && !STATES.includes(w))).filter((p) => p.length);
};
/** The names a job can go by, the closest first: its whole title, then its last words ("night shift certified nursing assistant" is also a "nursing assistant"), then its family. */
export function kindsOf(title, family, place) {
  const parts = wordsOf(title, place), out = [], put = (w) => { const k = w.join(' '); if (k.length > 2 && !out.includes(k)) out.push(k); };
  const p = parts[0] || []; if (parts.length > 1) put([...p, '/', ...parts[1]].slice(0, 7)); if (p.length) { put(p.slice(0, 7)); for (const n of [3, 2]) if (p.length > n) { put(p.slice(-n)); } }
  if (family === 'teacher') family = EARLY.test(title) ? 'teacher, early years' : SCHOOL.test(title) ? 'teacher, school' : family;
  if (family) LICENSED.has(family) ? out.unshift('~' + family) : out.push('~' + family); return out;
}
// Fields of work for the wide range: what the page calls it | the words of a title. The first that fits
const FIELDS = `physician|physician|surgeon|[a-z]+(olog|iatr)ist|periodont|orthodont|psychiatrist|radiologist|anesthesiolog|hospitalist|dentist|pharmacist|optometrist
nursing|nurse|nursing|\\brn\\b|\\blpn\\b|\\blvn\\b|\\bcna\\b|\\baprn\\b
data center|data ?cent(er|re)s? ([a-z0-9]+ ){0,3}(tech|technician|operator)\\b
purchasing|purchas|buyer|procure|sourcing|supply chain|vendor manage|category manager|materials manag|contract (admin|special|manag)|contracts
software and data|software|developer|programmer|devops|data (scien|engineer|analy|arch)|machine learning|\\bai\\b|cloud|full ?stack|front ?end engineer|back ?end|\\bsre\\b|\\bqa\\b|\\bsap\\b|salesforce|cyber|information security|solutions? architect|systems? architect|database|scrum|product (manager|owner)
IT|\\bit\\b|help ?desk|desktop|network|systems? (admin|engineer|analyst|technician)|information technology|information systems|telecom|computer
therapy|therap|patholog|rehab|slp\\b|\\bpta\\b|\\bcota\\b|audiolog
lab and imaging|radiolog|sonograph|ultrasound|\\bmri\\b|\\bct\\b|x ?ray|imaging|laborator|\\blab\\b|phlebot|histo|cytol|scientist|research|chemist|biolog|microbio
counseling and social work|counsel(or|ing)|social work|case manage|case worker|behavior|mental health|psycholog|clinician|peer|recovery|substance|youth|child welfare|family support|advocate|residential
health care support|\\bcma\\b|\\bchhas?\\b|\\baide\\b|aemt\\b|biomed|groomer|kennel|animal|patient|clinic|health|surgical|sterile|dental|pharmacy|ophthalm|optic|veterinar|\\bvet\\b|care|hospice|emt\\b|paramedic|dietit|nutrition
legal|attorney|lawyer|paralegal|legal|counsel\\b|litigation|compliance|regulatory
human resources|human resource|\\bhr\\b|recruit|talent|payroll|benefits|people|training|trainer|learning
finance and accounting|account(ant|ing)|audit|tax|financ|controller|bookkeep|treasur|credit|loan|mortgage|bank|teller|underwrit|actuar|claims|insurance|billing|collections?|analyst|accounts
marketing and design|market|brand|content|social media|communicat|public relations|graphic|design|creative|writer|editor|photograph|video|digital|seo|media
construction|construct|superintendent|estimator|carpent|mason|concrete|roof|drywall|paint|framing|foreman|surveyor|inspector|labor|glaz|flooring|civil
skilled trades|electric|plumb|hvac|refriger|weld|pipefit|millwright|boiler|elevator|low voltage|lineman|instrumentation|mechanic|diesel|automotive|auto|collision|body shop|technician|maintenance|repair|install|facilit
engineering|engineer|architect|drafter|cad\\b
production|machin|cnc|assembl|production|manufactur|fabricat|operator|press|mill|plant|quality|packag|process
warehouse and delivery|freight|parts|warehouse|forklift|inventory|shipping|receiv|logistic|picker|packer|material|fulfil|distribution|driver|delivery|courier|cdl|truck|dispatch|transport|fleet|\\bbus\\b|stock
food and hospitality|cook|chef|kitchen|restaurant|server|waiter|waitress|bartend|barista|dishwash|food|culinary|baker|bakery|deli|dining|catering|banquet|host|hotel|guest|concierge|housekeep|room attendant|lodging|crew|bus(ser|person)|meat|butcher|cafe|pizza|sous|brewista|dietary|team member|shift lead|houseperson
cleaning and grounds|clean|janitor|custodi|porter|sanit|laundry|ground|landscap|lawn|environmental service|pest|pool|irrigation|arbor|tree
security and public safety|chief|ranger|security|guard|police|sheriff|correction|detention|officer|fire|loss prevention|asset protection|public safety|dispatcher
child care|pre ?school|pre ?k\\b|infant|toddler|child ?care|day ?care|early (child|learn|head)|nursery|montessori
teaching|teach|tutor|instruct|professor|faculty|school|education|academ|paraprof|curriculum|coach|camp|lifeguard|librar|student|educator|fellow|intern\\b|tutor|activit
sales|demand generation|member account|account (exec|manag)|business develop|territory|client|leasing|realtor|real estate|agent|broker|consultant|advisor|relationship|customer success|partner
retail|key ?holder|seasonal|mall|store|cashier|merchandis|associate|beauty|stylist|cosmet|barber|salon|nail|fashion|jewel
customer service|customer|call cent|contact cent|\\bcsr\\b|representative|member service|support
office and administration|admin|office|secretar|clerk|recept|front desk|data entry|assistant|coordinator|records|schedul|intake|document|library
programs and projects|project|program|operations|planner|planning|strateg|event|volunteer|community|outreach|property|general manager|director|manager|supervisor|lead`.split('\n').map((l) => { const [name, ...w] = l.split(/\|(?![^(]*\))/); return [name, new RegExp('(?:^|[^a-z])(?:' + w.join('|') + ')')]; });
const fieldsOf = (title) => { const t = String(title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim(); return FIELDS.filter((f) => f[1].test(t)).map((f) => f[0]).slice(0, 2); };
export const fieldOf = (title) => fieldsOf(title)[0] || null;
/** The wide kinds, the closest first: the field with the job's own noun ("purchasing ... specialist"), then the field; a title can stand in two ("data center technician"). # marks them */
export function widerOf(title, family, place) { const p = wordsOf(title, place)[0] || [], last = p[p.length - 1], f = fieldsOf(title); return [...(last ? f.map((x) => '#' + x + '/' + last) : []), ...f.map((x) => '#' + x)]; }
/** Step 3, the widest groups: the same words and field again, then everybody in a data center, then the job's own noun in any field ("director jobs", marked ^). Nouns that name no work do not count */
const BUILDING = /\bdata ?cent(er|re)s?\b/i, EMPTY = new Set('member associate specialist representative leader lead expert professional worker helper staff person ambassador coordinator champion innovator partner crew trainee generalist assistant officer agent operations services service support program team'.split(' '));
export function lastOf(title, family, place) { const p = wordsOf(title, place)[0] || [], noun = p[p.length - 1], dc = BUILDING.test(title); return [...kindsOf(title, family, place), ...widerOf(title, family, place), ...(dc ? ['^data center'] : []), ...(noun && noun.length > 3 && !EMPTY.has(noun) ? ['^' + noun] : [])]; }
// close levels together, when one level alone has too few jobs: everybody who is led, everybody who leads
const about = (rank) => (rank === '0' ? '0' : 'jws'.includes(rank) ? 'staff' : 'boss');
/** j junior, w worker, s senior or lead, 0 intern; then the levels of level.mjs: 3 runs a place, 4 many, 5 the top */
export function rankOf(title) { const l = levelOf(title); return /\b(junior|jr|entry[- ]level|new grad\w*)\b/i.test(title) ? 'j' : l === null || l === 1 ? 'w' : l === 2 ? 's' : String(l); }
/** The listed pay as one number a year, or null when it cannot be right */
export function yearly(j) {
  const k = YEAR[j.pay_unit], a = +j.pay_min || 0, b = +j.pay_max || 0; if (!k || !(a || b) || (a && b && (b < a || b > a * 2.5))) return null;
  const y = (a && b ? (a + b) / 2 : a || b) * k; return y >= LOW && y <= HIGH ? y : null;
}
const miles = (a, b) => 69 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
/** Where a job is, for pay: { key, metro, state, r } from the wage table (server/job-feed/wages.json): the nearest metro (a larger one reaches farther), else the country parts of its state. Remote or unknown: the US */
const spots = new WeakMap();
export function spotOf(wages, j) {
  if (!wages || j.remote || !j.state) return null; let seen = spots.get(wages); if (!seen) spots.set(wages, seen = new Map()); const key = j.state + (j.lat ?? '') + ',' + (j.lon ?? ''); if (seen.has(key)) return seen.get(key);
  let best = null, d = 1; if (j.lat != null) for (const m of wages.metros) { const far = m[2] >= 1000 ? 42 : m[2] >= 250 ? 32 : 24; for (const [lat, lon] of m[3]) { if (Math.abs(lat - j.lat) > .8) continue; const x = miles({ lat, lon }, j) / far; if (x < d) { best = m; d = x; } } }
  const spot = best ? { key: '@' + best[0] + ', ' + best[1], metro: best[0], state: j.state, size: best[2], r: best[4] } : j.lat != null && wages.rural[j.state] ? { key: '~' + j.state, state: j.state, size: 0, r: wages.rural[j.state] } : wages.states[j.state] ? { key: '=' + j.state, state: j.state, r: wages.states[j.state] } : null; seen.set(key, spot); return spot;
}
/** What the same work pays there against the whole US: 1.17 in New York, .83 in Abilene. The federal survey's number for the place, corrected by our own listings there (table.place). One number a place did better on hidden companies than a number for each occupation (1-1) */
const placeOf = (table, j) => { const s = spotOf(table.wages, j); return s ? s.r / 100 * (table.place?.[s.key] || 1) : table.place?.remote || 1; };
const q = (v, p) => { const i = (v.length - 1) * p, a = Math.floor(i); return v[a] + ((v[a + 1] ?? v[a]) - v[a]) * (i - a); };
const areasOf = (wages, j) => { const s = spotOf(wages, j); return [s?.metro ? s.key : null, !j.remote && j.state ? j.state : null, 'US'].filter(Boolean); };

/** Circumstances that move the pay of the same work: only what the title or the posting's own fields say */
const tagsOf = (j) => { const t = String(j.title || '').toLowerCase(), o = []; if (j.kind === 'Part time' || /part[- ]?time/.test(t)) o.push('part'); if (/\b(prn|per ?diem|as needed|on[- ]?call)\b/.test(t)) o.push('prn'); if (/\btravel(ing|er)?\b/.test(t)) o.push('travel'); if (/\b(nights?|noc|overnight|3rd shift|third shift|graveyard)\b/.test(t) || /night/i.test(j.shift || '')) o.push('night'); if (/\bunion\b/.test(t) && !/credit union/.test(t)) o.push('union'); if (/\b(seasonal|temporary|temp)\b/.test(t)) o.push('season'); if (/\b(ii|2)\b/.test(t)) o.push('two'); if (/\b(iii|iv|3|4)\b/.test(t)) o.push('three'); if (/\bi\b/.test(t)) o.push('one'); if (/\bsupervisor\b/.test(t)) o.push('sup'); return o; };
const extraOf = (table, j) => { let v = 1; if (table.extra) for (const k of tagsOf(j)) v *= table.extra[k] || 1; return v; };
const middle = (v) => v.sort((a, b) => a - b)[v.length >> 1];
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };
/** The sort of work a check is counted by: the family, else the last word of the title ("engineer") */
const sortOf = (j) => j.family || '.' + String((kindsOf(j.title, null, j.city).pop() || '').split(' ').pop());

// Each job read once: [pay a year, level, its kinds (narrow), its kinds (wide), its areas]
const prep = (rows, table) => rows.map((j) => { const real = yearly(j); if (real === null) return null; const rank = rankOf(j.title), here = placeOf(table, j) * extraOf(table, j); return { j, real, y: real / here, rank, kinds: kindsOf(j.title, j.family, j.city), wide: widerOf(j.title, j.family, j.city), last: lastOf(j.title, j.family, j.city), areas: areasOf(table.wages, j), part: hash(j.firm) % 5 }; }).filter(Boolean);
/** The narrowest range that holds most of the group, no wider than twice its low end. null: even that misses too often */
function window_(v, { aim, least }, wides = [1.35, 1.5, 1.65, 1.8, 2]) {
  let best = null; for (const r of wides) { let n = 0, at = 0; for (let i = 0, k = 0; i < v.length; i++) { while (k < v.length && v[k] <= v[i] * r) k++; if (k - i > n) { n = k - i; at = i; } }
    const lo = v[at], hi = Math.min(lo * r, v[at + n - 1]), near = v.filter((x) => x >= lo * .9 && x <= hi * 1.1).length / v.length; best = [lo, hi, near]; if (near >= aim) return best; } return best[2] >= least + (v.length < 25 ? .06 : 0) ? best : null;
}
function groupsOf(rows, rule) {
  const groups = new Map(), add = (k, rank, a, x) => { const key = k + '|' + rank + '|' + a; let g = groups.get(key); if (!g) groups.set(key, g = { f: new Map(), h: 0 }); let own = g.f.get(x.j.firm); if (!own) { g.f.set(x.j.firm, own = new Set()); g.h += YEAR[x.j.pay_unit] > 12 ? 1 : -1; } if (own.size < 6) own.add(Math.round(x.y / 100)); };      // a company with 500 openings at one pay says it once
  for (const x of rows) for (const a of x.areas) { for (const k of x.kinds) add(k, x.rank, a, x); for (const k of x.wide) add(k, x.rank, a, x); }
  // step 3: as wide as it takes, up to three times the low end; the state and the US only
  const far = new Map(), last = {}; for (const x of rows) for (const a of x.areas) if (a[0] !== '@') for (const k of x.last) for (const l of [x.rank, about(x.rank)]) { const key = k + '|' + l + '|' + a; let g = far.get(key); if (!g) far.set(key, g = { f: new Map(), h: 0 }); let own = g.f.get(x.j.firm); if (!own) { g.f.set(x.j.firm, own = new Set()); g.h += YEAR[x.j.pay_unit] > 12 ? 1 : -1; } if (own.size < 6) own.add(Math.round(x.y / 100)); }
  for (const [key, g] of far) { if (g.f.size < rule.firms) continue; const v = [...g.f.values()].flatMap((s) => [...s]).sort((a, b) => a - b); if (v.length < rule.jobs) continue; const w = window_(v, { aim: rule.lastAim, least: rule.last }, [1.5, 1.75, 2, 2.25, 2.5, 2.75, 3]); if (w) last[key] = [Math.round(w[0]), Math.round(w[1]), v.length, g.h >= 0 ? 1 : 0]; }
  const out = {}, wide = {}; for (const [key, g] of groups) {
    if (g.f.size < rule.firms) continue; const v = [...g.f.values()].flatMap((s) => [...s]).sort((a, b) => a - b); if (v.length < rule.jobs) continue; const hour = g.h >= 0 ? 1 : 0, us = key.endsWith('|US');
    const w = window_(v, rule); if (w || us) wide[key] = w ? [Math.round(w[0]), Math.round(w[1]), v.length, hour] : [0, 0, 0, hour]; if (key[0] === '#') continue;
    const mid = q(v, .5), fair = v.filter((x) => x > mid / 2.5 && x < mid * 2.5), lo = q(fair, .25), hi = q(fair, .75), mixed = hi > lo * rule.wide || v.filter((x) => x >= lo * .9 && x <= hi * 1.1).length < v.length * rule.near; if (mixed && !us) continue;
    out[key] = [Math.round(lo), Math.round(hi), mixed ? 0 : fair.length, hour]; }      // the US row also says whether this work is paid by the hour; 0: too mixed to show
  // half of the companies pay it by the hour and half by the year: two sorts of job under one name (a day care teacher and a school teacher). No narrow range, in any area
  const two = new Set(); for (const [key, g] of groups) if (key.endsWith('|US') && Math.abs(g.h) < g.f.size * rule.split) two.add(key.slice(0, -3));
  for (const key in out) if (two.has(key.slice(0, key.lastIndexOf('|')))) out[key][2] = 0;
  return { groups: out, wide, last, off: [], offWide: [], offLast: [] };
}
// The same company, the same title and level: what it pays for that job elsewhere, moved half the way to this place (many companies pay one rate everywhere). Hidden places fit 93 times in 100 (1-1)
const ownKey = (firm, title, city, rank) => { const k = kindsOf(title, null, city)[0]; if (!k || !firm || firm.length < 3) return null; const t = firm + '|' + k + '|' + rank; return hash(t).toString(36) + hash('#' + t).toString(36); };
function ownOf(list, base, rule) {      // null: one listing says nothing when it is wrong, and pay that differs too much is no answer
  const at = new Map(); for (const x of list) at.set(x.j.city + x.j.state, x.real / halfway(base, x.j)); const v = [...at.values()].sort((a, b) => a - b), lo = v[Math.floor((v.length - 1) * .15)] * .95, hi = v[Math.ceil((v.length - 1) * .85)] * 1.05; return hi > lo * rule.own ? null : [Math.round(lo / 100), Math.round(hi / 100), v.length, YEAR[list[0].j.pay_unit] > 12 ? 1 : 0];
}
const halfway = (table, j) => Math.sqrt(placeOf(table, j));
function ownTable(all, base, rule) {
  const by = new Map(); for (const x of all) { const k = ownKey(x.j.firm, x.j.title, x.j.city, x.rank); if (k) (by.get(k) || by.set(k, []).get(k)).push(x); } const own = {}, seen = [0, 0];
  for (const [k, l] of by) { const g = ownOf(l, base, rule); if (g) own[k] = g; let n = 0; for (const x of l) { if (n++ > 2) break; const rest = l.filter((z) => z.j.city + z.j.state !== x.j.city + x.j.state), o = rest.length ? ownOf(rest, base, rule) : null; if (!o) continue; const by_ = halfway(base, x.j) * 100; seen[0]++; seen[1] += x.real >= o[0] * by_ * .9 && x.real <= o[1] * by_ * 1.1 ? 1 : 0; } }
  return { own: seen[0] >= 200 && seen[1] / seen[0] >= rule.ownKeep ? own : {}, seen };
}
// Data center titles: few list their pay and it runs above the same words elsewhere (1-1: a fifth, over 98 companies). Hidden companies say how far to move the range and how wide it must be, three times the low end at most; else none
function centerOf(parts, all) {
  const firms = {}, l = []; for (const x of all) { if (!BUILDING.test(x.j.title) || (firms[x.j.firm] = (firms[x.j.firm] || 0) + 1) > 4) continue; const g = found(parts[x.part], x.j); if (g) l.push([Math.log(x.real / Math.sqrt(g.at[0] * g.at[1])), x.j.firm]); }
  const by = {}; for (const [e, f] of l) (by[f] ||= []).push(e); const v = Object.values(by).map(middle); if (v.length < 20) return null; const move = middle(v) * v.length / (v.length + 30);
  for (const wide of [2, 2.25, 2.5, 2.75, 3]) if (l.filter(([e]) => Math.abs(e - move) <= Math.log(wide) / 2 + Math.log(1.1)).length >= l.length * .8) return [Math.round(Math.exp(move) * 1000) / 1000, wide]; return null;
}
/** rows: open jobs with listed pay { title, firm, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family }; wages: server/job-feed/wages.json.
 *  It tests itself: every fifth of the companies is hidden once. Work whose real pay falls outside the narrow range too often gets the wide one; outside the wide one too often, nothing that day. */
export function build(all_, wages, rule = RULE) {
  const once = new Set(), rows = all_.filter((j) => { const k = [j.firm, j.title, j.city, j.state, j.pay_min, j.pay_max, j.pay_unit].join('|'); return !once.has(k) && once.add(k); });      // 500 openings of one job are one line
  const base = { wages, place: null, extra: null }, first = prep(rows, base), rough = groupsOf(first, rule), off_ = [];      // what is left over against the middle of the same work in the US: first the place, then the circumstances
  for (const x of first) for (const k of x.kinds) { const g = rough.groups[k + '|' + x.rank + '|US']; if (g && g[2]) { off_.push([x, Math.log(x.y / ((g[0] + g[1]) * 50))]); break; } }
  const gather = (name, half, least) => { const m = {}; for (const [x, e] of off_) for (const k of name(x.j)) ((m[k] ||= {})[x.j.firm] ||= []).push(e); return Object.fromEntries(Object.entries(m).map(([k, f]) => { const v = Object.values(f).map(middle); return [k, v.length < least ? 1 : Math.round(Math.exp(middle(v) * v.length / (v.length + half)) * 1000) / 1000]; }).filter(([, v]) => Math.abs(v - 1) > .005)); };
  base.place = gather((j) => { const s = spotOf(wages, j); return [s ? s.key : 'remote']; }, 25, 5); for (const o of off_) o[1] -= Math.log(base.place[spotOf(wages, o[0].j)?.key || 'remote'] || 1);
  base.extra = gather(tagsOf, 30, 30);
  const all = prep(rows, base), table = Object.assign(groupsOf(all, rule), base), firms = {}, parts = [0, 1, 2, 3, 4].map((f) => Object.assign(groupsOf(all.filter((x) => x.part !== f), rule), base)), some = all.filter((x) => (firms[x.j.firm] = (firms[x.j.firm] || 0) + 1) <= 3);
  const good = (x, g) => { const k = YEAR[g.unit]; return x.real >= g.lo * k * .9 && x.real <= g.hi * k * 1.1 ? 1 : 0; }, tally = (one, name) => { const m = {}; for (const x of some) { const g = one(parts[x.part], x.j); if (!g) continue; const s = m[name(g, x.j)] ||= [0, 0]; s[0]++; s[1] += good(x, g); } return m; }, weak = (m, n, least) => Object.keys(m).filter((k) => m[k][0] >= n && m[k][1] / m[k][0] < least).sort();
  table.off = weak(tally(narrow, (g, j) => sortOf(j)), 15, rule.keep); for (const t of parts) t.off = table.off;
  for (let i = 0; i < 3; i++) { const more = weak(tally((t, j) => (narrow(t, j) ? null : broad(t, j)), (g, j) => g.kind + '|' + rankOf(j.title)), 12, rule.least).filter((k) => !table.offWide.includes(k)); if (!more.length) break; table.offWide.push(...more); for (const t of parts) t.offWide = table.offWide; }      // a kind that goes sends its jobs to the next one: looked at again
  for (let i = 0; i < 4; i++) { const more = weak(tally((t, j) => (narrow(t, j) || broad(t, j) ? null : widest(t, j)), (g) => g.kind + '|' + g.level), 12, rule.last).filter((k) => !table.offLast.includes(k)); if (!more.length) break; table.offLast.push(...more); for (const t of parts) t.offLast = table.offLast; }
  table.center = centerOf(parts, all); const mine = ownTable(all, base, rule); for (const t of parts) t.center = table.center; table.own = mine.own;
  const both = tally(guess, (g) => g.step), sum = (s) => both[s] || [0, 0]; table.test = { own: mine.seen, asked: some.length, one: sum(1), two: sum(2), three: sum(3), jobs: sum(1)[0] + sum(2)[0] + sum(3)[0], good: sum(1)[1] + sum(2)[1] + sum(3)[1] };
  return table;
}
const step = (v, unit) => (unit === 'hour' ? (v < 60 ? 1 : 5) : v < 60000 ? 1000 : 5000), near = (v, unit) => { const s = step(v, unit); return Math.round(v / s) * s; };
/** The same range in the other unit, for a list whose listed jobs show that one. Rounded from the exact numbers, never twice. */
export function inUnit(g, unit) {
  if (g.step === 3) { const s = (v) => (unit === 'hour' ? (v < 20 ? 1 : 5) : v < 50000 ? 5000 : 10000), clean = (v) => Math.round(v / s(v)) * s(v), a = g.at[0] / YEAR[unit], lo = clean(a); let hi = clean(g.at[1] / YEAR[unit]); while (hi > lo * 3.1) hi -= s(hi); return { ...g, unit, lo, hi: hi > lo ? hi : lo + s(lo) }; }      // a wide range in clean numbers: $70k to $180k
  const lo = near(g.at[0] / YEAR[unit], unit), hi = near(g.at[1] / YEAR[unit], unit); return { ...g, unit, lo, hi: hi > lo ? hi : lo + step(lo, unit) }; }
// "data center" in a title says the building: what its people earn is not what the same words earn elsewhere (12-31: other groups fit hidden companies' pay less than half of the time). Only groups of data center jobs speak for it; a guard is a guard
const elsewhere = (job) => { const own = /\bdata ?cent(er|re)s?\b/i.test(job.title) && job.family !== 'security-guard'; return (k) => own && !/datacenter|^#data center/.test(k); };
const shown = (table, job, g, us, a, more) => { const by = placeOf(table, job) * extraOf(table, job), s = spotOf(table.wages, job); const loose = s && s.key[0] === '~' ? 1.03 : 1; return inUnit({ at: [g[0] * 100 * by / loose, g[1] * 100 * by * loose], area: a[0] === '@' ? 'metro' : a === 'US' ? 'us' : 'state', place: a[0] === '@' ? a.slice(1).split(',')[0] : a === 'US' ? '' : a, moved: a === 'US' && s ? s : null, jobs: g[2], ...more }, us[3] ? 'hour' : 'year'); };
// before all: the company's own pay for the same job
function same(table, job) { const k = table.own && job.firm ? ownKey(job.firm, job.title, job.city, rankOf(job.title)) : null, g = k && Object.hasOwn(table.own, k) ? table.own[k] : null; if (!g) return null; const by = halfway(table, job) * 100; return inUnit({ at: [g[0] * by, g[1] * by], area: 'own', place: '', moved: null, jobs: g[2], step: 0, kind: 'own' }, g[3] ? 'hour' : 'year'); }
// step 1: the middle half of much the same jobs
function narrow(table, job) {
  if (table.off.includes(sortOf(job))) return null; const rank = rankOf(job.title), areas = areasOf(table.wages, job);
  const not = elsewhere(job); for (const k of kindsOf(job.title, job.family, job.city)) if (!not(k)) for (const a of areas) { const g = table.groups[k + '|' + rank + '|' + a]; if (g && g[2]) return shown(table, job, g, table.groups[(job.family && job.family !== 'teacher' ? '~' + job.family : k) + '|' + rank + '|US'] || table.groups[k + '|' + rank + '|US'] || g, a, { step: 1, kind: k }); }
  return null;
}
// step 2: a wider range, from the same words first, then from the same field of work at the same level
function broad(table, job) {
  const rank = rankOf(job.title), areas = areasOf(table.wages, job), not = elsewhere(job);
  for (const k of [...kindsOf(job.title, job.family, job.city), ...widerOf(job.title, job.family, job.city)]) { if (not(k) || table.offWide.includes(k + '|' + rank)) continue; for (const a of areas) { const g = table.wide[k + '|' + rank + '|' + a]; if (g && g[2]) return shown(table, job, g, table.wide[k + '|' + rank + '|US'] || g, a, { step: 2, kind: k }); } }
  return null;
}
// step 3: the widest, when neither holds
function widest(table, job) {
  const rank = rankOf(job.title), areas = areasOf(table.wages, job).filter((a) => a[0] !== '@');
  for (const k of lastOf(job.title, job.family, job.city)) for (const level of [rank, about(rank)]) { if (table.offLast.includes(k + '|' + level)) continue; for (const a of areas) { const g = table.last[k + '|' + level + '|' + a]; if (g) return shown(table, job, g, table.last[k + '|' + level + '|US'] || g, a, { step: 3, kind: k, level }); } }
  return null;
}
const found = (table, job) => narrow(table, job) || (table.wide ? broad(table, job) : null) || (table.last ? widest(table, job) : null);
/** job: { title, family, city, state, lat, lon, remote }. null: not enough jobs like it, or their pay differs too much even for a wide range. */
export function guess(table, job) {
  if (!table || !table.groups || !table.wages) return null; const own = same(table, job); if (own) return own; const g = found(table, job); if (!g || !BUILDING.test(job.title)) return g; if (!table.center) return null;
  const mid = Math.sqrt(g.at[0] * g.at[1]) * table.center[0], half = Math.sqrt(table.center[1]); return inUnit({ ...g, at: [mid / half, mid * half], step: 3 }, g.unit);
}
/** For the jobs of one answer: what goes to the page for each job without listed pay, as { min, max, unit, from }, or undefined.
 *  around: the jobs of the same search. Where three or more of the same sort of work list their pay, the estimate speaks their unit, so nobody compares an hour with a year. */
export function guesser(table, around = []) {
  const votes = {}; if (table) for (const j of around) if (j.pay_unit) (votes[sortOf(j)] ||= [0, 0])[YEAR[j.pay_unit] > 12 ? 0 : 1]++;
  return (j) => {
    if (!table || j.pay_unit) return undefined; let g = guess(table, j); if (!g) return undefined; const v = votes[sortOf(j)]; if (v && v[0] + v[1] >= 3 && v[0] !== v[1]) g = inUnit(g, v[0] > v[1] ? 'hour' : 'year');
    return { min: g.lo, max: g.hi, unit: g.unit, of: g.kind === 'own' ? 'this company\u2019s other listings' : /^[#^]/.test(g.kind) ? g.kind.slice(1).split('/')[0] + ' jobs' : undefined, from: g.area === 'own' ? 'for this job' : g.area === 'metro' ? 'near ' + g.place : g.area === 'state' ? 'in ' + (NAMES[g.place] || g.place) : 'across the US' + (g.moved ? ' and federal wage data, adjusted for ' + (g.moved.metro || (g.moved.key[0] === '~' ? 'smaller places in ' : '') + (NAMES[g.moved.state] || g.moved.state)) : '') + (g.step === 3 && fieldOf(j.title) === 'sales' ? '. It may include commission' : '') };
  };
}
