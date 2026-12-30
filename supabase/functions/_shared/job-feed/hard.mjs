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
const NOT_YEARS = /^['’]?\s*(?:-?\s?old\b|(?:of )?(?:(?:safe|clean|verifiable) )?driv(?:ing|er) (?:experience|history|record)|of age|and older|or older|contract|term\b|program|(?:(?:college|university|bachelor\S*|associate\S*|technical|accounting|nursing|business|engineering) )?degree|of (?:college|university|school|study|schooling|coursework|post[- ]?secondary)|warranty|college|university|assignment|commitment|probation|period\b|in business|of service|anniversary|limited|lease|or newer|post[- ]?hire|after hire|from (?:date|hire))/i, BEFORE_NOT = /(?:\b(?:last|past|previous|every|within|for over|for nearly|for more than|over the|celebrating|after|first|each|valid for|up to|less than|under|next|no more than|age|aged|in|founded|ages)\s(?:the\s|a\s|of\s)?(?:last\s|past\s|first\s)?|\bour\s|\bover the course of\s)$/i;
const US = /\b(we have|we['’]ve|our (?:company|team|firm|family|clients|history)|has been|have been (?:in|serving|providing)|company with|combined|collective|family[- ]owned|founded|since \d{4}|serving|in business|legacy|history|heritage|leader in|trusted)\b/i, WORK = /\b(experience|experienced|background|track record|working|worked|expertise|history of|practice|exp\b|in an?\b|as an?\b)/i;
const DEG = [[5, /\b(ph\.?\s?d\.?|doctorate|doctoral(?: degree)?|pharm\.?d|doctor of \w+|juris doctor|j\.d\.)(?=\W|$)/gi], [4, /\b(master['’]?s?['’]?(?: of (?:science|arts|business|education|engineering|social)\b[\w ]{0,18}| degree|['’]s(?: level)?| in\b)|masters\b|m\.b\.a\.|mba\b|msn\b|msw\b|m\.?sc\b\.?|meng\b|m\.s\.|ms(?=\s?(?:degree|in\b|or\b|and\b|with\b|\/)|[,;)]|$)|(?<=\bb[as]\s?(?:\/|,|or)\s?)ma\b|m\.ed\b|graduate degree|advanced degree)/gi],
  [3, /\b(bachelor['’]?s?['’]?(?: degree)?|baccalaureate(?: degree)?|b\.s\.?(?:\/b\.a\.?)?|bachelor of \w+|bs\/ba|ba\/bs|bs\/ms|b\.a\.?|bsn\b|b\.?sc\b\.?|beng\b|bcom\b|llb\b|licenciatura|bs(?=\s?(?:degree|in\b|or\b|and\b|with\b|\/)|[,;)]|$)|ba(?=\s?(?:degree|in\b|or\b|\/)|[,;)])|b\.?\s?tech\b|(?:4|four)[- ]year (?:college |university )?(?:degree|college)|(?:undergraduate|college|university) degree|degree(?= in\b| required|, or equivalent| from an? (?:accredited|four)| or equivalent))/gi],
  [2, /\b(associate(?:['’]?s)?['’]?(?: of (?:science|arts|applied science))? degree|associate(?:['’]s|s['’])(?= in\b| or\b|,? bachelor|\/)|(?:2|two)[- ]year (?:\w+ )?degree|a\.a\.s?\.?|aas\b)/gi], [1, /\b(high[- ]?school(?: diploma| degree| graduate| education| equivalen\w+)?|h\.?s\.? diploma|hs\/ged|g\.?e\.?d\b\.?|secondary school diploma)/gi]];
const NOT_DEG = /\b(pursuing|will be completing|(?:are|is) completing|enrolled|student|students|currently (?:in|attending)|tuition|scholarship|working towards?|progress towards?|candidates? for|(?:while|when) (?:you )?(?:earn|get)|earn your|benefit|assistance|reimburse\w*|training program|ability to obtain)\b/i;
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

const HEDGE = /\b(?:whether you|many of our|some of our|most of our|typically|usually|often|might|depending on|based on (?:your |years of |the )?(?:\w+ )?experience|pay (?:range|rate|scale)|starting (?:at|pay|rate))\b|\$\s?\d/i;
const OTHER_YEARS = /\b(?:lived?|living|resid\w+|driving record|mvr|accidents?|violations?|commit\w*|authoriz\w+|sober|sobriety|convict\w*|felon\w*|dui|background check|retention|stay\w*|tickets?)\b[^.;,]{0,40}$/i, OTHER_AFTER = /^['’]?\s*(?:(?:of|in|as|with|the|a|an|us|u\.s\.|united|states|continuous|legal|clean|safe|no)\s+){0,5}(?:residen\w+|residing|living|authoriz\w+|commitment|driving record|record\b|accidents?|violations?|sobriety|sober|required residen\w+|driving history)/i;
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
const marks = (s) => marksAll(s).filter((x) => { const t = s.slice(x.at, x.end), pre = s.slice(0, x.at); if (/\b(?:no|without (?:an?|the)|(?:not|n['’]t) (?:\w+ )?(?:require[sd]?|need(?:ed)?|have to have) (?:an?|the)|non)[- ]+(?:(?:college|formal|specific|advanced|university|4[- ]year|four[- ]year) ){0,2}$/i.test(pre)) return false; if (/^(?:ms|bs|ba|ma)$/i.test(t)) { if (t !== t.toUpperCase()) return false; if (/^(?:MS|MA)$/.test(t) && /[a-z]\.?,\s*$/.test(pre) && !/(?:degree|bachelor\S*|associate\S*|master\S*),\s*$/i.test(pre)) return false; } return true; });      // "Jackson, MS" is a place
const marksAll = (s) => { const r = []; for (const [d, re] of DEG) for (const m of s.matchAll(re)) { const x = { d, at: m.index, end: m.index + m[0].length }, over = r.findIndex((o) => x.at < o.end && x.end > o.at); if (over < 0) r.push(x); else if (x.end - x.at > r[over].end - r[over].at) r[over] = x; } return r; };
function yearsIn(s, sec) {
  const r = []; if (HEDGE.test(s) && !FIRM.test(s)) return r;
  for (const m of s.matchAll(YEARS)) {
    const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
    if (/(?:^|\W)(?:our|we(?:['’]ve)?|founders?|owners?|leadership)\b[^.;]{0,70}$/i.test(before) && !/\b(?:you|your|candidates?|applicants?|must|required|requires?|minimum|at least|need|seeking|looking for)\b/i.test(before)) continue;      // "our founders have 20 years of experience"
    if (OTHER_YEARS.test(before) || OTHER_AFTER.test(after) || (/\b(?:who|that|which) (?:have|has|bring|brings|with)\b[^.;]{0,30}$/i.test(before) && !/\b(?:candidates?|applicants?|someone|somebody|individuals?|person|people|those|you|professionals?) (?:who|that|which)\b/i.test(before))) continue;
    if (NOT_YEARS.test(after) || BEFORE_NOT.test(before) || /\$\s?$/.test(before)) continue;
    const firm = !!m[2] || FIRM.test(s), near = WORK.test(before.slice(-70) + ' ' + after.slice(0, 110));
    if (US.test(s) && !(m[2] && near) && !/\b(you|candidate|applicant|must|required|minimum)\b/i.test(s)) continue;
    if (sec === 'req' ? !near && !firm && m.index > 20 && after.trim().length > 60 : !(near && (firm || /\bexperience\b/i.test(after.slice(0, 80))))) continue;
    if (/\b(?:for|over|with|more than) (?:over |more than |nearly )?$/i.test(before) && sec !== 'req' && !firm) continue;
    let y = num(m[1]); if (/^m/i.test(m[4])) y = Math.round(y / 1.2) / 10; if (y > 30 || ((y === 18 || y === 21) && !near)) continue;
    const what = /^['’]?\s*(?:of\s+)?((?:[\w\/&'’+-]+[ ,]+){0,7}?)(?:experience|exp\b|background)([\s\S]{0,24})/i.exec(after), plain = !!what && !what[1].replace(/\b(?:of|or|and|more|prior|previous|recent|verifiable|proven|general|any|paid|full|time|part|work|working|professional|job|employment|total|combined|overall|minimum|the|a|an|in)\b|[^a-z]/gi, '') && !/^\s*(?:in|as|with|within|working|performing|doing|using|managing|leading|selling|driving|operating|handling|providing|of|at|on|building|on)\b/i.test(what[2]);
    r.push({ y, plain, at: m.index, end: m.index + m[0].length });      // plain: any work counts, no kind is named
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
const NO_NEED = /\bno (?:[\w'’-]+ ){0,3}(?:cdl|licen[sc]e\w*|certificat\w+|credential\w*)(?: (?:is |are )?(?:required|needed|necessary|to start))?|\b(?:we (?:will |['’]ll )?|company[- ]?|employer[- ]?|fully )(?:train|sponsor|pay for|provid|paid)\w*\b[^.;]{0,50}\b(?:cdl|licen|certif|training|school)|\b(?:training|course|classes) (?:is |are )?(?:provided|available|offered|paid)|\bpaid [^.;]{0,24}\b(?:training|classes|certif\w+)/i;
const OR_ELSE = /\bor\b[^.;,]{0,50}\b(?:experience|willing\w*|ability|training|students?|equivalent|enrolled|degree|other|similar|related)\b|\bexperience\b[^.;,]{0,20}\bor\b/i;
/** Does the title name the job of a licensed person, or only somebody who works beside one? The posting itself still counts. */
const names = (l, t) => !/\b(student|trainee|training|apprentice|school|instructor|recruiter|recruiting|manager of|receptionist|clerk|coordinator|representative|rep|helper|secretary|scheduler|scheduling|liaison|biller|billing|coder|coding|sales|office|scribe|transporter|housekeep\w*|support|relations|intern|extern|advisor|success|marketing|front desk|registrar|greeter|dispatch\w*|services?|station|assistance|practice|tutor)\b/i.test(t) && !(/\b(aide|assistant)s?\b/i.test(t) && !(l[0] === 'cna' || l[0] === 'cma' || (l[0] === 'rehab' && !/\baide\b/i.test(t)))) && !(['cna', 'cma'].includes(l[0]) && /\b(caregiver|hha|home health aide|pca|companion|personal care)\b/i.test(t));
/** One sentence -> the ways to meet it: [[years, degree], ...]; [] when it asks for neither. */
function ways(s, sec) {
  s = s.replace(/\b(\d{1,2})\+? (?=with (?:an? )?(?:bachelor|master|associate|bs\b|ba\b|ms\b|ma\b|mba\b|ph\.?d|doctor|b\.s|m\.s))/gi, '$1 years ');      // "10+ years with a BS, 8 with an MS"
  const other = /\bor (?:the )?(?:successful )?(?:completion of|an? (?:approved |completed )?(?:apprenticeship|certificate|vocational)|(?:trade|vocational|technical) school|(?:an? )?apprenticeship)/i.test(s), paper = /\blicen[sc]e\b/i.test(s) && LIC[9][3].test(s);      // school is one of several ways in
  const ds = NOT_DEG.test(s) || (HEDGE.test(s) && !FIRM.test(s)) ? [] : marks(s).filter((x) => !(other && x.d > 1) && !(paper && x.d === 5)).filter((x) => sec === 'req' || FIRM.test(s) || (x.d < 5 && /\bdegree|diploma\b/i.test(s) && sec !== 'out')).map((x) => ({ ...x, k: 'd' })), all = [...ds, ...yearsIn(s, sec).map((x) => ({ ...x, k: 'y' }))].sort((a, b) => a.at - b.at);
  if (!all.length) return [];
  // "Associate's, Bachelor's or Master's degree": one list, the lowest is enough
  for (let i = 0; i < all.length; i++) { let k = i; while (all[k].k === 'd' && all[k + 1]?.k === 'd' && /^['’\w\s]{0,14}(?:,|\/|,?\s*or\b)[\s\w']{0,12}$/i.test(s.slice(all[k].end, all[k + 1].at))) k++; if (k > i && /\bor\b|\//i.test(s.slice(all[i].end, all[k].at))) all.splice(i, k - i + 1, { ...all[i], d: Math.min(...all.slice(i, k + 1).map((x) => x.d)), end: all[k].end }); }
  const groups = [{}]; let last = null;
  for (const x of all) {
    const g = groups.at(-1), gap = last ? s.slice(last.end, x.at) : '', or = (gap.length < 90 && /\bor\b/i.test(gap)) || /^\s*\/\s*$/.test(gap), next = () => groups.push({ [x.k]: x[x.k] });
    if (g[x.k] === undefined) { if (last && /\bor\b(?!.*\b(?:and|with|plus)\b)[^,;]{0,40}$/i.test(gap) && !/\bor (?:related|equivalent|similar|relevant|other|a related|higher|ged)\b[^,;]*\W*$/i.test(gap)) next(); else if (last && x.k === 'y' && x.d === undefined && /\bor (?:an? )?(?:equivalent|related|relevant|comparable)(?: of| \w+ of)? *(?:at least )?$/i.test(gap)) next(); else g[x.k] = x[x.k]; }
    else if (x.k === 'd') { if (or && g.y === undefined) g.d = Math.min(g.d, x.d); else if (g.y !== undefined && x.d !== g.d) next(); else if (or) next(); else g.d = Math.max(g.d, x.d); }
    else if (or || (g.d !== undefined && last.k === 'd') || (g.d !== undefined && ds.some((d) => d.d > g.d && d.at > x.end && d.at - x.end < 40 && /\b(?:with|and|w\/|plus)\b/i.test(s.slice(x.end, d.at))))) next(); else g.y = Math.max(g.y, x.y);
    last = x;
  }
  const l = groups.map((g) => [g.y || 0, g.d || 0]);
  // "3 years in a kitchen or culinary degree": a way in that cannot be read as years or a degree. Then nobody is marked down for the others
  const rest = all.reduceRight((t, x) => t.slice(0, x.at) + ' # ' + t.slice(x.end), s); if (/\bor\b(?! equivalent)[^,;.#]{0,45}\b(?:degree|diploma|certificat\w+|apprenticeship|(?:trade|vocational|technical) school|training program|military)\b/i.test(rest) || /\b(?:degree|diploma|certificate|certification|apprenticeship)\b[^,;.#]{0,20}\bor\b\s*(?:at least |a minimum of )?#/i.test(rest)) l.loose = true;
  if (!ds.length && all.length && marks(s).some((x) => x.d > 1)) l.loose = true;      // a degree stands beside the years, in a way we do not count
  if (all.some((x) => x.k === 'y' && x.y && !x.plain)) l.kind = true;
  return l;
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
  const n = [...String(title || '').toLowerCase().matchAll(/([a-z]{2,})\.?,? (iv|v|i{1,3}|[1-5])(?![a-z0-9$%])(?=(.{0,4}))/g)].map((m) => [m[0], m[1], m[2], /^\s*(?:$|[-–—,(/|:;)&]|at\b)/.test(m[3]) ? 1 : undefined]).filter(([, w, d, end]) => !/^(?:store|unit|grade|room|shift|phase|class|type|title|part|war|tier|building|zone|region|station|route|site|day|pod|floor|district|team|week|location|group|bay|line|plant|ward|branch|suite|area|sector|crew|track|cohort|step|stage|chapter|division|department|world|for|of|the|and|to|in|on|over|up|only|hiring|need|needs|needed|openings?|positions?|nicu|trauma|local|hour|pay)$/.test(w) && (w === 'level' ? end !== undefined : /(?:er|or|ist|ian|ant|ate|yst|ive|man|men|tech|nurse|rn|lpn|clerk|rep|aide|agent|sre|dev|mechanic|planner|associate|intern|lead|sde|swe|engr|eng|admin|programming|engineering|accounting|support|service|services|development|analytics|management|operations|maintenance)$/.test(w) && (/^i{2,3}$|^iv$/.test(d) || end !== undefined)) && !(/^[45v]$/.test(d) && w !== 'level' && !/(?:engineer|analyst|technician|developer|scientist|architect|accountant|mechanic|sde|swe)$/.test(w))).map((m) => ({ i: 1, ii: 2, iii: 3, iv: 4, v: 5 })[m[2]] || +m[2]).filter((x, i, a) => a.length < 3);
  if (/ (principal|staff (?:software|engineer|machine|data|product)|distinguished|architect ii) /.test(t)) return 5;
  if (/ (senior|sr|snr) (?!living|care|center|citizen|home|housing|services|community|adult|helper|companion|dining|meal|resident)/.test(t) && !/ senior (living|care)/.test(t)) return Math.max(3, n.length ? Math.min(...n) + 1 : 3);
  return n.length ? Math.min(...n) : null;
}
const RUNG_YEARS = [0, 0, 1.5, 4, 6, 8];                                   // what such a title usually means when the posting names no years. Only ever a soft gap

export function asksOf(title, posting) {
  let opt = [[0, 0]], eq = false, clear = false, fld = null, open = false, loose = false, kind = false; const lic = new Set(), any = new Set(), spare = new Set(), soft = new Set(); let refuse = false, noNeed = false;
  for (const [sec, raw] of said(posting)) {
    if (/\bno (?:prior |previous |\w+ )?experience (?:is )?(?:required|necessary|needed)|\bno experience\b/i.test(raw)) noNeed = true;
    const s = firmPart(raw); if (s !== raw) for (const l of LIC) if (l[3].test(raw) && !l[3].test(s)) soft.add(l[0]);
    if (!s) continue;
    if ((sec !== 'out' || FIRM.test(s)) && !/\bin some states\b|\bonly if\b|\bsalary\b|\b(?:maximum of|may be (?:fulfilled|met|used|considered as))\b/i.test(s)) {
      const w = ways(s, sec); if (w.loose) loose = true; if (w.kind) kind = true;
      if (w.length && w.some((x) => x[0] || x[1])) { opt = least(opt.flatMap((a) => w.map((b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1])]))); }
      if (EQ.test(s) && (w.some((x) => x[1] > 1) || w.some((x) => x[0]) || /\bdegree|experience\b/i.test(s)) && !(/\bor (?:an? )?equivalent\b/i.test(s) && !/experience|combination|training/i.test(s) && !w.some((x) => x[1] > 1))) eq = true;
      if (w.some((x) => x[1] > 1)) { const m = marks(s).filter((x) => x.d > 1), of = m.length ? s.slice(m[0].at, m.at(-1).end + 170).split(/[.;](?:\s|$)|\d/)[0] : '', f = fieldsIn(of.replace(/\bbachelor['’]?s? of science\b|\bmaster['’]?s? of (?:science|arts)\b|\bbachelor of arts\b/gi, ' ')); if (f.length) { fld = [...new Set([...(fld || []), ...f])]; if (/\b(?:related|relevant|similar|equivalent|other|any|comparable|or experience|quantitative|technical (?:field|discipline)|stem)\b/i.test(of)) open = true; } }
      if (CLEAR.test(s) && !(CLEAR_LATER.test(s) && !/\bactive\b/i.test(s))) clear = true;
      for (const l of LIC) if (l[3].test(raw) && (NO_NEED.test(raw) || /\bnot (?:required|needed|necessary)\b/i.test(raw))) spare.add(l[0]);
      if (!LATER.test(s) && !(LIC.some((l) => l[3].test(s)) && OR_ELSE.test(s)) && (sec === 'req' || FIRM.test(s) || /^\W*(?:valid|current|active)\b/i.test(s))) {
        const here = LIC.filter((l) => l[3].test(s) && (!NEEDS_PAPER.has(l[0]) || PAPER.test(s.replace(l[3], ' '))) && (sec === 'req' || PAPER.test(s) || FIRM.test(s)) && !/\b(supervis\w*|report(?:s|ing)? to|assist\w*|under the|work(?:s|ing)? with|support\w*|collaborat\w*|supervision of|(?:direct\w* )?to (?:the|an?))\b/i.test(s.slice(0, Math.max(0, s.search(l[3])))));
        if (here.length > 1 && /\bor\b|\//i.test(s)) any.add(here.map((l) => l[0]).join('|')); else for (const l of here) lic.add(l[0]);
      } else if (LATER.test(s)) for (const l of LIC) if (l[3].test(s)) { refuse = refuse || new Set(); refuse.add(l[0]); }
    }
  }
  const t = String(title || ''); for (const l of LIC) if (l[4] && l[4].test(t) && !spare.has(l[0]) && names(l, t)) { if (![...lic].some((x) => (COVERS[l[0]] || []).includes(x))) lic.add(l[0]); }
  if (/\bts\s?\/\s?sci\b|\b(?:secret|security) clearance\b/i.test(t) && !CLEAR_LATER.test(t)) clear = true;
  for (const l of [...(refuse || []), ...soft]) if (spare.has(l) || !(LIC_OF[l][4]?.test(t) && names(LIC_OF[l], t))) lic.delete(l); for (const l of spare) lic.delete(l);
  const titled = LIC.filter((l) => l[4]?.test(t) && !spare.has(l[0]) && names(l, t)).map((l) => l[0]);
  for (const a of any) { const l = a.split('|'); if (titled.length > 1 && titled.every((x) => l.includes(x))) { titled.forEach((x) => lic.delete(x)); lic.add(titled.join('|')); } else if (!l.some((x) => lic.has(x))) lic.add(a); }
  if (/\b(rn)\s*(?:\/|or)\s*(lpn|lvn)\b|\b(lpn|lvn)\s*(?:\/|or)\s*rn\b/i.test(t)) { lic.delete('rn'); lic.delete('lpn'); lic.add('rn|lpn'); }
  if (noNeed && opt.every((o) => o[0] <= 1)) opt = least(opt.map((o) => [0, o[1]]));
  opt = opt.some((o) => !o[0] && !o[1]) ? [] : opt; const lvl = rung(t);
  return opt.length || lic.size || clear || (lvl && lvl > 1) ? { ...(opt.length && { opt, ...(loose && { loose: 1 }), ...(kind && opt.some((o) => o[0]) && { kind: 1 }) }), ...(eq && { eq: 1 }), ...(fld && opt.some((o) => o[1] > 1) && { fld, ...((open || eq) && { rel: 1 }) }), ...(lic.size && { lic: [...lic] }), ...(clear && { clear: 1 }), ...(lvl > 1 && { lvl }) } : null;
}

// ---- the person
const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec', AT = '(?:(' + MON + ')[a-z]{0,6}\\.?,? {0,3}|(\\d{1,2})[/.])?((?:19|20)\\d\\d)', SPAN = new RegExp('\\b' + AT + ' {0,3}(?:-{1,3}|to|through|until|thru|till) {0,3}(?:' + AT + '\\b|(present|presente|actual(?:idad|mente)?|current(?:ly)?|now|today|ongoing|date)\\b)|\\bsince ' + AT + '\\b', 'gi');
const S_WORK = /^(?:[\w&]+ ){0,3}(experience|employment|work history|career history|career|internships?|(?:professional|work|career|employment|job) background|jobs(?: held)?|positions(?: held)?|roles(?: held)?|military(?: service| history)?|service history|work|places i(?:['’]ve)? worked|where i(?:['’]ve)? worked|clients|engagements)(?: history)?$/i, S_EDU = /^(?:[\w&,]+ ){0,3}(education|academic\w*|schooling|training)(?: .{0,30})?$/i, S_OTHER = /^(?:[\w&,]+ ){0,3}(skills|summary|profile|objective|certifications?|licenses?|licensure|credentials|projects?|volunteer\w*|awards|languages|references|interests|activities|leadership|publications|affiliations|memberships)(?: .{0,24})?$/i;
const OPEN = /\b(pursuing|expected|in progress|anticipated|candidate|incomplete|coursework (?:toward|completed|in)|some college|\d+ credits?|not (?:finished|completed)|did not|attended|currently (?:enrolled|studying|attending)|enrolled|studying for|working towards?|dropped)\b/i, SCHOOL = /\b(universit\w+|universidad|college|institut\w+|polytechnic|degree|academy|school of|conservatory|seminary|technical|trade school|vocational|career center|beauty school|facultad|\w+ tech)\b/i;
// a paper somebody else holds, one that is gone, and one that is not there yet
const NONE = /\b(?:no|not|none|never|without|don['’]?t|doesn['’]?t|lack\w*|n\/a)\b/i, SHAKY = /\b(former(?:ly)?|ex|inactive|suspended|revoked|surrendered|pending|student|exams?|lapsed|expired|able to|ability to|eligib\w+|interim|candidate|in progress|studying|preparing|pursuing|applied for|applicant|scheduled|previously|retired|renew(?:al|ing)|trainee|willing)\b/i, OTHERS = /\b(?:report\w* to|work\w* (?:with|alongside|under|for)|alongside|supervis\w+|assist\w*|support\w*|train\w*|recruit\w*|hir(?:ed|ing)|partner\w*|collaborat\w*|coordinat\w*|under|led|manag\w+|coach\w*|schedul\w*|helped|between|to the|for the)\b/i;
const words = (t) => new Set(String(t || '').toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').split(' ').filter((w) => w.length > 2 && !/^(and|the|for|with|inc|llc|senior|junior|lead|level|iii|part|full|time|shift|night|day|assistant|associate|manager|supervisor|specialist|coordinator|present|current|company|team|member|representative|remote|new|staff|worker|professional|director|operator|technician|analyst|engineer)$/.test(w)).map((w) => w.replace(/(?:ies)$/, 'y').replace(/s$/, '')));
const GROUP = {}; for (const g in GROUPS) for (const f of GROUPS[g]) GROUP[f] = g;
const year = (yy) => (+yy > 60 ? '19' : '20') + yy, SEASON = { spring: 'Mar', summer: 'Jun', fall: 'Sep', autumn: 'Sep', winter: 'Dec' };
/** Dates the way people write them -> "Jan 2020", "01/2020", "Present". */
const M3 = '(?:' + MON + ')[a-z]{0,6}\\.?', DAY1 = new RegExp('\\b\\d{1,2}(?:st|nd|rd|th)?[ -](' + M3 + ')(?=,?[ -](?:19|20)\\d\\d)', 'gi'), DAY2 = new RegExp('\\b(' + M3 + ') \\d{1,2}(?:st|nd|rd|th)?,? (?=(?:19|20)\\d\\d)', 'gi'), ONEYEAR = new RegExp('\\b(' + M3 + ') {0,2}(?:-|to|through|until) {0,2}(' + M3 + '),? ((?:19|20)\\d\\d)\\b', 'gi');
const dated = (l) => l.replace(DAY1, '$1').replace(DAY2, '$1 ').replace(ONEYEAR, '$1 $3 - $2 $3').replace(/\bq([1-4])[ ,'’]{0,2}(?=(?:19|20)\d\d)/gi, (_, q) => ['Jan', 'Apr', 'Jul', 'Oct'][q - 1] + ' ').replace(/\b(\d{1,2})[/.]\d{1,2}[/.](\d\d)\b(?![/.\d])/g, (_, m, y) => m + '/' + year(y)).replace(/\b(\d{1,2})[/.-]\d{1,2}[/.-]((?:19|20)\d\d)\b/g, '$1/$2').replace(/\b((?:19|20)\d\d)[/.](0?[1-9]|1[0-2])(?:[/.]\d{1,2})?(?![\d/])/g, '$2/$1').replace(/\b((?:19|20)\d\d)-(0[1-9]|1[0-2])-\d\d\b/g, '$2/$1').replace(/\b((?:19|20)\d\d)-(0[1-9]|1[0-2])(?= {0,2}(?:-|to|until) {0,2}(?:(?:19|20)\d\d-\d\d|present|now|current))/gi, '$2/$1').replace(/((?:-|to|until) {0,2})((?:19|20)\d\d)-(0[1-9]|1[0-2])\b/gi, '$1$3/$2')
  .replace(/(^|[\s(/-])['‘’](\d\d)\b/g, (_, a, y) => a + year(y)).replace(/\b(\d{1,2})\/(\d\d)(?= {0,2}(?:-|to|until) {0,2}(?:\d{1,2}\/\d\d\b(?!\/)|present|now|current))/gi, (_, m, y) => m + '/' + year(y)).replace(/((?:19|20)\d\d {0,2}(?:-|to|until) {0,2})(\d{1,2})\/(\d\d)\b(?![/\d])/gi, (_, a, m, y) => a + m + '/' + year(y)).replace(/\b((?:19|20)\d\d) ?- ?(\d\d)\b(?![/.\d-])/g, (x, a, y) => (+y > +a.slice(2) || +a.slice(2) - +y > 60 ? a + ' - ' + a.slice(0, 2) + y : x))
  .replace(/(?:-{1,3} {0,2})?\b(?:up to|to|till|until) (?:date|now|today|present|current)\b/gi, '- Present').replace(/\b(summer)(?: of)? ((?:19|20)\d\d)\b(?! {0,2}(?:-|to|until))/gi, (x, _, y, at, all) => (/(?:-|to|until) {0,2}$/i.test(all.slice(0, at)) ? 'Aug ' + y : `Jun ${y} - Aug ${y}`)).replace(/\b(spring|summer|fall|autumn|winter)(?: of)? (?=(?:19|20)\d\d)/gi, (_, x) => SEASON[x.toLowerCase()] + ' ');
/** The degrees of one line, each with its own words around it: "Pursuing M.S.; B.S. in Biology, 2019" is one open and one finished. */
function degreesOf(l) {
  const m = marks(l); for (const [d, re] of [[5, /\b(?:J\.?D\.?|M\.D\.|MD(?=,? (?:from|University|\())|D\.D\.S\.?|DDS|DMD|DVM|D\.O\.|DPT|DNP|Ed\.?D\.?|LL\.?D\.?)(?=\W|$)/g], [4, /\b(?:M\.?S\.?|M\.?A\.?|MSc|MEng|MFA|MPH|MBA|MSN|MSW|M\.? ?Tech\.?|M\.?Ed\.?)(?=\s?\(|,? (?:in |of )?[A-Z][a-z])/g], [3, /\b(?:B\.?S\.?|B\.?A\.?|BSc|BEng|BBA|BFA|BCom|A\.?B\.?|BSBA|BSEE|BSME|BSCS|BSIT|BSW|BAS|BPS|B\.? ?Tech\.?|B\.? ?Arch|B\.? ?Ed\.?)(?=\s?\(|,? (?:in |of )?[A-Z][a-z]|\s*$|,? (?:19|20)\d\d)/g], [2, /\bAssociate(?:['’]?s)?(?: Degree)? (?:of|in) (?=[A-Z][a-z])|\b(?:A\.?A\.?S?\.?|A\.?S\.?|ADN|ASN)(?=,? (?:in |of |- )?[A-Z][a-z]|,? (?:19|20)\d\d|\s*$)/g]]) for (const x of l.matchAll(re)) { if (/,\s$/.test(l.slice(0, x.index)) && /^(?:MA|MS|AS)$/.test(x[0])) continue; if (!m.some((y) => x.index < y.end && x.index + x[0].length > y.at)) m.push({ d, at: x.index, end: x.index + x[0].length }); }      // ", MA" is a state
  m.sort((x, y) => x.at - y.at); const cut = m.map((x, i) => { if (!i) return 0; const t = l.slice(m[i - 1].end, x.at), k = Math.max(t.lastIndexOf(';'), t.lastIndexOf('|'), t.lastIndexOf(','), t.lastIndexOf('. ')); return k < 0 ? x.at : m[i - 1].end + k + 1; });
  return m.map((x, i) => ({ d: x.d, text: l.slice(cut[i], cut[i + 1] ?? l.length) }));
}
export function personOf(resume, now = new Date()) {
  const low = String(resume || '').slice(0, 20000).replace(/\*\*|__|`/g, '').replace(/[–—−]/g, '-').replace(/[\t\u00a0]+/g, ' '), lines = low.split(/\r?\n/).slice(0, 900).map((l) => l.replace(/^#+\s*/, '').trim().slice(0, 400)), jobs = [], edu = [], top = [], nowAt = now.getFullYear() * 12 + now.getMonth(); let sec = '', free = false, loose = false, work = false, school = false, partial = false;
  const head = (l) => { const h = l.replace(/[:_|-]+$/, '').trim(); return h.length < 48 && h.split(' ').length < 7 && !/\d/.test(h) ? (S_EDU.test(h) && !S_WORK.test(h) ? 'edu' : S_WORK.test(h) ? 'work' : S_OTHER.test(h) ? 'other' : '') : ''; };
  const bullet = (l) => /^[-•*·▪●○]\s?\D/.test(l), near = (l) => l && l.length < 110 && !bullet(l) && !/[.;]$/.test(l) && !head(l) && !has(SPAN, dated(l)), old = new Set();
  lines.forEach((l, i) => {
    const h = l && head(l); if (h) { sec = h; if (h === 'work') work = true; if (h === 'edu') school = true; free = /\b(volunteer|projects?|activities|awards|publications|certifications?|licenses?|licensure|credentials|training)\b/i.test(l); return; }
    if (sec === 'edu') edu.push(l); if (i < 6) top.push(l);
    if ((sec === 'edu' || (sec === 'other' && !free)) && has(SPAN, dated(l)) && ![i - 2, i - 1, i, i + 1, i + 2].some((k) => lines[k] !== undefined && (SCHOOL.test(lines[k]) || /\b(?:school|diploma|ged|training|course\w*|institute|academy|certif\w+)\b/i.test(lines[k]) || degreesOf(lines[k]).length))) partial = true;      // dates under a heading that is not about work: jobs, perhaps
    if (sec === 'edu' || sec === 'other') return;
    if (!sec && i > 5 && (bullet(l) || (l && l.length < 80 && family(l)))) loose = true;
    if ((/\b(universit\w+|college|high school|bachelor|diploma|degree)\b/i.test(l) || (degreesOf(l).length && !has(SPAN, dated(l)))) && !work) { edu.push(l); return; }
    const t = dated(l); let rest = t;
    for (const m of t.matchAll(SPAN)) {
      const n = (a, b, y, end) => { const k = a ? MON.split('|').indexOf(a.toLowerCase().slice(0, 3)) : b ? Math.min(12, +b) - 1 : 0; return +y * 12 + (a || b ? k + (end ? 1 : 0) : 6); }, whole = (m[10] ? !m[8] && !m[9] : !m[1] && !m[2]) ? 6 : 0, tail = !m[10] && !m[7] && !m[4] && !m[5] ? 6 : 0;      // a year alone: its middle
      const from = m[10] ? n(m[8], m[9], m[10]) : n(m[1], m[2], m[3]), to = m[10] || m[7] ? nowAt + 1 : n(m[4], m[5], m[6], true); rest = rest.replace(m[0], ' '); if (to < from || to - from > 720 || jobs.length > 59) { partial = true; continue; }
      const own = t.replace(m[0], '').replace(/[|()\s,-]+$/, '').trim(), about = [own, near(lines[i - 1]) ? lines[i - 1] : '', near(lines[i + 1]) ? lines[i + 1] : ''].filter((x) => x.length > 2), end = Math.min(Math.max(to, from + 1), nowAt + 1);
      if (nowAt - end > 24) for (const k of [i - 1, i, i + 1]) old.add(k);
      jobs.push({ from, to: from === to ? Math.min(from + 6, nowAt + 1) : end, lo: from - whole, hi: Math.min(end + tail, nowAt + 1), about: about.join(' | ').slice(0, 260), fam: about.map((x) => family(x)).find(Boolean) || null });
    }
    if (!bullet(l) && l.length < 160 && jobs.length < 61 && /\b\d{1,2}\+? ?(?:years?|yrs?|months?|mos?)\b/i.test(rest) && rest === t && !/\b(?:experience|old)\b/i.test(rest) && work) partial = true;      // "Cook, 2 yrs"
    if (!bullet(l) && l.length < 160 && /(?:19|20)\d\d\b|['‘’]\d\d\b|\b\d{1,2}\/\d\d\b/.test(rest) && !/[@]|\b\d{5}\b/.test(rest) && (work || jobs.length)) partial = true;      // a date we could not use: the sum is only the least it can be
  });
  const sum = (l0, most) => { const l = most ? l0.map((j) => ({ from: j.lo, to: j.hi })) : l0; let end = 0, s = 0; for (const j of l.slice().sort((a, b) => a.from - b.from)) { s += Math.max(0, j.to - Math.max(j.from, end)); end = Math.max(end, j.to); } return Math.round(s / 1.2) / 10; };
  const claim = [...low.matchAll(new RegExp('\\b' + NUM + '\\+?(?: or more)? ?\\+? ?(?:years?|yrs?)\\b(?=[^.\\n]{0,60}\\b(?:experience|in|as|of|on|with)\\b)', 'gi'))].slice(0, 40).filter((m) => !/\b(old|age|warranty)\b/i.test(low.slice(m.index, m.index + 40))).map((m) => num(m[1])).filter((y) => y < 50), said0 = /\bno (?:prior |previous |formal |paid )?(?:work )?experience\b|\bfirst job\b|\bnever (?:had a job|worked)\b/i.test(low);
  let years = jobs.length ? sum(jobs) : null; if (claim.length && (years === null || Math.max(...claim) > years)) years = years === null ? Math.max(...claim) : Math.min(Math.max(...claim), years + 5);
  if (years === null && !partial && (said0 || (school && !work && !loose && low.length > 200 && /\b(graduat\w+|student|seeking|entry[- ]level)\b/i.test(low)))) years = 0;
  // the highest degree that is finished; one that is not is kept apart, and a school whose degree cannot be read makes the answer "not known"
  let degree = null, started = null, unread = false; const studied = new Set(), places = school || edu.length ? edu : lines.filter((l) => /\b(degree|diploma|ged|graduat\w+|universit\w+|college)\b/i.test(l) || degreesOf(l).length), ahead = (t) => { for (const m of t.matchAll(/(?:\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? |\b(\d{1,2})\/)?\b(20\d\d)\b/gi)) { const k = +m[3] * 12 + (m[1] ? MON.split('|').indexOf(m[1].toLowerCase()) : m[2] ? +m[2] - 1 : m[3] > now.getFullYear() ? 5 : 0); if (k > nowAt) return k - nowAt; } return 0; };
  const took = places.map((l) => degreesOf(dated(l)));
  const look = (l, i, list) => took_(l, i, list).forEach((x, k, all) => {
    const next = list === places && k === all.length - 1 && places[i + 1] && places[i + 1].length < 60 && !took[i + 1].length ? places[i + 1] : '', text = x.text + ' ' + next, open = OPEN.test(text), left = ahead(text);
    if (open || left) { if (x.d > 1 && (!started || x.d > started.d)) started = { d: x.d, left: left || 99 }; } else { if (x.d > (degree || 0)) degree = x.d; if (x.d > 1) fieldsIn(text).forEach((f) => studied.add(f)); }
  });
  const took_ = (l, i, list) => (list === places ? took[i] : degreesOf(l)); places.forEach(look); top.forEach(look);
  places.forEach((l, i) => { if (SCHOOL.test(l) && !/high school/i.test(l) && ![i - 2, i - 1, i, i + 1, i + 2].some((k) => took[k] && took[k].some((x) => x.d > 1))) { if (OPEN.test(l)) started ||= { d: 0, left: 99 }; else unread = true; } });
  if (!started && places.some((l) => /\bsome college\b/i.test(l))) started = { d: 0, left: 99 };
  // papers: only what the line plainly says this person holds now
  const lic = new Set(), half = new Set(), doubt = new Set(); let clear = false, clearHalf = false;
  const gone = (t) => { const m = /\b(?:exp(?:ires?|ired|iration|iry|\.)?|valid (?:through|until|thru|to)|through|until|renew by)\b[^\d\n]{0,16}(?:(\d{1,2})[/.-](?:\d{1,2}[/.-])?)?((?:19|20)\d\d)\b/i.exec(t); return !!m && +m[2] * 12 + (m[1] ? Math.min(12, +m[1]) - 1 : 11) < nowAt; };
  const state = (c, at, len) => { const pre = c.slice(0, at), post = c.slice(at + len); if (NONE.test(pre.slice(-34)) || /^[\s:,\w-]{0,24}\b(?:none|no|n\/a|never|not (?:held|current|active))\b/i.test(post)) return 'no'; if (OTHERS.test(pre)) return 'other'; return SHAKY.test(c.replace(/\bstudent (?:loans?|services|affairs)\b/gi, '')) || OPEN.test(c) || gone(dated(c)) ? 'shaky' : 'ok'; };
  lines.forEach((l, i) => { for (const c of l.split(/[;|•]|(?<=[a-z)])\.\s/)) {
    if (c.length < 2) continue;
    for (const p of LIC) { const m = p[3].exec(c) || (p[4] && p[4].exec(c)); if (!m) continue; const s = state(c, m.index, m[0].length); if (s === 'no' || s === 'other') continue; const plain = PAPER.test(c.replace(m[0], ' ')) || /licen[sc]e|certif|card|credential/i.test(m[0]);
      if (s === 'shaky') doubt.add(p[0]); else if ((bullet(l) && NEEDS_PAPER.has(p[0]) && !plain) || (old.has(i) && !plain)) half.add(p[0]); else lic.add(p[0]); }
    const m = /\b(?:security )?clearance\b|\bts\s?\/\s?sci\b/i.exec(c); if (m) { const s = state(c, m.index, m[0].length); if (s === 'shaky') clearHalf = true; else if (s === 'ok') { if (/\b(active|current|secret|ts\s?\/\s?sci|public trust|dod|doe|q clearance|l clearance)\b/i.test(c)) clear = true; else clearHalf = true; } }
  } });
  for (const x of doubt) { lic.delete(x); half.add(x); } if (clearHalf && !clear) clear = null;
  for (const j of jobs) { j.words = words(j.about); j.rung = rung(j.about) || 0; }
  return { years, partial, degree, started, unread, studied: [...studied], jobs, lic, half, clear, sum, bag: words(low), rung: Math.max(0, ...jobs.map((j) => j.rung)), level: jobs.length ? Math.max(...jobs.map((j) => levelOf(j.about) ?? 1)) : null, title: top.slice(0, 3).join(' | ') };
}

// ---- what a miss does
const DEGREE = ['', 'a high school diploma', 'an associate degree', "a bachelor's degree", "a master's degree", 'a doctorate'], n = (y) => { if (y < .95) { const m = Math.max(1, Math.round(y * 12)); return m + (m === 1 ? ' month' : ' months'); } const r = y < 5 ? Math.round(y * 2) / 2 : Math.round(y); return r + (r === 1 ? ' year' : ' years'); };
const yearCap = (need, have) => { const miss = need - have; if (miss <= Math.max(.5, need * .2)) return 100; const c = miss <= 1 ? 60 : miss <= 2 ? 50 : miss <= 3 ? 40 : miss <= 5 ? 28 : miss <= 8 ? 18 : 10; return have / need >= .6 ? Math.max(c, 50) : c; };
const degCap = (need, have, eq, years) => { const c = need <= have ? 100 : need === 1 ? 100 : need === 2 ? 50 : need === 3 ? (have === 2 ? 45 : 35) : need === 4 ? (have === 3 ? 40 : 15) : have === 4 ? 40 : have === 3 ? 20 : 8; return c === 100 ? c : eq && years !== null && years >= (need - Math.max(have, 1)) * 2 ? 100 : eq ? Math.max(c, 50) : c; };

/** Years in this kind of work. Only work that is clearly something else is left out; when it cannot be told, it counts. */
function yearsFor(p, job, most) {
  if (p.years === null || !p.jobs.length) return p.years;
  const fam = job.family || family(job.title), g = GROUP[fam], w = words(job.title), same = (j) => (j.fam && fam ? j.fam === fam || GROUP[j.fam] === g || [...j.words].some((x) => w.has(x)) : [...j.words].some((x) => w.has(x)) || null);      // not the same work only when both kinds are known
  const is = p.jobs.map(same); if (is.every((x) => x === null)) return most ? Math.max(p.years, p.sum(p.jobs, true)) : p.years; const some = p.jobs.filter((_, i) => is[i] !== false); return some.length === p.jobs.length ? (most ? Math.max(p.years, p.sum(p.jobs, true)) : p.years) : p.sum(some, most);
}
/** The job's own words stand in the resume, though not in its job titles: then only the person knows what counts. */
const alike = (p, job) => { const w = [...words(job.title)]; return (w.length > 0 && w.every((x) => p.bag.has(x))) || ((job.family || family(job.title)) === 'customer-service' && ['customer', 'guest', 'client', 'complaint', 'patient'].some((x) => p.bag.has(x))); };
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
  const raw_ = job.hard && typeof job.hard === 'object' ? job.hard : {}, h = { ...raw_, opt: Array.isArray(raw_.opt) ? raw_.opt.filter((o) => Array.isArray(o) && o.every((x) => typeof x === 'number' && x >= 0) && o[1] < 6) : [], lic: Array.isArray(raw_.lic) ? raw_.lic.filter((x) => typeof x === 'string') : [], fld: Array.isArray(raw_.fld) ? raw_.fld.filter((x) => FIELD.some((f) => f[0] === x)) : [], lvl: +raw_.lvl || 0 }; if (!h.opt.length) h.opt = null; if (!h.fld.length) h.fld = null;      // one odd row must not break a list
  const gaps = [], unsure = [], facts = [], gap = (kind, c, text) => gaps.push({ kind, text, cap: c }); let limit = 100;      // limit: what is asked and cannot be read on the resume keeps the number down too, without calling it a miss
  if (h.opt) {
    const mine = h.kind ? yearsFor(p, job) : p.years, best = h.opt.map(([y, d]) => {
      const out = [], dunno = [], ok = []; let c = 1, lim = 100; const least = (x) => { lim = Math.min(lim, x); }, open = (have) => (y >= 5 ? (have / y >= .6 ? 75 : 45) : y >= 3 ? 60 : 75);
      if (y) {
        const label = say(y) + ' of experience';
        if (p.years === null) { least(open(0)); dunno.push([label, p.jobs.length || p.partial ? `Asks for ${say(y)}. We could not read all job dates on your resume.` : `Asks for ${say(y)}. We do not see dated jobs on your resume.`]); }
        else {
          const all = yearCap(y, p.years), k = yearCap(y, mine), top = yearCap(y, p.jobs.length ? (h.kind ? yearsFor(p, job, true) : Math.max(p.years, p.sum(p.jobs, true))) : mine), other = all > k;      // other: enough years, but in work that is clearly something else
          if (k === 100) { if (Math.max(mine, p.years) + .05 < y) dunno.push([label, `Asks for ${say(y)}. Your resume shows about ${n(mine)}.`]); else ok.push(label); }
          else if (p.partial) { least(open(mine)); dunno.push([label, `Asks for ${say(y)}. We could not read all job dates on your resume.`]); }
          else if (h.loose) { least(open(mine)); dunno.push([label, `Asks for ${say(y)}, or another way in. Look at the posting.`]); }
          else if (top === 100) dunno.push([label, `Asks for ${say(y)}. Your resume shows about ${n(mine)}.`]);
          else if (other && (y <= 2 || alike(p, job))) { least(y <= 2 ? 65 : 60); dunno.push([label, `Asks for ${say(y)} in this kind of work. Only you know how much of yours counts.`]); }
          else { const use = other ? Math.min(all, Math.max(k, 45)) : k; c *= use / 100; out.push(['years', use, other ? `Asks for ${say(y)} in this kind of work. ${mine < .25 ? 'Your jobs look like different work' : 'We count about ' + n(mine)}.` : `Asks for ${say(y)}. ${p.jobs.length || p.years ? 'Your resume shows about ' + n(p.years) : 'We see no dated jobs on your resume'}.`, label]); }
        }
      }
      if (d) {
        const name = an(d)[2] === ' ' || d === 5 ? an(d) : an(d);
        const on = p.started && d > 1 && (p.degree ?? 0) < d ? p.started : null, shows = on ? (on.d ? an(on.d) + ' in progress' : 'some college') : p.degree ? an(p.degree) : '';
        if ((p.degree ?? 0) < d && (p.unread || h.loose || (p.degree === null && !on))) { if (d > 2) least(d === 5 ? 45 : d === 4 ? 60 : 75); if (d > 1) dunno.push([name, h.loose ? `Asks for ${name}, or another way in. Look at the posting.` : p.unread ? `Asks for ${name}. We could not read all of your education.` : `Asks for ${name}. Your resume does not say.`]); else ok.push(null); }
        else if (on) { const k = on.d >= d ? (on.left <= 12 ? 80 : 55) : degCap(d, Math.max(p.degree || 1, 1), h.eq, p.years); if (k < 100) { c *= k / 100; out.push(['degree', k, `Asks for ${name}${h.eq ? ' or matching experience' : ''}. Yours shows ${shows}.`, name]); } else dunno.push([name, `Asks for ${name} or matching experience. Yours shows ${shows}.`]); }
        else { const k = degCap(d, p.degree, h.eq, p.years); if (k < 100) { c *= k / 100; out.push(['degree', k, `Asks for ${name}${h.eq ? ' or matching experience' : ''}. Yours shows ${an(p.degree)}.`, name]); } else {
          // a higher degree covers a lower one; the field: the same or a near one is fine
          const f = d > 1 && p.degree >= d && h.fld && p.studied.length ? h.fld : null, same = f && f.some((x) => p.studied.includes(x)), near = f && !same && f.some((x) => (NEAR_FIELD[x] || []).some((z) => p.studied.includes(z))), of = (l) => l.slice(0, 2).map((x) => FIELD.find((z) => z[0] === x)[1]).join(' or ');
          if (!f || same || (near && h.rel)) ok.push(name); else if (h.rel || near || kin(p, job) >= .55) { dunno.push([name, `Asks for a degree in ${of(f)}${h.rel ? ' or related' : ''}. Yours is in ${of(p.studied)}.`]); } else { c *= .6; out.push(['degree', 60, `Asks for a degree in ${of(f)}. Yours is in ${of(p.studied)}.`, name]); } } }
      }
      return { c, out, dunno, ok, lim };
    }).sort((a, b) => b.c * b.lim - a.c * a.lim || a.dunno.length - b.dunno.length)[0];
    limit = best.lim; best.out.forEach(([kind, c, text, label]) => { gap(kind, c, text); facts.push(['miss', label]); }); best.dunno.forEach(([label, text]) => { unsure.push(text); facts.push(['near', label]); }); best.ok.forEach((l) => l && facts.push(['have', l]));
  }
  for (const l of h.lic || []) {
    const any = l.split('|').filter((x) => LIC_OF[x]), has = (x, s = p.lic) => s.has(x) || [...s].some((m) => (COVERS[m] || []).includes(x)); if (!any.length) continue; const name = any.map((x) => LIC_OF[x][1]).join(' or ');
    if (any.some((x) => has(x))) facts.push(['have', name]); else if (any.some((x) => p.half.has(x))) { unsure.push(`Asks for ${name}. Your resume does not clearly say you hold it.`); facts.push(['near', name]); } else { gap('license', Math.max(...any.map((x) => LIC_OF[x][2])), `Asks for ${name}. We do not see it on your resume.`); facts.push(['miss', name]); }
  }
  if (h.clear) { if (p.clear) facts.push(['have', 'an active security clearance']); else if (p.clear === null) { unsure.push('Asks for an active security clearance. Your resume does not clearly say yours is active.'); facts.push(['near', 'an active security clearance']); } else { gap('clearance', 25, 'Asks for an active security clearance. We do not see one on your resume.'); facts.push(['miss', 'an active security clearance']); } }
  // the level in the title: only what the posting does not say in years itself; softer when it says less than the title does
  const own = Math.max(p.rung, p.level >= 3 ? 4 : p.level === 2 ? 3 : 0), need = RUNG_YEARS[Math.min(5, h.lvl || 0)], here = yearsFor(p, job), most = here === null ? null : yearsFor(p, job, true);
  if (h.lvl > 1 && own < h.lvl && here !== null && !p.partial && most < need * .8 && !gaps.length) gap('level', (h.opt || []).some((o) => o[0]) ? 70 : here < need / 2 ? 45 : 55, `The title is a ${h.lvl > 2 ? 'senior' : 'second'} level. ${here >= .1 ? `Your resume shows about ${n(here)} of this work` : p.jobs.length ? 'Your jobs look like different work' : 'We see no dated jobs on your resume'}.`);
  else if (h.lvl > 2 && own < h.lvl && (here === null || (p.partial && here < need * .8))) limit = Math.min(limit, h.lvl > 3 ? 50 : 60);
  // five more points: how near the person's own jobs are (3), and how near the title is to the one they look for (2, job.want). So a posting with few details lands in the middle, not at the bottom and not at the top
  const w = { have: 1, near: .5, miss: 0 }, part = (+count.part || 0) + facts.reduce((s, f) => s + w[f[0]], 0), whole = (+count.whole || 0) + facts.length; let raw = 100 * (part + 3 * kin(p, job) + 2 * (job.want ?? .8)) / (whole + 5); if (whole < 3) raw = Math.min(raw, whole ? 50 + 22 * part / whole : 62);      // little was asked: little is known
  raw = Math.min(raw, limit); let cap = 100; gaps.sort((a, b) => a.cap - b.cap).forEach((g, i) => { cap = i ? cap * (.5 + g.cap / 200) : g.cap; });
  const over = !gaps.length && p.years !== null && p.years >= 10 && (p.level ?? 1) >= 2 && (levelOf(job.title) ?? 1) <= 1 && !(h.opt || []).some((o) => o[0] >= 3);
  return { pct: Math.max(1, Math.min(99, Math.round(gaps.length ? Math.min(raw, cap * (.6 + .4 * raw / 100)) : raw * (over ? .9 : 1)))), gaps: gaps.map(({ kind, text }) => ({ kind, text })), unsure, over, low: limit <= 50, facts };
}
