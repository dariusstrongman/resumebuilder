// pay_guess.mjs (12-31): an honest estimate for a job that lists no pay, from jobs of the same kind that do list it.
//   build(rows) -> a small table, made once a day with the list.   guess(table, job) -> { lo, hi, unit, area, place, n } or null
// A group is: kind of work (the words of the title) x level x area (around a large city, then the state, then the US). The estimate is the middle half of what
// the group lists. Too few jobs, too few companies, or pay that differs too much: no estimate, and the page keeps saying "Not listed".
// It is OURS, never the company's: it lives in its own field (est), and pay_min, pay_max, pay_unit stay empty. Nothing that filters, sorts, matches, applies or writes reads est.
import { levelOf } from './level.mjs';

export const RULE = { jobs: 10, firms: 5, wide: 1.5, near: .7, keep: .65, split: .3, miles: 45 };
const YEAR = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
// what nobody earns in a full year of work in the US: a wrong unit, a sign-on bonus or a typing mistake
const LOW = 15080, HIGH = 600000;
const STATES = 'alabama alaska arizona arkansas california colorado connecticut delaware florida georgia hawaii idaho illinois indiana iowa kansas kentucky louisiana maine maryland massachusetts michigan minnesota mississippi missouri montana nebraska nevada ohio oklahoma oregon pennsylvania tennessee texas utah vermont virginia washington wisconsin wyoming'.split(' ');
const CODES = 'AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA TN TX UT VT VA WA WI WY'.split(' ');
const NAMES = Object.fromEntries([...'Alabama,Alaska,Arizona,Arkansas,California,Colorado,Connecticut,Delaware,Florida,Georgia,Hawaii,Idaho,Illinois,Indiana,Iowa,Kansas,Kentucky,Louisiana,Maine,Maryland,Massachusetts,Michigan,Minnesota,Mississippi,Missouri,Montana,Nebraska,Nevada,New Hampshire,New Jersey,New Mexico,New York,North Carolina,North Dakota,Ohio,Oklahoma,Oregon,Pennsylvania,Tennessee,Texas,Utah,Vermont,Virginia,Washington,Wisconsin,Wyoming'.split(',').map((n, i) => [CODES[i], n]), ['DC', 'Washington, DC'], ['RI', 'Rhode Island'], ['SC', 'South Carolina'], ['SD', 'South Dakota'], ['WV', 'West Virginia']]);
const SAME = { sr: 'senior', jr: 'junior', asst: 'assistant', assoc: 'associate', mgr: 'manager', supv: 'supervisor', rep: 'representative', reps: 'representative', eng: 'engineer', tech: 'technician', techs: 'technician', rn: 'registered nurse', lpn: 'licensed practical nurse', lvn: 'licensed practical nurse', cna: 'certified nursing assistant', np: 'nurse practitioner', admin: 'administrative', hha: 'home health aide', pct: 'patient care technician', csr: 'customer service representative', dsp: 'direct support professional', ft: '', pt: '', nurses: 'nurse', drivers: 'driver', caregivers: 'caregiver', teachers: 'teacher', associates: 'associate', managers: 'manager', assistants: 'assistant', technicians: 'technician' };
// not the kind of work: when, how much, how soon, and the level, which is its own part of the group
const QUIET = new Set(('a an and at for in of on or the to with per by our we you new now hiring immediate immediately urgently urgent need needed wanted join team opening openings position positions job jobs role career opportunity location locations store city area region usa us united states '
  + 'full part time fulltime parttime prn diem perdiem temporary temp seasonal permanent contract casual flexible flex remote hybrid onsite site home based shift shifts day days night nights evening evenings weekend weekends overnight morning afternoon am pm noc hour hours hourly hr hrs week weekly daily year pay rate salary bonus sign up paid start starting benefits '
  + 'senior junior lead principal entry level i ii iii iv v 1st 2nd 3rd first second third experienced bilingual spanish speaking m f d w').split(' '));
