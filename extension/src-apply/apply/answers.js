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
  // Not from here: permit, sponsorship and status (the checked list above), a criminal record, and agreeing to a check or a test
  const NOT_HERE = new Set(['permit', 'sponsor', 'status', 'crime', 'background', 'drugtest', 'signature', 'consent']);
  const STOP_BUT_TEXTS = new RegExp(ALWAYS_STOP.source.replace('text messag|\\bsms\\b|', ''), 'i');
  function fromSettings(item, facts, at) {
    if (!globalThis.applyQuestions) return null;
    // a wording that asks for consent to texts: a saved No is repeated, a Yes is given by the person
    const texts = /\btext|\bsms\b/i.test(item.ask) && facts.sms === 'no' && !/certif|signature|\bterms\b|privacy|polic|background|drug|e-?mail|call/i.test(item.ask);
    if (!texts && (STOP_BUT_TEXTS.test(item.ask) || STOP_BUT_TEXTS.test(item.section))) return null;
    const list = /^(pick|select|choice|own)$/.test(item.kind);
    if (list && !item.options?.length || item.options?.length === 1) return null;
    const said = applyQuestions.answer({ ask: item.ask, options: list ? item.options : [], many: !!(item.multi || item.many), kind: item.kind === 'long' ? 'textarea' : item.kind }, facts, at);
    if (said.do !== 'fill' || NOT_HERE.has(said.topic)) return null;
    if (/driv|licen|transport/.test(said.topic) && /\b(and|or)\b/i.test(item.ask.replace(/\bto and from\b/gi, ' '))) return null;   // a car and a license are two questions
    if (!list) return said.text ? { text: said.text, topic: said.topic, test: (now) => plain(now) === plain(said.text) } : null;
    const [one, more] = said.pick.map((i) => item.options[i]);
    if (/^hear/.test(said.topic) && /^other/i.test(one || '')) return null;   // "Other" would hide where they really found it
    return !one || more ? null : { text: one, topic: said.topic, test: (option) => plain(option) === plain(one) };   // several at once: the person
  }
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
    if (options.length < 2 || country !== 'US' && !/\busa\b/.test(here) || /\b(canada|canadian|mexico|uk|united kingdom|europe|eu)\b/.test(here)) return null;
    const known = { ...permit(facts), when: /^(never|later|now)$/.test(facts.sponsor) ? facts.sponsor : '', status: /^(citizen|resident|refugee|other)$/.test(facts.status) ? facts.status : '' };
    const said = options.map((option) => STATES[wording(option, company)]?.(known));
    if (!known.now || said.includes(undefined) || said.filter(Boolean).length !== 1) return null;
    const text = options[said.indexOf(true)];
    return { text, test: (option) => plain(option) === plain(text) };
  }
  // Differently worded and turned round: "Can you work without sponsorship?", "Do you require immigration assistance?". questions.js has to know every
  // word of it, and these never pass: anything about citizenship (a permit to work says nothing about it), a "not" of any kind, two questions in one
  const CITIZEN = /\bcitizen|\bnational(s|ity)?\b|\bresident\b|\bgreen card\b|\bclearance\b|\bitar\b|\bexport\b/;
  const TURNED = /\bnot?\b|n't\b|\bnever\b|\bunable\b|\bunless\b|\bexcept\b|\bother than\b|\bneither\b|\bnor\b|\binelig|\bunauth|\brefus|\bden(y|ied)\b|\bfree of\b/;
  function byRule(item, facts, at) {
    const low = wording(item.ask, at.company), yes = (item.options || []).map(plain).sort().join() === 'no,yes';
    if (!yes || !globalThis.applyQuestions || at.country !== 'US' && !/\busa\b/.test(low)) return null;
    if (!/\busa\b/.test(low) && /\b(countr(y|ies)|locat\w*|region|here|there|place|state|province|abroad)\b/.test(low)) return null;   // "where this job is": the page may be about another country than we were told
    if (CITIZEN.test(low) || TURNED.test(low) || (item.ask.match(/\?/g) || []).length > 1 || /\b(and|or|also|if|so)\b.*\b(do|does|will|would|are|is|can|could|have) you\b/.test(low)) return null;
    if (/\b(authorized|eligible|permitted|entitled|allowed|right)\b.*\b(and|or)\b.*\b(sponsor\w*|visa|immigration)\b/.test(low) && !/\bwithout\b/.test(low)) return null;
    if ((item.ask.match(/\b[A-Z]{2,6}\b/g) || []).some((word) => !/^(US|USA|OPT|CPT|STEM|TN|EAD|VISA|YES|NO|NOW|OR|AND|THE|WORK|DO|YOU|ARE)$/.test(word) && !String(at.company || '').includes(word))) return null;   // letters we do not know
    const { now, any, sponsor } = permit(facts);
    if (!now || !sponsor || !/\byou\b/.test(low)) return null;   // "Work authorization" alone is a heading
    if (/\b(any|all|every) (?:\w+ )?(employers?|company|companies)\b/.test(low) && any !== 'yes') return any === 'no' && now === 'yes' ? yesNo('no') : null;
    if (/\bvisa\b/.test(low) && !/sponsor|support|assist|immigration/.test(low) && !/^(citizen|resident)$/.test(facts.status)) return null;   // one may need a visa and no sponsor
    const when = facts.sponsor === 'no' ? 'never' : facts.sponsor;   // an older "yes" does not say if it means now or later
    if (!/^(never|later|now)$/.test(when)) return null;
    const said = applyQuestions.answer({ ask: item.ask, options: item.options, many: false, kind: item.kind }, { ...facts, sponsor: when, workUS: now }, at);
    return said.do === 'fill' && /^(permit|sponsor)$/.test(said.topic) && said.pick?.length === 1 ? { ...yesNo(plain(item.options[said.pick[0]])), topic: said.topic } : null;
  }
  function fromFacts(item, facts, { company, country, ...more }) {
    const { now: authorized, any, sponsor } = permit(facts);
    const what = meaning(item.ask, company);
    if (item.kind === 'text' || item.kind === 'long') return what ? inWords(what, facts, { company, country }, item) : null;
    // their answers are about the United States. A question that doesn't name the country is only about it when the job is there
    // the choices have to be a plain Yes and No. An option that says more ("Yes, but I will need sponsorship") makes it the person's decision
    if (what && (item.options || []).map(plain).sort().join() !== 'no,yes') return fromStatements(item, facts, { company, country });
    if (!what && /authori[sz]|eligib|sponsor|\bvisa\b|immigration|\bright to work\b|\b(allowed|permitted|entitled|able) to (legally |lawfully )?work\b/i.test(item.ask)) return byRule(item, facts, { ...more, company, country }) || fromStatements(item, facts, { company, country });
    if (what && what !== 'authorized' && country !== 'US' && !/\busa\b/.test(wording(item.ask, company))) return null;
    switch (what) {
      case 'authorized': case 'authorizedThere': return /^(yes|no)$/.test(authorized) ? yesNo(authorized) : null;
      case 'authorizedAny': return authorized === 'no' ? yesNo('no') : authorized && any ? yesNo(any) : null;
      case 'sponsor': return /^(yes|no)$/.test(sponsor) ? yesNo(sponsor) : null;
      case 'sponsorPart': return sponsor === 'no' ? yesNo('no') : null;   // "yes" does not say if it is now or later
      case 'worksNeverSponsor': return authorized === 'yes' && sponsor === 'no' && any !== 'no' ? yesNo('yes') : authorized === 'no' || sponsor === 'yes' ? yesNo('no') : null;   // "now or in the future": a sponsor at any time means no
      case 'worksWithoutSponsor': return authorized === 'yes' && sponsor === 'no' && any !== 'no' ? yesNo('yes') : authorized === 'no' ? yesNo('no') : null;   // needs a sponsor, now OR later: that doesn't say if they can work without one today
    }
    const self = SELF.find(([, pattern]) => pattern.test(plain(item.ask.replace(/\(optional\)/i, ''))))?.[0];
    const said = self && facts[self];
    if (!said || said === 'ask') return null;
    return said === 'decline' ? { text: '', test: (option) => DECLINE.test(plain(option)) } : { text: '', test: (option) => plain(option) === plain(said) };
  }
  const number = (value) => /^[\d,. ]+$/.test(value) ? value.replace(/[, ]/g, '').replace(/\.0+$/, '') : '';
  // whole: the question holds all of the page's text it is about (Workday puts the notice above a box in it), so a saved yes to a consent is a yes to exactly that
  const never = (ask, whole) => (whole ? /signature|\bsign here\b|\binitials\b/i : ALWAYS_STOP).test(ask);

  // given: [{ ask, answer, note }] the person's own words for this job, for exactly this question. facts: what they answered once in our settings.
  // here: what they answered about this one company. Returns match(item, items): what goes in, or null. items: everything on the page, or true when the same words are asked in two places
  function maker({ given = [], facts = {}, here = {}, company = '', country = '', state = '', city = '' } = {}) {
    const own = given.map((each) => ({ ask: each.ask ?? each.question ?? '', answer: [].concat(each.answer ?? []).map((value) => String(value).replace(/\s+/g, ' ').trim()).filter(Boolean), note: each.note || '' }));
    const at = { company, country, state, city, here };
    const saved = (ask) => { const hits = own.filter((each) => exact(ask) && exact(each.ask) === exact(ask)); return new Set(hits.map((each) => JSON.stringify(each.answer))).size === 1 && hits[0].answer.length ? hits[0] : hits.length ? 'unclear' : null; };
    const match = (item, others) => {
      if (item.kind === 'file' || item.type === 'history' || !plain(item.ask || item.label)) return null;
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
      return fromFacts(item, facts, at) || (meaning(item.ask, company) ? null : fromSettings(item, facts, at));
    };
    // for a system's own file that reads its fields itself: the saved words, or null
    match.saved = (ask, whole) => { const hit = never(ask, whole) ? null : saved(ask); return hit && hit !== 'unclear' ? hit.answer : null; };
    match.any = own.length > 0 || Object.keys(facts).length > 0 || Object.keys(here).length > 0;
    return match;
  }
  return { meaning, plain, maker, stops: (item) => ALWAYS_STOP.test(item.ask) || ALWAYS_STOP.test(item.section) };
})();
