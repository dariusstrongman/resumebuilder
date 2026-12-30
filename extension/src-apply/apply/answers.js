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

  // The question has to be about the person and ask it straight: "are you ... to work", "will you now or in the future need ...".
  // Finding the words somewhere is not enough: "is your spouse authorized", "free of any need for sponsorship"
  const TIME = "(?:(?:now|currently|presently|or|and|also|will|would|do|you|in|the|at|any|time|point|later|future) )*";
  const NEED = new RegExp(`^(?:in order [\\w' -]{5,90} )?(?:do|will|would) you ${TIME}(?:require|need) `);
  const MAY = /^(?:if the (?:position|job|role) (?:you are applying for )?is in the (?:usa|united states) )?are you (?:currently |now |presently )?(?:legally |lawfully )?(?:work )?(?:authori[sz]ed|eligible|able|unable) to /;
  const LIMITED = /\b(only|temporar\w*|limited|present|until|expir\w*|restrict\w*|part[- ]time|years?|months?)\b/;
  // "sponsorship or a relocation payment" asks two things. After "or" only more of the same may follow
  const mixed = (text) => text.replace(/^in order .*? (?=(?:do|will|would) you )/, '').split(/ (?:or|and\/or) /).slice(1).some((part) => !/^(in|at|will|would|later|other|any|another|maintain|continue|extend|transfer|employ\w*)\b|sponsor|visa|immigra|\bwork\b|status|permit|future|\b[a-z]{1,2}-\d/.test(part.split(' ').slice(0, 7).join(' ')));

  // the exact meaning of a question, or ''
  function meaning(ask) {
    const text = plain(ask);
    if (ELSEWHERE.test(text)) return '';
    const sponsor = /\bsponsor(ship|ed)?\b/.test(text), may = MAY.test(text);
    if (!may && !NEED.test(text)) return '';
    if (may && /\bunable to work\b.*\bwithout\b.*\bsponsor/.test(text)) return (text.match(new RegExp(TURNED, 'g')) || []).length === 2 ? 'needsSponsor' : '';
    if (may && /\b(authori[sz]ed|eligible|able) to (lawfully |legally )?work\b.*\bwithout\b.*\bsponsor/.test(text)) return (text.match(new RegExp(TURNED, 'g')) || []).length === 1 ? 'worksWithoutSponsor' : '';
    if (TURNED.test(text)) return '';
    if (sponsor && !may && !mixed(text) && !/\bcitizen|permanent resident|\bopt\b do you\b/.test(text)) return /\bfuture\b|\blater\b|\bany (point|time)\b/.test(text) && /\bnow\b|\bcurrently\b/.test(text) ? 'sponsor' : 'sponsorPart';
    if (may && !sponsor && !LIMITED.test(text) && !/\bvisa\b|citizen|unrestricted/.test(text) && HERE.test(text) && /\b(authori[sz]ed|eligible) to (lawfully |legally )?work\b|\b(legally|lawfully) (work )?(authori[sz]ed|eligible) to work\b|\bauthori[sz]ed to work (lawfully|legally)\b|\beligible to work legally\b/.test(text)) return 'authorized';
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
    // twice: the same words are asked in two places, so one answer can't say which it is for
    maker: ({ given = [], facts = {} }) => (item, twice) => {
      if (ALWAYS_STOP.test(item.ask) || /signature/i.test(item.section)) return null;
      const own = given.filter((each) => plain(each.ask) === plain(item.ask));
      if (own.length) return own.length === 1 && own[0].answer && !twice ? { text: own[0].answer, test: (option) => plain(option) === plain(own[0].answer), own: true } : null;
      return item.kind === 'text' || item.kind === 'long' || item.others ? null : fromFacts(item, facts);
    }
  };
})();
