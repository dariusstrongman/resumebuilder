// What goes in beyond the short list of fill.js: address, middle name, start date, licenses, the saved week and repeated entries.
// Everything comes from the resume or from `saved`, what the person confirmed on their account. No sure answer: undefined. Questions are answers.js's.
globalThis.applyMore = (() => {
  const { MONTHS, STATES } = applyPerson;
  const norm = (value) => String(value ?? '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\((required|optional)\)|[*\u2731:?!.()"]|\brequired$/g, ' ').replace(/\s+/g, ' ').trim();
  const text = (value) => value ? { text: String(value), test: (option) => norm(option) === norm(value) } : null;

  // ---- dates: a box may only hold what is known. "Mar 2021" fits a month box, never a box that wants a day ----
  const parts = (value) => {
    const now = String(value).trim(); let hit;
    if ((hit = now.match(/^(\d{4})-(\d\d)-(\d\d)$/))) return { year: +hit[1], month: +hit[2], day: +hit[3] };
    if ((hit = now.match(/^(\d\d?)\/(\d\d?)\/(\d{4})$/))) return { year: +hit[3], month: +hit[1], day: +hit[2] };
    if ((hit = now.match(/^(\d\d?)\/(\d{4})$/))) return { year: +hit[2], month: +hit[1] };
    if ((hit = now.match(/^\d{4}$/))) return { year: +hit[0] };
    return null;
  };
  const fits = (now, when) => { const has = parts(now); return !!has && Object.entries(has).every(([part, value]) => when[part] === value); };
  const date = (when) => when?.year ? { when, text: when.day ? `${when.year}-${String(when.month).padStart(2, '0')}-${String(when.day).padStart(2, '0')}` : '', test: (now) => fits(now, when),
    clear: (now) => { const has = parts(now); return !!has && ['year', 'month'].some((part) => has[part] && when[part] && has[part] !== when[part]); } } : null;   // the page's own reader wrote another month or year: known to be wrong

  // ---- licenses. The question has to name the sort and ask for one detail, and the person must have exactly one of that sort ----
  const SORTS = [['RN', /\brn\b|\bregistered nurse\b/], ['LPN', /\blpn\b|\blvn\b|\blicensed (practical|vocational) nurse\b/], ['CNA', /\bcna\b|\bstna\b|\bcertified nurs(ing|e'?s?) (assistant|aide)\b/], ['HHA', /\bhha\b|\bhome health aide\b/],
    ['BLS', /\bbls\b|\bbasic life support\b/], ['ACLS', /\bacls\b/], ['CPR', /\bcpr\b/], ['RBT', /\brbt\b|\bregistered behaviou?r technician\b/], ['COTA', /\bcota\b/], ['CDL', /\bcdl\b/]];
  const PARTS = [['number', /\bnumber\b|\bno\b|#/], ['state', /\bstate\b/], ['expires', /\bexpir(y|es|ation)\b/], ['issued', /\b(issue|issued on|original issue) date\b|\bdate issued\b/]];
  const inState = (code) => ({ text: STATES[code] || code, test: (option) => [norm(code), norm(STATES[code])].includes(norm(option)) });
  const detail = (one, part) => !one?.[part] ? null : part === 'state' ? inState(one.state) : part === 'expires' || part === 'issued' ? date(parts(one[part])) : text(one[part]);
  function license(ask, saved) {
    const line = norm(ask);
    if (!/licen[sc]|certif|registration/.test(line) || line.length > 80 || /^(do|does|are|is|have|has|did|will|can) /.test(line) || /verif|suspend|revoked|\bif\b|\bcopy\b|upload|\bother\b|previous|multi-?state|compact/.test(line)) return undefined;
    const sorts = SORTS.filter(([, pattern]) => pattern.test(line)), wants = PARTS.filter(([, pattern]) => pattern.test(line));
    if (sorts.length !== 1 || wants.length !== 1) return undefined;   // "License number" alone does not say which one, and two details do not fit in one box
    const mine = (saved.licenses || []).filter((one) => one.short === sorts[0][0]);
    return mine.length === 1 ? detail(mine[0], wants[0][0]) : null;
  }

  // ---- repeated entries: which job, school or license belongs in this row ----
  const near = (a, b) => { a = norm(a); b = norm(b); return !a || !b ? 0 : a === b ? 3 : a.length > 4 && (b.startsWith(a) || a.startsWith(b)) ? 1 : 0; };
  function mine(list, rows, at) {   // rows the page's reader filled keep their job, whatever the order. Empty rows get the next one that is left
    const points = rows.flatMap((row, r) => list.map((one, i) => [Object.keys(row).reduce((sum, key) => sum + near(row[key], one[key]), 0), r, i]));
    const taken = new Map(), given = new Map();
    for (const [score, r, i] of points.filter(([score]) => score).sort((a, b) => b[0] - a[0])) {
      if (given.has(r) || taken.has(i) || points.some(([other, row, j]) => row === r && j !== i && other === score && !taken.has(j))) continue;
      given.set(r, i); taken.set(i, r);
    }
    const left = list.map((_, i) => i).filter((i) => !taken.has(i));
    for (let r = 0; r <= at; r++) if (!given.has(r)) { const i = left.shift(); if (r === at) return i === undefined ? null : list[i]; }
    return list[given.get(at)] || null;
  }
  const DEGREE = { highschool: 'High School Diploma', associate: "Associate's Degree", bachelor: "Bachelor's Degree", master: "Master's Degree", mba: 'Master of Business Administration', md: 'Doctor of Medicine', jd: 'Juris Doctor', phd: 'Doctorate' };
  const LEVEL = { highschool: /^high school( (diploma|diploma or ged|diploma ?\/ ?ged|or equivalent|\/ ?ged))?$/, associate: /^associate'?s?( degree)?$/, bachelor: /^bachelor'?s?( degree)?$/, master: /^master'?s?( degree)?$/, mba: /^(mba|master of business administration|master'?s?( degree)?)$/, md: /^doctor of medicine$/, jd: /^juris doctor$/, phd: /^(doctorate|doctoral degree|ph ?d)$/ };
  const month = (when) => when?.month ? text(MONTHS[when.month - 1]) : null, year = (when) => text(when?.year);
  function entry(item, spot, { me, saved, site }) {
    const list = { job: me.jobs, school: me.schools.map((one) => ({ ...one, name: one.school })), license: saved.licenses || [] }[spot.list];
    const one = list?.length ? mine(list, site.rows(spot.list), spot.at) : null;
    if (!one) return null;
    if (spot.list === 'license') return spot.part === 'name' ? text(one.name) : detail(one, spot.part);
    if (spot.list === 'school') switch (spot.part) {
      // a high school never goes into a box that asks for a university or college
      case 'name': return /\b(university|college)\b/i.test(item.ask) && !/\b(school|institution)\b/i.test(item.ask) && (one.kind ? one.kind === 'highschool' : !/\b(university|college)\b/i.test(one.name || '')) ? null : text(one.name);
      case 'field': return text(one.field);
      case 'degree': return one.kind ? { text: DEGREE[one.kind], test: (option) => norm(option) === norm(DEGREE[one.kind]) || LEVEL[one.kind].test(norm(option).replace(/ \+\d+ years$/, '')) } : null;
      case 'end': return one.open ? null : date(one.end);
      case 'endYear': return one.open ? null : year(one.end);
      case 'endYearNotHigh': return one.open || !one.kind || one.kind === 'highschool' ? null : year(one.end);   // a GED, or a school we can't name the level of, may be a high school
      case 'graduated': return one.unsure ? null : one.open ? { text: 'No', test: (option) => norm(option) === 'no' } : one.end && one.kind ? { text: 'Yes', test: (option) => /^(yes|completed)$/.test(norm(option)) } : null;   // a course with a year is no degree
      default: return null;
    }
    switch (spot.part) {
      case 'title': return text(one.title);
      case 'company': return text(one.company);
      case 'place': return text(one.place);
      case 'duties': return text(one.duties);
      case 'current': return one.current ? { text: 'Yes', test: (now) => !!now } : { off: true, clear: (now) => !!now };
      case 'start': return date(one.start);
      case 'end': return one.current ? { clear: (now) => !!now } : date(one.end);   // the job goes on: an end date the page wrote is wrong
      case 'startMonth': return month(one.start);
      case 'startYear': return year(one.start);
      case 'endMonth': return one.current ? null : month(one.end);
      case 'endYear': return one.current ? null : year(one.end);
      default: return null;
    }
  }

  // ---- the saved week ----
  const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const week = (saved) => { const days = saved.availability && WEEK.filter((day) => saved.availability[day]?.all || saved.availability[day]?.from && saved.availability[day]?.to); return days?.length ? { week: Object.fromEntries(days.map((day) => [day, saved.availability[day]])), test: (now) => now === days.map((day) => `${day} ${saved.availability[day].all ? 'all day' : `${saved.availability[day].from}-${saved.availability[day].to}`}`).join('; '), days: (now) => now === days.join(', ') } : null; };

  const ASKS = [['street', /^(home |current |mailing )?(street )?address( line)?( 1)?$/], ['street2', /^(street )?address( line)? 2$/], ['zip', /^(zip|postal|zip ?\/ ?postal)( code)?$/], ['middle', /^middle name$/],
    ['startDate', /^(when can you start|date available to start|available start date|(earliest|desired) start date|what date can you start)( mm\/dd\/yyyy)?$/], ['phoneCode', /^(country phone code|phone country code|country code)$/]];
  // undefined: nothing to add, fill.js goes on. null: leave it
  function want(item, what, { me, saved = {}, site }) {
    if (what.never) return null;
    const spot = site.row?.(item);
    if (spot) return entry(item, spot, { me, saved, site });
    if (item.kind === 'own' && site.isWeek?.(item)) return week(saved);
    if (item.others) return undefined;   // somebody else's address or license
    const ask = what.key || (item.kind === 'choice' || item.kind === 'long' ? '' : ASKS.find(([, pattern]) => pattern.test(norm(item.ask).replace(/ ?- ?/g, ' ')))?.[0]);
    if (/^(street|street2|zip|middle)$/.test(ask || '')) return text(saved[ask]);
    if (ask === 'startDate') return saved.startDate ? date(parts(saved.startDate)) : null;
    if (ask === 'phoneCode') return me.country === 'US' && String(me.phone || '').replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '').length === 10 ? { text: 'United States (+1)', test: (option) => /^(united states( of america)?|usa?) \+?1$|^\u{1F1FA}\u{1F1F8} \+1( united states)?$/u.test(norm(option)) } : null;
    return item.kind === 'choice' ? undefined : license(item.ask, saved);
  }
  return { want, norm, parts };
})();
