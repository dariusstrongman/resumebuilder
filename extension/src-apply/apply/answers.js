// Autopilot's answers to the questions only the person can answer. They answered each one themselves, once, in our settings, or for this very
// job. This only repeats that answer to a question that means exactly the same. Anything turned around, mixed or new comes back empty: ask.
globalThis.applyAnswers = (() => {
  // words in brackets change a question or a choice ("Python" and "Java", "No" and "No (but later)"), so they count. Only these notes don't
  const NOTE = /\((?:optional|required|e\.? ?g\b|i\.? ?e\b|for example|such as)(?:[^()]|\([^()]*\))*\)/g;
  const plain = (text) => String(text ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(NOTE, ' ').replace(/\bu\.? ?s\.?( ?a\.?)?(?=\W|$)/g, 'usa').replace(/[*\u2731:?!.()",/]/g, ' ').replace(/\s+/g, ' ').trim();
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

  const yesNo = (answer) => ({ text: '', test: (option) => plain(option) === answer });
  function fromFacts(item, facts, { company, country }) {
    const { authorized, sponsor } = facts;   // two answers the person gave. One is never worked out from the other
    const what = meaning(item.ask, company);
    // their answers are about the United States. A question that doesn't name the country is only about it when the job is there
    if (what && what !== 'authorized' && country !== 'US' && !/\busa\b/.test(wording(item.ask, company))) return null;
    switch (what) {
      case 'authorized': case 'authorizedThere': return /^(yes|no)$/.test(authorized) ? yesNo(authorized) : null;
      case 'sponsor': return /^(yes|no)$/.test(sponsor) ? yesNo(sponsor) : null;
      case 'sponsorPart': return sponsor === 'no' ? yesNo('no') : null;   // "yes" does not say if it is now or later
      case 'worksWithoutSponsor': return authorized === 'yes' && sponsor === 'no' ? yesNo('yes') : sponsor === 'yes' || authorized === 'no' ? yesNo('no') : null;
    }
    const self = SELF.find(([, pattern]) => pattern.test(plain(item.ask.replace(/\(optional\)/i, ''))))?.[0];
    const said = self && facts[self];
    if (!said || said === 'ask') return null;
    return said === 'decline' ? { text: '', test: (option) => DECLINE.test(plain(option)) } : { text: '', test: (option) => plain(option) === plain(said) };
  }
  // given: [{ ask, answer }] the person's own words for this job, for exactly this question
  return {
    meaning, stops: (item) => ALWAYS_STOP.test(item.ask) || ALWAYS_STOP.test(item.section),
    maker: ({ given = [], facts = {}, company = '', country = '' }) => (item, twice) => {   // twice: the same words are asked in two places, so one answer can't say which it is for
      if (item.kind === 'choice' && item.all.length === 1 && item.all[0].type === 'checkbox' && TEXTS.has(wording(item.ask || item.label, company)) && /^(yes|no)$/.test(facts.texts)) return { text: '', tick: facts.texts === 'yes', test: () => true };
      if (ALWAYS_STOP.test(item.ask) || /signature/i.test(item.section)) return null;
      const own = given.filter((each) => plain(each.ask) === plain(item.ask));
      if (own.length) return own.length === 1 && own[0].answer && !twice ? { text: own[0].answer, test: (option) => plain(option) === plain(own[0].answer), own: true } : null;
      if (item.kind !== 'text' && item.kind !== 'long' && !twice && facts.referred === 'no' && REFERRED.has(wording(item.ask, company))) return yesNo('no');
      return item.kind === 'text' || item.kind === 'long' || item.others || twice ? null : fromFacts(item, facts, { company, country });
    }
  };
})();
