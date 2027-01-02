// hard.mjs (12-30): the things a job will not bend on, read from the posting and from the resume, and what a miss does to the match.
//   asksOf(title, posting)   -> what is REQUIRED: { opt: [[years, degree], ...] any one of these is enough, eq: experience may stand in for the degree, lic: [...], clear, lvl } or null
//   personOf(resume, now)    -> { years, jobs, degree, lic, text }; what the resume does not say is null, never zero
//   judge(...)               -> { pct 0-100, gaps: [{ kind, text }], unsure: [text], over }; the texts speak of the posting only
// Preferred, desired and "a plus" are never a requirement. A posting that states nothing asks for nothing. Every miss lowers the highest number a job can get.
import { family, GROUPS } from './family.mjs';
import { tidy, unfold } from './sources.mjs';
import { levelOf } from './level.mjs';

const NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15, twenty: 20 }, NUM = '(\\d{1,2}(?:\\.\\d)?|' + Object.keys(NUMS).join('|') + ')';
const num = (s) => NUMS[s.toLowerCase()] ?? +s;
const PREF = /\b(preferred|preferably|prefer(?:s|ence)?|is a plus|are a plus|(?:an? )?(?:\w+ )?plus(?=[\s.,;!)]*(?:$|[.;,)!]|but\b))|a plus|pluses|considered an? \w+|desired|desirable|desirably|nice[- ]to[- ]have|ideal(?:ly)?|(?:a|is a|strong) bonus|bonus points|helpful|beneficial|advantageous|an advantage|an asset|optional|not required|not necessary|not needed|recommended)\b/i;
const FIRM = /\b(required|requires?|must|minimum|at least|mandatory|need(?:ed)?|necessary)\b/i;
const H_PREF = /\b(preferred|nice[- ]to[- ]haves?|bonus|desired|desirable|a plus|pluses|good to have|preferences?|ideal(?:ly)?|stand out|even better|extra credit|set you apart|additional qualifications)\b/i, H_REQ = /\b((?:good|great|right|perfect|strong)? ?fit (?:for (?:you|this \w+) )?if|(?:right|for) you if|thrive (?:here|in this \w+) if|requirements?|qualifications?|required|must[- ]haves?|need|bring|you have|you['’]ll have|looking for|who you are|skills|experience|education|about you|candidate|eligibility|licens\w+|certifications?)\b/i;
const H_OUT = /\b(benefits?|perks|we offer|compensation|salary|pay|rewards|about (us|the (company|team|firm|organization)|our)|who we are|why (join|work|you|us)|our (company|mission|values|culture|story|commitment|team|promise)|equal|eeo|diversity|accommodations?|how to apply|privacy|disclaimers?|company)\b/i, H_DUTY = /\b(responsibilit\w+|duties|what you(['’]ll| will)? ?(do|be doing|own)|(job|position|role) (summary|description|overview|purpose)|the role|your role|overview|essential functions|day[- ]to[- ]day)\b/i;
const YEARS = new RegExp('\\b' + NUM + '\\s?(?:\\(\\s?\\d{1,2}\\s?\\)\\s?)?(\\+|plus\\b)?\\s?(?:(?:-|–|—|~|to|or)\\s?(?:' + NUM + ')\\s?(?:\\(\\s?\\d{1,2}\\s?\\)\\s?)?\\+?\\s?)?(?:o[rf] more |full |consecutive |\\+ ?)?-?(years?|yrs?|months?)\\b\\.?', 'gi');
const NOT_YEARS = /^['’]?\s*(?:-?\s?old\b|(?:of )?(?:(?:safe|clean|verifiable) )?driv(?:ing|er) (?:experience|history|record)|of age|and older|or older|contract|term\b|program|(?:(?:college|university|bachelor\S*|associate\S*|technical|accounting|nursing|business|engineering) )?degree|of (?:college|university|school|study|schooling|coursework|post[- ]?secondary)|warranty|college|university|assignment|commitment|probation|period\b|in business|of service|anniversary|limited|lease|or newer|post[- ]?hire|after hire|from (?:date|hire))/i, BEFORE_NOT = /(?:\b(?:last|past|previous|every|within|for over|for nearly|for more than|over the|celebrating|after|first|each|valid for|up to|less than|under|next|no more than|age|aged|in|founded|ages)\s(?:the\s|a\s|of\s)?(?:last\s|past\s|first\s)?|\bour\s|\bover the course of\s)$/i;
const US = /\b(we have|we['’]ve|our (?:company|team|firm|family|clients|history)|has been|have been (?:in|serving|providing)|company with|combined|collective|family[- ]owned|founded|since \d{4}|serving|in business|legacy|history|heritage|leader in|trusted)\b/i, WORK = /\b(experience|experienced|background|track record|working|worked|expertise|history of|practice|exp\b)/i, BRAG = /\b(?:award\w*|admired|fortune|ranked|voted|named (?:one|a|the|to)|best (?:places?|companies|employers?)|in a row|consecutive year|straight year|running\b(?= on)|growth|clients? served|since (?:19|20)\d\d)\b/i, MIXED = new RegExp('\\b' + NUM + '\\s?(?:\\(\\d+\\)\\s?)?months?\\s?(?:to|-|–|—|up to)\\s?' + NUM + '\\s?(?:\\(\\d+\\)\\s?)?years?\\b', 'gi');
const DEG = [[5, /\b(ph\.?\s?d\.?|doctorate|doctoral(?: degree)?|pharm\.?d|doctor of \w+|juris doctor|j\.d\.)(?=\W|$)/gi], [4, /\b(master['’]?s?['’]?(?: of (?:science|arts|business|education|engineering|social)\b[\w ]{0,18}| degree|['’]s(?: level)?| in\b)|masters\b|m\.b\.a\.|mba\b|msn\b|msw\b|m\.?sc\b\.?|meng\b|m\.s\.|ms(?=\s?(?:degree|in\b|or\b|and\b|with\b|\/)|[,;)]|$)|(?<=\bb[as]\s?(?:\/|,|or)\s?)ma\b|m\.ed\b|graduate degree|advanced degree)/gi],
  [3, /\b(bachelor['’]?s?['’]?(?: degree)?|baccalaureate(?: degree)?|b\.s\.?(?:\/b\.a\.?)?|bachelor of \w+|bs\/ba|ba\/bs|bs\/ms|b\.a\.?|bsn\b|b\.?sc\b\.?|beng\b|bcom\b|llb\b|licenciatura|bs(?=\s?(?:degree|in\b|or\b|and\b|with\b|\/)|[,;)]|$)|ba(?=\s?(?:degree|in\b|or\b|\/)|[,;)])|b\.?\s?tech\b|(?:4|four)[- ]year (?:college |university )?(?:degree|college)|(?:undergraduate|college|university) degree|degree(?= in\b| required|, or equivalent| from an? (?:accredited|four)| or equivalent))/gi],
  [2, /\b(associate(?:['’]?s)?['’]?(?: of (?:science|arts|applied science))? degree|associate(?:['’]?s['’]?)?(?=,? (?:or|and|\/)? ?(?:an? )?(?:bachelor|b\.s|bs\b|ba\b|4[- ]year|four[- ]year|higher)|\/ ?b)|associate(?:['’]?s['’]?)?(?=,? \(?or (?:higher|above))|associate(?:['’]s|s['’])(?= in\b| or\b|,? bachelor|\/)|(?:2|two)[- ]year (?:\w+ )?degree|a\.a\.s?\.?|aas\b)/gi], [1, /\b(high[- ]?school(?: diploma| degree| graduate| education| equivalen\w+)?|h\.?s\.? diploma|general educat\w+ (?:degree|diploma|development)|hs\/ged|g\.?e\.?d\b\.?|secondary school diploma)/gi]];
const NOT_DEG = /\b(programs? range|upfront|paid for by|pursuing|in progress|will be completing|(?:are|is) completing|enrolled|student|students|currently (?:in|attending)|tuition|scholarship|working towards?|progress towards?|candidates? for|(?:while|when) (?:you )?(?:earn|get)|earn your|benefit|assistance|reimburse\w*|training program|ability to obtain)\b/i;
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
  ['insurance', 'an insurance license', 45, /\b(insurance licen[sc]e|licensed insurance|(?:property (?:and|&) casualty|p&c|p & c|life (?:and|&|,)[\w ,&]{0,20}health|health (?:and|&) life|producer['’]?s?) licen[sc]e|insurance (?:producer|agent)\b(?=[^.;]{0,30}\b(?:active|licen|valid|renew))|(?:active|valid|current|resident) (?:[\w&]+ ){0,3}insurance (?:producer |agent )?licen[sc]e)\b/i, null],
  ['security', 'a security guard license', 50, /\b(guard card|(?:security|guard)(?: officer| guard)? (?:licen[sc]e|registration|card)|class ["“']?d["”']? (?:security|licen[sc]e)|licensed security|security (?:officer|guard) certif\w+)/i, null],
  ['electrician', 'an electrician license', 25, /\blicensed (?:\w+ )?electrician|\b(journeyman|master)(?:['’]s)?(?: \w+)? ?(?:electric\w+|licen[sc]e)|\belectric(?:al|ian['’]?s?) licen[sc]e/i, /\b(journeyman|master|licensed)(?: \w+)? electrician/i],
  ['plumber', 'a plumbing license', 25, /\blicensed (?:\w+ )?plumber|\b(journeyman|master) plumb\w+|\bplumb(?:er['’]?s?|ing) licen[sc]e/i, /\b(journeyman|master|licensed) plumber/i],
  ['hvac', 'an HVAC license', 40, /\bhvac(?:\/?r)?(?: \w+)? (?:licen[sc]e|certif\w+)/i, null],
  ['epa608', 'the EPA 608 certificate', 50, /\bepa\b(?=.{0,40}(?:608|certif|licen|universal|type|card))|\b608\b.{0,20}(?:certif|licen)|(?:certif\w+|licen\w+).{0,30}\bepa\b|\buniversal epa\b|\bepa universal\b/i, null],
  ['cpa', 'a CPA license', 40, /\bcpa\b(?! (?:firms?|group|exam|candidate|track|practice|office|network))|certified public accountant/i, null],
  ['pe', 'a PE license', 35, /(?<!\b(?:eit|e\.i\.t\.|engineer[- ]in[- ]training)\b[^.;]{0,60})\b(?:(?:licensed|registered) professional engineers?\b|professional engineer(?:ing|['’]?s)? ?(?:\(? ?p\.?e\.? ?\)?)? ?(?:licen[sc]\w*|registration|certif\w+)|licen[sc]ed? (?:as )?(?:an? )?professional engineers?\b|p\.?e\.? (?:licen[sc]\w*|registration|stamp)|licen[sc]ed p\.?e\.?\b)(?![^.;]{0,60}\b(?:eit|e\.i\.t|engineer[- ]in[- ]training)\b)(?!\w*\W{0,3}or\b[^.;]{0,40}\b(?:certif|licen|pmp|registered|similar|equivalent))/i, /\b(?:licensed|registered) (?:(?:professional|senior|electrical|civil|mechanical|structural|environmental|geotechnical|transportation|fire protection|water resources) ){1,2}engineer\b|\bengineer\b[^a-z]{1,4}P\.?E\.?(?:\b|$)(?! ?(?:teacher|or))/i],
  ['attorney', 'a law license', 10, /\b(bar (?:admission|membership|license)|admitted to (?:the )?(?:practice|\w+ (?:state )?bar)|member of the \w* ?bar|licensed attorney)\b/i, /\battorney\b(?!.*\b(assistant|paralegal|secretary)\b)/i],
  ['dental', 'a dental hygienist license', 15, /\b(rdh|dental hygien\w+)\b/i, /\bdental hygienist\b/i],
  ['rehab', 'a therapy license', 15, /\b(physical therap\w+|occupational therap\w+|speech[- ]language patholog\w+|cota|pta|respiratory therap\w+)\b/i, /\b(physical|occupational|respiratory) therap(?:ist|y assistant)\b|speech[- ]language pathologist|\b(cota|pta)\b/i],
  ['imaging', 'an imaging license (ARRT)', 20, /\b(arrt|rdms|cnmt|(?:radiolog\w+|ct|mri) technolog\w+)\b/i, /\b(radiolog\w+|x-?ray|ct|mri) tech/i],
  ['physician', 'a medical license', 5, /\b(board[- ](?:certified|eligible)|medical licen[sc]e|licensed physician)\b/i, /\b(physician|psychiatrist|surgeon|hospitalist)\b(?!.*\b(assistant|liaison|recruiter|relations|office|billing|coder|scheduler|sales|advisor)\b)/i]
];
const LIC_OF = Object.fromEntries(LIC.map((l) => [l[0], l])), COVERS = { np: ['rn', 'lpn', 'cna'], rn: ['lpn', 'cna', 'cma'], lpn: ['cna', 'cma'], physician: ['np', 'rn'] };
const NEEDS_PAPER = new Set(['pharmtech', 'beauty', 'rehab', 'dental', 'vettech', 'pharmacist', 'cma', 'physician', 'rn', 'lpn', 'np', 'imaging', 'cna']);        // these words also name the job itself: in a sentence they count only beside a word for the paper
const PAPER = /\b(licen[sc]\w*|licensure|certif\w+|credential\w*|registered|registration|current|active|valid|unrestricted|arrt|rdh)\b/i, LATER = /\b(?:pursu\w+|working toward\w*|progress toward\w*|interest in)\b|\b(ability|able|willing\w*|eligible|eligibility) to (?:\w+ ){0,3}(?:obtain|get|acquire|earn|become|complete|be)\b|\bobtain(?:ed)?\b.{0,40}\bwithin\b|\bwithin (?:\w+ ){0,3}\(?\d*\)? ?(?:days|months|weeks|year)|\bwill (?:train|provide|sponsor|help|pay)|\bwe (?:train|sponsor|provide)|\bafter hire|\bpaid training|\bor (?:be )?(?:eligible|able)|\bnot yet\b|\bif (?:applicable|you)\b|\bin training\b|\bwithout (?:an? )?(?:cdl|licen|certif|experience)|\bno (?:cdl|licen[sc]e|certification)/i;
const CLEAR = /\bts\s?\/\s?sci\b|\b(?:active|current|existing|valid|hold|possess|have|has an?)\b[^.;]{0,50}\b(?:secret|security|top[- ]secret|dod|public trust|q|l)\b[^.;]{0,40}\bclearance\b|\b(?:secret|top[- ]secret)\b[^.;]{0,20}\bclearance\b[^.;]{0,30}\b(?:required|active|current)\b/i, CLEAR_LATER = /\b(obtain|eligib\w+|able to|ability to|be cleared|get a|sponsor\w*)\b/i;

const HEDGE = /\b(?:whether you|many of our|some of our|most of our|typically|usually|often|might|depending on|based on (?:your |years of |the )?(?:\w+ )?experience|pay (?:range|rate|scale)|starting (?:at|pay|rate))\b|\$\s?\d/i;
const OTHER_YEARS = /\b(?:lived?|living|resid\w+|driving record|mvr|accidents?|violations?|commit\w*|authoriz\w+|sober|sobriety|convict\w*|felon\w*|dui|background check|retention|stay\w*|tickets?)\b[^.;,]{0,40}$/i, OTHER_AFTER = /^['’]?\s*(?:(?:of|in|as|with|the|a|an|us|u\.s\.|united|states|continuous|legal|clean|safe|no)\s+){0,5}(?:residen(?:c\w+|ts?\b)|residing|living|authoriz\w+|commitment|valid driver|driving record|record\b|accidents?|violations?|sobriety|sober|required residen\w+|driving history|remaining|left on|notice|until)/i;
// A heading makes what follows optional only when it is a heading, and only when it asks for nothing itself:
// "Preferred, not required" does, "Required/Preferred Skills" does not (both kinds stand under it), and "Previous job experience preferred" is a line of its own.
const NOT_REQ = /\b(?:but |and |though |although )?not (?:\w+ )?(?:required|mandatory|necessary|needed)\b/gi, WISH = (h) => /\bpreff?er+e?d\b/i.test(h) || H_PREF.test(h);
const wishes = (head) => { const h = head.replace(NOT_REQ, ' '); return WISH(h) && !/\brequired\b/i.test(h); };
const ALONE = /\b(?:preff?er+e?d|desired|desirable|a plus|(?:a )?bonus|ideal(?:ly)?)\b/i, NAMES = /\b(?:required|qualifications?|requirements?|skills?|education(?:al)?|knowledge|abilities|ability|attributes?|competenc\w+|credentials?|certifications?|licen[sc]\w*|traits|background|characteristics|criteria|experiences?|additional|other|minimum|special|technical|the|your|our|and|or|of|is|are|strongly|highly|also|what|we|what['’]s|it['’]s)\b|[^a-z]/gi;
/** "Previous job experience preferred", "Bilingual a plus": something is named before the word, and no colon follows. Not "Qualifications preferred", and not "EXPERIENCE DESIRED". */
const ownLine = (l) => { const m = ALONE.exec(l); if (!m || /\b(?:qualifications?|requirements?|skills|attributes|competencies|credentials|criteria|candidates?)\b/i.test(l.slice(m.index))) return false; const pre = l.slice(0, m.index); return /^\s*(?:\w+ )?experience\s*(?:is )?$/i.test(pre) && /^[a-z]/.test(m[0]) || !!pre.replace(NAMES, ''); };
/** A line that says it itself: "RN license is required", "Must have a CDL", "Current NP license required". It stays required under any heading. Not "What is required for this role?", not "Education required". */
const SAYS = /\b(?:is|are) (?:(?!not\b|never\b)\w+ )?(?:required|mandatory|a must)\b|\bmust (?:(?:have|hold|possess?|maintain)\s+\w|be (?:an? )?(?:licensed|certified|registered|board|currently)\b)/i, ENDS = /^(.*?)[\s(,-]*\b(?:required|mandatory)\W*$/i;
const says = (s) => (SAYS.test(s) || !!(ENDS.exec(s) || ['', ''])[1].replace(NAMES, '')) && !/^\W*(?:what|who|how|here)\b|\?\s*$/i.test(s) && !/\b(?:no|not|n['’]t)\b[^.;]{0,60}\b(?:required|mandatory)\b/i.test(s) && !/\b(?:if|unless|when|where)\b[^.;]{0,40}\brequired\b/i.test(s);
/** Such a line without a colon is no heading. One that only ends in "required" may be one ("Work experience required"), so there it has to name a license. */
const saysAlone = (l) => !/:\s*$/.test(l) && says(l) && (SAYS.test(l) || LIC.some((x) => x[3].test(l)));
/** Sentences of the posting that state a requirement. */
function* said(posting) {
  let now = 'open';
  for (let l of unfold(tidy(String(posting || '').replace(/&#x[aA];|&#10;/g, '\n').replace(/&#39;|&rsquo;/g, '’'))).replace(/\b(or|and\/or)[ .:;,]*\n\s*(?:• ?)?(?=\S)/gi, '$1 ').split('\n')) {      // "3 years in retail or" goes on in the next line
    l = l.trim(); if (!l) continue;
    const bullet = l.startsWith('• '), lead = /^(?:• )?([^:]{3,60}):\s*(\S.*)?$/.exec(l), head = lead ? lead[1] : !bullet && !saysAlone(l) && !ownLine(l) && l.length < 75 && !/[.,;!]$/.test(l) && l.split(' ').length <= 9 ? l : '';
    if (head && !has(YEARS, head) && !(DEG.some(([, re]) => has(re, head)) && !/\beducation\b/i.test(head))) {
      const to = /\bideal candidate (?:will |should |must )?(?:ha[vs]e?|be|is|possess\w*)\b/i.test(head) ? 'req' : wishes(head) ? 'pref' : H_REQ.test(head) ? 'req' : H_OUT.test(head) ? 'out' : H_DUTY.test(head) ? 'duty' : null;
      if (to && (!bullet || (lead && !lead[2]))) now = to;
      if (to && !(lead && lead[2])) continue;
      if (bullet && to === 'pref') continue;
    }
    const firm = (x) => says(x) && !PREF.test(x) && !LATER.test(x); if (now === 'pref' && !l.split(/(?<=[.;])\s/).some(firm)) continue;      // what they only wish for stays out, also when "must be willing to obtain" stands beside it
    for (const s of l.replace(/^• /, '').split(/(?<=[a-z0-9)%][.;!?])\s+(?=[A-Z•“"(]|(?<!;\s*)\d)|\s•\s/)) if (s.length < 4000 && (now !== 'pref' || firm(s))) yield [now === 'pref' ? 'req' : now, s];
  }
}
const marks = (s) => marksAll(s).filter((x) => { const t = s.slice(x.at, x.end), pre = s.slice(0, x.at); if (/\b(?:no|without (?:an?|the)|(?:not|n['’]t) (?:\w+ )?(?:require[sd]?|need(?:ed)?|have to have) (?:an?|the)|non)[- ]+(?:(?:college|formal|specific|advanced|university|4[- ]year|four[- ]year) ){0,2}$/i.test(pre) || /\b(?:in lieu of|instead of|in place of|substitut\w+ for|replace) (?:an?|the|your)?\s*(?:\w+ ){0,2}$/i.test(pre)) return false; if (/^(?:ms|bs|ba|ma)$/i.test(t)) { if (t !== t.toUpperCase()) return false; if (/^(?:MS|MA)$/.test(t) && /[a-z]\.?,\s*$/.test(pre) && !/(?:degree|bachelor\S*|associate\S*|master\S*),\s*$/i.test(pre)) return false; } return true; });      // "Jackson, MS" is a place
const marksAll = (s) => { const r = []; for (const [d, re] of DEG) for (const m of s.matchAll(re)) { const x = { d, at: m.index, end: m.index + m[0].length }, over = r.findIndex((o) => x.at < o.end && x.end > o.at); if (over < 0) r.push(x); else if (x.end - x.at > r[over].end - r[over].at) r[over] = x; } return r; };
function yearsIn(s, sec) {
  const r = []; if ((HEDGE.test(s) && !FIRM.test(s)) || (BRAG.test(s) && !/\b(?:must|you|candidates?|applicants?|required)\b/i.test(s)) || /\bfor (?:all |the )?(?:remaining|other|some|certain)\b|\btypical way\b/i.test(s)) return r;
  for (const m of s.matchAll(YEARS)) {
    const before = s.slice(0, m.index), after = s.slice(m.index + m[0].length);
    if (/(?:^|\W)(?:our|we(?:['’]ve)?|founders?|owners?|leadership team)\b[^.;]{0,70}$/i.test(before) && !/\b(?:you|your|candidates?|applicants?|must|required|requires?|minimum|at least|need|seeking|looking for)\b/i.test(before)) continue;      // "our founders have 20 years of experience"
    if (OTHER_YEARS.test(before) || OTHER_AFTER.test(after) || (/\b(?:who|that|which) (?:have|has|bring|brings|with)\b[^.;]{0,30}$/i.test(before) && !/\b(?:candidates?|applicants?|someone|somebody|individuals?|person|people|those|you|professionals?) (?:who|that|which)\b/i.test(before))) continue;
    if (sec !== 'req' && /\b(?:has|have) (?:over |more than |nearly |about )?$/i.test(before) && !/\b(?:who|candidates?|applicants?|you|must|should|someone|person)\b/i.test(before)) continue;      // "Great Clips has 26 years experience as a salon"
    if (NOT_YEARS.test(after) || BEFORE_NOT.test(before) || /\$\s?$/.test(before)) continue;
    const firm = !!m[2] || FIRM.test(s), near = WORK.test(before.slice(-70) + ' ' + after.slice(0, 110));
    if (US.test(sec === 'req' ? s.replace(/\bcombined\b/gi, ' ') : s) && !(m[2] && near) && !/\b(you|candidate|applicant|must|required|minimum)\b/i.test(s)) continue;
    if (sec === 'req' ? !near && !firm && m.index > 20 && !/^\s*(?:with|of|as)\b/i.test(after) : !(near && (firm || /\bexperience\b/i.test(after.slice(0, 80))))) continue;
    if (/\b(?:for|over|with|more than) (?:over |more than |nearly )?$/i.test(before) && sec !== 'req' && !firm) continue;
    let y = num(m[1]); if (/^m/i.test(m[4])) y = Math.round(y / .12) / 100; if (y > 30 || ((y === 18 || y === 21) && !near)) continue;
    const what = /^['’]?\s*(?:of\s+)?((?:[\w\/&'’+-]+[ ,]+){0,7}?)(?:experience|exp\b|background)([\s\S]{0,24})/i.exec(after), plain = !!what && !what[1].replace(/\b(?:of|or|and|more|prior|previous|recent|verifiable|proven|general|any|paid|full|time|part|work|working|professional|job|employment|total|combined|overall|minimum|the|a|an|in)\b|[^a-z]/gi, '') && !/^\s*(?:in|as|with|within|working|performing|doing|using|managing|leading|selling|driving|operating|handling|providing|of|at|on|building|on)\b/i.test(what[2]);
    r.push({ y, plain, at: m.index, end: m.index + m[0].length });      // plain: any work counts, no kind is named
  }
  return r;
}
/** "Bachelor's preferred" out of a sentence that also requires something. '' when all of it is only preferred. */
function firmPart(s) {
  if (!PREF.test(s)) return s;
  if (/\b(?:is|are|would be) (?:\w+ )?(?:desirable|desired|preferred|a plus|helpful|beneficial)\W*$/i.test(s) && !/\b(?:required|requires?|must|mandatory)\b/i.test(s) && !/[;.]\s/.test(s)) return '';      // "Minimum of 10 years ... is highly desirable"
  const parts = s.split(/(?<=[;,(])|\s(?=\()|\s[-–—]\s|\b(?=(?:and|but|with)\s)|(?<=\))/i).filter((p) => p.trim()), asks = (p) => marks(p).length + yearsIn(p, 'req').length > 0 || LIC.some((l) => l[3].test(p));
  const out = []; let hit = false;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; if (!PREF.test(p)) { out.push(p); continue; }
    hit = true; const word = PREF.exec(p), tail = /preferably|ideally|prefer(?:ence|s)?$/i.test(word[0]);
    if (tail) { out.push(p.slice(0, word.index)); while (i + 1 < parts.length && !FIRM.test(parts[i + 1])) i++; continue; }
    const own = p.slice(0, word.index).replace(/\b(?:strongly|highly|is|are|but|an?|and|or|would be)\b|[^\w]/gi, '');      // '' for "(preferred)": it speaks of what stands before it
    if (own && (p.trim().startsWith('(') || /\(\s*$/.test(out.at(-1) || '') || asks(p.slice(0, word.index)) || /\b(?:college|degree|certif\w+)\b/i.test(p))) continue;
    while (out.length && !(own ? FIRM : /\b(?:required|requires|must|mandatory)\b/i).test(out.at(-1)) && !(own && /;\s*$/.test(out.at(-1)))) { const gone = out.pop(); if (asks(gone) && !/^\s*or\b/i.test(gone) && (/[,;]\s*$/.test(out.at(-1) || '') || /^\s*(?:and|but|with)\b/i.test(gone))) break; }
    if (!own) { const rest = p.slice(word.index + word[0].length); if (/^[\s).:]*(?:[A-Z]|minimum)/.test(rest)) out.push(rest); }      // "... - preferred Minimum of two years ...": a new line without its break
  }
  return hit ? out.join(' ') : s;
}
const NO_NEED = /\bno (?:[\w'’-]+ ){0,3}(?:cdl|licen[sc]e\w*|certificat\w+|credential\w*)(?: (?:is |are )?(?:required|needed|necessary|to start))?|\b(?:we (?:will |['’]ll )?|company[- ]?|employer[- ]?|fully )(?:train|sponsor|pay for|provid|paid)\w*\b[^.;]{0,50}\b(?:cdl|licen|certif|training|school)|\b(?:training|course|classes) (?:is |are )?(?:provided|available|offered|paid)|\bpaid [^.;]{0,24}\b(?:training|classes|certif\w+)/i;
/** "a competency test, or a valid CNA license", "CNA license or competency test": the or stands right beside the license and something else is on its other side. "RN license and BLS or ACLS" is not that. */
const besides = (s) => LIC.some((l) => { const m = l[3].exec(s); if (!m) return false; const mine = (t) => LIC.some((x) => x[3].test(t)) || /^\W*(?:an? |the )?(?:\w+ ){0,2}(?:licen[sc]\w*|state|compact|national|higher|above|better|current|active|valid|class|registered|registration|certif\w+|type|universal|[ab]\b)/i.test(t), pre = s.slice(0, m.index).split(/[.;]/).at(-1), post = s.slice(m.index + m[0].length).split(/[.;]/)[0];
  const a = /^(.*\w)\W*\bor (?:(?:an?|the|your|valid|active|current|state|certified|registered|licensed|have|hold|possess|with|be)\s+){0,4}$/i.exec(pre), b = /^\s*(?:(?:state )?(?:licen[sc]e|licensure|certificate|certification|certified|credentials?|card|registration|endorsement)\s*)?(?:\([^)]*\)\s*)?,? or (.*)$/i.exec(post);
  return !!(a && !LIC.some((x) => x[3].test(a[1])) && a[1].trim().split(' ').length > 1 && !/\b(?:licen[sc]\w*|certif\w+)$/i.test(a[1])) || !!(b && !mine(b[1].slice(0, 60))); });
/** Does the title name the job of a licensed person, or only somebody who works beside one? The posting itself still counts. */
const names = (l, t) => !/\b(student\w*|train\w*|apprentice\w*|program|career|learn\w*|instructor|recruiter|recruiting|manager of|receptionist|clerk|coordinator|representative|rep|helper|secretary|scheduler|scheduling|liaison|biller|billing|coder|coding|sales|office|scribe|transporter|housekeep\w*|support|relations|intern|extern|advisor|success|marketing|front desk|registrar|greeter|dispatch\w*|assistance|tutor)\b/i.test(t) && !(/\b(aide|assistant)s?\b/i.test(t) && !(l[0] === 'cna' || l[0] === 'cma' || (l[0] === 'rehab' && !/\baide\b/i.test(t)))) && !(['cna', 'cma'].includes(l[0]) && /\b(caregiver|hha|home health aide|pca|companion|personal care)\b/i.test(t));
/** One sentence -> the ways to meet it: [[years, degree], ...]; [] when it asks for neither. */
function ways(s, sec) {
  s = s.replace(new RegExp('\\b' + NUM + '\\s?\\+?\\s?years?\\s?(?:to|-|–|—)\\s?' + NUM + '\\s?\\+?\\s?years?\\b', 'gi'), '$1 years');      // "2 years - 20 years"
  s = s.replace(MIXED, '$1 months');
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
    else if (x.k === 'd') { if (or && g.y === undefined) g.d = Math.min(g.d, x.d); else if (g.y !== undefined && x.d !== g.d) next(); else if (or) next(); else g.d = g.d > 1 && x.d > 1 ? Math.min(g.d, x.d) : Math.max(g.d, x.d); }
    else if (or || (g.d !== undefined && last.k === 'd') || (g.d !== undefined && ds.some((d) => d.d > g.d && d.at > x.end && d.at - x.end < 40 && /\b(?:with|and|w\/|plus)\b/i.test(s.slice(x.end, d.at))))) next(); else g.y = Math.max(g.y, x.y);
    last = x;
  }
  const l = groups.map((g) => [g.y || 0, g.d || 0]);
  // "3 years in a kitchen or culinary degree": a way in that cannot be read as years or a degree. Then nobody is marked down for the others
  const rest = all.reduceRight((t, x) => t.slice(0, x.at) + ' # ' + t.slice(x.end), s); if (/\bor\b(?! equivalent)[^,;.#]{0,45}\b(?:degree|diploma|certificat\w+|apprenticeship|(?:trade|vocational|technical) school|training program|military)\b/i.test(rest) || /\b(?:degree|diploma|certificate|certification|apprenticeship)\b[^,;.#]{0,20}\bor\b\s*(?:at least |a minimum of )?#/i.test(rest)) l.loose = true;
  if (/\bor\b[^.;]{0,40}\bmilitary (?:service|experience|training|background)|\bmilitary (?:service|experience|training)\b[^.;]{0,20}\bor\b|\band\/or (?:[\w-]+ ){0,4}(?:years?|degree|experience|training|education|certificat\w+|school|\d+)\b|\bexperience,? and\/or\b|\bor (?:\w+ ){0,3}(?:extensive|comparable) (?:\w+ ){0,3}experience\b/i.test(s)) l.loose = true;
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
/** The words that name the field, only when they are joined to the degree: "in Finance or Accounting", "(business)", ", Nursing". "and strong communication skills" is not a field. */
function joined(after) {
  const m = /^\s*(?:(?:degree|level|required|minimum|or higher|or above|\(?(?:or|\/) ?(?:higher|equivalent)\)?)\s*){0,2}(,?\s*(?:in|of)\s+(?:science|arts|applied science)\s+(?:degree )?in\s|,?\s*(?:with (?:an? )?)?(?:major|majoring|degree|concentration|focus|emphasis|specialization)\s+in\s|,?\s*in\s|\s*[,(:–-]\s*|\s*)(?:(?:an?|the|either|any)\s+)?(.*)$/i.exec(after); if (!m) return '';
  const tight = /\b(?:in|of)\s$/i.test(m[1]), cut = /\b(?:or (?:an? )?(?:\w+ )?(?:equivalent|experience|\d)|equivalent|combination|from|with|experience|skills?|background|and (?:strong|excellent|\d+|an?|the|ability|proven|current|valid|active|at least|minimum|one|two|three|four|five|knowledge)|plus|required|preferred|must|is|are|years?|through|accredited|institution|college|university)\b|[.;:)]/i.exec(m[2]), t = cut ? m[2].slice(0, cut.index) : m[2].slice(0, 170);
  if (tight) return t; if (cut && /^(?:experience|skills?|background|years?)$/i.test(cut[0])) return ''; const first = t.trim().split(/\s+/).slice(0, 2).join(' '); return fieldsIn(first).length ? t : '';
}
/** The rung in the title: 2 for "II", 3 for "III", senior and lead; null when it has none. "Senior living" is a place. */
export function rung(title) {
  const t = ' ' + String(title || '').toLowerCase().replace(/[.,()/–—-]+/g, ' ') + ' ';
  if (/\b(phase|class|type|title|part|war|tier|building|shift|zone|region) (i{1,3}|iv|[1-5])\b/.test(t)) return null;
  const n = [...String(title || '').toLowerCase().matchAll(/([a-z]{2,})\.?,? (iv|v|i{1,3}|[1-5])(?![a-z0-9$%])(?=(.{0,4}))/g)].map((m) => [m[0], m[1], m[2], /^\s*(?:$|[-–—,(/|:;)&]|at\b)/.test(m[3]) ? 1 : undefined]).filter(([, w, d, end]) => !/^(?:store|unit|grade|room|shift|phase|class|type|title|part|war|tier|building|zone|region|station|route|site|day|pod|floor|district|team|week|location|group|bay|line|plant|ward|branch|suite|area|sector|crew|track|cohort|step|stage|chapter|division|department|world|for|of|the|and|to|in|on|over|up|only|hiring|need|needs|needed|openings?|positions?|nicu|trauma|local|hour|pay)$/.test(w) && (w === 'level' ? end !== undefined : /(?:er|or|ist|ian|ant|ate|yst|ive|man|men|tech|nurse|rn|lpn|clerk|rep|aide|agent|sre|dev|mechanic|planner|associate|intern|lead|sde|swe|engr|eng|admin|programming|engineering|accounting|support|service|services|development|analytics|management|operations|maintenance)$/.test(w) && (/^i{2,3}$|^iv$/.test(d) || end !== undefined)) && !(/^[45v]$/.test(d) && w !== 'level' && !/(?:engineer|analyst|technician|developer|scientist|architect|accountant|mechanic|sde|swe)$/.test(w))).map((m) => ({ i: 1, ii: 2, iii: 3, iv: 4, v: 5 })[m[2]] || +m[2]).filter((x, i, a) => a.length < 3);
  if (/ (principal(?! office| secretary)|staff (?:[\w-]+ ){0,4}(?:engineer|scientist|developer|architect|designer|researcher|product manager)|distinguished|architect ii) /.test(t)) return 5; if (/ lead (?!gen|abatement|paint)(?:[\w-]+ ){0,4}(?:engineer|scientist|developer|architect|analyst) /.test(t)) return 3;
  if (/ (senior|sr|snr) (?!\d|living|care|center|citizen|home|housing|services|community|adult|helper|companion|dining|meal|resident)/.test(t) && !/ senior (living|care)/.test(t)) return Math.max(3, n.length ? Math.min(...n) + 1 : 3);
  return n.length ? Math.min(...n) : null;
}
const KIN_TITLE = { pe: /\bengineer\b/i, rn: /\bnurse\b/i, lpn: /\bnurse\b/i, np: /\bnurse\b/i, electrician: /\belectrician\b/i, plumber: /\bplumber\b/i, attorney: /\b(?:lawyer|counsel)\b/i, teacher: /\bteacher\b/i };      // the title names the trade, the text its license
const RUNG_YEARS = [0, 0, 1.5, 4, 6, 8];                                   // what such a title usually means when the posting names no years. Only ever a soft gap

/** The posting calls this very role senior though the title does not: "We are hiring a Senior AI Engineer", "you will serve as a senior technical resource", "this is a senior-level role".
 *  Not: people the role works with ("report to a Senior Engineer"), senior citizens, senior leaders, several levels at once. */
const SR = '(?:senior|sr\\.?|principal)(?:[- ]level)?', SR_NOT = /^[\s-]*(?:(?:and|&) \w+ )?(?:living|liv\w+|car\w+|citizens?|centers?|communit\w+|hous\w+|services?|helpers?|leader\w*|manage\w*|executives?|staff|team\w*|residents?|adults?|dining|day|health|home\w*|investigator\w*|officers|clients?|lifestyle|programs?|members?|population|status|year|class|thesis|project|design|capstone|or|to|and|high|people|loved|companion\w*|nutrition|transport\w*|move|solutions|helpers|officials?|partners|colleagues|stakeholders?|places?|activit\w*|account|vice|director|vp|connection|lifestyles?|resource|support|safety|network|moving|friendly|pet|dog|leasing|discount|night|market|rater|functions?|dut(?:y|ies)|purpose|place|accountab\w*|objectives?|activities|contacts?|office|locations?|responsib\w*|amount|balance)\b/i;
const SR_MANY = /\b(?:junior|entry|intern|mid|intermediate|early[- ]career|(?:all|every|any|various|multiple|different|several|other|both) (?:\w+ )?(?:levels?|roles|positions|openings)|levels)\b/i, OPEN_WORD = "(?:(?!(?:from|with|to|into|by|under|of|who|that|for|in|at|on|or|is|are|our|grow\\w*|support\\w*|assist\\w*|report\\w*|senior|sr)\\b)[\\w/'’&-]+[\\s,]+){0,6}";
const SR_ROLE = new RegExp('(?:\\b(?:hiring|seeking|seeks|looking for|searching for|in search of|recruiting(?: for)?|in need of|needs|opening for|opportunity for|(?:job|position|working)? ?title:|join \\w+(?: \\w+){0,3} as|position of|role of)\\s+' + OPEN_WORD + '|^(?:the|this)\\s+(?:position of )?|^as (?:an?|the|our)\\s+)' + SR + '(?=[\\s/-])([^.;:!?•]{2,90})', 'i');
const SR_SERVE = new RegExp('(?:\\b(?:will|to|you|role|position|and)\\s+|^|\\b\\w+\\s+)(?:(?:serves?|acts?|functions?)\\s+as|(?:operates?|works?|serves?|functions?|acts?) in (?:the|a) (?:capacity|role) of) (?:an?|the|our|\\w+[’\']s?) (?:[a-z-]+ ){0,2}?' + SR + '(?=[\\s-])([^.;:!?•]{2,70})', 'i'), SR_IS = new RegExp('\\bth(?:is|e) (?:(?:role|position|opportunity|job) )?(?:is )?(?:an? )?(?:[a-z-]+ ){0,2}?(?:senior(?:[- ]level)?|principal[- ]level),? (?:(?!(?:this|that|the|and|who|is)\\b)[a-z,/-]+ ){0,4}?(?:role|position|individual[- ]contributor|contributor|opportunity)\\b', 'i');
const SR_LOW = /\b(?:junior|jr|entry|intern\w*|trainee|apprentice\w*|assistant|student|graduate|new grad|helper|aide|associate|caregiver|i|1|level 1)\b/i, bare = (w) => w.toLowerCase().replace(/[^a-z0-9+#]/g, '').replace(/(?:s|ing|er|or|ment|ion|ist|ant)$/, '');
/** Another opening, a later step, or a person who is not the reader: "we are also hiring a Senior X", "the Senior X will train you". */
const SR_OTHER = /\b(?:also|(?:an)?other (?:open\w*|role|position|job|vacanc\w+)|additional openings?|future|next (?:step|level|role)|step (?:up )?(?:to|into)|promot\w+|career (?:path|ladder|progression)|grow\w*|advance\w*|when (?:the |your )?[\w ]{2,30} (?:is|are) (?:away|out|absent|unavailable)|in the absence|back[- ]?up|(?:trains?|mentors?|guides?|helps?|teach(?:es)?|coach(?:es)?|reviews?|checks?|approves?|supports?|supervises?|leads|assists?|shows?|onboards?|pairs?|works?) (?:with )?(?:you\b|your)|on your team|with you\b|your (?:manager|supervisor|mentor|lead|team lead)|reports? to|reporting to|under (?:the|a|our)|recruiters?|coordinates? with|works? (?:closely )?with (?:the|a|our)|(?:is|are) (?:looking for|hiring|seeking) an? (?!(?:[\w-]+ ){0,5}?(?:senior|sr|principal)\b))/i;
export function seniorIn(title, posting) {
  const t = String(title || '');
  /** "Position title: Developer, Senior Developer or Lead Developer": the plain title and the senior one in one list are several levels. */
  const plain_ = t.toLowerCase().replace(/\b(?:i{1,3}|iv|v|\d)\b|[(\[].*$/g, ' ').split(/\s[-–—|]\s|,/)[0].replace(/\s+/g, ' ').trim(), both = (s) => { const x = s.toLowerCase(); return plain_.length > 3 && new RegExp('(?:^|[,/:(]\\s*|\\b(?:or|and)\\s+)' + plain_.replace(/[^a-z0-9 ]/g, '.') + '\\s*(?:,|/|\\bor\\b|\\band\\b)').test(x) && /[,/]|\b(?:or|and)\b/.test(x); }; if (SR_LOW.test(t)) return ''; const mine = new Set(t.split(/[\s/,()–-]+/).map(bare).filter((w) => w.length > 2 && !/^(?:the|and|for|ful|tim|part|remot|hybrid|level|shift)$/.test(w)));
  if (/\bno (?:prior |previous |work )?experience (?:is )?(?:required|necessary|needed)\b/i.test(posting)) return '';
  let lines = 0; for (const l of unfold(tidy(String(posting || ''))).replace(/\bSr\.(?=[\s/-])/gi, 'Senior').split('\n')) { if (++lines > 400) break; const first = lines <= 3 && !/\brecruit/i.test(l) && /^(?:senior|sr\.?)\s[^.:;$\d•!?]{5,80}$/i.test(l.trim()) && !SR_NOT.test(l.trim().replace(/^\S+/, '')) && !/s$/i.test(l.trim().split(/\s[-–—|(]|,/)[0]) ? l.trim() : ''; if (first && first.split(/[\s/,()–-]+/).slice(1).some((x) => mine.has(bare(x)))) return first; if (!/\b(?:senior|sr|principal)\b/i.test(l) || l.length > 6000) continue;
    for (const s of l.replace(/^[•\s*-]+/, '').split(/(?<=[a-z0-9)%][.;!?])\s+(?=[A-Z])/)) {
      if (s.length > 900 || SR_MANY.test(s) || SR_OTHER.test(s) || /\b(?:not|no|never|n['’]t|rather than|instead of|without)\b[^.;]{0,60}\b(?:senior|sr|principal)\b/i.test(s) || both(s) || /\b(?:or|to|\/)\s*(?:an? )?(?:senior|sr)\b|\b(?:senior|sr\.?)\s*(?:or\b|\/(?!\s*(?:master|lead|staff|principal)\b))/i.test(s)) continue;
      const a = SR_ROLE.exec(s); if (a && !SR_NOT.test(a[1])) { const who = a[1].split(/\b(?:to|who|that|with|for|in|at|will|is|are|may|can|on|where|you|has|have|must|(?:serv|work|play|lead|provid|perform|support|deliver|assist|conduct|manag|develop|design|overs|act|report|coordinat|analy[sz]|driv|creat|build|ensur|own|help)(?:e?s|ees))\b/i)[0], w = who.split(/\b(?:to|who|that|with|for|in|at|will|is|responsible|on|where|you)\b/i)[0].split(/[\s/,()–-]+/).filter(Boolean); if (w.length && w.length < 10 && !(/^(?:the|this|our)\s/i.test(a[0]) && (/(?:[^s]s)\s*$/i.test(who) && !/(?:analytics|sales|operations|systems|logistics|economics|robotics)\s*$/i.test(who) || /\b(?:may|can|position include)/i.test(a[1]))) && w.some((x) => mine.has(bare(x)))) return s; }
      const b = SR_SERVE.exec(s); if (b && !SR_NOT.test(b[1].replace(/^[\s-]*resource/, ' x')) && !/\b(?:assist|support|report\w*|under|help)\b/i.test(s.slice(0, b.index))) return s;
      const c = SR_IS.exec(s); if (c && !/senior (?:living|care|leader|manage)/i.test(c[0])) return s;
    } }
  return '';
}
/** Several levels in one posting ("Engineer I: 2-4 years", "Engineer II: 5+ years", or the same line with other numbers): only the lowest counts. -> the lines to pass over. */
function levels(posting) {
  const out = new Set(), same = new Map(), named = [], by = /\bby (?:level|grade)\b/i.test(String(posting || '')); const first = (l) => { YEARS.lastIndex = 0; const m = YEARS.exec(l); YEARS.lastIndex = 0; return m && /^y/i.test(m[4]) ? num(m[1]) : null; };
  for (const [, s] of said(posting)) { const l = s.trim(), y = first(l); if (y === null) continue;
    const k = l.toLowerCase().replace(/\d+|\+|~|[-–—]/g, '#').replace(/[#\s]+/g, ' ').trim(); if (k.length > 24) same.set(k, [...(same.get(k) || []), [y, l]]);
    if (/^(?:[\w/&,()'’ -]{0,60}\b)?(?:I|II|III|IV|V|[Ll]evel \w+|L\d|Junior|Senior|Sr\.?|Entry|Mid|Principal|Staff|Lead|Associate)(?:[- ][Ll]evel)?(?: [A-Z][\w/-]*){0,4}\s*(?::|\(|[-–—]\s)/.test(l) || (by && /^[A-Z][\w\/ -]{2,40}:\s*\d/.test(l))) named.push([y, l]); }
  for (const g of [...same.values(), named]) { const u = [...new Map(g.map((x) => [x[1], x])).values()].sort((a, b) => a[0] - b[0]); if (u.length > 1 && u[0][0] !== u.at(-1)[0]) u.slice(1).forEach((x) => out.add(x[1])); }
  return out;
}
export function asksOf(title, posting) {
  posting = String(posting || '').replace(/\bby (?:level|grade):[^\n•]*/gi, ' ');      // "Typical experience by level: Engineer III, 5-10 years; Senior Engineer, 10+ years"
  let opt = [[0, 0]], eq = false, clear = false, fld = null, open = false, loose = false, free = false, named = null, kind = false, pair = null; const lic = new Set(), any = new Set(), spare = new Set(), must = new Set(), soft = new Set(); let refuse = false, noNeed = false;
  if (/\bany (?:\w+ )?combination\b|\btypical way\b/i.test(String(posting || ''))) loose = true;      // public offices: many ways in
  if (/(?:^|[.;)\n])[\s•*-]*OR\s+[A-Z0-9]/.test(String(posting || ''))) { loose = true; LIC.forEach((l) => l[4]?.test(String(title || '')) || spare.add(l[0])); }      // a list of ways in, one sentence each
  const steps = levels(posting), wish = /\b(?:stated|above|listed) degree is preferred\b/i.test(String(posting || ''));
  for (const [sec, raw] of said(posting)) {
    if (/\?\s*$/.test(raw) || /^\W*(?:\d+[.)]\s*)?(?:do|did|are|have|will|can) you\b/i.test(raw)) continue;      // a question of the form, with every way in
    if (/\bno (?:prior |previous |\w+ )?experience (?:is )?(?:required|necessary|needed)|\bno experience\b/i.test(raw)) noNeed = true;
    const instead = /\byears?\b[^.;]{0,80}\b(?:may|can|will) (?:be )?substitut\w*\b[^.;]{0,30}\b(?:degree|education)|(?:^\W*|\byears?\b[^.;]{0,60}\b)in lieu of (?:an? |the )?(?:\w+ )?(?:degree|education)/i.test(raw) && !marks(raw).some((x) => x.d > 1 && !/\blieu of\b[^.;]{0,20}$/i.test(raw.slice(0, x.at))); if (instead) { eq = true; continue; }      // years that stand in for a degree are no ask of their own
    if (steps.has(raw.trim())) continue;
    const s = firmPart(raw); if (s !== raw && !/\b(?:additional|other|multiple) states?\b/i.test(raw)) for (const l of LIC) if (l[3].test(raw) && !l[3].test(s)) soft.add(l[0]);      // "additional state licenses a plus" takes nothing from the one they ask for
    if (!s) continue;
    if ((sec !== 'out' || FIRM.test(s)) && !/\bin some states\b|\bonly if\b|\bsalary\b|\b(?:maximum of|may be (?:fulfilled|met|used|considered as))\b/i.test(s)) {
      const w = ways(s, sec); if (wish && w.some((x) => x[1] > 1)) w.forEach((x) => { x[1] = 0; }); if (/\bfor (?:candidates|applicants|those) with (?:less|fewer|no|out)/i.test(s)) w.loose = true; if (w.loose) { if (w.some((x) => x[0])) loose = true; else free = true; } if (w.kind) kind = true;
      if (w.length && w.some((x) => x[0] || x[1])) { const one = w.length === 1 && w[0][0] && w[0][1] > 1 ? w[0] : null; if (one && pair && (one[1] - pair.w[1]) * (one[0] - pair.w[0]) < 0) { w.push(pair.w); opt = pair.before; } pair = one ? { w: one, before: opt } : pair; opt = least(opt.flatMap((a) => w.map((b) => [Math.max(a[0], b[0]), a[1] > 1 && b[1] > 1 ? Math.min(a[1], b[1]) : Math.max(a[1], b[1])]))); }
      if (EQ.test(s) && (w.some((x) => x[1] > 1) || w.some((x) => x[0]) || /\bdegree|experience\b/i.test(s)) && !(/\bor (?:an? )?equivalent\b/i.test(s) && !/experience|combination|training/i.test(s) && !w.some((x) => x[1] > 1))) eq = true;
      if (w.some((x) => x[1] > 1)) { const m = marks(s).filter((x) => x.d > 1), of = m.length ? s.slice(m[0].at, m.at(-1).end + 170).split(/[.;](?:\s|$)|\d/)[0] : '', f = [...new Set(m.flatMap((x) => fieldsIn(joined(s.slice(x.end)))))]; if (f.length) { named ||= m.map((x) => joined(s.slice(x.end))).filter((t) => fieldsIn(t).length).map((t) => t.replace(/^[\s,(:–-]+/, '').replace(/[,\s]*(?:\b(?:or|and)\b\s*)?(?:(?:an?|other|another|any|closely|similar|equivalent|relevant|related|technical|business)\s+)*(?:related|relevant|similar|equivalent|other)\b.*$/i, '').replace(/(?:[\s,;(:\/–-]|\b(?:or|and|a|an)\b)+$/i, '').trim())[0] || null; fld = [...new Set([...(fld || []), ...f])]; if (/\b(?:related|relevant|similar|equivalent|other|any|comparable|or experience|quantitative|technical (?:field|discipline)|stem)\b/i.test(of)) open = true; } }
      if (CLEAR.test(s) && !(CLEAR_LATER.test(s) && !/\bactive\b/i.test(s))) clear = true;
      for (const l of LIC) if (l[3].test(raw) && (NO_NEED.test(raw) || /\b(?:no|not|without|non|never|don['’]?t need)\b[^.;,]{0,34}$/i.test(raw.slice(0, raw.search(l[3]))) || /\bnot (?:required|needed|necessary)\b/i.test(raw))) spare.add(l[0]);
      if (!LATER.test(s) && !(LIC.some((l) => l[3].test(s)) && besides(s)) && (sec === 'req' || FIRM.test(s) || /^\W*(?:valid|current|active)\b/i.test(s))) {
        const here = LIC.filter((l) => l[3].test(s) && (!NEEDS_PAPER.has(l[0]) || PAPER.test(s.replace(l[3], ' ')) || /\b(?:RN|LPN|LVN|CNA|NP|CMA|RDH|PTA|COTA)\b(?: is)? (?:required|needed)/.test(s)) && (sec === 'req' || PAPER.test(s) || FIRM.test(s)) && !/\b(supervis\w*|report(?:s|ing)? to|assist\w*|under (?:the|an?)|work(?:s|ing)? with|support\w*|collaborat\w*|supervision of|(?:direct\w* )?to (?:the|an?))\b/i.test(s.slice(0, Math.max(0, s.search(l[3])))));
        if (/\b(?:required|must|mandatory|valid|active|current)\b/i.test(s)) here.forEach((l) => must.add(l[0]));
        if (here.length > 1 && /\bor\b|\//i.test(s)) any.add(here.map((l) => l[0]).join('|')); else for (const l of here) lic.add(l[0]);
      } else if (LATER.test(s)) for (const l of LIC) if (l[3].test(s)) { refuse = refuse || new Set(); refuse.add(l[0]); }
    }
  }
  const learn = /\b(?:apprentice\w*|trainee|training program|student)\b/i.test(String(title || ''));      // a place to learn the job: no years, no paper
  if (learn) { loose = true; lic.clear(); any.clear(); LIC.forEach((l) => spare.add(l[0])); }
  if (/\b(?:will|we|we['’]ll|and) (?:\w+ )?train (?:you|the right)|on[- ]the[- ]job training (?:is )?(?:provided|available|offered)|\bpaid (?:on[- ]the[- ]job )?training|\btraining (?:is |will be )?provided|\bapprentice(?:ship)? program|\bno (?:prior |previous |\w+ )?experience (?:is )?(?:required|necessary|needed)/i.test(String(posting || ''))) for (const x of ['cna', 'cma', 'cdl', 'rbt', 'pharmtech', 'security', 'hvac', 'epa608', 'insurance']) if (!must.has(x)) spare.add(x);      // a short course, and they teach it: the title alone is not enough
  const t = String(title || ''); for (const l of LIC) if (l[4] && l[4].test(t) && !spare.has(l[0]) && names(l, t)) { if (![...lic].some((x) => (COVERS[l[0]] || []).includes(x))) lic.add(l[0]); }
  if (/\bts\s?\/\s?sci\b|\b(?:secret|security) clearance\b/i.test(t) && !CLEAR_LATER.test(t)) clear = true;
  for (const l of [...(refuse || []), ...soft]) if (spare.has(l) || !(LIC_OF[l][4]?.test(t) && names(LIC_OF[l], t))) lic.delete(l); for (const l of spare) lic.delete(l);
  const titled = LIC.filter((l) => l[4]?.test(t) && !spare.has(l[0]) && names(l, t)).map((l) => l[0]);
  for (const a of any) { const l = a.split('|').filter((x) => !spare.has(x)); if (l.length < a.split('|').length) continue;      // "no LPN or RN needed"
    if (titled.length > 1 && titled.every((x) => l.includes(x))) { titled.forEach((x) => lic.delete(x)); lic.add(titled.join('|')); } else if (!l.some((x) => lic.has(x))) lic.add(a); }
  if (/\b(rn)\s*(?:\/|or)\s*(lpn|lvn)\b|\b(lpn|lvn)\s*(?:\/|or)\s*rn\b/i.test(t)) { lic.delete('rn'); lic.delete('lpn'); lic.add('rn|lpn'); }
  if (noNeed && opt.every((o) => o[0] <= 1)) opt = least(opt.map((o) => [0, o[1]]));
  opt = opt.some((o) => !o[0] && !o[1]) ? [] : opt; const lvl = rung(t), sr = !(lvl >= 3) && !learn && !!seniorIn(t, posting);
  const seen = [...lic].filter((a) => !a.split('|').some((x) => LIC_OF[x]?.[4]?.test(t) || (KIN_TITLE[x] && KIN_TITLE[x].test(t)) || (x === 'cdl' && family(t) === 'truck-driver')) && !(a.split('|').some((x) => LIC_OF[x][3].test(t))));      // read in the text only, not in the title
  return opt.length || lic.size || clear || (lvl && lvl > 1) || sr ? { ...(opt.length && { opt, ...(loose && { loose: 1 }), ...(free && !loose && { free: 1 }), ...(kind && opt.some((o) => o[0]) && { kind: 1 }) }), ...(eq && { eq: 1 }), ...(fld && opt.some((o) => o[1] > 1) && { fld, ...(named && named.length < 46 && /^[A-Za-z][\w\s,&\/'’.-]*$/.test(named) && { of: named }), ...((open || eq) && { rel: 1 }) }), ...(lic.size && { lic: [...lic] }), ...(seen.length && { text: seen }), ...(clear && { clear: 1 }), ...(lvl > 1 && { lvl }), ...(sr && { sr: 1 }) } : null;
}

// ---- the person
const MON = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec', AT = '(?:(' + MON + ')[a-z]{0,6}\\.?,? {0,3}|(\\d{1,2})[/.])?((?:19|20)\\d\\d)', SPAN = new RegExp('\\b' + AT + ' {0,3}(?:-{1,3}|to|through|until|thru|till) {0,3}(?:' + AT + '\\b|(present|presente|actual(?:idad|mente)?|current(?:ly)?|now|today|ongoing|date)\\b)|\\bsince ' + AT + '\\b', 'gi');
const S_WORK = /^(?:[\w&]+ ){0,3}(experience|employment|work history|career history|career|internships?|(?:professional|work|career|employment|job) background|jobs(?: held)?|positions(?: held)?|roles(?: held)?|military(?: service| history)?|service history|work|places i(?:['’]ve)? worked|where i(?:['’]ve)? worked|clients|engagements)(?: history)?$/i, S_EDU = /^(?:[\w&,]+ ){0,3}(education|academic\w*|schooling|training)(?: .{0,30})?$/i, S_OTHER = /^(?:[\w&,]+ ){0,3}(skills|summary|profile|objective|certifications?|licenses?|licensure|credentials|projects?|volunteer\w*|awards|languages|references|interests|activities|leadership|publications|affiliations|memberships)(?: .{0,24})?$/i;
const OPEN = /\b(pursuing|expected|in progress|anticipated|candidate|incomplete|coursework (?:toward|completed|in)|some college|\d+ credits?|not (?:finished|completed)|did not|attended|classes|left in|going to|didn['’]?t|never|no ged|no diploma|yet\b|planning|not done|stopped|semesters? left|credits toward|currently (?:enrolled|studying|attending)|enrolled|studying for|working towards?|dropped)\b/i, SCHOOL = /\b(universit\w+|universidad|college|institut\w+|polytechnic|degree|academy|school of|conservatory|seminary|technical|trade school|vocational|career center|beauty school|facultad|\w+ tech)\b/i;
// a paper somebody else holds, one that is gone, and one that is not there yet
const NONE = /\b(?:no|not|none|never|without|don['’]?t|doesn['’]?t|lack\w*|n\/a)\b/i, SHAKY = /\b(former(?:ly)?|ex|inactive|suspended|revoked|surrendered|pending|student|exams?|lapsed|expired|able to|ability to|eligib\w+|interim|candidate|in progress|studying|preparing|pursuing|applied for|applicant|scheduled|previously|retired|renew(?:al|ing)|trainee|willing|permit|road test|not passed|have not|haven['’]?t|not yet|yet|soon|working on|waiting|will (?:get|take|have|be)|month|application|let it|no longer|not (?:now|currently|licensed|certified)|passed \d|\d of \d|sections?|at the time|while serving|used to|had an?)\b/i, OTHERS = /\b(?:(?:my|his|her|their|our|a|the)(?: \w+)? (?:cousins?|brothers?|sisters?|wife|husband|friends?|boss\w*|neighbou?rs?|mom|dad|mother|father|uncle|aunt|sons?|daughters?|roommates?|girlfriend|boyfriend|partners?)|co-?workers?|colleagues?|report\w* to|work\w* (?:with|alongside|under|for)|under an?|alongside|supervis\w+|assist\w*|support\w*|train\w*|recruit\w*|hir(?:ed|ing)|partner\w*|collaborat\w*|coordinat\w*|under|led|manag\w+|coach\w*|schedul\w*|helped|between|to the|for the)\b/i;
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
  const m = marks(l); for (const x of l.matchAll(/\bMaster of [A-Z]\w+/g)) if (!m.some((y) => x.index < y.end && x.index + x[0].length > y.at)) m.push({ d: 4, at: x.index, end: x.index + x[0].length }); for (const [d, re] of [[5, /\b(?:J\.?D\.?|M\.D\.|MD(?=,? (?:from|University|\())|D\.D\.S\.?|DDS|DMD|DVM|D\.O\.|DPT|DNP|Ed\.?D\.?|LL\.?D\.?)(?=\W|$)/g], [4, /\b(?:M\.?S\.?(?! (?:Office|Excel|Word|Power|Project|Access|Outlook|Teams|Windows|SQL|Dynamics))|M\.?A\.?|MSc|MSEE|MSME|MSCS|M\.?Com|MDiv|MArch|MEng|MFA|MPH|MBA|MSN|MSW|M\.? ?Tech\.?|M\.?Ed\.?)(?=\s?\(|,? (?:in |of |- )?[A-Z][A-Za-z]|\s*$|,? (?:19|20)\d\d|\s*\|)/g], [3, /\b(?:B\.?S\.?|B\.?A\.?|BSc|BEng|BBA|BFA|B\.?Com\.?|BComm|BIS|BM|BMus|BArch|BSE|BSCE|BSCJ|BAAS|LL\.?B\.?|A\.?B\.?|BSBA|BSEE|BSME|BSCS|BSIT|BSW|BAS|BPS|B\.? ?Tech\.?|B\.? ?Arch|B\.? ?Ed\.?)(?=\s?\(|,? (?:in |of |- )?[A-Z][A-Za-z]|\s*$|,? (?:19|20)\d\d|\s*\|)/g], [2, /\bAssociate(?:['’]?s)?(?: Degree)? (?:of|in) (?=[A-Z][a-z])|\b(?:A\.?A\.?S?\.?|A\.?S\.?|ADN|ASN)(?=,? (?:in |of |- )?[A-Z][a-z]|,? (?:19|20)\d\d|\s*$)/g]]) for (const x of l.matchAll(re)) { if (/,\s$/.test(l.slice(0, x.index)) && /^(?:MA|MS|AS)$/.test(x[0])) continue; if (!m.some((y) => x.index < y.end && x.index + x[0].length > y.at)) m.push({ d, at: x.index, end: x.index + x[0].length }); }      // ", MA" is a state
  m.sort((x, y) => x.at - y.at); const cut = m.map((x, i) => { if (!i) return 0; const t = l.slice(m[i - 1].end, x.at), k = Math.max(t.lastIndexOf(';'), t.lastIndexOf('|'), t.lastIndexOf(','), t.lastIndexOf('. ')); return k < 0 ? x.at : m[i - 1].end + k + 1; });
  return m.map((x, i) => ({ d: x.d, text: l.slice(cut[i], cut[i + 1] ?? l.length) }));
}
export function personOf(resume, now = new Date()) {
  const low = String(resume || '').slice(0, 20000).replace(/\*\*|__|`/g, '').replace(/[–—−]/g, '-').replace(/ *(?:→|⟶|➔|->|=>|»|~) */g, ' - ').replace(/[\t\u00a0]+/g, ' '), lines = low.split(/\r?\n/).flatMap((l) => (l.length > 260 ? l.split(/(?<=[a-z0-9)]{2}[.!?;])\s+/) : [l])).slice(0, 900).map((l) => l.replace(/^#+\s*/, '').trim().slice(0, 400)), jobs = [], edu = [], top = [], nowAt = now.getFullYear() * 12 + now.getMonth(); let sec = '', free = false, loose = false, work = false, school = false, partial = false;
  const head = (l) => { const h = l.replace(/[:_|-]+$/, '').trim(); return h.length < 48 && h.split(' ').length < 7 && !/\d/.test(h) ? (S_EDU.test(h) && !S_WORK.test(h) ? 'edu' : S_WORK.test(h) ? 'work' : S_OTHER.test(h) ? 'other' : '') : ''; };
  const bullet = (l) => /^[-•*·▪●○]\s?\D/.test(l), near = (l) => l && l.length < 110 && !bullet(l) && !/[.;]$/.test(l) && !head(l) && !has(SPAN, dated(l)), old = new Set(), plainDates = lines.some((l) => !bullet(l) && has(SPAN, dated(l)) && !SCHOOL.test(l));
  lines.forEach((l, i) => {
    const h = l && head(l); if (h) { sec = h; if (h === 'work') work = true; if (h === 'edu') school = true; free = /\b(volunteer|projects?|activities|awards|publications|certifications?|licenses?|licensure|credentials|training)\b/i.test(l); return; }
    if (sec === 'edu') edu.push(l); if (i < 6) top.push(l);
    if ((sec === 'edu' || (sec === 'other' && !free)) && has(SPAN, dated(l)) && ![i - 2, i - 1, i, i + 1, i + 2].some((k) => lines[k] !== undefined && (SCHOOL.test(lines[k]) || /\b(?:school|diploma|ged|training|course\w*|institute|academy|certif\w+)\b/i.test(lines[k]) || degreesOf(lines[k]).length))) partial = true;      // dates under a heading that is not about work: jobs, perhaps
    if (sec === 'edu' || sec === 'other') return;
    if (!sec && i > 5 && (bullet(l) || (l && l.length < 80 && family(l)))) loose = true;
    if ((/\b(universit\w+|college|high school|bachelor|diploma|degree)\b/i.test(l) || (degreesOf(l).length && !has(SPAN, dated(l)))) && !work) { edu.push(l); return; }
    const t = dated(l), dot = bullet(l); let rest = t; if (dot && plainDates && (/^\W*(?:\w+ed|led|ran|grew|kept|built|made|won|took|drove|held|wrote|taught|sold|oversaw|met|did|set|cut|gave|brought|began|left|got|saw|put|shift|volunteer\w*|budgets?|reports?|sales|projects?|goals?|awards?)\b/i.test(l) || !/[|,(:–-]\s*(?:[a-z]{3,9}\.? |\d{1,2}[/.])?(?:19|20)\d\d\s*(?:[–—-]|to)/i.test(l)) || dot && plainDates && !/(?:(?:19|20)\d\d|present|current|now|today)\s*\)?$/i.test(l)) return;      // a duty ("led the 2015-2019 project"), not a job
    for (const m of t.matchAll(SPAN)) {
      const tail_ = t.slice(m.index + m[0].length), front = t.slice(0, m.index); if (!/^[\s)\].,|*]*(?:$|[|(,]|- ?[A-Z(])/.test(tail_) && !/^[\W\d]*(?:from |since |dates?:? )?$/i.test(front) && (dot || t.length > 110 || /^\s+(?:[a-z]|and\b)/.test(tail_))) { if (!dot) partial = true; rest = rest.replace(m[0], ' '); continue; }      // in the middle of a sentence: nobody can say what it is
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
  let years = jobs.length ? sum(jobs) : null; if (claim.length && (years === null || Math.max(...claim) > years)) years = years === null ? Math.max(...claim) : Math.min(Math.max(...claim), years + 5); if (!jobs.length && claim.length && !/\d\+? ?(?:years?|yrs?)(?: of)?(?: \w+){0,3} experience\b/i.test(low)) partial = true;      // "roofing 12 years, before that 2 years of ...": at least that much
  if (years === null && !partial && (said0 || (school && !work && !loose && low.length > 200 && /\b(graduat\w+|student|seeking|entry[- ]level)\b/i.test(low)))) years = 0;
  // the highest degree that is finished; one that is not is kept apart, and a school whose degree cannot be read makes the answer "not known"
  let degree = null, started = null, unread = false; const studied = new Set(), places = school || edu.length ? edu : lines.filter((l) => /\b(degree|diploma|ged|graduat\w+|universit\w+|college)\b/i.test(l) || degreesOf(l).length), ahead = (t) => { for (const m of t.matchAll(/(?:\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? |\b(\d{1,2})\/)?\b(20\d\d)\b/gi)) { const k = +m[3] * 12 + (m[1] ? MON.split('|').indexOf(m[1].toLowerCase()) : m[2] ? +m[2] - 1 : m[3] > now.getFullYear() ? 5 : 0); if (k > nowAt) return k - nowAt; } return 0; };
  const took = places.map((l) => degreesOf(dated(l)));
  const look = (l, i, list) => took_(l, i, list).forEach((x, k, all) => {
    const next = list === places && k === all.length - 1 && places[i + 1] && places[i + 1].length < 60 && !took[i + 1].length ? places[i + 1] : '', text = x.text + ' ' + next, open = OPEN.test(text), left = ahead(text);
    if (open || left || (x.d === 1 && OPEN.test(l))) { if (x.d > 1 && (!started || x.d > started.d)) started = { d: x.d, left: left || 99 }; } else { if (x.d > (degree || 0)) degree = x.d; if (x.d > 1) fieldsIn(text).forEach((f) => studied.add(f)); }
  });
  const took_ = (l, i, list) => (list === places ? took[i] : degreesOf(l)); places.forEach(look); top.forEach(look);
  places.forEach((l, i) => { const w = /^[-•*\s]*([A-Z][A-Za-z.]{1,6})(?=,| in | - | ?\||\s*\()/.exec(l); if (w && (w[1].match(/[A-Z]/g) || []).length > 1 && !/^(?:GED|HS|GPA|H\.S\.?|USA|G\.E\.D\.?|HSE|HSED)$/.test(w[1]) && !(took[i] || []).length) unread = true;      // an unknown short form in front of the line: perhaps a degree
    if (SCHOOL.test(l) && !/high school/i.test(l) && ![i - 2, i - 1, i, i + 1, i + 2].some((k) => took[k] && took[k].some((x) => x.d > 1))) { if (OPEN.test(l)) started ||= { d: 0, left: 99 }; else unread = true; } });
  if (!started && places.some((l) => /\bsome college\b/i.test(l))) started = { d: 0, left: 99 };
  // papers: only what the line plainly says this person holds now
  const lic = new Set(), half = new Set(), doubt = new Set(); let clear = false, clearHalf = false;
  const gone = (t) => { const m = /\b(?:exp(?:ires?|ired|iration|iry|\.)?|valid (?:through|until|thru|to)|through|until|renew by)\b[^\d\n]{0,16}(?:(\d{1,2})[/.-](?:\d{1,2}[/.-])?)?((?:19|20)\d\d)\b/i.exec(t); return !!m && +m[2] * 12 + (m[1] ? Math.min(12, +m[1]) - 1 : 11) < nowAt; };
  const state = (c, at, len) => { const pre = c.slice(0, at), post = c.slice(at + len); if (/^pta$/i.test(c.slice(at, at + len)) && /^\W*(?:secretary|treasurer|president|vice|member|board|parent|volunteer|chair|room|mom|dad)/i.test(post)) return 'other'; if (NONE.test(pre.slice(-34)) || /^[\s:,\w-]{0,24}\b(?:none|no|n\/a|never|not (?:held|current|active))\b/i.test(post)) return 'no'; if (/\b(?:is|are|belongs to|was) (?:my|his|her|their|our|the) (?:boss|bosses|company|employer|owner|cousin|brother|friend)|\bnot mine\b/i.test(post)) return 'other'; if (OTHERS.test(pre)) return 'other'; return SHAKY.test(c.replace(/\bstudent (?:loans?|services|affairs)\b/gi, '')) || OPEN.test(c) || gone(dated(c)) ? 'shaky' : 'ok'; };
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
const DEGREE = ['', 'a high school diploma', 'an associate degree', "a bachelor's degree", "a master's degree", 'a doctorate'];

/** Years in this kind of work: { sure: jobs that clearly are, maybe: with the ones nobody can tell, most: the same if dates are read as long as they can be }. null when the resume shows no years. */
function yearsFor(p, job) {
  if (p.years === null || !p.jobs.length) return p.years === null ? null : { sure: 0, maybe: p.years, most: p.years };
  const fam = job.family || family(job.title), g = GROUP[fam], w = words(job.title), same = (j) => { const hit = [...j.words].some((x) => w.has(x)); return j.fam && fam ? j.fam === fam || !!(g && GROUP[j.fam] === g) || hit : hit || null; };      // not the same only when both kinds are known
  const is = p.jobs.map(same), yes = p.jobs.filter((_, i) => is[i]), may = p.jobs.filter((_, i) => is[i] !== false), all = may.length === p.jobs.length;
  return { sure: yes.length === p.jobs.length ? p.years : p.sum(yes), maybe: all ? p.years : p.sum(may), most: Math.max(all ? p.years : 0, p.sum(may, true)) };
}
/** The job's own words stand in the resume, though not in its job titles: then only the person knows what counts. */
const alike = (p, job) => { const w = [...words(job.title)]; return (w.length > 0 && w.every((x) => p.bag.has(x))) || ((job.family || family(job.title)) === 'customer-service' && ['customer', 'guest', 'client', 'complaint', 'patient'].some((x) => p.bag.has(x))); };
/** How near the person's own jobs are to this one, 0-1: the part of the match a short posting cannot tell. */
function kin(p, job) {
  const fam = job.family || family(job.title), g = GROUP[fam], w = words(job.title), seen = p.jobs.length ? p.jobs : [{ about: p.title, fam: family(p.title) }]; let best = .3;
  for (const j of seen) { const mine = j.words || words(j.about), hit = [...w].filter((x) => mine.has(x)).length; best = Math.max(best, fam && j.fam === fam ? .85 : hit && hit >= w.size / 2 ? .85 : fam && g && GROUP[j.fam] === g ? .6 : hit ? .55 : 0); }
  return best;
}

const say = (y) => (y < 1 ? Math.max(1, Math.round(y * 12)) + (y < .13 ? ' month' : ' months') : Math.round(y * 2) / 2 + (y < 1.25 ? '+ year' : '+ years')) + ' of experience';
/** "a master's degree, or a bachelor's degree and 5+ years of experience" */
const waysText = (opt0) => { const opt = opt0.slice().sort((a, b) => a[1] - b[1] || a[0] - b[0]); const one = ([y, d]) => [d && DEGREE[d], y && say(y)].filter(Boolean).join(' and '), l = [...new Set(opt.map(one))], t = `From the posting: ${l.join(', or ')}.`; return t.length < 100 ? t : `From the posting: ${l[0]}, or another way in.`; };
export const isPaper = (label, lic) => (lic || []).some((l) => l.split('|').some((x) => LIC_OF[x]?.[3].test(label)));
/** The hard facts of one job for one person. count: { part, whole } the weighed skills and papers of the match (core.mjs, result).
 *  facts: what was asked and how it stands (have | near | miss), one line each: "a diploma or a GED" is one, not two. */
export function judge(job, count, p) {
  const raw_ = job.hard && typeof job.hard === 'object' ? job.hard : {}, h = { ...raw_, opt: Array.isArray(raw_.opt) ? raw_.opt.filter((o) => Array.isArray(o) && o.every((x) => typeof x === 'number' && x >= 0) && o[1] < 6) : [], lic: Array.isArray(raw_.lic) ? raw_.lic.filter((x) => typeof x === 'string') : [], fld: Array.isArray(raw_.fld) ? raw_.fld.filter((x) => FIELD.some((f) => f[0] === x)) : [], lvl: Math.max(+raw_.lvl || 0, raw_.sr ? 3 : 0) }; if (!h.opt.length) h.opt = null; if (!h.fld.length) h.fld = null;      // one odd row must not break a list
  // Every text speaks of the POSTING only, never of the person: a resume we read wrongly must not put a false sentence on the screen.
  // hard: a miss both sides state plainly, it caps the number. mild: a miss that is less clear, it lowers the number a little (never under 40). unsure: cannot be told; limit keeps the number down where a lot is asked.
  let lack = '', lent = '';      // the license the posting plainly asks for and the resume does not name
  const gaps = [], unsure = [], facts = [], at = yearsFor(p, job), skill = (+count.whole || 0) >= 3 && count.part / count.whole >= .6; let limit = 100;
  if (h.opt) {
    const best = h.opt.map(([y, d]) => {
      const o = { c: 1, lim: 100, gaps: [], unsure: [], facts: [] }, least = (x) => { o.lim = Math.min(o.lim, x); }, or = h.loose ? ', or another way in' : '';
      const hard = (kind, cap, text, label) => { o.c *= cap / 100; o.gaps.push({ kind, text, cap }); o.facts.push(['miss', label]); }, mild = (kind, down, text, label) => { o.c *= down; o.gaps.push({ kind, text, down }); o.facts.push(['miss', label]); }, open = (text, label) => { o.unsure.push(text); o.facts.push(['near', label]); };
      if (y) {
        const label = h.loose ? 'work experience' : say(y), text = `From the posting: ${label}${or}.`, sure = !at ? 0 : h.kind ? at.sure : p.years, maybe = !at ? 0 : h.kind ? at.maybe : p.years, most = !at ? 0 : h.kind ? at.most : Math.max(p.years, p.jobs.length ? p.sum(p.jobs, true) : 0), near = (have) => have >= y - Math.max(.5, y * .2);
        if (at && near(sure)) o.facts.push([sure + .05 < y ? 'near' : 'have', label]);      // close enough for the number, but the list says only what is there
        else if (h.loose) open(text, label);
        else if (!at || p.partial) { if (y >= 5) least(sure / y >= .6 ? 75 : 45); else if (y >= 3) least(65); open(text, label); }                        // dates we could not read
        else if (near(most)) { if (y >= 5 && !near(maybe)) least(75); else if (y >= 5) least(skill || alike(p, job) ? 75 : 45); else if (y >= 3) least(75); open(text, label); }       // enough years, and nobody can tell if they were in this work
        else if (y >= 5 && most < y * .6 && !(p.years >= y * .8 && alike(p, job))) { const miss = y - maybe, all = near(p.years); hard('years', all ? 45 : maybe / y >= .4 ? 38 : miss <= 5 ? 30 : miss <= 8 ? 20 : 12, text, label); }
        else mild('years', y >= 3 || most < y / 2 ? .75 : .85, text, label);
      }
      if (d) {
        const free = h.loose || h.free, or = free ? ', or another way in' : '';      // free: only the degree has another way in, the years stand
        const label = free && d > 1 ? 'a degree' : DEGREE[d], text = `From the posting: ${label}${h.eq && !free ? ' or matching experience' : ''}${or}.`, have = p.degree ?? 0, stands = h.eq && p.years !== null && p.years >= (d - Math.max(have, 1)) * 2;      // experience may stand in for it
        if (have >= d) {
          const f = d > 1 && h.fld && p.studied.length ? h.fld : null, same = f && f.some((x) => p.studied.includes(x)), close = f && !same && f.some((x) => (NEAR_FIELD[x] || []).some((z) => p.studied.includes(z)));      // a higher degree covers a lower one; the field: the same or a near one is fine
          if (!f || same || (close && h.rel)) o.facts.push(['have', label]); else { const of = `From the posting: a degree in ${typeof h.of === 'string' ? h.of + (h.rel ? ' or a related field' : '') : 'a certain field'}.`; if (h.rel || close || kin(p, job) >= .55) open(of, label); else mild('degree', .8, of, label); }
        } else if (d === 1) { if (p.degree === null) { /* nothing said about school: nothing to say */ } }
        else if (free || stands || (p.started && p.started.d >= d)) open(text, label);
        else if (p.unread || p.degree === null) { if (d > 2) least(d > 4 ? 45 : d > 3 ? 60 : 75); open(text, label); }
        else if (d >= 4 && !h.eq) hard('degree', d === 5 ? (have === 4 ? 40 : have === 3 ? 25 : 10) : have === 3 ? 40 : 18, text, label);
        else mild('degree', d >= 4 ? .7 : d === 3 && have === 1 && !h.eq ? .7 : .8, text, label);
      }
      return o;
    }).sort((a, b) => b.c * b.lim - a.c * a.lim || a.gaps.length - b.gaps.length || a.unsure.length - b.unsure.length)[0];
    if (h.opt.length > 1) { const t = h.loose ? 'From the posting: experience or a degree, or another way in.' : waysText(h.opt); best.gaps = best.gaps.sort((a, b) => (a.cap || 101) - (b.cap || 101)).map((g, i) => ({ ...g, text: i ? '' : t })); best.unsure = best.gaps.length || !best.unsure.length ? [] : [t]; }      // every way in is named, once
    limit = best.lim; gaps.push(...best.gaps); unsure.push(...best.unsure); facts.push(...best.facts);
  }
  for (const l of h.lic) {      // a license that stands only in the text lowers the number, it does not sink it
    const any = l.split('|').filter((x) => LIC_OF[x]), has = (x, s = p.lic) => s.has(x) || [...s].some((m) => (COVERS[m] || []).includes(x)); if (!any.length) continue; const name = any.map((x) => LIC_OF[x][1]).join(' or '), text = `From the posting: ${name}.`;
    if (any.some((x) => has(x))) { facts.push(['have', name]); if (!lent && p.told && !any.some((x) => has(x, p.before)) && any.some((x) => has(x, p.told))) lent = name; } else if (any.some((x) => has(x, p.half))) { unsure.push(text); facts.push(['near', name]); } else { gaps.push({ kind: 'license', text, ...(Array.isArray(h.text) && h.text.includes(l) ? { down: .65 } : { cap: Math.max(...any.map((x) => LIC_OF[x][2])) }) }); facts.push(['miss', name]); if (!lack && !(Array.isArray(h.text) && h.text.includes(l))) lack = name; }
  }
  if (h.clear) { const name = 'an active security clearance', text = `From the posting: ${name}.`; if (p.clear) facts.push(['have', name]); else if (p.clear === null) { unsure.push(text); facts.push(['near', name]); } else { gaps.push({ kind: 'clearance', text, cap: 25 }); facts.push(['miss', name]); } }
  // the level in the title: a senior title for a clear beginner is a plain miss, the rest is mild
  const own = Math.max(p.rung, p.level >= 3 ? 4 : p.level === 2 ? 3 : 0), need = RUNG_YEARS[Math.min(5, h.lvl)];
  if (h.lvl > 1 && own < h.lvl && !gaps.some((g) => g.kind === 'years') && (!at || at.sure < need * .8)) {
    const text = h.lvl > 2 ? (raw_.sr ? 'From the posting: a senior role.' : 'From the posting: a senior level title.') : 'From the posting: a second level title.';
    if (!at || p.partial) { if (h.lvl > 2) { limit = Math.min(limit, 60); unsure.push(text); } }
    else if (h.lvl > 2 && at.most < 2 && !(h.opt || []).some((o) => o[0] && o[0] < 3)) gaps.push({ kind: 'level', text, cap: 35 });
    else if (at.most < need * .8) gaps.push({ kind: 'level', text, down: h.lvl > 2 ? .75 : .85 });
  }
  // five more points: how near the person's own jobs are (3), and how near the title is to the one they look for (2, job.want). So a posting with few details lands in the middle, not at the bottom and not at the top
  const w = { have: 1, near: .5, miss: 0 }, part = (+count.part || 0) + facts.reduce((s, f) => s + w[f[0]], 0), whole = (+count.whole || 0) + facts.length; let raw = 100 * (part + 3 * kin(p, job) + 2 * (job.want ?? .8)) / (whole + 5); if (whole < 3) raw = Math.min(raw, whole ? 50 + 22 * part / whole : 62);      // little was asked: little is known
  raw = Math.min(raw, limit); const down = gaps.reduce((x, g) => x * (g.down || 1), 1); if (down < 1) raw = Math.max(Math.min(raw, 40), raw * down);
  const plain = gaps.filter((g) => g.cap).sort((a, b) => a.cap - b.cap); let cap = 100; plain.forEach((g, i) => { cap = i ? cap * (.5 + g.cap / 200) : g.cap; });
  const over = !gaps.length && p.years !== null && p.years >= 10 && (p.level ?? 1) >= 2 && (levelOf(job.title) ?? 1) <= 1 && !(h.opt || []).some((o) => o[0] >= 3);
  return { pct: Math.max(1, Math.min(99, Math.round(plain.length ? Math.min(raw, cap * (.6 + .4 * raw / 100)) : raw * (over ? .9 : 1)))), gaps: plain.concat(gaps.filter((g) => !g.cap)).filter((g) => g.text).map(({ kind, text }) => ({ kind, text })), unsure, over, low: plain.length > 0 || limit <= 50, lack: lack || undefined, lent: lent || undefined, facts };
}
/** What they told us they have (core.mjs, said): the licenses in it, as if they stood on the resume. */
export const licIn = (said) => LIC.filter((l) => said.some((t) => t.toLowerCase() === l[1].toLowerCase().replace(/^an? /, '') || l[3].test(t))).map((l) => l[0]);
