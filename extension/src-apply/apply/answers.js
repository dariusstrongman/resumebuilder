// THE question matcher: the panel, Autopilot and every system's own file ask here, and nowhere else. It only repeats what the person answered
// themselves, for this very job or once in our settings. Anything turned around, mixed or new comes back empty: ask. In this order:
//   1. their own answer for this job, to the same question word for word
//   2. work permit and sponsorship: the checked wordings (work-wordings.js), then plain yes-or-no questions of which every word is known (byRule)
//   3. everything else they answered once: the rules of questions.js, which know every word of a question or leave it
globalThis.applyAnswers = (() => {
  // words in brackets change a question or a choice ("Python" and "Java", "No" and "No (but later)"), so they count. Only these notes don't
  const NOTE = /\((?:optional|required|e\.? ?g\b|i\.? ?e\b|for example|such as)(?:[^()]|\([^()]*\))*\)/g;
  const plain = (text) => String(text ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(NOTE, ' ').replace(/\bu\.? ?s\.?( ?a\.?)?(?=\W|$)/g, 'usa').replace(/[*\u2731:?!.()",/]/g, ' ').replace(/\s+/g, ' ').trim();
  // For an answer to one exact question even the examples in brackets count: "(e.g. H-1B)" is part of what the person read when they answered
  const exact = (text) => plain(String(text ?? '').replace(/\(\s*(optional|required)\s*\)/gi, ' ').replace(/[()]/g, ' '));
  // these stop every time, also with an answer saved
  const ALWAYS_STOP = /signature|\bsign\b|\binitials\b|\bcertif(y|ication that)|under penalty|perjury|truthful|true and (complete|correct|accurate)|personally completed|\battest|consent|\bagree\b|acknowledg|arbitration|text messag|\bsms\b|social security|\bssn\b|date of birth|birth ?date|password|\b(ai|chatgpt|automated|a bot|artificial intelligence)\b/i;
  // ---- work permit and sponsorship: word for word from the checked list (work-wordings.js), and nothing else ----
  // Capitals, punctuation, the employer's own name and the ways to write "United States" don't count. Every other word does, also in brackets.
  function wording(ask, company) {
    let text = String(ask ?? '').normalize('NFKC').replace(/[\u2018\u2019`]/g, "'").replace(/\s*[*\u2731]\s*$/, '');
    const name = String(company || '').trim().replace(/,? (?:inc|llc|ltd|corp)\.?$/i, '').replace(/[.*+?^\${}()|[\]\\]/g, '\\$&');
    if (name.length > 2) text = text.replace(new RegExp('(?<![\\p{L}\\p{N}])' + name + "(?:,? (?:inc|llc|ltd|corp)\\b\\.?)?(?:'s)?(?![\\p{L}\\p{N}])", 'giu'), ' @co ');
    return text.toLowerCase().replace(/\bunited states(?: of america)?\b|\bu\. ?s\. ?a\b\.?|\busa\b|\bu\. ?s\b\.?/g, ' usa ').replace(/\bus\b(?= |[?.,)]|$)/g, ' usa ')
      .replace(/authoris/g, 'authoriz').replace(/[^a-z0-9@' ]+/g, ' ').replace(/\bthe usa\b/g, 'usa').replace(/\s+/g, ' ').trim();
  }
  const known = new Map(Object.entries(globalThis.applyWorkWordings || {}).flatMap(([what, list]) => list.map((line) => [line, what])));
  const meaning = (ask, company) => known.get(wording(ask, company)) || '';
  // the box or question about text messages, for exactly these wordings. The person chose once, yes or no
  const TEXTS = new Set(['i would like to communicate with the hiring team via text message about my application and next steps']);
  const REFERRED = new Set(['were you referred by anyone', 'were you referred by anyone optional']);   // the person said nobody refers them to jobs Autopilot picks
  const SELF = [['gender', /^(gender|what is your gender|i identify my gender as|gender identity)$/], ['race', /^(race|ethnicity|race and ethnicity|race ethnicity|race or ethnicity|what is your race or ethnicity)$/], ['hispanic', /^are you hispanic (or )?latino$|^are you hispanic latino$/],
    ['veteran', /^(veteran status|protected veteran status|what is your veteran status)$/], ['disability', /^(disability status|what is your disability status)$/]];
  const DECLINE = /prefer not|declin|(don't|do not|not) (wish|want) to (answer|say|disclose|self)|choose not|not to (answer|say|disclose|self)/;

  // ---- everything else the person answered once in the settings: questions.js reads the question, and says nothing unless every word fits ----
  // Not from here: permit, sponsorship and status (the checked list above) and a criminal record. Being fine with a background check or a drug test is an answer,
  // consenting to one is not: that wording stops above or in the line below
  const NOT_HERE = new Set(['permit', 'sponsor', 'status', 'crime', 'signature', 'consent']);
  const STOP_BUT_TEXTS = new RegExp(ALWAYS_STOP.source.replace('text messag|\\bsms\\b|', ''), 'i');
  // one plain question about one check. Whatever authorizes, releases, or asks for both at once or for more than that check is the person's, every time
  const plainCheck = (ask) => !/authori[sz]|permi(t|ssion)|releas|allow|waive|criminal|credit|finger|investigat/i.test(ask) && !(/\bdrug/i.test(ask) && /\bbackground/i.test(ask));
  function fromSettings(item, facts, at) {
    if (!globalThis.applyQuestions) return null;
    // a wording that asks for consent to texts: a saved No is repeated, a Yes is given by the person
    const texts = /\btext|\bsms\b/i.test(item.ask) && facts.sms === 'no' && !/certif|signature|\bterms\b|privacy|polic|background|drug|e-?mail|call/i.test(item.ask);
    if (!texts && (STOP_BUT_TEXTS.test(item.ask) || STOP_BUT_TEXTS.test(item.section))) return null;
    const list = /^(pick|select|choice|own)$/.test(item.kind);
    if (list && !item.options?.length || item.options?.length === 1) return null;
    const said = applyQuestions.answer({ ask: item.ask, options: list ? item.options : [], many: !!(item.multi || item.many), kind: item.kind === 'long' ? 'textarea' : item.kind }, facts, at);
    if (said.do !== 'fill' || NOT_HERE.has(said.topic)) return null;
    if (/^(background|drugtest)$/.test(said.topic) && !plainCheck(item.ask)) return null;
    if (said.topic === 'lift' && applyTheirs.lifts(item.ask)) return null;   // how much they lift: only their own answer to exactly this question
    if (/driv|licen|transport/.test(said.topic) && (said.topic === 'drive' ? /\bor\b/i : /\b(and|or)\b/i).test(item.ask.replace(/\bto and from\b/gi, ' '))) return null;   // a car and a license are two questions. The rule for driving reads both
    if (!list) return said.text ? { text: said.text, topic: said.topic, test: (now) => plain(now) === plain(said.text) } : null;
    const picks = said.pick.map((i) => item.options[i]), [one, more] = picks;
    if (more && said.topic === 'hours') return several(picks, said.topic);
    if (/^hear/.test(said.topic) && /^other\b(?! (?:online )?job ?(?:board|site))/i.test(one || '')) return null;   // "Other" would hide where they really found it
    return !one || more ? null : { text: one, topic: said.topic, test: (option) => plain(option) === plain(one) };   // several at once: the person
  }
  const several = (values, topic) => ({ text: values[0], values, topic, test: (option) => plain(option) === plain(values[0]), all: (now) => { const on = now.split(' | '); return on.length === values.length && values.every((value) => on.some((each) => plain(each) === plain(value))); } });
  const yesNo = (answer) => ({ text: '', test: (option) => plain(option) === answer });
  // Three answers the person gave: may work in the US now, for any employer or one, needs a sponsor. A question is answered from the part it asks and
  // from no other. Parts that can't all be true are answered from none of them: then the person decides.
  function permit(facts) {
    const now = [facts.workUS, facts.authorized].find((each) => /^(yes|no)$/.test(each)) || '', any = { any: 'yes', one: 'no' }[facts.anyEmployer] || '';
    const sponsor = { never: 'no', later: 'yes', now: 'yes' }[facts.sponsor] || (/^(yes|no)$/.test(facts.sponsor) ? facts.sponsor : '');
    const odd = now === 'no' && (any || sponsor === 'no') || any === 'no' && sponsor === 'no' || any === 'yes' && facts.sponsor === 'now'
      || now === 'no' && facts.sponsor === 'now' && !any;   // the older question was "for any employer?": this No may only mean "not for any"
    return odd ? { now: '', any: '', sponsor: '' } : { now, any, sponsor };
  }
  // the same yes or no, where the form wants it written
  function inWords(what, facts, about, item) {
    const said = fromFacts({ ...item, kind: 'select', options: ['Yes', 'No'] }, facts, about), hit = said && ['Yes', 'No'].filter((option) => said.test(option));
    return hit?.length === 1 ? { text: hit[0], test: (now) => plain(now) === plain(hit[0]) } : null;
  }
  // Choices that are whole sentences about the person. Each one here is true, false or unknown from the person's own answers. One is picked only when
  // every choice of the question is known here and exactly one is true.
  const all = (...parts) => parts.includes(false) ? false : parts.includes(undefined) ? undefined : true;
  const is = (value, wanted) => value ? wanted.split(' ').includes(value) : undefined;
  const STATES = {
    'i am eligible to work for any employer in the usa without sponsorship': (p) => all(is(p.now, 'yes'), is(p.any, 'yes'), is(p.sponsor, 'no')),
    'my current employer is sponsoring my visa': (p) => is(p.any, 'no'),
    'i am not currently eligible and require sponsorship of a visa': (p) => all(is(p.now, 'no'), is(p.sponsor, 'yes')),
    'yes and i am legally authorized to work in the usa': (p) => is(p.now, 'yes'),
    'no and i am not legally authorized to work in the usa': (p) => is(p.now, 'no'),
    'no and i will not require employer sponsorship now or in the future': (p) => is(p.sponsor, 'no'),
    'yes i will require employer sponsorship in the future': (p) => p.sponsor === 'no' ? false : is(p.when, 'later'),
    'yes i am not authorized to work in the usa and will require sponsorship to begin employment': (p) => all(is(p.now, 'no'), is(p.sponsor, 'yes')),
    'i am a usa citizen': (p) => is(p.status, 'citizen'), 'usa citizen': (p) => is(p.status, 'citizen'),
    'usa permanent resident green card holder': (p) => is(p.status, 'resident'),
    'i am authorized to work for any employer within the usa': (p) => all(is(p.any, 'yes'), is(p.status, 'resident refugee other')),
    'i am authorized to work for my current employer only': (p) => is(p.any, 'no'),
    'i require visa sponsorship for future employment': (p) => is(p.sponsor, 'yes'),
    'authorized to work and will not require sponsorship at anytime now or in the future': (p) => all(is(p.now, 'yes'), is(p.sponsor, 'no'), is(p.status, 'refugee other')),
    'authorized to work but will require future sponsorship e g opt stem opt h1 b visa transfer green card sponsorship': (p) => p.sponsor === 'no' ? false : p.when === 'later' ? is(p.now, 'yes') : undefined,   // it names a transfer too: with a sponsor now it could be this one
    'not currently authorized to work without sponsorship': (p) => p.sponsor === 'no' ? false : is(p.when, 'now')
  };
  function fromStatements(item, facts, { company, country }) {
    const options = item.options || [], here = wording([item.ask, ...options].join(' '), company);
    if (joined(item.ask, company) || options.length < 2 || country !== 'US' && !/\busa\b/.test(here) || /\b(canada|canadian|mexico|uk|united kingdom|europe|eu)\b/.test(here)) return null;
    const known = { ...permit(facts), when: /^(never|later|now)$/.test(facts.sponsor) ? facts.sponsor : '', status: /^(citizen|resident|refugee|other)$/.test(facts.status) ? facts.status : '' };
    const read = new Set(), one = new Proxy(known, { get: (all, key) => { read.add(key === 'when' ? 'sponsor' : key); return all[key]; } });
    const said = options.map((option) => STATES[wording(option, company)]?.(one));
    if (read.size > 1) return null;   // choices that join the permit, the sponsor, the employer or the status are the person's
    if (!known.now || said.includes(undefined) || said.filter(Boolean).length !== 1) return null;
    const text = options[said.indexOf(true)];
    return { text, test: (option) => plain(option) === plain(text) };
  }
  // Differently worded and turned round: "Can you work without sponsorship?", "Do you require immigration assistance?". questions.js has to know every
  // word of it, and these never pass: anything about citizenship (a permit to work says nothing about it), a "not" of any kind, two questions in one
  const CITIZEN = /\bcitizen|\bnational(s|ity)?\b|\bresident\b|\bgreen card\b|\bclearance\b|\bitar\b|\bexport\b/;
  const TURNED = /\bnot?\b|n't\b|\bnever\b|\bunable\b|\bunless\b|\bexcept\b|\bother than\b|\bneither\b|\bnor\b|\binelig|\bunauth|\brefus|\bden(y|ied)\b|\bfree of\b/;
  // The permit and the sponsor in one question ("Can you work here without sponsorship?"), or the permit and "for any employer". Two saved answers don't make one
  // answer to that: only their own answer to that same joined question does
  const joined = (text, company) => { const low = wording(text, company); return /\b(any|all|every) (?:\w+ )?(employers?|company|companies)\b/.test(low) || /\bwithout\b/.test(low) || /\b(authorized|eligible|permitted|entitled|allowed|able|right) to (?:\w+ )?work\b/.test(low) && /sponsor|\bvisa\b|immigration/.test(low); };
  const JOINED = /^(authorizedAny|worksNeverSponsor|worksWithoutSponsor)$/;
  const PROOF = /^(?:if (?:you are )?(?:hired|selected|offered (?:a|the|this) (?:job|position)) )?(?:(?:can|could|will|would) you (?:be able to )?|are you able to )(?:provide|present|supply|furnish|submit|show) (?:the )?(?:(?:required|necessary|proper|legal) )*(?:proof|evidence|documentation|documents|verification) (?:of |that |to (?:verify|prove|show|establish) (?:that )?)(?:you are |you have )?(?:your |the |a )?(?:(?:legal|lawful|legally|lawfully|current) )*(?:right|eligibility|authorization|eligible|authorized) to (?:legally |lawfully )?work (?:and remain )?in (?:the )?usa$/;
  function byRule(item, facts, at) {
    if (!globalThis.applyQuestions) return null;
    const ask = applyQuestions.notices(item.ask).replace(/\b(employment|to work) (?:with|for) (?:(?:[A-Z][\w&'.-]*|and\/or|and|or)[ ,]*)+(?=[?.]|$| in the U)/, '$1'), low = wording(ask, at.company).replace(/^if (?:you are )?(?:hired|selected|offered (?:a|the|this) (?:job|position)) /, '').replace(/\b(do|will|would) you (?:now|currently|presently) (?:or|and|and or) (?:do|will|would) you (in the (?:near )?future|ever|later)\b/, '$1 you now or $2');
    const options = (item.options || []).map(plain), yes = options.length === 2 && ['yes', 'no'].every((word) => options.filter((option) => option.split(' ')[0] === word).length === 1);
    if (!yes || at.country !== 'US' && !/\busa\b/.test(low)) return null;
    if (!/\busa\b/.test(low) && /\b(countr(y|ies)|locat\w*|region|here|there|place|state|province|abroad)\b/.test(low)) return null;   // "where this job is": the page may be about another country than we were told
    if (CITIZEN.test(low) || TURNED.test(low) || (ask.match(/\?/g) || []).length > 1 || /\b(and|or|also|if|so)\b.*\b(do|does|will|would|are|is|can|could|have) you\b/.test(low)) return null;
    if (/\b(authorized|eligible|permitted|entitled|allowed|right)\b.*\b(and|or)\b.*\b(sponsor\w*|visa|immigration)\b/.test(low) && !/\bwithout\b/.test(low)) return null;
    if ((ask.match(/\b[A-Z]{2,6}\b/g) || []).some((word) => !/^(US|USA|OPT|CPT|STEM|TN|EAD|VISA|YES|NO|NOW|OR|AND|THE|WORK|DO|YOU|ARE)$/.test(word) && !String(at.company || '').includes(word))) return null;   // letters we do not know
    if (joined([ask, ...item.options].join(' '), at.company)) return null;
    const { now, sponsor } = permit(facts);
    if (!now || !sponsor || !/\byou\b/.test(low)) return null;   // "Work authorization" alone is a heading
    if (/\bvisa\b/.test(low) && !/sponsor|support|assist|immigration/.test(low) || /\b(unrestricted|permanent)\b/.test(low)) return null;   // one may need a visa and no sponsor, and a permit may have limits: the status and the permit together don't make an answer
    const when = facts.sponsor === 'no' ? 'never' : facts.sponsor;   // an older "yes" does not say if it means now or later
    if (!/^(never|later|now)$/.test(when)) return null;
    const said = applyQuestions.answer({ ask, options: item.options, many: false, kind: item.kind }, { ...facts, sponsor: when, workUS: now }, at);
    return said.do === 'fill' && /^(permit|sponsor)$/.test(said.topic) && !(said.topic === 'permit' && /sponsor|\bvisa\b|immigration|\bwithout\b/.test(wording([ask, ...item.options].join(' '), at.company))) && said.pick?.length === 1 ? { ...yesNo(plain(item.options[said.pick[0]])), text: item.options[said.pick[0]], topic: said.topic } : null;
  }
  const WORK = /authori[sz]|eligib|sponsor|\bvisa\b|immigration|\bright to work\b|\b(allowed|permitted|entitled|able) to (legally |lawfully )?work\b/i;
  function fromFacts(item, facts, { company, country, ...more }) {
    const { now: authorized, sponsor } = permit(facts);
    const what = meaning(item.ask, company);
    if (JOINED.test(what) || what && joined(item.ask, company)) return null;
    if (item.kind === 'text' || item.kind === 'long') {
      const said = what ? null : WORK.test(item.ask) && byRule({ ...item, kind: 'select', options: ['Yes', 'No'] }, facts, { ...more, company, country });
      return what ? inWords(what, facts, { company, country }, item) : said ? { ...said, test: (now) => plain(now) === plain(said.text) } : null;
    }
    // their answers are about the United States. A question that doesn't name the country is only about it when the job is there
    // the choices have to be a plain Yes and No. An option that says more ("Yes, but I will need sponsorship") makes it the person's decision
    if (what && (item.options || []).map(plain).sort().join() !== 'no,yes') return fromStatements(item, facts, { company, country }) || byRule(item, facts, { ...more, company, country });
    if (!what && WORK.test(item.ask)) return byRule(item, facts, { ...more, company, country }) || fromStatements(item, facts, { company, country });
    if (what && what !== 'authorized' && country !== 'US' && !/\busa\b/.test(wording(item.ask, company))) return null;
    switch (what) {
      case 'authorized': case 'authorizedThere': return /^(yes|no)$/.test(authorized) ? yesNo(authorized) : null;
      case 'sponsor': return /^(yes|no)$/.test(sponsor) ? yesNo(sponsor) : null;
      case 'sponsorPart': return sponsor === 'no' ? yesNo('no') : null;   // "yes" does not say if it is now or later
    }
    const self = SELF.find(([, pattern]) => pattern.test(plain(item.ask.replace(/\(optional\)/i, ''))))?.[0];
    const said = self && facts[self];
    if (!said || said === 'ask') return null;
    // the form may say it in other words than the settings page: "Female" for "Woman". Only when exactly one of its choices means what they picked
    if (said !== 'decline' && item.options?.length > 1 && globalThis.applyQuestions && !item.options.some((option) => plain(option) === plain(said))) {
      const read = applyQuestions.answer({ ask: item.ask, options: item.options, many: false, kind: 'select' }, facts, { ...more, company, country });
      if (read.do !== 'fill' || read.topic !== self || read.pick?.length !== 1) return null;
      return { text: item.options[read.pick[0]], topic: self, test: (option) => plain(option) === plain(item.options[read.pick[0]]) };
    }
    return said === 'decline' ? { text: '', test: (option) => DECLINE.test(plain(option)) } : { text: '', test: (option) => plain(option) === plain(said) };
  }
  // ---- one answer, many wordings ----
  // An answer from the pop-up belongs to its question. What it says about the person is also true under other words, so it is read back into the settings: a
  // setting keeps every value that agrees with all they answered ("travel 25%: yes" leaves 25 to 100). A new question is answered only when every
  // value that is left gives the same answer. Never from here: anything about one company (worked there, relatives, who referred them, where they found
  // it), consent, a criminal record, status, and how they identify
  const sets = (names) => names.reduce((all, name) => [...all, ...all.map((each) => [...each, name])], [[]]);
  const SHIFTS = ['days', 'evenings', 'nights', 'weekends', 'holidays', 'overtime'];
  const LEARN = { age: ['under18', '18to20', '21plus'], driver: ['no', 'yes', 'clean'], transport: ['no', 'other', 'car'], shifts: sets(SHIFTS), hours: ['full', 'part', 'either'], site: sets(['onsite', 'hybrid', 'remote']).filter((each) => each.length),
    stand: ['yes', 'no'], travel: [...Array(101).keys()], relocate: ['yes', 'no'], background: ['yes', 'no'], drugtest: ['yes', 'no'], noncompete: ['none', 'has'], contactBoss: ['yes', 'no'],
    education: ['none', 'highschool', 'associate', 'bachelor', 'master', 'doctorate'], start: [0, 7, 14, 30, 60], pay: [], languages: [] };
  const tongues = globalThis.applyQuestionData?.LANGUAGES || [];
  const READ = {
    start: (text) => ({ immediately: 0, 'right away': 0, asap: 0, 'one week after an offer': 7, 'in 1 week': 7, 'two weeks after an offer': 14, 'two weeks': 14, '2 weeks': 14, 'in 2 weeks': 14, '30 days': 30, 'in 30 days': 30, '60 days': 60 })[text],
    pay: (text, raw) => { const hit = raw.match(/^\$?(\d[\d,]*(?:\.\d+)?) ?(?:per|an?|\/) ?(hour|hr|year|yr)\.?$/i); return hit ? { amount: +hit[1].replace(/,/g, ''), unit: /^h/i.test(hit[2]) ? 'hour' : 'year' } : undefined; },
    hours: (text) => ({ 'full-time': 'full', 'full time': 'full', 'part-time': 'part', 'part time': 'part', 'full-time or part-time': 'either', either: 'either', both: 'either' })[text],
    languages: (text) => { const words = text.replace(/\band\b/g, ' ').split(/\s+/).filter(Boolean); return words.length && words.every((word) => tongues.includes(word)) ? Object.assign(words.map((word) => ({ name: word[0].toUpperCase() + word.slice(1), level: 'fluent' })), { fluentOnly: true }) : undefined; }
  };
  // Only a plain question teaches anything. A place, a condition, an amount, one day or one job ("relocate to Dallas", "nights if needed", "on Saturdays",
  // "for this position") makes the answer about that and nothing wider. So each setting has the whole questions it may be read from, and no others
  const WILL = '(?:are you (?:currently )?(?:able|willing|available|open|prepared)(?: and (?:able|willing|available))? to|can you|will you|would you(?: be (?:able|willing|available))?(?: to)?)', AFTER = '\\s*\\??$';
  const TURN = '(?:(?:nights?|overnights?|evenings?|weekends|holidays|overtime)(?: shifts?)?|(?:the )?(?:night|overnight|evening|day|1st|2nd|3rd|first|second|third) shifts?)', HS = '(?:high ?school (?:diploma|degree)|ged|equivalent)';
  const TEACHES = Object.fromEntries(Object.entries({
    age: '(?:are you|will you be) (?:currently )?(?:at least |over )?(?:the age of )?\\d\\d(?: years)?(?: old| of age)?(?: or older| or over| or above)?',
    driver: 'do you (?:currently )?(?:have|hold|possess) an? (?:(?:valid|current|active) )*driverlicense',
    transport: 'do you (?:currently )?have (?:a )?reliable (?:(?:means|form|method|source|mode) of )?(?:transportation|transport|car|vehicle)(?: to (?:and from )?work)?',
    shifts: `${WILL} work (?:on |the )?${TURN}(?: and (?:on )?${TURN})*|(?:what|which) (?:days and )?shifts (?:are you available (?:to work|for)|can you work)`,
    hours: '(?:are you (?:looking for|seeking|interested in|available for|available to work)|do you want) (?:fulltime|parttime)(?:,? (?:or )?(?:fulltime|parttime|prn))*(?: (?:work|employment|hours))?',
    site: `${WILL} work (?:onsite|inperson)`,
    stand: `${WILL} stand (?:and walk )?for (?:long|extended|prolonged) periods(?: of time)?`,
    travel: `${WILL} travel(?: for (?:work|business))?(?: (?:up to )?\\d+ ?(?:%|percent)(?: of the time)?)?`,
    relocate: `${WILL} relocate(?: for (?:work|a job))?`,
    background: `${WILL} (?:undergo|submit to|complete|take) a background (?:check|screening)`,
    drugtest: `${WILL} (?:undergo|submit to|complete|take) a (?:pre-?employment )?drug (?:test|screen|screening)`,
    noncompete: '(?:are you (?:currently )?(?:bound by|subject to|under)|do you (?:currently )?have) (?:a|any) (?:(?:active|current|existing) )*noncompetes?(?: (?:or|and) nonsolicit)?(?: (?:agreements?|clauses?))?',
    contactBoss: '(?:may|can|could) we contact your (?:current|present) employer',
    education: `(?:what is (?:your|the) )?highest level of education(?: completed| achieved| attained| you have completed)?|do you (?:currently )?(?:have|hold|possess) (?:a|an|your) ${HS}(?:(?: or| ?\\/)? (?:a |an )?${HS})*`,
    start: '(?:when (?:are you available|can you|could you|will you be available) to? ?(?:start|begin)(?: work| working)?|what is your (?:earliest |preferred |desired )?(?:available )?start date)',
    pay: '(?:what (?:is|are) your )?(?:desired|expected|target|preferred) (?:hourly |annual )?(?:pay|salary|compensation|wage|rate|pay rate)(?: range| expectations?| requirements?)?|what are your (?:pay|salary|compensation|wage) (?:expectations|requirements)',
    languages: 'what languages? ?s? (?:do|can) you speak fluently'
  }).map(([key, pattern]) => [key, new RegExp(`^(?:${pattern})${AFTER}`)]));
  const teaches = (key, ask, low) => TEACHES[key].test(low.replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()) && !/\b(?:if|when|as) (?:the |this )?(?:job|position|role|needed|necessary|required)\b/i.test(ask);
  // the same or less than what they told us, never more: a diploma is not a GED, and a pound that is lifted once is not one that is lifted all day
  const diploma = (low) => [/\bhigh ?school\b/.test(low) && 'diploma', /\bged\b/.test(low) && 'ged', /\bequivalent\b/.test(low) && 'equivalent'].filter(Boolean);
  const MORE = {
    lift: /\b(?:repeat|frequent|routine|continu|constant|regular|through|entire|whole|all day|long|prolonged|extended|carry|mov|push|pull|hours?)/i, shifts: /\bmorning|\d ?[ap]\.?m\b|\d:\d\d/i, stand: /\bhours?\b|\bwhole\b|\bentire\b|\bfull\b/i,
    driver: /unrestricted|standing|clean|record/i, contactBoss: /authori[sz]|permit|allow/i, transport: /public|\bcar\b|vehicle|client|patient|sites/i, noncompete: /\bsigned\b|solicit|covenant|confiden|disclos|\bother\b|\bsimilar\b|\bany agreement|contract|obligation|restrict|\bagreements?\b.*\b(?:or|and)\b/i, travel: /overnight|international|domestic|region|abroad|visit|stay/i
  };
  const gave = (text) => { const low = plain(text); return { immediately: 'right away' }[low] || low; };
  const unset = (value) => value === undefined || value === null || value === '' || value === 'ask';
  function learn(own, facts, at) {
    const left = {}, more = {}, seen = {};
    if (!globalThis.applyQuestions) return { left, more };
    for (const { ask, answer } of own) {
      if (answer.length !== 1 || ALWAYS_STOP.test(ask)) continue;
      const low = plain(answer[0]), what = meaning(ask, at.company), usa = at.country === 'US' || /\busa\b/.test(wording(ask, at.company));
      if (what) {   // the checked wordings about a work permit
        if (!usa || joined(ask, at.company) || !/^(yes|no)$/.test(low)) continue;
        const [key, value] = what === 'authorized' ? ['workUS', low] : what === 'sponsor' ? ['sponsor', low === 'no' ? 'never' : 'yes'] : [];
        if (key && unset(facts[key]) && !(key === 'workUS' && !unset(facts.authorized))) more[key] = key in more && more[key] !== value ? 'ask' : value;
        continue;
      }
      const { rule, q } = applyQuestions.classify({ ask, options: [], many: false, kind: 'text' }, at), key = rule?.needs;
      if (!key || !(key in LEARN) || rule.here || /^(background|drugtest)$/.test(key) && !plainCheck(ask) || !unset(facts[key]) || q.follow || !teaches(key, ask, q.low)) continue;
      if (key === 'hours' && low === 'no' || key === 'noncompete' && low === 'yes' && /solicit/.test(q.low)) continue;   // no to one says nothing about the other, and a yes to two may be about one
      if (key === 'education' && /^(yes|no)$/.test(low)) { if (/^do you\b/.test(q.low)) (more.diploma ||= []).push([diploma(q.low), low]); continue; }
      const read = READ[key]?.(low, answer[0].trim());
      if (/^(languages|pay)$/.test(key)) { (seen[key] ||= []).push(read === undefined || key === 'languages' && !/\bfluent/i.test(ask) ? 'ask' : read); continue; }
      const named = key === 'shifts' && !/^(yes|no)$/.test(low) ? /^any shift\b/.test(low) ? ['days', 'evenings', 'nights'] : ['days', 'evenings', 'nights'].filter((name) => new RegExp(`\\b${name.slice(0, -1)}s?\\b`).test(low.replace(/\ball days?\b/g, ' '))) : null;
      if (named ? !named.length || /\b(?:not?|except|only|after|before|until|if|when|some|sometimes|occasional\w*|rare\w*|maybe|limited|once|twice|prefer\w*|per|every other)\b/.test(low) : read === undefined && !/^(yes|no)$/.test(low) && !LEARN[key].some((value) => gave(applyQuestions.answer({ ask, options: [], many: false, kind: 'text' }, { ...facts, [key]: value }, at).text) === low)) continue;
      const kept = (left[key] || LEARN[key]).filter((value) => {
        if (named) return named.every((name) => value.includes(name));
        if (read !== undefined) return value === read;
        const said = applyQuestions.answer({ ask, options: [], many: false, kind: 'text' }, { ...facts, [key]: value }, at);
        return /^(yes|no)$/.test(low) ? said.do !== 'fill' && !(key === 'shifts' && low === 'yes') || gave(said.text) === low : said.do === 'fill' && gave(said.text) === low;
      });
      if (key === 'drugtest' && low === 'yes' && /pre-?employment/i.test(ask)) kept.before = true;   // fine with one before the job, nothing about later
      if (key === 'travel' && low === 'yes' && !/\d/.test(ask)) more.travels = true;
      left[key] = kept;
    }
    for (const key of Object.keys(left)) if (!left[key].length || left[key].length === LEARN[key].length) delete left[key];   // they don't fit together, or say nothing
    if (left.travel) left.travel = [Math.min(...left.travel), Math.max(...left.travel)];   // likewise the least and the most
    // the fewest and the most shifts they may mean. What is true for both is true for everything between them
    if (left.shifts) left.shifts = [SHIFTS.filter((name) => left.shifts.every((each) => each.includes(name))), SHIFTS.filter((name) => left.shifts.some((each) => each.includes(name)))];
    for (const key of Object.keys(seen)) if (new Set(seen[key].map((each) => JSON.stringify(each))).size === 1 && seen[key][0] !== 'ask') left[key] = [seen[key][0]];
    return { left, more };
  }
  // a yes to "diploma or GED" is no yes to one of them, and a no to one is no no to the other
  function fromDiploma(item, facts, at, told) {
    if (!told || !unset(facts.education) || item.kind === 'text' || item.kind === 'long' || (item.options || []).map(plain).sort().join() !== 'no,yes') return null;
    const { rule, q } = applyQuestions.classify({ ask: item.ask, options: item.options, many: false, kind: item.kind }, at);
    if (rule?.needs !== 'education' || q.follow || !teaches('education', item.ask, q.low) || !/^do you\b/.test(q.low)) return null;
    const asked = diploma(q.low), said = new Set(told.filter(([kinds, answer]) => answer === 'yes' ? kinds.every((kind) => asked.includes(kind)) : asked.every((kind) => kinds.includes(kind))).map(([, answer]) => answer));
    return asked.length && said.size === 1 ? { ...yesNo([...said][0]), text: said.has('yes') ? 'Yes' : 'No', topic: 'education' } : null;
  }
  const WITH = { driver: ['transport'], shifts: ['hours', 'site'], site: ['hours'], lift: ['stand'] };   // questions that read two settings
  function fromLearned(item, facts, at, { left, more: { travels } }) {
    if (!globalThis.applyQuestions || !Object.keys(left).length || STOP_BUT_TEXTS.test(item.ask)) return null;
    const list = /^(pick|select|choice|own)$/.test(item.kind), { rule } = applyQuestions.classify({ ask: item.ask, options: list ? item.options : [], many: !!(item.multi || item.many), kind: item.kind === 'long' ? 'textarea' : item.kind }, at);
    if (!rule || MORE[rule.needs]?.test(item.ask) || rule.needs === 'travel' && left.travel?.[0] > 0 && left.travel[0] < 100 && !travels && !/\d/.test(item.ask) ||   // up to 10% is no yes to any travel
       left[rule.needs]?.before && !/pre-?employment|\b(?:hiring process|prior to|before)\b/i.test(item.ask)) return null;
    const open = [rule.needs, ...WITH[rule.needs] || []].filter((key) => left[key] && unset(facts[key]));
    if (!open.length) return null;
    let one = null;
    for (const some of open.reduce((all, key) => all.flatMap((each) => left[key].map((value) => ({ ...each, [key]: value }))), [{}])) {
      const said = fromSettings(item, { ...facts, ...some }, at);
      if (!said || one && JSON.stringify([said.text, said.values]) !== JSON.stringify([one.text, one.values])) return null;
      one = said;
    }
    return one;
  }
  // Questions no setting holds. Two wordings of the same one get the same answer. `no`: only a No goes over, because a Yes may be about one half of it
  const TWINS = [
    ['fired', /^have you ever been (?:involuntarily )?(?:discharged|terminated|fired|dismissed|let go)(?: from (?:a|any) (?:job|position)| from employment| by an employer)? or asked to resign(?: (?:from (?:a|any) (?:job|position)|from employment|by an employer|in lieu of (?:termination|discharge)|by any employer))?$/, 'no'],
    ['free', /^(?:please )?(?:tell usa? |indicate |list )?(?:(?:what|which) (?:days|times|hours|shifts|days and times|days and shifts|days and hours|days hours|days times) (?:are you|can you be) available(?: to work| for work)?(?: from monday through sunday)?|your availability(?: for each day of the week)?)$/, 'text'],
    ['certs', /^what (?:active |current |professional |valid )*(?:certifications?|certificates)(?: or certificates)? do you (?:currently |presently )?(?:hold|have)$/, 'text'],
    ['languages', /^what (?:other )?languages? ?s? do you speak fluently$/, 'text'],
    ['leaving', /^(?:why did you leave your (?:last|most recent|previous) (?:job|position|employer)|what (?:is|was) your reason for leaving your (?:last|most recent|previous) (?:job|position|employer))$/, 'text'],
    ['start', /^(?:when (?:are|would|will) you (?:be )?(?:available|able) to (?:start|begin)(?: work| working)?(?: if hired| if offered)?|(?:on )?what date (?:can|could) you (?:start|begin)(?: work| working)?(?: if (?:you are )?hired)?|(?:if hired |if offered a position )?(?:on )?(?:what date (?:can|could) you (?:start|begin)(?: work| working)?|what date are you available to (?:start|begin)(?: work)?|when would you be available to (?:start|begin))|date (?:you're |you are )?available to (?:start|begin)(?: work)?|when is your availability to start|what is (?:your (?:earliest |preferred |desired )?(?:possible )?start date|the soonest date you (?:would|could|can) (?:be able to )?(?:begin|start)(?: work)?)|how soon are you able to start(?: a new (?:position|job))?|earliest start date)$/, 'text'],
    ['education', /^(?:what is (?:your|the) )?highest level of education(?: completed| achieved| attained| you have completed)?$/, 'text'],
    ['reach', /^(?:what is )?(?:the best way (?:and time )?to (?:reach|contact) you|your preferred (?:method|way|form) of (?:contact|communication))$/, 'text']
  ];
  const same = (ask) => { const low = plain(String(ask ?? '').replace(/\(\s*(?:e\.? ?g|for example)[^)]*\)/gi, ' ')).replace(/ ?(?:please )?(?:check|select|choose) all that apply$/, '').replace(/\bdays \/ ?/g, 'days '); return TWINS.find(([, pattern]) => pattern.test(low)) || (PROOF.test(wording(ask).replace(/^if (?:you are )?(?:hired|selected|offered (?:a|the|this) (?:job|position)) /, '')) ? ['proof'] : undefined); };   // papers that show the right to work: only from their own answer about those papers, never from the permit
  function fromJoined(item, own, at) {
    const what = meaning(item.ask, at.company), usa = (ask) => at.country === 'US' || /\busa\b/.test(wording(ask, at.company));
    const said = [...new Set(own.filter((each) => meaning(each.ask, at.company) === what && usa(each.ask)).map((each) => plain(each.answer.join(' '))))];
    if (said.length !== 1 || !/^(yes|no)$/.test(said[0]) || !usa(item.ask)) return null;
    const list = item.kind !== 'text' && item.kind !== 'long';
    return list && (item.options || []).map(plain).sort().join() !== 'no,yes' ? null : { text: said[0] === 'yes' ? 'Yes' : 'No', topic: 'permit', test: (now) => plain(now) === said[0] };
  }
  const REACH = { email: /\be-?mail\b/, text: /\b(text|sms)\b/, phone: /\b(phone|call|calls)\b/, whatsapp: /\bwhatsapp\b/ };
  function fromTwin(item, own) {
    const kind = same(item.ask);
    if (!kind || ALWAYS_STOP.test(item.ask) || !own.length) return null;
    // days is not shifts: what they told us has to cover every one of the words that is asked for
    const parts = (ask) => kind[0] !== 'free' ? [] : /availability/i.test(ask) ? ['day'] : ['day', 'time', 'hour', 'shift'].filter((word) => new RegExp(`\\b${word}s?\\b`, 'i').test(ask));
    const covers = (ask) => { const have = parts(ask); return kind[0] !== 'free' || have.includes('day') && have.length > 1 || parts(item.ask).every((part) => have.includes(part)); };
    const answers = [...new Set(own.filter((each) => same(each.ask)?.[0] === kind[0] && covers(each.ask) && !ALWAYS_STOP.test(each.ask)).map((each) => each.answer.length === 1 ? each.answer[0] : ''))];
    if (answers.length !== 1 || !answers[0]) return null;
    const [answer] = answers, low = plain(answer), list = item.kind !== 'text' && item.kind !== 'long';
    const goes = (text) => ({ text, topic: kind[0], test: (now) => plain(now) === plain(text) });
    if (!kind[2] || kind[2] === 'no') return /^(yes|no)$/.test(low) && (low === 'no' || !kind[2]) && (!list || (item.options || []).filter((option) => plain(option) === low).length === 1 && ['yes', 'no'].every((word) => item.options.some((option) => plain(option) === word))) ? goes(low === 'yes' ? 'Yes' : 'No') : null;
    if (!list) return kind[0] === 'reach' && /\btime\b/i.test(item.ask) !== /\btime\b/i.test(own.find((each) => each.answer[0] === answer).ask) && Object.values(REACH).filter((way) => way.test(low)).length !== 1 ? null : goes(answer);
    if (kind[0] === 'free' && (item.many || item.multi)) {   // the seven days, when they gave the days as "Monday to Saturday"
      const WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'], span = low.match(/\b([a-z]+day) (?:to|through|-) ([a-z]+day)\b/), [from, to] = span ? [WEEK.indexOf(span[1]), WEEK.indexOf(span[2])] : [-1, -1];
      const days = (item.options || []).map((option) => WEEK.indexOf(plain(option).replace(/days$/, 'day')));
      if (from < 0 || to < from || days.includes(-1) || new Set(days).size !== 7 || /\b(not|except|only|or|on call)\b/.test(low)) return null;
      return several(item.options.filter((_, i) => days[i] >= from && days[i] <= to), 'free');
    }
    if (item.many || item.multi) return null;
    const hits = (item.options || []).filter((option) => plain(option) === low);
    if (hits.length === 1) return goes(hits[0]);
    if (kind[0] !== 'reach') return null;
    const ways = Object.entries(REACH).filter(([, way]) => way.test(low)).map(([way]) => way), fit = (item.options || []).filter((option) => ways.length === 1 && REACH[ways[0]].test(plain(option)));
    return fit.length === 1 && Object.values(REACH).filter((way) => way.test(plain(fit[0]))).length === 1 ? goes(fit[0]) : null;
  }
  // When they can work, in their own words from the settings page ("I'm available 24/7"). Word for word, only where a person writes the answer, never turned into a choice
  function fromAvail(item, facts) {
    const said = typeof facts.avail === 'string' ? facts.avail.trim() : '';
    if (!said || !/^(text|long)$/.test(item.kind) || same(item.ask)?.[0] !== 'free' || ALWAYS_STOP.test(item.ask)) return null;
    return { text: said, topic: 'free', test: (now) => plain(now) === plain(said) };
  }
  // "No, I hold no professional license" covers each one a state board gives. Nothing else: a forklift card or a driver's license is another thing
  const LICENCE = /^(?:do you (?:currently |presently )?(?:hold|have|possess) (?:an? |your )?(?:current |valid |active |unrestricted |unencumbered |and |\/)*[\w .'/-]{0,60}\blicen[sc]e\b|are you (?:an? )?(?:currently )?licen[sc]ed\b)/;
  const BOARD = /\b(?:r n|rns?|lpns?|lvns?|np|fnp|aprn|nurses?|nursing|occupational therapist|physical therapist|speech language pathologist|respiratory therapist|phlebotomy|pharmacist|pharmacy|dentist|dentistry|dental|physician|social worker|psychologist|attorney)\b/;
  function fromLicence(item, own) {
    const low = plain(item.ask), said = own.filter((each) => /^do you (?:currently )?(?:hold|have) (?:a|any) professional licen[sc]es?\b/.test(plain(each.ask)));
    if (!said.length || !said.every((each) => plain(each.answer.join(' ')) === 'no') || !LICENCE.test(low) || !BOARD.test(low) || /\bdriv|\bcertifi(?:ed|cat\w+)\b(?!.*\blicen[sc]e\b)|\bnot\b|\bor\b(?!.*\blicen)|\bplan|\bobtain|\beligible|\bwilling|\bexperience|\bexpir|\brevok|\bif\b/.test(low)) return null;
    const list = item.kind !== 'text' && item.kind !== 'long';
    return list && (item.options || []).map(plain).sort().join() !== 'no,yes' ? null : { text: 'No', topic: 'licence', test: (now) => plain(now) === 'no' };
  }
  // ---- "If yes, who?" ---- Only a box that has to be filled, and only when the person's own answer to what it goes with is No
  function notMine(item, others, at, match) {
    if (!item.required || item.many || item.multi) return null;
    const list = item.kind !== 'text' && item.kind !== 'long', na = (item.options || []).filter((option) => /^(?:n\/?a|not applicable)\b/i.test(option.trim()));
    if (list && na.length !== 1) return null;   // a list only when it has its own "N/A"
    const low = wording(item.ask, at.company), none = list ? { text: na[0], topic: 'follow', test: (option) => plain(option) === plain(na[0]) } : { text: 'N/A', topic: 'follow', test: (now) => /^(n\/?a|none|no|not applicable)$/i.test(String(now).trim()) };
    if (/\?.*\S/.test(item.ask) || /\b(source|agency|recruiter|website)\b/.test(low)) return null;
    if (at.here?.referral === 'no' && (/^if (?:you (?:were|are|have been) (?:being )?)?(?:employee )?(?:referred|referral)\b/.test(low) || /^names? of (?:the )?(?:referral|referrer|referring (?:employee|associate|person))(?: if applicable)?$/.test(low))) return none;
    if (at.here?.worked === 'never' && /^if (?:you (?:have )?)?(?:previously |ever |formerly )*(?:been )?(?:worked|employed)\b.*@co\b/.test(low) && !/\bnot\b(?! previously worked)/.test(low)) return none;
    if (at.here?.worked === 'never' && /^if you (?:were|are) an? (?:(?:former|previous|current)(?: or (?:former|previous|current))?) @co (?:employee|team member|associate)\b/.test(low)) return none;
    if (!/^if (?:yes|so|you answered yes)\b/.test(low) || !Array.isArray(others)) return null;
    const before = others[others.indexOf(item) - 1], said = before && !/^if\b/i.test(plain(before.ask)) && match(before, others);
    return said && (before.options?.length ? before.options.filter((option) => said.test(option)).map(plain).join() === 'no' : plain(said.text) === 'no') ? none : null;
  }

  const number = (value) => /^[\d,. ]+$/.test(value) ? value.replace(/[, ]/g, '').replace(/\.0+$/, '') : '';
  // whole: the question holds all of the page's text it is about (Workday puts the notice above a box in it), so a saved yes to a consent is a yes to exactly that
  // A criminal record and health (work-wordings.js, applyTheirs): nothing saved, whatever the system. "Do you have a disability?" on the voluntary form is a choice of its own in the settings
  const VOLUNTEER = /\bvoluntar|self[- ]?identif|\bcc-?305\b/i;
  const chosen = (item) => /disab/i.test(item.ask) && !applyTheirs.under(item.section) && (VOLUNTEER.test(item.ask) || globalThis.applyQuestions?.classify({ ask: item.ask, options: item.options || [], many: false, kind: 'select' }, {}).rule?.needs === 'disability');
  const theirs = (item) => !!(applyTheirs.under(item.section) || applyTheirs.about(item.ask)) && !chosen(item);
  const never = (ask, whole) => (whole ? /signature|\bsign here\b|\binitials\b/i : ALWAYS_STOP).test(ask);

  // What the resume shows, for a question only the person can answer for sure: years in a kind of work, from the titles and dates of their jobs, and the
  // name for "legal name". It stands ready in the pop-up for one tap, and is never filled in by itself. What the resume does not show stays empty: no 0, no No
  function onPaper(item, me, list) {
    const legal = plain(item.ask).match(/^(?:what is |please (?:enter|provide) )?(?:your )?(?:full legal|legal(?: (first|last|full))?|legal first (?:&|and) last) name(?: as it appears on .*)?$/);
    if (legal) return list ? '' : legal[1] === 'first' ? me.first : legal[1] === 'last' ? me.last : [me.first, me.last].filter(Boolean).join(' ');
    const topic = globalThis.applyQuestions?.yearsOf?.(item.ask), words = topic ? topic.split(' ') : [];
    if (!words.length) return '';
    const today = new Date(), months = new Set();
    for (const job of me.jobs || []) {
      const title = applyQuestions.skillKey(String(job.title)).split(' '), end = job.current ? { month: today.getMonth() + 1, year: today.getFullYear() } : job.end;
      if (!words.every((word) => title.includes(word)) || !job.start?.month || !end?.month) continue;
      for (let at = job.start.year * 12 + job.start.month; at < end.year * 12 + end.month; at++) months.add(at);
    }
    const years = Math.floor(months.size / 12);
    if (years < 1) return '';
    const said = applyQuestions.answer({ ask: item.ask, options: list ? item.options : [], many: false, kind: item.kind === 'long' ? 'textarea' : item.kind }, { skills: [{ name: topic, years }] }), text = said.do !== 'fill' ? '' : list ? item.options[said.pick[0]] : said.text;
    return /^no\b/i.test(text || '') ? '' : text || '';
  }
  // One skill they told us about, for later questions about that same skill and no other. "Paid experience" is not "experience": such a word has to stand in both
  const HAVE = [/^do you have (?:any )?(?:previous |prior )?experience (?:with|in|using|as an?) (.+)$/, /^do you have (?:any )?(?:previous |prior )?(.+?) experience$/];
  const KIND = /\b(?:paid|professional|direct|hands-on|relevant|field|full-?time|recent|current|continuous|consecutive|supervised|total|work|working|performing|operating)\b/g;
  function skillOf(ask, company) {
    if (!globalThis.applyQuestions || ALWAYS_STOP.test(ask) || /\blicen[sc]|\bcertif|\bdegree\b|\bif\b|\bdescribe\b|\blist\b|\bexplain\b|[?].*\w/i.test(ask)) return null;
    const said = applyQuestions.tidy(ask, company).low, low = applyQuestions.marks(said).replace(/[?.,:]/g, ' ').replace(/\s+/g, ' ').trim(), kinds = [...new Set(low.match(KIND) || [])].sort().join();
    const years = applyQuestions.yearsIn(said), have = years.topic || /\d/.test(low) ? null : HAVE.map((pattern) => low.match(pattern)?.[1]).find(Boolean), topic = years.topic || have && applyQuestions.skillKey(have);
    return !topic || /\b(?:or|this|these|following|any|other|similar|position|role|job|industry)\b/.test(topic) ? null : { topic, kinds, sense: applyQuestions.meant(topic, applyQuestions.tidy(ask, company)), role: / as an? /.test(low) ? 'as' : / (?:with|using) (?:an?|the) /.test(low) ? 'with a' : / (?:with|using) /.test(low) ? 'with' : '', type: years.how ? 'how' : years.least ? 'least' : 'have', least: +(years.least?.[1] || 0) };
  }
  // as a server, with a server, server experience: the first and the last are one, a server to work with is another
  const oneRole = (a, b) => a === b || a !== 'with a' && b !== 'with a' && (!a || !b);
  function fromSkill(item, own, facts, at) {
    const asked = skillOf(item.ask, at.company);
    if (!asked || asked.sense === 'unsure' || (facts.skills || []).some((each) => applyQuestions.skillKey(each.name) === asked.topic)) return null;
    let from = 0, to = 99, counted = false, have = new Set();
    for (const { ask, answer } of own) {
      const told = answer.length === 1 && skillOf(ask, at.company), low = plain(answer[0] || '');
      if (!told || told.topic !== asked.topic || told.kinds !== asked.kinds || told.sense !== asked.sense || !oneRole(told.role, asked.role)) continue;
      const exactly = told.type === 'how' && low.match(/^(\d{1,2})(?: years?)?$/), some = told.type === 'how' && String(answer[0]).toLowerCase().match(/^(\d{1,2}) ?(?:-|\u2013|to) ?(\d{1,2}) years?$/);
      if (exactly || some) counted = true;
      if (exactly) { from = Math.max(from, +exactly[1]); to = Math.min(to, +exactly[1]); }
      else if (some) { from = Math.max(from, +some[1]); to = Math.min(to, +some[2]); }
      else if (told.type === 'least' && low === 'yes') from = Math.max(from, told.least);
      else if (told.type === 'least' && low === 'no') to = Math.min(to, told.least - 1);
      else if (told.type === 'have' && /^(?:yes|no)$/.test(low)) have.add(low);
    }
    if (from > to || have.size > 1 || have.has('no') && from > 0) return null;   // two answers that don't fit together
    if (asked.type === 'have') {
      const said = have.size ? [...have][0] : from > 0 ? 'yes' : '';
      return said && (item.options || []).map(plain).sort().join() === 'no,yes' && !/^(text|long)$/.test(item.kind) ? { ...yesNo(said), text: said === 'yes' ? 'Yes' : 'No', topic: 'skill' } : null;
    }
    if (from === 0 && to === 99 || asked.type === 'how' && !counted) return null;   // "not a full year" is not a zero
    const [low, high] = [from, to].map((years) => fromSettings(item, { ...facts, skills: [{ name: asked.topic[0].toUpperCase() + asked.topic.slice(1), years }] }, at));
    return low && high && JSON.stringify([low.text, low.values]) === JSON.stringify([high.text, high.values]) ? low : null;
  }

  // How the pop-up shows a question: with which others it stands, what the person does there, and whether a later application can use it. Never what the answer is
  //   group: company (about this one company), facts, words (their own), agree (a statement they say yes or no to). input: tap, number, text, long. picks: what a tap writes into a box to type in
  const ABOUT = /\b(?:worked|employed|employee|employment|applied|interviewed|relatives?|related|family|friends?|know (?:anyone|someone)|refer\w*|recommend\w*|intern(?:ed)?|volunteer\w*|alum\w*)\b/, OURS = /@co|\b(?:this|our|the) (?:company|organization)\b|\bwith us\b|\bfor us\b|\bto us\b|\bour (?:team|employees)\b/;
  const WORDS = /\b(?:why|describe|tell (?:us|me)|explain|example|share|walk (?:us|me)|elaborate|strategies|in your own words)\b|\bwhat (?:makes|interests|attracted|excites|motivates)\b/i;
  const WHOLE = /\b(?:experience|years?|knowledge|background in|fluency|proficiency|ability|(?:legal|unrestricted|the) right|authorization|permission|transportation|vehicle|car|truck|licen[sc]e|driverlicense|certification|certificate|certified|diploma|ged|disability|clearance|non-?compete|conviction|felony|misdemeanor|passport|permit|(?:handler'?s?|medical|social security|green) card|own tools|insurance|smartphone|computer|internet|citizenship|sponsorship|sponsor|driving record|(?:form of|photo) id|second job)\b/;
  const MORE_THAN_YES = /^is there\b|\b(?:referr\w*|referral|promo\w*|voucher|coupon|invit\w*|pin|password|related|relatives?|another|elsewhere|specific|certain|particular|favou?rite|target|accommodations?|expires?|expired|reasons?|upload|tell|share|summari[sz]e|note|sample|(?:for|to) (?:an )?interview|prefer an?)\b/;
  function shape({ ask, kind, options }, company) {
    const text = kind === 'text' || kind === 'long', { rule } = globalThis.applyQuestions?.classify({ ask, options: options || [], many: kind === 'many', kind: kind === 'long' ? 'textarea' : kind }, { company }) || {}, low = globalThis.applyQuestions?.tidy(ask, company).low || ask.toLowerCase();
    const pledge = /\bdo you (?:understand(?! (?:spoken |written |basic |some |any )?(?:spanish|english|french|german|chinese|mandarin|arabic|russian|portuguese|korean|vietnamese|how)\b)|agree|acknowledge|consent|certify|waive|authorize|give (?:us )?(?:your )?(?:permission|consent))\b/i.test(ask), agree = pledge || ALWAYS_STOP.test(ask) || /^\W*(?:i (?:understand|have read|acknowledge|consent|agree|certify)|by (?:providing|submitting|applying|checking)|please read)\b/i.test(ask), plainFact = /\b(?:name|address|phone|e-?mail|languages?|references?|list|days|hours|years|rate|salary|pay|licen[sc]\w*|certif\w*|position|date|when)\b/;
    const ours = rule?.here && rule.needs !== 'heard' || ABOUT.test(low) && OURS.test(low) && ask.length < 260 && !/sponsor|authori[sz]|\bvisa\b/.test(low);
    const group = agree && (!text || pledge) ? 'agree' : ours ? 'company' : text && WORDS.test(ask) || kind === 'long' && !rule && !plainFact.test(low) && !/^(?:are|do|does|did|have|has|can|could|will|would|is) /.test(low) ? 'words' : 'facts';
    const skill = skillOf(ask, company), extra = skill ? { remember: true } : {};
    if (!text) return { group, input: 'tap', ...extra };
    if (/\bhow many (?:total )?years\b|^years /.test(low) && !WORDS.test(ask) && !/\?.*\w/.test(low)) return { group, input: 'number', number: { min: 0, max: 60, unit: 'years' }, ...extra };
    // a box to type in for a plain yes or no. Where they ask for more than that, it stays a box to type in
    const more = /\?.*\w|\bany(?:thing|one|body|where)?\b|\b(?:something|someone|locations?|dates?|numbers?|links?|websites?|profiles?|portfolios?|expectations?|preferred|preferences?|questions?|vacations?|allergies|languages|skills|certifications|licenses|references|hobbies|interests|goals|comments|concerns|plans|requirements|restrictions|limitations|salary|username|handle|address|e-?mail|phone|codes?|notice period|best time|github|linkedin|twitter|instagram|facebook|contact|nickname|deadline|timeline|budget|availability|schedule|manager|supervisor|reference|degree|major|gpa)\b/;
    // to have, need or get something is a plain yes or no only for the things in WHOLE. A code, a name, an offer or a referral: they want to know which
    const things = /^(?:do|does|did|have|has|will|would|are) (?:you|we|your) (?:\w+ )?(?:have|hold|own|possess|carry|got|get|gotten|receive|received|given|need|require|use|prefer|want)\b/.test(low);
    if (things && !WHOLE.test(low) || MORE_THAN_YES.test(low)) return { group, input: group === 'words' ? 'long' : 'text', ...extra };
    if (group !== 'agree' && !more.test(low) && /^(?:are|do|does|did|have|has|can|could|will|would|is) (?:you|your|this|that|our|the|there|any|anyone|someone)\b/.test(low) && !/\bif\b/i.test(ask) && !/\bany days\b|\bwhich\b|\bwhat\b|\bwhen\b|\bwho\b|\bhow\b|\blist\b|\bname\b|\bspecify\b|\bprovide\b|\bor (?!any\b|more\b|older\b|equivalent\b)/.test(low) && !WORDS.test(ask)) return { group, input: 'tap', picks: ['Yes', 'No'], ...extra };
    return { group, input: group === 'words' ? 'long' : 'text', ...extra };
  }
  // about this company first, then facts, their own words, and what they agree to last. "If yes, ..." stays behind the question it belongs to
  function inOrder(asks, company) {
    let last = 'facts';
    const all = asks.map((each) => { const how = shape(each, company); if (/^\W*if\b/i.test(each.ask)) how.group = last; last = how.group; return { ...each, ...how }; });
    return ['company', 'facts', 'words', 'agree'].flatMap((group) => all.filter((each) => each.group === group));
  }
  // given: [{ ask, answer, note }] the person's own words for this job, for exactly this question. facts: what they answered once in our settings.
  // here: what they answered about this one company. Returns match(item, items): what goes in, or null. items: everything on the page, or true when the same words are asked in two places
  function maker({ given = [], facts: told = {}, here = {}, company = '', country = '', state = '', city = '' } = {}) {
    const facts = Object.fromEntries(Object.entries(told || {}).filter(([name, value]) => !(/^(shifts|site|race)$/.test(name) && Array.isArray(value) && !value.length)));   // nothing ticked is no answer. It never means "none of them"
    const own = given.map((each) => ({ ask: each.ask ?? each.question ?? '', answer: [].concat(each.answer ?? []).map((value) => String(value).replace(/\s+/g, ' ').trim()).filter(Boolean), note: each.note || '' }));
    const at = { company, country, state, city, here };
    let read = null;
    const known = () => read ||= learn(own, facts, at);   // read once, when a question needs it
    const saved = (ask) => { const hits = own.filter((each) => exact(ask) && exact(each.ask) === exact(ask)); return new Set(hits.map((each) => JSON.stringify(each.answer))).size === 1 && hits[0].answer.length ? hits[0] : hits.length ? 'unclear' : null; };
    const match = (item, others) => {
      if (item.kind === 'file' || item.type === 'history' || !plain(item.ask || item.label)) return null;
      if (theirs(item)) return null;
      const twice = Array.isArray(others) ? others.some((each) => each !== item && each.kind !== 'file' && plain(each.ask) === plain(item.ask)) : !!others;   // one answer can't say which it is for
      if (!twice && item.kind === 'choice' && item.all.length === 1 && item.all[0].type === 'checkbox' && TEXTS.has(wording(item.ask || item.label, company)) && /^(yes|no)$/.test(facts.texts || facts.sms)) return { text: '', tick: (facts.texts || facts.sms) === 'yes', test: () => true };
      const mine = never(item.ask) || /signature/i.test(item.section || '') ? null : saved(item.ask);
      if (/\btext|\bsms\b/i.test(item.ask) && !mine) return twice || item.others ? null : fromSettings(item, facts, at);
      if (never(item.ask) || /signature/i.test(item.section || '')) return null;
      if (mine) {
        if (twice || mine === 'unclear' || item.never && item.note && plain(item.note) !== plain(mine.note)) return null;   // a text under a private question can turn its meaning round
        const values = mine.answer, equal = (option, value) => plain(option) === plain(value) || !!number(value) && number(String(option).trim()) === number(value);
        if (values.length > 1 && !item.many || item.options?.length && !values.every((value) => item.options.filter((option) => plain(option) === plain(value)).length === 1)) return null;
        return { text: values[0], values, own: true, test: (option) => equal(option, values[0]), all: (now) => { const on = now.split(' | '); return on.length === values.length && values.every((value) => on.some((each) => plain(each) === plain(value))); } };
      }
      const closed = item.kind !== 'text' && item.kind !== 'long';
      if (!twice && closed && facts.referred === 'no' && REFERRED.has(wording(item.ask, company))) return yesNo('no');   // before the next line: the word "referred" alone looks like somebody else's field
      if (item.others || twice || item.never && item.note) return null;
      const part = item.block?.kind || '';   // inside a past job or a school: "Start Date" is about that one, never about the new job
      const mind = { ...facts, ...(own.length ? known().more : {}), ...(part ? { start: 'ask' } : {}), ...(part === 'work' ? { pay: 'ask', hours: 'ask', shifts: 'ask' } : {}) };
      const said = fromFacts(item, mind, at) || (meaning(item.ask, company) ? null : fromSettings(item, mind, at));
      if (!said && JOINED.test(meaning(item.ask, company))) return fromJoined(item, own, at);
      if (said || meaning(item.ask, company)) return said;
      return (own.length && !part ? fromLearned(item, mind, at, known()) || fromDiploma(item, mind, at, known().more.diploma) || fromTwin(item, own) || fromSkill(item, own, mind, at) || fromLicence(item, own) : null) || fromAvail(item, facts) || notMine(item, others, at, match);
    };
    // for a system's own file that reads its fields itself: the saved words, or null
    match.saved = (ask, whole) => { const hit = never(ask, whole) || theirs({ ask, section: '' }) ? null : saved(ask); return hit && hit !== 'unclear' ? hit.answer : null; };
    match.company = company;
    match.any = own.length > 0 || Object.keys(facts).length > 0 || Object.keys(here).length > 0;
    return match;
  }
  return { meaning, plain, maker, onPaper, inOrder, stops: (item) => ALWAYS_STOP.test(item.ask) || ALWAYS_STOP.test(item.section) };
})();
