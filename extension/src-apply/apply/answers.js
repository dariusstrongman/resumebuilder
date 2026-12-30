// Autopilot's answers to the questions only the person can answer. They answered each one themselves, once, in our settings, or for this very
// job. This only repeats that answer to a question that means exactly the same. Anything turned around, mixed or new comes back empty: ask.
globalThis.applyAnswers = (() => {
  // words in brackets change a question or a choice ("Python" and "Java", "No" and "No (but later)"), so they count. Only these notes don't
  const NOTE = /\((?:optional|required|e\.? ?g\b|i\.? ?e\b|for example|such as)(?:[^()]|\([^()]*\))*\)/g;
  const plain = (text) => String(text ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(NOTE, ' ').replace(/\bu\.? ?s\.?( ?a\.?)?(?=\W|$)/g, 'usa').replace(/[*\u2731:?!.()",/]/g, ' ').replace(/\s+/g, ' ').trim();
  // these stop every time, also with an answer saved
  const ALWAYS_STOP = /signature|\bsign\b|\binitials\b|\bcertif(y|ication that)|under penalty|perjury|truthful|true and (complete|correct|accurate)|personally completed|\battest|consent|\bagree\b|acknowledg|arbitration|text messag|\bsms\b|social security|\bssn\b|date of birth|birth ?date|password|\b(ai|chatgpt|automated|a bot|artificial intelligence)\b/i;
  const TURNED = /\b(unable|cannot|can not|not|without|unless|except|never|lack|neither|nor|no longer|other than)\b|n't\b/;
  const ELSEWHERE = /\b(canada|canadian|mexico|poland|germany|france|spain|italy|ireland|netherlands|portugal|sweden|finland|india|australia|singapore|japan|brazil|israel|uk|united kingdom|england|eu|european|europe|emea|apac)\b/;
  const HERE = /\b(usa|united states)\b/;

  // the exact meaning of a question, or ''
  function meaning(ask) {
    const text = plain(ask);
    if (ELSEWHERE.test(text)) return '';
    const sponsor = /\bsponsor(ship|ed)?\b/.test(text);
    if (/\bunable to work\b.*\bwithout\b.*\bsponsor/.test(text)) return (text.match(new RegExp(TURNED, 'g')) || []).length === 2 ? 'needsSponsor' : '';
    if (/\b(authori[sz]ed|eligible|able) to (lawfully |legally )?work\b.*\bwithout\b.*\bsponsor/.test(text)) return (text.match(new RegExp(TURNED, 'g')) || []).length === 1 ? 'worksWithoutSponsor' : '';
    if (TURNED.test(text)) return '';
    if (sponsor && /\b(require|need)\b/.test(text) && !/\bcitizen|permanent resident|\bopt\b do you\b/.test(text)) return /\bfuture\b|\blater\b|\bany (point|time)\b/.test(text) && /\bnow\b|\bcurrently\b/.test(text) ? 'sponsor' : 'sponsorPart';
    if (!sponsor && !/\bvisa\b|citizen|unrestricted/.test(text) && HERE.test(text) && /\b(authori[sz]ed|eligible) to (lawfully |legally )?work\b|\b(legally|lawfully) (work )?(authori[sz]ed|eligible) to work\b|\bauthori[sz]ed to work (lawfully|legally)\b|\beligible to work legally\b/.test(text)) return 'authorized';
    return '';
  }
  const SELF = [['gender', /^(gender|what is your gender|i identify my gender as|gender identity)$/], ['race', /^(race|ethnicity|race and ethnicity|race ethnicity|race or ethnicity|what is your race or ethnicity)$/], ['hispanic', /^are you hispanic (or )?latino$|^are you hispanic latino$/],
    ['veteran', /^(veteran status|protected veteran status|what is your veteran status)$/], ['disability', /^(disability status|what is your disability status)$/]];
  const DECLINE = /prefer not|declin|(don't|do not|not) (wish|want) to (answer|say|disclose|self)|choose not|not to (answer|say|disclose|self)/;

  const yesNo = (answer) => ({ text: '', test: (option) => plain(option) === answer });
  function fromFacts(item, facts) {
    const { authorized, sponsor } = facts;   // two answers the person gave. One is never worked out from the other
    switch (meaning(item.ask)) {
      case 'authorized': return /^(yes|no)$/.test(authorized) ? yesNo(authorized) : null;
      case 'sponsor': return /^(yes|no)$/.test(sponsor) ? yesNo(sponsor) : null;
      case 'sponsorPart': return sponsor === 'no' ? yesNo('no') : null;   // "yes" does not say if it is now or later
      case 'needsSponsor': return sponsor === 'yes' ? yesNo('yes') : sponsor === 'no' && authorized === 'yes' ? yesNo('no') : null;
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
    maker: ({ given = [], facts = {} }) => (item) => {
      if (ALWAYS_STOP.test(item.ask) || /signature/i.test(item.section)) return null;
      const own = given.filter((each) => plain(each.ask) === plain(item.ask));
      if (own.length) return own.length === 1 && own[0].answer ? { text: own[0].answer, test: (option) => plain(option) === plain(own[0].answer), own: true } : null;
      return item.kind === 'text' || item.kind === 'long' ? null : fromFacts(item, facts);
    }
  };
})();
