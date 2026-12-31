// What we know for sure about the person, from the resume text the site saved (its own ** and | format) and what they confirmed on
// their account. A detail that can be read two ways is left out: an empty field is better than a wrong one.
globalThis.applyPerson = (() => {
  const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
  const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const clean = (value) => String(value ?? '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();

  function names(line) {
    let name = clean(line).replace(/,\s*(?:[A-Z][A-Za-z.]{1,7}(?:[-, ]+|$))+$/, '');   // "Robin Vale, RN, BSN"
    if (!/^[\p{L}][\p{L}.'\u2019 -]{2,60}$/u.test(name)) return {};
    if (name === name.toUpperCase()) name = name.toLowerCase().replace(/(^|[\s'\u2019-])\p{L}/gu, (all) => all.toUpperCase());
    const parts = name.split(' ');
    const out = { full: name };
    if (parts.length === 2 && parts.every((part) => part.replace(/\W/g, '').length > 1)) [out.first, out.last] = parts;
    else if (parts.length === 3 && /^[A-Z]\.?$/i.test(parts[1])) [out.first, , out.last] = parts;   // "Robin J. Vale". Any other three words can split two ways
    return out;
  }

  function dates(text) {
    const point = (part) => {
      const named = part.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?,? +((?:19|20)\d\d)\b/i);
      if (named) return { month: MONTHS.findIndex((month) => month.startsWith(named[1].toLowerCase())) + 1, year: +named[2] };
      const number = part.match(/\b(0?[1-9]|1[0-2])\/((?:19|20)\d\d)\b/);
      if (number) return { month: +number[1], year: +number[2] };
      const year = part.match(/\b((?:19|20)\d\d)\b/);
      return year ? { month: 0, year: +year[1] } : null;
    };
    const [from = '', to = ''] = clean(text).split(/\s+(?:-|\u2013|\u2014|to)\s+|\s*[\u2013\u2014]\s*/i);
    return { start: point(from), end: point(to), current: /\b(present|current|now)\b/i.test(to) };
  }

  function degree(text) {
    const value = clean(text);
    const KINDS = [
      ['phd', /^(ph\.? ?d\.?|doctor of philosophy)(?=\W|$)/i], ['md', /^(m\.d\.|md|doctor of medicine)(?=\W|$)/i], ['jd', /^(j\.d\.|jd|juris doctor)(?=\W|$)/i],
      ['mba', /^(m\.?b\.?a\.?|master of business administration)(?=\W|$)/i],
      ['master', /^(master'?s?(?: of (?:science|arts|education|public health|engineering|social work))?(?: degree)?|m\.(?:a|s|ed|sc)\.|ms|ma|msc|med)(?=\W|$)/i],
      ['bachelor', /^(bachelor'?s?(?: of (?:science|arts|business administration|fine arts|engineering))?(?: degree)?|b\.(?:a|s|sc|b\.a|f\.a)\.|bs|ba|bsc|bba|bfa)(?=\W|$)/i],
      ['associate', /^(associate'?s?(?: of (?:science|arts|applied science))?(?: degree)?|a\.(?:a|s|a\.s)\.|aa|as|aas)(?=\W|$)/i],
      ['highschool', /^high school (diploma|graduate)(?=\W|$)|^high school$/i]
    ];
    for (const [kind, pattern] of KINDS) {
      const hit = value.match(pattern);
      if (!hit) continue;
      const rest = value.slice(hit[0].length).replace(/^[\s,:-]*(?:in|of)?\s+|^[\s,:-]+/i, '').replace(/\(.*$/, '').trim();
      const field = kind === 'highschool' ? '' : /business administration$/i.test(hit[0]) && !rest ? 'Business Administration' : rest;
      return { kind, field: /^[\p{L}][\p{L} &,'-]{2,60}$/u.test(field) ? field : '' };
    }
    return { kind: '', field: '' };
  }

  const HEADS = { skills: /^(core |key |technical )?skills$/i, work: /^(professional |work |relevant )?experience$|^(work|employment) history$/i, school: /^education( and training)?$/i };
  function sections(lines) {
    const out = { top: [], work: [], school: [], skills: [] };
    let at = 'top';
    lines.forEach((line, i) => {
      const bare = line.replace(/^#+\s*/, '').replace(/:$/, '').trim();
      const head = bare.length <= 40 && !/[|@]/.test(bare) && (/^[A-Z][A-Z &/,'-]{3,}$/.test(bare) || HEADS.work.test(clean(bare)) || HEADS.school.test(clean(bare)) || /^(summary|skills|certifications|additional|profile|objective)$/i.test(clean(bare)));
      if (head && i > 1) at = HEADS.work.test(clean(bare)) ? 'work' : HEADS.school.test(clean(bare)) ? 'school' : HEADS.skills.test(clean(bare)) ? 'skills' : at === 'top' && !/summary|skill|profile|objective|certif|competenc|additional|project|award|volunteer|licens/i.test(bare) ? 'top' : 'other';
      else out[at]?.push(line);
    });
    return out;
  }
  // "**Title**" then "Company | Place | Dates"
  function entries(lines) {
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const head = lines[i].match(/^\*\*(.+?)\*\*\s*\|?\s*(.*)$/);
      if (!head) continue;
      const rest = (head[2] || (/^([*\u2022-] |\*\*)/.test(lines[i + 1] || '') ? '' : lines[i + 1]) || '').split('|').map(clean).filter(Boolean);
      const when = rest.length > 1 && /\d{4}/.test(rest.at(-1)) ? rest.pop() : '';
      const under = [];
      for (let n = i + 1; n < lines.length && !/^\*\*/.test(lines[n]); n++) if (/^[*\u2022-] /.test(lines[n])) under.push(clean(lines[n].slice(2)));
      out.push({ head: clean(head[1]), org: rest[0] || '', place: rest[1] || '', when, notes: under.join('\n') });
    }
    return out;
  }

  const url = (text) => { const bare = clean(text).replace(/^https?:\/\//i, '').replace(/\/$/, ''); return bare ? 'https://' + bare : ''; };

  function read(text, profile = {}) {
    const lines = String(text || '').replace(/\r/g, '').split('\n').map((line) => line.trim());
    while (lines.length && !lines[0]) lines.shift();
    const { top, work, school, skills } = sections(lines);
    const bits = top.slice(1).flatMap((line) => line.split(/\s*[|\u2022\u00b7]\s*/)).map(clean).filter(Boolean);
    const one = (pattern) => { const hits = [...new Set(bits.flatMap((bit) => bit.match(pattern) || []))]; return hits.length === 1 ? hits[0] : ''; };
    const me = { ...names(lines[0]) };
    me.email = one(/(?<![\w.+'\u2019-])[\w+][\w.+'-]*@[\w-]+(?:\.[\w-]+)+/g);
    me.phone = one(/(?<!(?:\+|\b00)[\d ().-]{0,8})(?:\+?1[ .-]?)?\(?[2-9]\d\d\)?[ .-]?\d{3}[ .-]\d{4}(?!\d)|(?<!\d|(?:\+|\b00)[\d ().-]{0,8})[2-9]\d{9}(?!\d)/g);   // never the tail of a number from abroad: without its "+63" or "0063" it is somebody else's
    const far = one(/(?:\+|\b00)(?!1)\d[\d ().-]{6,18}\d/g) || bits.some((bit) => /(?:\+|\b00)(?!1)\d[\d ().-]{6,18}\d/.test(bit)); if (typeof far === 'string') me.farPhone = far;   // a number from abroad: then "Munich, DE" is no town in Delaware. farPhone: the whole number, for the setup to show. No form gets it before they approved it
    const places = bits.map((bit) => bit.match(/(?:^|, )([\p{L}][\p{L} .'-]{1,40}), ([A-Z]{2}|[A-Z][a-z]+(?: [A-Z][a-z]+)?)(?: \d{5})?$/u)).filter(Boolean)
      .map(([, city, state]) => ({ city, code: STATES[state] ? state : Object.keys(STATES).find((code) => STATES[code] === state) })).filter((place) => place.code);
    if (places.length === 1 && !far) { me.city = places[0].city; me.state = places[0].code; me.country = 'US'; }
    const links = bits.flatMap((bit) => bit.replace(/\S+@\S+/g, ' ').match(/(?<![@\w.])(?:https?:\/\/)?(?:[\w-]+\.)+[a-z]{2,}(?:\/[^\s|,]*)?/gi) || []).filter((link) => !me.email || !me.email.endsWith(link));
    const pick = (test) => { const hits = [...new Set(links.filter(test).map(url))]; return hits.length === 1 ? hits[0] : ''; };
    me.linkedin = pick((link) => /linkedin\.com\/in\//i.test(link));
    me.github = pick((link) => /(^|\/\/|www\.)github\.com\/[\w-]+$/i.test(link.replace(/\/$/, '')));
    me.website = pick((link) => !/linkedin\.com|github\.com/i.test(link));
    me.jobs = entries(work).map((job) => ({ title: job.head, company: job.org, place: job.place, notes: job.notes, duties: job.notes, ...dates(job.when) })).filter((job) => job.title && job.company);
    me.schools = entries(school).map((each) => {
      const same = clean(each.org);
      const range = dates(each.when);
      const end = range.end || range.start, today = new Date(), going = /expected|in progress|present|current/i.test(each.when + each.head + each.org);
      return { school: same, raw: each.head, start: range.end ? range.start : null, ...degree(each.head), end,
        unsure: !going && !!end && !end.month && end.year === today.getFullYear(),   // "2022 - 2026", read in 2026: over or still to come, nobody can tell. Neither a yes nor a no to "Did you graduate?"
        open: going || !!end && (end.year > today.getFullYear() || end.year === today.getFullYear() && end.month > today.getMonth() + 1) };   // a year that is still to come is no finished degree, also without the word "expected"
    });

    me.skills = [...new Set(skills.flatMap((line) => line.replace(/^[*\u2022-] /, '').replace(/^[^:|]{2,30}: /, '').split(/\s*[|,;\u2022\u00b7]\s*/)).map(clean).filter((skill) => skill.length > 1 && skill.length < 50))];

    // what the person confirmed beats the resume
    const said = Object.fromEntries(Object.entries(profile || {}).map(([name, value]) => [name, clean(value)]).filter(([, value]) => value));
    if (said.firstName && said.lastName) { me.first = said.firstName; me.last = said.lastName; me.full = said.firstName + ' ' + said.lastName; }
    if (said.email) me.email = said.email;
    if (said.phone) me.phone = said.phone;
    if (said.city) {
      me.city = said.city;
      me.state = STATES[(said.state || '').toUpperCase()] ? said.state.toUpperCase() : Object.keys(STATES).find((code) => STATES[code].toLowerCase() === (said.state || '').toLowerCase()) || '';
      me.country = /^(us|usa|united states( of america)?)$/i.test(said.country || '') || (!said.country && me.state) ? 'US' : '';
    }
    if (/^(true|yes)$/i.test(said.abroad || '')) { if (!said.city) me.city = ''; me.state = ''; me.country = ''; }   // they said they live outside the US: no state and no country is made up
    if (said.linkedin && /linkedin\.com\/in\//i.test(said.linkedin)) me.linkedin = url(said.linkedin);
    if (said.github && /github\.com\//i.test(said.github)) me.github = url(said.github);
    if (said.website) me.website = url(said.website);
    if (said.preferredName) me.preferred = said.preferredName;
    if (said.street) me.street = said.street;
    if (said.zip) me.zip = said.zip;
    me.stateName = STATES[me.state] || '';
    return me;
  }
  return { read, STATES, MONTHS };
})();
