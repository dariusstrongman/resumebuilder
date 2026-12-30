// hard.mjs (12-30): the things a job will not bend on, read from the posting and from the resume, and what a miss does to the match.
//   asksOf(title, posting)   -> what is REQUIRED: { opt: [[years, degree], ...] any one of these is enough, eq: experience may stand in for the degree, lic: [...], clear, lvl } or null
//   personOf(resume, now)    -> { years, jobs, degree, lic, text }; what the resume does not say is null, never zero
//   judge(...)               -> { pct 0-100, gaps: [{ kind, text }], unsure: [text], over }
// Preferred, desired and "a plus" are never a requirement. A posting that states nothing asks for nothing. Every miss lowers the highest number a job can get.
import { family, GROUPS } from './family.mjs';
import { tidy, unfold } from './sources.mjs';
import { levelOf } from './level.mjs';

const NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 }, NUM = '(\\d{1,2}(?:\\.\\d)?|' + Object.keys(NUMS).join('|') + ')';
const num = (s) => NUMS[s.toLowerCase()] ?? +s;
const PREF = /\b(preferred|preferably|prefer(?:s|ence)?|is a plus|are a plus|a plus|a big plus|pluses|desired|desirable|desirably|nice[- ]to[- ]have|ideal(?:ly)?|(?:a|is a|strong) bonus|bonus points|helpful|beneficial|advantageous|an advantage|an asset|optional|not required|not necessary|not needed|recommended)\b/i;
const FIRM = /\b(required|requires?|must|minimum|at least|mandatory|need(?:ed)?|necessary)\b/i;
const H_PREF = /\b(preferred|nice[- ]to[- ]haves?|bonus|desired|desirable|a plus|pluses|good to have|preferences?|ideal(?:ly)?|stand out|even better|extra credit|set you apart|additional qualifications)\b/i, H_REQ = /\b(requirements?|qualifications?|required|must[- ]haves?|need|bring|you have|you['’]ll have|looking for|who you are|skills|experience|education|about you|candidate|eligibility|licens\w+|certifications?)\b/i;
const H_OUT = /\b(benefits?|perks|we offer|compensation|salary|pay|rewards|about (us|the (company|team|firm|organization)|our)|who we are|why (join|work|you|us)|our (company|mission|values|culture|story|commitment|team|promise)|equal|eeo|diversity|accommodations?|how to apply|privacy|disclaimers?|company)\b/i, H_DUTY = /\b(responsibilit\w+|duties|what you(['’]ll| will)? ?(do|be doing|own)|(job|position|role) (summary|description|overview|purpose)|the role|your role|overview|essential functions|day[- ]to[- ]day)\b/i;
const YEARS = new RegExp('\\b' + NUM + '\\s?(?:\\(\\s?\\d{1,2}\\s?\\)\\s?)?(\\+|plus\\b)?\\s?(?:(?:-|–|—|to|or)\\s?(?:' + NUM + ')\\s?(?:\\(\\s?\\d{1,2}\\s?\\)\\s?)?\\+?\\s?)?(?:o[rf] more |full |consecutive |\\+ ?)?-?(years?|yrs?|months?)\\b\\.?', 'gi');
const NOT_YEARS = /^['’]?\s*(?:-?\s?old\b|(?:of )?(?:(?:safe|clean|verifiable) )?driv(?:ing|er) (?:experience|history|record)|of age|and older|or older|contract|term\b|program|(?:\w+ ){0,2}degree|warranty|college|university|assignment|commitment|probation|period\b|in business|of service|anniversary|limited|lease|or newer|post[- ]?hire|after hire|from (?:date|hire))/i, BEFORE_NOT = /(?:\b(?:last|past|previous|every|within|for over|for nearly|for more than|over the|celebrating|after|first|each|valid for|up to|less than|under|next|no more than|age|aged|in|founded|ages)\s(?:the\s|a\s|of\s)?(?:last\s|past\s|first\s)?|\bour\s|\bover the course of\s)$/i;
const US = /\b(we have|we['’]ve|our (?:company|team|firm|family|clients|history)|has been|have been (?:in|serving|providing)|company with|combined|collective|family[- ]owned|founded|since \d{4}|serving|in business|legacy|history|heritage|leader in|trusted)\b/i, WORK = /\b(experience|experienced|background|track record|working|worked|expertise|history of|practice|exp\b|in an?\b|as an?\b)/i;
const DEG = [[5, /\b(ph\.?\s?d\.?|doctorate|doctoral(?: degree)?|pharm\.?d|doctor of \w+|juris doctor|j\.d\.)(?=\W|$)/gi], [4, /\b(master['’]?s?['’]?(?: of (?:science|arts|business|education|engineering|social)\b[\w ]{0,18}| degree|['’]s(?: level)?| in\b)|masters\b|m\.b\.a\.|mba\b|msn\b|msw\b|m\.s\.|m\.ed\b|graduate degree|advanced degree)/gi],
  [3, /\b(bachelor['’]?s?['’]?(?: degree)?|baccalaureate(?: degree)?|b\.s\.?(?:\/b\.a\.?)?|bachelor of \w+|bs\/ba|ba\/bs|bs\/ms|b\.a\.?|bsn\b|bs(?= (?:degree|in\b|or\b|and\b|with\b))|ba(?= (?:degree|in\b|or\b))|(?:4|four)[- ]year (?:college |university )?(?:degree|college)|(?:undergraduate|college|university) degree|degree(?= in\b| required|, or equivalent| from an? (?:accredited|four)| or equivalent))/gi],
  [2, /\b(associate(?:['’]?s)?['’]?(?: of (?:science|arts|applied science))? degree|associate(?:['’]s|s['’])(?= in\b| or\b|,? bachelor|\/)|(?:2|two)[- ]year (?:\w+ )?degree|a\.a\.s?\.?|aas\b)/gi], [1, /\b(high[- ]?school(?: diploma| degree| graduate| education| equivalen\w+)?|h\.?s\.? diploma|hs\/ged|g\.?e\.?d\b\.?|secondary school diploma)/gi]];
const NOT_DEG = /\b(pursuing|enrolled|student|students|currently (?:in|attending)|tuition|scholarship|working towards?|progress towards?|candidates? for|(?:while|when) (?:you )?(?:earn|get)|earn your|benefit|assistance|reimburse\w*|training program|ability to obtain)\b/i;
const has = (re, t) => { re.lastIndex = 0; const r = re.test(t); re.lastIndex = 0; return r; };       // the g ones remember where they stopped
const EQ = /\bequivalent (?:combination|(?:\w+ ){0,3}experience|military|training|education)|\bor (?:an? )?equivalent\b(?! ?(?:\(|\bged))|combination of (?:\w+[ ,]+){0,4}(?:education|experience|training)|\bin lieu of\b|\bor (?:commensurate |related |relevant |comparable |similar |significant |proven )(?:\w+ )?experience|\bsubstitut\w+|experience (?:may|can|will) (?:be )?(?:considered|accepted|count)|\bmay be considered\b/i;

// ---- licences nobody can work without. title: the title alone says it. cap: the highest match without it (one you get in weeks is a smaller gap than one you get in years)
const LIC = [
  ['np', 'a nurse practitioner license', 15, /\b(nurse practitioners?|np|fnp|pmhnp|agnp|aprn|crnp)\b/i, /\bnurse practitioner|\b(fnp|pmhnp|agnp|aprn|crnp)\b/i],
  ['rn', 'an RN license', 15, /\b(rn|registered nurses?)\b/i, /\bregistered nurse\b|\brn\b/i],
  ['lpn', 'an LPN license', 20, /\b(lpn|lvn|licensed (?:practical|vocational) nurses?)\b/i, /\b(lpn|lvn)\b|licensed (?:practical|vocational) nurse/i],
  ['cna', 'a CNA certificate', 40, /\b(cna|stna|certified nurs(?:ing|e) (?:assistant|aide)s?|state[- ]tested nurs\w+ \w+|certified nursing)\b/i, /\b(cna|stna)\b|certified nurs(?:ing|e)/i],
  ['cma', 'a medical assistant certificate', 40, /\b(cma|rma|ccma|certified medical assistant|registered medical assistant|medical assistant certif\w+)\b/i, /\b(cma|ccma)\b|certified medical assistant/i],
  ['rbt', 'the RBT certificate', 45, /\b(rbt|registered behaviou?r technician)\b/i, /\brbt\b|registered behaviou?r tech/i],
  ['pharmtech', 'a pharmacy technician license', 40, /\b(pharmacy technician|cpht|pharm tech)\b/i, null],
  ['pharmacist', 'a pharmacist license', 10, /\bpharmacist\b/i, /\bpharmacist\b(?!.*\b(tech|assistant|intern)\b)/i],
  ['cdl', 'a CDL', 25, /\b(cdl|commercial driver['’]?s?['’]? licen[sc]e|class[- ][ab] (?:cdl|licen[sc]e|driver))\b/i, /(?<!non[- ]|no )\bcdl\b|\bclass[- ]?a\b.*\bdriver/i],
  ['therapist', 'a therapist license', 15, /\b(lcsw|lmft|lpc|lmhc|lcpc|psy\.?d|licensed (?:clinical |professional |mental |marriage |independent )[\w ]{0,24}(?:worker|therapist|counselor|psychologist)|licensed therapist)\b/i, /\b(lcsw|lmft|lpc|lmhc|lcpc)\b|licensed (?:clinical |mental )?[\w ]{0,14}(?:therapist|counselor|social worker)/i],
  ['vettech', 'a veterinary technician license', 35, /\b(lvt|cvt|rvt|(?:licensed|credentialed|certified|registered) vet(?:erinary)? tech\w*)\b/i, /\b(lvt|cvt|rvt)\b|(?:licensed|credentialed|registered) vet/i],
  ['teacher', 'a teaching credential', 30, /\b(?:teaching|teacher['’]?s?|educator|instructional) (?:credential|certific\w+|licen[sc]\w+)|\b(?:specialist|instruction\w*) credential|\bcertified teacher|\b(?:multiple|single) subject (?:teaching )?credential/i, null],
  ['beauty', 'a cosmetology or esthetics license', 25, /\b(cosmetolog\w+|esthetician\w*|esthetics|aesthetician|barber|nail tech\w*|massage therap\w+)\b/i, /\b(licensed )?(esthetician|cosmetologist|massage therapist)\b/i],
  ['insurance', 'an insurance license', 45, /\b(insurance licen[sc]e|licensed insurance|(?:property (?:and|&) casualty|p&c|p & c|life (?:and|&|,)[\w ,&]{0,20}health|health (?:and|&) life|producer['’]?s?) licen[sc]e|(?:active|valid|current|resident) (?:[\w&]+ ){0,3}insurance (?:producer |agent )?licen[sc]e)\b/i, null],
  ['security', 'a security guard license', 50, /\b(guard card|(?:security|guard)(?: officer| guard)? (?:licen[sc]e|registration|card)|class ["“']?d["”']? (?:security|licen[sc]e)|licensed security|security (?:officer|guard) certif\w+)/i, null],
  ['electrician', 'an electrician license', 25, /\b(journeyman|master)(?:['’]s)?(?: \w+)? ?(?:electric\w+|licen[sc]e)|\belectric(?:al|ian['’]?s?) licen[sc]e/i, /\b(journeyman|master) electrician/i],
  ['plumber', 'a plumbing license', 25, /\b(journeyman|master) plumb\w+|\bplumb(?:er['’]?s?|ing) licen[sc]e/i, /\b(journeyman|master) plumber/i],
  ['hvac', 'an HVAC license', 40, /\bhvac(?:\/?r)?(?: \w+)? (?:licen[sc]e|certif\w+)/i, null],
  ['epa608', 'the EPA 608 certificate', 50, /\bepa\b(?=.{0,40}(?:608|certif|licen|universal|type|card))|\b608\b.{0,20}(?:certif|licen)|(?:certif\w+|licen\w+).{0,30}\bepa\b|\buniversal epa\b|\bepa universal\b/i, null],
  ['cpa', 'a CPA license', 40, /\bcpa\b|certified public accountant/i, null],
  ['attorney', 'a law license', 10, /\b(bar (?:admission|membership|license)|admitted to (?:the )?(?:practice|\w+ (?:state )?bar)|member of the \w* ?bar|licensed attorney)\b/i, /\battorney\b(?!.*\b(assistant|paralegal|secretary)\b)/i],
  ['dental', 'a dental hygienist license', 15, /\b(rdh|dental hygien\w+)\b/i, /\bdental hygienist\b/i],
  ['rehab', 'a therapy license', 15, /\b(physical therap\w+|occupational therap\w+|speech[- ]language patholog\w+|cota|pta|respiratory therap\w+)\b/i, /\b(physical|occupational|respiratory) therap(?:ist|y assistant)\b|speech[- ]language pathologist|\b(cota|pta)\b/i],
  ['imaging', 'an imaging license (ARRT)', 20, /\b(arrt|rdms|cnmt|(?:radiolog\w+|ct|mri) technolog\w+)\b/i, /\b(radiolog\w+|x-?ray|ct|mri) tech/i],
  ['physician', 'a medical license', 5, /\b(board[- ](?:certified|eligible)|medical licen[sc]e|licensed physician)\b/i, /\b(physician|psychiatrist|surgeon|hospitalist)\b(?!.*\b(assistant|liaison|recruiter|relations|office|billing|coder|scheduler|sales|advisor)\b)/i]
];
const LIC_OF = Object.fromEntries(LIC.map((l) => [l[0], l])), COVERS = { np: ['rn', 'lpn', 'cna'], rn: ['lpn', 'cna', 'cma'], lpn: ['cna', 'cma'], physician: ['np', 'rn'] };
const NEEDS_PAPER = new Set(['pharmtech', 'beauty', 'rehab', 'dental', 'vettech', 'pharmacist', 'cma', 'physician', 'rn', 'lpn', 'np', 'imaging', 'cna']);        // these words also name the job itself: in a sentence they count only beside a word for the paper
const PAPER = /\b(licen[sc]\w*|licensure|certif\w+|credential\w*|registered|registration|current|active|valid|unrestricted|arrt|rdh)\b/i, LATER = /\b(ability|able|willing\w*|eligible|eligibility) to (?:\w+ ){0,3}(?:obtain|get|acquire|earn|become|complete|be)\b|\bobtain(?:ed)?\b.{0,40}\bwithin\b|\bwithin (?:\w+ ){0,3}\(?\d*\)? ?(?:days|months|weeks|year)|\bwill (?:train|provide|sponsor|help|pay)|\bwe (?:train|sponsor|provide)|\bafter hire|\bpaid training|\bor (?:be )?(?:eligible|able)|\bnot yet\b|\bif (?:applicable|you)\b|\bin training\b|\bwithout\b|\bno (?:cdl|licen[sc]e|certification)/i;
const CLEAR = /\bts\s?\/\s?sci\b|\b(?:active|current|existing|valid|hold|possess|have|has an?)\b[^.;]{0,50}\b(?:secret|security|top[- ]secret|dod|public trust|q|l)\b[^.;]{0,40}\bclearance\b|\b(?:secret|top[- ]secret)\b[^.;]{0,20}\bclearance\b[^.;]{0,30}\b(?:required|active|current)\b/i, CLEAR_LATER = /\b(obtain|eligib\w+|able to|ability to|be cleared|get a|sponsor\w*)\b/i;

/** Sentences of the posting that state a requirement. */
function* said(posting) {
  let now = 'open';
  for (let l of unfold(tidy(String(posting || '').replace(/&#x[aA];|&#10;/g, '\n').replace(/&#39;|&rsquo;/g, '’'))).split('\n')) {
    l = l.trim(); if (!l) continue;
    const bullet = l.startsWith('• '), lead = /^(?:• )?([^:]{3,60}):\s*(\S.*)?$/.exec(l), head = lead ? lead[1] : !bullet && l.length < 75 && !/[.,;!]$/.test(l) && l.split(' ').length <= 9 ? l : '';
    if (head && !has(YEARS, head) && !(DEG.some(([, re]) => has(re, head)) && !/\beducation\b/i.test(head))) {
      const to = H_PREF.test(head) && !/\brequired\b/i.test(head) ? 'pref' : H_REQ.test(head) ? 'req' : H_OUT.test(head) ? 'out' : H_DUTY.test(head) ? 'duty' : null;
      if (to && (!bullet || (lead && !lead[2]))) now = to;
      if (to && !(lead && lead[2])) continue;
      if (bullet && to === 'pref') continue;
    }
    if (now === 'pref') continue;
    for (const s of l.replace(/^• /, '').split(/(?<=[a-z0-9)%][.;!?])\s+(?=[A-Z0-9•“"(])|\s•\s/)) if (s.length < 4000) yield [now, s];
  }
}
const marks = (s) => { const r = []; for (const [d, re] of DEG) for (const m of s.matchAll(re)) { const x = { d, at: m.index, end: m.index + m[0].length }, over = r.findIndex((o) => x.at < o.end && x.end > o.at); if (over < 0) r.push(x); else if (x.end - x.at > r[over].end - r[over].at) r[over] = x; } return r; };
function yearsIn(s, sec) {
  const r = [];
  for (const m of s.matchAll(YEARS)) {
    const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
    if (NOT_YEARS.test(after) || BEFORE_NOT.test(before) || /\$\s?$/.test(before)) continue;
    const firm = !!m[2] || FIRM.test(s), near = WORK.test(before.slice(-70) + ' ' + after.slice(0, 110));
    if (US.test(s) && !(m[2] && near) && !/\b(you|candidate|applicant|must|required|minimum)\b/i.test(s)) continue;
    if (sec === 'req' ? !near && !firm && m.index > 20 && after.trim().length > 60 : !(near && (firm || /\bexperience\b/i.test(after.slice(0, 80))))) continue;
    if (/\b(?:for|over|with|more than) (?:over |more than |nearly )?$/i.test(before) && sec !== 'req' && !firm) continue;
    let y = num(m[1]); if (/^m/i.test(m[4])) y = Math.round(y / 1.2) / 10; if (y > 30 || ((y === 18 || y === 21) && !near)) continue;
    r.push({ y, at: m.index, end: m.index + m[0].length });
  }
  return r;
}
/** "Bachelor's preferred" out of a sentence that also requires something. '' when all of it is only preferred. */
function firmPart(s) {
  if (!PREF.test(s)) return s;
  const parts = s.split(/(?<=[;,(])|\s(?=\()|\s[-–—]\s|\b(?=(?:and|but|with)\s)|(?<=\))/i).filter((p) => p.trim()), asks = (p) => marks(p).length + yearsIn(p, 'req').length > 0 || LIC.some((l) => l[3].test(p));
  const out = []; let hit = false;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; if (!PREF.test(p)) { out.push(p); continue; }
    hit = true; const word = PREF.exec(p), tail = /preferably|ideally|prefer(?:ence|s)?$/i.test(word[0]);
    if (tail) { out.push(p.slice(0, word.index)); while (i + 1 < parts.length && !FIRM.test(parts[i + 1])) i++; continue; }
    const own = p.slice(0, word.index).replace(/\b(?:strongly|highly|is|are|but|an?|and|or|would be)\b|[^\w]/gi, '');      // '' for "(preferred)": it speaks of what stands before it
    if (own && (p.trim().startsWith('(') || /\(\s*$/.test(out.at(-1) || '') || asks(p.slice(0, word.index)) || /\b(?:college|degree|certif\w+)\b/i.test(p))) continue;
    while (out.length && !FIRM.test(out.at(-1)) && !(own && /;\s*$/.test(out.at(-1)))) { const gone = out.pop(); if (asks(gone) && (/[,;]\s*$/.test(out.at(-1) || '') || /^\s*(?:and|but|with)\b/i.test(gone))) break; }
  }
  return hit ? out.join(' ') : s;
}
/** One sentence -> the ways to meet it: [[years, degree], ...]; [] when it asks for neither. */
function ways(s, sec) {
  const other = /\bor (?:the )?(?:successful )?(?:completion of|an? (?:approved |completed )?(?:apprenticeship|certificate|vocational)|(?:trade|vocational|technical) school|(?:an? )?apprenticeship)/i.test(s), paper = /\blicen[sc]e\b/i.test(s) && LIC[9][3].test(s);      // school is one of several ways in
  const ds = NOT_DEG.test(s) ? [] : marks(s).filter((x) => !(other && x.d > 1) && !(paper && x.d === 5)).filter((x) => sec === 'req' || FIRM.test(s) || (x.d < 5 && /\bdegree|diploma\b/i.test(s) && sec !== 'out')).map((x) => ({ ...x, k: 'd' })), all = [...ds, ...yearsIn(s, sec).map((x) => ({ ...x, k: 'y' }))].sort((a, b) => a.at - b.at);
  if (!all.length) return [];
  const groups = [{}]; let last = null;
  for (const x of all) {
    const g = groups.at(-1), gap = last ? s.slice(last.end, x.at) : '', or = (gap.length < 90 && /\bor\b/i.test(gap)) || /^\s*\/\s*$/.test(gap), next = () => groups.push({ [x.k]: x[x.k] });
    if (g[x.k] === undefined) { if (last && /\bor\b(?!.*\b(?:and|with|plus)\b)[^,;]{0,40}$/i.test(gap) && !/\bor (?:related|equivalent|similar|relevant|other|a related|higher|ged)\b[^,;]*\W*$/i.test(gap)) next(); else if (last && x.k === 'y' && x.d === undefined && /\bor (?:an? )?(?:equivalent|related|relevant|comparable)(?: of| \w+ of)? *(?:at least )?$/i.test(gap)) next(); else g[x.k] = x[x.k]; }
    else if (x.k === 'd') { if (or && g.y === undefined) g.d = Math.min(g.d, x.d); else if (g.y !== undefined && x.d !== g.d) next(); else if (or) next(); else g.d = Math.max(g.d, x.d); }
    else if (or || (g.d !== undefined && last.k === 'd') || (g.d !== undefined && ds.some((d) => d.d > g.d && d.at > x.end && d.at - x.end < 40 && /\b(?:with|and|w\/|plus)\b/i.test(s.slice(x.end, d.at))))) next(); else g.y = Math.max(g.y, x.y);
    last = x;
  }
  return groups.map((g) => [g.y || 0, g.d || 0]);
}
const least = (l) => { const u = l.filter((a, i) => !l.some((b, k) => k !== i && b[0] <= a[0] && b[1] <= a[1] && (b[0] < a[0] || b[1] < a[1] || k < i))); return u.sort((a, b) => a[0] - b[0]).slice(0, 5); };

// ---- fields of study: near ones count as the same
const FIELD = [
  ['computing', 'computing', /\b(computer|computing|software|information (?:technology|systems?|science|security)|informatics|cyber ?security|data (?:science|analytics|engineering)|programming|web development|network(?:ing| engineering| administration)|\bIT\b|\bMIS\b|artificial intelligence|machine learning)\b/i],
  ['engineering', 'engineering', /(?<!software |data |computer |cloud |security |network )\b(engineering|mechatronics|robotics)\b/i], ['math', 'mathematics', /\b(math\w*|statistic\w*|physics|quantitative|actuarial|econometrics|operations research)\b/i], ['science', 'science', /\b(biolog\w*|chemi\w+|biochem\w*|life sciences?|environmental science|geolog\w*|microbiology|laboratory science|natural science\w*)\b/i],
  ['business', 'business', /\b(business|finance|financial|accounting|accountancy|economics|marketing|management|commerce|supply chain|logistics|human resources|hospitality|administration)\b/i], ['health', 'health care', /\b(nursing|bsn|msn|health ?care|public health|medical|medicine|pharmacy|kinesiology|therapy|dental|nutrition|dietetics|clinical|health (?:administration|science\w*))\b/i], ['social', 'psychology or social work', /\b(psycholog\w*|social work|sociolog\w*|counseling|human services|behavior(?:al)?|criminal justice|social sciences?)\b/i],
  ['education', 'education', /\b(education|teaching|curriculum|early childhood)\b/i], ['arts', 'the arts or communications', /\b(english|journalism|communications?|graphic design|design|fine arts|liberal arts|music|film|media|history|humanities|architecture)\b/i], ['law', 'law', /\b(law|legal|juris)\b/i], ['trades', 'a trade', /\b(welding|hvac|automotive|electrical technology|construction|machining|diesel|culinary)\b/i]
];
const NEAR_FIELD = { computing: ['math', 'engineering'], math: ['computing', 'engineering'], engineering: ['computing', 'math'], science: ['health'], health: ['science'], social: ['education', 'health'], education: ['social'] }, fieldsIn = (t) => FIELD.filter((f) => f[2].test(t)).map((f) => f[0]);
/** The rung in the title: 2 for "II", 3 for "III", senior and lead; null when it has none. "Senior living" is a place. */
export function rung(title) {
  const t = ' ' + String(title || '').toLowerCase().replace(/[.,()/–—-]+/g, ' ') + ' ';
  if (/\b(phase|class|type|title|part|war|tier|building|shift|zone|region) (i{1,3}|iv|[1-5])\b/.test(t)) return null;
  const n = [...t.matchAll(/ (?:level )?(iv|v|i{1,3}|[1-5]) (?!st|nd|rd|th|shift|days?|hours?|x )/g)].map((m) => ({ i: 1, ii: 2, iii: 3, iv: 4, v: 5 })[m[1]] || +m[1]).filter((x, i, a) => a.length < 3);
  if (/ (principal|staff (?:software|engineer|machine|data|product)|distinguished|architect ii) /.test(t)) return 5;
  if (/ (senior|sr|snr) (?!living|care|center|citizen|home|housing|services|community|adult|helper|companion|dining|meal|resident)/.test(t) && !/ senior (living|care)/.test(t)) return Math.max(3, n.length ? Math.min(...n) + 1 : 3);
  return n.length ? Math.min(...n) : null;
}
const RUNG_YEARS = [0, 0, 1.5, 4, 6, 8];                                   // what such a title usually means when the posting names no years. Only ever a soft gap

export function asksOf(title, posting) {
  let opt = [[0, 0]], eq = false, clear = false, fld = null, open = false; const lic = new Set(), any = new Set(), soft = new Set(); let refuse = false, noNeed = false;
  for (const [sec, raw] of said(posting)) {
    if (/\bno (?:prior |previous |\w+ )?experience (?:is )?(?:required|necessary|needed)|\bno experience\b/i.test(raw)) noNeed = true;
    const s = firmPart(raw); if (s !== raw) for (const l of LIC) if (l[3].test(raw) && !l[3].test(s)) soft.add(l[0]);
    if (!s) continue;
    if ((sec !== 'out' || FIRM.test(s)) && !/\bin some states\b|\bonly if\b|\bsalary\b|\b(?:maximum of|may be (?:fulfilled|met|used|considered as))\b/i.test(s)) {
      const w = ways(s, sec);
      if (w.length && w.some((x) => x[0] || x[1])) { opt = least(opt.flatMap((a) => w.map((b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1])]))); }
      if (EQ.test(s) && (w.some((x) => x[1] > 1) || w.some((x) => x[0]) || /\bdegree|experience\b/i.test(s)) && !(/\bor (?:an? )?equivalent\b/i.test(s) && !/experience|combination|training/i.test(s) && !w.some((x) => x[1] > 1))) eq = true;
      if (w.some((x) => x[1] > 1)) { const m = marks(s).filter((x) => x.d > 1), of = m.length ? s.slice(m[0].at, m.at(-1).end + 170).split(/[.;](?:\s|$)|\d/)[0] : '', f = fieldsIn(of.replace(/\bbachelor['’]?s? of science\b|\bmaster['’]?s? of (?:science|arts)\b|\bbachelor of arts\b/gi, ' ')); if (f.length) { fld = [...new Set([...(fld || []), ...f])]; if (/\b(?:related|relevant|similar|equivalent|other|any|comparable|or experience|quantitative|technical (?:field|discipline)|stem)\b/i.test(of)) open = true; } }
      if (CLEAR.test(s) && !(CLEAR_LATER.test(s) && !/\bactive\b/i.test(s))) clear = true;
      if (!LATER.test(s) && (sec === 'req' || FIRM.test(s) || /^\W*(?:valid|current|active)\b/i.test(s))) {
        const here = LIC.filter((l) => l[3].test(s) && (!NEEDS_PAPER.has(l[0]) || PAPER.test(s.replace(l[3], ' '))) && (sec === 'req' || PAPER.test(s) || FIRM.test(s)) && !/\b(supervis\w*|report(?:s|ing)? to|assist\w*|under the|work(?:s|ing)? with|support\w*|collaborat\w*|supervision of|(?:direct\w* )?to (?:the|an?))\b/i.test(s.slice(0, Math.max(0, s.search(l[3])))));
        if (here.length > 1 && /\bor\b|\//i.test(s)) any.add(here.map((l) => l[0]).join('|')); else for (const l of here) lic.add(l[0]);
      } else if (LATER.test(s)) for (const l of LIC) if (l[3].test(s)) { refuse = refuse || new Set(); refuse.add(l[0]); }
    }
  }
  const t = String(title || ''); for (const l of LIC) if (l[4] && l[4].test(t) && !/\b(student|trainee|training|apprentice|school|instructor|recruiter|manager of)\b/i.test(t)) { if (![...lic].some((x) => (COVERS[l[0]] || []).includes(x))) lic.add(l[0]); }
  if (/\bts\s?\/\s?sci\b|\b(?:secret|security) clearance\b/i.test(t) && !CLEAR_LATER.test(t)) clear = true;
  for (const l of [...(refuse || []), ...soft]) if (!LIC_OF[l][4]?.test(t)) lic.delete(l);
  const titled = LIC.filter((l) => l[4]?.test(t)).map((l) => l[0]);
  for (const a of any) { const l = a.split('|'); if (titled.length > 1 && titled.every((x) => l.includes(x))) { titled.forEach((x) => lic.delete(x)); lic.add(titled.join('|')); } else if (!l.some((x) => lic.has(x))) lic.add(a); }
  if (/\b(rn)\s*(?:\/|or)\s*(lpn|lvn)\b|\b(lpn|lvn)\s*(?:\/|or)\s*rn\b/i.test(t)) { lic.delete('rn'); lic.delete('lpn'); lic.add('rn|lpn'); }
  if (noNeed && opt.every((o) => o[0] <= 1)) opt = least(opt.map((o) => [0, o[1]]));
  opt = opt.some((o) => !o[0] && !o[1]) ? [] : opt; const lvl = rung(t);
  return opt.length || lic.size || clear || (lvl && lvl > 1) ? { ...(opt.length && { opt }), ...(eq && { eq: 1 }), ...(fld && opt.some((o) => o[1] > 1) && { fld, ...((open || eq) && { rel: 1 }) }), ...(lic.size && { lic: [...lic] }), ...(clear && { clear: 1 }), ...(lvl > 1 && { lvl }) } : null;
}

// ---- the person
const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec', AT = '(?:(' + MON + ')[a-z]*\\.?,? *|(\\d{1,2})[/.])?((?:19|20)\\d\\d)', SPAN = new RegExp(AT + '\\s*(?:-+|–|—|to|through|until|thru)\\s*(?:' + AT + '|(present|current(?:ly)?|now|today|ongoing))|\\bsince ' + AT, 'gi');
const S_WORK = /^(?:[\w&]+ ){0,3}(experience|employment|work history|career history|career|internships?)(?: history)?$/i, S_EDU = /^(?:[\w&,]+ ){0,3}(education|academic\w*|schooling|training)(?: .{0,30})?$/i, S_OTHER = /^(?:[\w&,]+ ){0,3}(skills|summary|profile|objective|certifications?|licenses?|licensure|credentials|projects?|volunteer\w*|awards|languages|references|interests|activities|leadership|publications|affiliations|memberships)(?: .{0,24})?$/i;
const OPEN = /\b(pursuing|expected|in progress|anticipated|candidate|incomplete|coursework (?:toward|completed|in)|some college|credits?|not (?:finished|completed)|did not|attended|currently (?:enrolled|studying|attending)|enrolled|studying for|working towards?|dropped)\b/i;
const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').split(' ').filter((w) => w.length > 2 && !/^(and|the|for|with|inc|llc|senior|junior|lead|level|iii|part|full|time|shift|night|day|assistant|associate|manager|supervisor|specialist|coordinator|present|current|company|team|member|representative|remote|new|staff|worker|professional|director|operator|technician|analyst|engineer)$/.test(w)).map((w) => w.replace(/(?:ies)$/, 'y').replace(/s$/, '')));
const GROUP = {}; for (const g in GROUPS) for (const f of GROUPS[g]) GROUP[f] = g;
export function personOf(resume, now = new Date()) {
  const low = String(resume || '').replace(/\*\*|__|`/g, '').replace(/[–—]/g, '-'), lines = low.split(/\r?\n/).map((l) => l.replace(/^#+\s*/, '').trim()), jobs = [], edu = [], at = now.getFullYear() * 12 + now.getMonth(); let sec = '', work = false, school = false, top = [];
  const head = (l) => { const h = l.replace(/[:_|-]+$/, '').trim(); return h.length < 48 && h.split(' ').length < 7 && !/\d/.test(h) ? (S_EDU.test(h) && !S_WORK.test(h) ? 'edu' : S_WORK.test(h) ? 'work' : S_OTHER.test(h) ? 'other' : '') : ''; };
  const near = (l) => l && l.length < 110 && !/^[-•*·▪]|[.;]$/.test(l) && !head(l) && !has(SPAN, l);
  lines.forEach((l, i) => {
    const h = l && head(l); if (h) { sec = h; if (h === 'work') work = true; if (h === 'edu') school = true; return; }
    if (sec === 'edu') edu.push(l); if (i < 6) top.push(l);
    if (sec === 'edu' || (sec === 'other')) return;
    if (/\b(universit\w+|college|high school|bachelor|diploma|degree)\b/i.test(l) && !work) { edu.push(l); return; }
    for (const m of l.matchAll(SPAN)) {
      const n = (a, b, y, end) => { const k = a ? MON.split('|').indexOf(a.toLowerCase().slice(0, 3)) : b ? b - 1 : 0; return +y * 12 + (a || b ? k + (end ? 1 : 0) : 6); };      // a year alone: its middle
      const from = m[10] ? n(m[8], m[9], m[10]) : n(m[1], m[2], m[3]), to = m[10] || m[7] ? at + 1 : n(m[4], m[5], m[6], true); if (!(to > from) || to - from > 720) continue;
      const own = l.replace(m[0], '').replace(/[|()\s,-]+$/, '').trim(), about = [own, near(lines[i - 1]) ? lines[i - 1] : '', near(lines[i + 1]) ? lines[i + 1] : ''].filter((x) => x.length > 2);
      jobs.push({ from, to: Math.min(to, at + 1), about: about.join(' | ').slice(0, 260), fam: about.map((x) => family(x)).find(Boolean) || null });
    }
  });
  const sum = (l) => { let end = 0, s = 0; for (const j of l.slice().sort((a, b) => a.from - b.from)) { s += Math.max(0, j.to - Math.max(j.from, end)); end = Math.max(end, j.to); } return Math.round(s / 1.2) / 10; };
  const claim = [...low.matchAll(new RegExp('\\b' + NUM + '\\+?(?: or more)? ?\\+? ?(?:years?|yrs?)\\b(?=[^.\\n]{0,60}\\b(?:experience|in|as|of|on|with)\\b)', 'gi'))].filter((m) => !/\b(old|age|warranty)\b/i.test(low.slice(m.index, m.index + 40))).map((m) => num(m[1])).filter((y) => y < 50), said0 = /\bno (?:prior |previous |formal |paid )?(?:work )?experience\b|\bfirst job\b|\bnever (?:had a job|worked)\b/i.test(low);
  let years = jobs.length ? sum(jobs) : null; if (claim.length && (years === null || Math.max(...claim) > years)) years = years === null ? Math.max(...claim) : Math.min(Math.max(...claim), years + 5);
  if (years === null && (said0 || (school && !work && low.length > 200 && /\b(graduat\w+|student|seeking|entry[- ]level)\b/i.test(low)))) years = 0;
  // the highest degree that is finished; a school that names no degree is not known
  let degree = null; const places = school || edu.length ? edu : lines.filter((l) => /\b(degree|diploma|ged|graduat\w+|universit\w+|college)\b/i.test(l) || marks(l).length), future = (l) => [...l.matchAll(/\b(20\d\d)\b/g)].some((m) => +m[1] > now.getFullYear());
  places.concat(top).forEach((l, i) => { for (const x of marks(l)) if (x.d > (degree || 0) && !future(l) && !OPEN.test(l) && !(places[i + 1] && i < places.length && places[i + 1].length < 60 && (future(places[i + 1]) || /^\W*(expected|in progress|anticipated)/i.test(places[i + 1])))) degree = x.d; });
  const studied = [...new Set(places.concat(top).filter((l) => marks(l).some((x) => x.d > 1) && !future(l) && !OPEN.test(l)).flatMap(fieldsIn))];
  if (degree === null && places.some((l) => /\bsome college\b/i.test(l) || (marks(l).length && OPEN.test(l)))) degree = 1;
  const lic = new Set(), half = new Set(); for (const l of lines) for (const p of LIC) if (p[3].test(l) || (p[4] && p[4].test(l))) (OPEN.test(l) || /\b(expired|lapsed|preparing for|scheduled|studying)\b/i.test(l) ? half : /^[-•*]/.test(l) && NEEDS_PAPER.has(p[0]) && !PAPER.test(l) ? half : lic).add(p[0]);
  const clear = lines.some((l) => /\bclearance\b|\bts\s?\/\s?sci\b/i.test(l) && !/\b(eligible|expired|obtain)\b/i.test(l));
  for (const j of jobs) { j.words = words(j.about); j.rung = rung(j.about) || 0; }
  return { years, degree, studied, jobs, lic, half, clear, sum, words: words(jobs.map((j) => j.about).join(' ')), rung: Math.max(0, ...jobs.map((j) => j.rung)), level: jobs.length ? Math.max(...jobs.map((j) => levelOf(j.about) ?? 1)) : null, school: school || places.length > 0, title: top.slice(0, 3).join(' | ') };
}

// ---- what a miss does
const DEGREE = ['', 'a high school diploma', 'an associate degree', "a bachelor's degree", "a master's degree", 'a doctorate'], n = (y) => (y < 1 ? (y <= .5 ? '6 months' : 'less than a year') : (Math.round(y * 2) / 2 % 1 && y < 5 ? Math.round(y * 2) / 2 : Math.round(y)) + (Math.round(y * 2) / 2 === 1 || (y < 1.25 && y >= 1) ? ' year' : ' years'));
const yearCap = (need, have) => { const miss = need - have; if (miss <= Math.max(.5, need * .2)) return 100; const c = miss <= 1 ? 60 : miss <= 2 ? 50 : miss <= 3 ? 40 : miss <= 5 ? 28 : miss <= 8 ? 18 : 10; return have / need >= .6 ? Math.max(c, 50) : c; };
const degCap = (need, have, eq, years) => { const c = need <= have ? 100 : need === 1 ? 100 : need === 2 ? 50 : need === 3 ? (have === 2 ? 45 : 35) : need === 4 ? (have === 3 ? 40 : 15) : have === 4 ? 40 : have === 3 ? 20 : 8; return c === 100 ? c : eq && years !== null && years >= (need - Math.max(have, 1)) * 2 ? 100 : eq ? Math.max(c, 50) : c; };

/** Years in this kind of work. Only work that is clearly something else is left out; when it cannot be told, it counts. */
function yearsFor(p, job) {
  if (p.years === null || !p.jobs.length) return p.years;
  const fam = job.family || family(job.title), g = GROUP[fam], w = words(job.title), same = (j) => { if (j.fam && fam) return j.fam === fam || GROUP[j.fam] === g; if (!j.fam && !fam) return !w.size || [...j.words].some((x) => w.has(x)) || null; return [...j.words].some((x) => w.has(x)) || (j.fam || fam ? false : null); };
  const is = p.jobs.map(same); if (is.every((x) => x === null)) return p.years; const some = p.jobs.filter((_, i) => is[i] !== false); return some.length === p.jobs.length ? p.years : p.sum(some);
}
/** How near the person's own jobs are to this one, 0-1: the part of the match a short posting cannot tell. */
function kin(p, job) {
  const fam = job.family || family(job.title), g = GROUP[fam], w = words(job.title), seen = p.jobs.length ? p.jobs : [{ about: p.title, fam: family(p.title) }]; let best = .3;
  for (const j of seen) { const mine = j.words || words(j.about), hit = [...w].filter((x) => mine.has(x)).length; best = Math.max(best, fam && j.fam === fam ? .85 : hit && hit >= w.size / 2 ? .85 : fam && g && GROUP[j.fam] === g ? .6 : hit ? .55 : 0); }
  return best;
}

const an = (d) => DEGREE[d], say = (y) => (y < 1 ? n(y) : Math.floor(y) + '+ years');
export const isPaper = (label, lic) => (lic || []).some((l) => l.split('|').some((x) => LIC_OF[x]?.[3].test(label)));
/** The hard facts of one job for one person. count: { part, whole } the weighed skills and papers of the match (core.mjs, result).
 *  facts: what was asked and how it stands (have | near | miss), one line each: "a diploma or a GED" is one, not two. */
export function judge(job, count, p) {
  const h = job.hard || {}, gaps = [], unsure = [], facts = [], gap = (kind, c, text) => gaps.push({ kind, text, cap: c }); let soft = 1;
  if (h.opt) {
    const mine = yearsFor(p, job), best = h.opt.map(([y, d]) => {
      const out = [], dunno = [], ok = []; let c = 1;
      if (y) {
        if (p.years === null) dunno.push([say(y) + ' of experience', `Asks for ${say(y)}. We cannot read job dates on your resume.`]);
        else { const all = yearCap(y, p.years), k = yearCap(y, mine), use = k < 100 && all > k ? Math.min(all, Math.max(k, 45)) : k; if (use < 100) { c *= use / 100; out.push(['years', use, all > k ? `Asks for ${say(y)} in this kind of work. We see ${mine < .25 ? 'none' : 'about ' + n(mine)}.` : `Asks for ${say(y)}. Your resume shows ${p.years < .1 ? 'no paid work yet' : 'about ' + n(p.years)}.`, say(y) + ' of experience']); } else if (Math.max(mine, p.years) + .05 < y) dunno.push([say(y) + ' of experience', `Asks for ${say(y)}. Your resume shows about ${n(p.years)}.`]); else ok.push(say(y) + ' of experience'); }
      }
      if (d) {
        const name = an(d)[2] === ' ' || d === 5 ? an(d) : an(d);
        if (p.degree === null) { if (d > 1) dunno.push([name, `Asks for ${name}. Your resume does not say.`]); else ok.push(null); }
        else { const k = degCap(d, p.degree, h.eq, p.years); if (k < 100) { c *= k / 100; out.push(['degree', k, `Asks for ${name}${h.eq ? ' or matching experience' : ''}. Yours shows ${an(p.degree)}.`, name]); } else {
          // a higher degree covers a lower one; the field: the same or a near one is fine
          const f = d > 1 && p.degree >= d && h.fld && p.studied.length ? h.fld : null, same = f && f.some((x) => p.studied.includes(x)), near = f && !same && f.some((x) => (NEAR_FIELD[x] || []).some((z) => p.studied.includes(z))), of = (l) => l.slice(0, 2).map((x) => FIELD.find((z) => z[0] === x)[1]).join(' or ');
          if (!f || same || (near && h.rel)) ok.push(name); else if (h.rel || near) { dunno.push([name, `Asks for a degree in ${of(f)}${h.rel ? ' or related' : ''}. Yours is in ${of(p.studied)}.`]); } else { c *= .6; out.push(['degree', 60, `Asks for a degree in ${of(f)}. Yours is in ${of(p.studied)}.`, name]); } } }
      }
      return { c, out, dunno, ok };
    }).sort((a, b) => b.c - a.c || a.dunno.length - b.dunno.length)[0];
    best.out.forEach(([kind, c, text, label]) => { gap(kind, c, text); facts.push(['miss', label]); }); best.dunno.forEach(([label, text]) => { unsure.push(text); facts.push(['near', label]); }); best.ok.forEach((l) => l && facts.push(['have', l]));
  }
  for (const l of h.lic || []) {
    const any = l.split('|').filter((x) => LIC_OF[x]), has = (x, s = p.lic) => s.has(x) || [...s].some((m) => (COVERS[m] || []).includes(x)); if (!any.length) continue; const name = any.map((x) => LIC_OF[x][1]).join(' or ');
    if (any.some((x) => has(x))) facts.push(['have', name]); else if (any.some((x) => p.half.has(x))) { unsure.push(`Asks for ${name}. Your resume does not clearly say you hold it.`); facts.push(['near', name]); } else { gap('license', Math.max(...any.map((x) => LIC_OF[x][2])), `Asks for ${name}. We do not see it on your resume.`); facts.push(['miss', name]); }
  }
  if (h.clear) { if (p.clear) facts.push(['have', 'an active security clearance']); else { gap('clearance', 25, 'Asks for an active security clearance. We do not see one on your resume.'); facts.push(['miss', 'an active security clearance']); } }
  // the level in the title: only what the posting does not say in years itself; softer when it says less than the title does
  const own = Math.max(p.rung, p.level >= 3 ? 4 : p.level === 2 ? 3 : 0), need = RUNG_YEARS[Math.min(5, h.lvl || 0)], here = yearsFor(p, job);
  if (h.lvl > 1 && own < h.lvl && here !== null && here < need * .8 && !gaps.length) gap('level', (h.opt || []).some((o) => o[0]) ? 70 : here < need / 2 ? 45 : 55, `The title is a ${h.lvl > 2 ? 'senior' : 'second'} level. Your resume shows ${here < .25 ? 'none' : 'about ' + n(here)} of this work.`);
  else if (h.lvl > 2 && here === null) soft = .9;
  // five more points: how near the person's own jobs are (3), and how near the title is to the one they look for (2, job.want). So a posting with few details lands in the middle, not at the bottom and not at the top
  const w = { have: 1, near: .5, miss: 0 }, part = count.part + facts.reduce((s, f) => s + w[f[0]], 0), whole = count.whole + facts.length; let raw = 100 * (part + 3 * kin(p, job) + 2 * (job.want ?? .8)) / (whole + 5) * soft; if (whole < 3) raw = Math.min(raw, whole ? 50 + 22 * part / whole : 62);      // little was asked: little is known
  let cap = 100; gaps.sort((a, b) => a.cap - b.cap).forEach((g, i) => { cap = i ? cap * (.5 + g.cap / 200) : g.cap; });
  const over = !gaps.length && p.years !== null && p.years >= 10 && (p.level ?? 1) >= 2 && (levelOf(job.title) ?? 1) <= 1 && !(h.opt || []).some((o) => o[0] >= 3);
  return { pct: Math.max(1, Math.min(99, Math.round(gaps.length ? Math.min(raw, cap * (.6 + .4 * raw / 100)) : raw * (over ? .9 : 1)))), gaps: gaps.map(({ kind, text }) => ({ kind, text })), unsure, over, facts };
}
