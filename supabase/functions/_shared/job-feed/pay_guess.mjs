// pay_guess.mjs (12-31): an honest estimate for a job that lists no pay, from jobs of the same kind that do list it.
//   build(rows) -> a small table, made once a day with the list.   guess(table, job) -> { lo, hi, unit, area, place, n } or null
// A group is: kind of work (the words of the title) x level x area (around a large city, then the state, then the US). The estimate is the middle half of what
// the group lists. Too few jobs, too few companies, or pay that differs too much: no estimate, and the page keeps saying "Not listed".
// It is OURS, never the company's: it lives in its own field (est), and pay_min, pay_max, pay_unit stay empty. Nothing that filters, sorts, matches, applies or writes reads est.
import { levelOf } from './level.mjs';

export const RULE = { jobs: 10, firms: 5, wide: 1.5, near: .7, keep: .65, split: .3, aim: .76, least: .67, miles: 45 };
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
/** j junior, w worker, s senior or lead, 0 intern; then the levels of level.mjs: 3 runs a place, 4 many, 5 the top */
export function rankOf(title) { const l = levelOf(title); return /\b(junior|jr|entry[- ]level|new grad\w*)\b/i.test(title) ? 'j' : l === null || l === 1 ? 'w' : l === 2 ? 's' : String(l); }
/** The listed pay as one number a year, or null when it cannot be right */
export function yearly(j) {
  const k = YEAR[j.pay_unit], a = +j.pay_min || 0, b = +j.pay_max || 0; if (!k || !(a || b) || (a && b && (b < a || b > a * 2.5))) return null;
  const y = (a && b ? (a + b) / 2 : a || b) * k; return y >= LOW && y <= HIGH ? y : null;
}
const miles = (a, b) => 69 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
/** The large cities of the list itself: the one with the most jobs first, and none inside another's reach */
export function hubsOf(cities, most = 150) {
  const out = []; for (const c of [...cities].sort((a, b) => b.n - a.n)) { if (out.length >= most) break; if (c.lat == null) continue; if (!out.some((h) => miles(h, c) < RULE.miles * 1.3)) out.push({ name: c.name, state: c.state, lat: c.lat, lon: c.lon }); } return out;
}
export function hubOf(hubs, j) { if (j.lat == null || j.remote) return null; let best = null, d = RULE.miles; for (const h of hubs) { if (Math.abs(h.lat - j.lat) > 1) continue; const m = miles(h, j); if (m <= d) { best = h; d = m; } } return best; }
const q = (v, p) => { const i = (v.length - 1) * p, a = Math.floor(i); return v[a] + ((v[a + 1] ?? v[a]) - v[a]) * (i - a); };
const areasOf = (hubs, j) => { const h = hubOf(hubs, j); return [h && '@' + h.name + ', ' + h.state, !j.remote && j.state ? j.state : null, 'US'].filter(Boolean); };

// The same job pays less in Mississippi than in Washington: when only the whole US has enough jobs, the range is moved by what the person's state pays against the US
const middle = (v) => v.sort((a, b) => a - b)[v.length >> 1];
const hash = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h = Math.imul(h ^ (h >>> 15), 2246822507); return (h ^ (h >>> 13)) >>> 0; };
/** The sort of work a check is counted by: the family, else the last word of the title ("engineer") */
const sortOf = (j) => j.family || '.' + String((kindsOf(j.title, null, j.city).pop() || '').split(' ').pop());

