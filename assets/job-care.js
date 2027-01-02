/* assets/job-care.js (01-01): two plain questions about a job, before a resume goes there. Nothing here asks a server, sends or keeps anything.
 *   ATSJobCare.signs({ title, company, pay_min, pay_max, pay_unit, url, text }) -> [{ id, say }]   what honest employers do not do: money, bank or ID by message, only a chat app, a free mail address for a big company, a wrong web address, pay far out of range
 *   ATSJobCare.worksAt(resumeText, company) -> the employer's name as the resume has it, when the newest job that runs to today is there, or ''
 * One file for the page, the job server and the apply server. apply-runner/src/job-care.js is the same file letter for letter (its test compares the mark below), so all three always say the same.
 * Rather one sign too few: a small honest employer that looks like a scam loses people, and the person still sees everything before a press of their own. No word of the posting is ever shown. */
(function (root) {
  'use strict';
  var flat = function (t) { return String(t || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['\u2019`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); };
  // "Amazon.com, Inc." and "Amazon" are one company; so are "The Home Depot" and "Home Depot", "Wal-Mart" and "Walmart"
  var firm = function (t) { var a = flat(t).replace(/ (com|net|org)\b/g, ''); return a.replace(/( (and )?(inc|incorporated|llc|llp|lp|ltd|limited|corp|corporation|co|company|companies|plc|gmbh|holdings|stores|usa|us))+$/, '').replace(/^the /, '') || a; };
  var tight = function (t) { return firm(t).replace(/ /g, ''); };

  // ---------------------------------------------------------------- one company under several names
  var FAMILY = ['walmart|sams club|walmart supercenter', 'amazon|whole foods|whole foods market|amazon web services|aws|zappos', 'tjx|tj maxx|marshalls|homegoods|homesense|sierra trading post', 'kroger|fred meyer|ralphs|king soopers|harris teeter|frys food|smiths food and drug|qfc', 'albertsons|safeway|vons|jewel osco|acme markets|tom thumb|randalls|shaws', 'yum|yum brands|taco bell|kfc|pizza hut', 'darden|darden restaurants|olive garden|longhorn steakhouse|cheddars|cheddars scratch kitchen|yard house',
    'inspire brands|arbys|buffalo wild wings|sonic drive in|jimmy johns|dunkin|dunkin donuts|baskin robbins', 'gap|gap inc|old navy|banana republic|athleta', 'alphabet|google|youtube|waymo', 'meta|meta platforms|facebook|instagram', 'cvs|cvs health|cvs pharmacy|aetna', 'unitedhealth|unitedhealth group|unitedhealthcare|united healthcare|optum', 'ahold delhaize|food lion|giant food|stop and shop|hannaford', 'dollar tree|family dollar', 'macys|bloomingdales|bluemercury', 'nordstrom|nordstrom rack', 'jpmorgan|jpmorgan chase|jp morgan|jp morgan chase|chase|chase bank', 'bank of america|merrill|merrill lynch',
    'ups|united parcel service', 'pwc|pricewaterhousecoopers', 'ey|ernst and young', 'walgreens|walgreens boots alliance|duane reade', 'restaurant brands international|burger king|popeyes|tim hortons|firehouse subs', 'marriott|marriott international|ritz carlton|sheraton|westin|courtyard by marriott', 'hilton|hilton worldwide|hampton inn|doubletree|embassy suites', 'usps|united states postal service|us postal service', 'hca|hca healthcare', 'target|target stores', 'lowes|lowes home improvement', 'ross|ross stores|ross dress for less|dds discounts', 'bath and body works|victorias secret', 'signet|signet jewelers|kay jewelers|zales|jared'].map(function (l) { return l.split('|').map(function (n) { return n.replace(/ /g, ''); }); });
  function family(t) { for (var i = 0; i < FAMILY.length; i++) if (FAMILY[i].indexOf(t) >= 0) return i; return -1; }
  // a first word that many companies share says nothing by itself: "United" is not "United Airlines"
  var COMMON = /^(united|american|america|national|first|general|home|new|north|south|east|west|northern|southern|eastern|western|central|city|state|county|university|college|school|best|good|great|advanced|global|premier|international|community|family|health|healthcare|care|medical|hospital|bank|capital|pacific|atlantic|global|royal|saint|st|san|los|las|el|la|le|de|mount|mt|fort|ft|green|blue|red|golden|silver|star|sun|smart|total|universal|allied|associated|alliance|professional|quality|superior|summit|public|us|usa|data|tech|technology|digital|creative|modern|marketing|sales|retail|store|restaurant|hotel|construction|security|staffing|services|solutions|group|team|dollar|food|foods|guest|customer|service|freelance|self|independent|various|remote)$/;
  var WORK = /\b(managers?|supervisors?|leads?|leaders?|directors?|associates?|assistants?|clerks?|cashiers?|drivers?|nurses?|rn|lpn|cna|technicians?|engineers?|developers?|analysts?|specialists?|coordinators?|representatives?|reps?|consultants?|teachers?|cooks?|servers?|baristas?|sales|administrators?|officers?|owners?|founders?|interns?|accountants?|designers?|workers?|operators?|agents?|advisors?|trainers?|stylists?|therapists?|pharmacists?|foreman|handlers?|members?)\b/;
  function sameFirm(mine, theirs) {
    var a = firm(mine), b = firm(theirs), x = a.replace(/ /g, ''), y = b.replace(/ /g, ''); if (x.length < 2 || y.length < 2) return false;
    if (x === y) return true; var f = family(x); if (f >= 0 && f === family(y)) return true;
    var short = a.split(' ').length <= b.split(' ').length ? a : b, long = short === a ? b : a, s = short.split(' '); if (long.indexOf(short + ' ') !== 0) return false;      // "Walmart" and "Walmart Distribution Center", "Kaiser Permanente" and "Kaiser Permanente Northwest"
    return !(s.length === 1 && (COMMON.test(s[0]) || s[0].length < 4)) && !s.every(function (w) { return COMMON.test(w); }) && !WORK.test(short);
  }
  function oneOf(mine, company) {      // the company as posted may hold two names: "Smith Foods LLC dba Taco Bell", "Optum (UnitedHealth Group)"
    return String(company || '').split(/[()|\/]|\b(?:d\.?\/?b\.?\/?a\.?|doing business as|formerly|a division of|part of|powered by)\b/i).map(function (p) { return p.trim(); }).concat(company).some(function (p) { return p && sameFirm(mine, p); });
  }

  // ---------------------------------------------------------------- where they work now
  var NOW = /(?:[-\u2013\u2014\u2192]|\bto\b|\buntil\b|\btill\b|\bthrough\b)\s*(?:the )?(?:present|current(?:ly)?|now|today|ongoing|date)\b|\b(?:since|from) (?:\w+ )?(?:19|20)\d\d\s*$|\((?:present|current)\)|\bcurrent (?:job|position|role)\b/i;
  var RANGE = /\b(?:19|20)\d\d\b|\b\d{1,2}\/\d{2,4}\b/, PART = /^(?:[a-z&]+ ){0,3}(summary|profile|objective|experience|history|skills|education|employment|certifications?|licenses?|projects?|volunteer(?:ing)?|awards?|references|languages|interests|activities|training|courses|publications|memberships?)$/i, NOT_WORK = /education|project|volunteer|award|certif|licen|training|course|member|activit|publication|interest/i;
  var STATE = '(?:A[LKZR]|C[AOT]|D[EC]|FL|GA|HI|I[DLNA]|K[SY]|LA|M[EDAINSOT]|N[EVHJMYCD]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[TA]|W[AVIY]|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New (?:Hampshire|Jersey|Mexico|York)|(?:North|South) (?:Carolina|Dakota)|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|Tennessee|Texas|Utah|Vermont|(?:West )?Virginia|Washington|Wisconsin|Wyoming)';
  var PLACE = new RegExp('(?:^|[,|\\u2022\\u00b7(]|\\s[-\\u2013\\u2014]\\s|\\s{2,}|\\bin )\\s*[\\p{Lu}][\\p{L}.\' -]{1,30},\\s*' + STATE + '(?![\\p{L}])(?:\\s*\\d{5})?', 'gu');
  // the lines that stand over the newest job that is not over: the line with "Present" and its neighbours, never a line of what they did there
  function current(text) {
    var lines = String(text || '').slice(0, 60000).split(/\r?\n/).map(function (l) { return l.replace(/\*\*|__/g, '').replace(/^\s*#+\s*/, '').replace(/[ \t]+$/, ''); }), part = '', out = [];
    var plain = function (l) { return l !== undefined && l.trim() && l.length <= 160 && !/^\s*(?:[-*\u2022\u25cf\u25aa\u2013o]\s|\d+[.)]\s)/.test(l) && !PART.test(l.replace(/[:\s]+$/, '').trim()) && !/[.!;]\s*$/.test(l.replace(/\b(?:inc|co|corp|ltd|llc|st)\.\s*$/i, '')); };
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i].trim(); if (PART.test(l.replace(/[:\s]+$/, ''))) { part = l; continue; } if (NOT_WORK.test(part) && !/experience|employment|work/i.test(part) || !NOW.test(l) || l.length > 200 || /^\s*(?:[*\u2022\u25cf\u25aa]\s)/.test(lines[i]) && !RANGE.test(l)) continue;
      var head = [l], k, n; for (k = i - 1, n = 0; k >= 0 && n < 2; k--) { if (!lines[k].trim()) { if (n || i - k > 1) break; continue; } if (!plain(lines[k]) || RANGE.test(lines[k])) break; head.unshift(lines[k].trim()); n++; }
      for (k = i + 1, n = 0; k < lines.length && n < 2; k++) { if (!lines[k].trim()) { if (n || k - i > 1) break; continue; } if (!plain(lines[k]) || RANGE.test(lines[k])) break; head.push(lines[k].trim()); n++; }
      out.push(head);
    }
    return out;
  }
  function pieces(head) {
    var all = []; head.forEach(function (l) { l.replace(PLACE, ' | ').split(/\s*[|\u2022\u00b7\t;()]\s*|\s{2,}|\s+[-\u2013\u2014]\s+|\s*[\u2013\u2014]\s*|,\s+|\s+@\s*|\s+at\s+|\s*\/\s+/).forEach(function (p) { p = p.replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.? ?(?:'?\d{2,4})?\b|\b(?:19|20)\d\d\b|\b\d{1,2}\/\d{2,4}\b|\b(?:present|current|now|today|ongoing|to|since|until)\b/gi, ' ').replace(/^[\s:,-]+|[\s:,-]+$/g, '').replace(/\s+/g, ' '); if (p.length > 1 && p.length < 80 && /\p{Lu}|^\p{N}/u.test(p)) all.push(p); }); all.push(l.replace(/,.*$/, '').trim()); });
    return all;
  }
  function worksAt(text, company) {
    if (!flat(company)) return ''; var heads = current(text);
    for (var i = 0; i < heads.length; i++) { var p = pieces(heads[i]); for (var k = 0; k < p.length; k++) if (oneOf(p[k], company)) return p[k]; }
    return '';
  }

  // ---------------------------------------------------------------- the signs of a fake job
  // A sentence that warns of it, or says that they do not do it, is the opposite of a sign. So are the two sentences around a warning
  var WARN = /scam|fraud|phish|imperson|legitimate|suspicious|beware|be aware|caution|be cautious|protect yourself/i, NOT = /\b(?:never|not|no|nor|none|without|don['\u2019]?t|doesn['\u2019]?t|won['\u2019]?t|free of charge|reimburse\w*|we (?:pay|cover)|company[- ]paid|paid by (?:the )?(?:company|us)|covers?|covered)\b/i;
  var FEE = /\b(?:you|applicants?|candidates?)\b[^.]{0,60}\b(?:pay|send|submit|deposit|transfer)\b[^.]{0,40}\b(?:application|processing|registration|onboarding|enrollment|starter kit|training|equipment|activation) (?:fee|deposit|cost)s?\b|\b(?:refundable|one[- ]time|upfront|up-front)\b[^.]{0,30}\b(?:application|processing|registration|onboarding|training|equipment|security) (?:fee|deposit|payment)\b|\bpay\b[^.]{0,25}\b(?:fee|deposit)\b[^.]{0,30}\b(?:to (?:apply|start|begin|secure|be hired)|before (?:you start|your first day|hire))\b/i;
  var CASH = /\b(?:buy|purchase|send|get)\b[^.]{0,30}\b(?:itunes|google play|steam|apple|amazon|prepaid|visa) ?gift ?cards?\b[^.]{0,60}\b(?:us|code|codes|photo|picture|reimburse|manager)\b|\b(?:we|the company|hr) (?:will )?(?:mail|send|email|issue)s? (?:you )?a (?:cashier['\u2019]?s )?check\b[^.]{0,80}\b(?:deposit|equipment|office supplies|vendor)\b|\b(?:bitcoin|cryptocurrency|zelle|cash ?app|western union|moneygram)\b[^.]{0,50}\b(?:to (?:us|apply|start)|your (?:account|wallet))\b|\bdeposit\b[^.]{0,20}\bcheck\b[^.]{0,40}\b(?:your (?:own |personal )?(?:bank )?account)\b/i;
  var PAPERS = /\b(?:send|text|e-?mail|message|reply with)\b(?: (?:us|me|over|a|an|the|of|both|sides|front|back|and|clear|copy|photo|picture|scan|image|pictures|photos|copies|in)){0,10} your (?:full |valid |own |personal |government[- ]issued )?(?:bank (?:account|details|information|login|name)|account (?:number|and routing)|routing number|credit card|debit card|online banking|social security (?:number|card)|ssn|passport)\b/i;
  // public offices take a fee for an exam and ask for the number on their own form, and a school takes tuition (looked up in the real list, 01-01)
  var OFFICE = /^(?:state|county|city|town|village|commonwealth) of\b|\b(?:county|city|township|school district|office of education|department of|public schools|university|college)\b/i, SCHOOL = /\btuition|\bcourse\b|\bexam(?:ination)?s?\b|\btax department|\blicens/i;
  var APP = /\b(?:telegram|whats ?app|signal (?:app|messenger)|google hangouts?|hangouts?|wechat|viber|google chat|wire (?:app|messenger)|line app|teleguard|session app|discord)\b/i, ALSO = /\be-?mail|\bphone|\bcall\b|\btext message|\bcustomers?\b|\bclients?\b|\bteam members?\b|\bcolleagues\b/i, REACH = /\b(?:(?:contact|text|message|reach(?: out to)?|add|write(?: to)?|d\.?m\.?|chat with|get in touch with) (?:me|us|our|the (?:hiring|hr|recruit)\w*|hr|hiring|mr|mrs|ms)\b|hit (?:me|us) up|(?:the |your |all |online |job )?interviews? (?:is|are|will|takes?)\b|(?:you will|will) be interviewed|apply)[^.]{0,70}\b(?:on|via|through|by|at|using|over|to)\b[^.]{0,25}$/i;
  var FREE = /[\w.+-]+@(?:gmail|yahoo|ymail|hotmail|outlook|live|aol|icloud|protonmail|proton|mail|gmx|zoho)\.(?:com|me|net)\b/gi;
  // the companies that fake jobs are written for most: nobody there asks for an answer to a free mailbox, and their pages stand on their own address or a known hiring system
  var BIG = 'walmart amazon target costco homedepot lowes kroger cvs cvshealth cvspharmacy walgreens ups fedex starbucks mcdonalds google apple microsoft meta facebook netflix tesla nike disney waltdisney cocacola pepsico pepsi delta deltaairlines americanairlines unitedairlines southwestairlines jpmorganchase bankofamerica wellsfargo citibank citi capitalone americanexpress visa mastercard unitedhealthgroup unitedhealthcare optum cigna humana aetna anthem kaiserpermanente hcahealthcare pfizer johnsonandjohnson merck abbvie elililly att tmobile verizon comcast ibm oracle intel cisco dell hp nvidia salesforce adobe boeing lockheedmartin northropgrumman raytheon generalelectric ge ford generalmotors gm toyota honda usps unitedstatespostalservice marriott hilton bestbuy macys samsclub publix albertsons safeway wholefoods chipotle chickfila deloitte accenture pwc ey kpmg geico statefarm progressive allstate libertymutual'.split(' ');
  var big = function (c) { return BIG.indexOf(tight(c)) >= 0; };
  var LOOSE = /(?:^|\.)(?:forms\.gle|t\.me|telegram\.me|wa\.me|bit\.ly|tinyurl\.com|cutt\.ly|rb\.gy|linktr\.ee|blogspot\.com|wixsite\.com|weebly\.com|sites\.google\.com|docs\.google\.com|typeform\.com|jotform\.com|000webhostapp\.com|pages\.dev|web\.app|herokuapp\.com)$/, ENDS = /\.(?:xyz|top|click|online|site|icu|buzz|live|shop|club|vip|cyou|rest|work|life)$/;
  var SYSTEMS = /(?:^|\.)(?:greenhouse\.io|lever\.co|ashbyhq\.com|myworkdayjobs\.com|myworkdaysite\.com|icims\.com|smartrecruiters\.com|workable\.com|bamboohr\.com|jazz\.co|jazzhr\.com|applytojob\.com|taleo\.net|oraclecloud\.com|successfactors\.(?:com|eu)|jobs2web\.com|ultipro\.com|ukg\.com|adp\.com|paylocity\.com|paycomonline\.net|paycor\.com|dayforcehcm\.com|ceridian\.com|jobvite\.com|phenompeople\.com|brassring\.com|eightfold\.ai|avature\.net|paradox\.ai|careerplug\.com|hireology\.com|recruitee\.com|teamtailor\.com|personio\.(?:com|de)|breezy\.hr|pinpointhq\.com|csod\.com|silkroad\.com|governmentjobs\.com|applicantpro\.com|apploi\.com|rippling(?:-ats)?\.com|gusto\.com|tal\.net|radancy\.(?:com|net)|talentbrew\.com|harri\.com|fountain\.com|snagajob\.com|jobs\.net|dejobs\.org)$/i;
  var EASY = /\b(?:data entry|typists?|package handlers?|mystery shoppers?|personal assistants?|virtual assistants?|administrative assistants?|customer (?:service|support|care) (?:rep\w*|agents?|associates?)|call center|cashiers?|receptionists?|office (?:clerks?|assistants?)|clerks?|order processors?|car wrap|shipping assistants?|payroll assistants?|online assistants?|chat (?:agents?|support))\b/i, HIGH = /\b(?:senior|sr|executive|chief|director|manager|head|lead|attorney|physician|nurse|engineer|sales|commission)\b/i, HOURS = { hour: 2080, day: 260, week: 52, month: 12, year: 1 };
  function signs(job) {
    var j = job || {}, out = [], text = String(j.text || '').slice(0, 60000), say = function (id, words) { if (!out.some(function (x) { return x.id === id; })) out.push({ id: id, say: words }); };
    var office = OFFICE.test(String(j.company)), lines = (text.replace(/<[^>]{1,300}>/g, ' ').replace(/\b(e\.g|i\.e|inc|co|corp|u\.s|no|st)\./gi, '$1').match(/[^.!?\n\r]+(?:\.(?=\S)[^.!?\n\r]+)*[.!?]*/g) || []), warned = lines.map(function (l) { return WARN.test(l); });
    lines.forEach(function (l, i) {
      if (warned[i] || warned[i - 1] || warned[i - 2] || warned[i + 1] || warned[i + 2]) return; var no = NOT.test(l);
      if (!no && (FEE.test(l) && !office && !SCHOOL.test(l) || CASH.test(l))) say('money', 'They ask you for money or to handle a check.');
      if (!no && !office && PAPERS.test(l)) say('papers', 'They ask for your bank or ID details by message.');
      var at = l.search(APP); if (!no && at > 0 && !ALSO.test(l) && REACH.test(l.slice(0, at))) say('chat', 'They want to talk only in a chat app.');
    });
    if (big(j.company)) {
      if (!warned.some(Boolean) && (text.match(FREE) || []).length) say('mail', 'The contact is a free email address. ' + String(j.company).trim() + ' would use its own.');
      var host = ''; try { host = new URL(j.url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { /* no address says nothing */ }
      if (host && !SYSTEMS.test(host) && ENDS.test(host)) say('address', 'The web address is not the one of ' + String(j.company).trim() + '.');
    }
    var h = ''; try { h = new URL(j.url).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { /* none */ } if (h && LOOSE.test(h)) say('address', 'The form is on a free page, not on the company\u2019s own site.');
    var low = typeof j.pay_min === 'number' ? j.pay_min : j.pay_max, year = typeof low === 'number' && HOURS[j.pay_unit] ? low * HOURS[j.pay_unit] : 0;      // a million a year is a wrong unit, not an offer
    if (year >= 120000 && year < 1e6 && EASY.test(String(j.title)) && !HIGH.test(String(j.title))) say('pay', 'The pay is far above what this kind of job pays.');
    return out;
  }
  root.ATSJobCare = { signs: signs, worksAt: worksAt, sameFirm: function (a, b) { return oneOf(a, b) || oneOf(b, a); }, current: current };
})(typeof window !== 'undefined' ? window : globalThis);
