// Fills in an application form with what we know for sure, and lists the rest for the person.
// It works from a short list of questions it may answer. Everything else stays empty, whatever it says.
// It has no way to send the form: it never clicks a button or a link, never presses a key, and while it works a send is stopped.
globalThis.applyFill = (() => {
  const { MONTHS } = applyPerson;
  const site = Object.values(globalThis.applySites || {}).find((each) => each.host.test(location.hostname)) || {};   // what is special on this system
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const oneLine = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const norm = (value) => oneLine(value).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\((required|optional)\)|[*\u2731:?!.()"]|\brequired$/g, ' ').replace(/\s+/g, ' ').trim();
  const same = (a, b) => norm(a) === norm(b) && !!norm(a);
  const seen = (el) => !!el && el.isConnected && (!el.checkVisibility || el.checkVisibility({ visibilityProperty: true }));

  // Can a person see and reach this box? A box that is pushed away, see-through or cut to nothing is a trap or a leak, never a question
  function open(el) {
    if (!el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) return false;
    const box = el.getBoundingClientRect();
    if (box.width <= 2 || box.height <= 2 || box.right + scrollX <= 0 || box.bottom + scrollY <= 0 || box.left > Math.max(innerWidth, document.documentElement.scrollWidth)) return false;
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (+style.opacity < 0.1 || /inset\((50|100)%|circle\(0|rect\(0/.test(style.clipPath + style.clip) || at !== el && style.overflow !== 'visible' && (at.clientWidth <= 2 || at.clientHeight <= 2) && style.display !== 'inline' && style.display !== 'contents') return false;
    }
    return true;
  }

  // ---- never ours to answer. Looked for in the question, the name in the code and the heading above it ----
  const NEVER = [
    ['Your signature', /signature|\bsign (here|below|your)|initials|certif(y|ication that)|today'?s date|attest|electronic(ally)? sign/i],
    ['Work permit or visa', /sponsor|\bvisa\b|work(ing)? (permit|authori[sz]|eligib|status)|authori[sz](ed|ation)|legally|lawful|citizen|right to work|eligible to work|immigration|\bh-?1b\b|green card|permanent resident|nationality/i],
    ['Disability', /disab|accommodat|impairment|adjustments? we can/i],
    ['Military service', /veteran|military|armed forces|national guard|reservist/i],
    ['Race or ethnicity', /\brac(e|ial)\b|ethnic|hispanic|latin[oax]|indigenous|tribal/i],
    ['Gender or identity', /gender|\bsex\b|sexual|pronoun|transgender|lgbt|\bqueer\b|\bhe\/him|\bself[- ]identif|\beeo|equal (employment|opportunity)|voluntary|demographic|diversity|religio|marital|pregnan/i],
    ['Your age', /\bage\b|birth|\b(at least|over|under) \d\d|\b\d\d (years )?(of age|or older|years old)|\bminor\b/i],
    ['Criminal record', /convict|criminal|felon|misdemeanor|background check|arrest|\bcrime|pending charges|probation/i],
    ['Pay', /salar|compensation|\bpay\b|wage|hourly|remuneration|\bctc\b|rate expect|expected rate|desired (rate|pay)|bonus|\bote\b/i],
    ['Private number', /social security|\bssn\b|driver'?s licen|passport|national id|tax id|bank/i],
    ['Your consent', /consent|\bagree|acknowledg|privacy|\bterms\b|polic(y|ies)|i understand|i confirm|gdpr|opt[- ]?in|text messages|\bsms\b|marketing|talent (community|pool|network)|future (job|opportunit)|contact me/i],
    ['Health', /vaccin|covid|drug (test|screen)|medical|health condition/i]
  ];

  // ---- the only questions we answer. The whole question has to match ----
  const NOW = "(?:current|present)", LAST = "(?:most recent|last|latest|previous)";
  const ORG = '(?:company|employer|organi[sz]ation|workplace)(?: name)?', JOB = '(?:job )?(?:title|role|position)';
  const ASK = '(?:please )?(?:provide |enter |share |include |list |add )?(?:the name of |a link to |link to )?(?:what is |what\'s )?(?:the name of )?(?:your )?';
  const all = (body) => new RegExp('^' + ASK + '(?:' + body + ')$', 'i');
  const WORDS = [
    ['first', all('first name|given name|forename')],
    ['last', all('last name|family name|surname')],
    ['full', all('full name|name|first and last name|first & last name')],
    ['email', all('e-?mail(?: address| id)?|personal e-?mail(?: address)?|contact e-?mail')],
    ['emailAgain', /^(confirm|re-?enter|repeat|verify)( your)? e-?mail( address)?$/i],
    ['phone', all('(?:mobile |cell |tele|contact |primary |home )?phone(?: number| no)?|mobile(?: number)?|contact number')],
    ['cityLine', all('(?:current )?location(?: city,? state| city)?|(?:current )?city,? (?:and |& |\\/ ?)?state(?: of residence)?|current city')],
    ['cityLine', /^what city or region are you currently (located|based|living) in$/i],
    ['cityLine', /^(where|what city( and state)?) (do|are) you (currently |presently )?(live|living|located|based|reside|residing)( in)?$/i],
    ['city', all('city|city of residence')],
    ['state', /^(in )?(which|what) (us |u s )?state (do|are) you (currently )?(live|living|located|based|reside|residing)( in)?$/i],
    ['state', all('state|state ?\\/ ?province|state or province|state of residence')],
    ['country', all('(?:current )?country(?: of residence)?|country\\/region')],
    ['country', /^(in )?(which|what) country (do|are) you (currently )?(live|living|located|based|reside|residing)( in)?$/i],
    ['linkedin', all('linked ?in(?: profile)?(?: ?\\/? ?(?:url|link|page|address|profile))*')],
    ['linkedin', /^please (post|share|provide|add|include|paste|enter) (a |the )?(link|url) to your linked ?in( profile| page)?( here| below)?$/i],
    ['github', all('git ?hub(?: profile| account)?(?: ?\\/? ?(?:url|link|page|address|profile))*')],
    ['website', all('(?:personal |other |your )?(?:web ?site|web site|site|blog)(?: (?:url|link|address))*|personal url')],
    ['companyNow', all(`${NOW} ${ORG}`)],
    ['companyLast', all(`(?:${NOW} ?(?:or|\\/|,)? ?${LAST}|${LAST}|${LAST} ?(?:or|\\/) ?${NOW}) ${ORG}`)],
    ['titleNow', all(`${NOW} ${JOB}`)],
    ['titleLast', all(`(?:${NOW} ?(?:or|\\/|,)? ?${LAST}|${LAST}|${LAST} ?(?:or|\\/) ?${NOW}) ${JOB}`)],
    ['highest', /^(education )?(what is (the|your) )?highest (level of |degree of )?(education|degree)( level)?( you have)?( completed| achieved| obtained| attained| earned)?$/i],
    ['school1', /^(what|which) (university|college|school|college or university) did you (last )?attend$/i],
    ['major', all('major|major field of study|field of study|what was your major(?: field of study)?|course of study')]
  ];
  const SCHOOL = [['school', all('school|school name|university|college|school or university|institution')], ['degree', all('degree|degree type')], ['major', all('discipline|major|field of study')],
    ['schoolEndMonth', /^(end date month|graduation month)$/i], ['schoolEndYear', /^(end date year|graduation year|year of graduation)$/i]];
  const WORK = [['jobCompany', all(ORG)], ['jobTitle', all(JOB)], ['jobStartMonth', /^start date month$/i], ['jobStartYear', /^start date year$/i], ['jobEndMonth', /^end date month$/i], ['jobEndYear', /^end date year$/i]];

  // ---- somebody else's name, phone or city ----
  const OTHERS = /\breferences?\b|emergency|referr|recommend|supervisor|\bmanager\b|spouse|partner|\bparent|guardian|relative|next of kin|\bkin\b|witness|dependent|recruiter|\b(husband|wife|mother|father|sibling|brother|sister|landlord|doctor|physician|co-?applicant|colleague|co-?worker|roommate|friend)\b|family member|beneficiar|(person|who|someone)( (to|we|can|should|could|may))+ (call|contact|notify|reach)|\b(alternat\w*|second(ary)?|other|additional) contact|contact person/i;
  // Every frame around a field counts, and any short line that works as a title, however it is made
  function around(form, items) {
    for (const item of items) {
      const names = [];
      for (let box = item.el.parentElement; box && box !== form.parentElement; box = box.parentElement) {
        if (!box.matches('fieldset,section,[role="group"],[role="radiogroup"],[role="region"]') || item.all && box.contains(item.all.at(-1)) && box.querySelector('legend')?.textContent === item.ask) continue;
        names.push(box.querySelector(':scope > legend')?.textContent, document.getElementById(box.getAttribute('aria-labelledby') || '-')?.textContent, box.getAttribute('aria-label'));
      }
      item.others = OTHERS.test(item.section) || names.some((name) => name && !same(name, item.ask) && OTHERS.test(name));
    }
    for (const title of form.querySelectorAll('p,div,span,strong,b,h1,h2,h3,h4,h5,h6,legend,[role="heading"]')) {
      const text = title.textContent.length < 200 ? oneLine(title.textContent) : '';
      if (!text || text.length > 70 || /[.?!]$/.test(text) || !OTHERS.test(text) || title.closest('label,a,button,[role="option"]') || title.querySelector('input,select,textarea,label')) continue;
      let box = title;
      while (box !== form && !box.querySelector('input,select,textarea')) box = box.parentElement;
      const after = (el, than) => !!(than.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
      for (const item of items) if (box.contains(item.el) && after(item.el, title) && !(item.head && item.head !== title && after(item.head, title) && !title.contains(item.head))) item.others = true;   // up to the next heading
    }
  }

  // ---- reading the form ----
  const HEADING = 'h1,h2,h3,h4,h5,legend.section,.education--header,.employment--header,[data-automation-id$="Section"] h3';
  function questionOf(el) {
    const own = site.question?.(el);
    if (own) return oneLine(own);
    if (el.type === 'file') {
      const group = el.closest('[role="group"][aria-labelledby]');
      const name = group && document.getElementById(group.getAttribute('aria-labelledby'));
      if (name) return oneLine(name.textContent);
    }
    if (el.type === 'checkbox' || el.type === 'radio') {
      const set = el.closest('fieldset,[role="group"],[role="radiogroup"]');
      const name = set?.querySelector('legend') || document.getElementById(set?.getAttribute('aria-labelledby') || '-');
      if (name) return oneLine(name.textContent);
    }
    const root = el.getRootNode();
    const ids = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((id) => root.getElementById?.(id)).filter(Boolean);
    const label = (el.id && root.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || (ids.length ? { textContent: ids.map((each) => each.textContent).join(' ') } : null);
    if (label) return oneLine(label.textContent);
    const around = el.closest('label');
    if (around) { const copy = around.cloneNode(true); copy.querySelectorAll('input,select,textarea,button').forEach((each) => each.remove()); return oneLine(copy.textContent); }
    return oneLine(el.getAttribute('aria-label') || '');
  }
  // ---- does it have to be answered? Forms say so in many ways: a star before, behind or beside the question, drawn by the style sheet, or in words ----
  const CONTROLS = 'input:not([type="hidden"]),select,textarea';
  const NOTE = /(fields?|questions?|items?)\b.*\b(required|mandatory)|(indicates|marked|denotes)\b|[*\u2731] ?(=|-|:)? ?(required|mandatory)/i;
  const starred = (text) => String(text || '').split('\n').some((line) => !NOTE.test(line) && /^\s*[*\u2731](\s|$|\p{L})|[*\u2731]\s*$|[([]\s*(required|mandatory)\s*[)\]]|[-\u2013:]\s*(required|mandatory)\s*$/iu.test(line));
  function space(el, own) {   // the largest box around it that holds no other field, and the line above when the question stands alone there
    let box = el;
    while (box.parentElement && !box.parentElement.matches('form,main,body') && [...box.parentElement.querySelectorAll(CONTROLS)].every((each) => own.has(each))) box = box.parentElement;
    const before = box.previousElementSibling;
    const line = before && !before.matches(CONTROLS + ',h1,h2,h3,h4,h5,h6,button') && !before.querySelector(CONTROLS + ',button') && !(before.control && !own.has(before.control)) ? before : null;
    return [box, line].filter(Boolean);
  }
  function must(el, own = new Set([el])) {
    const parts = space(el, own);
    if (el.id) parts.push(...el.getRootNode().querySelectorAll(`label[for="${CSS.escape(el.id)}"]`));
    return parts.some((part) => [part, ...[...part.querySelectorAll('label,legend,span,p,div')].slice(0, 40)].some((each) => starred(each.innerText) && !NOTE.test(each.parentElement.innerText) || ['::before', '::after'].some((side) => /[*\u2731]/.test(getComputedStyle(each, side).content) && seen(each))));
  }
  // a signature or a promise is the person's, also when the page does not say it is required.
  // An offer the person may leave alone is no promise: news, job alerts, keeping the data for longer
  const PLEDGE = /signature|\bsign (here|below)|\be-?sign|certif(y|ication that)|\battest|\bagree|acknowledg|\bconsent|\bi (have read|understand|confirm|declare|authori[sz]e|accept)\b|\bterms (of|and)\b|privacy (policy|notice)/i;
  const NEWS = /\bsms\b|text (me|messag)|marketing|newsletter|future|talent|job alert|retention|\bretain|\b(keep|store) my\b|\(optional\)/i;
  const pledge = (text) => PLEDGE.test(text) && !NEWS.test(text);

  const isPick = (el) => el.getAttribute('role') === 'combobox' && el.tagName === 'INPUT';

  function collect(form) {
    const items = [];
    const groups = new Map();
    let section = '', head = null, home = null;
    for (const el of form.querySelectorAll(HEADING + ',input,select,textarea')) {
      if (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) { section = oneLine(el.textContent).slice(0, 160); head = el; home = el.closest('[class*="education--container"],[class*="employment--container"]'); continue; }
      if (home && !home.contains(el)) { home = null; section = ''; head = null; }   // the school block ends, the company's own questions go on
      const type = el.type;
      if (/^(hidden|submit|button|image|reset|search|password)$/.test(type) || el.getAttribute('aria-hidden') === 'true' || el.disabled || el.readOnly) continue;
      if (type !== 'file' && type !== 'checkbox' && type !== 'radio' && !isPick(el) && !seen(el)) continue;
      const trap = !/^(file|checkbox|radio)$/.test(type) && !isPick(el) && !open(el);
      if (trap && !el.required && el.getAttribute('aria-required') !== 'true') continue;
      const ask = questionOf(el);
      if (type === 'checkbox' || type === 'radio') {
        const key = el.name || ask || el.id;
        if (groups.has(key)) { groups.get(key).all.push(el); continue; }
        groups.set(key, { el, all: [el], kind: 'choice', ask, section, head, name: el.name || el.id });
        items.push(groups.get(key));
        continue;
      }
      items.push({ el, kind: type === 'file' ? 'file' : isPick(el) ? 'pick' : el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'long' : 'text', ask, section, head, trap, name: el.name || el.id });
    }
    for (const item of items) {
      const frame = item.el.closest('fieldset,[role="group"]');
      item.group = item.kind === 'choice' || !frame ? '' : oneLine(frame.querySelector('legend')?.textContent || document.getElementById(frame.getAttribute('aria-labelledby') || '-')?.textContent || frame.getAttribute('aria-label') || '').slice(0, 160);
      const box = item.el.closest('.application-question,fieldset,[role="group"],.field-wrapper');
      item.required = item.el.required || item.el.getAttribute('aria-required') === 'true' || /[*\u2731]\s*$/.test(item.ask) || (item.all || []).some((each) => each.required || each.getAttribute('aria-required') === 'true' || /[*\u2731]\s*$|\(required\)/i.test(choiceText(each))) || box?.getAttribute('aria-required') === 'true' ||
        !!item.el.parentElement?.closest('.required-field') || must(item.el, new Set(item.all || [item.el]));
      item.pledge = pledge([item.ask, ...(item.all || []).map(choiceText)].join(' '));
      item.label = oneLine(item.ask.replace(/^\s*[*\u2731]\s*|\s*[*\u2731]\s*$/g, '')) || oneLine(space(item.el, new Set(item.all || [item.el])).at(-1).innerText).slice(0, 160);
    }
    around(form, items);
    return items;
  }

  // What the page asks for and this file can't fill in: home-made boxes and lists, a place to draw a signature, fields outside the form's own box
  function unread(form, items = collect(form)) {
    const known = new Set(items.flatMap((item) => item.all || [item.el])), out = [];
    const all = [];
    const walk = (root) => { for (const el of root.querySelectorAll('*')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); } };
    walk(form);
    for (const el of form.elements || []) if (!form.contains(el)) all.push(el);
    const say = (el) => out.push(oneLine(questionOf(el) || el.getAttribute('aria-label') || space(el, new Set([el])).map((each) => each.innerText).join(' ')).slice(0, 160) || 'A question we could not read');
    for (const el of all) {
      if (known.has(el) || el.getAttribute('aria-hidden') === 'true' || el.disabled) continue;
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) {
        if (/^(hidden|submit|button|image|reset)$/.test(el.type) || el.getAttribute('role') === 'combobox' && el.closest('.select-shell')) continue;
        const empty = /^(checkbox|radio)$/.test(el.type) ? !el.checked && !(el.name && [...el.getRootNode().querySelectorAll(`[name="${CSS.escape(el.name)}"]`)].some((each) => each.checked)) : !el.value;
        if (empty && (el.required || el.getAttribute('aria-required') === 'true' || seen(el) && must(el))) say(el);
        continue;
      }
      if (!el.matches('[role="checkbox"],[role="switch"],[role="radiogroup"],[role="combobox"],[role="textbox"],[role="spinbutton"],[contenteditable="true"],[contenteditable=""],[aria-haspopup="listbox"],canvas') || !seen(el) || el.querySelector(CONTROLS) || el.closest('.select-shell')) continue;
      const box = el.getBoundingClientRect(), text = space(el, new Set()).map((each) => each.innerText).join('\n'), words = oneLine(el.innerText);
      if (el.tagName === 'CANVAS') { if (box.width > 100 && box.height > 30 && (/\bsign|initials|draw/i.test(text) || starred(text))) say(el); continue; }
      const answered = el.matches('[role="checkbox"],[role="switch"]') ? el.getAttribute('aria-checked') === 'true' : el.matches('[role="radiogroup"]') ? !!el.querySelector('[aria-checked="true"]') : !!words && !/^(please )?(select|choose|pick)\b|^-+$/i.test(words);
      const promise = pledge([words, el.getAttribute('aria-label')].join(' '));
      if (promise || !answered && (el.getAttribute('aria-required') === 'true' || must(el, new Set()))) say(el);
    }
    return out;
  }

  function decide(item) {
    const context = [item.ask, item.name.replace(/[[\]_-]+/g, ' '), item.kind === 'file' ? '' : item.section].join(' | ');
    // the site's own part headings are plain, such as "Links". A heading that names a private subject takes everything under it
    const never = NEVER.find(([, pattern]) => pattern.test(context));
    if (never) return { never: never[0] };
    // "LinkedIn Profile (please write N/A if you do not have one)": the note in brackets is not part of the question
    const ask = norm(item.ask.replace(/\((?:please|if|n\/a|optional|e\.?g)[^)]*\)/gi, ' '));
    if (item.kind === 'file') {
      if (/^(attach )?(your )?(resume|cv|resume ?\/ ?cv|cv ?\/ ?resume|resume or cv)$/.test(ask)) return { key: 'resumeFile' };
      if (/^(attach )?(your )?(cover letter|letter of interest)$/.test(ask)) return { key: 'letterFile' };
      return {};
    }
    if (item.kind === 'choice') return {};
    // someone else's name and phone: the heading, the frame around it or the name in the code says whose it is
    const code = item.name.replace(/[[\]_.-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
    if (item.others || OTHERS.test([item.section, item.group, code].join(' | '))) return {};
    const inSchool = /^education/i.test(item.section), inWork = /^(employment|work (experience|history)|experience)/i.test(item.section);
    const number = +(item.name.match(/-(\d+)$/)?.[1] || 0);
    // the code can name another site than the question does ("Other website", saved as Stack Overflow)
    const sure = site.fields?.(item);   // this system's own fixed field names
    if (sure) return { key: sure, number: +(item.name.match(/-(\d+)$/)?.[1] || 0) };
    const slot = site.slot?.(item.name);
    if (slot && !WORDS.some(([key, pattern]) => /^(linkedin|github|website)$/.test(key) && pattern.test(norm(slot))) && !/^other$/i.test(slot.trim())) return {};
    // two clues that disagree: a question about you, stored under a school or a company
    if (!inSchool && !inWork && /\b(school|university|college|employer|company|org)\b/i.test(code) && /^(first|last|full|given|family)? ?name$|phone|e-?mail|^city$|^state$/.test(ask)) return {};
    const hit = (inSchool ? SCHOOL : inWork ? WORK : WORDS).find(([, pattern]) => pattern.test(ask));
    if (hit) return { key: hit[0], number };
    if (item.kind === 'long' || /^(why|how|what|describe|tell|please (describe|explain|tell)|explain|share|in \d+)/i.test(ask) && item.kind === 'text') return { open: item.kind === 'long' };
    return {};
  }

  // ---- what goes in ----
  const DEGREES = {
    phd: /^(ph ?d|doctor of philosophy( ph ?d)?|doctorate|doctoral degree|doctorate degree)$/, md: /^(m ?d|doctor of medicine( m ?d)?)$/, jd: /^(j ?d|juris doctor( j ?d)?)$/,
    mba: /^(mba|m ?b ?a|master of business administration( m ?b ?a)?)$/, master: /^(masters?|master's|masters? degree|master's degree)$/,
    bachelor: /^(bachelors?|bachelor's|bachelors? degree|bachelor's degree)$/, associate: /^(associates?|associate's|associates? degree|associate's degree)$/,
    highschool: /^(high school|high school diploma|high school graduate|high school diploma or (ged|equivalent)|high school or equivalent)$/
  };
  const RANK = ['highschool', 'associate', 'bachelor', 'master', 'mba', 'md', 'jd', 'phd'];
  const text = (value) => value ? { text: String(value), test: (option) => same(option, value) } : null;
  const degreeOf = (kind) => kind ? { test: (option) => DEGREES[kind].test(norm(option).replace(/-/g, ' ')) } : null;

  function valueOf(key, number, me, item) {
    const now = me.jobs.filter((job) => job.current);
    const school = me.schools[number], job = me.jobs[number];
    switch (key) {
      case 'first': return text(me.first);
      case 'last': return text(me.last);
      case 'full': return text(me.full);
      case 'email': case 'emailAgain': return text(me.email);
      case 'phone': return text(me.phone);
      case 'city': return text(me.city);
      case 'cityLine': return me.city && me.state ? { text: `${me.city}, ${me.state}`, test: isMyCity(me) } : null;
      case 'state': return me.state ? { text: me.state, test: (option) => same(option, me.state) || same(option, me.stateName) } : null;
      case 'country': return me.country === 'US' ? { text: 'United States', test: (option) => /^(united states( of america)?|usa?|u s a?)( \+1)?$/.test(norm(option)) } : null;
      case 'linkedin': return text(me.linkedin);
      case 'github': return text(me.github);
      case 'website': return text(me.website);
      case 'companyNow': return now.length === 1 ? text(now[0].company) : null;
      case 'titleNow': return now.length === 1 ? text(now[0].title) : null;
      case 'companyLast': return now.length > 1 ? null : text(me.jobs[0]?.company);
      case 'titleLast': return now.length > 1 ? null : text(me.jobs[0]?.title);
      case 'highest': {
        const done = me.schools.filter((each) => each.kind && !each.open);
        if (!done.length || me.schools.some((each) => !each.kind)) return null;
        const top = done.sort((a, b) => RANK.indexOf(b.kind) - RANK.indexOf(a.kind))[0].kind;
        return item.kind === 'text' || item.kind === 'long' ? null : { test: (option) => DEGREES[top].test(norm(option)), also: top === 'mba' ? (option) => DEGREES.master.test(norm(option)) : null };
      }
      case 'major': return number || me.schools.filter((each) => each.field).length === 1 || /^education/i.test(item.section) ? text((school?.field ? school : /^education/i.test(item.section) ? null : me.schools.find((each) => each.field))?.field) : null;
      case 'school1': return me.schools.length === 1 ? text(me.schools[0].school) : null;
      case 'school': return text(school?.school);
      case 'degree': return degreeOf(school?.kind);
      case 'schoolEndMonth': return school?.end?.month && !school.open ? text(MONTHS[school.end.month - 1]) : null;
      case 'schoolEndYear': return school?.end && !school.open ? text(school.end.year) : null;
      case 'jobCompany': return text(job?.company);
      case 'jobTitle': return text(job?.title);
      case 'jobStartMonth': return job?.start?.month ? text(MONTHS[job.start.month - 1]) : null;
      case 'jobStartYear': return text(job?.start?.year);
      case 'jobEndMonth': return job?.end?.month ? text(MONTHS[job.end.month - 1]) : null;
      case 'jobEndYear': return text(job?.end?.year);
    }
    return null;
  }
  // "Tacoma, Washington, United States", "Tacoma, WA, USA", "Tacoma, Pierce County, WA"
  const isMyCity = (me) => (option) => {
    const parts = oneLine(option).split(/\s*,\s*/).map(norm);
    if (parts[0] !== norm(me.city) || parts.length < 2) return false;
    const rest = parts.slice(1).filter((part) => !/ (county|parish)$/.test(part) && !/^(united states( of america)?|usa?)$/.test(part));
    return rest.length === 1 && (rest[0] === norm(me.state) || rest[0] === norm(me.stateName));
  };

  // ---- the only ways it touches the page ----
  const send = (el, ...types) => types.forEach((type) => el.dispatchEvent(new Event(type, { bubbles: true })));
  function put(el, value) {   // as typing does, also where a page's own code holds the value
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : el.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
    send(el, 'input', 'change');
  }
  function press(el) {   // a list or one of its options, never a button or a link
    const area = el.closest(['.select__control', '[role="option"]', site.options].filter(Boolean).join());
    if (!area || el.closest('button,a,input[type="submit"]')) return false;
    for (const type of ['mousedown', 'mouseup', 'click']) area.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, view: window }));
    return true;
  }
  function mark(el) {   // one round button, for an answer the person saved. Never a lone tick box: those are consent
    if (el.type !== 'radio' || el.disabled) return false;
    if (!el.checked) el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    return el.checked;
  }
  function attach(el, file) {
    const bytes = Uint8Array.from(atob(file.base64), (char) => char.charCodeAt(0));
    const box = new DataTransfer();
    box.items.add(new File([bytes], file.name, { type: file.type }));
    el.files = box.files;
    send(el, 'input', 'change');
  }
  async function until(test, ms, step = 60) {
    for (const end = Date.now() + ms; Date.now() < end; await wait(step)) { const value = test(); if (value) return value; }
    return test();
  }

  const pickShell = (el) => el.closest('.select-shell') || el.closest('.select__container') || el.parentElement;
  const picked = (el) => oneLine([...(pickShell(el)?.querySelectorAll('.select__single-value,.select__multi-value') || [])].map((each) => each.textContent).join(', '));
  async function choose(el, want, remote, item = {}) {
    if (picked(el)) return want.test(picked(el));
    const shell = pickShell(el);
    const control = shell?.querySelector('.select__control');
    if (!control) return false;
    const options = () => [...(shell.querySelectorAll('[role="option"]').length ? shell : document).querySelectorAll(`[id^="react-select-${CSS.escape(el.id)}-option"],.select__option`)].filter((option) => shell.contains(option) || option.id.startsWith(`react-select-${el.id}-option`));
    if (el.getAttribute('aria-expanded') !== 'true') press(control);
    await wait(40);
    let list = options();
    let hits = list.filter((option) => want.test(oneLine(option.textContent)));
    if (!hits.length && want.text && (remote || list.length > 60 || !list.length)) {
      put(el, remote || want.text);
      hits = await until(() => { const now = options().filter((option) => want.test(oneLine(option.textContent))); return now.length ? now : null; }, 4000) || [];
    }
    if (!hits.length && want.also) hits = list.filter((option) => want.also(oneLine(option.textContent)));
    const right = new Set(hits.map((option) => norm(option.textContent))).size === 1 ? oneLine(hits[0].textContent) : '';
    if (right) press(hits[0]);
    await until(() => picked(el), 600);
    // a list can show less than the choice said: "United States +1" becomes a flag and "+1"
    if (right && picked(el) && right.endsWith(picked(el))) { item.shown = picked(el); return true; }
    if (picked(el) && want.test(picked(el))) return true;
    if (picked(el) && want.also?.(picked(el))) return true;
    if (el.value) put(el, '');
    if (el.getAttribute('aria-expanded') === 'true') press(control);
    el.blur();
    return false;
  }

  // What a person did themselves is never changed.
  const theirs = new WeakSet();
  for (const type of ['input', 'change']) document.addEventListener(type, (event) => { if (event.isTrusted && event.target?.nodeType === 1) theirs.add(event.target); }, true);

  const choiceText = (el) => oneLine(el.closest('label')?.textContent || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) || el.value);
  const valueNow = (item) => site.value?.(item) ?? (item.kind === 'pick' ? picked(item.el) : item.kind === 'select' ? oneLine(item.el.selectedOptions[0]?.value ? item.el.selectedOptions[0].textContent : '') :
    item.kind === 'choice' ? item.all.filter((el) => el.checked).map(choiceText).join(', ') : item.kind === 'file' ? [...item.el.files].map((file) => file.name).join(', ') : item.el.value.trim());
  const digits = (value) => value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

  async function fillOne(item, want, key, me) {
    const { el } = item;
    if (site.fill) { const done = await site.fill(item, want, key, tools); if (done !== undefined) return done; }   // a control only this system has
    if (item.kind === 'choice') {
      const hits = item.all.filter((each) => each.type === 'radio' && want.test(choiceText(each)));
      return hits.length === 1 && mark(hits[0]) && check(item, want, key);
    }
    if (item.kind === 'pick') return choose(el, want, key === 'cityLine' ? me.city : key === 'school' ? want.text : '', item);
    if (item.kind === 'select') {
      const options = [...el.options].filter((option) => option.value && !option.disabled);
      let hits = options.filter((option) => want.test(oneLine(option.textContent)));
      if (!hits.length && want.also) hits = options.filter((option) => want.also(oneLine(option.textContent)));
      if (hits.length !== 1) return false;
      put(el, hits[0].value);
      return el.value === hits[0].value;
    }
    if (!want.text || (el.maxLength > 0 && want.text.length > el.maxLength)) return false;
    if (el.type === 'number' && !/^\d+$/.test(want.text)) return false;
    put(el, want.text);
    await site.afterText?.(el, key, want, tools);
    send(el, 'blur', 'focusout');
    return check(item, want, key);
  }
  function check(item, want, key) {
    const now = valueNow(item);
    if (!now) return false;
    if (item.shown) return now === item.shown;
    return key === 'phone' ? digits(now) === digits(want.text) : want.test(now) || !!want.also?.(now);
  }

  const tools = { until, wait, press, put, send, seen, oneLine, norm, same };

  // halted(): the person pressed Stop or took over. Then not one more field is touched, and their own send is not held up
  async function run({ form, me, resume, letter, answers, halted = () => false }) {
    const stop = (event) => { if (halted()) return; event.preventDefault(); event.stopImmediatePropagation(); };
    window.addEventListener('submit', stop, true);
    const report = { filled: [], left: [] };
    try {
      let items = collect(form);
      // Files first: some forms read the resume themselves and write in the other fields
      for (const [key, file] of [['resumeFile', resume], ['letterFile', letter]]) {
        const slots = items.filter((item) => decide(item).key === key);
        if (halted() || !file || slots.length !== 1 || theirs.has(slots[0].el) || slots[0].el.files.length) continue;
        const [slot] = slots;
        const accept = (slot.el.accept || '').toLowerCase();
        if (accept && !accept.split(',').some((part) => file.name.toLowerCase().endsWith(part.trim()) || part.trim() === file.type)) continue;
        const area = slot.el.closest('[role="group"],.application-question,.field-wrapper') || slot.el.parentElement;
        attach(slot.el, file);
        await until(() => slot.el.files?.[0]?.name === file.name || area.textContent.includes(file.name), 3000);
        if ((slot.el.isConnected && slot.el.files?.[0]?.name === file.name) || area.textContent.includes(file.name)) { slot.sent = true; report.filled.push({ key, label: slot.label, value: file.name, el: area }); }
        await site.afterAttach?.(area, tools);
      }
      const done = new Set(report.filled.map((each) => each.key));
      items = collect(form);
      const plan = [];
      const used = new Set();   // a second "Phone" further down is usually someone else's
      for (const item of items) {
        if (halted()) return report;
        const what = item.trap ? {} : decide(item);
        if (/^(first|last|full|email|phone|city|cityLine|state|companyNow|titleNow)$/.test(what.key || '')) { if (used.has(what.key)) delete what.key; else used.add(what.key); }
        if (done.has(what.key) && item.kind === 'file') continue;
        let want = what.key && item.kind !== 'file' ? valueOf(what.key, what.number || 0, me, item) : null;
        // Autopilot only: what the person answered themselves. For this very job it beats the resume, unless both say the same
        const own = answers && item.kind !== 'file' && !item.trap ? answers(item, items.some((other) => other !== item && other.kind !== 'file' && same(other.ask, item.ask))) : null;
        if (own && !(want && (!own.own || (what.key === 'phone' ? digits(want.text) === digits(own.text) : want.test(own.text))))) {
          want = own;
          if (what.key === 'email') me = { ...me, email: own.text };   // "repeat your email" further down
          if (!/^(email|phone)$/.test(what.key || '')) what.key = 'answer';
        }
        const now = valueNow(item);
        if (want && !theirs.has(item.el) && !(now && check(item, want, what.key))) {
          const good = await fillOne(item, want, what.key, me).catch(() => false);
          if (good) { plan.push({ item, want, key: what.key }); continue; }
          if (item.kind !== 'pick' && item.kind !== 'select' && !theirs.has(item.el) && valueNow(item) === want.text) put(item.el, '');
        } else if (want && now) { plan.push({ item, want, key: what.key }); continue; }
        report.left.push({ label: item.label, why: what.never || '', open: !!what.open, required: item.required, el: item.el, item, byPage: !!valueNow(item) && !theirs.has(item.el) });
      }
      // read it all back once the page has settled: a field that did not keep its value is the person's
      await wait(700);
      for (const { item, want, key } of plan) {
        if (halted()) return report;
        if (item.el.isConnected && !check(item, want, key) && !theirs.has(item.el)) await fillOne(item, want, key, me).catch(() => false);
        if (item.el.isConnected && check(item, want, key)) report.filled.push({ key, label: item.label, value: valueNow(item), el: item.el });
        else report.left.push({ label: item.label, why: '', open: false, required: item.required, el: item.el, item });
      }
    } finally {
      window.removeEventListener('submit', stop, true);
    }
    return report;
  }

  const formOf = () => site.form?.() || [...document.querySelectorAll('form')].filter((form) => form.querySelector('input[type="file"]') && form.querySelectorAll('input,textarea').length >= 4)
    .sort((a, b) => b.querySelectorAll('input,select,textarea').length - a.querySelectorAll('input,select,textarea').length)[0] || null;
  return { run, collect, unread, decide, formOf, valueNow, norm, write: put, site };
})();