// Each job read once: [pay a year, level, its kinds (narrow), its kinds (wide), its areas]
const prep = (rows, hubs) => rows.map((j) => { const y = yearly(j); return y === null ? null : { j, y, rank: rankOf(j.title), kinds: kindsOf(j.title, j.family, j.city), wide: widerOf(j.title, j.family, j.city), areas: areasOf(hubs, j), part: hash(j.firm) % 5 }; }).filter(Boolean);
/** The narrowest range that holds most of the group, no wider than twice its low end. null: even that misses too often */
function window_(v, rule) {
  let best = null; for (const r of [1.35, 1.5, 1.65, 1.8, 2]) { let n = 0, at = 0; for (let i = 0, k = 0; i < v.length; i++) { while (k < v.length && v[k] <= v[i] * r) k++; if (k - i > n) { n = k - i; at = i; } }
    const lo = v[at], hi = Math.min(lo * r, v[at + n - 1]), near = v.filter((x) => x >= lo * .9 && x <= hi * 1.1).length / v.length; best = [lo, hi, near]; if (near >= rule.aim) return best; } return best[2] >= rule.least + (v.length < 25 ? .06 : 0) ? best : null;
}
function groupsOf(rows, hubs, rule) {
  const groups = new Map(), add = (k, rank, a, x) => { const key = k + '|' + rank + '|' + a; let g = groups.get(key); if (!g) groups.set(key, g = { f: new Map(), h: 0 }); let own = g.f.get(x.j.firm); if (!own) { g.f.set(x.j.firm, own = new Set()); g.h += YEAR[x.j.pay_unit] > 12 ? 1 : -1; } if (own.size < 6) own.add(Math.round(x.y / 100)); };      // a company with 500 openings at one pay says it once
  for (const x of rows) for (const a of x.areas) { for (const k of x.kinds) add(k, x.rank, a, x); for (const k of x.wide) add(k, x.rank, a, x); }
  const out = {}, wide = {}; for (const [key, g] of groups) {
    if (g.f.size < rule.firms) continue; const v = [...g.f.values()].flatMap((s) => [...s]).sort((a, b) => a - b); if (v.length < rule.jobs) continue; const hour = g.h >= 0 ? 1 : 0, us = key.endsWith('|US');
    const w = window_(v, rule); if (w || us) wide[key] = w ? [Math.round(w[0]), Math.round(w[1]), v.length, hour] : [0, 0, 0, hour]; if (key[0] === '#') continue;
    const mid = q(v, .5), fair = v.filter((x) => x > mid / 2.5 && x < mid * 2.5), lo = q(fair, .25), hi = q(fair, .75), mixed = hi > lo * rule.wide || v.filter((x) => x >= lo * .9 && x <= hi * 1.1).length < v.length * rule.near; if (mixed && !us) continue;
    out[key] = [Math.round(lo), Math.round(hi), mixed ? 0 : fair.length, hour]; }      // the US row also says whether this work is paid by the hour; 0: too mixed to show
  // half of the companies pay it by the hour and half by the year: two sorts of job under one name (a day care teacher and a school teacher). No narrow range, in any area
  const two = new Set(); for (const [key, g] of groups) if (key.endsWith('|US') && Math.abs(g.h) < g.f.size * rule.split) two.add(key.slice(0, -3));
  for (const key in out) if (two.has(key.slice(0, key.lastIndexOf('|')))) out[key][2] = 0;
  const by = {}; for (const { j, y, rank, kinds } of rows) { if (!j.state || j.remote) continue; for (const k of kinds) { const g = out[k + '|' + rank + '|US']; if (!g || !g[2]) continue; const s = by[j.state] ||= {}; (s[j.firm] ||= []).push(y / ((g[0] + g[1]) * 50)); break; } }
  const state = {}; for (const s in by) { const v = Object.values(by[s]).map(middle); if (v.length >= 20) state[s] = Math.round(middle(v) * 100) / 100; }
  return { hubs, groups: out, wide, state, off: [], offWide: [] };
}
/** rows: open jobs with listed pay { title, firm, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family }; cities: [{ name, state, lat, lon, n }] of the whole list.
 *  It tests itself: every fifth of the companies is hidden once. Work whose real pay falls outside the narrow range too often gets the wide one; outside the wide one too often, nothing that day. */