// the license sets this pay, not the words around it: a "charge nurse" can be an RN or an LPN
const LICENSED = new Set(['registered-nurse', 'licensed-practical-nurse', 'nurse-practitioner']);
const wordsOf = (title, place = '') => {
  const own = new Set(String(place).toLowerCase().split(/[^a-z]+/).filter(Boolean)); let t = String(title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']s\b/g, 's').replace(/\bc\.n\.a\b\.?/g, 'cna').replace(/\br\.n\b\.?/g, 'rn').replace(/\$[\d.,k/ -]+/g, ' ');
  return t.replace(/\([^)]*\)|\[[^\]]*\]/g, ' | ').split(/\s[-–—]+\s|[|,:;/–—•]|\s-|-\s| at | in | for | with /).map((part) => part.split(/[^a-z0-9+#&.]+/).flatMap((w) => (Object.hasOwn(SAME, w) ? SAME[w].split(' ') : [w])).filter((w) => w && !/^[\d.&]+$|\d{2}/.test(w) && !QUIET.has(w) && !own.has(w) && !STATES.includes(w))).filter((p) => p.length);
};
/** The names a job can go by, the closest first: its whole title, then its last words ("night shift certified nursing assistant" is also a "nursing assistant"), then its family. */
export function kindsOf(title, family, place) {
  const parts = wordsOf(title, place), out = [], put = (w) => { const k = w.join(' '); if (k.length > 2 && !out.includes(k)) out.push(k); };
  const p = parts[0] || []; if (parts.length > 1) put([...p, '/', ...parts[1]].slice(0, 7)); if (p.length) { put(p.slice(0, 7)); for (const n of [3, 2]) if (p.length > n) { put(p.slice(-n)); } }
  if (family) LICENSED.has(family) ? out.unshift('~' + family) : out.push('~' + family); return out;
}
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

function groupsOf(rows, hubs, rule) {
  const groups = new Map(), names = new Map();
  for (const j of rows) { const y = yearly(j); if (y === null) continue; const rank = rankOf(j.title), areas = areasOf(hubs, j), kinds = kindsOf(j.title, j.family, j.city); names.set(j, [y, rank, kinds]);
    for (const k of kinds) for (const a of areas) { const key = k + '|' + rank + '|' + a, g = groups.get(key) || groups.set(key, { f: new Map(), h: 0 }).get(key); let own = g.f.get(j.firm); if (!own) { g.f.set(j.firm, own = new Set()); g.h += YEAR[j.pay_unit] > 12 ? 1 : -1; } if (own.size < 6) own.add(Math.round(y / 100)); } }      // a company with 500 openings at one pay says it once
  const out = {}; for (const [key, g] of groups) {
    if (g.f.size < rule.firms) continue; const v = [...g.f.values()].flatMap((s) => [...s]).sort((a, b) => a - b); if (v.length < rule.jobs) continue;
    const mid = q(v, .5), fair = v.filter((x) => x > mid / 2.5 && x < mid * 2.5), lo = q(fair, .25), hi = q(fair, .75); if (!key.endsWith('|US') && (hi > lo * rule.wide || v.filter((x) => x >= lo * .9 && x <= hi * 1.1).length < v.length * rule.near)) continue;
    const mixed = hi > lo * rule.wide || v.filter((x) => x >= lo * .9 && x <= hi * 1.1).length < v.length * rule.near; out[key] = [Math.round(lo), Math.round(hi), mixed ? 0 : fair.length, g.h >= 0 ? 1 : 0]; }      // the US row also says whether this work is paid by the hour; 0: too mixed to show
  // half of the companies pay it by the hour and half by the year: two sorts of job under one name (a day care teacher and a school teacher). No estimate, in any area
  const two = new Set(); for (const [key, g] of groups) if (key.endsWith('|US') && Math.abs(g.h) < g.f.size * rule.split) two.add(key.slice(0, -3));
  for (const key in out) if (two.has(key.slice(0, key.lastIndexOf('|')))) out[key][2] = 0;
  const by = {}; for (const [j, [y, rank, kinds]] of names) { if (!j.state || j.remote) continue; for (const k of kinds) { const g = out[k + '|' + rank + '|US']; if (!g || !g[2]) continue; const s = by[j.state] ||= {}; (s[j.firm] ||= []).push(y / ((g[0] + g[1]) * 50)); break; } }
  const state = {}; for (const s in by) { const v = Object.values(by[s]).map(middle); if (v.length >= 20) state[s] = Math.round(middle(v) * 100) / 100; }
  return { hubs, groups: out, state, off: [] };
}
/** rows: open jobs with listed pay { title, firm, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family }; cities: [{ name, state, lat, lon, n }] of the whole list.
 *  It tests itself: every fifth of the companies is hidden once, and a sort of work whose real pay falls outside too often gets no estimates that day (off). */
export function build(rows, cities, rule = RULE) {
  const hubs = hubsOf(cities), table = groupsOf(rows, hubs, rule), seen = {}, total = [0, 0], firms = {};
  for (let f = 0; f < 5; f++) { const t = groupsOf(rows.filter((j) => hash(j.firm) % 5 !== f), hubs, rule);
    for (const j of rows) { if (hash(j.firm) % 5 !== f) continue; const y = yearly(j); if (y === null || (firms[j.firm] = (firms[j.firm] || 0) + 1) > 3) continue; const g = guess(t, j); if (!g) continue; const k = YEAR[g.unit], good = y >= g.lo * k * .9 && y <= g.hi * k * 1.1 ? 1 : 0, s = seen[sortOf(j)] ||= [0, 0]; s[0]++; s[1] += good; total[0]++; total[1] += good; } }
  table.off = Object.keys(seen).filter((k) => seen[k][0] >= 15 && seen[k][1] / seen[k][0] < rule.keep).sort(); const on = Object.entries(seen).filter(([k]) => !table.off.includes(k)); table.test = { jobs: on.reduce((a, [, v]) => a + v[0], 0), good: on.reduce((a, [, v]) => a + v[1], 0), before: total, by: seen };
  return table;
}
const step = (v, unit) => (unit === 'hour' ? (v < 60 ? 1 : 5) : v < 60000 ? 1000 : 5000), near = (v, unit) => { const s = step(v, unit); return Math.round(v / s) * s; };
/** The same range in the other unit, for a list whose listed jobs show that one. Rounded from the exact numbers, never twice. */
export function inUnit(g, unit) { const lo = near(g.at[0] / YEAR[unit], unit), hi = near(g.at[1] / YEAR[unit], unit); return { ...g, unit, lo, hi: hi > lo ? hi : lo + step(lo, unit) }; }
/** job: { title, family, city, state, lat, lon, remote }. null: not enough jobs like it, or their pay differs too much. */
export function guess(table, job) {
  if (!table || !table.groups || table.off.includes(sortOf(job))) return null; const rank = rankOf(job.title), areas = areasOf(table.hubs, job);
  for (const k of kindsOf(job.title, job.family, job.city)) for (const a of areas) {
    const g = table.groups[k + '|' + rank + '|' + a]; if (!g || !g[2]) continue; const us = table.groups[(job.family ? '~' + job.family : k) + '|' + rank + '|US'] || table.groups[k + '|' + rank + '|US'] || g, by = a === 'US' && !job.remote ? table.state[job.state] || 1 : 1;
    return inUnit({ at: [g[0] * 100 * by, g[1] * 100 * by], area: a[0] === '@' ? 'metro' : a === 'US' ? 'us' : 'state', place: a[0] === '@' ? a.slice(1).split(',')[0] : a === 'US' ? '' : a, moved: by !== 1 ? job.state : '', jobs: g[2] }, us[3] ? 'hour' : 'year'); }
  return null;
}
/** For the jobs of one answer: what goes to the page for each job without listed pay, as { min, max, unit, from }, or undefined.
 *  around: the jobs of the same search. Where three or more of the same sort of work list their pay, the estimate speaks their unit, so nobody compares an hour with a year. */
export function guesser(table, around = []) {
  const votes = {}; if (table) for (const j of around) if (j.pay_unit) (votes[sortOf(j)] ||= [0, 0])[YEAR[j.pay_unit] > 12 ? 0 : 1]++;
  return (j) => {
    if (!table || j.pay_unit) return undefined; let g = guess(table, j); if (!g) return undefined; const v = votes[sortOf(j)]; if (v && v[0] + v[1] >= 3 && v[0] !== v[1]) g = inUnit(g, v[0] > v[1] ? 'hour' : 'year');
    return { min: g.lo, max: g.hi, unit: g.unit, from: g.area === 'metro' ? 'near ' + g.place : g.area === 'state' ? 'in ' + (NAMES[g.place] || g.place) : 'across the US' + (g.moved ? ', adjusted for ' + (NAMES[g.moved] || g.moved) : '') };
  };
}
