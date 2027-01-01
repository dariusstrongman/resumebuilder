// sources.mjs (12-30): every job source ends in ONE shape, so another source is one more adapter here and nothing else changes.
//   { id, mark, title, company, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family, kind, shift, system, url, posted, needs, posting, firm }  + keys (only for finding copies)
// Source today: the free daily Stapply dataset (CC0 for their part; the posting text belongs to the employers, so it
// is kept only to tailor a person's resume to that job, and never shown).
//   needs     our own short list of what the job asks for: named skills, licenses, years, schooling. The match counts this and nothing else.
//   posting   the posting's own text, handed over only when a person presses Tailor. Never LinkedIn, Indeed, ZipRecruiter or Glassdoor.
import { createHash } from 'node:crypto';
import { belongs, family } from './family.mjs';
import { apart } from './say.mjs';
import { TOWNS } from './towns.mjs';
import { payIn } from './pay_text.mjs';

export const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', PR: 'Puerto Rico', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const CODE = Object.fromEntries(Object.entries(STATES).map(([k, v]) => [v.toLowerCase(), k]));
// Work done where the customers, patients or goods are. Many employers tick "remote" for it when they give no town: believed only when the title or the place says so too.
const ON_SITE = new Set(['nursing-assistant', 'medical-assistant', 'caregiver', 'licensed-practical-nurse', 'registered-nurse', 'pharmacy-technician', 'store-manager', 'retail-supervisor', 'retail-associate', 'forklift-operator', 'warehouse-manager', 'warehouse-worker', 'truck-driver', 'electrician', 'construction-manager']);
const SAYS_REMOTE = /\b(remote|work (from|at) home|wfh|virtual|tele(health|phonic|work|commute|triage))\b/i;
const NO_COMPANY = /^(internal job board|(internal )?(careers?|jobs?)( (site|page|board|portal))?|company( name)?|n\/?a|unknown|test( company)?)$/i;      // the name of a page, not of an employer: the same jobs also come under the real one
const STAFF_ONLY = /^https:\/\/(job-)?boards(\.eu)?\.greenhouse\.io\/internal|\/(internal[-_]?(jobs?|careers?|applicants?)[-_a-z]*|careers?[-_]internal)(\/|$)/i;      // a board for the employer's own staff
const NEVER = /(^|\.)(linkedin|indeed|ziprecruiter|glassdoor)\.[a-z.]+$/i;
const UNIT = { YEAR: 'year', YEARLY: 'year', ANNUAL: 'year', HOUR: 'hour', HOURLY: 'hour', DAY: 'day', WEEK: 'week', MONTH: 'month' };
const FAIR = { hour: [7, 500], day: [50, 4000], week: [200, 20000], month: [800, 80000], year: [12000, 1500000] };   // outside: a typing mistake or a placeholder

const str = (v) => (typeof v === 'string' ? v.replace(/[\s\u200b\ufeff]+/g, ' ').trim() : '');
const hash = (s, digits) => parseInt(createHash('sha1').update(s).digest('hex').slice(0, digits), 16);
function link(v) { try { const u = new URL(v); if (u.protocol === 'http:') u.protocol = 'https:'; return u.protocol === 'https:' && !u.username && !u.port && u.hostname.includes('.') && !/^[\d.]+$/.test(u.hostname) && !NEVER.test(u.hostname) ? u.href : ''; } catch { return ''; } }
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** "Advance Auto Parts, Inc." and "Advance Auto Parts" are one company. */
export const firm = (s) => fold(s).replace(/^the /, '').replace(/( (inc|incorporated|llc|llp|lp|ltd|limited|corp|corporation|co|company|plc|pllc|pc|na|usa|us))+$/, '').replace(/ /g, '');

