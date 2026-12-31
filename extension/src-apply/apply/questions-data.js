// What the person answers once in their settings, and the plain lists the matcher in questions.js reads. No logic here.
// Every setting can also hold 'ask' (ask me every time) and, where `decline` is true, 'decline' (prefer not to say). Missing means 'ask'.
globalThis.applyQuestionData = (() => {
  // Most useful first, measured with tests/apply/questions/coverage.cjs on 2,810 real forms. Those forms are mostly office and tech jobs: for a
  // warehouse, shop or nursing job, ask crime, background, drugtest, driver, transport, lift, shifts, hours and certs in the first ten.
  const SETTINGS = [
    { id: 'gender', ask: 'Your gender', options: { man: 'Man', woman: 'Woman', nonbinary: 'Non-binary' }, decline: true },
    { id: 'race', ask: 'Your race or ethnicity', many: true, options: { white: 'White', black: 'Black or African American', hispanic: 'Hispanic or Latino', asian: 'Asian', native: 'American Indian or Alaska Native', pacific: 'Native Hawaiian or Pacific Islander', mena: 'Middle Eastern or North African' }, decline: true },
    { id: 'veteran', ask: 'Have you served in the US military?', options: { never: 'No', protected: 'Yes, and I am a protected veteran', other: 'Yes, but I am not a protected veteran' }, decline: true },
    { id: 'sponsor', ask: 'Will you need a company to sponsor you, now or later?', options: { never: 'No, not now and not later', later: 'Not now, but later', now: 'Yes, now' } },
    { id: 'workUS', ask: 'Are you allowed to work in the US now?', options: { yes: 'Yes', no: 'No' } },
    { id: 'anyEmployer', ask: 'For any employer, or only for your present one?', options: { any: 'For any employer', one: 'Only for my present employer' } },
    { id: 'pay', ask: 'What pay do you want?', pay: true, hint: 'An amount, per hour or per year, in US dollars' },
    { id: 'disability', ask: 'Do you have a disability, or have you had one?', options: { yes: 'Yes', no: 'No' }, decline: true },
    { id: 'age', ask: 'How old are you?', options: { under18: 'Under 18', '18to20': '18 to 20', '21plus': '21 or older' } },
    { id: 'orientation', ask: 'Your sexual orientation', options: { straight: 'Straight', gay: 'Gay or lesbian', bisexual: 'Bisexual' }, decline: true },
    { id: 'site', ask: 'Where will you work?', many: true, options: { onsite: 'At the workplace', hybrid: 'Part at home, part at the workplace', remote: 'At home' } },
    { id: 'pronouns', ask: 'Your pronouns', options: { he: 'He/him', she: 'She/her', they: 'They/them' }, decline: true },
    { id: 'trans', ask: 'Are you transgender?', options: { yes: 'Yes', no: 'No' }, decline: true },
    { id: 'noncompete', ask: 'Are you bound by a non-compete or similar agreement?', options: { none: 'No', has: 'Yes' } },
    { id: 'status', ask: 'Your status in the US', options: { citizen: 'US citizen', resident: 'Green card holder', refugee: 'Refugee or asylee', other: 'None of these' } },
    { id: 'start', ask: 'How soon can you start?', options: { 0: 'Right away', 7: 'In 1 week', 14: 'In 2 weeks', 30: 'In 30 days', 60: 'In 60 days' } },
    { id: 'sms', ask: 'May a company text you about your application?', options: { yes: 'Yes', no: 'No' } },
    { id: 'clearance', ask: 'Your active US security clearance', options: { none: 'None, and I never had one', confidential: 'Confidential', secret: 'Secret', topsecret: 'Top Secret' } },
    { id: 'relocate', ask: 'Would you move for a job, anywhere in the US?', options: { yes: 'Yes', no: 'No' } },
    { id: 'education', ask: 'The highest school or degree you finished', options: { none: 'No diploma yet', highschool: 'High school or GED', associate: 'Associate degree', bachelor: "Bachelor's degree", master: "Master's degree", doctorate: 'Doctorate' } },
    { id: 'languages', ask: 'All languages you speak', languages: true, options: { native: 'Native', fluent: 'Fluent', intermediate: 'Some', basic: 'A little' } },
    { id: 'certs', ask: 'All your valid work licenses and certificates', certs: true, hint: 'All of them, with the state. We answer No for the ones you leave out' },
    { id: 'shifts', ask: 'When can you work?', many: true, options: { days: 'Days', evenings: 'Evenings', nights: 'Nights', weekends: 'Weekends', holidays: 'Holidays', overtime: 'Overtime' } },
    { id: 'contactBoss', ask: 'May they contact the company you work for now?', options: { yes: 'Yes', no: 'No' } },
    { id: 'driver', ask: "Do you have a valid driver's license?", options: { no: 'No', yes: 'Yes', clean: 'Yes, with no tickets, accidents or suspensions in the last 5 years' } },
    { id: 'hours', ask: 'Full-time or part-time?', options: { full: 'Full-time', part: 'Part-time', either: 'Either' } },
    { id: 'transport', ask: 'Do you have a reliable way to get to work?', options: { no: 'No', other: 'Yes', car: 'Yes, my own insured car' } },
    { id: 'travel', ask: 'How much of your time can you travel for work?', options: { 0: 'None', 10: 'Up to 10%', 25: 'Up to 25%', 50: 'Up to 50%', 75: 'Up to 75%', 100: 'All of it' } },
    { id: 'background', ask: 'Is a background check fine with you?', options: { yes: 'Yes', no: 'No' } },
    { id: 'employed', ask: 'Do you have a job now?', options: { yes: 'Yes', no: 'No' } },
    { id: 'crime', ask: 'Were you ever convicted of a crime, or is a case open against you?', options: { none: 'No, never', has: 'Yes. I answer each question about it myself' } },
    { id: 'lift', ask: 'How much can you lift, in pounds?', options: { 0: 'I should not lift', 25: '25', 50: '50', 75: '75', 100: '100' } },
    { id: 'drugtest', ask: 'Is a drug test fine with you?', options: { yes: 'Yes', no: 'No' } },
    { id: 'skills', ask: 'Your skills, with years for each', years: true },
    { id: 'stand', ask: 'Can you stand and walk for a whole shift?', options: { yes: 'Yes', no: 'No' } },
    { id: 'leaving', ask: 'Why did you leave each job?', perJob: true, hint: 'In your own words, one line for each job. Leave out the one you still have' },   // [{ company, title, reason }]
    { id: 'neverApply', ask: 'Companies we never apply to', names: true, hint: 'For example the one you work for now. We stop before we open their page' }   // ["Harbor Co"]
  ];
  // Asked per company when the application starts, because the true answer changes with each one. Kept with that application, never as a standing answer.
  const PER_COMPANY = [
    { id: 'heard', ask: 'Where did you find this job?', text: true, hint: 'We fill in the site it was saved from' },
    { id: 'worked', ask: 'Did you ever work for this company, its sister companies, or there through an agency?', options: { never: 'No', before: 'Yes, before, for the company itself', now: 'Yes, now', other: 'Only at a sister company or through an agency' } },
    { id: 'applied', ask: 'Did you apply or interview there before?', options: { yes: 'Yes', no: 'No' } },
    { id: 'relatives', ask: 'Does a relative or a friend of yours work there?', options: { no: 'No', relative: 'Yes, a relative', friend: 'Yes, a friend' } },
    { id: 'referral', ask: 'Did someone who works there refer you?', options: { no: 'No', yes: 'Yes. I give the name myself' } }
  ];

  // Credentials we can name for sure. One that is not here is left for the person, never answered with No.
  const CERTS = {
    rn: /\b(registered nurses?|rns?)\b/g, lpn: /\b(licensed practical nurses?|lpns?|lvns?|licensed vocational nurses?)\b/g, cna: /\b(certified nurs(?:e|ing) (?:assistant|aide)s?|cnas?)\b/g,
    np: /\b(nurse practitioners?|fnps?|nps?|aprns?|apns?|pmhnps?)\b/g, pa: /\b(physician assistants?|pa-c)\b/g, ma: /\b((?:certified |registered )?medical assistants?|ccma|rma|cma)\b/g, hha: /\b(home health aides?|hha)\b/g,
    bls: /\b(basic life support|bls)\b/g, cpr: /\bcpr\b/g, acls: /\b(advanced cardiac life support|acls)\b/g, pals: /\b(pediatric advanced life support|pals)\b/g, emt: /\b(emts?|emergency medical technicians?|paramedics?)\b/g,
    pharmtech: /\b((?:certified )?pharmacy technicians?|cpht)\b/g, pharmacist: /\bpharmacists?\b/g, phleb: /\b(phlebotom(?:y|ist)|cpt)\b/g, md: /\b(licen[sc]e to practice medicine|medical licen[sc]e)\b/g,
    lcsw: /\b(licensed clinical social workers?|lcsw)\b/g, lmft: /\blmft\b/g, lsw: /\blsw\b/g, bcba: /\b(board certified behavior analysts?|bcbas?)\b/g, rbt: /\b(registered behavior technicians?|rbts?)\b/g,
    forklift: /\bforklift(?: operators?'?s?)?\b/g, cdla: /\b(class a cdl|cdl class a|cdl-a|cdl a|class a commercial driver'?s licen[sc]e)\b/g, cdlb: /\b(class b cdl|cdl class b|cdl-b|cdl b|class b commercial driver'?s licen[sc]e)\b/g, cdl: /\b(cdl|commercial driver'?s licen[sc]e)\b/g,
    osha10: /\bosha[- ]?10\b/g, osha30: /\bosha[- ]?30\b/g, servsafe: /\bservsafe\b/g, foodhandler: /\bfood handler'?s?\b/g, guard: /\bguard card\b/g, cpa: /\b(cpas?|certified public accountants?)\b/g, pmp: /\bpmp\b/g, cissp: /\bcissp\b/g, series: /\b(?:finra )?series \d+\b/g, board: /\bboard[- ]certifi(?:ed|cations?)\b/g, realestate: /\breal estate\b/g
  };

  const LANGUAGES = 'english spanish french german italian portuguese dutch polish russian ukrainian arabic hindi urdu mandarin cantonese chinese japanese korean vietnamese tagalog swedish danish norwegian finnish czech greek turkish hebrew swahili romanian hungarian croatian bulgarian thai indonesian'.split(' ');

  // Whole Spanish questions, each with the English question that asks exactly the same. Accents and the opening mark are already gone.
  const YOU = '(?:usted )?', AUTH = '(?:legalmente )?(?:autorizado|autorizada|autorizado/a|autorizado\\(a\\)|autorizadx)(?: legalmente)?', USA = '(?:los )?(?:estados unidos|ee ?uu|eua|usa)(?: de america)?';
  const SPANISH = [
    [`(?:esta|estas|tiene|tienes) ${YOU}(?:actualmente )?(?:${AUTH}|autorizacion(?: legal)?|permiso(?: legal)?) para trabajar(?: legalmente)? en ${USA}(?: para cualquier empleador)?`, 'Are you legally authorized to work in the United States?'],
    [`(?:requiere|requieres|necesita|necesitas|requerira|requeriras|necesitara|necesitaras) ${YOU}(?:ahora o en el futuro |actualmente o en el futuro )?(?:el |un )?patrocinio(?: de (?:una )?visa| migratorio| laboral| de empleo)*(?: para trabajar(?: en ${USA})?)?(?: ahora o en el futuro| ahora ni en el futuro)?`, (text) => /futuro/.test(text) ? 'Will you now or in the future require visa sponsorship?' : 'Will you require visa sponsorship?'],
    [`(?:puede|puedes) ${YOU}trabajar(?: legalmente)? en ${USA} sin (?:necesidad de )?(?:necesitar |requerir )?patrocinio(?: de visa)?(?: ahora ni en el futuro| ahora o en el futuro)?`, (text) => /futuro/.test(text) ? 'Are you authorized to work in the United States without sponsorship now or in the future?' : 'Are you authorized to work in the United States without sponsorship?'],
    ['(?:tiene|tienes|es|eres) ' + YOU + '(?:al menos |por lo menos |mayor de |como minimo )(16|18|21) anos(?: de edad)?(?: o mas| cumplidos)?', (_, age) => `Are you at least ${age} years old?`],
    ['(?:tiene|tienes) ' + YOU + '(16|18|21) anos(?: de edad)? o mas', (_, age) => `Are you at least ${age} years old?`],
    ['(?:ha|has) sido ' + YOU + '(?:alguna vez )?(?:condenado|condenada|condenado/a|convicto|declarado culpable)(?: alguna vez)? (?:de|por) (?:un |algun )?(?:delito|crimen)(?: grave| menor)?', 'Have you ever been convicted of a crime?'],
    ['(?:tiene|tienes) ' + YOU + 'antecedentes penales', 'Do you have a criminal record?'],
    ['(?:tiene|tienes|cuenta con|posee) ' + YOU + '(?:una )?licencia de (?:conducir|manejar|conductor)(?: valida| vigente)?(?: y vigente)?', "Do you have a valid driver's license?"],
    ['(?:tiene|tienes|cuenta con|cuentas con) ' + YOU + '(?:un )?(?:medio de )?transporte (?:confiable|propio y confiable|fiable)(?: para (?:ir|llegar) al trabajo)?', 'Do you have reliable transportation?'],
    ['(?:puede|puedes) ' + YOU + '(?:levantar|cargar)(?: hasta)? (\\d+) (?:libras|lbs?)', (_, lb) => `Are you able to lift up to ${lb} pounds?`],
    ['(?:puede|puedes|esta disponible para|estas disponible para|esta dispuesto a|estas dispuesto a) ' + YOU + 'trabajar (?:los |durante los |en )?fines de semana', 'Are you able to work weekends?'],
    ['(?:puede|puedes|esta disponible para|estas disponible para|esta dispuesto a|estas dispuesto a) ' + YOU + 'trabajar (?:de noche|por la noche|en turnos? (?:de noche|nocturnos?)|turnos? nocturnos?)', 'Are you able to work nights?'],
    ['(?:ha|has) trabajado ' + YOU + '(?:antes |anteriormente |alguna vez )?(?:para|en|con) (?:@co|esta empresa|esta compania|nosotros|nuestra empresa)(?: antes| anteriormente| alguna vez)?', 'Have you ever worked for this company before?'],
    ['(?:tiene|tienes) ' + YOU + '(?:algun |a algun )?(?:familiar|familiares|parientes?)(?: que trabajen?| trabajando)? (?:en|para) (?:@co|esta empresa|esta compania|nuestra empresa)', 'Do you have any relatives who work for this company?'],
    ['(?:esta|estas) ' + YOU + '(?:dispuesto|dispuesta|dispuesto/a|dispuesto\\(a\\)) a (?:reubicarse|mudarse|reubicarte|mudarte)', 'Are you willing to relocate?'],
    ['(?:esta|estas) ' + YOU + '(?:dispuesto|dispuesta|dispuesto/a|dispuesto\\(a\\)) a (?:someterse a|someterte a|hacerse|hacerte|realizarse|tomar|pasar por) una prueba (?:de drogas|antidrogas|de deteccion de drogas)', 'Are you willing to take a drug test?'],
    ['(?:esta|estas) ' + YOU + '(?:dispuesto|dispuesta|dispuesto/a|dispuesto\\(a\\)|de acuerdo) (?:a someterse a|a someterte a|con) una (?:verificacion|revision|investigacion) de antecedentes', 'Are you willing to undergo a background check?'],
    ['como (?:se entero|te enteraste|supo|supiste|escucho|escuchaste) (?:de|sobre|acerca de) (?:este (?:trabajo|empleo|puesto)|esta (?:vacante|posicion|oferta|empresa)|nosotros|@co)', 'How did you hear about this job?'],
    ['cuando (?:puede|puedes|podria|podrias) (?:empezar|comenzar)(?: a trabajar)?', 'When can you start?'],
    ['cual es (?:su|tu) (?:expectativa|pretension|aspiracion) salarial(?: por hora)?', (text) => /por hora/.test(text) ? 'What is your desired hourly pay?' : 'What is your desired pay?'],
    ['(?:habla|hablas) ' + YOU + '(ingles|espanol|frances)(?: con fluidez| de manera fluida)?', (text, name) => 'Are you fluent in ' + { ingles: 'English', espanol: 'Spanish', frances: 'French' }[name] + '?'],
    ['(?:es|eres) ' + YOU + '(?:un |una )?(?:veterano|veterana|veterano/a)(?: de las fuerzas armadas)?(?: de ' + USA + ')?', 'Are you a veteran?'],
    ['(?:tiene|tienes) ' + YOU + '(?:una |alguna )?discapacidad', 'Do you have a disability?']
  ];
  // ---- the one-time setup screen: which settings it asks, in this order ----
  // asked: in how many of 100 real applications a required question is about it (255 US applications, 223 employers, December 2026, sorted by word patterns: plus or
  // minus a few). prefill: may the resume suggest the answer? The person confirms it in any case. false: never, the box starts empty.
  // Resume facts say nothing sure about permits, sponsors, pay, age, records and clearances, so those are never suggested.
  // Not here: how much they can lift. A general setting never answers that (answers.js), so asking for it would save nobody a question
  const SETUP = [
    { id: 'workUS', asked: 54, prefill: false }, { id: 'sponsor', asked: 58, prefill: false }, { id: 'anyEmployer', asked: 3, prefill: false, after: 'workUS' },
    { id: 'age', asked: 38, prefill: false }, { id: 'pay', asked: 43, prefill: false }, { id: 'shifts', asked: 25, prefill: false }, { id: 'hours', asked: 9, prefill: false },
    { id: 'start', asked: 14, prefill: false }, { id: 'sms', asked: 20, prefill: false }, { id: 'transport', asked: 9, prefill: false }, { id: 'driver', asked: 9, prefill: false },
    { id: 'relocate', asked: 9, prefill: false }, { id: 'site', asked: 15, prefill: false }, { id: 'certs', asked: 19, prefill: true }, { id: 'skills', asked: 26, prefill: true },
    { id: 'stand', asked: 19, prefill: false }, { id: 'education', asked: 11, prefill: true }, { id: 'employed', asked: 4, prefill: true },
    { id: 'contactBoss', asked: 1, prefill: false }, { id: 'leaving', asked: 2, prefill: false }, { id: 'noncompete', asked: 6, prefill: false }, { id: 'background', asked: 19, prefill: false },
    { id: 'drugtest', asked: 11, prefill: false }, { id: 'travel', asked: 9, prefill: false }, { id: 'languages', asked: 9, prefill: true }, { id: 'crime', asked: 13, prefill: false },
    { id: 'status', asked: 8, prefill: false }, { id: 'clearance', asked: 2, prefill: false }, { id: 'neverApply', asked: 0, prefill: false }
  ];
  return { SETTINGS, SETUP, PER_COMPANY, CERTS, LANGUAGES, SPANISH };
})();
