/* One better wording for a short or rough answer, offered under the box and never put in by itself. No AI, no request, nothing stored: a list of
 * spellings, short forms and a few whole answers that mean exactly the same. Anything it is not sure about gets no suggestion.
 *   ATSBetterWording.offer(typed, { ask, kind, form, post }) -> null, or { before, after }
 *   ATSBetterWording.noAi(...texts) -> '' or why no help is offered (the drafts use the same rule) */
(function () {
  var line = function (text) { return String(text == null ? '' : text).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim(); };
  var AI = '\\b(?:a\\.?i\\.?|artificial[- ]intelligence|chat ?gpt|gpt|claude|copilot|gemini|chat ?bots?|bots?|gen(?:erative)?[- ]?ai|llms?|language models?|ai[- ]generated|automated (?:tools?|writing|responses|answers)|grammarly)(?![a-z])';
  // rather one time too many: a company that wants no AI must never get a text with our help in it
  var NO_AI = [new RegExp("\\b(?:no|not|non|zero)\\b[^.!?]{0,30}" + AI, 'i'), new RegExp("\\b(?:do not|don't|may not|must not|should not|cannot|can't|never|refrain from|avoid|without|instead of|rather than|free of|against|prohibit\\w*|forbid\\w*|ban\\w*|discourag\\w*|reject\\w*|disqualif\\w*)\\b[^.!?]{0,80}" + AI, 'i'),
    new RegExp(AI + "[^.!?]{0,90}\\b(?:not|never|prohibited|forbidden|banned|discouraged|disqualif\\w*|reject\\w*|removed|excluded|declined|disregarded|ignored|screened|detect\\w*|flagged|unacceptable)\\b", 'i'), new RegExp(AI + '[- ]free\\b', 'i'), /\bhuman[- ](?:written|made|only)\b|\bwritten by (?:a |an )?(?:real )?(?:human|person)\b/i, new RegExp('\\b(?:own words|written by you|own work)\\b[^.!?]{0,60}' + AI, 'i')];
  // no AI named, but the same wish
  NO_AI.push(/\b(?:answers?|responses?|application|submission|writing|work)\b[^.!?]{0,40}\b(?:must|should|needs? to|ha(?:s|ve) to)\b[^.!?]{0,30}\b(?:your own|original)\b/i);
  /* Sentence by sentence: a posting about work with AI is no such wish ("non-PHI data for AI testing", "we may use AI tools to help review applications"). Only two kinds are let through,
   * the company's own use of AI and a duty of the job, and only when nothing in the sentence speaks to the person who applies. Everything unclear counts as "no AI". */
  var ABOUT_YOU = /\b(?:you|yourself|applicants?|cover letters?|r[e\u00e9]sum[e\u00e9]s?|answer(?:s|ing)?|respon(?:ses?|ding)|submissions?|submit(?:ted|ting)?|interviews?|assessments?|essays?|questions?|apply|applying|application (?:form|process|materials?)|your (?:application|own|work)|please|form|ai[- ](?:generated|written|assistance|help))\b/i,
    BUILT = /\b(?:ai|cloud|web|mobile|software|internal|business|enterprise|based|enabled|powered|driven|native|data)[- ]applications?\b/gi,
    OURS = /^\W*(?:at [\w&. ]{1,40}, ?)?(?:we|our (?:team|recruiters|company|hiring team|recruiting team))\b[^;]{0,30}\b(?:uses?|using|relies|rely|utili[sz]e)\b/i, THEIRS = /\b(?:you|yourself|generated|written|applicants?|ask|require|expect)\b|\b(?:ai|a\.i\.)[- ]?detect|\bdetect\w* (?:the )?(?:use|ai|a\.i\.|gen)|\b(?:reject|disqualif|screen out)\w*/i,
    DUTY = /\b(?:governance|testing|integrations?|models?|workflows?|pipelines?|products?|data|customers?|clients?|systems?|platforms?|code|features?|tools? such as|infrastructure|engineers?|deploy\w*|bias\w*|compliance|policies|experience (?:with|in))\b/i;
  function banned(s) {
    if (!NO_AI.some(function (pattern) { return pattern.test(s); })) return false;
    if (OURS.test(s) && !THEIRS.test(s)) return false;
    return !(DUTY.test(s) && !ABOUT_YOU.test(s.replace(BUILT, 'software')) && !/\bapplications?\b/i.test(s.replace(BUILT, 'software')));
  }
  function wantsNone(text) {
    var all = String(text == null ? '' : text).replace(/\ba\. ?i\.?(?![a-z])/gi, 'AI').replace(/\b(?:e\. ?g|i\. ?e|etc|incl|esp|vs)\./gi, 'or').split(/\n+/).map(line).filter(Boolean);
    return all.some(function (l, i) { return l.split(/[.!?;]+\s+/).some(banned) || l.length < 60 && !!all[i + 1] && new RegExp(AI, 'i').test(l) && !/^[-*\u2022]/.test(l) && banned(l + ' ' + all[i + 1].split(/[.!?;]+\s+/)[0]); });      // a short heading goes with its first sentence
  }
  function noAi() { return [].slice.call(arguments).some(wantsNone) ? 'This company asks for no AI here, so we leave this one to you.' : ''; }
  // law, health, a signature, who somebody is, money: their own words stay as they are
  var PRIVATE = /\b(?:sign(?:ature|ed)?|initial(?:s|ed)?|certify|attest|agree|consent|acknowledge|convict\w*|felony|misdemeanor|crim\w*|arrest\w*|lawsuit|legal\w*|visa|sponsor\w*|citizen\w*|immigration|authori[sz]ed|disab\w*|medical\w*|health|illness|injur\w*|pregnan\w*|accommodat\w*|drugs?|veteran|gender|race|ethnic\w*|religio\w*|age|date of birth|social security|salary|pay|wages?|compensation|terminated|fired|name|address|e-?mail|phone|green card|resident|residency|permit|eligib\w*|u\.?s\.? person|national\w*|born|identify|hispanic|latin[aox]?|sexual\w*|orientation|pronouns?|marital|married|spouse|children|allerg\w*|vaccin\w*|immuni[sz]\w*|smok\w*|tobacco|alcohol|nicotine|mental\w*|wellness|condition|limitations?|height|weight|rate|hourly|earn\w*|bonus\w*|commission|dismiss\w*|discharged|laid off|let go|resign\w*|quit|leaving|leave|left|background|disclos\w*|military|union|bankrupt\w*|credit|call you|reach you|contact)\b/i;
  // slang, doubt, another language, a joke: only they know what they mean
  var UNSURE = /[?"<>{}[\]\\|~^_#@]|https?:|\b(?:idk|ig|lol|lmao|tbh|ngl|smh|imo|iirc|fr|tho|kinda|sorta|prolly|maybe|nvm|jk|ya|nah|yolo|af|wtf|omg|bruh|whatever|etc|pls|plz|r|w(?!\/)|u of|t(?:ype|itle|ier)? i|(?:class|level|phase|grade|part|stage|vitamin|category|section) i(?! ?')(?! (?:do|can|have|am|was|did|had|will|like|want|work|teach|took|take|went|got))|did im|gave im)\b|([a-z])\1\1|[^\x20-\x7e]/i;
  var OTHER = /\b(?:el|la|los|las|tengo|trabajo|soy|muy|con|para|por|una|un|porque|necesito|quiero|je|suis|nous|und|ich|mit|eu|meu)\b/gi;
  var ROLE = '((?:\\b(?:as|was|am|be|been|being|became|become|my|our|assistant|asst|store|shift|general|office|project|night|crew|site|kitchen|sales)|\'m) (?:(?:a|an|the) )?)';   // never "build a manger"
  var SMALL = [
    [/\bw\/ ?o\b ?/g, 'without '], [/\bw\/ ?(?!(?:in|e|k|kend|end|ends)\b)(?=[a-z])/g, 'with '],
    [/\bcuz\b/g, 'because'], [/(^|[a-z0-9] )bc\b(?= (?:i|im|ive|my(?! (?:whole|entire))|the|it|its|we|they|he|she|you|u|there|of) )/g, function (all, lead, at, text) { return /(?:^|\b)(?:in|to|from|near|outside|for|around) $/.test(text.slice(0, at + lead.length)) ? all : lead + 'because'; }],
    // "its" is also "the company's": only where nothing else can be meant
    [/((?:^|\bbecause ))its\b(?= (?:(?:not|a|an|the|my|near|what|where|how) |(?:close|good|hard|easy|fun|great|nice)(?:$|[.,!]| (?:to|for|and|by|money|pay)\b)))/gi, "$1it's"],
    [/(^|[.,;!] ?|\b(?:and|but|because|so|when|if|since|while|that|think|where|until|now|say|know|p\.m\.|a\.m\.) )[iI]m\b/g, "$1I'm"], [/\bive\b|\bIve\b/g, "I've"], [/(^|[^\w.'/-])i(?=$|[ ,;!]|'(?:m|ve|ll|d)\b|\.(?:$| ))/g, '$1I'],
    [/\b(do|does|did|is|are|was|were|has|have|had|could|would|should)nt\b/g, "$1n't"], [/\bcant\b/g, "can't"], [/\b([iI]|we|you|u|they|he|she|it|that|this) wont\b/g, "$1 won't"],
    [/\bu\b(?![./-]| (?:haul|pick|save|store|turn|boat|shape|bolt)s?\b)/g, 'you'], [/\bur (?=(?:company|team|store|shop|crew|people|place|ad|site|website|reviews?|customers|work|job|warehouse|restaurant|hours|benefits|training)\b)/g, 'your '], [/\bwanna\b/g, 'want to'], [/\bgonna\b/g, 'going to'], [/\balot\b/g, 'a lot'], [/(\b[Dd]rive[ -])?\bthru\b/g, function (all, drive) { return drive ? all : 'through'; }], [/\bppl\b/g, 'people'],
    [/\b(a|one|1) yrs?\b\.?/g, '$1 year'], [/\byrs\b\.?/g, 'years'], [/\byr\b\.?(?= [a-z])/g, 'year'], [/(\b(?:years?|no|some|any|little|of|have|had|with|without|my|work|job|the|more|enough) )exp(?=$|[,!]| (?!date)[a-z]|\.$)/g, '$1experience'], [/\bmgr\b\.?/g, 'manager'], [/\basap\b/g, 'as soon as possible'],
    [/\bmon ?- ?fri\b/gi, 'Monday to Friday'], [/\bmon ?- ?sat\b/gi, 'Monday to Saturday'], [/\bsat ?(?:and|&) ?sun\b/gi, 'Saturday and Sunday'],
    [/\biphone(s?)\b/g, 'iPhone$1'], [/\bexperiance\b/gi, 'experience'], [/\brecieve(d?)\b/gi, 'receive$1'], [/\bdefinately\b/gi, 'definitely'], [/\bseperate(d?)\b/gi, 'separate$1'], [/\bresponsable\b/gi, 'responsible'], [/\bcustumer(s?)\b/gi, 'customer$1'], [/\bshedule(s?)\b/gi, 'schedule$1'], [/\bavailible\b/gi, 'available'], [/\bwarehouse?ing\b/gi, 'warehousing'], [/\bmachinary\b/gi, 'machinery'], [/\bcertifed\b/gi, 'certified'], [/\bmaintainance\b/gi, 'maintenance'], [/\bbuisness\b/gi, 'business'], [/\brestaraunt\b|\bresturant\b/gi, 'restaurant'], [/\bbeleive\b/gi, 'believe'], [/\btommorow\b/gi, 'tomorrow'],
    [new RegExp(ROLE + 'manger\\b', 'g'), '$1manager'], [/\bmanger(?= (?:job|position|role)\b)/g, 'manager'], [new RegExp(ROLE + 'forman\\b', 'g'), '$1foreman'],
    [/\b(black|good|cyber) (friday|monday)\b/gi, function (all) { return all.replace(/\b[a-z]/g, function (one) { return one.toUpperCase(); }); }],
    [/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)(s?)\b/g, function (all) { return all[0].toUpperCase() + all.slice(1); }], [/\b(spanish|english)\b/g, function (all) { return all[0].toUpperCase() + all.slice(1); }],
    [/\b(use|used|using|know|knew|in|with) excel\b(?! (?:at|in)\b)/g, '$1 Excel'], [/^excel(?= and| skills|,)/g, 'Excel']
  ];
  // a whole answer only under a question that asks exactly that. Any other shape gets nothing: "which shift do you dislike" must not get "any shift"
  var JOB = "(?: (?:here|work|working|with us|for us|this (?:job|role|position)|a new (?:job|role|position)|in this (?:job|role|position)|for this (?:job|role|position)|if (?:hired|selected|offered (?:the|this) (?:job|role|position))|each week|per week|during the week))*[ ?.:*]*$";
  var START = new RegExp("^(?:when|how soon|(?:on |by )?what date|what is the (?:earliest|soonest)(?: date)?(?: that)?)(?: (?:can|could|would|will|are))? you (?:(?:can|could|would) )?(?:be )?(?:able to |available to |ready to )?(?:start|begin)" + JOB, 'i');
  var WHEN = new RegExp("^(?:(?:what is |what's |please (?:list|describe|share|tell us) |tell us |describe |list )?(?:your )?(?:general |work |weekly |current )?availability|(?:when|(?:what|which) (?:days|hours|shifts?|times?)(?:(?:,| and| or|,? and\\/or) (?:days|hours|shifts?|times?))*)(?: of the week)? (?:(?:can|could|would) you (?:be able to )?work|(?:are|would) you (?:be )?(?:available|free|able)(?: to work| for work)?))" + JOB, 'i');
  var WHOLE = [
    [/^(?:i am |i'?m )?(?:available|open|free) 24 ?\/ ?7$/, 'I have open availability, including nights and weekends.', WHEN], [/^(?:i can work |i can do )?any ?shifts?$/, 'I can work any shift.', WHEN], [/^(?:i can work |i'?m available |i am available )?any ?time$/, 'I can work at any time.', WHEN],
    [/^(?:i can start )?(?:right away|immediately|now)$/, 'I can start right away.', START], [/^(?:i can start )?(?:asap|as soon as possible)$/, 'I can start as soon as possible.', START], [/^(?:i can start )?(?:in )?(?:2|two) weeks?$/, 'I can start in two weeks.', START], [/^(?:i can start )?(?:in )?(?:1|one|a) week$/, 'I can start in one week.', START], [/^(?:i can start )?(?:in )?(?:a|1|one) month$/, 'I can start in one month.', START],
    [/^(?:i can start )?(?:tomorrow|tmrw)$/, 'I can start tomorrow.', START]
  ];
  // the same count of "not", and the same numbers, before and after
  var nots = function (text) { return (text.toLowerCase().replace(/'/g, '').replace(/w\/ ?o\b/g, 'without').match(/\b(?:not|no|never|none|nothing|without|cant|cannot|wont|(?:do|does|did|is|are|was|were|has|have|had|could|would|should)nt)\b/g) || []).length; };
  var digits = function (text) { return (text.match(/\d+/g) || []).join(); }, bare = function (text) { return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); };
  var SHORT = /(?:\b(?:a\.m|p\.m|e\.g|i\.e|vs|st|mr|mrs|ms|dr|jr|sr|no|inc|co|ft|lbs?|approx|dept|u\.s|[a-z]))\.$/i;
  function offer(typed, how) {
    how = how || {}; var before = line(typed), ask = line(how.ask), low = before.toLowerCase().replace(/[.! ]+$/, '');
    if (before.length < 3 || before.length > 400 || !ask || !/^(?:text|long)$/.test(how.kind || 'text') || PRIVATE.test(ask) || noAi(ask, how.form, how.post)) return null;
    if (UNSURE.test(before) || (before.match(OTHER) || []).length > 1 || /^[^a-z]*$/.test(before) || /^(?:yes|no|yep|nope|none|n\/?a)$/.test(low)) return null;
    var whole = WHOLE.filter(function (each) { return each[0].test(low); })[0];
    if (whole && bare(whole[1]) !== bare(before)) return whole[2].test(ask) ? { before: before, after: whole[1] } : null;
    var after = SMALL.reduce(function (text, rule) { return text.replace(rule[0], rule[1]); }, before).replace(/ +([.,!])/g, '$1').replace(/([!,])\1+/g, '$1').replace(/\s+/g, ' ').trim();
    // a capital letter where a sentence starts, but not in "a.m. to" and not in a name like iPhone or node.js
    after = after.split(' ').map(function (word, i, all) { return (!i || /[.!]$/.test(all[i - 1]) && !SHORT.test(all[i - 1]) && !/\.\.$/.test(all[i - 1])) && /^[a-z]+(?:'[a-z]+)?[,.!]?$/.test(word) && !/^(?:iphone|ipad|imac|ios|ebay|macos)s?\b/.test(word) ? word[0].toUpperCase() + word.slice(1) : word; }).join(' ');
    if (/\b(?:im|ur|exp|ill|u(?! (?:haul|pick)))\b(?!')/i.test(after.replace(/\bu\.s\b/gi, ''))) return null;   // a short form it could not read: their own words stay
    if (after.split(' ').length > 2 && /[a-z0-9]$/i.test(after)) after += '.';
    if (after === before || digits(after) !== digits(before) || nots(after) !== nots(before)) return null;
    return bare(after) === bare(before) && !/^[a-z]+ .* /.test(before) && !/(^| )i[ ,']/.test(before) ? null : { before: before, after: after };   // only a full stop more is not worth a question
  }
  globalThis.ATSBetterWording = { offer: offer, noAi: noAi };
})();