const PLAIN = new Set('home health center store plant office remote field hospital medical north south east west central downtown airport campus main street park lake hills valley union industry commerce enterprise liberty republic university school college'.split(' '));   // also names of towns
/** "Dallas, TX, US", "US-TX-Dallas", "Dallas, Texas, United States", "TX - Dallas - 123 Main St" -> { city, state }. towns: Map "dallas|TX" -> [name, lat, lon] */
export function placeOf(text, towns) {
  const parts = str(text).split(/\s*(?:[;|]|\bor\b)\s*/)[0].replace(/\b(united states( of america)?|usa|u\.s\.a?\.?)(?!\w)/gi, ' ').replace(/\([^)]*\)/g, ' ').replace(/^[\s,-]+/, '').replace(/^us[ -]+([a-z]{2})[ -]+/i, '$1-').split(/\s*[,/]\s*|\s+-+\s+|(?<=^us)-|(?<=^[a-z]{2})-|-(?=[a-z]{2}$)|(?<=^us-[a-z]{2})-/i).map((p) => p.trim()).filter(Boolean);
  if (/^us$/i.test(parts[0] || '')) parts.shift();
  let state = '', at = -1;
  for (let i = parts.length - 1; i >= 0 && !state; i--) {
    const p = parts[i].replace(/\s*\d{5}(-\d{4})?$/, ''), code = /^[A-Z]{2}$/i.test(p) && STATES[p.toUpperCase()] ? p.toUpperCase() : CODE[p.toLowerCase()];
    if (code && !(parts.length > 1 && i === 0 && /^(new york|washington)$/i.test(p) && parts.slice(1).some((q) => STATES[q.toUpperCase()] || CODE[q.toLowerCase()]))) { state = code; at = i; }
  }
  if (!state) { const m = /^(.+?)[ ]([A-Z]{2})(?: \d{5})?$/.exec(parts[parts.length - 1] || ''); if (m && STATES[m[2]]) { state = m[2]; parts[parts.length - 1] = m[1]; } }
  if (!state) return { city: '', state: '', lat: null, lon: null };
  for (let i = 0; i < parts.length; i++) {
    if (i === at) continue;
    const name = parts[i].replace(/^(city of|greater|downtown|metro) /i, '').replace(/ (metro(politan)?( area)?|area|city|county)$/i, '');
    const t = towns.get(name.toLowerCase() + '|' + state) || towns.get(parts[i].toLowerCase() + '|' + state);
    if (t) return { city: t[0], state, lat: t[1], lon: t[2] };
  }
  // "Largo-382SS", "Cardinal Health Portland": the longest run of words that is a town of that state
  for (let i = 0; i < parts.length; i++) if (i !== at) { const w = parts[i].split(/[\s-]+/); for (let n = Math.min(3, w.length); n; n--) for (let k = 0; k + n <= w.length; k++) { const q = w.slice(k, k + n).join(' ').toLowerCase(), t = q.length > 3 && !PLAIN.has(q) && towns.get(q + '|' + state); if (t) return { city: t[0], state, lat: t[1], lon: t[2] }; } }
  const zip = /\b(\d{5})(-\d{4})?\b/.exec(text), z = zip && towns.get(zip[1] + '|' + state);
  return { city: '', state, lat: z ? z[1] : null, lon: z ? z[2] : null };
}

