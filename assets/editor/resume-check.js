(function (root, factory) { var api = factory(); if (typeof module === 'object' && module.exports) module.exports = api; else root.ResumeCheck = api; })(typeof window !== 'undefined' ? window : globalThis, function () {
'use strict';
// resume-check.js: the resume check of the editor and of the page a finished resume is handed over on. Plain code, nothing is asked anywhere.
// It reads the fields of resume-core.js and never changes them: a fix is only described here, the editor makes it as an ordinary edit.

// ---- job dates
const bare = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const MONTHS = ['jan jan. janv ene gen sty', 'feb fev fevr lut', 'mar mars marz mrt', 'apr avr abr kwi', 'may mai mag mei maj', 'jun juin giu cze', 'jul juil lug lip', 'aug aout ago sie', 'sep sept set wrz', 'oct okt ott out paz', 'nov lis', 'dec dic dez gru'].map(l => l.split(' '));
const LONG = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'], NAMES = LONG.map(m => m[0].toUpperCase() + m.slice(1));
const NOW = /^(?:present|current|currently|now|today|ongoing|actualidad|actual|actualmente|presente|atual|atualmente|heute|heden|obecnie|nu|na|aujourd'hui|oggi)$/;
function monthNo(word) {
  const w = bare(word).replace(/\.$/, ''); if (LONG.includes(w)) return LONG.indexOf(w);
  const exact = MONTHS.findIndex(l => l.includes(w)); if (exact >= 0) return exact;
  return w.length < 4 ? -1 : MONTHS.findIndex(l => l.some(s => s.length > 2 && w.startsWith(s)));
}
/** One end of a date range as a month count. A year alone is read generously: January at the start, December at the end. */
function month(s, end, now) {
  const t = String(s || '').trim(); if (NOW.test(bare(t))) return now.getFullYear() * 12 + now.getMonth();
  let m = t.match(/^(\p{L}[\p{L}\p{M}]{2,}\.?),?\s+(\d{4})$/u); if (m) { const at = monthNo(m[1]); return at < 0 ? null : +m[2] * 12 + at; }
  m = t.match(/^(\d{1,2})\/(\d{4})$/); if (m) return +m[1] >= 1 && +m[1] <= 12 ? +m[2] * 12 + +m[1] - 1 : null;
  m = t.match(/^(\d{4})$/); return m ? +m[1] * 12 + (end ? 11 : 0) : null;
}
const ends = dates => String(dates || '').trim().split(/\s*[\u2013\u2014-]\s*|\s+to\s+/i).filter(Boolean);
function range(dates, now) {
  const p = ends(dates); if (!p.length || p.length > 2) return null;
  const a = month(p[0], false, now), b = month(p[p.length - 1], true, now);
  if (a === null || b === null) return null;
  const today = now.getFullYear() * 12 + now.getMonth(), last = /^\d{4}$/.test(p[p.length - 1]) ? Math.min(b, Math.max(a, today)) : b;      // "2026" at the end of a job is not December before December came
  return last < a ? null : [a, last];
}
/** Months worked, both end months counted, overlapping jobs counted once. */
function monthsWorked(list, now) {
  const all = list.map(d => range(d, now || new Date())).filter(Boolean).sort((x, y) => x[0] - y[0]); let sum = 0, last = -Infinity;
  for (const [a, b] of all) { const from = Math.max(a, last + 1); if (b >= from) { sum += b - from + 1; last = b; } }
  return sum;
}
const isWork = j => !/^(?:PROJECTS|TRAINING & DEVELOPMENT)$/.test(j.section || ''), isJob = j => /EXPERIENCE$/.test(j.section || 'PROFESSIONAL EXPERIENCE') && !/VOLUNTEER/.test(j.section || '');
/** Every work date on the page, the "Earlier experience" line too. */
function workDates(d) { return (d.experience || []).filter(isWork).map(j => j.dates).concat([...String(d.earlier || '').matchAll(/\(([^()]*\d{4}[^()]*)\)/g)].map(m => m[1].split(',').pop())); }

// ---- years somebody says they have
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40 };
const YEARS = new RegExp('(?<![\\p{L}\\d.,$])(?:(?:a )?(decade)(?!s)|(two|three) decades|(\\d{1,2}|' + Object.keys(WORDS).join('|') + ')(\\s?\\+|\\s+plus|\\s+or more)?(?:(-year)(?!s)|\\s+(?:years?|yrs?\\.?|a\u00f1os?|anos?|ans?|anni|anno|jahren?|jaar|lat|\u00e5r)(?![\\p{L}])))', 'giu');
function claims(text) {
  const out = [], t = String(text || '');
  for (const m of t.matchAll(YEARS)) {
    const before = t.slice(0, m.index), after = t.slice(m.index + m[0].length);
    if (/(?:\bage[sd]?(?:\s+\d+\s*(?:to|and|-))?|\bunder|\bnext|\bevery|\bwithin|\bfirst|\bper|\bbetween)\s*$/i.test(before)) continue;
    if (/^\s*(?:old|ago|of age|later|earlier|in a row|running|straight|in business|warrant|contract|plan|lease|(?:and|or) (?:older|younger|up|under|above|over)\b)/i.test(after)) continue;
    if (m[5] && !/^(?:\s+[\w&,-]+){0,3}\s+(?:career|veteran|track record|background|history|experience|professional)\b/i.test(after)) continue;
    const n = m[1] ? 10 : m[2] ? 10 * WORDS[m[2].toLowerCase()] : /\d/.test(m[3]) ? +m[3] : WORDS[m[3].toLowerCase()];
    const full = !!m[4] || /(?:\bover|more than|at least|minimum of)\s+$/i.test(before), near = /(?:nearly|almost|close to|approximately|about|around|roughly)\s+$/i.test(before);
    if (n) out.push({ n, full, need: full ? n * 12 : n * 12 - (near ? 11 : 5), at: m.index, len: m[0].length, dash: !!m[5] });      // "7 years" may be 6 and a half; "7+" may not
  }
  return out;
}

// ---- a line that shows a number. Years, clock times and names of tools and rules are not results.
const NOT_RESULTS = [/\b(?:24\/7|24\/5|9-to-5|360[- ]degrees?|one[- ]on[- ]one|401\(?k\)?|403\(?b\)?)/gi, /\b(?:office|microsoft|dynamics|windows|server|python|sql server|iso|osha|cfr|part|section|form|type|class|tier|level|grade|phase|step|act|title|rule|chapter|room|route|suite|version|covid|ansi|nfpa|haccp|gaap|ifrs|unit|web|angular|vue|java|php|autocad|sap|pci|soc|ey|q)[- #]?\d[\d./-]*\b/gi,
  /(?<![$\u20ac\u00a3\d,.])\b(?:19|20)\d\d\b(?![%+,.]?\d|[%+])/g, /\b\d{1,2}(?::\d\d)?\s?(?:am|pm)\b/gi];
const COUNTS = /(?<![\p{L}-])(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|dozens?|hundreds?|thousands?|millions?|billions?)(?![\p{L}]|-(?:way|factor|step|time)\b)/iu;
function hasNumber(line) {
  let t = String(line || ''); for (const r of NOT_RESULTS) t = t.replace(r, ' ');
  return COUNTS.test(t) || /(?<![\p{L}\d][-/]?)\d[\d.,]*(?:(?:k|m|mm|b|bn|x|lbs?|kg|g|ft|hrs?|h|min|mi|km|sq)(?![\p{L}\d])|(?![\p{L}\d]))/iu.test(t);
}

// ---- the six checks
const USUAL = /(?<!\p{L})(?:SUMMARY|PROFILE|OBJECTIVE|ABOUT|EXPERIENCE|EMPLOYMENT|HISTORY|WORK|CAREER|EDUCATION|ACADEMICS?|TRAINING|DEVELOPMENT|COURSES?|COURSEWORK|SKILLS?|COMPETENC(?:Y|IES)|EXPERTISE|STRENGTHS|TOOLS|SOFTWARE|TECHNOLOG(?:Y|IES)|CERTIFICATIONS?|CERTIFICATES?|LICEN[SC](?:ES?|URE)|CREDENTIALS|QUALIFICATIONS|PROJECTS?|PORTFOLIO|ACHIEVEMENTS?|ACCOMPLISHMENTS?|AWARDS?|HONOU?RS?|SCHOLARSHIPS?|PUBLICATIONS?|PRESENTATIONS?|PATENTS?|CONFERENCES?|RESEARCH|TEACHING|LEADERSHIP|VOLUNTEER(?:ING)?|COMMUNITY|SERVICE|MILITARY|ACTIVITIES|AFFILIATIONS?|MEMBERSHIPS?|ASSOCIATIONS?|LANGUAGES?|INTERESTS|HOBBIES|REFERENCES|ADDITIONAL|INFORMATION|HIGHLIGHTS|DUTIES|CLEARANCES?|INTERNSHIPS?|EXHIBITIONS?|PERFORMANCES?)(?!\p{L})/u;
const EMAIL = /[^\s@|,;<>]+@[^\s@|,;<>]+\.[a-z]{2,}/i;
const BROKEN = /\ufffd|\u00c3[\u0080-\u00bf]|\u00e2\u20ac|\u00c2[\u00a0-\u00bf]|\u00ef\u00bf\u00bd|\p{Co}/u, SYMBOL = /[\p{Cc}\ufb00-\ufb06\uff01-\uff5e\u2190-\u2bff\u3000]|\p{So}|[\u{1d400}-\u{1d7ff}]|\p{Extended_Pictographic}/u, FINE = /[\u00a9\u00ae\u2122\u00b0\u00a6]/g;
const OTHER = /(?![\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}])\p{L}/u;      // the file's typeface has Latin, Greek and Cyrillic letters: Chinese or Arabic come out as question marks
const EMPTY = /^(?:new bullet point|your name|your phone|your email|start - end|new skill|new row)$|\[(?:your|insert|add|company|employer|name|number|date|title|city|phone|email|x+)\b[^\]]*\]|\bX{2,}%|\blorem ipsum\b|\{n\}/i, SPACED = /(?:^|\s)(?:\p{L} ){4,}\p{L}(?=\s|$)/u;
function fields(d) {
  const L = ['name', 'headline', 'contact', 'summary']; (d.experience || []).forEach((j, i) => { L.push('job:' + i + ':title', 'job:' + i + ':org', 'job:' + i + ':dates'); (j.bullets || []).forEach((_, n) => L.push('job:' + i + ':b:' + n)); });
  if (d.earlier) L.push('earlier'); (d.additional || []).forEach((s, i) => { L.push('addh:' + i); (s.bullets || []).forEach((_, n) => L.push('add:' + i + ':b:' + n)); });
  (d.competencies || []).forEach((_, i) => L.push('skill:' + i + ':label', 'skill:' + i + ':items')); if ((d.certifications || []).length) L.push('certs');
  (d.achievements || []).forEach((_, i) => L.push('ach:' + i)); (d.education || []).forEach((_, i) => L.push('edu:' + i + ':degree', 'edu:' + i + ':org', 'edu:' + i + ':dates')); (d.notes || []).forEach((_, i) => L.push('note:' + i));
  return L;
}
function plainer(t) {
  return t.replace(/\s*[\u2192\u279c\u27a1]\ufe0f?\s*/g, ' to ').replace(/\u2265/g, '>=').replace(/\u2264/g, '<=').replace(/[\ufb00-\ufb06\uff01-\uff5e\u3000]|[\u{1d400}-\u{1d7ff}]/gu, c => c.normalize('NFKC'))
    .replace(/./gsu, c => FINE_SET.has(c) ? c : SYMBOL.test(c) || /[\ufe0f\u200d]/.test(c) ? ' ' : c).replace(/\s+/g, ' ').replace(/ ([,.;:])/g, '$1').trim();
}
const FINE_SET = new Set(['\u00a9', '\u00ae', '\u2122', '\u00b0', '\u00a6']);
const quote = (s, max) => '\u201c' + (s.length > max ? s.slice(0, max - 1).trim() + '\u2026' : s) + '\u201d';
const yes = (key, label) => ({ key, ok: true, label }), no = (key, label, fix, say) => ({ key, ok: false, label, fix: fix || null, say: say || '' });

function readable(d, RC, o) {
  const label = 'Every word can be read by hiring software', all = fields(d).map(ref => [ref, String(RC.getRef(d, ref) || '')]);
  const broken = all.find(([, t]) => BROKEN.test(t) || SPACED.test(t)); if (broken) return no('read', 'Some letters are broken', { kind: 'go', ref: broken[0], say: 'Show me' });
  const other = all.find(([, t]) => OTHER.test(t)); if (other) return no('read', 'Some letters may not print', { kind: 'go', ref: other[0], say: 'Show me' });
  const odd = all.filter(([, t]) => SYMBOL.test(t.replace(FINE, '')));
  if (odd.length) { const clean = odd.map(([ref, t]) => ({ ref, to: plainer(t) })); return no('read', odd.length > 1 ? 'Some symbols may not be read' : 'A symbol may not be read', clean.every(c => c.to) ? { kind: 'edit', edits: clean, say: odd.length > 1 ? 'Take them out' : 'Take it out' } : { kind: 'go', ref: clean.find(c => !c.to).ref, say: 'Show me' }); }
  const open = all.find(([ref, t]) => EMPTY.test(t) && ref !== (o.busy || '') && !/^(?:name|contact)$/.test(ref) && !/:dates$/.test(ref)); if (open) return no('read', 'One line is not finished', { kind: 'go', ref: open[0], all: true, say: 'Show me' });
  return yes('read', label);
}
function headings(d, RC) {
  const L = RC.lines(d), spec = RC.look() && RC.look().headings, own = new Set(d.lang && spec && spec.langs[d.lang] || []);
  const odd = L.find(l => l.k === 'h' && !own.has(l.t) && !USUAL.test(l.t)); if (odd) return no('heads', 'Unusual heading ' + quote(odd.t[0] + odd.t.slice(1).toLowerCase(), 12), odd.ref ? { kind: 'go', ref: odd.ref, all: true, say: 'Change it' } : null);
  if (!L.some(l => l.k === 'head')) return no('heads', 'No job or school on it yet', null, 'Hiring software looks for these first.');
  return yes('heads', 'Usual headings, one column');
}
function contact(d) {
  const parts = d.contact || [], t = parts.join(' | '), rest = t.replace(new RegExp(EMAIL.source, 'gi'), ' ').replace(/\S*[\p{L}]\S*\/\S*|\S*\.[a-z]{2,}\S*/giu, ' ').replace(/\b\d{5}-\d{4}\b/g, ' ');
  if (!d.name || /^your name$/i.test(d.name)) return no('contact', 'Your name is missing', { kind: 'go', ref: 'name', hold: 'Your Name', say: 'Add it' });
  const numbers = (rest.match(/\+?\(?\d[\d\s().\/-]{5,}\d/g) || []).map(n => n.replace(/\D/g, '').length);
  if (!numbers.some(n => n >= 8 && n <= 15)) return numbers.length ? no('contact', 'Phone number looks cut off', { kind: 'go', ref: 'contact', say: 'Fix it' }) : no('contact', 'Your phone number is missing', { kind: 'go', ref: 'contact', hold: 'Your phone', say: 'Add it' });
  if (!EMAIL.test(t)) return /@/.test(t) ? no('contact', 'Email looks cut off', { kind: 'go', ref: 'contact', say: 'Fix it' }) : no('contact', 'Your email is missing', { kind: 'go', ref: 'contact', hold: 'Your email', say: 'Add it' });
  return yes('contact', 'Your phone and email are easy to find');
}
const years = n => n + (n === 1 ? ' year' : ' years');
function yearsAddUp(d, now) {
  const today = now.getFullYear() * 12 + now.getMonth(), jobs = d.experience || [];
  const wrong = jobs.findIndex(j => { const p = ends(j.dates); if (!p.length || p.length > 2) return false; const a = month(p[0], false, now), b = month(p[p.length - 1], true, now); return a !== null && ((b !== null && b < a) || (isWork(j) && a > today)); });
  if (wrong >= 0) return no('years', 'One job has odd dates', { kind: 'go', ref: 'job:' + wrong + ':dates', say: 'Show me' }, jobs[wrong].dates);
  const said = ['headline', 'summary'].flatMap(ref => claims(d[ref]).map(c => ({ ...c, ref }))), worked = monthsWorked(workDates(d), now), most = said.slice().sort((a, b) => b.need - a.need)[0];
  if (!most) return yes('years', 'Your job dates are in order');
  if (worked >= most.need) return yes('years', most.n + (most.full ? '+' : '') + (most.n === 1 ? ' year' : ' years') + ' adds up with your job dates');
  const blank = jobs.findIndex(j => isWork(j) && !range(j.dates, now)); if (blank >= 0) return no('years', jobs[blank].dates ? 'One job has unusual dates' : 'One job has no dates', goDates(d, blank));
  const real = Math.floor(worked / 12); if (!real) return no('years', 'It says ' + years(most.n) + ', dates show less', { kind: 'go', ref: most.ref, say: 'Show me' });
  const edits = ['headline', 'summary'].map(ref => { let t = d[ref] || ''; said.filter(c => c.ref === ref && worked < c.need).sort((a, b) => b.at - a.at).forEach(c => { const old = t.slice(c.at, c.at + c.len); t = t.slice(0, c.at) + (c.dash ? real + '-year' : /decade/i.test(old) ? years(real) : old.replace(/^\s*[\p{L}\d]+/u, String(real)).replace(/\byears?\b/i, real === 1 ? 'year' : 'years')) + t.slice(c.at + c.len); }); return { ref, to: t }; }).filter(e => e.to !== d[e.ref]);
  return no('years', 'It says ' + years(most.n) + ', dates show ' + real, { kind: 'edit', edits, say: 'Change it to ' + years(real) });
}
// the parts of a date that have a look: how the month is written, what stands between, the word for today
function look(dates) {
  const p = ends(dates), one = s => { let m; return NOW.test(bare(s)) ? 'now' : /^\d{4}$/.test(s) ? 'year' : /^\d{1,2}\/\d{4}$/.test(s) ? 'number' : (m = s.match(/^(\p{L}[\p{L}\p{M}]{2,})(\.?)(,?)\s+\d{4}$/u)) && monthNo(m[1]) >= 0 ? (m[2] ? 'dot' : m[3] ? 'comma' : bare(m[1]) === 'may' ? 'may' : LONG.includes(bare(m[1])) ? 'full' : 'short') : 'other'; };
  const gap = (String(dates || '').match(/\s*[\u2013\u2014-]\s*|\s+to\s+/i) || [''])[0], today = p.find(s => NOW.test(bare(s)));
  return { ends: p.map(one), gap: p.length > 1 ? gap.toLowerCase() : '', now: today ? today.toLowerCase() : '' };
}
function goDates(d, i) { return d.experience[i].dates ? { kind: 'go', ref: 'job:' + i + ':dates', say: 'Show me' } : { kind: 'go', ref: 'job:' + i + ':dates', hold: 'Start - End', say: 'Add them' }; }
function sameDates(d) {
  const jobs = (d.experience || []).map((j, i) => ({ ref: 'job:' + i + ':dates', i, job: isJob(j), dates: j.dates || '', look: look(j.dates) })), school = (d.education || []).map((e, i) => ({ ref: 'edu:' + i + ':dates', dates: e.dates || '', look: look(e.dates) }));
  const none = jobs.find(j => j.job && (!j.dates || /^start - end$/i.test(j.dates))); if (none) return no('dates', 'One job has no dates', goDates(d, none.i));
  const strange = jobs.find(j => j.job && (j.look.ends.length > 2 || j.look.ends.includes('other'))); if (strange) return no('dates', 'One job has unusual dates', { kind: 'go', ref: strange.ref, say: 'Show me' });
  const months = e => ['short', 'full', 'may', 'number', 'dot', 'comma'].includes(e), withMonths = jobs.some(j => j.job && j.look.ends.some(months)), bareYear = withMonths && jobs.find(j => j.job && j.look.ends.includes('year'));
  if (bareYear) return no('dates', 'One job shows no months', { kind: 'go', ref: bareYear.ref, say: 'Add the months' });
  const all = jobs.concat(school), kinds = all.flatMap(r => r.look.ends).filter(e => months(e) && e !== 'may'), some = f => new Set(all.map(f).filter(Boolean)).size > 1;
  if (new Set(kinds).size < 2 && !some(r => r.look.gap) && !some(r => r.look.now)) return yes('dates', 'Dates all look the same');
  const count = k => kinds.filter(x => x === k).length, style = count('number') > kinds.length / 2 ? 'number' : count('full') > kinds.length / 2 ? 'full' : 'short', now = new Date();
  const put = s => { if (NOW.test(bare(s))) return 'Present'; const m = month(s, false, now); if (/^\d{4}$/.test(s) || m === null) return s; const y = Math.floor(m / 12), n = m % 12; return style === 'number' ? String(n + 1).padStart(2, '0') + '/' + y : (style === 'full' ? NAMES[n] : NAMES[n].slice(0, 3)) + ' ' + y; };
  if (d.lang) { const r = all.find(x => x.dates); return no('dates', 'Dates look different', { kind: 'go', ref: r.ref, say: 'Show me' }); }
  return no('dates', 'Dates do not look the same', { kind: 'edit', edits: all.filter(r => r.dates && r.look.ends.length < 3 && !r.look.ends.includes('other')).map(r => ({ ref: r.ref, to: ends(r.dates).map(put).join(' - '), was: r.dates })).filter(e => e.to !== e.was), say: 'Make them match' });
}
function pageFit(o) {
  const limit = o.limit === 2 ? 2 : 1; if (!(o.pages >= 1)) return no('page', 'Page length not known yet');
  if (o.pages <= limit) return yes('page', 'Fits on ' + (o.pages === 1 ? 'one page' : 'two pages'));
  return no('page', (o.over ? 'About ' + o.over + (o.over === 1 ? ' line' : ' lines') + ' over ' : 'More than ') + (limit === 1 ? 'one page' : 'two pages'), limit === 1 ? { kind: 'pages', say: 'Use 2 pages' } : { kind: 'go', ref: '', say: 'Show me' });
}
/** d: the fields, RC: resume-core.js with its look set, o: { pages, limit, over, busy: the field somebody is typing in, now }. Ready means: all six hold. */
function review(d, RC, o) {
  const opt = o || {}, items = [readable(d, RC, opt), headings(d, RC), contact(d), yearsAddUp(d, opt.now || new Date()), sameDates(d), pageFit(opt)], bad = items.filter(i => !i.ok);
  return { items, passed: items.length - bad.length, total: items.length, ready: !bad.length, first: bad[0] || null };
}

// ---- the numbers somebody added: the optional field `check` of a saved resume. Anything odd in it is left out, never an error.
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v), when = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(typeof s === 'string' ? s : ''); return m && +m[2] >= 1 && +m[2] <= 12 ? { y: +m[1], m: +m[2] - 1 } : null; };
function readField(raw, RC) {
  const none = { added: [], ask: [] };
  try {
    const f = typeof raw === 'string' ? JSON.parse(raw) : raw; if (!isObj(f) || f.v !== 1) return none;
    const line = v => (typeof v === 'string' && RC.cleanData({ experience: [{ title: 'x', bullets: [v] }] }).data.experience[0].bullets[0]) || '', list = v => (Array.isArray(v) ? v.filter(isObj) : []);
    const added = list(f.added).map(a => ({ line: line(a.line), was: line(a.was), from: line(a.from), date: when(a.date) })).filter(a => a.line && a.was && a.line !== a.was && hasNumber(a.line)).slice(0, 20);
    const ask = list(f.ask).map(a => ({ line: line(a.line), short: line(a.short).slice(0, 60), unit: line(a.unit).slice(0, 24), with: line(a.with) })).filter(a => a.line && a.short && a.with.split('{n}').length === 2 && a.with !== a.line).slice(0, 3);
    return { added, ask };
  } catch (e) { return none; }
}
const bullets = d => (d.experience || []).flatMap((j, i) => (j.bullets || []).map((t, n) => ({ ref: 'job:' + i + ':b:' + n, t }))).concat((d.additional || []).flatMap((s, i) => (s.bullets || []).map((t, n) => ({ ref: 'add:' + i + ':b:' + n, t, more: true }))));
/** Where each number stands now, read out of the words on the page alone: so Undo, typing and a reload are always right. */
function numbers(d, field) {
  const all = bullets(d), used = new Set(), take = f => { const b = all.find(x => !used.has(x.ref) && f(x.t)); if (b) used.add(b.ref); return b; };
  const added = field.added.map(a => { let b = take(t => t === a.line); if (b) return { ...a, ref: b.ref, on: true }; b = take(t => t === a.was); return b ? { ...a, ref: b.ref, on: false } : null; }).filter(Boolean);
  const ask = field.ask.map((a, key) => { const [head, tail] = a.with.split('{n}'), n = t => { const v = t.startsWith(head) && t.endsWith(tail) && t.length > head.length + tail.length ? t.slice(head.length, t.length - tail.length) : ''; return number(v) === v ? v : ''; }; let b = take(t => t === a.line); if (b) return { ...a, key, ref: b.ref, n: '' }; b = take(t => !!n(t)); return b ? { ...a, key, ref: b.ref, n: n(b.t) } : null; }).filter(Boolean);
  const ours = added.filter(a => a.on).concat(ask.filter(a => a.n)).map(a => a.ref), lines = all.filter(b => !b.more), withOne = lines.filter(b => hasNumber(b.t)), green = withOne.filter(b => ours.includes(b.ref)).length;
  return { added, ask, marks: ours, lines: lines.length, own: withOne.length - green, green };
}
/** What somebody typed in the number box, as it goes on the page: a whole number, or '' for anything else (2.5 and 10-12 are never turned into 25 and 1012). */
function number(v) { const t = String(v == null ? '' : v).trim(); if (!/^(?:\d{1,6}|\d{1,3}(?:,\d{3})+)$/.test(t)) return ''; const n = +t.replace(/,/g, ''); return n > 0 && n < 1e7 ? String(n).replace(/\B(?=(\d{3})+$)/g, ',') : ''; }
/** "Taken from the resume you saved in May." */
function source(added, now) {
  const at = [...new Set(added.map(a => (a.date ? a.date.y + '-' + a.date.m : '')))], d = at.length === 1 && added[0].date;
  if (new Set(added.map(a => a.from + '|' + (a.date ? a.date.y + '-' + a.date.m : ''))).size > 1) return 'Taken from older resumes you saved.';
  return d ? 'Taken from the resume you saved in ' + NAMES[d.m] + (d.y === (now || new Date()).getFullYear() ? '' : ' ' + d.y) + '.' : 'Taken from an older resume you saved.';
}
return { month, range, monthsWorked, workDates, claims, hasNumber, review, readField, numbers, number, source };
});
