/* One better wording for a short or rough answer, offered under the box and never put in by itself. No AI, no request, nothing stored: a list of
 * spellings, short forms and a few whole answers that mean exactly the same. Anything it is not sure about gets no suggestion.
 *   ATSBetterWording.offer(typed, { ask, kind, form, post }) -> null, or { before, after }
 *   ATSBetterWording.noAi(...texts) -> '' or why no help is offered (the drafts use the same rule) */
(function () {
  var line = function (text) { return String(text == null ? '' : text).replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, ' ').trim(); };
  var AI = '(?:a\\.?i\\.?|artificial intelligence|chat ?gpt|generative ai|gen ?ai|llms?|language models?|ai[- ]generated|ai tools?)';
  var NO_AI = [new RegExp("\\b(?:do not|don't|may not|must not|cannot|can't|never|refrain from|avoid|without)\\b[^.!?]{0,80}\\b" + AI + '(?![a-z])', 'i'),
    new RegExp('\\b' + AI + '(?![a-z])[^.!?]{0,90}\\b(?:not (?:be )?(?:allowed|permitted|accepted|considered)|prohibited|forbidden|disqualif\\w*|will be rejected|rejected)\\b', 'i'), /\b(?:own words|written by you)\b[^.!?]{0,60}\b(?:ai|chatgpt)\b/i];
  function noAi() { return [].slice.call(arguments).some(function (text) { return NO_AI.some(function (pattern) { return pattern.test(line(text)); }); }) ? 'This company asks for no AI here, so we leave this one to you.' : ''; }
  // law, health, a signature, who somebody is, money: their own words stay as they are
  var PRIVATE = /\b(?:sign(?:ature|ed)?|initials|certify|attest|agree|consent|acknowledge|convict\w*|felony|misdemeanor|crim\w*|arrest\w*|lawsuit|legal\w*|visa|sponsor\w*|citizen\w*|immigration|authori[sz]ed|disab\w*|medical\w*|health|illness|injur\w*|pregnan\w*|accommodat\w*|drugs?|veteran|gender|race|ethnic\w*|religio\w*|age|date of birth|social security|salary|pay|wages?|compensation|terminated|fired|name|address|e-?mail|phone)\b/i;
  // slang, doubt, another language, a joke: only they know what they mean
  var UNSURE = /[?"<>{}[\]\\|~^_#@]|https?:|\b(?:idk|ig|lol|lmao|tbh|ngl|smh|imo|iirc|fr|tho|kinda|sorta|prolly|maybe|nvm|jk|ya|nah|yolo|af|wtf|omg|bruh|whatever|etc|pls|plz|r|w(?!\/)|u of|t(?:ype|itle|ier)? i|(?:class|level|phase|grade|part|stage|vitamin|category|section) i(?! ?')(?! (?:do|can|have|am|was|did|had|will|like|want|work|teach|took|take|went|got))|did im|gave im)\b|([a-z])\1\1|[^\x20-\x7e]/i;
  var OTHER = /\b(?:el|la|los|las|tengo|trabajo|soy|muy|con|para|por|una|un|porque|necesito|quiero|je|suis|nous|und|ich|mit|eu|meu)\b/gi;
  var ROLE = '((?:\\b(?:as|was|am|be|been|being|became|become|my|our|assistant|asst|store|shift|general|office|project|night|crew|site|kitchen|sales)|\'m) (?:(?:a|an|the) )?)';   // never "build a manger"
  var SMALL = [
    [/\bw\/ ?o\b ?/g, 'without '], [/\bw\/ ?(?=[a-z])/g, 'with '],
    [/\bcuz\b|(?<!,|,? (?:in|to|from|near|of|outside|for)|, ) bc\b(?= (?!canada)[a-z])/g, function (all) { return all[0] === ' ' ? ' because' : 'because'; }], [/^bc\b(?= (?!canada)[a-z])/, 'because'],
    // "its" is also "the company's": only where nothing else can be meant
    [/((?:^|\bbecause ))its\b(?= (?:(?:not|a|an|the|my|near|what|where|how) |(?:close|good|hard|easy|fun|great|nice)(?:$|[.,!]| (?:to|for|and|by|money|pay)\b)))/gi, "$1it's"],
    [/(^|[.,;!] ?|\b(?:and|but|because|so|when|if|since|while|that|think|where|until|now|say|know|p\.m\.|a\.m\.) )[iI]m\b/g, "$1I'm"], [/\bive\b|\bIve\b/g, "I've"], [/(^|[^\w.'/-])i(?=$|[ ,;!]|'(?:m|ve|ll|d)\b|\.(?:$| ))/g, '$1I'],
    [/\b(do|does|did|is|are|was|were|has|have|had|could|would|should)nt\b/g, "$1n't"], [/\bcant\b/g, "can't"], [/\bwont\b/g, "won't"],
    [/\bu\b(?![./])/g, 'you'], [/\bur (?=(?:company|team|store|shop|crew|people|place|ad|site|website|reviews?|customers|work|job|warehouse|restaurant|hours|benefits|training)\b)/g, 'your '], [/\bwanna\b/g, 'want to'], [/\bgonna\b/g, 'going to'], [/\balot\b/g, 'a lot'], [/(?<!\b[Dd]rive[ -])\bthru\b/g, 'through'], [/\bppl\b/g, 'people'],
    [/\b(a|one|1) yrs?\b\.?/g, '$1 year'], [/\byrs\b\.?/g, 'years'], [/\byr\b\.?(?= [a-z])/g, 'year'], [/(\b(?:years?|no|some|any|little|of|have|had|with|without|my|work|job|the|more|enough) )exp(?=$|[,!]| (?!date)[a-z]|\.$)/g, '$1experience'], [/\bmgr\b\.?/g, 'manager'], [/\basap\b/g, 'as soon as possible'],
    [/\bmon ?- ?fri\b/gi, 'Monday to Friday'], [/\bmon ?- ?sat\b/gi, 'Monday to Saturday'], [/\bsat ?(?:and|&) ?sun\b/gi, 'Saturday and Sunday'],
    [/\bexperiance\b/gi, 'experience'], [/\brecieve(d?)\b/gi, 'receive$1'], [/\bdefinately\b/gi, 'definitely'], [/\bseperate(d?)\b/gi, 'separate$1'], [/\bresponsable\b/gi, 'responsible'], [/\bcustumer(s?)\b/gi, 'customer$1'], [/\bshedule(s?)\b/gi, 'schedule$1'], [/\bavailible\b/gi, 'available'], [/\bwarehouse?ing\b/gi, 'warehousing'], [/\bmachinary\b/gi, 'machinery'], [/\bcertifed\b/gi, 'certified'], [/\bmaintainance\b/gi, 'maintenance'], [/\bbuisness\b/gi, 'business'], [/\brestaraunt\b|\bresturant\b/gi, 'restaurant'], [/\bbeleive\b/gi, 'believe'], [/\btommorow\b/gi, 'tomorrow'],
    [new RegExp(ROLE + 'manger\\b', 'g'), '$1manager'], [/\bmanger(?= (?:job|position|role)\b)/g, 'manager'], [new RegExp(ROLE + 'forman\\b', 'g'), '$1foreman'],
    [/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)(s?)\b/g, function (all) { return all[0].toUpperCase() + all.slice(1); }], [/\b(spanish|english)\b/g, function (all) { return all[0].toUpperCase() + all.slice(1); }],
    [/\b(use|used|using|know|knew|in|with) excel\b(?! (?:at|in)\b)/g, '$1 Excel'], [/^excel(?= and| skills|,)/g, 'Excel']
  ];
  var START = /\b(?:start|begin)\b/i, WHEN = /\b(?:availab\w*|shifts?|days|hours|schedule)\b/i, TURNED = /\b(?:not|unable|unavailable|can't|cannot|except|limit\w*|restrict\w*|prefer\w*|why|how many|how long|did|last|previous|past|current|worked|notice)\b/i;
  var WHOLE = [
    [/^(?:i am |i'?m )?(?:available|open|free) 24 ?\/ ?7$/, 'I have open availability, including nights and weekends.', WHEN, START], [/^(?:i can work |i can do )?any ?shifts?$/, 'I can work any shift.', WHEN, START], [/^(?:i can work |i'?m available |i am available )?any ?time$/, 'I can work at any time.', WHEN, START],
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
    if (whole && bare(whole[1]) !== bare(before)) return whole[2].test(ask) && !(whole[3] && whole[3].test(ask)) && !TURNED.test(ask) ? { before: before, after: whole[1] } : null;
    var after = SMALL.reduce(function (text, rule) { return text.replace(rule[0], rule[1]); }, before).replace(/ +([.,!])/g, '$1').replace(/([!,])\1+/g, '$1').replace(/\s+/g, ' ').trim();
    // a capital letter where a sentence starts, but not in "a.m. to" and not in a name like iPhone or node.js
    after = after.split(' ').map(function (word, i, all) { return (!i || /[.!]$/.test(all[i - 1]) && !SHORT.test(all[i - 1]) && !/\.\.$/.test(all[i - 1])) && /^[a-z]+(?:'[a-z]+)?[,.!]?$/.test(word) ? word[0].toUpperCase() + word.slice(1) : word; }).join(' ');
    if (/\b(?:im|ur|exp|u)\b(?!')/i.test(after.replace(/\bu\.s\b/gi, ''))) return null;   // a short form it could not read: their own words stay
    if (after.split(' ').length > 2 && /[a-z0-9]$/i.test(after)) after += '.';
    if (after === before || digits(after) !== digits(before) || nots(after) !== nots(before)) return null;
    return bare(after) === bare(before) && !/^[a-z]+ .* /.test(before) && !/(^| )i[ ,']/.test(before) ? null : { before: before, after: after };   // only a full stop more is not worth a question
  }
  globalThis.ATSBetterWording = { offer: offer, noAi: noAi };
})();