// ---- what a posting asks for. Real postings mix it with pay, benefits, the company's story and legal text; the match must never read those.
const H_REQ = /\b(requirements?|qualifications?|required|must[- ]haves?|you(['’]ll)? (have|bring|need)|what (you|we)(['’]ll| will)? ?(['’]re|are)? ?(need|bring|have|looking for|require)|who you are|skills|experience|education|about you|ideal candidate|eligibility|licens\w+|certifications?)\b/i;
const H_PREF = /\b(preferred|nice[- ]to[- ]haves?|bonus points|desired|a plus|pluses|good to have|assets?)\b/i;
const H_DUTY = /\b(responsibilit\w+|duties|what you(['’]ll| will)? ?(do|be doing|own)|job (summary|description|overview|purpose)|position (summary|overview|purpose)|the role|your role|role overview|overview|essential functions|day[- ]to[- ]day|in this role|key functions|how you will)\b/i;
const H_OUT = /\b(benefits?|perks|we offer|offers?|compensation|salary|pay|wages?|rewards|about (us|the (company|team|firm|organization)|our)|who we are|why (join|work|you|us)|our (company|mission|values|culture|story|commitment|team|promise)|mission|equal|eeo|diversity|inclusion|accommodations?|how to apply|apply|application|additional information|disclaimers?|notices?|legal|privacy|locations?|schedule|hours|shifts?|work(ing)? (environment|conditions)|environment|physical (demands|requirements)|travel|background check|next steps|contact|job (type|details|info\w*)|posting|date|company|culture|what(['’]s| is) in it)\b/i;
const L_OUT = /\b(401 ?\(?k|403 ?\(?b|dental|vision (insurance|plan|coverage)|medical,|paid (time off|holidays?|vacation|sick|parental)|\bpto\b|tuition|reimbursement|employee discounts?|life insurance|health insurance|bonus(es)?|equal[- ]opportunity|equal employment|protected (veteran|status|class)|sexual orientation|gender identity|reasonable accommodations?|e-verify|race, colou?r|regardless of|privacy (policy|notice)|recruitment (fraud|agencies)|third[- ]party (agenc|recruit)|pay (range|rate|transparency)|salary range|base (pay|salary)|per (hour|year|week)|\$\d|apply (now|today|online)|click|https?:|www\.|visa sponsorship|founded in|headquarter\w*|fortune \d+|years in business|family[- ]owned|our (mission|values|culture|customers|clients|people|employees)|great place to work|award)\b/i;
/** Markdown and HTML leftovers out, bullets as bullets. */
export const tidy = (v) => String(v || '').replace(/\r\n?/g, '\n').replace(/<\s*(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, '\n').replace(/<\s*li[^>]*>/gi, '\n• ').replace(/<\/?[a-z][^>]*>/gi, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/&amp;/g, '&').replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\\([^\w\s])/g, '$1')
  .split('\n').map((l) => l.replace(/^\s*(?:[*+•·▪●○◦-]|\d+[.)])\s+/, '• ').replace(/\*\*|__|`/g, '').replace(/^(?:• )?#+\s*/, '').replace(/(^|\s)[*_](?=\S)|(?<=\S)[*_](?=\s|$)/g, '$1').replace(/[^\S\n]+/g, ' ').trim()).join('\n');

// Many postings arrive as one long paragraph, headings and all: back to one thought a line, with the headings on their own.
const INLINE = /(?:^|(?<=[.!?:;)•] ?)|(?<=[a-z0-9)] ))((?:(?:Minimum|Preferred|Essential|Required|Basic|Key|Job|Position|Desired|Additional|Physical|Work|Primary|Major|Core|Your|Our|Knowledge,?|Education|Experience|and|&|\/) ){0,4}(?:Requirements|Qualifications|Responsibilities|Skills|Benefits|Duties|Functions|Education|Certifications|Perks|Compensation|Overview|Summary|Demands|Environment|Abilities))(?:\s*[:.-]\s*|\s+(?=[A-Z0-9•]))/g;
export const unfold = (text) => text.split('\n').map((l) => (l.length < 260 ? l : l.replace(INLINE, (m, h) => '\n' + h.trim() + ':\n').replace(/\s+[•·▪]\s+/g, '\n• ').replace(/([a-z0-9)%][.;!?])\s+(?=[A-Z0-9“"])/g, '$1\n'))).join('\n');

/** The lines that say what the job asks for, under plain headings the match understands. read: ATSPosting.read */
export function linesOf(body, read) {
  if (String(body || '').length < 80) return '';
  const part = { req: [], pref: [], duty: [], open: [] }; let now = 'open';
  for (const raw of unfold(tidy(body)).split('\n')) {
    let l = raw; if (!l) continue;
    const bullet = l.startsWith('• '), lead = !bullet && /^([^:]{3,60}):\s*(\S.*)?$/.exec(l), head = !bullet && l.length < 75 && (lead ? lead[1] : !/[.,;!]$/.test(l) && l.split(' ').length <= 9 ? l : '');
    if (head) {
      const to = H_PREF.test(head) ? 'pref' : H_REQ.test(head) && !/^(benefits|physical)/i.test(head) ? 'req' : H_DUTY.test(head) ? 'duty' : H_OUT.test(head) ? '' : null;
      if (to !== null) { now = to; l = lead && lead[2] ? lead[2] : ''; if (!l) continue; }
      else if (now === 'open' || !now) continue;                       // a title, a town, a slogan
    }
    if (!now || L_OUT.test(l)) continue;
    part[/\b(preferred|a plus|nice to have|desired)\b/i.test(l) && now === 'req' ? 'pref' : now].push(l.slice(0, 600));
  }
  const text = (names) => names.filter((k) => part[k].length).map((k) => ({ req: 'Requirements\n', pref: 'Preferred\n', duty: 'Responsibilities\n', open: '' })[k] + part[k].join('\n')).join('\n');
  const enough = (t) => { if (!t) return false; const r = read(t); return r.skills.length + r.asks.length >= 5; };
  // the first of these that names five things: what is asked for, then the duties too, then everything that was not left out
  const picks = [['req', 'pref'], ['req', 'pref', 'duty'], ['req', 'pref', 'duty', 'open']], got = picks.map(text), best = got.find(enough) || got[2];
  if (!best) return '';
  const r = read(best), want = [...r.skills.map((x) => x.line), ...r.asks.map((x) => r.askLines[x.toLowerCase()].text)].map(squeeze).filter(Boolean);
  // drop the lines nothing was read from
  return best.split('\n').filter((l) => /^(Requirements|Preferred|Responsibilities)$/.test(l) || want.some((w) => squeeze(l).includes(w))).join('\n').slice(0, 5000);
}
/** Groups of names in one sentence of which any one is enough: a list after "such as", or a list that ends in "or". */
function anyOf(skills) {
  const by = new Map(), out = []; for (const s of skills) by.set(s.line, [...(by.get(s.line) || []), s.label]);
  for (const [line, labels] of by) for (const clause of line.split(/[;()]|\.(?=\s|$)/)) {
    const low = clause.toLowerCase(), at = labels.map((l) => [l, low.indexOf(l.toLowerCase())]).filter((x) => x[1] >= 0).sort((a, b) => a[1] - b[1]), like = low.search(/\b(?:such as|like|e\.g\.?|for example|similar to)\b/); if (at.length < 2) continue;
    let g = [], or = false; const end = () => { if (g.length > 1 && (or || (like >= 0 && low.indexOf(g[0].toLowerCase()) > like))) out.push(g); g = []; or = false; };
    at.forEach(([l, i], k) => { if (g.length) { const [pl, pi] = at[k - 1], gap = low.slice(pi + pl.length, i); if (i < pi + pl.length) return; if (/^\s*(?:,|\/|,?\s*(?:and\/)?or\b(?: \w+)?|,?\s*and\b)[\s\w]{0,12}$/.test(gap)) { if (/\bor\b|\//.test(gap)) or = true; } else end(); } g.push(l); }); end();
  }
  return out;
}
/** Our own short list, in plain words. A word is only taken when the check knows it by name, or when it is a license, a certificate, years or schooling. */
export function needsOf(lines, read, known, fam = null, title = '') {
  if (!lines) return '';
  const r = read(lines), out = { required: [], preferred: [], mentioned: [] }, seen = new Set();
  const put = (level, text) => { const k = squeeze(text); if (k.length > 1 && !seen.has(k)) { seen.add(k); out[level].push(text); } };
  for (const a of r.asks) {      // "3 years" alone says little: with the few words behind it
    const { text, level } = r.askLines[a.toLowerCase()], at = text.toLowerCase().indexOf(a.toLowerCase()), rest = at < 0 ? '' : text.slice(at + a.length).split(/[.;:,(]| and | or | with | who | that /)[0];
    put(level, (a + (/years?|yrs?|months?/i.test(a) && rest.length < 60 ? rest : '')).trim());
  }
  for (const s of r.skills) if ((known(s.label) && belongs(s.label, fam, s.line, title)) || (/\b(licen[sc]es?|licensure|certifi\w+|certificates?)\b/i.test(s.label) && s.label.split(' ').length <= 6)) put(s.level, s.label);
  // "such as AutoGen, LangGraph or Semantic Kernel": any of them will do, so it is one point and not three
  for (const l of ['required', 'preferred', 'mentioned']) for (const g of anyOf(r.skills.filter((x) => out[l].includes(x.label)))) { const at = out[l].indexOf(g[0]); out[l] = out[l].filter((x, i) => i === at || !g.includes(x)); out[l][out[l].indexOf(g[0])] = g.slice(0, 5).join(', ').replace(/, ([^,]*)$/, ' or $1'); }
  if (Object.values(out).some((l) => l.some((x) => /high school|\bHS\b/i.test(x)))) for (const l in out) out[l] = out[l].filter((x) => !/^ged$/i.test(x));
  let room = 16; const part = (head, list) => { const l = list.slice(0, room); room -= l.length; return l.length ? head + '\n' + l.map((x) => '\u2022 ' + x).join('\n') : ''; };
  const main = out.required.length >= 3 || (!out.mentioned.length && out.preferred.length) ? [out.required, out.preferred] : [out.required.concat(out.mentioned), out.preferred];
  return [part('Requirements', main[0]), part('Preferred', main[1])].filter(Boolean).join('\n');
}
const squeeze = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Full or part time, and the shift: only when the source or the posting says it plainly. */
export function facts(title, text, type) {
  const all = title + '\n' + text, one = (list, v) => { const hit = list.filter((x) => x[1].test(v)).map((x) => x[0]); return hit.length === 1 ? hit[0] : null; };
  const KIND = [['Full time', /\bfull[- ]?time\b|\bFT\b/i], ['Part time', /\bpart[- ]?time\b|\bPT\b(?! ?A)/i], ['Seasonal', /\bseasonal\b/i], ['Temporary', /\btemporary\b|\btemp\b/i], ['Contract', /\bcontract(or)?\b/i], ['Internship', /\bintern(ship)?\b/i]], given = { FULL_TIME: 'Full time', PART_TIME: 'Part time', CONTRACT: 'Contract', CONTRACTOR: 'Contract', TEMPORARY: 'Temporary', INTERN: 'Internship', INTERNSHIP: 'Internship', SEASONAL: 'Seasonal', PER_DIEM: 'As needed' }[str(type).toUpperCase().replace(/[ -]/g, '_')];
  const said = (text.match(/(?:job|employment|position|schedule|work) ?(?:type|status|schedule|time)?\s*[:\-]\s*[^\n]{0,50}/gi) || []).join('\n');
  const SHIFT = [['Nights', /\b(night|overnight|third|3rd|graveyard)[- ]shift\b|\bovernights?\b|\bnights\b(?! and| or|,|\/)/i], ['Evenings', /\b(evening|second|2nd|swing)[- ]shift\b/i], ['Days', /\b(day|first|1st|morning)[- ]shift\b|\bdays\b(?= *$|\))/im], ['Weekends', /\bweekend[- ]shift\b|\bweekends only\b/i], ['Rotating', /\brotating[- ]shifts?\b/i]];
  return { kind: one(KIND.slice(0, 5), title) || (/\bPRN\b|\bper diem\b/i.test(title) ? 'As needed' : null) || given || one(KIND.slice(0, 2), said) || one(KIND.slice(0, 2), all), shift: one(SHIFT, title) || one(SHIFT.map((x) => [x[0], x[1]]), text) };
}

/** One row of the Stapply dataset. null: not good enough to show. */
export function fromStapply(x, { towns, read, known, before = () => null, now = Date.now() }) {
  const title = str(x.title).slice(0, 160), company = str(x.company).slice(0, 120), url = link(x.apply_url) || link(x.url);
  if (title.length < 3 || !/[a-z]/i.test(title) || !company || NO_COMPANY.test(company) || !url || STAFF_ONLY.test(url) || !x.global_id) return null;
  const id = hash(x.global_id, 13), old = before(id), fam = old ? old.family : family(title, x.body || '');
  const at = placeOf(x.location, towns), remote = /\bremote\b/i.test(x.location || '') || (x.is_remote === true && (!ON_SITE.has(fam) || SAYS_REMOTE.test(title)));
  if (at.lat === null && !remote) return null;                                   // no place we can measure a distance to
  const posted = x.posted && +new Date(x.posted) <= now + 86400000 ? new Date(x.posted).toISOString().slice(0, 10) : null;
  if (x.deadline && +new Date(x.deadline) < now) return null;
  let unit = UNIT[str(x.salary_period).toUpperCase()] || null, min = +x.salary_min || null, max = +x.salary_max || null; const ok = (v) => v === null || (v >= FAIR[unit][0] && v <= FAIR[unit][1]);
  if (!unit || (x.salary_currency && x.salary_currency !== 'USD') || (!min && !max) || !ok(min) || !ok(max)) unit = min = max = null;
  // no pay in the field: many companies write it in the posting. Their own number, so it counts as listed; only what is certain is read
  if (!unit && (!x.salary_currency || x.salary_currency === 'USD')) { const said = payIn(x.body); if (said) ({ min, max, unit } = said); }
  if (min && max && min > max) [min, max] = [max, min];
  const needs = old ? old.needs : needsOf(linesOf(x.body, read), read, known, fam, title), posting = tidy(x.body).replace(/\n{3,}/g, '\n\n').trim().slice(0, 15000), j = { title, company, city: at.city, state: at.state, lat: at.lat, lon: at.lon, remote, pay_min: min, pay_max: max, pay_unit: unit, family: fam, ...facts(title, posting, x.employment_type), system: str(x.ats_type), url, posted, needs, posting, firm: firm(company) };
  const spot = at.city + '|' + at.state, same = squeeze(String(x.body || '').slice(0, 1500));
  // a copy: the same firm, title and town; or the same title, town and words under another company spelling
  return { id, mark: hash(JSON.stringify(j), 7), ...j, keys: ['id|' + id, firm(company) + '|' + fold(title) + '|' + spot].concat(same.length > 300 ? 'text|' + hash(fold(title) + '|' + spot + '|' + same, 13) : []) };
}

/** What a person types for a town, as "Town, ST" in the order to try: "aubrey texas", "Aubrey, Tex.", "aubrey tx 76227", "ft worth", "nyc". The words as typed come first, so "Port Washington" stays a town.
 *  half: the last word may still be unfinished ("aubrey te"), for the suggestions while they type. */
const SHORT = { nyc: 'New York, NY', dfw: 'Dallas, TX', philly: 'Philadelphia, PA', vegas: 'Las Vegas, NV', sf: 'San Francisco, CA' }, OTHER = { tex: 'TX', calif: 'CA', cali: 'CA', fla: 'FL', penn: 'PA', mass: 'MA', mich: 'MI', minn: 'MN', tenn: 'TN', ariz: 'AZ', colo: 'CO', okla: 'OK', wash: 'WA', wis: 'WI', ill: 'IL', ind: 'IN' };
export function spots(q, half = false) {
  const typed = String(q ?? '').normalize('NFKD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 80), out = [], put = (x) => { if (x && !out.includes(x)) out.push(x); };
  if (!typed) return out;
  const zip = /(?:^|[\s,])(\d{5})(?:-\d{4})?$/.exec(typed); if (zip) put(zip[1]);
  const t = typed.replace(/[\s,]*\b\d{5}(?:-\d{4})?$/, '').replace(/[\s,]+(?:usa|u\.s\.a?\.?|united states(?: of america)?)$/i, '').replace(/[\s,]+$/, ''), key = (x) => x.toLowerCase().replace(/\./g, '').trim();
  put(SHORT[key(t)]);
  const code = (x) => { const k = key(x); if (!k) return []; if (STATES[k.toUpperCase()]) return [k.toUpperCase()]; if (OTHER[k]) return [OTHER[k]]; return Object.keys(STATES).filter((c) => { const n = STATES[c].toLowerCase(); return n === k || (half && n.startsWith(k)); }); };
  const names = (town) => { const a = [town], more = (re, to) => { if (re.test(town)) to.forEach((w) => a.push(town.replace(re, w))); }; more(/^(?:st\.?|saint) /i, ['St. ', 'Saint ']); more(/^ft\.? /i, ['Fort ']); more(/^mt\.? /i, ['Mount ']); return a; };
  const [first, second = ''] = t.split(',').map((x) => x.trim()), words = first.split(' '), both = (town, st) => names(town).forEach((n) => put(n + (st ? ', ' + st : '')));
  if (second) { code(second).forEach((st) => both(first, st)); return out; }
  both(first, '');
  for (let n = 1; n <= 3 && n < words.length; n++) code(words.slice(-n).join(' ')).forEach((st) => both(words.slice(0, -n).join(' '), st));
  return out;
}
/** A whole state, as the two fields of "Where?" send it when no city is typed: "Virginia" -> VA. New York and Washington are cities first, so their states are "New York State" and "Washington State". '' for anything else; DC is a city. */
export const stateWords = (st) => (STATES[st] || '') + (st === 'NY' || st === 'WA' ? ' State' : '');
export function wholeState(q) { const k = String(q ?? '').replace(/\s+/g, ' ').trim().toLowerCase(); return k ? Object.keys(STATES).find((st) => st !== 'DC' && stateWords(st).toLowerCase() === k) || '' : ''; }
/** What is typed for a city when the state is known: the names to look for, in order. "st lou" -> "st lou", "St. lou", "Saint lou"; "nyc" in NY -> "New York". */
export function inState(q, st) {
  const typed = String(q ?? '').replace(/[,;].*$/, '').trim(), known = SHORT[typed.toLowerCase().replace(/\./g, '')]; if (!typed) return ['']; if (known && known.endsWith(', ' + st)) return [known.slice(0, -4)];
  return [...new Set(spots(typed + ', ' + st).filter((x) => x.endsWith(', ' + st)).map((x) => x.slice(0, -4)))];
}
/** A town typed with a slip, as "Town, ST": "Dalas, TX", "pheonix az", "Huston". '' when no larger town is near enough: nothing is guessed. Asked only after the words as typed found nothing. */
export function townLike(q) {
  let best = '', top = -1e9; const fine = (x) => x.toLowerCase().replace(/^(?:st\.?|ste\.?) /, 'saint ').replace(/^ft\.? /, 'fort ').replace(/^mt\.? /, 'mount ').replace(/[^a-z ]/g, '').trim();
  const code = /[\s,]([a-z]{2})\.?$/i.exec(String(q ?? '').trim()), coded = !!(code && STATES[code[1].toUpperCase()]);      // "bend or": the state is there, so a slip never lands in another one
  for (const x of spots(q)) {
    const [name, state = ''] = x.split(', '), w = fine(name); if (w.length < 4 || /\d/.test(name) || coded && !state) continue;
    for (const [town, st, n] of TOWNS) { if (state && st !== state) continue; const t = fine(town), d = apart(w, t, w.length < 6 ? 1 : 2); if (d > 2 || !state && (d > 1 && w.length < 8 && n < 25 || n < 8)) continue; const v = Math.log(n) - d * 2.5 - (t[0] !== w[0] ? 3 : 0) + (state ? 3 : 0); if (v > top) { top = v; best = town + ', ' + st; } }
  }
  return best;
}
/** The town a person means: as typed, else a larger town typed with a slip, else, when the state is there, a small one ("Terlinga, TX"). place(q), like(q): the two questions to the list of towns. null when there is none. */
export async function townOf(typed, place, like) {
  const whole = wholeState(typed); if (whole) return { name: stateWords(whole), state: whole, lat: null, lon: null, whole: true };
  const all = spots(typed); for (const q of all.slice(0, 8)) { const x = await place(q); if (x) return x; }
  const big = townLike(typed); if (big) return place(big); let best = '', least = 9;
  for (const q of all.slice(0, 8)) { const [name, state] = q.split(', '); if (!state || name.length < 5) continue; for (const t of await like(name.slice(0, 4) + ', ' + state)) { const d = apart(name.toLowerCase(), t.slice(0, -4).toLowerCase(), 2); if (d <= (name.length < 7 ? 1 : 2) && d < least) { least = d; best = t; } } }
  return best ? place(best) : null;
}
