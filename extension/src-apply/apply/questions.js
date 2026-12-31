// Reads one application question and says which saved answer it asks for. Rules only: no server, no AI, nothing leaves the page.
// A question is answered when three things hold: a rule knows its core, every single word in it is a word that rule expects, and no other
// topic matches as well. One unknown word ("except", "in Canada", "as a client") and it is left for the person. An empty field is fine.
//   applyQuestions.answer({ ask, options, many, kind }, saved, { company, country, state, city, here }) ->
//     { do: 'fill', topic, sure: true, pick: [2] or text: 'No', because }   or   { do: 'leave', topic, sure: false, why }
globalThis.applyQuestions = (() => {
  const { CERTS, LANGUAGES, SPANISH } = applyQuestionData;
  const { STATES } = applyPerson;
  const set = (text) => new Set(text.split(/\s+/).filter(Boolean));
  const stateNames = Object.values(STATES).map((name) => name.toLowerCase());
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // ---- the question in one plain form ----
  const plainEnglish = (text) => text.normalize('NFKC').replace(/[\u2018\u2019\u201b`]/g, "'").replace(/[\u201c\u201d"]/g, ' ').replace(/[\u2010-\u2015]/g, '-').replace(/\p{Extended_Pictographic}|\ufe0f|\*/gu, ' ');
  const NOT = /\b(not|no|never|without|unless|except|excluding|other than|cannot|neither|nor|none|false|unable|untrue|decline|nunca|sin|\w+n't)\b/;
  // A line that only announces something asks nothing: "(Proof of eligibility will be required upon hire)", "Message and data rates may apply". It goes when it
  // stands in brackets or after the question, holds no question itself, and gives no instruction that changes the answer
  const ANNOUNCES = /\b(?:will|may|must|shall) (?:also )?be (?:\w+ )?(?:required|verified|requested|asked|provided|completed)\b|^(?:this is |it is )?preferred,? but not required\b|^(?:please note that )?relocation assistance is not provided$|^if not,? hiring may be subject to\b|^(?:immediate )?family members? (?:may )?include:?\s|^please list a dollar amount$|^(?:dollar amount(?: or range)?|in us dollars)$|\b(?:required|requested|asked) to (?:provide|submit|show|present|complete)\b|^required for (?:the|this)\b|^(?:please )?(?:select|answer|answer with|choose) ["']?yes["']? or ["']?no["']?$|^please select(?: one)?$|^applicants must be\b|\bdata rates\b|^message frequency\b|^required$/i;
  const INSTRUCTS = /\b(?:enter|type|answer (?:no|yes|n\/a)|select (?:no|yes)|if you (?:are|do|have|did|need|require)|excluding|except|including|does not (?:include|count)|citizens?|only (?:if|when))\b/i;
  const announces = (text) => { const line = text.trim().replace(/^\(|\)$/g, '').replace(/[.\s]+$/, ''); return !/\?/.test(line) && ANNOUNCES.test(line) && !INSTRUCTS.test(line); };
  function notices(raw) {
    const text = String(raw || '').replace(/^\s*\d{1,2}\s?[.)]\s+(?=[A-Z])/, '').replace(/\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g, (all, inside) => announces(inside) ? ' ' : all);
    const end = text.indexOf('?');
    if (end < 0) return text;
    const kept = text.slice(end + 1).split(/(?<=[.!?])\s+|\n+/).filter((line) => line.trim() && !announces(line));
    return text.slice(0, end + 1) + (kept.length ? ' ' + kept.join(' ') : '');
  }
  function tidy(raw, company) {
    let text = plainEnglish(notices(String(raw ?? '').replace(/^\s*[*\u2731]\s*|\s*[*\u2731]\s*$/g, '')));   // the star of a required question, in both forms
    for (const name of [company].flat().filter((each) => each && each.length > 1)) text = text.replace(new RegExp(`(?<![\\w])${escape(plainEnglish(name))}(?:,? (?:inc|llc|ltd|corp)\\.?)?(?:'s)?(?![\\w])`, 'gi'), ' @co ');
    const shouting = text.replace(/ @co /g, ' ') === text.replace(/ @co /g, ' ').toUpperCase();
    text = text.replace(/\bunited states(?: of america)?\b/gi, ' USA ').replace(/\b(?:U\.\s?S\.\s?A\.?|USA)(?![\w])/gi, ' USA ');
    text = shouting ? text.replace(/\b(IN|WITHIN) (THE )?U\.?S\b\.?|\bU\.?S\.? (?=CITIZEN|PERSON)/g, ' $1 USA ') : text.replace(/\bU\.\s?S\.?(?![\w])|\bUS\b/g, ' USA ');
    text = text.replace(/\((?:the )?(?:select|choose|check|mark|pick|tick|please (?:select|choose|check)|required|optional|yes ?\/ ?n|y\/n|one only|circle|requirement (?:to|from))[^)]*\)/gi, ' ');
    // examples change nothing, as long as they hold no "not" or "without"
    const example = /^\s*(?:e\.? ?g\b|for example|i\.? ?e\b|ex\b|such as|including|this includes|for instance)/i;
    const matters = (inside) => NOT.test(inside.toLowerCase()) || /non-? ?(compet|solicit)/i.test(inside);
    text = text.replace(/\(([^)]*)\)/g, (all, inside) => example.test(inside) && !matters(inside) && !/^\s*i\.? ?e/i.test(inside) ? ' ' : ` ${inside} `);
    text = text.replace(/,?\s*(?:e\.g\.|for example,?|such as)\s([^?]*)(\?|$)/gi, (all, inside, end) => matters(inside) || /\b(are|do|have|will) you\b/i.test(inside) ? all : end);
    text = text.replace(/\(?\b(yes ?\/ ?no)\b\)?:?\s*$/i, ' ').replace(/\s+/g, ' ').trim();
    const names = new Set(shouting ? [] : (text.match(/(?<=[\w,;/] )[A-Z][\w'.-]*/g) || []).map((word) => word.toLowerCase().replace(/[.']+$/, '')));   // capital letters inside a sentence: a place, a brand
    let low = text.toLowerCase().replace(/authoris/g, 'authoriz').replace(/organis/g, 'organiz').replace(/licence/g, 'license').replace(/on-?\s?site/g, 'onsite').replace(/in[- ]person\b/g, 'inperson').replace(/full[- ]?time/g, 'fulltime').replace(/part[- ]?time/g, 'parttime')
      .replace(/non-? ?compet(e|ition)s?/g, 'noncompete').replace(/non-? ?solicit(ation|ations)?s?\b/g, 'nonsolicit').replace(/back ground/g, 'background').replace(/wi-fi/g, 'wifi').replace(/\bpls\b/g, 'please').replace(/\bw\/o\b/g, 'without').replace(/\bbi-lingual\b/g, 'bilingual').replace(/\bfull or parttime\b/g, 'fulltime or parttime').replace(/\bnon-competition\b/g, 'noncompete').replace(/\breferrerd\b/g, 'referred').replace(/\beighteen(?: \(18\))?/g, '18').replace(/\btwenty-one(?: \(21\))?/g, '21').replace(/\bfully onsite\b/g, 'onsite').replace(/\bfamily of companies\b/g, 'companies')
      .replace(/(?<=\d),(?=\d{3})/g, '').replace(/\byears'/g, 'years').replace(/drivers? license|driver'?s? license/g, 'driverlicense').replace(/followup/g, 'follow up').replace(/\b(you|we|they)'re\b/g, '$1 are').replace(/\bph\.? ?d\b\.?/g, 'phd').replace(/\b(?:are you now|are you currently|are you|do you currently),? or have you,? (?:previously,? |ever,? )*(been,? |worked )/g, (all, verb) => verb === 'worked ' ? 'have you ever worked ' : 'have you ever been ')
      .replace(/\band have you maintained\b/g, 'and maintained').replace(/\bor will you be subject to if hired by @co\b/g, '').replace(/\bdo you have (open availability) and are you able\b/g, 'do you have $1 and able');
    // the same question asked in two halves is one question
    const NOW = '(?:now|currently|presently|today)', LATER = '(?:ever |at any (?:point|time) )?(?:in the (?:near )?future|ever|later)(?: at any (?:point|time))?';
    low = low.replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ')
      .replace(new RegExp(`\\b(do|will|would) you,? ${NOW},?(?: or| and| and/or|/or)?,? ?(?:do|will|would) you,? ?(?:${LATER}),?`, 'g'), '$1 you now or in the future')
      .replace(new RegExp(`\\b(do|will|would) you,? ${NOW},? (?:or|and/or),? in the future,? will you,?`, 'g'), '$1 you now or in the future')
      .replace(/\b(do) you (require|need),? or will you (require|need)( in the future)?,?/g, 'will you now or in the future require');
    // more words, the same question: "If hired, would you ..." asks what "Would you ..." asks. Only for a job offer, never for another "if"
    low = low.replace(/^\s*if (?:you (?:are|were) )?(?:hired|selected|offered(?: (?:this|the|a))?(?: (?:job|position|role))?),? (?=(?:would|will|do|are|can|could) you\b)/, '')
      .replace(/\b(?:consistent|dependable),? (?:and )?reliable\b/g, 'reliable').replace(/\bto and from work everyday\b/g, 'to and from work every day')
      .replace(/(\brelocate) if (?:needed|necessary|required)\b/g, '$1')
      .replace(/^(?:what is your )?dates? (?:you are )?available (?:for|to (?:begin|start)) ?(?:work|employment|this (?:job|position|role))?\s*:?\s*$/, 'what is your earliest start date')
      .replace(/^what is your (?:ideal|availability to) start (?:date )?(?:in (?:this|the) role|a new role|a new (?:job|position)|date)?\s*\??$/, 'what is your earliest start date')
      .replace(/ if (?:you (?:are|were) )?(?:presented with|given|extended|made) (?:a|an|the|this) (?:job )?offer\b/, ' if offered');
    // "in accordance with local law" and "to the best of your knowledge" go with every question, and "if the job requires it" with any question about being able to
    low = low.replace(/,? ?\b(?:in accordance with|as permitted by|consistent with|subject to|in compliance with) (?:any |all |applicable |local |state |federal |and |or )*(?:laws?|regulations?)(?:(?: ?\/ ?| and | or )regulations?)?/g, ' ').replace(/\bto the best of your knowledge\b,?/g, ' ').replace(/\bincluding,? but not limited to\b/g, 'including')
      .replace(/^(can|will|would|are|could)( you\b[^?]*?),? (?:if|when|as) (?:(?:the |this )?(?:job|position|role) (?:requires|needs)(?: it)?|(?:required|needed|necessary)(?: (?:of|by|for) (?:the|this) (?:job|position|role))?)(?=\s*\??\s*$)/, '$1$2').replace(/\s+/g, ' ');
    low = SAME.reduce((text, [pattern, plain]) => text.replace(pattern, plain), low.trim());
    let follow = '';
    low = low.replace(/[?.;,]?\s*(?!^)\(?(?<=\S.*)\bif (?:so|yes|you do|applicable|you answered yes|you have|(?:you were |you are )?referred|(?:an )?employee referral|(?:by )?a referral|referral|someone referred you)\b(.*)$/, (all, rest) => { follow = rest || ' '; return ' ?'; });
    if (/\bif not\b|\bif no\b/.test(follow) && !/\btype no\b|\bn\/a\b/.test(follow)) follow += ' BOTH';
    if (/[?.;]\s+.*\b(are|do|did|have|has|will|would|can|could) you\b/.test(follow)) follow += ' BOTH';   // a new question after "if so, ..."
    return { low: low.trim(), names, follow, raw: String(raw || '').toLowerCase() };
  }
  // Whole questions that ask exactly what another one asks. From the first word to the last, so nothing extra slips through
  const SAME = [
    [/^(?:can|will) you travel ?\??$/, 'are you willing to travel?'],
    [/^(?:what|which) (?:type|kind) of (?:employment|work|position|job) (?:are you (?:seeking|looking for|available for|interested in)|do you (?:desire|want|prefer))\??[ .:]*(?:please )?(?:(?:choose|select|check) all that apply)?[ .:]*$/, 'are you looking for fulltime or parttime work?'],
    [/^are you interested in fulltime,? or parttime work\??$/, 'are you looking for fulltime or parttime work?'],
    [/^for this (?:job|position|role),? you (?:will|must) (?:need to )?be (?:at least )?(\d\d) years (?:of age|old)(?: or older)?[.,;]? do you meet this requirement\??$/, 'are you at least $1 years old?'],
    [/^(?:if (?:you are )?(?:currently |presently )?employed,? )may we contact your (?:current |present )?employer\??$/, 'may we contact your current employer?'],
    [/^(?:all (?:of )?(?:our|these|the) (?:positions|jobs|roles) are|(?:this|the) (?:position|job|role) is) (?:100% )?onsite[.,;]? (?:does (?:that|this) (?:line up with what you(?:'re| are) looking for|work for you)|is (?:that|this) (?:ok|okay|fine)(?: with you)?)\??$/, 'are you able to work onsite?'],
    [/^(?:start date availability|(?:earliest )?available start date|date available (?:for work|to (?:begin|start)(?: work)?)|(?:if offered,? )when would you be able to start)\W*$/, 'what is your earliest start date?'],
    [/^after reading the (?:job )?(?:description|posting)(?: for this (?:role|position|job))?,? (?=what (?:are|is) your\b)/, ''],
    [/^did (?:someone|anyone) refer you(?: to (?:us|@co|this (?:job|position|role|opportunity)|our company))?(?=\s*(?:\?|$|if\b))/, 'were you referred by someone'],
    [/^did an? ((?:current )?@co (?:employee|team member)) refer(?:red)? you\b/, 'were you referred by a $1'],
    [/^(were you referred)(?: to @co)? for (?:possible|potential) employment\b/, '$1'],
    [/\?\s*\?/g, '?'],
    [/^regarding (?:compensation|pay|salary),? how much are you hoping to (?:make|earn)\??$/, 'what is your desired pay?'],
    [/^(?:if (?:you are )?(?:hired|offered (?:the|a|this) (?:job|position)),? )?(?:on )?what date (?:can you|are you (?:available|able) to|could you|would you be (?:available|able) to) (?:start|begin)(?: work| working| work with us)?(?: if (?:you are )?hired)?\??$/, 'what is your earliest start date?'],
    [/^did an? @co employee (?:recommend|suggest) (?:that )?you (?:to )?apply\b/, 'were you referred by a @co employee'],
    [/^were you referred (?:to (?:this|the) (?:role|job|position|opportunity) )?by an? (current )?(?:@co )?associate\b/, 'were you referred by a $1employee'],
    [/^(?:do you have |do you possess )(?:your |a )?(?:valid )?high school diploma ?(?:\/|or) ?(?:its |an )?equivalent\b/, 'do you have a high school diploma or equivalent'],
    [/^if not,? (?=do you have (?:a )?reliable (?:means of |form of )?(?:transportation|transport)\b[^,;.]*$)/, ''],
    [/^i am able to (lift[^?.;]*?) and understand (?:that )?(?:it|this) is a requirement (?:of|for) (?:this|the) (?:role|job|position)\.?$/, 'are you able to $1?']
  ];
  const wordsOf = (low) => low.replace(/[^\p{L}\p{N}@%$'+/-]+/gu, ' ').split(/[\s/]+/).map((word) => word.replace(/^['-]+|['-]+$|'s$/g, '')).filter(Boolean);

  // words that never change what is asked. "not", "without", "except", "if" and every number are missing on purpose
  const PLAIN = set(`a an the of to in on for with at and or by as from any all you your yourself i me my we our ours us it its they is are am be been being was were do does did have has had will would can could may
    please confirm indicate select tell let know whether that this these those there currently presently now today present position role job jobs opportunity opening posting company employer organization @co which what best describe describes following answer question
    able willing comfortable open available hold possess possessing meet requirement requirements also here time basis if-applicable s ? current etc regular regularly applying apply applied candidate candidates applicant applicants hi hello thanks thank note`);

  // ---- options ----
  const plainOption = (text) => tidy(text).low.replace(/[.,:;!?]+/g, ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
  const DECLINE = /\b(prefer|choose|wish|want|rather|like|care|decided?)\b.*\bnot\b|\bdo ?n[o']t (wish|want|care) to\b|\bnot (to )?(answer|say|disclose|specify|share|identify|respond)\b|^decline|\bdecline to\b|^no answer$|prefiero no|prefiro nao|no deseo|undisclosed/;
  const yesNo = (option) => {
    const text = plainOption(option);
    if (DECLINE.test(text)) return 'decline';
    const hit = text.match(/^(yes|y|si|no|n)\b\s*-?\s*(.*)$/);
    if (!hit) return '';
    const says = /^(y|yes|si)$/.test(hit[1]) ? 'yes' : 'no', rest = hit[2];
    if (rest && says === 'yes' && (NOT.test(rest) || /\b(but|only|however|pero|solo)\b/.test(rest))) return 'odd';
    if (rest && says === 'no' && !NOT.test(rest)) return 'odd';   // "No, I need sponsorship": says something else than a plain no
    return says;
  };
  // The one option that says yes or no. Two that could, or one that says something odd, and we don't choose.
  // "Yes, with help", "Yes, up to 25%", "Yes, on a visa": more than the person said. What stands behind the yes or no may only repeat the question
  const SAID = set("yes no y n si not don't dont cannot can't won't haven't wasn't isn't aren't didn't never none true false agree confirm okay ok sure absolutely definitely certainly fully completely without");
  const adds = (option, low) => { const mine = wordsOf(low), root = (word) => word.replace(/\+$/, '').replace(/(?:ing|ed|s|e)$/, ''), roots = new Set(mine.map(root)); return wordsOf(plainOption(option)).some((word) => !PLAIN.has(word) && !SAID.has(word) && !roots.has(root(word))); };
  function pickYesNo(want, options, low) {
    const pick = plainYesNo(want, options);
    return pick && low !== undefined && adds(options[pick[0]], low) ? null : pick;
  }
  function plainYesNo(want, options) {
    const kinds = options.map(yesNo);
    if (kinds.includes('odd')) return null;
    if (kinds.some((kind) => kind === 'yes' || kind === 'no')) {
      const hits = kinds.flatMap((kind, i) => kind === want ? [i] : []);
      return hits.length === 1 ? hits : null;
    }
    // "I consent" and "I do not consent", "I can ..." and "I cannot ..."
    const rest = options.map(plainOption).map((text) => ({ text, not: NOT.test(text) }));
    if (rest.length === 2 && rest[0].not !== rest[1].not && /^i\b/.test(rest[0].text) && /^i\b/.test(rest[1].text)) {
      const bare = (text) => text.replace(/\b(do|am|have|can|will|not|cannot|no|did)\b/g, ' ').replace(/\s+/g, ' ').trim();
      if (bare(rest[0].text) === bare(rest[1].text)) return [rest.findIndex((each) => each.not === (want === 'no'))];
    }
    return null;
  }
  // Every option gets a meaning from `read`. The person's own must be there exactly once.
  function pickMeaning(want, options, read, many) {
    const kinds = options.map((option) => { const text = plainOption(option); return DECLINE.test(text) ? 'decline' : /\b(?:but|however)\b/.test(text) ? '' : read(text); });   // "No, but I had one"
    const wants = [want].flat();
    const out = wants.map((each) => kinds.flatMap((kind, i) => kind === each ? [i] : []));
    if (!out.length || out.some((hits) => hits.length !== 1)) return null;
    return out.length === 1 || many ? out.flat() : null;
  }

  const OPTION = set('yes no y n si true false not never without will do i\'m i am but and it now later future require need meet or older younger unrestricted plan prefer refugee asylee u.s us restriction restrictions');
  // ---- what a rule may return ----
  const say = (value, more) => ({ value, ...more });          // 'yes' or 'no'
  const mean = (want, read, text, more) => ({ want, read, text, ...more });   // one of the options, by meaning
  const leave = (why) => ({ leave: why });
  const ASKED = 'You asked us to ask you every time.';
  const UNSET = (value) => value === undefined || value === null || value === '' || value === 'ask';

  const FUTURE = /\b(future|later|ever|anytime|at (?:any|some) (?:point|time))\b/, NOWISH = /\b(now|currently|presently|today|begin|start)\b/;
  const numbers = (low) => (low.match(/\d+(?:\.\d+)?/g) || []).map(Number);
  const SMALL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const countWords = (low) => low.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b(?=[ -]*(?:\+|or more|years?|days?|weeks?))/g, (word) => SMALL[word]);
  const statesIn = (low) => stateNames.filter((name) => new RegExp(`\\b${name}\\b`).test(low) && !(name === 'virginia' && /west virginia/.test(low)) && !(name === 'washington' && /washington,? d/.test(low)));
  const HERE = /\bcountry\b|\blocation\b|\bwhere\b|\blocations\b/;

  // Which country the work is in. Work permit answers are about the US and nothing else.
  function abroad(q) {
    if (!q.at.country && q.options.some((option) => /\b(country|location|locat\w*|region)\b/i.test(option)) && !/\busa\b/.test(q.low)) return true;
    if (q.at.country && !/^(us|usa|united states)$/i.test(q.at.country)) return !/\busa\b/.test(q.low);
    return HERE.test(q.low) && !/\busa\b/.test(q.low) && !q.at.country;
  }
  const workOption = (text, permit) => {   // one option about permit and sponsorship -> the kinds of person it is true for
    if (permit && /^(yes|no|si)$/.test(text)) return text === 'no' ? 'now' : '';   // a bare No means "needs nothing" under a sponsorship question and "may not work" under a permit question
    const need = /\b(require|need|requires|needs)\b/.test(text), not = /\b(do not|don't|will not|won't|not)\b[^,]*\b(require|need)\b|without/.test(text);
    if (/^no\b/.test(text) && (not || /^no$/.test(text))) return 'never';
    if (need && not) return 'never';
    if (need && /\b(now or|now and|currently or)\b/.test(text)) return 'both';
    if (need && /future|later/.test(text)) return /\bnow\b|currently need/.test(text) && !/not now/.test(text) ? 'both' : 'later';
    if (need) return /\bnow\b|currently|immediately/.test(text) ? 'now' : 'both';
    if (/^yes now$/.test(text)) return 'now';
    if (/^yes (in|but in) the future$|^yes later$/.test(text)) return 'later';
    if (/^yes( now or in the future)?$/.test(text)) return 'both';
    if (/no restriction|any employer/.test(text)) return 'never';
    return '';
  };
  function pickWork(sponsor, options, permit) {
    const kinds = options.map((option) => workOption(option, permit));
    const exact = kinds.flatMap((kind, i) => kind === sponsor ? [i] : []);
    if (exact.length === 1) return kinds.includes('both') && sponsor !== 'never' ? null : exact;
    const both = kinds.flatMap((kind, i) => kind === 'both' ? [i] : []);
    return !exact.length && sponsor !== 'never' && both.length === 1 ? both : null;
  }

  const LEGAL = 'legally lawfully lawful legal authorized eligible permitted entitled allowed work working employment employed usa fulltime right authorization within';
  const KINDS_OF_SHIFT = [['weekends', /\bweekends?\b|\bsaturdays? (and|&|or) sundays?\b/], ['holidays', /\bholidays?\b/], ['overtime', /\bovertime\b/], ['nights', /\bnights?\b|\bovernights?\b|\b(3rd|third) shift\b|\bgraveyard\b/], ['evenings', /\bevenings?\b|\b(2nd|second) shift\b/], ['days', /\bday ?(shift|time)s?\b|\bdays\b|\bmornings?\b|\b(1st|first) shift\b/]];
  const COUNTRIES = 'canada|united kingdom|uk|ireland|germany|france|spain|portugal|italy|netherlands|belgium|poland|sweden|switzerland|austria|india|china|japan|singapore|philippines|australia|new zealand|brazil|colombia|argentina|chile|israel'.split('|');   // not Mexico or Georgia: they are also a state name or part of one
  const SISTER = /\b(affiliate\w*|entit(?:y|ies)|subsidiar\w+|parent|sister|acquired|brands?)\b/;
  const BOARDS = /^(indeed|linkedin|glassdoor|zip ?recruiter|monster|careerbuilder|handshake|dice|simply ?hired|snagajob|jobcase|talent|jooble|adzuna|google jobs)(\.com)?$/;
  const BY_STATE = /^(rn|lpn|np|cna|pa|ma|hha|emt|pharmtech|pharmacist|phleb|md|lcsw|lmft|lsw|bcba|rbt|guard|cpa)$/, NO_STATE = 'It does not say for which state.';   // a state gives these licenses, and one from another state may not count
  const RANK = ['none', 'highschool', 'associate', 'bachelor', 'master', 'doctorate'];
  const degreeIn = (text) => /\b(ph ?\.?d|doctorate|doctoral|juris doctor|j ?\.?d|m ?\.?d)\b/.test(text) ? 'doctorate' : /\bmaster'?s?\b|\bmba\b|\bm\.?s\b/.test(text) ? 'master' : /\bbachelor'?s?\b|\bb\.?[as]\b/.test(text) ? 'bachelor' : /\bassociate'?s?\b/.test(text) ? 'associate' : /\bhigh ?school\b|\bged\b/.test(text) ? 'highschool' : /^no (degree|diploma)|^none$|less than (a )?high school|not? (complete|finish)/.test(text) ? 'none' : '';
  const levelOption = (text) => /\bfrom\b|\bdegree in (?!progress)|\b(?:bachelor|master|associate)'?s? in\b/.test(text) ? '' : /\b(some|enrolled|pursuing|progress|currently|certificate|bootcamp|honou?rs|postgraduate|or|equivalent)\b/.test(text.replace(/high ?school( diploma)?,? (or|\/) (a )?(ged|equivalent|higher secondary)|(or|and) equivalent$|ged$/, 'high school')) && !/^no\b/.test(text) ? '' : /business administration|\bmba\b|juris|\bm\.?d\b|medicine/.test(text) ? '' : degreeIn(text);
  const CLEAR = ['none', 'confidential', 'secret', 'topsecret', 'sci'];
  const clearIn = (text) => /\b(?:interim|former|previous|past|inactive|eligible|pending)\b/.test(text) ? '' : /\bsci\b|poly/.test(text) ? 'sci' : /\btop[- ]secret\b|^ts\b/.test(text) ? 'topsecret' : /\bsecret\b/.test(text) ? 'secret' : /\bconfidential\b/.test(text) ? 'confidential' : /^no\b|^none|not applicable|^n a$|never/.test(text) ? 'none' : '';
  function bucket(text, unit) {   // "3-5 years" -> [3, 5]
    if (/\b(?:tips?|commissions?|bonus(?:es)?)\b/i.test(text)) return null;   // "$25 plus tips"
    const low = countWords(text.replace(/(\d)k\b/g, '$1000').replace(/[$,]/g, '')).replace(/\bto\b|\band\b|\u2013/g, '-');
    if (unit && !unit.test(low) && !/^[<>\d\s+-]+$|less|more|none|over|under/.test(low)) return null;
    const months = unit && /\bmonths?\b/.test(low);
    if (months && /\byears?\b/.test(low)) return null;   // "6 months - 1 year"
    const n = numbers(low).map((each) => months ? each / 12 : each);
    if (/^(none|no experience|no)\b/.test(low) && !n.length) return [0, 0];
    if (n.length === 2 && /\d\s*(years?)?\s*-\s*\d/.test(low)) return n;
    if (n.length !== 1) return null;
    if (/less than|under|<|fewer|below/.test(low)) return [0, n[0] - .01];
    if (/more than|over|>|above/.test(low)) return [n[0] + .01, 1e9];
    if (/\+|or more|at least|and up|plus/.test(low)) return [n[0], 1e9];
    return [n[0], n[0]];
  }
  function pickBucket(value, options, unit) {
    const all = options.map((option) => bucket(plainEnglish(option).toLowerCase(), unit));
    const hits = all.flatMap((range, i) => range && value >= range[0] && value <= range[1] ? [i] : []);
    return hits.length === 1 && all.filter(Boolean).length >= options.length - 1 ? hits : null;
  }
  // C, C# and C++ are three skills. Microsoft Office is not an office: the maker's name only goes where the rest can mean nothing else
  const marks = (text) => text.replace(/([a-z])#/g, '$1sharp').replace(/([a-z])\+\+/g, '$1plusplus').replace(/\.(?=[a-z])/g, 'dot');
  // A describing word only goes where it says nothing about which skill it is: "total experience", but not "total quality", "field sales", "operating room" or "social work"
  const skillKey = (text) => {
    const low = marks(text.toLowerCase()).replace(/\b(?:ms|microsoft) (?=(?:excel|powerpoint|outlook|visio|onenote|sharepoint|azure|windows|dynamics|sql)\b)/g, '').replace(/\bms\b/g, 'microsoft').replace(/\s+/g, ' ').trim()
      .replace(/\b(?:(?:professional|relevant|hands-on|total|working?) )+(?=experiences?\b)/g, '')
      .replace(/^(?:(?:professional|relevant|hands-on|total) (?!(?:services?|development|organi[sz]ations?|sports?|quality|rewards|stations?|loss|productive)\b))+/, '')
      .replace(/\bworking (?=(?:with|in|as|on)\b|$)|\b(?:performing|operating) (?!(?:systems?|rooms?|arts?|budgets?|models?|engineers?|engineering|theat\w+|tables?|expenses?|procedures?|partners?|compan\w+|leases?|agreements?)\b)/g, '');
    const key = wordsOf(low).filter((word) => !/^(experience|experiences|using|with|in|as|a|an|the|of|you|your|do|have|role|please|and)$/.test(word)).join(' ');
    return /^(?:paid|field|direct|work|working|professional|relevant|hands-on|total)$/.test(key) ? '' : key;
  };

  // One word can be a job, a program or an ordinary thing: a server serves tables or stands in a rack, Access is a program and access is not. Which one does this question mean?
  //   'role': a job they did. 'name': a program, by its capital letter. 'unsure': nobody can tell, so the person is asked. '': the word has one meaning
  // One single word has one meaning only when it is known to: in ONE_WAY, or a medical word in -ology. Every word nobody thought of is taken for one with two meanings
  const NOT_JOB = /^(?:computer|register|excavator|bulldozer|dozer|tractor|trailer|motor|generator|conveyor|elevator|fryer|laser|cooler|freezer|boiler|compressor|docker|jupyter|blender|flutter|twitter|power|paper|water|timber|lumber|rubber|copper|silver|leather|labor|floor|door|sewer|customer|order|german|roman|list|checklist|semiconductor|color|over|other|cancer|career|weather|copier|caterpillar|supplier|transformer|webmaster|prometheus|newsletter|photoshop|jupiter|hammer|timer|meter|sensor|reactor|tensor|terraformer)$/;
  const JOB_WORD = /(?:er|or|ist|man|woman|cian|arian)$|^(?:host|hostess|cook|chef|nurse|clerk|guard|lifeguard|aide|coach|assistant|attendant|accountant|consultant|agent|superintendent|custodian|guardian|waitress|maid|intern|temp|lead|model|pilot|judge|associate|representative|rep|specialist|technician|cna|lpn|rn|analyst|barista|mechanic|valet|concierge|apprentice|nanny|secretary|paramedic|scribe|captain|butler|architect|notary|stylist|seamstress|actress|principal|dean|partner|page|usher|steward|stewardess|scout|clown|sergeant|marshal|deputy|extra|sub|hand|buyer|mate)$/;
  // "cook experience" can only be time as a cook. "Server experience", "agent experience" and every job word not here may be about the machine, the program or the people served
  const ROLE_ONLY = /^(?:cook|chef|nurse|cashier|teacher|barista|bartender|caregiver|clerk|electrician|plumber|welder|carpenter|machinist|receptionist|housekeeper|janitor|custodian|waitress|waiter|hostess|lifeguard|nanny|babysitter|paramedic|firefighter|pharmacist|therapist|hygienist|phlebotomist|cosmetologist|esthetician|hairdresser|landscaper|roofer|bricklayer|stocker|bookkeeper|accountant|paralegal|librarian|dietitian|veterinarian|optician|photographer|journalist|mechanic|busser|dishwasher|bellman|foreman|cna|lpn|rn|busboy|manicurist|pediatrician|physician|dentist|surgeon)s?$/;
  const TWO_WAY = new Set(('access word office teams project projects go r c d f swift rust ruby outlook publisher oracle sage square toast clover slack zoom windows dynamics express react node unity blender sketch figma illustrator premiere epic basic scratch puppet salt notion monday shell bash flash angular vision process canvas concur harvest wave apple pages numbers keynote spring maven assembly ada dart julia perl closure less sass confluence tableau looker power hive spark pig storm flask bottle rails ' +
    'django pandas ant make cobra stream streams drive docs sheets forms sites maps ads analytics exchange edge paint planner visual studio compass elastic beam impact revit rhino fusion inventor maya cinema unreal reason logic live cakewalk indeed workday gusto ramp brex bill drift intercom front help asana trello linear box dropbox drupal ghost mint buffer canva').split(' '));
  // two kinds of work under one name, and a capital letter does not say which: a guard's security or a network's, medical coding or software, a photo model or a data model
  const TWO_WORKS = new Set(('assembly security network networks networking media design development production operations operation support testing training coding charting coaching modeling modelling framing finishing finish casting forging editing painting drawing printing planning monitoring programming engineering analysis research lab surgery plant bank bar kitchen press lift block mold record records post sound light lighting conditioning cutting dispatch dressing housing hosting serving running guarding ' +
    'scripting mining cleaning mixing wiring tracking staging trading processing collection collections clothing building buildings meeting meetings evening morning ceiling railing bearing bearings string king ring earring staffing writing reading speaking counseling banking boxing blocking binding rigging tiling pressing stamping routing switching scheduling sourcing setting listing filing hearing fencing plating milling closing opening rendering forecasting branding grooming grading loading packaging masking shooting tuning warehousing patching drafting detailing scaling surveying imaging pitching turning driving riding hunting fishing wedding pudding everything anything nothing something being offspring duckling sibling shilling darling viking ' +
    'management administration service services quality control controls finance communication communications technology systems system strategy leadership integration automation maintenance inspection installation repair repairs safety compliance care education health healthcare energy power legal insurance investment investments triage floor field room rooms store stores desk front back line lines counter counters cash register registers table tables chat phone phones mail email').split(' '));
  const ONE_WAY = new Set(('excel powerpoint photoshop quickbooks quicken salesforce hubspot zendesk python java javascript typescript kotlin scala php html css sql mysql postgresql postgres mongodb sqlite redis kafka kubernetes docker terraform ansible jenkins git github gitlab jira linux unix macos android ios aws azure gcp csharp cplusplus fsharp dotnet nodedotjs vuedotjs nextdotjs reactdotjs vba matlab sas spss stata tensorflow pytorch numpy hadoop snowflake databricks sharepoint onenote visio wordpress shopify woocommerce magento indesign lightroom autocad solidworks sketchup sap netsuite servicenow graphql jquery laravel jupyter firebase elasticsearch selenium figjam powershell cobol fortran haskell erlang elixir clojure arduino ' +
    'hvac cpr plc plcs cnc osha haccp gaap ehr emr crm seo sem erp pos gis qa ux ui forklift forklifts excavator excavators bulldozer bulldozers backhoe backhoes tractor tractors chainsaw chainsaws dozer dozers crane cranes children toddlers infants warehouse warehouses sales retail carpentry plumbing masonry phlebotomy accounting bookkeeping payroll taxes logistics procurement caregiving nursing hospitality landscaping horticulture agriculture childcare daycare eldercare construction manufacturing advertising marketing recruiting recruitment ' +
    'telemarketing telesales merchandising housekeeping janitorial robotics hydraulics pneumatics electronics statistics photography videography journalism pharmacology pediatrics geriatrics orthopedics obstetrics oncology cardiology neurology psychiatry dentistry ultrasound mammography dialysis venipuncture spanish cooking catering roofing tutoring teaching knitting gardening farming trucking hauling shipping receiving bartending cashiering waitressing bussing babysitting welding soldering brazing machining troubleshooting debugging refactoring purchasing negotiating budgeting invoicing billing auditing underwriting upholstering plastering drywalling insulating excavating bookbinding butchering grilling barbering braiding copywriting proofreading translating interpreting transcribing captioning podcasting blogging wireframing prototyping mentoring stocking suturing tattooing engraving nannying supervising ' +
    'inspecting woodworking metalworking glassblowing beekeeping goalkeeping timekeeping recordkeeping groundskeeping firefighting paralegal electricity sanitation dispensing').split(' '));
  const listed = (key) => ONE_WAY.has(key) || /(?:otomy|ology)$/.test(key) || /\d/.test(key);
  function meant(key, { low, names }) {
    const word = key.split(' ').at(-1), one = word.replace(/(?<=[^s])s$/, ''), text = marks(low).replace(/[?.,:]/g, ' ').replace(/\s+/g, ' ');
    if (JOB_WORD.test(one) && !NOT_JOB.test(one) && !TWO_WAY.has(key) && !ONE_WAY.has(key)) {
      if (new RegExp(`\\b(?:as|been) (?:an? )?(?:[a-z-]+ ){0,2}${escape(word)}\\b|\\bin an? ${escape(key)} role\\b`).test(text)) return 'role';
      if (key.includes(' ') && new RegExp(`\\b(?:with|using|in) ${escape(key)}\\b`).test(text) && /^(?:sql|web|windows|linux|exchange|apache|adobe|google|microsoft|oracle|power|aws|app)\b/.test(key)) return '';   // SQL Server, Adobe Illustrator
      return (key.includes(' ') || ROLE_ONLY.test(key)) && new RegExp(`(?<!\\b(?:with|using|in|on|for|under|an?|the|our) )\\b${escape(key)} experience\\b`).test(text) ? 'role' : 'unsure';
    }
    if (key.includes(' ')) return '';
    if (TWO_WORKS.has(key)) return 'unsure';
    if (!TWO_WAY.has(key) && listed(key)) return '';
    return names.has(key) && !names.has('years') && !names.has('experience') && !new RegExp(`\\b(?:an?|the|our|your|this|as) ${escape(key)}\\b`).test(text) ? 'name' : 'unsure';
  }
  // the skill they saved can only stand for a program when they wrote it like one: "Office", not "office"
  const savedAs = (name, how) => how === '' || how === 'role' || how === 'name' && (/^(?:(?:ms|microsoft) )?[A-Z]/.test(name.trim()) || name.trim().length < 3);

  // "How many years of forklift experience do you have?", "Do you have at least 2 years of ...?": what the years are of
  function yearsIn(text) {
    const low = countWords(marks(text)).replace(/[?.,:]/g, ' ').replace(/\s+/g, ' ').trim();
    const how = low.match(/^(?:please (?:indicate|select|tell us) )?how many (?:total )?years? (?:of )?(?:(.*?) )?(?:experience )?(?:do|have) you (?:have|had|worked|been)(?: (?:working|experience|professional|of|with|in|using|as|a|an)\b)* ?(.*)$/);
    const least = low.match(/^do you have (?:at least |a minimum of )?(\d+) ?(?:\+|or more|plus)? ?\+? ?(?:or more )?years? (?:of |in )?(.*)$/);
    if (/ have you been with | have you had (?!.*\bexperience\b)/.test(low)) return { how: null, least: null, topic: '' };   // years with an employer, years of owning one
    const topic = skillKey(how ? `${how[1] || ''} ${how[2] || ''}` : least ? least[2] : '');
    return { how, least, topic };
  }

  // ---- the rules ----
  // core: what must be in the question. words: every other word that may be. names: capital-letter words are fine when they can't change the answer
  const RULES = [
    { topic: 'sponsor', needs: 'sponsor', strict: true, head: /\b(do|will|would) you,?(?: (?:now|currently|presently|or|and|and\/or|either|ever|also|in|the|near|future|at|any|some|point|time|require|need|or),?)* (?:require|need)\b/, numbers: /\b[a-z]{1,3}-?\d[a-z]?\d?\b/,
      core: /\b(require|need)\b.*\b(sponsor|sponsorship|sponsored|immigration|visa)\b|\bemployer to sponsor you\b|\brequire our assistance with work authorization\b|\bsponsorship\b.*\brequired?\b/,
      not: /\bauthorized to\b|\beligible to work\b|\bwithout\b|\bwhat (type|kind|sponsorship)\b|\bif you\b|\bwhich\b/,
      words: set(`e i.e ie temporary ${LEGAL} future near ever later point anytime require need sponsorship sponsor sponsored sponsoring visa visas employee employees status immigration related immigration-related work-related legally continue extend extension obtain attain retain maintain
        renew renewal transfer transfers permit support assistance case commence petition application benefit based employment-based order begin start remain hire employ type kind some form either qualify country located location where work-visa long-term one another existing requests includes eligibility sometimes called term longer u continuing affiliates affiliate partners other valid its employer-based employer-sponsored employer-provided otherwise course during s`),
      read(q, me) {
        if (abroad(q)) return leave('This is about work in another country.');
        const later = FUTURE.test(q.low) || (/\b(will|would) you\b/.test(q.low) && /\b(continue|continuing|extend)\b/.test(q.low)), now = NOWISH.test(q.low.replace(/\bcurrent(ly)? (work|employment|status|visa)\b/g, '')) && !later;
        const value = me.sponsor === 'never' ? 'no' : me.sponsor === 'now' ? /\bcurrent\b.*\b(authorization|visa|status)\b/.test(q.low) && /\b(continue|extend)\b/.test(q.low) ? '' : 'yes' : later ? 'yes' : now ? 'no' : '';
        if (q.options.length && q.options.some((option) => !/^(yes|no|y|n|si)$/.test(plainOption(option)))) {
          const texts = q.options.map(plainOption), pick = pickWork(me.sponsor, texts);
          // an option that says yes without saying when is only right for "later" when the question itself says "in the future"
          return pick && me.sponsor === 'later' && !later && workOption(texts[pick[0]]) !== 'later' ? leave('It does not say if it means now or later.') : { pick };
        }
        if (me.sponsor === 'later' && value === 'no' && /\b(opt|cpt|f-?1)\b/.test(q.raw)) return leave('It counts some student permits as sponsorship.');
        return value ? say(value) : leave('It does not say if it means now or later.');
      } },
    { topic: 'permit', needs: 'workUS', strict: true,
      head: /\bare you,? (?:(?:currently|now|presently|legally|lawfully|fully|both|either|already|work|legal|eligible|and),? )*(?:authorized|eligible|permitted|entitled|allowed|able)\b|\bdo you (?:currently |now |presently )?(?:have|hold|possess) (?:(?:the|a|an|legal|valid|current|unrestricted|permanent|full) )*(?:right|authorization|work authorization)\b|\b(?:can|could) you\b.*\bwork\b.*\bwithout\b|^(?:usa )?(?:work )?(?:authorization|authorization status)(?: status)?[ ?:]*$/,
      core: /\b(authorized|eligible|permitted|entitled|allowed)\b.*\bwork\b|\beligible for employment\b|\bright to work\b|\bwork authorization\b|\bable to work\b.*\bwithout\b.*\bsponsorship\b|\bwork\b.*\bwithout\b.*\bsponsorship\b/,
      skip: (low) => !/\bwithout\b/.test(low) && /\b(require|need|sponsor\w*)\b/.test(low),
      not: /\bproof\b|\bwhat\b|\bsource\b|\bin the future\b(?!.*without)(?<!without.*)/,
      words: set(`${LEGAL} fully current without needing need requiring require sponsorship sponsor visa support future unrestricted permanent permanently live country located location where status valid ever or either`),
      read(q, me) {
        if (abroad(q)) return leave('This is about work in another country.');
        const free = /\bwithout\b/.test(q.low);
        if (!free && /\bfuture\b|\bsponsor/.test(q.low)) return leave('Two questions in one.');
        const settled = ['citizen', 'resident', 'refugee'].includes(me.status);
        if (/\bright now\b/.test(q.low) === false && /unrestricted|permanent/.test(q.low) && me.workUS === 'yes' && !(settled && me.sponsor === 'never')) return leave('Your answers do not say if your permit has limits.');
        if (q.options.length && q.options.some((option) => !/^(yes|no|y|n|si)$/.test(plainOption(option)))) {
          if (q.options.every((option) => /^(yes i am|no i am not)\b(?!.*(sponsor|require|need|citizen|resident|visa))/.test(plainOption(option)))) return say(me.workUS);
          return UNSET(me.sponsor) ? leave(ASKED) : { pick: pickWork(me.workUS === 'no' ? 'now' : me.sponsor, q.options.map(plainOption), true) };
        }
        if (me.workUS === 'no') return say('no');
        if (!free) return say('yes');
        if (me.sponsor === 'never') return say('yes');
        if (me.sponsor === 'later' && /\b(future|ever)\b/.test(q.low)) return say('no');
        return leave('It does not say if it means now or later.');
      } },
    { topic: 'citizen', needs: 'status', strict: true, numbers: /./,
      core: /\busa (citizen|person|citizenship)\b|\bcitizenship status\b|\bprotected individuals?\b|\bitar\b|\bpermanent resident\b/,
      not: /\bpreviously\b|\bcountries\b|\bexplain\b|\bother country\b|\bdual\b|\bclearance\b|\bworking?\b|\bauthorized to\b/,
      words: set('usa citizen citizens citizenship person status compliance itar ear national nationals lawful permanent resident residents green card holder protected individual individuals defined under export control either requires required due none other'),
      read(q, me) {
        const held = { citizen: /\bcitizen/.test(q.low), resident: /permanent resident|green card/.test(q.low), refugee: /refugee|asyl/.test(q.low) };
        const person = /\busa person\b|protected individual|\bitar\b/.test(q.low);
        const plain = q.options.every((option) => /^(yes|no|y|n|si)$/.test(plainOption(option)));
        if (plain) {
          if (person) return say(me.status === 'other' ? 'no' : 'yes');
          return /citizenship status/.test(q.low) ? leave('It wants more than yes or no.') : say(held[me.status] ? 'yes' : 'no');
        }
        const kinds = q.options.map((option) => { const text = plainOption(option); return ['citizen', 'resident', 'refugee'].filter((kind) => ({ citizen: /\bcitizens?\b/, resident: /permanent resident|green card/, refugee: /refugee|asyl/ })[kind].test(text)).concat(/^foreign person|not a usa person/.test(text) ? 'foreign' : []); });
        const hits = kinds.flatMap((kind, i) => (kind.includes('foreign') ? me.status === 'other' : kind.includes(me.status)) ? [i] : []);
        if (!hits.length && person && me.status === 'other') { const none = q.options.flatMap((option, i) => /^none of (the above|these)/.test(plainOption(option)) ? [i] : []); return { pick: none.length === 1 ? none : null }; }
        return { pick: hits.length === 1 && q.options.every((option) => !/\bnot\b/.test(plainOption(option)) || /usa person/.test(plainOption(option))) ? hits : null };
      } },
    { topic: 'age', needs: 'age', strict: true, head: /\bare you\b|\bwill you be\b|\bthat you are\b|\bdo you meet\b|\bat least\b/, numbers: /\b\d\d\b\+?/,
      core: /\b(1[4-9]|[2-6]\d)\b/, need: /\b(year|years|age|older|old)\b/,
      not: /\bexperience\b|\bliv(e|ing)\b|\bless\b|\b\d+ ?- ?\d+\b|\bbetween\b/,
      words: set('application submission under younger least minimum age aged years year old older over above legal must employees require requires required requirement so work verify yes preferred start date'),
      read(q, me) {
        if (/\bdate\b/.test(q.low) && me.age === 'under18') return leave('It asks about a later day.');
        const all = [...new Set(numbers(q.low))];
        if (all.length !== 1) return leave('It names more than one age.');
        const [limit] = all, over = /\bover (?:the age of )?\d/.test(q.low), under = /\b(under|younger)\b/.test(q.low);
        if (under && (/\bor (over|older|above)\b|\bleast\b|\bover\b/.test(q.low) || q.options.some((option) => !/^(yes|no|y|n|si)$/.test(plainOption(option))))) return leave('It can be read two ways.');
        const least = { under18: 0, '18to20': 18, '21plus': 21 }[me.age], most = { under18: 17, '18to20': 20, '21plus': 200 }[me.age];
        const value = least > limit || (least === limit && !over) ? 'yes' : most < limit ? 'no' : '';
        if (!value) return leave('Your answers do not say your exact age.');
        if (under) return say(value === 'yes' ? 'no' : 'yes');
        const spoken = q.options.map((option) => { const text = plainOption(option); return /\bor older\b|\bor over\b/.test(text) && numbers(text)[0] === limit && !/^no\b/.test(text) ? 'yes' : /\bor younger\b|\bunder \d/.test(text) ? 'no' : /^no\b/.test(text) ? 'no' : ''; });
        return spoken.length === 2 && spoken.includes('yes') && spoken.includes('no') ? { pick: [spoken.indexOf(value)] } : say(value);
      } },
    { topic: 'crime', needs: 'crime', strict: true, head: /\b(?:have|were) you (?:ever |been |previously |every )*(?:convicted|plead|pled|pleaded)\b|\bdo you (?:currently )?have (?:a|any) (?:criminal|felony|misdemeanor)\b|^(?:have you )?(?:ever )?(?:been )?convicted\b|^felony conviction/, numbers: /\b\d+(?= years?\b)/,
      core: /\bconvicted\b|\bcriminal (record|history|convictions?)\b|\bfelony conviction\b/,
      not: /\bpardon|\bexpunge|\bexplain\b|\bdischarge|\bfree\b|\bclean\b|\bcheck|\bmilitary\b|\bcourt\b/,
      words: set('ever every convicted conviction convictions crime crimes criminal record history felony felonies misdemeanor misdemeanors offense offenses plead pled pleaded guilty contest past last within year years previous previously seven five ten three violation serious released'),
      read: (q, me) => me.crime === 'none' ? say('no') : leave('You answer every question about this yourself.') },
    { topic: 'background', needs: 'background', also: ['drugtest'],
      core: /\bbackground (check|checks|screening|investigation)\b/, need: /\b(undergo|willing|consent|agree|submit|complete|able to|comfortable|authorize)\b/,
      not: /\bpass\b|\bcredit\b|\bwhat\b|\bif you\b/,
      words: set('condition background check checks screening screenings investigation drug test testing undergo submit consent agree acknowledge complete take part hiring process pre-employment preemployment requires require required employees employment contingent upon passing criminal prior hire offer post-offer'),
      read: (q, me) => /\bdrug\b/.test(q.low) ? UNSET(me.drugtest) ? leave(ASKED) : say(me.background === 'yes' && me.drugtest === 'yes' ? 'yes' : 'no') : say(me.background) },
    { topic: 'drugtest', needs: 'drugtest',
      core: /\bdrug (test|tests|testing|screen|screening|screenings)\b/, need: /\b(undergo|willing|consent|agree|submit|complete|take|able to|comfortable)\b/,
      not: /\bpass\b|\bbackground\b|\balcohol\b|\bfailed\b|\bif you\b|\bever\b/,
      words: set('condition drug test tests testing screen screening take undergo submit consent agree acknowledge complete part hiring process pre-employment preemployment prior employment requires require required offer hire'),
      read: (q, me) => say(me.drugtest) },
    { topic: 'licence', needs: 'certs', strict: true, head: /\bdo you (?:currently |presently |now |also )*(?:have|hold|possess|maintain)\b|\bare you (?:currently |presently |now |both |an? |the )*(?:.*)(?:certified|licensed|registered|nurse|lpn|rn|cna|assistant|technician|bcba|rbt)|\b(?:you|that you) (?:have|hold|are|possess)\b|^[\w ]{2,30}\b(?:license|certification|certified)[ ?]*$/, numbers: /\bosha/,
      names: 'no', core: /\b(licen[sc]ed?|certified|certification|certifications|certificate|cdl|cards?)\b|\bare you an? .*(rn|registered nurse|lpn|cna|nurse|assistant|technician|bcba|rbt)\b/,
      not: /\bexperience\b|\bplan\b|\bobtain|\bwilling|\bpreviously\b|\bever\b|\bwhat\b|\bwhich\b|\bif\b|\blist\b|\bexpire|\brevoked|\bsuspend|\beligible\b|\bcomfortable\b|\binterested\b/,
      words: set('require diploma independent clinical valid active current unrestricted license licensed licenses certified certification certifications certificate certificates state-issued good standing driverlicense operator class card compact multistate multi-state nursing nurse state one most required requires'),
      cut: (low) => { let out = low.replace(/driverlicense/g, "driver's license"); for (const pattern of Object.values(CERTS)) out = out.replace(pattern, ' '); for (const name of stateNames) out = out.replaceAll(name, ' '); return out.replace(/\bstate of\b/g, ' '); },
      read(q, me) {
        if (!Array.isArray(me.certs)) return leave(ASKED);
        let low = q.low.replace(/driverlicense/g, "driver's license");
        const nurse = me.certs.filter((cert) => /^(rn|lpn|np)$/.test(cert.id));
        if (/\bnursing license\b/.test(low) && !Object.entries(CERTS).some(([, pattern]) => low.match(pattern))) return !nurse.length ? say('no') : statesIn(low).length || q.named ? leave('It asks about another state than your license.') : leave(NO_STATE);
        const asked = [];
        for (const [id, pattern] of Object.entries(CERTS)) if (low.match(pattern)) { asked.push(id); low = low.replace(pattern, ' '); }
        if (q.named && (asked.length > 1 || /\bor\b/.test(low)) && asked.join() !== 'board') return leave('We do not know all of these by name.');
        if (!asked.length || /\bnurs(e|ing)\b/.test(low)) return leave('We do not know this license by name.');
        const states = statesIn(q.low), mine = (id) => me.certs.find((cert) => cert.id === id || (id === 'cdl' && /^cdl/.test(cert.id)));
        // a state, "unrestricted" or "compact" asks for more than the name, so only the person who has it is unsure
        if (!states.length && /\blicen[sc]/.test(q.low) && asked.some((id) => mine(id) && BY_STATE.test(id))) return leave(NO_STATE);
        const know = asked.map((id) => { const cert = mine(id); return !cert ? 'no' : states.length ? states.length === 1 && cert.state && STATES[cert.state].toLowerCase() === states[0] ? 'yes' : '' : 'yes'; });
        if (asked.length > 1 && know.some((each) => each === '')) return leave('It depends on the state.');
        if (asked.length === 1) return know[0] ? say(know[0]) : leave('It asks about another state than your license.');
        const both = /\band\b|&/.test(q.low), either = /\bor\b|\//.test(q.low);
        if (know.every((each) => each === know[0])) return say(know[0]);
        return both === either ? leave('It names several licenses.') : say(both ? 'no' : 'yes');
      } },
    { topic: 'drive', needs: 'driver', strict: true, numbers: /\b[1-5](?= years\b)/,
      core: /\bdriverlicense\b/,
      not: /\bclass\b|\bcdl\b|\bcommercial\b|\bever\b|\bwhat\b|\bwhich\b|\bnumber\b|\bexpir|\bif\b|\bsuspend|\bwilling\b|\bleast\b/,
      words: set('unrestricted unexpired motor driverlicense valid current active state-issued good standing clean driving record maintained past last years three five reliable vehicle transportation own car usa means form'),
      read(q, me) {
        if (me.driver === 'no') return say('no');
        if (/\brecord\b/.test(q.low) && me.driver !== 'clean') return leave('Your answers do not say if your record is clean.');
        if (/\b(vehicle|car|transportation)\b/.test(q.low)) return UNSET(me.transport) ? leave(ASKED) : me.transport === 'car' ? say('yes') : /\b(vehicle|car)\b/.test(q.low) ? leave('It asks for your own car.') : say(me.transport === 'no' ? 'no' : 'yes');   // no way to work does not say there is no car
        return say('yes');
      } },
    { topic: 'transport', needs: 'transport', names: true,
      core: /\breliable (?:means of |form of |method of |source of )?(transportation|vehicle|transport|car)\b/,
      not: /\bdriverlicense\b|\bclients?\b|\bcommute to\b|\bif\b|\bshift\b/,
      words: set('hired reliable means form method source transportation transport vehicle car work located facility accessible public not purposes employment every day insured own each scheduled'),
      read: (q, me) => /\b(own|vehicle|car|insured)\b/.test(q.low) && me.transport !== 'car' ? leave('It asks for your own car.') : /\bnot\b/.test(q.low.replace(/that is not accessible by public transportation/, '')) ? leave('It has a "not" in it.') : say(me.transport === 'no' ? 'no' : 'yes') },
    { topic: 'lift', needs: 'lift', numbers: /\b\d+/,
      core: /\blift(ing)?\b.*\b\d+ ?(\+ ?)?(lb|lbs|pounds|kg|kilograms)\b|\blong periods\b|\b(stand|walk)\b/, need: /\b(lift|lifting|stand|standing|walk|walking)\b/,
      not: /\bassistance\b|\bclimb|\bunloading\b|\bper\b|\bup to 1?\d(-\d+)? hours|\bwithout (accom|reason)|\blimit|\brestrict|\bprevent|\bstandard|\bif\b|\brefrigerat|\bcold\b|\bwarm\b/,
      words: set('prolonged expected perform tasks duties throughout scheduled lift lifting carry move moving up least lb lbs pounds kg kilograms stand standing walk walking periods long entire whole full shift during extended hour hours day requires require required routinely repeatedly frequently least weighing boxes items objects physically work reasonable accommodation accommodations or-with'),
      read(q, me) {
        const weights = [...q.low.matchAll(/(\d+)(?: ?- ?(\d+))? ?\+? ?(lb|lbs|pounds|kg|kilograms)\b/g)].map((hit) => +(hit[2] || hit[1]) * (/^k/.test(hit[3]) ? 2.2046 : 1));
        const standing = /\b(stand|standing|walk|walking)\b/.test(q.low), lifting = /\blift/.test(q.low);
        if (numbers(q.low).length !== [...q.low.matchAll(/(\d+)(?: ?- ?(\d+))? ?\+? ?(lb|lbs|pounds|kg|kilograms)\b/g)].reduce((sum, hit) => sum + (hit[2] ? 2 : 1), 0) || (lifting && !weights.length)) return leave('It does not say how heavy.');
        if (lifting && Math.max(...weights) > +me.lift) return standing ? leave('It asks two things.') : say('no');
        if (standing && UNSET(me.stand)) return leave(ASKED);
        return standing && lifting && me.stand === 'no' ? leave('It asks two things.') : say(standing ? me.stand : 'yes');
      } },
    { topic: 'hours', needs: 'hours',
      core: /\b(fulltime|parttime)\b/,
      not: /\bschedule\b|\bmonday|\bweekend|\bonsite\b|\btemporary\b|\bcontract\b|\binternship\b|\bseason|\bauthorized\b|\bmonths?\b|\bshifts?\b|\bstudent\b|\benrolled\b|\bif\b|\bexperience\b|\bcurrently hiring\b/,
      words: set('fulltime parttime employment work looking seeking interested opportunities type hours prefer preference want desired status schedule availability'),
      read(q, me) {
        const full = /\bfulltime\b/.test(q.low), part = /\bparttime\b/.test(q.low);
        const read = (all) => { const text = all.replace(/\b\d+ ?(?:\+|-|to)? ?\d* ?(?:\+ ?)?(?:hours?|hrs?)(?: (?:per|a) week)?\b/g, ' ').replace(/^regular /, '').replace(/\s+/g, ' ').trim(); return /\b(either|both|any|no preference|open to)\b/.test(text) ? 'either' : /^full ?time$|^fulltime$/.test(text) ? 'full' : /^parttime$/.test(text) ? 'part' : ''; };
        const kinds = q.options.map((option) => read(plainOption(option)));
        if (q.options.length && kinds.some(Boolean)) return mean(q.many && me.hours === 'either' && !kinds.includes('either') ? ['full', 'part'] : me.hours, read);
        if (full && part) return q.options.length ? leave('No option fits.') : { text: { full: 'Full-time', part: 'Part-time', either: 'Either' }[me.hours] };
        return say(me.hours === 'either' || me.hours === (full ? 'full' : 'part') ? 'yes' : 'no');
      } },
    { topic: 'shift', needs: 'shifts', numbers: /./,   // a schedule with days or hours: "Monday - Thursday, 3:30pm - 2:30am"
      core: /\b(mon|sun|tues|wednes|thurs|fri|satur)day\b ?(-|to|through|thru) ?(mon|tues|wednes|thurs|fri|satur|sun)day\b|\bshift\b.*\d ?(am|pm) ?(-|to) ?\d/,
      need: /\b(are you|can you|does this|do you)\b.*\b(able|willing|available|comfortable|work|schedule)\b/,
      not: /\bvary|\bvaries|\bflexib|\bif\b|\brotat|\bprefer|\bremote\b|\bhybrid\b|\bcommut|\bstore\b|\bon-call\b|\bovertime\b|\bnot\b|\bor\b|\bhow\b|\bwhat\b|\bwhich\b/,
      words: set('monday tuesday wednesday thursday friday saturday sunday through thru am pm shift shifts schedule hours hour week work working days day times weekday weekend availability required requires require fulltime parttime onsite between evening night first second third 1st 2nd 3rd meet exact start end est et pst ct cst specifically during align does your set expected duration scheduled'),
      read(q, me) {
        const have = me.shifts;
        if (!Array.isArray(have)) return leave(ASKED);
        const WEEK = ['mon', 'tues', 'wednes', 'thurs', 'fri', 'satur', 'sun'];
        const span = q.low.match(/\b(mon|sun|tues|wednes|thurs|fri|satur)day\b ?(?:-|to|through|thru) ?(mon|tues|wednes|thurs|fri|satur|sun)day\b/);
        const [from, to] = span ? [WEEK.indexOf(span[1]), WEEK.indexOf(span[2])] : [0, 0], need = new Set();
        if (to < from || to > 4) need.add('weekends');
        const clock = [...q.low.matchAll(/\b(\d{1,2})(?::(\d\d))? ?(am|pm)\b/g)].map((hit) => (+hit[1] % 12) + (hit[3] === 'pm' ? 12 : 0) + +(hit[2] || 0) / 60);
        const loose = numbers(q.low.replace(/\b\d{1,2}(:\d\d)? ?(am|pm)\b/g, '').replace(/\b\d+[ -]?hours?\b|\b(1st|2nd|3rd)\b/g, ''));
        if (loose.length || (clock.length && clock.length !== 2)) return leave('It names hours we could not read.');
        if (clock.length) {
          const [start, end] = clock;
          if (end <= start) { need.add('nights'); if (start < 20) need.add('evenings'); }
          else if (start >= 5 && end <= 18) need.add('days');
          else if (start >= 12) need.add('evenings');
          else return leave('It is part day, part evening.');
        } else for (const [name, pattern] of KINDS_OF_SHIFT) if (name !== 'days' && pattern.test(q.low)) need.add(name);
        if (/\bfulltime\b/.test(q.low)) { if (UNSET(me.hours)) return leave(ASKED); if (me.hours === 'part') return say('no'); }
        if (/\bparttime\b/.test(q.low)) { if (UNSET(me.hours)) return leave(ASKED); if (me.hours === 'full') return say('no'); }
        if (/\bonsite\b/.test(q.low)) { if (!Array.isArray(me.site)) return leave(ASKED); if (!me.site.includes('onsite')) return say('no'); }
        if (!clock.length && !need.size) need.add('days');
        if (me.hours !== 'full' && me.hours !== 'either' && to - from >= 3) return leave('It sounds like full-time.');
        return say([...need].every((name) => have.includes(name)) ? 'yes' : 'no');
      } },
    { topic: 'shift', needs: 'shifts',
      core: /\b(weekends?|saturdays?|sundays?|holidays?|overtime|nights?|overnights?|evenings?|day shifts?|mornings?|(1st|2nd|3rd|first|second|third) shift|shifts?)\b/,
      not: /\bmonday\b|\btuesday\b|\bwednesday\b|\bthursday\b|\bfriday\b|\b\d+[- ]?hour\b|^(?:satur|sun)days?\W*$|\bgraduat|\btravel|\bseason\b|\bif\b|\boffice\b|\blist\b|\bhours\b|\bnot\b|\bprefer|\bper\b|\bworked\b|\bthanksgiving\b|\bdo you like\b|\bstay|\bleast\b|\bstore\b|\bwhich\b(?!.*shift)/,
      numbers: /\b(1st|2nd|3rd)\b/,
      words: set('weekend weekends holiday holidays overtime night nights overnight overnights evening evenings morning mornings day days shift shifts work working availability schedule needed required requires require 1st 2nd 3rd first second third late early flexible occasional occasionally based business needs may including these scheduling saturday saturdays sunday sundays interested asked'),
      read(q, me) {
        const have = me.shifts;
        if (!Array.isArray(have)) return leave(ASKED);
        const shape = (text) => /\b(any|all|open|flexible)\b/.test(text) ? 'all' : KINDS_OF_SHIFT.filter(([, pattern]) => pattern.test(text)).map(([name]) => name).join() || (/^days?$/.test(text) ? 'days' : '');
        if (q.many || (q.options.length && !q.options.some((option) => yesNo(option)))) {
          if (!q.many) return leave('Only you know which you like best.');
          const kinds = q.options.map((option) => shape(plainOption(option)));
          if (kinds.some((kind) => !kind || kind.includes(',')) || new Set(kinds).size !== kinds.length) return leave('No option fits for sure.');
          const pick = kinds.flatMap((kind, i) => have.includes(kind) ? [i] : []);
          return { pick: pick.length ? pick : null };
        }
        if (/\bwhat\b|\bwhich\b|\bpreferred\b/.test(q.low)) return leave('Only you know which you like best.');
        const asked = KINDS_OF_SHIFT.filter(([name, pattern]) => pattern.test(q.low.replace(/\bdays\/times\b/g, ''))).map(([name]) => name);
        if (!asked.includes('weekends') && /\b(satur|sun)days?\b/.test(q.low)) { if (!have.includes('weekends')) return leave('One day of a weekend may still be fine.'); asked.push('weekends'); }
        if (!asked.length || /\bflexible\b|\brotat/.test(q.low)) return leave('It does not say which shifts.');
        const can = asked.filter((name) => have.includes(name));
        if (can.length === asked.length) return say('yes');
        if (!can.length) return say('no');
        return leave('You can work some of these shifts and not others.');
      } },
    { topic: 'relocate', needs: 'relocate', names: 'no',
      core: /\brelocat(e|ing|ion|ed)\b/, need: /\b(willing|open|able|prepared|would|interested|consider)\b/,
      not: /\bassistance\b|\bbased in\b|\blocated in\b|\bcommut|\balready\b|\bcurrently (live|located|based|reside)|\bwhen\b|\bwhich\b|\bshare\b|\bplans?\b|\breside|\blocated\b|\boffer\b/,
      words: set('relocate relocating relocation relocated area willing considering consider would interested prepared usa if not local right one hub locations location'),
      read(q, me) {
        if (q.names.size && me.relocate === 'yes' && !statesIn(q.low).length) return leave('It names a place. You decide.');
        if (/\bif\b/.test(q.low) && !/\bif (you are |you're )?not (currently )?local\b/.test(q.low)) return leave('It starts with an "if".');
        if (q.home && q.home.some((place) => place && q.low.includes(place))) return leave('You already live there.');
        return say(me.relocate);
      } },
    { topic: 'commute', needs: 'site', names: 'no', numbers: /\b[1-7](?=(?:[- ][1-7])? ?(?:-|\+)? ?(?:full )?(?:days?|times?|x)\b)|\b[1-7]x?\b/,
      core: /\bcommute to (?:this|the) (?:job|role|position|work)|\bonsite\b|\binperson\b|\bin(?:to)?[- ](?:the |our |an )?(?:[\w@.,-]+ ){0,4}?office\b|\bhybrid\b|\bfrom (?:the|our) (?:[\w@.,-]+ ){0,4}?office\b|\bin-office\b|\bwork from office\b/,
      not: /\backnowledge that\b|\baware\b|\bunderstand\b|\binterview\b|\brelocat|\bexperience\b|\bcurrently (live|located|based|reside)|\bliv(e|ing) in\b|\bprefer\b|\bmeetings?\b|\btravel|\bsupport\b|\bweekend|\bshift|\bfully remote\b|\bpart[- ]?time\b|\bif\b|\bdegree\b|\bwhich\b|\bwhat\b|\bcurrently a\b|\bever\b|\byears\b/,
      words: set(`some each expectation report through according working office-based fully person flexwork believes where they expected location may mall onsite inperson office offices hybrid work working schedule model days day week weekly per times x every three four five two one six commit commitment able require requires required meet these our remote located location headquarters hq based collaboration agree
        acknowledge understand arrangement come coming into facility going commute commuting reliably fulltime minimum least per-week monday tuesday wednesday thursday friday including remaining either value strong ethic designated fully home so set environment then 100% aware team studio okay ok out something join committing in-office leverages leverage maximize creative synergy listed description hub locations must encouraged successful attend workspace local training hardware centric culture believe weekday availability option roles attendance`),
      read(q, me) {
        const have = me.site;
        if (!Array.isArray(have)) return leave(ASKED);
        const hybrid = /\bhybrid\b/.test(q.low);
        if (q.options.length && !q.options.every((option) => /^(yes|no|y|n|si)$/.test(plainOption(option)))) return leave('No option fits for sure.');
        if (!have.includes('onsite') && !have.includes('hybrid')) return say('no');
        if (/\bfulltime\b/.test(q.low) && me.hours !== 'full' && me.hours !== 'either') return leave('It is a full-time job.');
        if (/\b5 ?(days|x)\b/.test(countWords(q.low)) && me.hours !== 'full' && me.hours !== 'either') return leave('Five days a week sounds like full-time.');
        if (/\b(mon|tues|wednes|thurs|fri|satur|sun)day\b/.test(q.low) && !(Array.isArray(me.shifts) && me.shifts.includes('days'))) return leave('It names days.');
        if (/\bcommut/.test(q.low) || q.named) return leave('Only you know if you can get there.');
        return have.includes(hybrid ? 'hybrid' : 'onsite') ? say('yes') : leave('It depends on how many days.');
      } },
    { topic: 'travel', needs: 'travel', numbers: /\b\d+(?=%| ?percent)/,
      core: /\btravel\b/, not: /\bexperience\b|\bcity\b|\bonsite\b|\bregion|\bif\b|\bover\b|\binternational|\bwhat\b|\bhow\b|\bopportunity\b|\bthis (role|position|job) requires travel\b.*\bto\b/,
      names: 'no', words: set('travel percent roles something commit stays overnight include includes field visits requires require required up time work purposes business annually domestic domestically needed usa across least'),
      read(q, me) {
        const [share, more] = numbers(q.low);
        if (more !== undefined) return leave('It names more than one amount.');
        if (share === undefined && /overnight|visits/.test(q.low) && +me.travel > 0) return leave('It does not say how much.');
        if (share === undefined) return say(+me.travel > 0 ? 'yes' : 'no');
        const open = /\d+ ?% ?\+|\+ ?%|at least|\d\+/.test(q.low);
        return share > +me.travel ? say('no') : open ? leave('It may be more than you said.') : say('yes');
      } },
    { topic: 'start', needs: 'start',
      core: /\bstart\b|\bnotice period\b|\bavailable to (start|begin)\b|\bhow soon\b|\bsoonest\b|\b(?:start|starting) date\b|\bwhen\b.*\bjoin @co\b/, not: /\bintern|\bmonths?\b|\byear\b|\bstarting (pay|rate|salary|hourly)\b|\brate\b|\bif (?!offered|you were offered|hired|selected)|\bdate of\b|\bprevious\b|\bcompany start\b|\bdid\b|\bstart time\b|\bpast\b|\bend date\b|\bshift\b/,
      twice: true, need: /\bwhen\b|\bsoon(est)?\b|\bnotice\b|\bearliest\b|\bstart(ing)? date\b/,
      words: set('first starting notice how associate start begin when soon notice period earliest date possible new work working availability would official if join soonest want hired selected desired preferred if-offered offered looking official could expected could'),
      read(q, me) {
        const days = +me.start, spoken = { 0: 'Right away', 7: 'One week after an offer', 14: 'Two weeks after an offer', 30: '30 days after an offer', 60: '60 days after an offer' }[days];
        if (q.kind === 'date' || !spoken) return leave('It wants a date.');
        if (!q.options.length) return /\bdate\b/.test(q.low) && days ? { text: spoken } : { text: spoken };
        const read = (all) => { const text = all.replace(/ (?:after|from|of) (?:an? |the )?(?:job )?offer(?: acceptance| letter)?$/, ''); if (/immediate|right away|asap|^now$|no notice/.test(text)) return 0; const n = countWords(text).match(/^(?:in |within )?(\d+) (day|week|month)s?(?: notice)?$/); return n ? { day: 1, week: 7, month: 30 }[n[2]] * n[1] : ''; };
        return mean(days, read);
      } },
    { topic: 'pay', needs: 'pay',
      core: /\b(salary|salaries|pay|compensation|wage|hourly rate|pay rate|rate)\b/, need: /\b(targeted|desired|preferred|expect|expected|expectation|expectations|requirement|requirements|looking for|target|targeting|seeking|want)\b/,
      not: /\bnumerical\b|\bcurrency\b|\bcurrent|\bpresent (salary|pay)|\b(previous|last|history|range for this|listed|accept|align|between|total|monthly|month|bonus|ote|equity|commission|gross|net|eur|gbp|cad|brl|mxn|rmb|inr|sgd|aud|per day|daily|if|within|negotiable)\b|[€£]|\$\d/,
      words: set('use numeric values only numbers next base targeted make salary salaries annum mention share base-salary preferred expect pay compensation wage wages hourly hour annual annually yearly year per base rate range desired expected expectation expectations looking target targeting seeking usd usa amount minimum dollars'),
      read(q, me) {
        const { amount, unit } = me.pay || {};
        if (!amount || !/^(hour|year)$/.test(unit)) return leave(ASKED);
        const byHour = /\bhour/.test(q.low), byYear = /\b(annual|annually|year|yearly|annum|base)\b/.test(q.low) || byHour && /\bsalary\b/.test(q.low), asks = byHour === byYear ? '' : byHour ? 'hour' : 'year', digits = q.kind === 'number' || /\bnumeric|\bnumbers only\b/.test(q.low);
        if (/\bminimum\b/.test(q.low)) return leave('It asks for the least you would take.');
        if (asks && asks !== unit) return leave(`It asks for pay per ${asks}. You gave it per ${unit}.`);
        if (q.options.length) {
          const hourly = (option) => /hour|\/ ?hr/i.test(option);
          if (q.options.some(hourly) && !q.options.every(hourly)) return { pick: unit === 'hour' ? null : pickBucket(amount, q.options.map((option) => hourly(option) ? '0' : option)) };
          const big = q.options.every((option) => numbers(plainEnglish(option).replace(/,/g, '').replace(/(\d)k\b/gi, '$1000')).some((n) => unit === 'year' ? n >= 10000 : n < 200));
          return { pick: big ? pickBucket(amount, q.options) : null };
        }
        if (digits) return asks ? { text: String(amount) } : leave('It does not say per hour or per year.');
        return { text: unit === 'hour' ? `$${amount} per hour` : `$${amount.toLocaleString('en-US')} per year` };
      } },
    { topic: 'education', needs: 'education', numbers: /./,
      core: /\bhighest\b.*\b(education|degree|qualification)\b|\b(high ?school|ged|associate'?s?|bachelor'?s?|master'?s?|juris doctor|ph\.?d)\b/,
      not: /\bmajor\b|\bgpa\b|\bin (?!education)|\byears?\b|\bexperience\b|\benrolled\b|\bpursuing\b|\bexpect|\bcurrently\b|\bif\b|\bscrum\b|\blist\b|\bteach/,
      words: set("highest level education degree degrees diploma completed attained achieved obtained earned high school highschool ged g.e.d associate associate's associates bachelor bachelor's bachelors master master's masters phd higher equivalent least minimum graduate graduated qualification complete selection finished juris doctor foreign ph d"),
      read(q, me) {
        const mine = RANK.indexOf(me.education);
        if (/\bhighest\b/.test(q.low)) return q.options.length ? { pick: pickMeaning(me.education, q.options, levelOption) || (() => { const top = q.options.flatMap((option, i) => { const text = plainOption(option); return / or (higher|above)$/.test(text) && mine >= RANK.indexOf(degreeIn(text)) && degreeIn(text) ? [i] : []; }); return top.length === 1 ? top : null; })() } : { text: { none: '', highschool: 'High school diploma or GED', associate: 'Associate degree', bachelor: "Bachelor's degree", master: "Master's degree", doctorate: 'Doctorate' }[me.education] };
        const asked = ['highschool', 'associate', 'bachelor', 'master', 'doctorate'].filter((level) => ({ highschool: /high ?school|\bged\b|g\.e\.d/, associate: /\bassociate/, bachelor: /\bbachelor/, master: /\bmaster/, doctorate: /ph\.?d/ })[level].test(q.low));
        if (/juris/.test(q.low)) return me.education === 'doctorate' ? leave('It asks for one kind of doctorate.') : say('no');
        if (!asked.length || (/\bequivalent\b/.test(q.low) && asked[0] !== 'highschool')) return leave('It asks for more than your level.');
        return say(mine >= RANK.indexOf(asked[0]) ? 'yes' : 'no');
      } },
    { topic: 'worked', needs: 'worked', here: true, names: true,
      core: /\b(worked|employed|employee|work|employment|contractor)\b/, need: /@co|\b(this|our|the) (company|organization)\b|\bwith us\b|\bfor us\b|\bhere\b|\bus before\b|\bformer employee\b/,
      not: /\brelati|\bfamily\b|\bfriend|\brefer|\bauthorized\b|\bsponsor|\blegally\b|\beligible\b|\bwilling\b|\bable to\b|\bwhy\b|\bwhen\b|\bwhere\b|\bprovide\b|\bif\b|\bknow\b|\bcurrent employer\b|\bpartner\b|\bcustomer\b|\bclients?\b|\bagreement\b|\bgovernment\b|\bnon|\bhow\b|\blike to\b|\bwant\b|\bcontact\b|\bapplied\b|\binterview|\brelated\b|\bspouse\b|\banyone\b|\bsomeone\b|\boffered\b|\bvendor\b|\bvolunteer|\bcapacity to\b|\bproduct|\bopportunity to\b|\bconsent\b|\backnowledge\b|\bmanage|\bus\b(?! before)(?<!with us|for us)/,
      words: set('contingent worker any freelance retail corporate shifts performed services direct hire onsite vendor worked work working employed employee employees employment hired former formerly current previously previous ever before past now either directly contractor consultant intern temp temporary agency agencies through staffing subsidiary subsidiaries affiliate affiliates affiliated entity entities business unit companies parent sister part parttime fulltime capacity length history rehire including prior one other their existing acquired consulted consultant interned locations location'),
      read(q, me) {
        const only = /\b(currently|now|current)\b/.test(q.low) && !/\b(ever|previously|former|formerly|past|before|previous)\b/.test(q.low);
        if (q.named && me.worked !== 'never') return leave('It names other companies too.');
        // a brand we don't know: "Have you worked at Roche?". Named sister companies are fine, the person's No covers those
        if (q.named && !(/@co/.test(q.low) && SISTER.test(q.low))) return leave('It names another company.');
        const read = (text) => /\b(never|not|new to)\b|^no$/.test(text) ? 'never' : /\b(former|previous|previously|past|have been employed|yes)\b/.test(text) ? 'before' : /\bcurrent(ly)?\b/.test(text) ? 'now' : '';
        if (q.options.length && !q.options.every((option) => /^(yes|no|y|n|si)$/.test(plainOption(option)))) {
          const yes = q.options.map(plainOption);
          if (yes.some((text) => /^no$/.test(text)) && me.worked === 'never') return say('no');
          return mean(me.worked, read);
        }
        if (me.worked === 'never') return say('no');
        if (me.worked !== 'before' && me.worked !== 'now') return leave('It depends on how you worked there.');
        if (only) return say(me.worked === 'now' ? 'yes' : 'no');
        return /\b(contractor|intern|agency|agencies|temp|subsidiar|affiliate|fulltime|parttime|consultant)/.test(q.low) && !/\bemploye|@co(, inc)? or (any|one|its)\b/.test(q.low) ? leave('It asks how you worked there.') : say('yes');
      } },
    { topic: 'applied', needs: 'applied', here: true, names: true,
      core: /\b(applied|interviewed|interview)\b/, need: /@co|\b(this|our|the) (company|organization)\b|\bwith us\b|\bhere\b/,
      not: /\bworked\b|\bemployed\b|\bwhen\b|\bif\b|\bother\b|\bwhy\b|\baccommodation|\bcomfortable\b|\bconsent\b|\brecord|\bprocess\b|\bskills\b/,
      words: set('applied interviewed ever previously before past subsidiary subsidiaries affiliate affiliates affiliated companies prior job work with last within'),
      read: (q, me) => q.named && (me.applied !== 'no' || !SISTER.test(q.low) || !/@co/.test(q.low)) ? leave('It names other companies too.') : me.applied === 'yes' && !/\bapplied\b/.test(q.low) ? leave('You said you applied, not that you had an interview.') : say(me.applied) },
    { topic: 'relatives', needs: 'relatives', here: true, names: true,
      core: /\bknow anyone\b|\b(relatives?|family members?|friends?|family|related to)\b/, need: /@co|\b(this|our|the) (company|organization|location)\b|\bwith us\b|\bhere\b|\bfor us\b/,
      not: /\bif\b|\bfull name\b|\blist\b|\bname of\b|\bgovernment\b|\bcustomer|\bhear\b|\bcommit|\bbusiness relationship\b|\brefer/,
      words: set('persons whom names relative relatives family member members friend friends related someone anyone know work works working employed employee employees domestic partner partners spouse parent child sibling in-law household close personal relationship relationships romantic other one who former immediate actively affiliates affiliate subsidiaries subsidiary location'),
      read(q, me) {
        if (me.relatives === 'no') return q.named && !(/@co/.test(q.low) && SISTER.test(q.low)) ? leave('It names another company.') : say('no');
        if (q.named || !/@co|\bcompany\b|\borganization\b|\bus\b/.test(q.low)) return leave('It names other companies or one location.');
        const kin = /\brelative|\bfamily\b|\brelated\b/.test(q.low), pals = /\bfriend/.test(q.low);
        return me.relatives === 'relative' ? /\bknow anyone\b/.test(q.low) ? say('yes') : kin && !/\bimmediate/.test(q.low) ? say('yes') : leave('It asks about one kind of relative.') : pals ? say('yes') : leave('You said a friend works there.');
      } },
    { topic: 'referral', needs: 'referral', here: true,
      core: /\breferred\b|\brefer you\b/, not: /\bname\b|\bwho\b|\bif\b|\blist\b|\bagency\b|\bhow\b|\bemail\b|\bprovide\b/,
      words: set('referred refer current employee employees team member someone anyone works work former existing one'),
      read: (q, me) => me.referral === 'no' ? say('no') : leave('It wants the name too.') },
    { topic: 'hear', needs: 'heard', here: true,
      core: /\bhow did you (first )?(hear|learn|find out|find|discover)\b|\bwhere did you (first )?(hear|learn|find|see)\b|\bhow (have|had) you heard\b/, not: /\bas an employer\b|\bwhy\b|\bculture\b|\bto (use|code|do|drive)\b|\bskill|\bother:|\bbefore applying\b.*\bwhat\b/,
      words: set('before applying listing how where hear heard learn learned find found out discover see first about us @co career careers before vacancy posting @co/@co advertised'),
      read(q, me) {
        const want = plainOption(me.heard), name = new RegExp(`(^|[^a-z])${escape(want)}(?:\\.com)?($|[^a-z])`);
        if (!q.options.length) return { text: me.heard, okFollow: true };
        const texts = q.options.map((option) => plainEnglish(option).toLowerCase());
        const whole = texts.flatMap((text, i) => text.replace(/\.com$/, '').trim() === want ? [i] : []);
        const hits = whole.length ? whole : texts.flatMap((text, i) => name.test(text) && !/\bnot\b|\bother than\b|\brecruiter\b|\bmessage\b|\bcompany post\b/.test(text) ? [i] : []);
        if (hits.length || !BOARDS.test(want) && texts.some((text) => text.includes(want) || /job (board|site|search|aggregator)|third-party|career platform|search engine|online/.test(text))) return { pick: hits.length === 1 ? hits : null, okFollow: true };
        // a job board that isn't on the list itself is their one "Job board", unless the list has another name for the same thing
        const board = texts.flatMap((text, i) => /^(?:an? |other |online |internet |external )*job ?(?:board|site)s?\b/.test(text.trim()) ? [i] : []);
        if (board.length === 1 && !hits.length && BOARDS.test(want) && !texts.some((text, i) => i !== board[0] && (text.includes(want) || /job (board|site|search|aggregator)|third-party|career platform|search engine|online|internet|\bweb\b|social media/.test(text)))) return { pick: board, okFollow: true };
        return leave('Your answer is not on their list.');   // "Other" is only right when nothing on the list says it in other words, and that we can't tell
      } },
    { topic: 'employed', needs: 'employed', core: /^(are you )?(currently |presently |now )?(employed|working)( now| currently| right now)? ?\??$|^do you (currently |now )?have a job( now)? ?\??$/, words: set('employed working right'),
      read: (q, me) => say(me.employed) },
    { topic: 'employed', needs: 'contactBoss', core: /\b(may|can|could) we contact (your |the )?(current|present) employer\b|\b(authorize|permit|allow) us to contact your (current|present) employer\b|\bcontact your (current|present) employer\b/, not: /\bprevious|\bpast|\bprior\b|\bif\b|\bnot\b|\breason\b|\bwhen\b|\bformer\b/, words: set('contact may authorize permit allow regarding employment current present employer reference okay ok mind'),
      read: (q, me) => /\bmind\b/.test(q.low) ? leave('It is turned round.') : me.employed === 'no' ? leave('You said you have no job now.') : say(me.contactBoss) },
    { topic: 'noncompete', needs: 'noncompete',
      core: /\bnoncompete\b|\bnonsolicit\b|\brestrictive covenants?\b|\bagreement\b.*\bthat (?:would|could|may|might) (?:in any way )?(?:restrict|limit|prevent) your ability to work\b/, not: /\bwilling\b|\bagree to\b|\bif\b|\bexperience\b|\blitigat|\bwhat\b|\bdescribe\b/,
      words: set(`effect accepting offer prevents prohibits working prohibit non-disclosure includes noncompete nonsolicit nondisclosure confidentiality restrictive covenant covenants agreement agreements restriction restrictions similar other another bound subject signed under party active existing current former previous prior past employer employers third entered into
        limit limits restrict prevent potentially ability work working would could affect prohibit duties performing perform employment post-employment obligation obligations contractual contract such might impact activities joining contains covenants still including type entity way e g limited employment-related`),
      read: (q, me) => /confidential|nondisclosure|post-employment|\bcontract\b/.test(q.low) && me.noncompete === 'none' && !/\bsimilar\b|\bthat (?:could|would|may|might) (?:potentially )?(?:limit|affect|restrict|prevent)\b/.test(q.low) ? leave('It asks about more than a non-compete.') : me.noncompete === 'has' && /\bcurrent employer\b/.test(q.low) && !/\b(former|past|previous)\b/.test(q.low) ? leave('It asks about one employer.') : me.noncompete === 'has' && /\b(would|will|prevents?|prohibits?)\b/.test(q.low) ? leave('Only you know if yours gets in the way of this job.') : say(me.noncompete === 'has' ? 'yes' : 'no') },
    { topic: 'clearance', needs: 'clearance',
      core: /\bclearances?\b/, not: /\bobtain|\beligib|\bwilling\b|\bpast\b|\bexplain\b|\bsale\b|\bcjis\b|\bif\b|\bheight\b|\bever\b|\bcustoms\b|\bpublic trust\b|\bdescribe\b/,
      words: set('security clearance clearances active secret top confidential level above higher usa government minimum ts sci ts/sci dod'),
      read(q, me) {
        const mine = CLEAR.indexOf(me.clearance);
        if (q.options.length && !q.options.every((option) => /^(yes|no|y|n|si)$/.test(plainOption(option)))) {
          const read = (text) => /\bexpired\b|\bother\b/.test(text) ? '' : clearIn(text);
          return mean(me.clearance, read);
        }
        const asked = clearIn(q.low);
        if (!asked) return q.options.length || /^(do|have|are)\b/.test(q.low) ? say(mine > 0 ? 'yes' : 'no') : leave('It wants the level.');
        if (/\bwhat\b|\bwhich\b/.test(q.low)) return leave('It wants the level.');
        return mine < CLEAR.indexOf(asked) ? say('no') : mine === CLEAR.indexOf(asked) || /above|higher/.test(q.low) ? say('yes') : leave('Yours is another level.');
      } },
    { topic: 'veteran', needs: 'veteran', self: true,
      core: /\bactive[- ]duty military\b|\bmilitary experience\b|\bveteran\b|\barmed forces\b|\bserved in the (usa )?military\b|\bmilitary (status|service)\b|\bveteranstatus\b/,
      not: /\bspouse\b|\bpartner\b|\bfamily\b|\bcanad|\baustral|\buk\b|\bdischarge|\bexplain\b|\bdisabled veteran\b|\bbranch\b|\bexperience (with|in)\b|\bchild\b|\bdate\b|\bhousehold\b|\bcampaign\b/,
      words: set('veteran veterans veteranstatus protected status military armed forces usa member active duty active-duty served serve service ever self-identification voluntary identify identification best based if former invitation self-identify experience previous any'),
      read(q, me) {
        const read = (text) => {
          if (/\bspouse\b/.test(text)) return '';
          const no = /^no\b|\bnot an?\b|\bnever\b|\bnot a protected\b|\bnon-?veteran\b|\bdid not serve\b|^neither\b|\bdo not\b/.test(text);
          if (/\bveteran\b/.test(text) && /\bnot an? protected|\bdo not belong|\bnot\b.*\bprotected\b/.test(text) && /^(i am a|yes|i identify as a|veteran)\b/.test(text)) return 'other';
          if (no) return 'never';
          return /\bprotected\b|\bone or more\b/.test(text) ? 'protected' : /^yes$|^yes i am a veteran|^i am a veteran$|^veteran$/.test(text) ? 'yes' : '';
        };
        if (me.veteran === 'decline') return mean('decline', read);
        if (!q.options.length || q.options.every((option) => /^(yes|no|decline)$/.test(yesNo(option)) && !/protected/.test(plainOption(option)))) {
          if (/\bprotected\b/.test(q.low) && me.veteran === 'other') return say('no');
          if (/\bexperience\b/.test(q.low) && me.veteran === 'decline') return leave('There is no way to decline here.');
          if (/\bactive[- ]duty\b/.test(q.low) && !/\bveteran\b/.test(q.low) && me.veteran !== 'never') return leave('It asks if you serve now.');
          return /\bwhat\b|\bstatus\b/.test(q.low) && !q.options.length ? leave('It wants your status in words.') : say(me.veteran === 'never' ? 'no' : 'yes');
        }
        const kinds = q.options.map((option) => DECLINE.test(plainOption(option)) ? 'decline' : read(plainOption(option)));
        return mean(kinds.includes(me.veteran) ? me.veteran : me.veteran === 'other' && !kinds.includes('other') && kinds.includes('yes') ? 'yes' : me.veteran === 'protected' && kinds.includes('yes') ? 'yes' : me.veteran, read);
      } },
    { topic: 'disability', needs: 'disability', self: true,
      core: /\bdisabilit(y|ies)\b|\bdisabilitystatus\b/, not: /\baccommodat|\binterview\b|\bveteran\b|\binsurance\b|\bcommitted\b|\bexperience\b|\bbenefits?\b|\bnot\b|\bserved\b|\bwithout\b|\bspouse\b|\bsupport/,
      words: set(`kind say activity non-visible previously disability disabilities status chronic condition physical visual auditory cognitive mental emotional sensory other substantially limits one more major life activities including mobility communication seeing hearing speaking learning person living identify self-identification voluntary form cc-305 had ever past history
        impairment individual consider live outlined ada yourself medical defined differences visible invisible affect ability participate society equitably voluntary-self-identification disabilitystatus limit limited having`),
      read(q, me) {
        const read = (text) => /^yes\b|^i (have|identify as having) a disability|^i am (a person )?living with/.test(text) ? NOT.test(text.replace(/^yes\b/, '')) ? '' : 'yes' : /^no\b|^i do(n't| not) have a disability|^i am not\b/.test(text) ? 'no' : '';
        return !q.options.length ? me.disability === 'decline' ? leave('There is no way to decline here.') : say(me.disability) : me.disability === 'yes' && /\b(physical|mental|visual|visible|invisible) disabilit/.test(q.low) && !/\bor\b/.test(q.low) ? leave('It asks about one kind of disability.') : mean(me.disability, read);
      } },
    { topic: 'trans', needs: 'trans', self: true, twice: true, core: /\btransgender\b/, not: /\blgbt|\bsupport|\ballies\b|\bgender identity\b/, words: set('identify transgender describe person yourself identification as'),
      read(q, me) { const read = (text) => /^yes$|^yes i (am|identify as) transgender$/.test(text) ? 'yes' : /^no$|^no i (am not|do not identify as) transgender$/.test(text) ? 'no' : ''; return q.options.length ? mean(me.trans, read) : me.trans === 'decline' ? leave('There is no way to decline here.') : say(me.trans); } },
    { topic: 'orientation', needs: 'orientation', self: true, core: /\bsexual orientation\b/, not: /\btransgender\b|\bif you\b/,
      words: set('sexual orientation most closely describe identify voluntary self-identification mark apply identity how one'),
      read: (q, me) => mean(me.orientation, (text) => /\b(heterosexual|straight)\b/.test(text) ? 'straight' : /\bbisexual\b/.test(text) ? 'bisexual' : /\b(gay|lesbian|homosexual)\b/.test(text) ? 'gay' : '') },
    { topic: 'orientation', needs: 'orientation', self: true, core: /\b(2s)?(lgbt\w*)\b/, need: /\b(member|part|identify)\b/, not: /\bif\b|\bally|\ballies\b|\bhow\b|\bsupport/, words: set('lgbtiq+ lgbti+ 2slgbtqia lgbt lgbtq lgbtq+ lgbtqia+ lgbtqia lgbt2qia+ 2slgbtqia+ member part community identify consider optional'),
      read(q, me) {
        if (me.orientation === 'decline') return mean('decline', () => '');
        return leave('Only you know this.');   // never worked out from the other answers about themselves
      } },
    { topic: 'pronouns', needs: 'pronouns', self: true, core: /\bpronouns?\b/, not: /\bif\b.*\bnot listed\b|\bother pronoun/,
      words: set('she her hers he him his they them theirs ze zir optional personal pronoun pronouns preferred gender share use to help address respectfully throughout process how should refer third person prefer like would specify if they/them/theirs she/her/hers he/him/his'),
      read(q, me) {
        if (!q.options.length) return me.pronouns === 'decline' ? leave('There is no way to decline here.') : { text: { he: 'He/him', she: 'She/her', they: 'They/them' }[me.pronouns] };
        return mean(me.pronouns, (text) => { const kinds = [/\bhe\b|\bhim\b/.test(text) && 'he', /\bshe\b|\bher\b/.test(text) && 'she', /\bthey\b|\bthem\b/.test(text) && 'they'].filter(Boolean); return kinds.length === 1 && !/\blisted\b/.test(text) ? kinds[0] : ''; });
      } },
    { topic: 'gender', needs: 'gender', self: true, twice: true, core: /\bgender\b|\bsex\b/, not: /\bpronoun|\btransgender\b|\borientation\b|\bequality\b|\bif you\b|\bassigned\b/,
      words: set('options closely say gender sex identity identify describe voluntary self-identification mark apply how one yourself most legal optional with'),
      read(q, me) {
        if (!q.options.length) return me.gender === 'decline' ? leave('There is no way to decline here.') : { text: { man: 'Man', woman: 'Woman', nonbinary: 'Non-binary' }[me.gender] };
        return mean(me.gender, (text) => { const bare = text.replace(/\bincl\w*\.? .*$/, '').replace(/\(.*$/, ''); return /\btrans/.test(bare) ? '' : /\bnon-?\s?binary\b/.test(bare) ? 'nonbinary' : /\b(woman|female|mujer|femenino)\b/.test(bare) ? 'woman' : /\b(man|male|hombre|masculino)\b/.test(bare) ? 'man' : ''; });
      } },
    { topic: 'race', needs: 'race', self: true, core: /\brace\b|\bracial\b|\bethnic(ity)?\b|\bhispanic\b|\blatin[oax]\b/, not: /\bnot\b|\btwo or more race\/|\bif you\b|\bselected\b|\btribe\b|\bequity\b|\bcar\b/,
      words: set('national heritage cultural confirm check group identity only social construct no monolith refers people person cultural history spanish-speaking latin american countries race racial ethnic ethnicity ethnicities background identify identification hispanic latino latina latinx latinos describe mark apply how one more if than most represent represents closely check voluntary self-identification category option origin descent spanish with'),
      read(q, me) {
        const declined = me.race === 'decline', mine = declined ? [] : [me.race].flat();
        const hispanic = /\bhispanic\b|\blatin/.test(q.low) && !/\brace\b|\bracial\b/.test(q.low);
        const read = (text) => {
          const bare = text.replace(/\bnot (of )?hispanic( or latin\w*)?( origin)?|\bnon-? ?hispanic( or latin\w*)?/g, ' ').replace(/ a person having .*$| a person of .*$/, ' ');
          if (/\btwo or more\b|\bmixed\b|\bmulti/.test(bare)) return 'two';
          const kinds = [[/\bwhite\b|\bcaucasian\b/, 'white'], [/\bblack\b|\bafrican american\b|\bof african\b/, 'black'], [/\bhispanic\b|\blatin/, 'hispanic'], [/\bhawaiian\b|\bpacific\b/, 'pacific'], [/\balaska|\bnative american\b|\bamerican indian\b|\bindigenous\b/, 'native'], [/\bmiddle eastern\b/, 'mena'], [/\bindian\b|\basian?\b/, 'asian']].filter(([pattern]) => pattern.test(bare)).map(([, kind]) => kind);
          return kinds.length === 1 ? kinds[0] : kinds.join() === 'pacific,native' && /hawaiian/.test(bare) && !/american indian|alaska/.test(bare) ? 'pacific' : '';
        };
        if (hispanic) {
          const kinds = q.options.map((option) => { const text = plainOption(option); return DECLINE.test(text) ? 'decline' : /^no\b|\bnot (of )?hispanic/.test(text) ? 'no' : /^yes\b|^hispanic/.test(text) ? 'yes' : ''; });
          if (!q.options.length) return declined ? leave('There is no way to decline here.') : say(mine.includes('hispanic') ? 'yes' : 'no');
          const want = declined ? 'decline' : mine.includes('hispanic') ? 'yes' : 'no', hits = kinds.flatMap((kind, i) => kind === want ? [i] : []);
          return { pick: hits.length === 1 ? hits : null };
        }
        if (!q.options.length) return leave('It wants your own words.');
        if (!/\brac/.test(q.low) && q.options.some((option) => /not (of )?hispanic/.test(plainOption(option))) && q.options.length <= 4 && !declined) return { pick: (() => { const hits = q.options.flatMap((option, i) => (/\bnot (of )?hispanic/.test(plainOption(option)) ? !mine.includes('hispanic') : /hispanic/.test(plainOption(option)) && mine.includes('hispanic')) ? [i] : []); return hits.length === 1 ? hits : null; })() };
        if (declined) return mean('decline', read);
        return mine.length > 1 && !q.many ? mean('two', read) : mean(mine, read);
      } },
    { topic: 'sms', needs: 'sms', skip: (low) => /\b(want|like|wish|prefer|choose|please) to (opt|stop|unsubscribe)|\bopt(ing)? out of\b/.test(low) && !/\byou (can|may) (opt|stop)/.test(low),
      core: /\b(sms|text messages?|texts?|text you)\b/, need: /\b(consent|receive|agree|opt|may we|can we|would you like|permission|like to)\b/,
      not: /\bmarketing|\bpromotion|\bwhatsapp\b|\btalent community\b|\bother (related )?job|\bopportunities\b|\boffers\b|\bnews|\bif\b|\bemail\b|\bscreening tool\b|\bphone calls?\b|\bai\b|\bprivacy\b|\bterms\b/,
      words: set(`sms text texts message messages consent receive receiving agree opt opt-in permission give like updates about regarding related interview scheduling status application logistics recruiting recruitment purposes hiring process number phone mobile provided provide above during quick
        yes selecting select press reply stop cancel standard msg/data msg data rates message frequency varies apply help end unsubscribe out up order communications notifications use communicate step next steps via schedule send relation reminders reminder recruiter recruiters anytime opt-out opting replying want requests receipt`),
      read: (q, me) => q.options.length === 1 ? leave('You tick this yourself.') : say(me.sms) },
    { topic: 'language', needs: 'languages',   // "Do you speak any languages other than English?"
      core: /^(?:other than|besides|in addition to|aside from) english,? what (?:other )?languages? do you speak(?: fluently)?\??$|^(?:do you speak any|what|which) (?:other |additional )?languages? (?:do you speak )?(?:fluently )?(?:other than|besides|in addition to|aside from) (?:the )?english(?: language)?\s*\??(?: (?:please )?list (?:them|it) below\.?)?(?: if not,? (?:please )?(?:type|enter|write) n\/a\.?)?[ ?]*$|^are you (?:proficient|fluent) in (?:any )?(?:other |additional )?languages? ?s? other than english\??$/,
      words: set('english speak fluently fluent proficient languages language other than besides addition aside additional list below type enter write n if not'),
      read(q, me) {
        const asks = /^are you\b/.test(q.low);
        if (!Array.isArray(me.languages) || q.options.length && !asks) return leave(ASKED);
        const fluent = asks || /\bfluent/.test(q.low), other = me.languages.filter((each) => !/^english$/i.test(each.name) && (!fluent || /^(native|fluent)$/.test(each.level))).map((each) => each.name);
        if (!other.length && me.languages.fluentOnly && !fluent) return leave('It does not say how well.');   // they told us what they speak fluently, not what they speak a little
        if (asks) return say(other.length ? 'yes' : 'no');
        return { okFollow: !other.length, text: other.length ? other.join(', ') : /\bn\/a\b/.test(q.low) ? 'N/A' : /^do you\b/.test(q.low) ? 'No' : 'None' };
      } },
    { topic: 'language', needs: 'languages',
      core: new RegExp(`\\b(${LANGUAGES.join('|')})\\b|\\blanguages?\\b`), need: /\b(speak|fluent|fluently|language|languages|proficien\w*|bilingual|communicate|spoken|native)\b/,
      not: /\bprogramming\b|\bcoding\b|\bfirst language\b|\bother than\b|\blegal\b|\bcertif|\bteach|\btranslat|\bif\b|\blevel where\b|\bexperience\b|\byears\b|\bhow proficient\b|\bdocuments\b|\bin addition\b|\bquery\b|\bsign language\b|\bbesides\b|\blist\b/,
      words: set(`${LANGUAGES.join(' ')} speak speaking read write written verbal spoken fluent fluently fluency language languages proficient proficiency level bilingual communicate communication professional professionally conversational perform tasks safely effectively both apply how mark rate native business oral requires advanced`),
      read(q, me) {
        if (!Array.isArray(me.languages)) return leave(ASKED);
        const level = (name) => me.languages.find((each) => each.name.toLowerCase() === name)?.level || '', good = (name) => /^(native|fluent)$/.test(level(name));
        const asked = LANGUAGES.filter((name) => new RegExp(`\\b${name}\\b`).test(q.low));
        const yes = q.options.every((option) => /^(yes|no|y|n|si)$/.test(plainOption(option)));
        if (asked.length && yes && !/\bwhat\b|\bhow\b|\bwhich\b|\blevel\b|\brate\b|\bbusiness\b/.test(q.low)) {
          const strong = /\bfluen|\bbilingual\b|\bnative\b|\bproficien|\bprofessional/.test(q.low);
          if (/\bnative\b/.test(q.low)) return leave('It asks for a native speaker.');
          const know = asked.map((name) => good(name) ? 'yes' : !level(name) || strong && level(name) === 'basic' ? 'no' : '');
          if (know.includes('')) return leave('It does not say how well.');
          if (know.every((each) => each === know[0])) return say(know[0]);
          return /\band\b|\bbilingual\b|\//.test(q.low) && !/\bor\b/.test(q.low) ? say('no') : /\bor\b/.test(q.low) ? say('yes') : leave('It names several languages.');
        }
        if (asked.length === 1 && q.options.length > 2) {
          const mine = level(asked[0]);
          const read = (text) => { const kinds = [[/\bnative\b/, 'native'], [/\bfluent\b|\bfull professional\b/, 'fluent'], [/\bintermediate\b/, 'intermediate'], [/\bbasic\b|\bbeginner\b|\belementary\b/, 'basic'], [/^no(ne)?\b|\bno (proficiency|knowledge)\b|do not speak|not proficient/, 'none']].filter(([pattern]) => pattern.test(text)).map(([, kind]) => kind); return kinds.length === 1 ? kinds[0] : kinds.includes('native') && kinds.includes('fluent') ? 'both' : ''; };
          const kinds = q.options.map((option) => read(plainOption(option))), want = mine || 'none';
          return { pick: [want, /native|fluent/.test(want) ? 'both' : ''].map((each) => kinds.flatMap((kind, i) => each && kind === each ? [i] : [])).find((hits) => hits.length === 1) || null };
        }
        if (!asked.length && q.many && /\bwhich\b|\bwhat\b|\bselect\b|\blanguages\b/.test(q.low) && !/\bother\b/.test(q.low)) {
          const strong = /\bfluen/.test(q.low), mine = me.languages.filter((each) => !strong || /^(native|fluent)$/.test(each.level)).map((each) => each.name.toLowerCase());
          if (!strong && me.languages.some((each) => each.level === 'basic')) return leave('It does not say how well.');
          const texts = q.options.map(plainOption), pick = mine.map((name) => texts.indexOf(name));
          return pick.length && pick.every((i) => i >= 0) ? { pick } : leave('Not every language you speak is on the list.');
        }
        if (!asked.length && !q.options.length && /\bfluent/.test(q.low) && /\b(what|which)\b/.test(q.low) && !/\bother\b|\bhow\b|\blevel\b/.test(q.low)) return { text: me.languages.filter((each) => /^(native|fluent)$/.test(each.level)).map((each) => each.name).join(', ') };
        return leave('It wants your own words.');
      } },
    { topic: 'place', needs: 'state', at: true,
      core: /\b(located|based|live|living|reside|residing|resident)\b.*\bin\b/, need: /\busa\b|\b(?:in|of) (?:the state of )?[a-z]/,
      not: /\brelocat|\bcommut|\bwilling\b|\bnear\b|\bwithin\b|\barea\b|\bwhich\b|\bwhat\b|\bwhere\b|\bif\b|\bcity\b|\bcounty\b|\bauthorized\b|\bcitizen\b|\bplan\b|\bprovince\b|\bmetro|\bdc\b|\bfacility\b|\boutside\b|\bpermanent resident\b/,
      words: set('located based live living reside residing resident state usa physically remote reliably related sub-questions one countries planning work working'),
      cut: (low) => [...stateNames, ...COUNTRIES].reduce((text, name) => text.replaceAll(new RegExp(`\\b${name}\\b`, 'g'), ' '), low),
      read(q, me) {
        const states = statesIn(q.low), usa = /\busa\b/.test(q.low), lands = COUNTRIES.filter((name) => new RegExp(`\\b${name}\\b`).test(q.low));
        if (lands.length) return !me.state || states.length ? leave('Only you know this.') : say(usa ? 'yes' : 'no');
        if (states.length === 1 && !usa) return say(STATES[me.state]?.toLowerCase() === states[0] ? 'yes' : 'no');
        return usa && !states.length && me.state ? say('yes') : leave('Only you know this.');
      } },
    { topic: 'years', needs: 'skills', numbers: /./, any: true,
      core: /\b(how many years|years of|\d\+? years?|\d ?\+? ?(?:or more )?years?)\b/, need: /\byears?\b/,
      not: /\bage\b|\bold(er)?\b|\bdegree\b|\blicen|\bif\b|\bconvict|\bdriving\b|\bmanag|\blast\b|\bpast\b|\bnot\b|\brecent\b|\bwithout\b|\binclud/,
      words: new Set(),
      read(q, me) {
        if (!Array.isArray(me.skills)) return leave(ASKED);
        const { how, least, topic } = yearsIn(q.low);
        // saved twice with different years, or without a number: nobody knows which one is right
        const saved = topic ? me.skills.filter((each) => skillKey(String(each.name)) === topic) : [], years = [...new Set(saved.map((each) => /^\d+(?:\.\d+)?$/.test(String(each.years ?? '').trim()) ? +each.years : NaN))];
        if (saved.length && !saved.every((each) => savedAs(String(each.name), meant(topic, q)))) return leave('This word can mean more than one thing.');
        if (!saved.length || (!how && !least)) return leave('Your skills do not have this one by this name.');
        if (years.length > 1 || !(years[0] <= 99)) return leave('Your skills do not say how many years for sure.');
        if (least) return /\bexactly\b|\d ?- ?\d/.test(q.low) ? leave('It asks for a range.') : say(years[0] >= +least[1] ? 'yes' : 'no');
        if (q.options.length) {
          const pick = pickBucket(years[0], q.options, /year|month/), chosen = pick && plainOption(q.options[pick[0]]);
          // "Not 4 years", "4 years in a hospital", "4 years ago": more than a number of years
          return { pick: pick && !/\b(?:not|never|without|\w+n't)\b/.test(chosen) && !adds(chosen.replace(/\b(?:\d+(?:\.\d+)?\+?|years?|yrs?|months?|experience|more|less|than|over|under|plus|least|most|up|fewer|greater|above|below|between|none|minimum|maximum)\b\+?|[<>+]/g, ' '), q.low) ? pick : null };
        }
        return { text: String(years[0]) };
      } }
  ];

  // Topics that are never answered from settings. Named so the panel can say why.
  const NEVER = [
    ['signature', /\bsignature\b|\bsign (here|below)\b|\bi (hereby )?certify\b|\binitials\b|\battest\b|\bfirma\b/, 'You sign this yourself.'],
    ['consent', /\b(privacy|terms|arbitration|acknowledg\w*|i understand|i agree|consent|gdpr|policy|talent (community|pool))\b|\bprivacidad\b/, 'You agree to this yourself.'],
    ['detail', /^if |\bplease (specify|explain|elaborate)\b|^other\b/, 'It goes with the question before it.'],
    ['open', /^(why|describe|tell us|share|what (interests|excites|motivates|makes)|walk us|explain|in \d|how (would|do|have) you|please (describe|share|tell))|^por ?que\b|\bcuentenos\b/, 'In your own words.']
  ];

  // Two questions in one. The same start twice ("do you now, or will you") was joined in tidy() already
  const asksTwice = (low) => (low.match(/\b(are|do|did|have|has|will|would|can|could|were|is) (you|your|we)\b/g) || []).length > 1 || (low.match(/\?/g) || []).length > 1;

  function spanish(raw, company) {
    const text = tidy(String(raw).replace(/([oe])\s?(?:\(a\)|\/a)(?=\W|$)/gi, '$1'), company).low.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u00bf\u00a1?!.,:]/g, ' ').replace(/\s+/g, ' ').trim();
    for (const [pattern, english] of SPANISH) { const hit = text.match(new RegExp(`^${pattern}$`)); if (hit) return typeof english === 'string' ? english : english(...hit); }
    return '';
  }
  const isSpanish = (text) => /[\u00bf\u00a1\u00f1]|\b(usted|para|trabajar|tiene|est[aá]s?|puede|cu[aá]l|cu[aá]ndo|c[oó]mo)\b/i.test(text);

  function classify(question, at) {
    let ask = String(question.ask || '');
    if (isSpanish(ask)) {
      // "Spanish / English": both halves must ask the same
      const halves = ask.split(/\s+[/|]\s+|(?<=\?)\s+(?=[A-Z\u00bf])/);
      if (halves.length === 2) {
        const [one, two] = halves.map((half) => isSpanish(half) ? spanish(half, at.company) : half);
        if (!one || !two) return { why: 'We could not read all of it.' };
        const [a, b] = [one, two].map((half) => classify({ ...question, ask: half }, at));
        return a.rule && a.rule === b.rule && a.q.low === b.q.low ? a : a.rule && a.rule === b.rule && a.rule.topic !== 'permit' && a.rule.topic !== 'sponsor' ? a : { topic: a.topic, why: 'The two languages may not ask the same.' };
      }
      ask = spanish(ask, at.company);
      if (!ask) return { why: 'We do not know this question.' };
    }
    const { low, names, follow, raw } = tidy(ask, at.company);
    const hits = [];
    for (const rule of RULES) {
      if (!rule.core.test(low) || (rule.need && !rule.need.test(low)) || rule.not?.test(low) || rule.skip?.(low) || (rule.head && !rule.head.test(low))) continue;
      if (rule.topic !== 'sponsor' && /\byou (?:\w+ )?(?:require|need)\b/.test(low) && !/\bwithout\b/.test(low)) continue;
      const bare = (rule.cut ? rule.cut(low) : low);
      const q = { low, raw, names, follow, options: (question.options || []).map(String), many: !!question.many, kind: question.kind || '', at, home: [at.city, STATES[at.state]].filter(Boolean).map((each) => each.toLowerCase()) };
      const strange = rule.any ? [] : wordsOf(bare).filter((word) => !PLAIN.has(word) && !rule.words.has(word) && !(/\d/.test(word) && rule.numbers));
      const unknown = rule.names ? strange.filter((word) => !names.has(word) && !word.split('-').every((part) => names.has(part))) : strange;
      const digits = numbers(bare).length && !rule.numbers;
      q.named = strange.length > 0;
      if (rule.strict && !unknown.length) {
        const extra = q.options.flatMap((option) => DECLINE.test(plainOption(option)) || /^(not applicable|n a|other|none|none of (the above|these))$/.test(plainOption(option)) ? [] : wordsOf(rule.cut ? rule.cut(tidy(option, at.company).low) : tidy(option, at.company).low)).filter((word) => !PLAIN.has(word) && !rule.words.has(word) && !OPTION.has(word) && !/^\d+\+?$|^[a-z]{1,3}-?\d[a-z]?\d?$/.test(word));
        if (extra.length) { hits.push({ rule, q, unknown: extra }); continue; }
      }
      if (unknown.length || digits) { hits.push({ rule, q, unknown: unknown.length ? unknown : ['a number'] }); continue; }
      hits.push({ rule, q });
    }
    if (!hits.length && question.options?.length >= 3 && /\b(identify|describes?|categor)/.test(low) && !/\bif\b|\bnot\b/.test(low) && wordsOf(low).every((word) => PLAIN.has(word) || /^(identify|categories|category|apply|one|how|most|closely|yourself|optional|as)$/.test(word))) {
      const race = RULES.find((rule) => rule.topic === 'race'), plain = question.options.map((option) => plainOption(String(option)));
      if ([/\bwhite\b/, /\bblack\b/, /\basian\b/, /\bhispanic\b|\blatin/].every((pattern) => plain.some((text) => pattern.test(text)))) hits.push({ rule: race, q: { low: 'race', raw, names, follow, options: question.options.map(String), many: !!question.many, kind: '', at } });
    }
    const good = hits.filter((hit) => !hit.unknown);
    if (good.length && (!asksTwice(low) || (good.length === 1 && good[0].rule.twice))) {
      const also = good[0].rule.also || [];
      if (good.length === 1 || good.slice(1).every((hit) => also.includes(hit.rule.topic))) return { ...good[0], topic: good[0].rule.topic };
      return { topic: good[0].rule.topic, why: 'It fits more than one of your answers.' };
    }
    if (good.length) return { topic: good[0].rule.topic, why: 'Two questions in one.' };
    const never = NEVER.find(([, pattern]) => pattern.test(low));
    if (never) return { topic: never[0], why: never[2] };
    return hits.length ? { topic: hits[0].rule.topic, why: 'It asks for more than your saved answer says.', unknown: hits[0].unknown } : { why: 'We do not know this question.' };
  }

  function answer(question, saved = {}, at = {}) {
    const left = (topic, why, unknown) => ({ do: 'leave', topic: topic || '', sure: false, why, ...(unknown ? { unknown } : {}) });
    const found = classify(question, at);
    if (!found.rule) return left(found.topic, found.why, found.unknown);
    const { rule, q } = found;
    const me = { ...saved, ...(rule.here ? at.here || {} : {}), state: at.state };
    for (const each of rule.here ? ['heard', 'worked', 'applied', 'relatives', 'referral'] : []) me[each] = at.here?.[each];   // never from the standing answers
    if (UNSET(me[rule.needs])) return left(rule.topic, ASKED);
    if (rule.topic === 'permit' && UNSET(me.sponsor) && /\bwithout\b/.test(q.low)) return left(rule.topic, ASKED);
    if (me[rule.needs] === 'decline' && !q.options.length) return left(rule.topic, 'There is no way to decline here.');
    let out = rule.read(q, me);
    if (!out || out.leave) return left(rule.topic, out?.leave || 'No option fits for sure.');
    if ('want' in out) out = { ...out, pick: pickMeaning(out.want, q.options, out.read, q.many) };
    if (out.value) {
      if (q.named && rule.names === 'no' && out.value !== 'no') return left(rule.topic, 'It names a place. You decide.');
      if (q.options.length) {
        if (q.options.length === 1) return left(rule.topic, 'You tick this yourself.');
        out = { ...out, pick: pickYesNo(out.value, q.options, q.low) };
      } else out = { ...out, text: { yes: 'Yes', no: 'No' }[out.value] };
    }
    if (q.follow && !out.okFollow && !(out.value === 'no' && !/BOTH/.test(q.follow))) return left(rule.topic, 'It also wants you to explain.');
    if (q.options.length ? !out.pick?.length : !out.text) return left(rule.topic, 'No option fits for sure.');
    const because = { setting: rule.needs, value: me[rule.needs] };
    return q.options.length ? { do: 'fill', topic: rule.topic, sure: true, pick: out.pick, because } : { do: 'fill', topic: rule.topic, sure: true, text: out.text, because };
  }
  // ---- hands-free mode ----
  // `asked` is one entry per question the engine did not fill in from the resume: { required, sensitive, result } with the result of answer().
  // An empty list back means it may go on. Anything else is why the person has to come first.
  const stops = (asked) => asked.filter(({ required, result }) => result.do !== 'fill' && (required || /^(signature|consent)$/.test(result.topic))).map(({ result, ...each }) => ({ ...each, topic: result.topic, why: result.why }));

  // ---- a draft for an open question ----
  // Names and numbers in a draft that stand in neither the resume nor the posting. One hit and the draft is not shown.
  function invented(draft, resume, posting) {
    const known = new Set(wordsOf(plainEnglish(`${resume} ${posting}`).toLowerCase()));
    const text = plainEnglish(String(draft || '')), names = text.match(/(?<=[\p{L}\p{N},;:] )\p{Lu}[\p{L}\p{N}'&.-]*/gu) || [], counts = text.match(/\d[\d,.]*%?/g) || [];
    return [...new Set([...names, ...counts].flatMap((each) => wordsOf(each.toLowerCase().replace(/[.,]+$/, ''))))].filter((word) => word !== 'i' && !/^i'/.test(word) && !known.has(word));
  }
  return { answer, classify, tidy, notices, yearsIn, yearsOf: (ask, company) => yearsIn(tidy(ask, company).low).topic, skillKey, marks, meant, stops, invented, topics: [...new Set(RULES.map((rule) => rule.topic))] };
})();
