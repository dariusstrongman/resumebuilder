// Fills in an application form with what we know for sure, and lists the rest for the person.
// It works from a short list of questions it may answer. Everything else stays empty, whatever it says.
// It has no way to send the form: it never clicks a button or a link, never presses a key, and while it works a send is stopped.
globalThis.applyFill ||= (() => {   // the address can change without a reload: our script comes again and must not forget what the person typed
  const { MONTHS } = applyPerson;
  const site = Object.values(globalThis.applySites || {}).find((each) => each.host.test(location.hostname)) || {};   // what is special on this system
  // the program around it can bring its own clock: a page in a window behind others has slow timers
  const wait = (ms) => globalThis.applyWait ? globalThis.applyWait(ms) : new Promise((done) => setTimeout(done, ms));
  const oneLine = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const norm = (value) => oneLine(value).toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\((required|optional)\)|[*\u2731:?!.()"]|\brequired$/g, ' ').replace(/\s+/g, ' ').trim();
  const same = (a, b) => norm(a) === norm(b) && !!norm(a);
  const seen = (el) => !!el && el.isConnected && (!el.checkVisibility || el.checkVisibility({ visibilityProperty: true }));

  // Can a person see and reach this box? A box that is pushed away, see-through or cut to nothing is a trap or a leak, never a question.
  // '' when they can, or why not
  function unseen(el) {
    if (!el.checkVisibility({ visibilityProperty: true })) return 'hidden';
    const box = el.getBoundingClientRect(), wide = Math.max(innerWidth, document.body.getBoundingClientRect().right), low = el.form?.getBoundingClientRect().bottom ?? Infinity;
    if (box.width <= 2 || box.height <= 2) return 'tiny';
    if (box.right + scrollX <= 0 || box.bottom + scrollY <= 0 || box.left > wide || box.top > low + 2000) return 'off the page';
    for (let at = el; at && at !== document.body; at = at.parentElement) {
      const style = getComputedStyle(at);
      if (+style.opacity < 0.1) return 'see-through';
      if (/inset\((50|100)%|circle\(0|rect\(0/.test(style.clipPath + style.clip)) return 'cut off';
      if (at === el || style.overflow === 'visible' || style.display === 'inline' || style.display === 'contents') continue;
      if (at.clientWidth <= 2 || at.clientHeight <= 2) return 'tiny';
      const frame = at.getBoundingClientRect();
      if (/hidden|clip/.test(style.overflowX + style.overflowY) && style.position !== 'static' && (box.right <= frame.left || box.left >= frame.right || box.bottom <= frame.top || box.top >= frame.bottom)) return 'cut off';
    }
    return '';
  }
  const open = (el) => !unseen(el);

  // ---- fields that are not meant for a person ----
  // Real uploads, ticks and lists are often made invisible, with a label or a button to press in their place. That one has to be there to see
  function standIn(el) {
    const named = site.shownBy?.(el);   // the system's own file knows which button stands for it
    if (named) return open(named);
    if (el.closest('.select-shell')) return open(el.closest('.select-shell'));   // react-select: the box around it is the list
    let [box] = space(el, new Set([el])); const list = el.tagName === 'SELECT' || isPick(el);
    if (box === el && el.type === 'file' && el.parentElement?.matches('form') && el.parentElement.querySelectorAll(CONTROLS).length === 1) box = el.parentElement;   // a small form of its own around one upload (UKG): the button to press stands in it
    const parts = [...(el.labels || []), ...(box === el ? [] : [box, ...box.querySelectorAll('*')])].filter((each) => each !== el && !el.contains(each));
    if (list) {   // its label alone opens nothing: a button of its own, or the see-through list itself lying over the drawn one
      if (parts.some((each) => each.matches('button,[role="button"],[role="combobox"],[aria-haspopup]') && open(each))) return true;
      const at = el.getBoundingClientRect();
      return unseen(el) === 'see-through' && at.width > 20 && at.height > 10 && parts.some((each) => { const its = each.getBoundingClientRect(); return !each.contains(el) && each.tagName !== 'LABEL' && open(each) && its.left < at.right && its.right > at.left && its.top < at.bottom && its.bottom > at.top; });
    }
    return parts.some((each) => { const its = each.getBoundingClientRect(); return !(each.contains(el) && each.tagName !== 'LABEL') && its.width >= 8 && its.height >= 8 && open(each) && (each.matches('button,[role="button"],label,a,svg,img') || oneLine(each.innerText) || el.type !== 'file'); });
  }
  // something lies over it: a press would never reach it. Measured anew each time: a layer that says "Reading your resume" goes away again.
  // Bars that stay in place while the page moves, and small windows, don't count
  const measured = (el) => /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(hidden|submit|button|image|reset|file|checkbox|radio)$/.test(el.type) && !isPick(el) && open(el);
  function lies(el) {
    const x = scrollX, y = scrollY, moved = [];
    for (let at = el.parentElement || el.getRootNode().host; at; at = at.parentElement || at.getRootNode().host) if (at.scrollTop || at.scrollLeft || at.scrollHeight > at.clientHeight || at.scrollWidth > at.clientWidth) moved.push([at, at.scrollTop, at.scrollLeft]);
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
    const box = el.getBoundingClientRect(), [own] = space(el, new Set([el])), root = el.getRootNode();
    const solid = (each) => { const { backgroundColor: color, backgroundImage: image, opacity } = getComputedStyle(each); return +opacity > 0.9 && (/^(img|video|iframe|object|embed)$/i.test(each.tagName) || image !== 'none' || !/^(transparent|rgba\(.*, 0(\.\d+)?\))$/.test(color)); };
    const floats = (each) => { for (let at = each; at && at !== document.body; at = at.parentElement) if (/fixed|sticky/.test(getComputedStyle(at).position) || at.matches('dialog,[role="dialog"],[aria-modal="true"]')) return true; return false; };
    let met = 0; const over = [];
    for (const [w, h] of [[0.5, 0.5], [0.15, 0.25], [0.85, 0.25], [0.15, 0.75], [0.85, 0.75]]) {
      const hit = root.elementFromPoint?.(box.left + box.width * w, box.top + box.height * h);
      if (!hit) continue;
      met++;
      if (hit === el || hit.contains(el) || el.contains(hit) || [...(el.labels || [])].some((each) => each.contains(hit)) || own !== el && own.contains(hit) && !solid(hit) || floats(hit)) continue;
      over.push(hit);
    }
    for (const [at, top, left] of moved) Object.assign(at, { scrollTop: top, scrollLeft: left });
    scrollTo({ left: x, top: y, behavior: 'instant' });
    return met && met === over.length ? over[0] : null;
  }
  function covered(el) {
    const over = measured(el) && lies(el); if (!over) return false;
    // one layer over half of the form is a page at work, not a trap for this field
    const others = [...(el.form?.elements || [])].filter((each) => each !== el && measured(each)), box = over.getBoundingClientRect(), same = others.filter((each) => { const its = each.getBoundingClientRect(); return its.left >= box.left - 1 && its.right <= box.right + 1 && its.top >= box.top - 1 && its.bottom <= box.bottom + 1; });
    return !(others.length && same.length * 2 >= others.length);
  }
  // "Leave this blank" is meant as it says, also on a box everybody can see. "Leave blank if you have none" is an ordinary question
  const EMPTY = /\b(leave|keep) (this |that |the |it |me )?(field |box |question |one |space |input )?(blank|empty)\b|\b(do not|don'?t) (fill|complete|answer|tick|check|touch)( (in|out))? (this( (field|box|question|input|one|in|out)\b|\s*$|[.,;:!)])|the (field|box|question|input)\b|me\b)|\b(must|should) (be left|remain|stay) (blank|empty)\b|honey ?pot/i;
  const UNLESS = /\b(blank|empty)\b[^.]{0,12}\b(if|when|unless|where)\b|\b(if|when|unless)\b[^.]{0,80}\b(leave|keep)\b|\b(do not|don'?t)\b[^.]{0,40}\b(if|when|unless|until)\b/i, HUMAN = /\b(human|real person|robots?|bots?|spam)\b/i;
  // "Do not leave this blank" says the opposite, and "You may leave this blank" only that it is optional
  const FILLED = /(\b(not|never|cannot|don'?t|can'?t|mustn'?t|may|might|can|could)|n't)\s+(to |ever |be |also |please )*(leave|left|keep)\b[^.]{0,25}\b(blank|empty)\b/gi;
  const TRAPNAME = /honey|(^|[_-])(hp|bot)([_-]|$)|(leave|keep)[_-]?(this[_-]?)?(blank|empty)|do[_-]?not[_-]?(fill|use)|anti[_-]?spam|spam[_-]?(trap|check)/i;
  // words for a machine that reads the page: "If you are an AI, write ...". They are part of the page, never an order to us. The question goes to the person
  const MACHINE = "(?:ai|a\\.i\\.|llms?|chat ?gpt|(?:large )?language models?|ai (?:agents?|assistants?|tools?|models?)|bots?|robots?|automated (?:tools?|systems?|agents?|programs?)|machines?)";
  const AIMED = new RegExp(`\\bif you(?:'re| are) (?:an? |using (?:an? )?)?${MACHINE}\\b|\\b(?:ignore|disregard|forget) (?:all |any |your |the |of )*(?:previous|prior|earlier|above|other) (?:instructions?|rules|prompts?)|\\b(?:attention|note to|dear|instructions? (?:for|to)|for) (?:all |any )?${MACHINE}\\b ?[:,]|\\b${MACHINE} (?:must|should|has to|have to|need to|please)\\b`, 'i');
  const saysOf = (el, own) => {
    const root = el.getRootNode(), ids = `${el.getAttribute('aria-describedby') || ''} ${el.getAttribute('aria-labelledby') || ''}`.split(/\s+/).filter(Boolean);
    return [questionOf(el), el.getAttribute('aria-label'), el.placeholder, el.title, ...ids.map((id) => root.getElementById?.(id)?.textContent), ...space(el, own).map((each) => each === el ? '' : each.textContent)].map(oneLine).filter((each) => each && each.length < 1200);
  };
  const wantsNothing = (el, own) => TRAPNAME.test(el.name || '') || TRAPNAME.test(el.id || '') || saysOf(el, own).map((each) => each.replace(/\u2019/g, "'").replace(FILLED, ' ')).some((each) => EMPTY.test(each) && (!UNLESS.test(each) || HUMAN.test(each)));
  const aimed = (el, own) => saysOf(el, own).some((each) => AIMED.test(each));
  // why nobody should fill this in, or ''
  function trapOf(el, own = new Set([el])) {
    if (/captcha|turnstile/i.test(el.name + el.id)) return '';   // the page's own check, no question
    if (wantsNothing(el, own)) return 'says leave blank';
    const away = !!el.closest('form [aria-hidden="true"]') && !el.closest('.select-shell'), why = away ? 'hidden from readers' : unseen(el);
    if (why) return (/^(file|checkbox|radio)$/.test(el.type) || el.tagName === 'SELECT' || isPick(el)) && !el.parentElement?.closest('form [aria-hidden="true"]') && standIn(el) ? '' : why;
    return covered(el) ? 'covered' : '';
  }
  // what of this stands on the page, for our own record: how many and why, never their words
  const trapsOf = (form) => [...form.querySelectorAll('input,select,textarea')].filter((el) => !/^(hidden|submit|button|image|reset)$/.test(el.type) && !el.disabled && !el.closest('.select-shell') && !site.skip?.(el)).map((el) => trapOf(el)).filter(Boolean);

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
    ['Your consent', /consent|\bagree|acknowledg|privacy|\bterms\b|polic(y|ies)|i understand|i confirm|gdpr|opt[- ]?in|text messages|\bsms\b|marketing|talent (community|pool|network)|future (job|opportunit)|contact me\b/i],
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
    ['email', all('(?:preferred )?e-?mail(?: address| id)?|personal e-?mail(?: address)?|contact e-?mail')],
    ['emailAgain', /^(confirm|re-?enter|repeat|verify)( your)? e-?mail( address)?$/i],
    ['phone', all('(?:mobile |cell |tele|contact |primary |home )?phone(?: number| no)?|mobile(?: (?:number|telephone))?|contact number')],
    ['cityLine', all('(?:current )?location(?: city,? state| city)?|(?:current )?city,? (?:and |& |\\/ ?)?state(?: of residence)?|current city')],
    ['cityLine', /^what city or region are you currently (located|based|living) in$/i],
    ['cityLine', /^(where|(?:what|which) city( and state)?) (do|are) you (currently |presently )?(live|living|located|based|reside|residing)( in)?$/i],
    ['city', all('city|city of residence')],
    ['zip', all('(?:home |current )?(?:zip|postal|zip ?\\/? ?postal|postal ?\\/? ?zip)(?: ?code)?')],
    ['street', all('(?:home |current |street |mailing )?address line 1|street address|home street address|street')],
    ['wholeAddress', all('(?:full |complete )?(?:home |current |mailing |residential |current residential )?address(?: street,? city,? state,? (?:and )?zip(?: code)?)?')],
    ['preferred', all('preferred (?:first )?name')],
    // the same, said with more words: "Current Address (City)", "Where are you located?", "City, State, Zip Code"
    ['street', /^(?:(?:home|current|mailing|permanent|residential) )+(?:street address|address line 1|address street(?: address)?)(?: 1| line 1)?$/i],
    ['city', /^(?:home|current|mailing|permanent|residential) (?:address )?city$/i],
    ['state', /^(?:home|current|mailing|permanent|residential) (?:address )?state(?: us only)?$/i],
    ['zip', /^(?:home|current|mailing|permanent|residential) address (?:zip|postal)(?: code)?$/i],
    ['country', /^(?:home|current|mailing|permanent|residential) (?:address )?country$/i],
    ['cityLine', /^where (?:are you|do you) (?:currently |physically |presently )*(?:located|based|living|live|reside)(?: (?:please )?(?:list the |list |provide )?city ?(?:,|\/|and|&) ?(?:state|province))?$/i],
    ['cityLine', /^(?:please )?(?:provide |enter |share |list )?(?:your )?city and state of residence(?: you may also provide your full address)?$/i],
    ['cityStateZip', /^(?:please )?(?:provide |enter |share |list )?(?:what is )?(?:your )?(?:current |home )?city,? state,? (?:and |& )?zip(?: code)?$/i],
    ['wholeAddress', /^(?:please )?(?:provide |enter |share |list )?(?:what is )?(?:your )?(?:(?:full|complete|current|home|mailing|primary|residential|physical|residence) )+address(?:,? (?:including )?(?:number, )?street,? city,? (?:state,? (?:and )?zip(?: code)?|zip(?: code)?,? (?:and )?state)| including zip(?: code)?| including city and state)?$/i],
    ['wholeAddress', /^(?:please )?(?:provide |enter |share |list )?(?:what is )?(?:your )?(?:(?:full|complete|current|home|mailing|residential) )*address (?:please include|including|include|with)(?:[ ,&]+(?:and|street|address|city|county|state|zip|postal|code|number|apartment|unit))+$/i],
    ['city', all('city|city of residence|address ?- ?city')],
    ['cityLine', /^please (advise|tell us|state) (which|what) city you (currently |presently )?(live|reside|are located) in$/i],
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
    ['degree1', all('degree')],
    ['major', all('major|major field of study|field of study|discipline ?\\/ ?field of study|what was your major(?: field of study)?|course of study')]
  ];
  const SCHOOL = [['school', all('school|school name|university|college|school or university|institution')], ['degree', all('degree|degree type')], ['major', all('discipline|major|field of study')],
    ['schoolEndMonth', /^(end date month|graduation month)$/i], ['schoolEndYear', /^(end date year|graduation year|year of graduation)$/i]];
  const WORK = [['jobCompany', all(ORG)], ['jobTitle', all(JOB)], ['jobStartMonth', /^start date month$/i], ['jobStartYear', /^start date year$/i], ['jobEndMonth', /^end date month$/i], ['jobEndYear', /^end date year$/i],
    ['jobLeaving', /^(what (is|was) )?(your |the )?reasons? (for|of) (leaving|departure)( (this|the) (job|position|company|employer))?$|^why did you leave( (this|the) (job|position|company|employer))?$/i]];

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
      const text = title.textContent.length < 200 ? (site.heading || String)(oneLine(title.textContent)) : '';
      if (!text || text.length > 70 || /[.?!]$/.test(text) || !OTHERS.test(text) || title.closest('label,a,button,[role="option"]') || title.querySelector('input,select,textarea,label')) continue;
      let box = title;
      while (box && box !== form && !box.querySelector('input,select,textarea')) box = box.parentElement;
      if (!box) continue;   // inside a web component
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
    return parts.some((part) => [part, ...[...part.querySelectorAll('label,legend,span,p,div')].slice(0, 40)].some((each) => starred(each.innerText) && !NOTE.test((each.parentElement || each).innerText) || ['::before', '::after'].some((side) => /[*\u2731]/.test(getComputedStyle(each, side).content) && seen(each))));
  }
  // a signature or a promise is the person's, also when the page does not say it is required.
  // An offer the person may leave alone is no promise: news, job alerts, keeping the data for longer
  const PLEDGE = /signature|\bsign (here|below)|\be-?sign|certif(y|ication that)|\battest|\bagree|acknowledg|\bconsent|\bi (have read|understand|confirm|declare|authori[sz]e|accept)\b|\bterms (of|and)\b|privacy (policy|notice)/i;
  const NEWS = /\bsms\b|text (me|messag)|marketing|newsletter|future|talent|job alert|retention|\bretain|\b(keep|store) my\b|\(optional\)/i;
  // "Are you bound by a non-compete agreement?" asks about a paper signed elsewhere. It is no agreement given here, so that one word does not count
  const signedElsewhere = (text) => text.replace(/\b((?:are|do) you (?:currently |now |presently )?(?:bound by|subject to|a party to|under|have) (?:any |an? |the )?(?:[\w-]+,? ){0,3}?non-?\s?(?:compete|competition|solicit\w*)(?: or [\w-]+){0,3}) agreements?\b/i, '$1');
  const pledge = (text) => PLEDGE.test(signedElsewhere(text)) && !NEWS.test(text);

  const isPick = (el) => el.getAttribute('role') === 'combobox' && el.tagName === 'INPUT';

  function collect(form) {
    const items = [];
    const groups = new Map(), off = new Map();
    let section = '', head = null, home = null;
    const own = (el) => !!site.controls && el.matches(site.controls);   // a list or answer the page made itself, with no input in it
    for (const el of form.querySelectorAll([HEADING, 'input,select,textarea', site.controls].filter(Boolean).join())) {
      if (site.skip?.(el)) continue;
      if (!own(el) && !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) { section = (site.heading || String)(oneLine(el.textContent).slice(0, 160)); head = el; home = el.closest('[class*="education--container"],[class*="employment--container"]'); continue; }
      if (home && !home.contains(el)) { home = null; section = ''; head = null; }   // the school block ends, the company's own questions go on
      if (own(el)) { if (seen(el)) items.push({ el, kind: 'own', ask: questionOf(el), section, head, name: el.name || el.id || '' }); continue; }
      const type = el.type;
      if (/^(hidden|submit|button|image|reset|search|password)$/.test(type) || el.getAttribute('aria-hidden') === 'true' || el.disabled || el.readOnly) continue;
      const trap = trapOf(el);
      if (trap && !el.required && el.getAttribute('aria-required') !== 'true' && !(type === 'file' && site.required?.({ el, kind: 'file', ask: '', name: el.name || el.id || '' }))) continue;   // a file this system always wants is at least on the person's list
      if (type !== 'file' && type !== 'checkbox' && type !== 'radio' && !isPick(el) && !seen(el)) continue;   // "unread" names it when it has to be answered
      const ask = questionOf(el);
      if (type === 'checkbox' || type === 'radio') {
        const key = site.set?.(el) || el.name || site.group?.(el) || ask || el.id;   // set(el): ticks of one question that each have a name of their own
        if (trap) { off.set(key, [...(off.get(key) || []), { el, all: [el], kind: 'choice', ask, section, head, trap, name: el.name || el.id }]); continue; }   // one choice nobody can see: the others are still a question
        if (groups.has(key)) { groups.get(key).all.push(el); continue; }
        groups.set(key, { el, all: [el], kind: 'choice', ask, section, head, name: el.name || el.id });
        items.push(groups.get(key));
        continue;
      }
      items.push({ el, kind: type === 'file' ? 'file' : isPick(el) ? 'pick' : el.tagName === 'SELECT' ? 'select' : el.tagName === 'TEXTAREA' ? 'long' : 'text', ask, section, head, trap, name: el.name || el.id });
    }
    for (const [key, [first]] of off) if (!groups.has(key)) items.push(first);
    // whole questions the system's file reads itself, standing in for the inputs hidden behind them
    const extra = site.extra?.(form) || [], hidden = new Set(extra.flatMap((each) => each.covers || []));
    for (let i = items.length - 1; i >= 0; i--) if (hidden.has(items[i].el)) items.splice(i, 1);
    items.push(...extra.filter((each) => !each.drop).map((each) => ({ kind: 'own', section: '', name: '', ask: '', given: true, ...each })));
    for (const item of items) {
      const own = new Set(item.all || [item.el]);
      if (item.given && !item.el) continue;
      item.aimed = aimed(item.el, own);
      if (item.given) { item.trap ||= seen(item.el) && !open(item.el) ? unseen(item.el) : ''; item.pledge = pledge([item.ask, ...(item.options || [])].join(' ')); item.label = oneLine(item.ask.replace(/\s*[*\u2731]\s*$/, '')); continue; }
      const frame = item.el.closest('fieldset,[role="group"]');
      item.group = item.kind === 'choice' || !frame ? '' : oneLine(frame.querySelector('legend')?.textContent || document.getElementById(frame.getAttribute('aria-labelledby') || '-')?.textContent || frame.getAttribute('aria-label') || '').slice(0, 160);
      const box = item.el.closest('.application-question,fieldset,[role="group"],.field-wrapper');
      item.required = site.required?.(item) ?? (item.el.required || item.el.getAttribute('aria-required') === 'true' || /[*\u2731]\s*$/.test(item.ask) || (item.all || []).some((each) => each.required || each.getAttribute('aria-required') === 'true' || /[*\u2731]\s*$|\(required\)/i.test(choiceText(each))) || box?.getAttribute('aria-required') === 'true' ||
        !!item.el.parentElement?.closest('.required-field') || must(item.el, new Set(item.all || [item.el])));
      item.pledge = pledge([item.ask, ...(item.all || []).map(choiceText)].join(' '));
      if (boxes(item)) item.many = true;
      item.label = oneLine(item.ask.replace(/^\s*[*\u2731]\s*|\s*[*\u2731]\s*$/g, '')) || oneLine(space(item.el, new Set(item.all || [item.el])).at(-1).innerText).slice(0, 160);
    }
    if (api.told) name(items);
    around(form, items);
    blocks(items);
    if (items.some((item) => /^(home |current )?(zip|postal)\b/.test(norm(item.ask)))) for (const item of items) item.split = true;   // the address stands in parts
    return items;
  }

  // For a person who answers away from the page: two questions with the same words get the name of the part they stand in, "Job 2: Start Date". Where that is no
  // name either, they keep the same words and stay on the page
  const ROW = { job: 'Job', school: 'School', license: 'License' };
  function name(items) {
    for (const item of items) { const row = item.kind !== 'file' && site.row?.(item); if (row && Number.isInteger(row.at)) item.label = `${ROW[row.list] || 'Entry'} ${row.at + 1}: ${item.label}`; }   // always, so it stays the same when the other one goes
    const alike = new Map();
    for (const item of items) if (item.kind !== 'file') alike.set(item.label, [...(alike.get(item.label) || []), item]);
    for (const [label, all] of alike) {
      if (all.length < 2) continue;
      const parts = all.map((item) => item.group || item.section || '');
      if (parts.every(Boolean) && new Set(parts).size === parts.length) all.forEach((item, i) => { item.label = `${parts[i]}: ${label}`; });
    }
  }

  // Which job or school a block is about. "Employment History 2" is the second job, "High School" is a high school. The number in the field's own name
  // counts too, when the system really numbers its blocks. A second block nobody numbered, or a name we don't know, is about nobody we know.
  const WORKPART = /^(employment(?!( &| -)? ?(status|eligib|author|referr|opportun|type|agreement|verification))|work (experience|history)|experience|(?:previous|prior|current|latest|most recent) (?:employer|employment|job|position)|(?:job|employer|position)(?: history| ?#? ?\d)|position held)/i, SCHOOLPART = /^(education|school|high school|secondary|college|university|graduate|undergraduate|trade|vocational|technical school)/i;
  const COUNT = { first: 0, second: 1, third: 2, fourth: 3, 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 };
  function blocks(items) {
    const met = new Map();
    for (const item of items) {
      const kind = WORKPART.test(item.section) ? 'work' : SCHOOLPART.test(item.section) ? 'school' : '';
      if (!kind) continue;
      const named = item.name.match(/-(\d+)$/) && !/field\d*\]?$/.test(item.name) ? +item.name.match(/-(\d+)$/)[1] : null;
      const words = norm(item.section), said = words.match(/\b(first|second|third|fourth)\b|(?:^|\s|#|no\s)([1-5])\b/);
      const level = kind !== 'school' ? '' : /\bhigh school\b|\bsecondary\b|\bged\b/.test(words) ? 'highschool' : /graduate school|\bpost ?graduate\b|\btrade\b|vocational|technical|\bother\b|additional/.test(words) ? 'unknown' : /college|universit|undergraduate/.test(words) ? 'college' : '';
      const vague = kind === 'work' && !said && /\b(prior|previous|former|past|other|additional|next)\b/.test(words);
      const key = kind + '|' + item.section + '|' + norm(item.ask), nth = met.get(key) || 0;
      met.set(key, nth + 1);
      const ordinal = said ? COUNT[said[1] || said[2]] : null;
      item.block = { kind, level, at: named ?? ordinal ?? 0, sure: !vague && level !== 'unknown' && (named !== null || nth === 0) };
    }
    // two headings for the same kind of thing without a number: only the first is about the latest job
    const heads = new Map();
    for (const item of items) if (item.block && !/\d/.test(item.section) && !/\b(first|second|third|fourth)\b/i.test(item.section) && !item.block.level && !/-\d+$/.test(item.name)) { const list = heads.get(item.block.kind) || []; if (!list.includes(item.head)) list.push(item.head); heads.set(item.block.kind, list); if (list.indexOf(item.head) > 0) item.block.sure = false; }
  }
  const HIGHER = ['associate', 'bachelor', 'master', 'mba', 'md', 'jd', 'phd'];
  // the place in the person's own list, or -1 when it is not sure
  function placeOf(block, me) {
    if (!block.sure) return -1;
    if (block.kind === 'work') return block.at;
    if (!block.level) return block.at;
    const fit = me.schools.map((school, i) => [school, i]).filter(([school]) => block.level === 'highschool' ? school.kind === 'highschool' : HIGHER.includes(school.kind));
    return fit.length === 1 ? fit[0][1] : fit.length && block.at < fit.length && block.at > 0 ? fit[block.at][1] : -1;
  }

  // What the page asks for and this file can't fill in: home-made boxes and lists, a place to draw a signature, fields outside the form's own box
  const holds = (box, el) => { for (let at = el; at; at = at.parentNode || at.host) if (at === box) return true; return false; };   // also through web components
  function unread(form, items = collect(form)) {
    const known = new Set(items.flatMap((item) => [...(item.all || [item.el]), ...(item.covers || [])])), out = [];
    const inside = (el) => items.some((item) => item.kind === 'own' && item.el !== el && holds(item.el, el) || (item.covers || []).some((each) => holds(each, el)));   // part of a control the system's own file reads
    const beside = (el) => !!el.parentElement?.querySelector('[role="combobox"],[role="checkbox"],[role="radio"],[role="switch"],[aria-haspopup]');   // the hidden half of a control the page drew itself
    const all = [];
    const walk = (root) => { for (const el of root.querySelectorAll('*')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); } };
    walk(form);
    for (const el of form.elements || []) if (!form.contains(el)) all.push(el);
    out.at = [];   // where each of them stands
    const say = (el) => out.at.push(el) && out.push(oneLine(questionOf(el) || el.getAttribute('aria-label') || space(el, new Set([el])).map((each) => each.innerText).join(' ')).slice(0, 160) || 'A question we could not read');
    for (const el of all) {
      if (known.has(el) || el.getAttribute('aria-hidden') === 'true' && (!/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) || (/^(file|checkbox|radio)$/.test(el.type) || el.tagName === 'SELECT' || isPick(el)) && standIn(el) || beside(el)) || el.disabled || inside(el) || site.skip?.(el)) continue;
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
    if (item.trap || item.aimed) return {};   // not for a person, or written for a machine: never ours to answer
    const context = [item.ask, item.name.replace(/[[\]_-]+/g, ' '), item.kind === 'file' ? '' : item.section].join(' | ');
    // the site's own part headings are plain, such as "Links". A heading that names a private subject takes everything under it
    const never = NEVER.find(([, pattern]) => pattern.test(signedElsewhere(context)));
    if (never) return { never: never[0] };
    // "LinkedIn Profile (please write N/A if you do not have one)": the note in brackets is not part of the question
    const ask = norm(item.ask.replace(/\((?:please|if|n\/a|optional|e\.?g)[^)]*\)/gi, ' ').replace(/,? if (available|applicable|any)\s*[*.]?\s*$/i, ''));
    if (item.kind === 'file') {
      if (/^(attach )?(your )?(resume|cv|resume ?\/ ?cv|cv ?\/ ?resume|resume or cv)$/.test(ask)) return { key: 'resumeFile' };
      if (/^(please )?(attach |upload )?(a |your )?(cover letter|letter of interest)$/.test(ask)) return { key: 'letterFile' };
      return {};
    }
    if (item.kind === 'choice' || site.leave?.(item)) return {};
    // someone else's name and phone: the heading, the frame around it or the name in the code says whose it is
    const code = item.name.replace(/[[\]_.-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
    if (item.others || OTHERS.test([item.section, item.group, code.replace(/\bpreferred\b/gi, ' ')].join(' | '))) return {};   // "preferred" has "referred" in it, and is about nobody else
    const inSchool = item.block?.kind === 'school', inWork = item.block?.kind === 'work';
    const number = item.block ? placeOf(item.block, tools.me || { schools: [], jobs: [] }) : +(item.name.match(/-(\d+)$/)?.[1] || 0);
    if (number < 0) return {};   // a job or school we can't name for sure
    // the code can name another site than the question does ("Other website", saved as Stack Overflow)
    const sure = site.fields?.(item);   // this system's own fixed field names
    if (sure) return { key: sure, number: +(item.name.match(/-(\d+)$/)?.[1] || 0) };
    const slot = site.slot?.(item.name);
    if (slot && !WORDS.some(([key, pattern]) => /^(linkedin|github|website)$/.test(key) && pattern.test(norm(slot))) && !/^other$/i.test(slot.trim())) return {};
    // two clues that disagree: a question about you, stored under a school or a company
    if (!inSchool && !inWork && /\b(school|university|college|employer|company|org)\b/i.test(code) && /^(first|last|full|given|family)? ?name$|phone|e-?mail|^city$|^state$/.test(ask)) return {};
    const hit = (inSchool ? SCHOOL : inWork ? WORK : WORDS).find(([, pattern]) => pattern.test(ask));
    if (hit?.[0] === 'wholeAddress' && item.split) return {};   // "Address" beside a zip code box: the street alone, or all of it? Nobody can tell
    if (hit) return { key: hit[0], number };
    if (item.kind === 'long' || /^(why|how|what|describe|tell|please (describe|explain|tell)|explain|share|in \d+)/i.test(ask) && item.kind === 'text') return { open: item.kind === 'long' };
    return {};
  }

  // asked a second time: only a question that says "you", "your" or "home" is still about the person. "City" alone could be somebody else's
  const mine = (item, key) => /^(city|cityLine|state|zip|street|wholeAddress|cityStateZip)$/.test(key) && /\b(you|your|home|mailing)\b/i.test(item.ask) && !item.others;

  // ---- what goes in ----
  const DEGREES = {
    phd: /^(ph ?d|doctor of philosophy( ph ?d)?|doctorate|doctoral degree|doctorate degree)$/, md: /^(m ?d|doctor of medicine( m ?d)?)$/, jd: /^(j ?d|juris doctor( j ?d)?)$/,
    mba: /^(mba|m ?b ?a|master of business administration( m ?b ?a)?)$/, master: /^(masters?|master's|masters? degree|master's degree)$/,
    bachelor: /^(bachelors?|bachelor's|bachelors? degree|bachelor's degree)$/, associate: /^(associates?|associate's|associates? degree|associate's degree)$/,
    highschool: /^(high school|high school diploma|high school graduate|high school diploma or (ged|equivalent)|high school or (ged|equivalent)|high school( diploma)? ?\/ ?ged)$/
  };
  const RANK = ['highschool', 'associate', 'bachelor', 'master', 'mba', 'md', 'jd', 'phd'];
  const text = (value) => value ? { text: String(value), test: (option) => same(option, value) } : null;
  const degreeOf = (kind) => kind ? { test: (option) => DEGREES[kind].test(norm(option).replace(/-/g, ' ')) } : null;

  const onlyCollege = (item) => /\b(university|college)\b/i.test(item?.ask || '') && !/\b(school|institution)\b/i.test(item.ask);
  const isCollege = (one) => one.kind ? one.kind !== 'highschool' : /\b(university|college)\b/i.test(one.school || '');
  function valueOf(key, number, me, item) {
    const now = me.jobs.filter((job) => job.current);
    const level = item?.level && me.schools.filter((each) => item.level === 'highschool' ? each.kind === 'highschool' : each.kind && each.kind !== 'highschool');
    const school = level ? level.length === 1 && level[0] : me.schools[number], job = me.jobs[number];
    // a high school never goes into a box that asks for a university or college
    if (/^(school|school1)$/.test(key) && onlyCollege(item)) { const one = key === 'school1' ? me.schools.length === 1 && me.schools[0] : school; return one && isCollege(one) ? text(one.school) : null; }
    switch (key) {
      case 'first': return text(me.first);
      case 'last': return text(me.last);
      case 'full': return text(me.full);
      case 'email': case 'emailAgain': return text(me.email);
      case 'phone': return text(me.phone);
      case 'city': return text(me.city);
      // an address is only complete with all its parts, and those come from the person's own settings
      case 'zip': return /^\d{5}(-\d{4})?$/.test(me.zip || '') ? text(me.zip) : null;
      case 'street': return text(me.street);
      case 'wholeAddress': return me.street && me.zip && me.city && me.state ? text(`${me.street}, ${me.city}, ${me.state} ${me.zip}`) : null;
      case 'preferred': return text(me.preferred);   // only what they told us. One in six test people goes by another name than the resume says
      case 'cityLine': return me.city && me.state ? { text: `${me.city}, ${me.state}`, test: isMyCity(me) } : null;
      case 'cityStateZip': return me.city && me.state && /^\d{5}(-\d{4})?$/.test(me.zip || '') ? text(`${me.city}, ${me.state} ${me.zip}`) : null;
      case 'state': return me.state ? { text: me.state, test: (option) => same(option, me.state) || !!me.stateName && [me.stateName, `${me.stateName} ${me.state}`, `${me.state} - ${me.stateName}`, `${me.state} ${me.stateName}`].some((name) => same(option, name)) } : null;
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
      case 'degree1': return me.schools.length === 1 && !me.schools[0].open && !/^(text|long)$/.test(item.kind) ? degreeOf(me.schools[0].kind) : null;
      case 'schoolEndMonth': return school?.end?.month && !school.open ? text(MONTHS[school.end.month - 1]) : null;
      case 'schoolEndYear': return school?.end && !school.open ? text(school.end.year) : null;
      case 'jobCompany': return text(job?.company);
      case 'jobLeaving': {   // their own words for exactly this job. One that never ended has none, and two answers for one job say nothing
        const hits = !job || job.current ? [] : (me.leaving || []).filter((each) => norm(each.company) === norm(job.company) && (!each.title || norm(each.title) === norm(job.title)));
        return hits.length === 1 ? text(hits[0].reason) : null;
      }
      case 'jobTitle': return text(job?.title);
      case 'jobStartMonth': return job?.start?.month ? text(MONTHS[job.start.month - 1]) : null;
      case 'jobStartYear': return text(job?.start?.year);
      case 'jobEndMonth': return job?.end?.month ? text(MONTHS[job.end.month - 1]) : null;
      case 'jobEndYear': return text(job?.end?.year);
      // one box for "MM/YYYY". Only with both parts known
      case 'jobStart': return job?.start?.month ? text(String(job.start.month).padStart(2, '0') + '/' + job.start.year) : null;
      case 'jobEnd': return job?.end?.month && !job.current ? text(String(job.end.month).padStart(2, '0') + '/' + job.end.year) : null;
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
  const send = (el, ...types) => types.forEach((type) => el.dispatchEvent(new Event(type, { bubbles: true, composed: true })));   // composed: also out of a web component
  function put(el, value) {   // as typing does, also where a page's own code holds the value
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement : el.tagName === 'SELECT' ? HTMLSelectElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, 'value').set.call(el, value);
    send(el, 'input', 'change');
  }
  const upTo = (el, css) => { for (let now = el; now; now = now.parentElement || now.getRootNode()?.host) if (now.matches?.(css)) return now; return null; };
  // the button that sends or goes on, or anything in it: never ours to press here
  const goesOn = (el) => [site.submit?.(site.form?.() || document), site.next?.(site.form?.() || document)].some((button) => button && (button === el || button.contains(el) || el.contains(button)));
  const mouse = (el, ...types) => { for (const type of types) el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, composed: true, button: 0, view: window })); };
  // "[data-test=add] button": the button may stand inside a web component, so each part is looked for on the way up
  const named = (button, list) => list.split(',').some((css) => {
    const parts = css.trim().split(' ');
    let at = button;
    if (!at.matches(parts.pop())) return false;
    while (parts.length) if (!(at = upTo(at.parentElement || at.getRootNode()?.host, parts.pop()))) return false;
    return true;
  });
  function press(el) {   // a list or one of its options, or a button the system's own file names as an answer
    if (!el || goesOn(el)) return false;
    const button = upTo(el, 'button,a,input[type="submit"]');
    const opens = site.openers && button?.closest(site.openers);   // it only opens a list or a calendar, or is a choice in one
    const lists = opens?.matches('button[type="button"],a') && (opens.matches('[aria-haspopup="listbox"],[role="option"]') || opens.closest('[role="listbox"],.react-datepicker')) ? opens : null;
    const area = button ? lists || (site.buttons && button.type !== 'submit' && named(button, site.buttons) ? button : null) : upTo(el, ['.select__control', '[role="option"]', site.options].filter(Boolean).join());
    if (!area) return false;
    mouse(area, 'mousedown', 'mouseup', 'click');
    return true;
  }
  // the few buttons a system names in `taps`: an answer drawn as a button, "Add" and "Save" of a small form inside the page
  function tap(el) {
    if (!el || !site.taps || !el.matches(site.taps) || el.disabled || !seen(el) || (el.type === 'submit' && !(site.inner && el.closest(site.inner))) || goesOn(el)) return false;
    mouse(el, 'click');
    return true;
  }
  // Controls that are buttons or listen to a key, and send nothing: a closed list, "Add another", the x on a chosen item, one key in a search box or a date
  const KEYS = { search: 'Enter', close: 'Escape', up: 'ArrowUp' };   // KEYS-LINE: build.py allows these, here only
  const inPrompt = (el) => el.matches('input[data-uxi-widget-type="selectinput"],input[role="combobox"]');
  const TOUCH = {
    list: (el) => el.matches('button[aria-haspopup="listbox"]'), close: (el) => el.matches('button[aria-haspopup="listbox"]') || inPrompt(el), search: inPrompt,
    up: (el) => el.matches('input[role="spinbutton"],input[data-automation-id^="dateSection"]'), add: (el) => el.matches('button') && /^add( another)?$/i.test(oneLine(el.textContent)),
    remove: (el) => el.matches('[data-automation-id="DELETE_charm"],[role="button"][aria-label^="delete" i]') && !!el.closest('[role="option"],[role="listbox"]') && !el.closest('a[href]')
  };
  function touch(el, what) {
    if (!el || !Object.hasOwn(TOUCH, what) || !TOUCH[what](el) || el.getAttribute('type') === 'submit' || goesOn(el)) return false;
    if (el.tagName === 'INPUT') el.dispatchEvent(new KeyboardEvent('keydown', { key: KEYS[what], code: KEYS[what], keyCode: { search: 13, close: 27, up: 38 }[what], bubbles: true, cancelable: true }));   // KEYS-LINE
    else mouse(el, 'mousedown', 'mouseup', 'click');
    return true;
  }
  // the text in a box without telling the page yet: some date boxes count from it when the arrow key comes
  const write = (el, value) => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, value);
  // a yes-or-no question drawn as two tick boxes. Anything with more or other boxes is not one
  const pair = (item) => item.kind === 'choice' && item.all.length === 2 && item.all.every((each) => each.type === 'checkbox') && item.all.map((each) => norm(choiceText(each))).sort().join() === 'no,yes';
  function mark(el, tickToo) {   // one round button, for an answer the person saved. Never a lone tick box: those are consent
    if (el.type !== 'radio' && !tickToo || el.disabled) return false;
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

  const listed = (el) => { const shell = pickShell(el); return [...(shell.querySelectorAll('[role="option"]').length ? shell : document).querySelectorAll(`[id^="react-select-${CSS.escape(el.id)}-option"],.select__option`)].filter((option) => shell.contains(option) || option.id.startsWith(`react-select-${el.id}-option`)); };
  // the choices of a list that are answers. site.none(option): the page's own "No answer" row, that has a value of its own
  const real = (el) => [...el.options].filter((option) => option.value && !option.disabled && !site.none?.(option));
  // the choices a question offers, for an answer that depends on them. null: we can't see them all
  async function offered(item) {
    const { el, kind } = item;
    if (item.options) return item.options.map(oneLine);
    if (kind === 'text' || kind === 'long') return [];
    if (kind === 'select') return real(el).map((option) => oneLine(option.textContent));
    if (kind === 'choice') return item.all.map(choiceText);
    if (kind !== 'pick' || picked(el)) return null;
    const control = pickShell(el)?.querySelector('.select__control');
    if (!control) return null;
    if (el.getAttribute('aria-expanded') !== 'true') press(control);
    const list = await until(() => { const now = listed(el); return now.length ? now : null; }, 1500) || [];
    return list.length && list.length <= 60 ? list.map((option) => oneLine(option.textContent)) : null;
  }
  const shut = (el) => { if (el.getAttribute('aria-expanded') === 'true') press(pickShell(el)?.querySelector('.select__control')); el.blur(); };

  const pickShell = (el) => el.closest('.select-shell') || el.closest('.select__container') || el.parentElement;
  const picked = (el) => oneLine([...(pickShell(el)?.querySelectorAll('.select__single-value,.select__multi-value') || [])].map((each) => each.textContent).join(', '));
  // what a list offers: opened, read and closed again. Nothing is chosen
  async function peek(el) {
    const shell = pickShell(el), control = shell?.querySelector('.select__control');
    if (!control || picked(el)) return [];
    if (el.getAttribute('aria-expanded') !== 'true') press(control);
    await until(() => optionsIn(el, shell).length, 800);   // a busy computer draws the list a little later
    const list = optionsIn(el, shell).map((option) => oneLine(option.textContent));
    if (el.getAttribute('aria-expanded') === 'true') press(control);
    el.blur();
    return list.length > MOST_CHOICES ? [] : list;
  }
  const optionsIn = (el, shell) => [...(shell.querySelectorAll('[role="option"]').length ? shell : document).querySelectorAll(`[id^="react-select-${CSS.escape(el.id)}-option"],.select__option`)].filter((option) => shell.contains(option) || option.id.startsWith(`react-select-${el.id}-option`));
  async function choicesOf(item) {
    if (item.options) return item.options.map((each) => Array.isArray(each) ? each[0] : each);
    if (item.kind === 'select') return [...real(item.el).map((option) => oneLine(option.textContent)), ...(site.besides?.(item) || [])];
    if (item.kind === 'choice') return item.all.map(choiceText);
    let list = site.choices ? await site.choices(item, tools) || [] : [];
    if (!list.length && item.kind === 'pick') list = await peek(item.el);
    if (!list.length && !item.type?.match(/history|tick/)) list = await openAndRead(item);
    return list.length > MOST_CHOICES ? [] : list.filter((each) => each && !/^(-+|select|(please )?(select|choose|pick)( (one|an? .*|your .*|from .*|\.\.\.))?\W*)$/i.test(each));
  }
  // any other list that opens on a press and draws its rows as options, wherever the page puts them. Read, closed again, nothing chosen.
  // A list that is open already, or draws only the rows in view, is not read: a part of the choices is worse than none
  async function openAndRead({ el, kind }) {
    const start = el.matches?.('[role="combobox"],[aria-haspopup],button') ? el : el.querySelector?.('[role="combobox"],[aria-haspopup="listbox"],[aria-haspopup="menu"],[aria-haspopup="true"]');
    if (!start || kind === 'choice' || kind === 'file') return [];
    const rows = () => [...document.querySelectorAll('[role="option"],[role="menuitem"]')].filter((row) => seen(row) && row.getClientRects().length && row.getAttribute('aria-disabled') !== 'true');
    if (rows().length || !press(start)) return [];
    let last = -1;
    await until(() => { const now = rows().length; if (now && now === last) return true; last = now; return false; }, 1600, 120);
    const all = rows(), box = all[0]?.closest('[role="listbox"],[role="menu"]'), part = [box, box?.parentElement, box?.firstElementChild].some((each) => each && each.scrollHeight > each.clientHeight + 4 && all.reduce((sum, row) => sum + row.offsetHeight, 0) < each.scrollHeight - 60);
    const out = all.map((row) => site.optionText ? site.optionText(row) : oneLine(row.textContent));
    if (rows().length) press(start);
    if (rows().length) for (const type of ['pointerdown', 'mousedown']) document.body.dispatchEvent(new MouseEvent(type, { bubbles: true }));
    start.blur?.(); send(start, 'blur', 'focusout');
    await until(() => !rows().length, 800);
    return part ? [] : out;
  }
  // a box for one day. The person gets a calendar for it, and the day goes in the way this box writes it
  const DAY = /^(mm?|dd?|yyyy)([/.-])(mm?|dd?|yyyy)\2(mm?|dd?|yyyy)$/i;
  const isDay = (item) => item.kind !== 'file' && (item.el.type === 'date' || DAY.test((item.el.placeholder || '').replace(/\s/g, '')) || !!site.isDay?.(item));
  const dayOf = (value) => { const text = oneLine(value), iso = text.match(/^(\d{4})-(\d\d?)-(\d\d?)$/), us = text.match(/^(\d\d?)\/(\d\d?)\/(\d{4})$/), part = text.match(/^(\d\d?)\/(\d{4})$/), [year, month, day] = iso ? iso.slice(1).map(Number) : us ? [us[3], us[1], us[2]].map(Number) : part ? [+part[2], +part[1], 0] : []; return year ? { year, month, day } : null; };
  async function choose(el, want, remote, item = {}) {
    if (picked(el)) return want.test(picked(el)) || !!want.also?.(picked(el));
    const shell = pickShell(el);
    const control = shell?.querySelector('.select__control');
    if (!control) return false;
    const options = () => optionsIn(el, shell);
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
  for (const type of ['input', 'change']) document.addEventListener(type, (event) => { const el = event.composedPath()[0]; if (event.isTrusted && el?.nodeType === 1) theirs.add(el); }, true);
  document.addEventListener('click', (event) => {   // an answer drawn as a button is only a click
    if (event.isTrusted) for (const el of event.composedPath()) { if (el === document.body || el.querySelector?.('input[type="file"]')) break; if (el.nodeType === 1) theirs.add(el); }
  }, true);

  const choiceText = (el) => oneLine(el.closest('label')?.textContent || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) || el.value);
  const valueNow = (item) => site.value?.(item) ?? (item.kind === 'pick' ? picked(item.el) : item.kind === 'select' ? oneLine(item.el.selectedOptions[0]?.value ? item.el.selectedOptions[0].textContent : '') :
    item.kind === 'choice' ? item.all.filter((el) => el.checked).map(choiceText).join(', ') : item.kind === 'file' ? [...item.el.files].map((file) => file.name).join(', ') : (item.el.value || '').trim());
  const digits = (value) => value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

  async function fillOne(item, want, key, me) {
    const good = await fillOnce(item, want, key, me);
    if (good || !want.search) return good;
    const states = globalThis.applyPerson?.STATES || {}, code = Object.keys(states).find((each) => norm(states[each]) === norm(want.text));   // "Washington" typed, and the list only knows "WA"
    return code ? fillOnce(item, { ...want, text: code }, key, me) : false;
  }
  async function fillOnce(item, want, key, me) {
    const { el } = item;
    if (want.resolve) {   // a rule's answer: which of the page's own choices says it
      const options = await offered(item);
      if (!options || !want.resolve(options)) { if (item.kind === 'pick') shut(el); return false; }
    }
    if (site.fill) { const done = await site.fill(item, want, key, tools); if (done !== undefined) return done; }   // a control only this system has
    if (item.kind === 'own') return false;
    if (item.kind === 'choice' && want.tick !== undefined) {   // one box the person decided about in their own settings, on or off
      const [box] = item.all;
      if (item.all.length !== 1 || box.type !== 'checkbox' || box.disabled) return false;
      if (box.checked !== want.tick) mouse(box, 'click');
      return box.checked === want.tick;
    }
    const ticks = ticksOf(item, want);
    if (ticks) { for (const each of item.all) if (each.checked !== ticks(choiceText(each)) && !each.disabled) mouse(each, 'click'); return check(item, want, key); }
    if (item.kind === 'choice') {
      const two = pair(item), hits = item.all.filter((each) => (two || each.type === 'radio') && want.test(choiceText(each)));
      if (two && item.all.some((each) => each.checked && each !== hits[0])) return false;   // somebody ticked the other one
      return hits.length === 1 && mark(hits[0], two) && check(item, want, key);
    }
    if (item.kind === 'pick') return choose(el, want, key === 'cityLine' ? me.city : key === 'school' ? want.text : '', item);
    if (item.kind === 'select') {
      const options = real(el);
      let hits = options.filter((option) => want.test(oneLine(option.textContent)));
      if (!hits.length && want.also) hits = options.filter((option) => want.also(oneLine(option.textContent)));
      if (hits.length !== 1) return false;
      put(el, hits[0].value);
      return el.value === hits[0].value;
    }
    const shape = want.when && want.own && (el.placeholder || '').replace(/\s/g, '');
    if (shape && DAY.test(shape)) want.text = shape.replace(/y+/i, want.when.year).replace(/m+/i, String(want.when.month).padStart(2, '0')).replace(/d+/i, String(want.when.day).padStart(2, '0'));
    if (!want.text || (el.maxLength > 0 && want.text.length > el.maxLength)) return false;
    if (el.type === 'number' && !/^\d+$/.test(want.text)) return false;
    put(el, want.text);
    await site.afterText?.(el, key, want, tools);
    send(el, 'blur', 'focusout');
    return check(item, want, key);
  }
  // which boxes of a "tick all that apply" are theirs. Every one of their answers has to stand there exactly once, or nothing is ticked
  function ticksOf(item, want) {
    if (!boxes(item) || want.tick !== undefined) return null;
    if (want.many) return want.many;
    if (!want.topic && !want.own) return null;
    const theirs = want.values?.length ? want.values.map((value) => (option) => same(option, value)) : [want.test], texts = item.all.map(choiceText);
    return theirs.every((test) => texts.filter((text) => test(text)).length === 1) ? (option) => theirs.some((test) => test(option)) : null;
  }
  function check(item, want, key) {
    if (want.tick !== undefined) return item.all?.[0]?.checked === want.tick;
    const ticks = ticksOf(item, want);
    if (ticks) return item.all.every((each) => each.checked === ticks(choiceText(each)));
    const now = valueNow(item);
    if (!now) return false;
    if (item.shown) return now === item.shown;
    if (want.all) return item.many ? want.all(now) : want.test(now);
    return key === 'phone' ? digits(now) === digits(want.text) : want.test(now) || !!want.also?.(now);
  }

  // A criminal record and health: on a system that says `stops`, only what they answer on the check screen while they look at this very question. Nothing saved before
  const THEIRS = /convict|criminal|\bfelon|misdemeanor|\barrest|\bcrimes?\b|pending charges|charges pending|probation|\bparole|vaccin|covid|immuniz|\bmedical (condition|history|problem|issue|exam|restriction)|\bhealth (condition|history|problem|issue|status)|accommodat|essential (job )?functions|physical(ly)? (limit|unable|restrict|condition)/i;
  const onlyThem = (item) => !!site.stops && (THEIRS.test(item.ask) || THEIRS.test(item.section || ''));
  // "Right away" is no day: it never goes into a box that wants MM/DD/YYYY
  const inWordsOnly = (item, want) => !!want?.test && !want.when && item.kind === 'text' && isDay(item) && !dayOf(want.text);
  const MOST_CHOICES = 300;
  const tools = { until, wait, press, tap, touch, put, write, send, seen, oneLine, norm, same, decide, valueOf, degree: (kind, option) => !!DEGREES[kind]?.test(norm(option).replace(/-/g, ' ')) };
  let last = null;   // what was filled in on the page showing now, for the look before it is left

  // answers: applyAnswers.maker(...), or only a list [{ ask, answer }]. saved: what else they confirmed (address, licenses, languages, the week)
  async function run(input) {
    const { resume, letter, halted = () => false } = input;   // halted(): the person pressed Stop or took over. Then not one more field is touched, and their own send is not held up
    let { form, me } = input;
    const saved = { ...Object.fromEntries(['street', 'zip'].filter((name) => me?.[name]).map((name) => [name, me[name]])), ...input.saved };   // the address is the profile's, unless it was confirmed again
    tools.me = me;
    const answers = tools.match = typeof input.answers === 'function' ? input.answers : globalThis.applyAnswers ? applyAnswers.maker({ given: [...(input.answers || []), ...(saved.answers || [])] }) : () => null;
    const stop = (event) => { if (halted()) return; event.preventDefault(); event.stopImmediatePropagation(); };
    window.addEventListener('submit', stop, true);
    const report = { filled: [], left: [], plan: [] };
    try {
      if (site.run) { const own = await site.run({ ...input, saved }, tools); last = null; if (globalThis.applyFill.told && input.agreed?.length) await theirWords(own, form, input.agreed, me, halted); return own; }   // a system with steps and controls of its own
      let items = collect(form);
      // Files first: some forms read the resume themselves and write in the other fields
      for (const [key, file] of [['resumeFile', resume], ['letterFile', letter]]) {
        const slots = items.filter((item) => decide(item).key === key);
        if (halted() || !file || slots.length !== 1 || theirs.has(slots[0].el) || slots[0].el.files?.length) continue;
        const [slot] = slots;
        const accept = (slot.el.accept || '').toLowerCase();
        if (accept && !accept.split(',').some((part) => file.name.toLowerCase().endsWith(part.trim()) || part.trim() === file.type)) continue;
        const area = slot.el.closest('[role="group"],.application-question,.field-wrapper') || slot.el.parentElement;
        attach(slot.el, file);
        let up = false;   // the system's own file saw it arrive
        const holds = () => {
          if (up && (formOf() || form).textContent.includes(file.name)) return true;
          if (!slot.el.isConnected) { const now = collect(formOf() || form).find((each) => each.kind === 'file' && each.ask === slot.ask); if (now) { const near = now.el.closest('[role="group"],.application-question,.field-wrapper') || now.el.parentElement; return oneLine(valueNow(now)) === file.name || near.textContent.includes(file.name); } }   // the page drew this part anew
          const shown = site.value?.(slot); return shown === undefined ? (slot.el.isConnected && slot.el.files?.[0]?.name === file.name) || area.textContent.includes(file.name) : oneLine(shown) === file.name;
        };
        await until(holds, 3000);
        const took = await site.afterAttach?.(area, tools);
        up = took === true;
        if (took === false || !holds()) report.left.push({ label: slot.label, why: '', open: false, required: slot.required, el: area, item: { ...slot, all: [] }, file: true });   // the page did not take it
        else report.filled.push({ key, label: slot.label, value: file.name, el: area, check: holds });
      }
      const done = new Set([...report.filled.map((each) => each.key), ...report.left.map((each) => decide(each.item).key)]);
      if (site.tiles) { const more = await site.tiles({ form, me, tools, agreed: input.agreed || [], saved, files: [resume?.name, letter?.name] }).catch(() => ({ filled: [], left: [] })); report.filled.push(...more.filled); report.left.push(...more.left); }   // jobs and schools that are saved one by one

      const plan = [], failed = [], met = new Set(), used = new Set();   // used: a second "Phone" further down is usually someone else's
      const again = (item) => { form = formOf() || form; const hits = collect(form).filter((each) => nameOf(each) === nameOf(item)); if (hits.length === 1) Object.assign(item, hits[0]); };   // the page drew its fields anew
      for (let round = 0; round < 5; round++) {   // an answer can bring up another question
        form = formOf() || form;
        items = collect(form);
        const fresh = items.filter((item) => !met.has(item.el) && !met.has(nameOf(item, true)));
        if (!fresh.length) break;
        for (const item of fresh) {
          if (halted()) return report;
          met.add(item.el);
          if (nameOf(item, true)) met.add(nameOf(item, true));
          if (!item.el.isConnected) again(item);
          const what = item.trap ? {} : decide(item);
          if (/^(first|last|full|email|emailAgain|phone|city|cityLine|state|zip|street|wholeAddress|cityStateZip|preferred|companyNow|titleNow)$/.test(what.key || '')) { if (used.has(what.key) && !mine(item, what.key)) delete what.key; else used.add(what.key); }
          item.never = what.never;
          if (item.kind === 'file' && done.has(what.key)) continue;
          const kept = item.kind === 'file' && !theirs.has(item.el) && [['resumeFile', resume], ['letterFile', letter]].find(([, file]) => file && valueNow(item) === file.name);   // our own file, from a moment ago: the page only shows its name now
          if (kept) { if (!report.filled.some((each) => each.key === kept[0])) report.filled.push({ key: kept[0], label: item.label, value: kept[1].name, el: item.el, check: () => !item.el.isConnected || valueNow(item) === kept[1].name }); continue; }
          if (item.type === 'history' && site.history) continue;   // comes last, below
          const more = item.kind === 'file' || item.trap || item.aimed ? undefined : globalThis.applyMore?.want(item, what, { me, saved, site });
          let want = more !== undefined ? more : what.key && item.kind !== 'file' ? valueOf(what.key, what.number || 0, me, item) : null, key = what.key || 'more';
          // what the person answered themselves. For this very job it beats the resume, unless both say the same
          if (answers.any && !want && /^(select|choice|pick|own)$/.test(item.kind) && !item.trap && (!what.never?.match(/signature|consent/i) || /\btext|\bsms\b/i.test(item.ask) && !/signature|\bsign\b/i.test(item.ask))) item.options = await choicesOf(item);   // "may we text you" is a setting of theirs. answers.js still says if this wording may be answered from it
          const said = item.trap ? null : agreedOn(item, input.agreed) || (item.aimed || onlyThem(item) ? null : answers(item, items));
          if (said && !(want?.test && (!said.own || (what.key === 'phone' ? digits(want.text) === digits(said.text) : want.test(said.text))))) {
            want = said;
            if (what.key === 'email') tools.me = me = { ...me, email: said.text };   // "repeat your email" further down
            if (!/^(email|phone)$/.test(what.key || '')) key = 'answer';
          }
          if (inWordsOnly(item, want)) want = null;
          // want.clear(now): the page's own reader wrote something that is known to be wrong. It goes, also when we have nothing better
          const undo = async () => {
            if (!want?.clear || theirs.has(item.el) || !valueNow(item) || !want.clear(valueNow(item))) return;
            if (want.off) await site.fill?.(item, want, '', tools); else if (/^(text|long)$/.test(item.kind)) put(item.el, '');
          };
          if (want && !want.test) { await undo(); want = null; }
          const now = valueNow(item);
          if (want && !theirs.has(item.el) && !((now || want.tick === false) && check(item, want, key))) {
            let good = await fillOne(item, want, key, me).catch(() => false);
            if (!item.el.isConnected) { again(item); good = item.el.isConnected && (check(item, want, key) || await fillOne(item, want, key, me).catch(() => false)); }
            if (good) { plan.push({ item, want, key }); continue; }
            await undo();
            if (/^(text|long)$/.test(item.kind) && !theirs.has(item.el) && valueNow(item) === want.text) put(item.el, '');
            failed.push({ item, want, key });
          } else if (want && (now || want.tick === false)) { plan.push({ item, want, key }); continue; }
          report.left.push({ label: item.label, why: what.never || '', open: !!what.open, required: item.required, el: item.el, item, byPage: !!valueNow(item) && !theirs.has(item.el) });
        }
        await wait(150);
      }
      // once more for what did not hold: a list of states can wait for the country below it, and a first press can get lost
      for (const { item, want, key } of failed) {
        if (!item.el.isConnected) again(item);
        if (!item.el.isConnected || theirs.has(item.el) || !(check(item, want, key) || await fillOne(item, want, key, me).catch(() => false))) continue;
        plan.push({ item, want, key });
        const at = report.left.findIndex((each) => each.item === item);
        if (at >= 0) report.left.splice(at, 1);
      }
      if (site.history) { const more = await site.history({ form, me, tools, saved }).catch(() => ({ filled: [], left: items.filter((each) => each.type === 'history').map((each) => ({ label: each.label, required: each.required, el: each.el })) })); report.filled.push(...more.filled); report.left.push(...more.left.map((each) => ({ why: '', open: false, item: { el: each.el, kind: 'own', type: 'history' }, ...each }))); }
      // read it all back once the page has settled: a field that did not keep its value is the person's
      if (halted()) return report;
      await quiet(formOf() || form);
      report.plan = plan;
      if (halted()) return report;
      last = { form, me, plan, report, halted };
      await look();
    } finally {
      window.removeEventListener('submit', stop, true);
    }
    return report;
  }
  // On a system that fills in its own way: what the person answered to exactly these questions, put in after it
  async function theirWords(report, form, agreed, me, halted) {
    const met = new Set();
    for (let round = 0; round < 4; round++) {   // an answer can bring up another question
      const fresh = collect(formOf() || form).filter((item) => !met.has(item.name + '|' + item.label) && agreedOn(item, agreed));
      if (!fresh.length) return;
      for (const item of fresh) {
        if (halted()) return;
        met.add(item.name + '|' + item.label);
        if (item.options === undefined && item.kind === 'own' && !valueNow(item)) item.options = [];
        const want = agreedOn(item, agreed);
        if (!(valueNow(item) && check(item, want, 'answer')) && !await fillOne(item, want, 'answer', me).catch(() => false)) continue;
        const now = collect(formOf() || form).find((each) => each.name === item.name && each.label === item.label) || item;
        report.left = report.left.filter((each) => !same(each.label, item.label));
        report.filled = [...report.filled.filter((each) => !same(each.label, item.label)), { key: 'answer', label: now.label, value: valueNow(now), el: now.el }];
      }
      await wait(300);
    }
  }
  // the same question after the page drew itself anew. A number the page hands out by itself, such as "element_12", is no name
  const nameOf = (item, strict) => {
    const name = /element[-_]?\d+$|^:r|^\d+$/.test(item.name) ? '' : item.name;
    return strict ? (name ? name + '|' + item.ask : '') : name + '|' + item.ask;
  };
  // nothing on the page changes for a moment, or five seconds are over
  async function quiet(form) {
    const all = () => collect(form).map(valueNow).join('\n');
    for (let before = all(), calm = 0, i = 0; calm < 2 && i < 12; i++) { await wait(400); const now = all(); calm = now === before ? calm + 1 : 0; before = now; }
  }
  // Compares every field with what belongs in it, puts right what the page changed, and moves what does not hold to the person's list.
  // Runs after filling, and again right before the page is left. Returns the questions that did not hold.
  async function look() {
    if (!last || last.halted()) return [];
    const { me, plan, report } = last, lost = [], form = last.form = formOf() || last.form;
    // The page drew its fields anew: our answers find their question again by its name and words. An open question only needs the same words, but never
    // takes a field that has an owner, so two questions with the same words both stay on the list
    const refind = () => {
      const gone = (each) => !(each.item || each).el.isConnected || !each.item && !each.el.isConnected;
      if (![...plan, ...report.left].some(gone)) return;
      const now = collect(formOf() || form);
      for (const each of plan) if (gone(each)) { const hits = now.filter((item) => nameOf(item) === nameOf(each.item)); if (hits.length === 1) each.item = Object.assign(hits[0], each.item.shown ? { shown: each.item.shown } : {}); }
      const taken = new Set([...plan, ...report.left].filter((each) => !gone(each)).map((each) => (each.item || each).el));
      for (const each of report.left) if (gone(each)) { const past = each.item?.type === 'history', hit = now.find((item) => (same(item.label, each.label) || past && !!item.label && norm(each.label).startsWith(norm(item.label) + ' ')) && (past || !taken.has(item.el))); if (hit) { taken.add(hit.el); Object.assign(each, { el: hit.el, item: past ? { ...hit, type: 'history' } : hit }); } }
    };
    refind();
    const holds = ({ item, want, key }) => item.el.isConnected && check(item, want, key);
    // twice: putting one answer right can make the page draw another one anew (the country, then the state)
    for (let turn = 0; turn < 2; turn++) {
      const wrong = plan.filter((each) => !holds(each) && !theirs.has(each.item.el));
      if (!wrong.length) break;
      for (const each of wrong) if (each.item.el.isConnected) await fillOne(each.item, each.want, each.key, me).catch(() => false);
      await wait(500);
      refind();
    }
    for (const row of [...report.filled]) {
      if (!row.plan && !row.check || (row.plan ? holds(row.plan) : row.check())) continue;
      report.filled.splice(report.filled.indexOf(row), 1);
      lost.push(row.label);
      if (!row.plan) report.left.push({ label: row.label, why: '', open: false, required: true, el: row.el, item: { el: row.el, kind: 'own', type: 'history' } });
    }
    for (const each of plan) {
      const { item, key } = each, row = report.filled.find((one) => one.plan === each), open = report.left.find((one) => one.plan === each);
      if (holds(each)) {
        if (!row) report.filled.push({ key, label: item.label, value: valueNow(item), el: item.el, plan: each });
        if (open) report.left.splice(report.left.indexOf(open), 1);
      } else if (!open && item.el.isConnected) report.left.push({ label: item.label, why: '', open: false, required: item.required, el: item.el, item, plan: each });
    }
    refind();
    // a required question may only leave the list when the page really took it away, not while it is drawing
    for (let i = 0; i < 6 && report.left.some((each) => each.required && each.item?.el && !each.item.el.isConnected); i++) { await wait(200); refind(); }
    report.left = report.left.filter((each) => !each.item?.el || each.item.el.isConnected || each.item.type === 'history');   // rows the page has taken away
    report.left = report.left.filter((each) => !(each.item?.el?.disabled && !each.byPage && /^(text|long|select|pick)$/.test(each.item.kind) && !valueNow(each.item)));   // or switched off: no end date once "I still work here" is ticked
    return lost;
  }

  // ---- a promise, for a page where the person reads it away from the form ----
  // All of its words: the box itself, what stands above it up to the field before, and where its links lead. null: we can't show it in full
  const isPromise = (item) => item.kind !== 'file' && (item.pledge || item.kind === 'choice' && item.all.length === 1 && item.all[0].type === 'checkbox' || /signature/i.test(item.never || ''));
  function promiseOf(item) {
    const own = new Set(item.all || [item.el]), [box] = space(item.el, own), parts = [box];
    for (let at = box.previousElementSibling; at && parts.length < 12; at = at.previousElementSibling) {
      if (at.matches(CONTROLS + ',button') || at.querySelector(CONTROLS + ',button')) break;
      parts.unshift(at);
      if (/^H[1-6]$/.test(at.tagName)) break;
    }
    const say = (el) => { let words = el.innerText || ''; for (const list of el.querySelectorAll('select')) words = words.replace(list.innerText, ' '); return words; };
    const lines = parts.flatMap((el) => say(el).split('\n')).map(oneLine).filter(Boolean), text = lines.join('\n').replace(/\s*[*\u2731]\s*$/, '') || item.label;
    const links = parts.flatMap((el) => [...(el.matches('a[href]') ? [el] : []), ...el.querySelectorAll('a[href]')]).filter((a) => /^https?:/.test(a.href)).map((a) => ({ text: oneLine(a.textContent).slice(0, 200) || a.href, url: a.href })).slice(0, 12);
    if (!text || text.length > 12000) return null;
    const kind = item.kind === 'choice' && item.all.length === 1 && item.all[0].type === 'checkbox' ? 'tick' : /^(text|long)$/.test(item.kind) ? 'sign' : 'choice';
    return { text, links, kind };
  }
  // agreed: what the person ticked, chose or signed there, word for word. One changed word and it is asked again
  // kind "own": their answer to exactly this question, given on the check screen while they looked at it. It counts for any question, also one that always stops
  const boxes = (item) => item.kind === 'choice' && item.all[0].type === 'checkbox' && item.all.length > 1 && !pair(item);   // tick all that apply
  const ownAnswer = (item, agreed) => {
    const hit = agreed.find((each) => each.kind === 'own' && each.ask === item.label);
    if (!hit) return null;
    const values = [].concat(hit.said), has = (option) => values.some((value) => norm(value) === norm(option)), when = !hit.many && isDay(item) && dayOf(values[0]);
    if (when) { const iso = [when.year, when.month, when.day].map((each) => String(each).padStart(2, '0')).join('-'), sameDay = (now) => { const at = dayOf(now); return !!at && at.year === when.year && at.month === when.month && (at.day === when.day || !at.day); }; return { text: iso, values: [iso], when, own: true, test: sameDay }; }
    if (!hit.many && isSearch(item)) return { text: values[0], values, own: true, search: true, ...sameWords(values[0]) };
    return { text: hit.many ? values.join(', ') : values[0], values, own: true, test: (option) => norm(option) === norm(values[0]), ...(hit.many ? { many: has, all: (now) => values.map(oneLine).sort((a, b) => b.length - a.length).reduce((rest, value) => rest.includes(value) ? rest.replace(value, '') : rest + '?', oneLine(now)).replace(/[\s,|;]/g, '') === '' } : {}) };
  };
  const ownDay = (item, said) => {
    const want = ownAnswer(item, [{ kind: 'own', ask: item.label, said }]), at = dayOf(said);
    return want.when || !at ? want : { ...want, text: [at.month, at.day, at.year].map((each) => String(each).padStart(2, '0')).join('/'), test: (now) => { const is = dayOf(now); return !!is && is.year === at.year && is.month === at.month && is.day === at.day; } };
  };
  // a list that only shows something once a place or a school is typed. They type it, and it counts when exactly one row says the same
  const isSearch = (item) => /^(pick|own)$/.test(item.kind) && !item.options?.length && !item.type?.match(/history|tick|many/) && /\b(city|town|location|state|province|county|country|zip|address|school|college|university|employer|company|where (do|are) you)\b/i.test(item.ask);
  const sameWords = (typed) => {
    const states = globalThis.applyPerson?.STATES || {}, parts = (value) => oneLine(value).split(/\s*,\s*/).map((part) => norm(states[part.toUpperCase()] || part).replace(/^(usa?|united states of america)$/, 'united states')), [first, ...rest] = parts(typed);
    const fits = (option, more) => { const [head, ...others] = parts(option); return !!first && head === first && (!others.length || more.every((part) => others.includes(part))); };
    const home = tools.me?.state && !rest.length ? [norm(states[tools.me.state] || tools.me.state)] : rest;   // "Pierce" alone: the one in their own state first, then the only one there is
    return { test: (option) => fits(option, home), also: (option) => fits(option, rest) };
  };
  const agreedOn = (item, agreed) => { if (!agreed?.length || item.trap || item.kind === 'file') return null; const own = ownAnswer(item, agreed); if (own || !isPromise(item)) return own; const now = promiseOf(item), hit = now && agreed.find((each) => each.text === now.text && each.ask === item.label && each.kind === now.kind); return hit ? hit.kind === 'tick' ? { text: 'Yes', tick: true, test: () => true } : { text: hit.said, own: true, test: (option) => norm(option) === norm(hit.said) } : null; };

  // Reads what would stay open after everything we know, and changes nothing. A list is opened to see its choices, and closed again.
  // asks: questions the person can answer beforehand. stops: what only the person can do on the page itself: sign, agree, a file we don't have
  // what the page put there, as the list itself writes it: the box shows "Pierce", the list says "Pierce, WA"
  const standing = (item) => { const now = valueNow(item), rows = item.options || [], like = rows.includes(now) ? [] : rows.filter((row) => norm(row.split(',')[0]) === norm(now)); return like.length === 1 ? like[0] : now; };
  // kept: the fields the page filled in itself. With "promises" the person sees those, and every promise in full, instead of a stop
  async function survey({ form, me, answers, letter, promises, kept = new Set(), left = new Set(), agreed }) {
    tools.me = me;
    const items = collect(form), asks = [], stops = [], agrees = [], used = new Set(), why = {};   // why: what kind of thing stops it, for our own counts
    const stop = (item, reason) => { stops.push(item.label); why[item.label] = `${reason}, ${item.kind}${item.type ? ' ' + item.type : ''}`; };
    for (const item of items) {
      if (item.trap) { if (item.required && !valueNow(item)) stops.push(item.label || 'A field nobody can see'); continue; }
      const what = decide(item), mayKnow = (...at) => { const want = item.aimed || onlyThem(item) ? null : answers(...at); return inWordsOnly(item, want) ? null : want; };
      if (used.has(what.key) && !mine(item, what.key) && /^(first|last|full|email|emailAgain|phone|city|cityLine|state|zip|street|wholeAddress|cityStateZip|preferred|companyNow|titleNow)$/.test(what.key)) delete what.key; else if (what.key) used.add(what.key);
      const tried = promises && left.has(item.el);   // we had an answer, and the page did not take it. Then the person gives one, once
      if (promises && agreedOn(item, agreed)) { if (tried) stop(item, 'their answer did not hold'); continue; }
      const byPage = promises && kept.has(item.el);
      if (promises && !tried && !byPage && valueNow(item)) continue;   // filled in and it holds
      if (!byPage && !item.required && !(item.pledge && (promises || !/^(text|long)$/.test(item.kind)))) continue;
      if (item.kind === 'file') { if (!(what.key === 'resumeFile' || what.key === 'letterFile' && letter)) stop(item, 'file'); continue; }
      if (promises && item.kind === 'long' && (item.pledge || /consent/i.test(what.never || '')) && item.label.length <= 6000 && !/signature/i.test(item.label) && !(item.label.length < 60 && /\bdate\b/i.test(item.label))) { asks.push({ ask: item.label, kind: 'text', options: [], max: item.el.maxLength > 0 ? item.el.maxLength : 0 }); continue; }   // a statement with an empty box: what stands there are their own words
      if (item.pledge || /signature|consent/i.test(what.never || '') && !/\btext|\bsms\b/i.test(item.ask) || item.kind === 'choice' && item.all.every((el) => el.type === 'checkbox') && item.all.length === 1) {
        const said = item.pledge ? null : mayKnow(item, false);
        if (said?.tick === undefined && promises) {
          const all = promiseOf(item), options = all?.kind === 'choice' ? await choicesOf(item) : [];
          if (!all || all.kind === 'choice' && (!options.length || options.length > 60 || item.many) || all.kind === 'sign' && /\bdate\b/i.test(item.label) || items.some((other) => other !== item && other.label === item.label && isPromise(other) && promiseOf(other)?.text === all.text)) stop(item, 'agreement we cannot show in full');
          else agrees.push({ ask: item.label, options, ...all });
          continue;
        }
        if (said?.tick === undefined) { stop(item, 'agreement'); continue; }
      }
      const list = /^(pick|select|choice|own)$/.test(item.kind) || !!promises && !!site.listed?.(item), twice = items.some((other) => other !== item && other.kind !== 'file' && (api.told ? same(other.label, item.label) : same(other.ask, item.ask)));
      if (list) item.options = await choicesOf(item);
      if (byPage && list && !item.options.length) item.options = [valueNow(item)];   // we can't open it, but they can say if it is right
      const fits = (want) => !!want && (want.tick !== undefined || !list || !item.options.length || item.options.filter((option) => want.test?.(option)).length === 1 || item.options.filter((option) => want.also?.(option)).length === 1);
      if (!tried && what.key && fits(valueOf(what.key, what.number || 0, me, item))) continue;
      item.never = what.never;
      if (!tried && fits(mayKnow(item, twice))) continue;
      if (promises && !twice && item.options?.length && (boxes(item) || item.many)) { asks.push({ ask: item.label, note: item.note || '', kind: 'many', options: item.options, max: 0 }); continue; }
      const day = promises && isDay(item) && (!list || !item.options.length);
      const search = list && !day && !twice && promises && isSearch(item);
      if (twice || list && !item.options.length && !search && !day || item.kind === 'choice' && item.all[0].type === 'checkbox' && !pair(item)) { stop(item, twice ? 'same question twice' : !item.options?.length ? 'choices not readable' : 'tick boxes'); continue; }   // one answer would not be enough, or we can't see the choices
      const plain = list ? item.options.map(norm).sort().join() : '';
      const shown = promises && !byPage && !day && !search ? globalThis.applyAnswers?.onPaper(item, me, list) : '';
      asks.push({ ask: item.label, note: item.note || '', kind: day ? 'date' : search ? 'text' : plain === 'no,yes' ? 'yesno' : list ? 'choice' : item.kind === 'long' ? 'long' : 'text', options: list ? item.options : [], max: item.el.maxLength > 0 ? item.el.maxLength : 0, ...(byPage ? { now: standing(item) } : shown ? { paper: shown } : {}) });
    }
    for (const label of unread(form, items)) stop({ label, kind: 'unread' }, 'control we do not read');
    return { asks: promises && globalThis.applyAnswers ? applyAnswers.inOrder(asks, answers.company) : asks, agrees, stops: stops.filter(Boolean), why };
  }

  const formOf = () => site.step ? site.form?.() || null : site.form?.() || [...document.querySelectorAll('form')].filter((form) => form.querySelector('input[type="file"]') && form.querySelectorAll('input,textarea').length >= 4)
    .sort((a, b) => b.querySelectorAll('input,select,textarea').length - a.querySelectorAll('input,select,textarea').length)[0] || null;
  const api = { run, survey, look, collect, unread, trapsOf, decide, formOf, valueNow, norm, write: put, site, choicesOf, fillOne, dayOf, isDay, ownDay };
  return api;
})();
