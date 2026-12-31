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

// ---- years somebody says they have. A number of years in a form that is not known here is never passed over: it comes back with sure: false,
// and with its number when that can be read (n: null when not). The caller lets it pass only when the job dates carry that number.
const ONES = 'one two three four five six seven eight nine'.split(' '), TEENS = 'ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const ES = 'uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte'.split(' '), WORDS = { un: 1, treinta: 30 };
ONES.concat(TEENS).forEach((w, i) => { WORDS[w] = i + 1; }); TENS.forEach((w, i) => { WORDS[w] = 20 + 10 * i; }); ES.forEach((w, i) => { WORDS[w] = i + 1; });
const ONE = '(?:\\d{1,2}(?:\\.\\d)?|(?:' + TENS.join('|') + ')(?:[-\\s](?:' + ONES.join('|') + '))?|' + Object.keys(WORDS).sort((a, b) => b.length - a.length).join('|') + ')';
const MANY = '(?:' + ONE + '\\s*(?:[-\u2013]|\\bto\\b|\\bor\\b)\\s*)?' + ONE + '(?:\\s*\\(\\s*\\d{1,2}\\s*\\+?\\s*\\))?(?:\\s+and\\s+a\\s+half)?';      // 15, fifteen (15), 10-15, twenty-five, two and a half
const PLUS = '(\\s*\\+|[\\s-]plus|\\s+or more)?', FREE = '(?<![\\p{L}\\d.,$\u20ac\u00a3])', YEAR = '(?:years?|yrs?\\.?|yoe|a\u00f1os?|anos?|ans?|anni|anno|jahren?|jaar|lat|\u00e5r)(?![\\p{L}])';
const YEARS = new RegExp(FREE + '(' + MANY + ')' + PLUS + '(?:(\\s?-\\s?(?:year|yr)(?!s))|\\s*(?:(?:full|whole|solid|total|combined|complete|consecutive|continuous|cumulative|long|good|strong|great|progressive|successful|professional|dedicated|proven|hands-on|calendar)\\s+)?' + YEAR + ')', 'giu');
const DECADES = new RegExp(FREE + '(?:((?:a |one )?half(?: a)?[- ]decade)|((?:a |one )?quarter[- ](?:of a )?century)|(?:(?:a|one) )?(decade(?: and a half)?)(?!s)|(' + MANY + ')\\s+decades)' + PLUS + '(?!\\p{L})', 'giu');
const NOT_WORK = /^\s*(?:-\s*)?(?:old|ago|of age|later|earlier|in a row|running|straight|in business|warrant|contract|plan|lease|(?:and|or) (?:older|younger|up|under|above|over)\b|(?:of )?(?:undergraduate |full-time |high school )?(?:college|university|coursework|study|studies|schooling|classes)\b|(?:career |work |employment |parental |maternity |family )?(?:break|gap|leave|hiatus|pause)\b|of (?:[\w-]+ ){0,3}(?:data|records|returns|statements)\b)/i;
const PERSON = '(?:leader|lead|manager|director|veteran|professional|pro|coordinator|analyst|owner|executive|specialist|expert|supervisor|engineer|developer|nurse|teacher|associate|assistant|employee|planner|consultant|administrator|officer|technician|operator|driver|buyer|designer|accountant|founder)s?(?!\\p{L})';
const THING = new RegExp('^(?:[-\\s]+(?!' + PERSON + ')[\\p{L}\\d&,/-]+){0,4}?[-\\s]+(?:old|plans?|planning|leases?|contracts?|warrant\\p{L}*|programs?|programmes?|strateg\\p{L}+|roadmaps?|goals?|targets?|forecasts?|budgets?|projections?|partnerships?|deals?|agreements?|projects?|initiatives?|degrees?|diplomas?|terms?|stud(?:y|ies)|highs?|lows?|periods?|loans?|mortgages?|bonds?|fixed|anniversar\\p{L}+|cycles?|compan(?:y|ies)|business(?:es)?|firms?|brands?|manufacturers?|college|universit\\p{L}+|schools?|grants?|vision|limits?|visas?|survival|follow-up)(?!(?:\\s+and\\s+\\p{L}+)?[-\\s]+(?:and\\s+)?' + PERSON + ')(?!\\p{L})', 'iu');
const CAREER = /^(?:\s+[\w&,/-]+){0,3}\s+(?:career|veteran|track record|background|history|experience|professional)\b/i, BEFORE = /(?:\bage[sd]?(?:\s+\d+\s*(?:to|and|-))?|\bunder|\bnext|\bevery|\bwithin|\bfirst|\bper|\bbetween)\s*$/i;
// what is left when the known forms are gone: "15 or so years", "XV years", "100 years", "years of experience: 15", "decades of work"
const STRAY = new RegExp('(?<![\\p{L}\\d.,$\u20ac\u00a3])(\\d[\\d.,/]*[\u00bc-\u00be]?|[\u00bc-\u00be]|' + ONE + '|(?:a |one |two )?hundred|(?:a |two )?dozen|[IVX]{2,}(?=\\s|-))(?:-?ish|\\s*\\+|-plus)?(?:[\\s,(\\[)\\]-]+(?!(?:for|over|in|per|an?|each|every|the|of|on|and|to|across|with|by|at|from|last|past|recent|previous|many|several)(?!\\p{L}))\\p{L}[\\p{L}-]*){0,2}[\\s)\\]-]*(?:years|yrs|yoe|year(?=[\\s-]+(?:career|veteran|professional|experience)))(?!\\p{L})', 'giu');
const LISTED = new RegExp('(?<!\\p{L})(?:years|yrs)(?:[\\s)]+(?:(?:of|in)\\s+)?(?:\\p{L}+\\s*){0,3})?(?:[:=]\\s*\\(?(' + ONE + ')(?![\\d%])|\\(\\s*(' + ONE + ')\\s*\\+?\\s*\\))', 'giu');
/** One number as it is written: "twenty-five", "10-15" (the higher one counts), "fifteen (15)", "two and a half". */
function amount(t) {
  const w = bare(t), all = (w.match(new RegExp('\\d+(?:\\.\\d)?|(?:' + TENS.join('|') + ')[-\\s](?:' + ONES.join('|') + ')(?!\\p{L})|\\p{L}+', 'gu')) || []).map(p => (/^\d/.test(p) ? +p : /[-\s]/.test(p) ? p.split(/[-\s]/).reduce((n, x) => n + WORDS[x], 0) : WORDS[p] || 0));
  return Math.max(0, ...all) + (/and a half$/.test(w) ? 0.5 : 0);
}
function claims(text) {
  const out = []; let t = String(text || '');
  const near = b => /(?:nearly|almost|close to|approximately|about|around|roughly)\s+(?:an?\s+)?$/i.test(b), over = b => /(?:\bover|more than|at least|minimum of|upwards of)\s+(?:an?\s+)?$/i.test(b);
  const each = (re, f) => { for (const m of t.matchAll(re)) { const c = f(m, t.slice(0, m.index), t.slice(m.index + m[0].length)); if (c && (c.n || c.n === null)) out.push({ at: m.index, len: m[0].length, num: m[0].length, dash: false, full: false, sure: true, ...c }); } t = t.replace(re, x => '\u0001'.repeat(x.length)); };
  const need = (n, full, about) => (full ? n * 12 : n * 12 - (about ? 11 : n % 1 ? 1 : 5));      // "7 years" may be 6 and a half; "7+" may not
  each(DECADES, (m, b, a) => { if (BEFORE.test(b) || NOT_WORK.test(a)) return null; const n = m[1] ? 5 : m[2] ? 25 : m[3] ? (/half/i.test(m[3]) ? 15 : 10) : 10 * amount(m[4]), full = !!m[5] || over(b); return { n, full, need: need(n, full, near(b)), decade: true }; });
  each(YEARS, (m, b, a) => {
    if (BEFORE.test(b) || NOT_WORK.test(a) || (m[3] && THING.test(a))) return null;
    const n = amount(m[1]), full = !!m[2] || /\+\s*\)/.test(m[1]) || over(b); return { n, full, need: need(n, full, near(b)), num: m[1].length, dash: !!m[3], sure: !m[3] || CAREER.test(a) };
  });
  each(LISTED, m => { const n = amount(m[1] || m[2]); return { n, need: need(n), sure: false }; });
  each(STRAY, (m, b, a) => {
    if (BEFORE.test(b) || NOT_WORK.test(a) || /^(?:19|20)\d\d$/.test(m[1])) return null;
    const plain = /^\d{1,3}$/.test(m[1]) || WORDS[bare(m[1])] || /^(?:twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[-\s]/i.test(m[1]), n = plain ? amount(m[1]) : null; return { n, need: n === null ? Infinity : need(n), sure: false };
  });
  each(/(?<!\p{L})decades(?!\p{L})/giu, () => ({ n: 20, need: 229, sure: false }));
  return out.sort((x, y) => x.at - y.at);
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
// endings of an email address: two letters (a country) or one of these. ".con" and ".cmo" are neither.
const ENDINGS = new Set('com net org edu gov mil int info biz name pro mobi jobs coop aero museum app dev page web site website online tech technology store shop shopping cloud email mail live life space world today work works team group company companies business services service support solutions systems network digital agency studio studios design designs graphics art arts gallery photo photos photography media video film music band audio press news blog social marketing consulting consultant management ventures capital finance financial fund insurance accountant accountants tax legal law lawyer attorney academy school education training university college institute care health healthcare clinic dental doctor nurse fitness yoga engineer engineering software computer codes builders construction contractors plumbing electric energy solar repair cleaning kitchen restaurant cafe bar pub pizza catering farm garden homes house property properties realty realtor estate rentals apartments land city town community church foundation charity family me one xyz top club vip icu fun link click zone center expert experts guru ninja rocks cool global international earth green eco travel tours vacations hotel events wedding fashion clothing boutique jewelry shoes toys games game sports football golf run bike cars auto parts taxi delivery supply supplies tools equipment industries enterprises holdings partners associates careers work berlin london paris nyc miami vegas boston tokyo amsterdam wien koeln hamburg cat swiss scot wales quebec asia africa google apple post bio science vet pet dog plus ltd llc inc gmbh'.split(' '));
const MAILERS = { gmail: 'com', googlemail: 'com', icloud: 'com', aol: '', yahoo: '', hotmail: '', outlook: '', live: '', msn: '', protonmail: '', comcast: 'net', verizon: 'net', att: 'net', sbcglobal: 'net' };
const MISTYPED = /^(?:gmial|gmai|gamil|gnail|gmaill?l|gmil|gmal|gmali|gmaik|gemail|hotmial|hotmal|hotmai|hotmil|homail|yaho|yahooo|yhaoo|yahho|yaoo|outlok|outloo|outook|outlookk|iclod|icoud|iclould|icloude)$/;
/** One whole address and nothing else: one @, a name, a domain, an ending that exists. */
function isEmail(w) {
  const m = /^([\p{L}\d!#$%&'*+/=?^_`{|}~-]+(?:\.[\p{L}\d!#$%&'*+/=?^_`{|}~-]+)*)@((?:[\p{L}\d](?:[\p{L}\d-]*[\p{L}\d])?\.)+)([a-z]{2,24})$/iu.exec(w); if (!m) return false;
  const end = m[3].toLowerCase(), all = m[2].slice(0, -1).toLowerCase().split('.'), house = all[all.length - 1]; if (end.length > 2 && !ENDINGS.has(end)) return false;
  if (all.some(p => MISTYPED.test(p))) return false; if (all.length === 1 && house in MAILERS && (/^(?:co|cm|om|ne)$/.test(end) || (MAILERS[house] && MAILERS[house] !== end))) return false;
  return !/^(?:your[._-]?(?:name|email|mail)|(?:first|full)[._-]?(?:name)?[._-]?last(?:name)?|firstname|name|e?mail|username)$/i.test(m[1]);
}
/** One phone number: with a + the length of its country, without one a US number (or one that starts with 0, as other countries write theirs). */
function isPhone(raw, abroad) {
  const s = raw.trim(), d = s.replace(/\D/g, ''), n = d.length, us = x => /^[2-9]\d\d[2-9]\d{6}$/.test(x) && !/^(\d)\1{9}$/.test(x);
  if (/^(\d)\1+$/.test(d)) return false; if (/^\(?\+/.test(s)) return d[0] === '1' ? n === 11 && us(d.slice(1)) : n >= 8 && n <= 15;
  if (n === 10 && us(d)) return true; if (n === 11 && d[0] === '1' && us(d.slice(1))) return true;
  if (d[0] === '0' && n >= 9 && n <= 15) return !/^\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}$/.test(s);
  return !!abroad && n >= 8 && n <= 15;
}
const BROKEN = /\ufffd|\u00c3[\u0080-\u00bf]|\u00e2\u20ac|\u00c2[\u00a0-\u00bf]|\u00ef\u00bf\u00bd|\p{Co}/u, SYMBOL = /[\p{Cc}\ufb00-\ufb06\uff01-\uff5e\u2190-\u2bff\u3000]|\p{So}|[\u{1d400}-\u{1d7ff}]|\p{Extended_Pictographic}/u, FINE = /[\u00a9\u00ae\u2122\u00b0\u00a6]/g;
const OTHER = /(?![\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}])\p{L}/u;      // the file's typeface has Latin, Greek and Cyrillic letters: Chinese or Arabic come out as question marks
const SPACED = /(?:^|\s)(?:\p{L} ){4,}\p{L}(?=\s|$)/u, HIDDEN = /\p{Cf}/u, MIXED = /\p{Script=Latin}\p{Script=Cyrillic}|\p{Script=Cyrillic}\p{Script=Latin}/u;      // MIXED: a Cyrillic letter that looks like a Latin one, inside a word
// ---- words somebody meant to replace, and code left over from a web page
const KIND = '(?:your|insert|enter|add|fill|type|company|employer|organi[sz]ation|name|full name|first name|last name|number|metric|result|percent(?:age)?|amount|date|start|end|month|year|title|job title|role|position|city|state|location|address|phone|email|link|url|linkedin|degree|major|school|university|college|skill|tool|software|industry|department|team size|description|details?|tbd|todo|placeholder|n|x+|#+|\\d*x)',
  ROUND = '(?:number|metric|amount|percent(?:age)?|(?:full |first |last |company |employer |school |job |tool )?name|job title|date|team size|url|tbd|todo|placeholder|x+|#+)';      // in round brackets "(N)" or "(phone)" can be meant
const LEFT = [/^(?:new bullet point|bullet point|your name|your phone|your email|start - end|new skill|new row|job title|description|n\/a|tbc|\.{2,}|\u2026|-+|\?+)$/i,
  new RegExp('[\\[{\u00ab]\\s*' + KIND + '(?![\\p{L}\\d])[^\\]}\u00bb]*[\\]}\u00bb]', 'iu'), new RegExp('\\(\\s*(?:(?:insert|fill in|enter (?:your|the|a|number|name|date))(?!\\p{L})[^)]*|(?:add|type)\\s+(?:your|the|a|an|' + ROUND + ')(?!\\p{L})[^)]*|' + ROUND + '(?:\\s+(?:here|of \\p{L}+))?|your [^)]*)\\s*\\)', 'iu'),
  /(?<![\p{L}\d])<\s*(?!(?:canvas|video|audio|svg|iframe)>)\p{L}[^<>]{0,60}>/u, /(?<![\p{L}\d_])(?:\[\s*(?:[_.\s\u2026-]*|\?+)\]|\(\s*[_.\u2026?]*\s*\))/u, /(?<![\p{L}\d])_{2,}(?![\p{L}\d])|_{3,}|\.{4,}|\?{2,}/u,
  /(?<![\p{L}\d.])(?:[Xx]{1,4}|[Nn]{1,3}|[Yy]{1,3}|#+)\s?%|[$\u20ac\u00a3]\s?(?:[Xx]{1,}(?:[,.][Xx]+)*|#+|_+)(?![\p{L}\d])|(?<![\p{L}\d#])#{2,}/u, /(?<![\p{L}\d-])(?:X\+|XX+(?=[\s,.+]|$)(?!\s?X)|X[,.]X+)/u,
  /(?<![\p{L}\d-])(?<!\b(?:OS|Gen|Generation|Mac|Model|Final Cut Pro|Logic Pro|Title|Type|Factor|Space|Brand|Project|Windows|iPhone) )X (?:new |more )?(?:years?|months|weeks|days|hours|people|employees|associates|staff|clients|customers|users|projects|stores|members|hires|students|patients|calls|units|dollars|percent)(?!\p{L})/u,
  /\b(?:lorem ipsum|dolor sit amet)\b|\{n\}|(?<![\p{L}\d])(?:TBD|TBA|TODO|FIXME)(?![\p{L}\d])/iu, /(?<!\p{L})(?:insert|enter|add|type) (?:your |a |the )?(?:number|metric|text|name|company|date|title|description|bullet|result)s? here(?!\p{L})/iu];
// a field that is only the name of the field, and the same words inside a line: "Shift lead at Company Name"
const STAND_IN = /^(?:(?:your |the |previous |current |last )?(?:company|employer|organi[sz]ation|business|school|university|college|institution|degree|course|certification|skill|project|manager)(?:'s)? name|(?:your )?(?:job|position|role) title|your (?:title|position|role|company|employer|school|degree|city|location|summary|headline|skills?)|(?:company|employer|school|university) (?:xyz|abc)|(?:skill|tool|bullet|duty|task|achievement|responsibility) ?#?(?:\d+|one|two|three)|city,? (?:state|st)|city|state|location|xyz(?: (?:company|corp|inc))?|degree|field of study|month year|graduation (?:date|year)|(?:mm\/)?yyyy)$/i;
const NAMED = /(?<!\p{L})(?:at|for|with|from|joined|of) (?:Company|Employer|Organi[sz]ation|School|University|COMPANY|EMPLOYER) (?:Name|NAME|XYZ|X)(?!\p{L})/u;
const LINKS = /\S+@\S+\.\w+\S*|(?:https?:\/\/|www\.)\S+|\S+\.(?:com|org|net|io|dev|me|co|app)\/\S*/gi;
function unfinished(t, ref) { const s = String(t || '').replace(LINKS, ' '); return LEFT.some(r => r.test(s)) || NAMED.test(s) || (/^(?:headline|job:\d+:(?:title|org)|edu:|skill:|certs|contact)/.test(ref) && s.split(/\s*[|;]\s*|\s*,\s(?!st\b|state\b)/i).some(p => STAND_IN.test(p.trim()))); }
const TAG = /<!--.*?-->|<\/?(?:a|b|i|u|p|s|br|hr|em|strong|span|div|font|ul|ol|li|h[1-6]|table|tbody|thead|tr|td|th|img|sup|sub|small|code|pre|section|header|style|script|center|blockquote)(?:\s[^<>]*)?\/?>/gi;
const NAMES_OF = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', ndash: '-', mdash: '-', bull: '', middot: '', hellip: '...', copy: '\u00a9', reg: '\u00ae', trade: '\u2122', deg: '\u00b0', eacute: '\u00e9', egrave: '\u00e8', aacute: '\u00e1', iacute: '\u00ed', oacute: '\u00f3', uacute: '\u00fa', ntilde: '\u00f1', uuml: '\u00fc', ouml: '\u00f6', auml: '\u00e4', ccedil: '\u00e7', euro: '\u20ac', pound: '\u00a3', cent: '\u00a2', shy: '', zwnj: '', zwj: '', ensp: ' ', emsp: ' ', thinsp: ' ', frac12: '1/2', times: 'x' };
const ENTITY = /* the clean-up of a line turns its ; into a comma */ new RegExp('&(?:(' + Object.keys(NAMES_OF).join('|') + ')|#(\\d{2,6})|#[xX]([\\da-fA-F]{2,5}))(?:;|,\\s?)', 'g'), MARKS = /`{3}|\]\(https?:|^#{2,6}\s|\\[nt](?=\s|$|[A-Z])|\\u[\da-fA-F]{4}/;
function uncoded(t) {
  let s = t.replace(/&amp(?:;|,\s?)(?=(?:amp|lt|gt|quot|nbsp|#\d+)[;,])/g, '&'); for (let i = 0; i < 3; i++) s = s.replace(ENTITY, (all, w, dec, hex) => {
    const c = dec ? +dec : parseInt(hex, 16), sign = w ? NAMES_OF[w] : c > 31 && c < 0x110000 && !(c >= 0xd800 && c < 0xe000) ? String.fromCodePoint(c) : ' ';
    return sign + (/\s$/.test(all) && !/^['\u2019\p{L}]$/u.test(sign) ? ' ' : '');
  });
  return s.replace(TAG, ' ').replace(/\s+/g, ' ').replace(/ ([,.;:])/g, '$1').trim();
}
const has = (re, t) => { re.lastIndex = 0; const y = re.test(t); re.lastIndex = 0; return y; };
function fields(d) {
  const L = ['name', 'headline', 'contact', 'summary']; (d.experience || []).forEach((j, i) => { L.push('job:' + i + ':title', 'job:' + i + ':org', 'job:' + i + ':dates'); (j.bullets || []).forEach((_, n) => L.push('job:' + i + ':b:' + n)); });
  if (d.earlier) L.push('earlier'); (d.additional || []).forEach((s, i) => { L.push('addh:' + i); (s.bullets || []).forEach((_, n) => L.push('add:' + i + ':b:' + n)); });
  (d.competencies || []).forEach((_, i) => L.push('skill:' + i + ':label', 'skill:' + i + ':items')); if ((d.certifications || []).length) L.push('certs');
  (d.achievements || []).forEach((_, i) => L.push('ach:' + i)); (d.education || []).forEach((_, i) => L.push('edu:' + i + ':degree', 'edu:' + i + ':org', 'edu:' + i + ':dates')); (d.notes || []).forEach((_, i) => L.push('note:' + i));
  return L;
}
function plainer(t) {
  return t.replace(/\p{Cf}/gu, '').replace(/\s*[\u2192\u279c\u27a1]\ufe0f?\s*/g, ' to ').replace(/\u2265/g, '>=').replace(/\u2264/g, '<=').replace(/[\ufb00-\ufb06\uff01-\uff5e\u3000]|[\u{1d400}-\u{1d7ff}]/gu, c => c.normalize('NFKC'))
    .replace(/./gsu, c => FINE_SET.has(c) ? c : SYMBOL.test(c) || /[\ufe0f\u200d]/.test(c) ? ' ' : c).replace(/\s+/g, ' ').replace(/ ([,.;:])/g, '$1').trim();
}
const FINE_SET = new Set(['\u00a9', '\u00ae', '\u2122', '\u00b0', '\u00a6']);
const quote = (s, max) => '\u201c' + (s.length > max ? s.slice(0, max - 1).trim() + '\u2026' : s) + '\u201d';
const yes = (key, label) => ({ key, ok: true, label }), no = (key, label, fix, say) => ({ key, ok: false, label, fix: fix || null, say: say || '' });

function readable(d, RC, o) {
  const label = 'Every word can be read by hiring software', all = fields(d).map(ref => [ref, String(RC.getRef(d, ref) || '')]);
  const go = (ref, more) => ({ kind: 'go', ref, say: 'Show me', ...more }), edit = (hit, f, say) => { const edits = hit.map(([ref, t]) => ({ ref, to: f(t) })), bad = edits.find(e => !e.to); return bad ? go(bad.ref) : { kind: 'edit', edits, say }; };
  const broken = all.find(([, t]) => BROKEN.test(t) || SPACED.test(t) || MIXED.test(t)); if (broken) return no('read', 'Some letters are broken', { kind: 'go', ref: broken[0], say: 'Show me' });
  const other = all.find(([, t]) => OTHER.test(t)); if (other) return no('read', 'Some letters may not print', { kind: 'go', ref: other[0], say: 'Show me' });
  const code = all.filter(([, t]) => has(TAG, t) || has(ENTITY, t)); if (code.length) return no('read', 'Some web code is left in it', edit(code, uncoded, 'Take it out'));
  const marks = all.find(([, t]) => MARKS.test(t)); if (marks) return no('read', 'Some web code is left in it', go(marks[0]));
  const hidden = all.filter(([, t]) => HIDDEN.test(t.replace(/\p{Extended_Pictographic}[\ufe0f\u200d]*/gu, ''))); if (hidden.length) return no('read', 'It has hidden letters', edit(hidden, plainer, 'Take them out'));
  const odd = all.filter(([, t]) => SYMBOL.test(t.replace(FINE, '')));
  if (odd.length) { const clean = odd.map(([ref, t]) => ({ ref, to: plainer(t) })); return no('read', odd.length > 1 ? 'Some symbols may not be read' : 'A symbol may not be read', clean.every(c => c.to) ? { kind: 'edit', edits: clean, say: odd.length > 1 ? 'Take them out' : 'Take it out' } : { kind: 'go', ref: clean.find(c => !c.to).ref, say: 'Show me' }); }
  const open = all.find(([ref, t]) => ref !== (o.busy || '') && !/^(?:name|contact|job:\d+:dates)$/.test(ref) && unfinished(t, ref)); if (open) return no('read', 'One line is not finished', { kind: 'go', ref: open[0], all: true, say: 'Show me' });
  const blank = (d.experience || []).findIndex(j => isWork(j) && !String(j.title || '').trim()); if (blank >= 0 && 'job:' + blank + ':title' !== (o.busy || '')) return no('read', 'One job has no title', go('job:' + blank + ':title', { hold: 'Job title', say: 'Add it' }));
  // twice in one job is a slip; the same duty at two jobs is normal
  const seen = new Set(), same = t => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const twice = bullets(d).concat((d.achievements || []).map((t, i) => ({ ref: 'ach:' + i, t }))).find(b => { const k = b.ref.replace(/(?::b)?:\d+$/, '') + ' ' + same(b.t); if (same(b.t).length < 12) return false; if (seen.has(k)) return b.ref !== (o.busy || ''); seen.add(k); return false; }); if (twice) return no('read', 'One line is there twice', go(twice.ref, { all: true }));
  const rows = (d.experience || []).map(j => same([j.title, j.company, j.dates].join(' '))), again = rows.findIndex((k, i) => k && rows.indexOf(k) < i); if (again >= 0) return no('read', 'One job is there twice', go('job:' + again + ':title'));
  return yes('read', label);
}
function headings(d, RC) {
  const L = RC.lines(d), spec = RC.look() && RC.look().headings, own = new Set(d.lang && spec && spec.langs[d.lang] || []);
  const odd = L.find(l => l.k === 'h' && !own.has(l.t) && !USUAL.test(l.t)); if (odd) return no('heads', 'Unusual heading ' + quote(odd.t[0] + odd.t.slice(1).toLowerCase(), 12), odd.ref ? { kind: 'go', ref: odd.ref, all: true, say: 'Change it' } : null);
  if (!L.some(l => l.k === 'head')) return no('heads', 'No job or school on it yet', null, 'Hiring software looks for these first.');
  return yes('heads', 'Usual headings, one column');
}
function contact(d) {
  const parts = d.contact || [], t = parts.join(' | '), look = { kind: 'go', ref: 'contact', say: 'Fix it' };
  if (!d.name || /^(?:(?:your|full|first|last|candidate|applicant)?\s*(?:full )?name|(?:your )?first(?:[ -]?name)?(?: (?:and|&))? (?:middle(?: ?name)? )?(?:last|sur)(?:[ -]?name)?|name surname|resume|curriculum vitae)$/i.test(d.name.trim()) || !/\p{L}/u.test(d.name) || unfinished(d.name, 'name')) return no('contact', 'Your name is missing', { kind: 'go', ref: 'name', hold: 'Your Name', say: 'Add it' });
  const words = t.split(/[\s|,;]+/).map(w => w.replace(/^[(<\["']+|[)>\]"'.]+$/g, '').replace(/^(?:e-?mail|mail|mailto)[:=]/i, '')).filter(w => /@/.test(w)), handle = w => /^@[\w-]+$/.test(w), mails = words.filter(w => !handle(w));
  // the pieces that can be a phone number: without links, addresses, a nine-digit zip code and an extension
  const rest = parts.flatMap(p => p.split(/\s\/\s|[;,]|\s{2,}|\s(?:or|and)\s/i)).map(p => p.replace(/(?<=\d)\s*(?:x|ext\.?|extension)\s*\d{1,6}\b/gi, ' ').replace(/\S*@\S*/g, ' ').replace(/\S*[\p{L}]\S*\/\S*|\S*\.[a-z]{2,}\S*/giu, ' ').replace(/\b\d{5}-\d{4}\b/g, ' '));
  const numbers = rest.flatMap(p => p.match(/\(?\+?\(?\d[\d\s().\/\u2010-\u2013-]{5,}\d/g) || []);
  if (!numbers.some(n => isPhone(n, !!d.lang))) return numbers.length ? no('contact', 'Phone number looks ' + (numbers.every(n => n.replace(/\D/g, '').length < 10) ? 'cut off' : 'wrong'), look) : no('contact', 'Your phone number is missing', { kind: 'go', ref: 'contact', hold: 'Your phone', say: 'Add it' });
  const off = mails.find(w => !isEmail(w)); if (off) return no('contact', /@.*@|\..*@.*\.[a-z]{2,}$|@.*\.[a-z]{2,}$/i.test(off) ? 'Email looks wrong' : 'Email looks cut off', look);
  if (!mails.length) return words.length ? no('contact', 'Email looks cut off', look) : no('contact', 'Your email is missing', { kind: 'go', ref: 'contact', hold: 'Your email', say: 'Add it' });
  if (parts.some(p => unfinished(p, 'contact'))) return no('contact', 'Your contact line is not finished', look);
  return yes('contact', 'Your phone and email are easy to find');
}
const years = n => n + (n === 1 ? ' year' : ' years'), OLDEST = 1940;
/** Dates that cannot be right: the end before the start, a year before 1940, a start or an end that is still to come (for work), school more than ten years ahead. */
function oddDates(dates, now, work) {
  const p = ends(dates); if (!p.length) return false; if (p.length > 1 && NOW.test(bare(p[0]))) return true;
  if ((String(dates).match(/\d{4,}/g) || []).some(y => y.length > 4 || +y < OLDEST || +y > now.getFullYear() + 10)) return true;
  if (p.length > 2) return false; const today = now.getFullYear() * 12 + now.getMonth(), a = month(p[0], false, now), last = p[p.length - 1], b = month(last, true, now), ahead = (s, m) => (/^\d{4}$/.test(s) ? +s > now.getFullYear() : m !== null && m > today);
  return (a !== null && b !== null && b < a) || (work && (ahead(p[0], a) || ahead(last, b)));      // "2026" in 2026 is not still to come
}
function yearsAddUp(d, now) {
  const jobs = d.experience || [], wrong = jobs.findIndex(j => oddDates(j.dates, now, isWork(j)));
  if (wrong >= 0) return no('years', 'One job has odd dates', { kind: 'go', ref: 'job:' + wrong + ':dates', say: 'Show me' }, jobs[wrong].dates);
  const school = (d.education || []).findIndex(e => oddDates(e.dates, now, false)); if (school >= 0) return no('years', 'One school has odd dates', { kind: 'go', ref: 'edu:' + school + ':dates', say: 'Show me' });
  if ([...String(d.earlier || '').matchAll(/\(([^()]*\d{4}[^()]*)\)/g)].some(m => oddDates(m[1].split(',').pop(), now, true))) return no('years', 'An earlier job has odd dates', { kind: 'go', ref: 'earlier', say: 'Show me' });
  const said = ['headline', 'summary'].flatMap(ref => claims(d[ref]).map(c => ({ ...c, ref }))), worked = monthsWorked(workDates(d), now), most = said.filter(c => c.n !== null).sort((a, b) => b.need - a.need)[0], short = said.filter(c => worked < c.need);
  if (!said.length) return yes('years', 'Your job dates are in order');
  if (!short.length) return yes('years', most.n + (most.full ? '+' : '') + (most.n === 1 ? ' year' : ' years') + ' adds up with your job dates');
  const unread = short.find(c => c.n === null); if (unread) return no('years', 'A number of years is not clear', { kind: 'go', ref: unread.ref, say: 'Show me' });
  const blank = jobs.findIndex(j => isWork(j) && !range(j.dates, now)); if (blank >= 0) return no('years', jobs[blank].dates ? 'One job has unusual dates' : 'One job has no dates', goDates(d, blank));
  const real = Math.floor(worked / 12), loose = short.find(c => !c.sure); if (!real || loose) return no('years', 'It says ' + years(most.n) + ', dates show ' + (real || 'less'), { kind: 'go', ref: (loose || most).ref, say: 'Show me' });
  const edits = ['headline', 'summary'].map(ref => { let t = d[ref] || ''; said.filter(c => c.ref === ref && worked < c.need).sort((a, b) => b.at - a.at).forEach(c => { const old = t.slice(c.at, c.at + c.len), a = c.decade && t.slice(0, c.at).match(/\ban? $/i) ? 2 : 0; t = t.slice(0, c.at - a) + (c.decade ? years(real) : c.dash ? real + '-year' : (real + old.slice(c.num)).replace(/\byears?\b/i, real === 1 ? 'year' : 'years')) + t.slice(c.at + c.len); }); return { ref, to: t }; }).filter(e => e.to !== d[e.ref]);
  return no('years', 'It says ' + years(most.n) + ', dates show ' + real, { kind: 'edit', edits, say: 'Change it to ' + years(real) });
}
// the parts of a date that have a look: how the month is written, what stands between, the word for today
function look(dates) {
  const p = ends(dates), one = s => { let m; return NOW.test(bare(s)) ? 'now' : /^\d{4}$/.test(s) ? 'year' : /^(?:0?[1-9]|1[0-2])\/\d{4}$/.test(s) ? 'number' : (m = s.match(/^(\p{L}[\p{L}\p{M}]{2,})(\.?)(,?)\s+\d{4}$/u)) && monthNo(m[1]) >= 0 ? (m[2] ? 'dot' : m[3] ? 'comma' : bare(m[1]) === 'may' ? 'may' : LONG.includes(bare(m[1])) ? 'full' : 'short') : 'other'; };
  const gap = (String(dates || '').match(/\s*[\u2013\u2014-]\s*|\s+to\s+/i) || [''])[0], today = p.find(s => NOW.test(bare(s)));
  return { ends: p.map(one), gap: p.length > 1 ? gap.toLowerCase() : '', now: today ? today.toLowerCase() : '' };
}
function goDates(d, i) { return d.experience[i].dates ? { kind: 'go', ref: 'job:' + i + ':dates', say: 'Show me' } : { kind: 'go', ref: 'job:' + i + ':dates', hold: 'Start - End', say: 'Add them' }; }
function sameDates(d) {
  const jobs = (d.experience || []).map((j, i) => ({ ref: 'job:' + i + ':dates', i, job: isJob(j), dates: j.dates || '', look: look(j.dates) })), school = (d.education || []).map((e, i) => ({ ref: 'edu:' + i + ':dates', dates: e.dates || '', look: look(e.dates) }));
  const none = jobs.find(j => j.job && (!j.dates || /^start - end$/i.test(j.dates))); if (none) return no('dates', 'One job has no dates', goDates(d, none.i));
  const strange = jobs.find(j => j.job && (j.look.ends.length > 2 || j.look.ends.includes('other'))); if (strange) return no('dates', 'One job has unusual dates', { kind: 'go', ref: strange.ref, say: 'Show me' });
  const months = e => ['short', 'full', 'may', 'number', 'dot', 'comma'].includes(e), withMonths = jobs.filter(j => j.job && j.look.ends.some(months)), from = j => +(j.dates.match(/\d{4}/) || [0])[0];
  // years alone ("2019 - 2021") are fine for every job, or for the older ones: not for a job that began after one with months, and not half and half in one job
  const bareYear = jobs.find(j => j.job && j.look.ends.includes('year') && withMonths.some(m => m === j || from(j) > from(m)));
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
