// THE question matcher: the panel, Autopilot and every system's own file ask here, and nowhere else. It only repeats what the person answered
// themselves, for this very job or once in our settings. Anything turned around, mixed or new comes back empty: ask. In this order:
//   1. their own answer for this job, to the same question word for word
//   2. work permit and sponsorship: only wordings from the checked list (work-wordings.js), never by rule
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

  const yesNo = (answer) => ({ text: '', test: (option) => plain(option) === answer });
  function fromFacts(item, facts, { company, country }) {
    const { authorized, sponsor } = facts;   // two answers the person gave. One is never worked out from the other
    const what = meaning(item.ask, company);
    // their answers are about the United States. A question that doesn't name the country is only about it when the job is there
    if (what && what !== 'authorized' && country !== 'US' && !/\busa\b/.test(wording(item.ask, company))) return null;
    // A second choice that starts with yes or no and says more ("Yes, but I will need sponsorship") makes it the person's decision
    const strict = (answer) => { const want = { text: '', test: () => false, resolve(options) { const said = options.map(plain).filter((option) => /^(yes|no)\b/.test(option)); if (!said.includes(answer) || new Set(said).size !== said.length || said.some((option) => !/^(yes|no)$/.test(option))) return false; want.test = yesNo(answer).test; delete want.resolve; return true; } }; return want; };
    switch (what) {
      case 'authorized': case 'authorizedThere': return /^(yes|no)$/.test(authorized) ? strict(authorized) : null;
      case 'sponsor': return /^(yes|no)$/.test(sponsor) ? strict(sponsor) : null;
      case 'sponsorPart': return sponsor === 'no' ? strict('no') : null;   // "yes" does not say if it is now or later
      case 'worksWithoutSponsor': return authorized === 'yes' && sponsor === 'no' ? strict('yes') : authorized === 'no' ? strict('no') : null;   // needs a sponsor, now OR later: that doesn't say if they can work without one today
    }
    const self = SELF.find(([, pattern]) => pattern.test(plain(item.ask.replace(/\(optional\)/i, ''))))?.[0];
    const said = self && facts[self];
    if (!said || said === 'ask') return null;
    return said === 'decline' ? { text: '', test: (option) => DECLINE.test(plain(option)) } : { text: '', test: (option) => plain(option) === plain(said) };
  }

  // ---- the rules ----
  // never by rule: they were wrong on sponsorship in three of the four first runs on unseen questions (tests/apply/questions/REPORT.md)
  const LIST_ONLY = new Set(['permit', 'sponsor', 'citizen']);
  const unset = (value) => value === undefined || value === null || value === '' || value === 'ask' || Array.isArray(value) && !value.length;
  // the few settings that had another name or shape before questions.js
  function settingsOf(facts) {
    const all = Object.fromEntries((globalThis.applyQuestionData?.SETTINGS || []).map(({ id }) => [id, /^(start|lift|travel)$/.test(id) && /^\d+$/.test(facts[id]) ? +facts[id] : facts[id]]).filter(([, value]) => !unset(value)));
    delete all.sponsor;
    if (/^(yes|no)$/.test(facts.texts)) all.sms = facts.texts;
    const gender = { Male: 'man', Female: 'woman' }[facts.gender];
    if (gender) all.gender = gender;
    return all;
  }
  function byRule(item, standing, at) {
    if (!globalThis.applyQuestions || /signature/i.test(item.never || '')) return null;
    const many = !!item.many || item.kind === 'choice' && item.all?.length > 1 && item.all[0].type === 'checkbox';
    const kind = item.kind === 'long' ? 'long' : item.kind === 'text' ? /^(number|date)$/.test(item.el?.type) ? item.el.type : 'text' : '';
    const { rule, topic } = applyQuestions.classify({ ask: item.ask, options: item.options || [], many, kind }, at);
    if (!rule || LIST_ONLY.has(topic) || item.pledge && topic !== 'sms') return null;
    if (topic === 'race' && /hispanic|latin/i.test(item.ask) && !unset(standing.hispanic)) return null;   // they answered that one by itself
    if (unset((rule.here ? at.here : standing)?.[rule.needs])) return null;
    // the answer depends on the choices the page offers, so it is made when they are known
    const want = { text: '', test: () => false, topic, resolve(options) {
      const got = applyQuestions.answer({ ask: item.ask, options, many, kind }, standing, at);
      if (got.do !== 'fill') return false;
      const text = options.length ? got.pick.length === 1 ? options[got.pick[0]] : '' : got.text;
      if (!text || options.filter((option) => plain(option) === plain(text)).length > 1) return false;
      want.text = text;
      want.test = (option) => plain(option) === plain(text);
      delete want.resolve;
      return true;
    } };
    return want;
  }

  const number = (value) => /^[\d,. ]+$/.test(value) ? value.replace(/[, ]/g, '').replace(/\.0+$/, '') : '';
  // whole: the question holds all of the page's text it is about (Workday puts the notice above a box in it), so a saved yes to a consent is a yes to exactly that
  const never = (ask, whole) => (whole ? /signature|\bsign here\b|\binitials\b/i : ALWAYS_STOP).test(ask);

  // given: [{ ask, answer, note }] the person's own words for this job, for exactly this question. facts: what they answered once in our settings.
  // here: what they answered about this one company. Returns match(item, items): what goes in, or null. items: everything on the page
  function maker({ given = [], facts = {}, here = {}, company = '', country = '', state = '', city = '' } = {}) {
    const own = given.map((each) => ({ ask: each.ask ?? each.question ?? '', answer: [].concat(each.answer ?? []).map((value) => String(value).replace(/\s+/g, ' ').trim()).filter(Boolean), note: each.note || '' }));
    const standing = { ...settingsOf(facts), hispanic: facts.hispanic }, at = { company, country, state, city, here };
    const saved = (ask) => { const hits = own.filter((each) => exact(ask) && exact(each.ask) === exact(ask)); return new Set(hits.map((each) => JSON.stringify(each.answer))).size === 1 && hits[0].answer.length ? hits[0] : hits.length ? 'unclear' : null; };
    const match = (item, items = [item]) => {
      if (item.kind === 'file' || item.type === 'history' || !plain(item.ask || item.label)) return null;
      if (items.filter((each) => each.kind !== 'file' && plain(each.ask) === plain(item.ask)).length > 1) return null;   // the same words in two places: one answer can't say which it is for
      if (item.kind === 'choice' && item.all.length === 1 && item.all[0].type === 'checkbox' && TEXTS.has(wording(item.ask || item.label, company)) && /^(yes|no)$/.test(facts.texts)) return { text: '', tick: facts.texts === 'yes', test: () => true };
      const mine = never(item.ask) || /signature/i.test(item.section || '') ? null : saved(item.ask);
      if (mine) {
        if (mine === 'unclear' || item.never && item.note && plain(item.note) !== plain(mine.note)) return null;   // a text under a private question can turn its meaning round
        const values = mine.answer, equal = (option, value) => plain(option) === plain(value) || !!number(value) && number(String(option).trim()) === number(value);
        if (values.length > 1 && !item.many || item.options && !values.every((value) => item.options.filter((option) => plain(option) === plain(value)).length === 1)) return null;
        return { text: values[0], values, own: true, test: (option) => equal(option, values[0]), all: (now) => { const on = now.split(' | '); return on.length === values.length && values.every((value) => on.some((each) => plain(each) === plain(value))); } };
      }
      const closed = item.kind !== 'text' && item.kind !== 'long';
      if (closed && facts.referred === 'no' && REFERRED.has(wording(item.ask, company))) return yesNo('no');   // before the next line: the word "referred" alone looks like somebody else's field
      if (item.others || item.never && item.note || /signature/i.test(item.section || '')) return null;
      if (closed && !ALWAYS_STOP.test(item.ask)) {
        const fact = fromFacts(item, facts, { company, country });
        if (fact) return fact;
      }
      return meaning(item.ask, company) ? null : byRule(item, standing, at);
    };
    // for a system's own file that reads its fields itself: the saved words, or null
    match.saved = (ask, whole) => { const hit = never(ask, whole) ? null : saved(ask); return hit && hit !== 'unclear' ? hit.answer : null; };
    return match;
  }
  return { meaning, plain, maker, stops: (item) => ALWAYS_STOP.test(item.ask) || ALWAYS_STOP.test(item.section) };
})();