export function build(rows, cities, rule = RULE) {
  const hubs = hubsOf(cities), all = prep(rows, hubs), table = groupsOf(all, hubs, rule), firms = {}, parts = [0, 1, 2, 3, 4].map((f) => groupsOf(all.filter((x) => x.part !== f), hubs, rule)), some = all.filter((x) => (firms[x.j.firm] = (firms[x.j.firm] || 0) + 1) <= 3);
  const good = (x, g) => { const k = YEAR[g.unit]; return x.y >= g.lo * k * .9 && x.y <= g.hi * k * 1.1 ? 1 : 0; }, tally = (one, name) => { const m = {}; for (const x of some) { const g = one(parts[x.part], x.j); if (!g) continue; const s = m[name(g, x.j)] ||= [0, 0]; s[0]++; s[1] += good(x, g); } return m; }, weak = (m, n, least) => Object.keys(m).filter((k) => m[k][0] >= n && m[k][1] / m[k][0] < least).sort();
  table.off = weak(tally(narrow, (g, j) => sortOf(j)), 15, rule.keep); for (const t of parts) t.off = table.off;
  for (let i = 0; i < 3; i++) { const more = weak(tally((t, j) => (narrow(t, j) ? null : broad(t, j)), (g, j) => g.kind + '|' + rankOf(j.title)), 12, rule.least).filter((k) => !table.offWide.includes(k)); if (!more.length) break; table.offWide.push(...more); for (const t of parts) t.offWide = table.offWide; }      // a kind that goes sends its jobs to the next one: looked at again
  const both = tally(guess, (g) => g.step), sum = (s) => both[s] || [0, 0]; table.test = { asked: some.length, one: sum(1), two: sum(2), jobs: sum(1)[0] + sum(2)[0], good: sum(1)[1] + sum(2)[1] };
  return table;
}
const step = (v, unit) => (unit === 'hour' ? (v < 60 ? 1 : 5) : v < 60000 ? 1000 : 5000), near = (v, unit) => { const s = step(v, unit); return Math.round(v / s) * s; };
/** The same range in the other unit, for a list whose listed jobs show that one. Rounded from the exact numbers, never twice. */
export function inUnit(g, unit) { const lo = near(g.at[0] / YEAR[unit], unit), hi = near(g.at[1] / YEAR[unit], unit); return { ...g, unit, lo, hi: hi > lo ? hi : lo + step(lo, unit) }; }
// "data center" in a title says the building: what its people earn is not what the same words earn elsewhere (12-31: other groups fit hidden companies' pay less than half of the time). Only groups of data center jobs speak for it; a guard is a guard
const elsewhere = (job) => { const own = /\bdata ?cent(er|re)s?\b/i.test(job.title) && job.family !== 'security-guard'; return (k) => own && !/datacenter|^#data center/.test(k); };
const shown = (table, job, g, us, a, more) => { const by = a === 'US' && !job.remote ? table.state[job.state] || 1 : 1; return inUnit({ at: [g[0] * 100 * by, g[1] * 100 * by], area: a[0] === '@' ? 'metro' : a === 'US' ? 'us' : 'state', place: a[0] === '@' ? a.slice(1).split(',')[0] : a === 'US' ? '' : a, moved: by !== 1 ? job.state : '', jobs: g[2], ...more }, us[3] ? 'hour' : 'year'); };
// step 1: the middle half of much the same jobs
function narrow(table, job) {
  if (table.off.includes(sortOf(job))) return null; const rank = rankOf(job.title), areas = areasOf(table.hubs, job);
  const not = elsewhere(job); for (const k of kindsOf(job.title, job.family, job.city)) if (!not(k)) for (const a of areas) { const g = table.groups[k + '|' + rank + '|' + a]; if (g && g[2]) return shown(table, job, g, table.groups[(job.family && job.family !== 'teacher' ? '~' + job.family : k) + '|' + rank + '|US'] || table.groups[k + '|' + rank + '|US'] || g, a, { step: 1, kind: k }); }
  return null;
}
// step 2: a wider range, from the same words first, then from the same field of work at the same level
function broad(table, job) {
  const rank = rankOf(job.title), areas = areasOf(table.hubs, job), not = elsewhere(job);
  for (const k of [...kindsOf(job.title, job.family, job.city), ...widerOf(job.title, job.family, job.city)]) { if (not(k) || table.offWide.includes(k + '|' + rank)) continue; for (const a of areas) { const g = table.wide[k + '|' + rank + '|' + a]; if (g && g[2]) return shown(table, job, g, table.wide[k + '|' + rank + '|US'] || g, a, { step: 2, kind: k }); } }
  return null;
}
/** job: { title, family, city, state, lat, lon, remote }. null: not enough jobs like it, or their pay differs too much even for a wide range. */
export const guess = (table, job) => (!table || !table.groups ? null : narrow(table, job) || (table.wide ? broad(table, job) : null));
/** For the jobs of one answer: what goes to the page for each job without listed pay, as { min, max, unit, from }, or undefined.
 *  around: the jobs of the same search. Where three or more of the same sort of work list their pay, the estimate speaks their unit, so nobody compares an hour with a year. */
export function guesser(table, around = []) {
  const votes = {}; if (table) for (const j of around) if (j.pay_unit) (votes[sortOf(j)] ||= [0, 0])[YEAR[j.pay_unit] > 12 ? 0 : 1]++;
  return (j) => {
    if (!table || j.pay_unit) return undefined; let g = guess(table, j); if (!g) return undefined; const v = votes[sortOf(j)]; if (v && v[0] + v[1] >= 3 && v[0] !== v[1]) g = inUnit(g, v[0] > v[1] ? 'hour' : 'year');
    return { min: g.lo, max: g.hi, unit: g.unit, of: g.kind[0] === '#' ? g.kind.slice(1).split('/')[0] + ' jobs' : undefined, from: g.area === 'metro' ? 'near ' + g.place : g.area === 'state' ? 'in ' + (NAMES[g.place] || g.place) : 'across the US' + (g.moved ? ', adjusted for ' + (NAMES[g.moved] || g.moved) : '') };
  };
}
