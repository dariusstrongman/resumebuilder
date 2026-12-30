/* The posting check (12-29): what one job posting asks for, and which of it is already on a resume.
   Used by /keyword-extractor.html, /ats-resume-checker-no-sign-up.html, /tailor-resume-to-job-description.html and /workday-ats.html.
   - One engine for all four pages. It was the script inside keyword-extractor.html; it now also reads required and preferred, and compares.
   - No server, no AI, no cost: both texts stay in the browser. Only counts go to analytics.
   - The tool's markup is TEMPLATE below. Pages carry a static copy between posting:start and posting:end:
     after a change run py scripts/posting_match_embed.py --write.
   - A page adds <div class="jm toolbox" data-posting-match data-page="NAME"></div>, posting-match.css and this script (defer).
   - "Tailor my resume" hands both texts to /tailor/ through assets/handoff-store.js. A draft already there is replaced only after a yes. */
(function (root) {
  'use strict';

  var SKILLS = (
    'python|sql|javascript|typescript|java|kotlin|golang|go|rust|ruby|php|swift|scala|clojure|c++|csharp|r|react|next.js|nextjs|vue|angular|svelte|django|' +
    'flask|fastapi|node.js|nodejs|express|spring|spring boot|laravel|ruby on rails|ror|.net|aspnet|aws|gcp|azure|ec2|s3|lambda|rds|dynamodb|ecs|eks|' +
    'kubernetes|docker|terraform|cloudformation|pulumi|jenkins|circleci|github actions|gitlab|ci/cd|postgres|postgresql|mysql|mongodb|redis|elasticsearch|' +
    'snowflake|bigquery|redshift|databricks|tableau|power bi|looker|metabase|airflow|dbt|kafka|spark|hadoop|tensorflow|pytorch|scikit-learn|pandas|numpy|' +
    'keras|jupyter|figma|sketch|adobe xd|photoshop|illustrator|indesign|invision|jira|confluence|trello|asana|monday.com|notion|slack|salesforce|hubspot|' +
    'marketo|pardot|mailchimp|sendgrid|intercom|zendesk|freshdesk|servicenow|sap|oracle|netsuite|quickbooks|xero|sage|workday|greenhouse|lever|icims|taleo|' +
    'bamboohr|adp|paylocity|gusto|rippling|paychex|ukg|stripe|shopify|wordpress|webflow|contentful|drupal|ghost|seo|sem|ppc|google ads|meta ads|' +
    'facebook ads|linkedin ads|tiktok ads|google analytics|ga4|mixpanel|amplitude|pendo|hotjar|semrush|ahrefs|screaming frog|agile|scrum|kanban|waterfall|' +
    'prince2|itil|six sigma|kaizen|5s|pmp|pmi-acp|csm|cspo|cissp|cisa|cism|ceh|comptia|aws certified|azure certified|gcp certified|cpa|mba|phd|bachelors|' +
    'masters|gaap|ifrs|sox|hipaa|gdpr|ccpa|fcpa|aml|kyc|ferpa|glba|pci|fmla|flsa|title vii|eeo|cscp|cpim|cpsm|mph|rn|bsn|cna|lpn|slp|bls|acls|pals|nrp|ccrn|' +
    'crna|cpn|ocn|epic|cerner|meditech|allscripts|mychart|ehr|emr|osha|nccer|msha|epa|epa 608|ibew|iuoe|fall protection|forklift|crane|welder|wac|cdl|' +
    'class a|class b|class c|p&l|kpi|okr|cac|ltv|arr|mrr|ltv:cac|cltv|mql|sdr|bdr|tco|roi|ebitda|ebit|irr|cogs|gross margin|net margin|churn|arpu|mau|wau|' +
    'dau|jwt|oauth|saml|sso|ldap|active directory|graphql|grpc|websocket|mqtt|tcp|udp|http|https|ssl|tls|etl|elt|cdc|cqrs|ddd|tdd|bdd|unit testing|' +
    'integration testing|e2e|playwright|cypress|selenium|junit|pytest|vitest|rabbitmq|sqs|pubsub|redis streams|apache kafka|apache spark|apache flink|' +
    'apache airflow|apache hadoop|openshift|ansible|puppet|chef|datadog|newrelic|new relic|sentry|grafana|prometheus|splunk|kibana|logstash|cloudwatch|' +
    'stackdriver|azure monitor|oncall|sre|devops|platform engineering|mlops|data engineering|analytics engineering|ml|ai|nlp|computer vision|' +
    'reinforcement learning|supervised learning|deep learning|llm|gpt|openai|anthropic|claude|gemini|llama|stable diffusion|vector database|pinecone|' +
    'weaviate|qdrant|milvus|chromadb|langchain|llamaindex|langgraph|prompt engineering|autogen|crewai|semantic kernel|copilot|lifecycle marketing|' +
    'content marketing|brand marketing|performance marketing|growth marketing|demand gen|abm|field marketing|partner marketing|email marketing|social media|' +
    'influencer marketing|affiliate marketing|cro|onboarding|saas|b2b|b2c|b2b2c|mid-market|customer service|customer support|customer success|' +
    'customer retention|customer escalations|cash handling|cash reconciliation|point of sale|pos|merchandising|visual merchandising|loss prevention|' +
    'store operations|inventory management|inventory control|inventory|scheduling|staff scheduling|food safety|servsafe|data entry|microsoft office|' +
    'microsoft excel|microsoft word|powerpoint|outlook|excel|google sheets|google workspace|google drive|sharepoint|pivot tables|patient care|' +
    'patient assessment|medication administration|vital signs|infection control|wound care|iv therapy|phlebotomy|electronic health records|case management|' +
    'care coordination|accounts payable|accounts receivable|bookkeeping|payroll|budgeting|forecasting|financial reporting|financial analysis|' +
    'month-end close|general ledger|reconciliation|invoicing|auditing|tax preparation|project management|program management|stakeholder management|' +
    'vendor management|change management|risk management|process improvement|procurement|purchasing|contract negotiation|negotiation|supply chain|logistics|' +
    'shipping and receiving|order picking|warehouse management|wms|rf scanner|pallet jack|new hire training|staff training|coaching|mentoring|' +
    'performance reviews|recruiting|employee relations|conflict resolution|de-escalation|quality control|quality assurance|preventive maintenance|' +
    'blueprint reading|plumbing|hvac|carpentry|welding|osha 10|osha 30|cpr|first aid|lesson planning|classroom management|curriculum development|' +
    'differentiated instruction|iep|bilingual|spanish|french|data analysis|data visualization|statistics|a/b testing|dashboards|crm|erp|account management|' +
    'cold calling|lead generation|upselling|public speaking|technical writing|copywriting|video editing|event planning|calendar management|' +
    'travel arrangements|help desk|technical support|troubleshooting|cybersecurity|safety training|route planning|dot regulations|clean driving record|' +
    'dispatching|machine learning|requirements gathering|user research|wireframing|prototyping|market research|lean manufacturing|lean six sigma'
  ).split('|');
  var STOP = new Set((
    'a about above after again against all am an and any are aren as at be because been before being below between both but by can cant cannot could ' +
    'couldnt did didnt do does doesnt doing dont down during each few for from further had hadnt has hasnt have havent having he her here hers herself him ' +
    'himself his how i if in into is isnt it its itself ive just like me more most must my myself no nor not now of off on once only or other ought our ' +
    'ours ourselves out over own same she should shouldnt so some such than that the their theirs them themselves then there these they this those through ' +
    'to too under until up very was wasnt we were werent what when where which while who whom why will with would wouldnt you your yours yourself ' +
    'yourselves you\'ll you\'ve you\'re you\'d a/b is/are role roles position job role\'s they\'ll they\'re we\'ll we\'ve we\'re they\'ve work working worked help ' +
    'helping helps helped support supports supporting supported including includes provide provides providing provided ensure ensures ensuring ensured make ' +
    'makes making made take takes taking took taken etc across within using strong ability skills experience experiences year years plus required preferred ' +
    'candidate candidates applicant applicants team teams build building built builds environment environments based new best relevant previous include ' +
    'equivalent example examples various multiple look looking looks looked want wants wanting wanted may able also well per via day days week weekly daily ' +
    'month months time full part jobs positions company business please apply application applications employer employers employee employees opportunity ' +
    'equal status without regard religion gender race color national origin disability veteran age sexual orientation benefits pay salary hour hours paid ' +
    'insurance range need needs needed requirements qualifications responsibilities duties join people someone great good high low key following others ' +
    'every know knowledge understanding willing minimum least one two three go'
  ).split(' '));

  // Plain English words that are also product names: they count only when written as a name (capital, and not opening a sentence).
  var NAMES = new Set(('access asana chef confluence excel express flask french gemini ghost greenhouse gusto intercom lambda lever llama ' +
    'looker notion oracle outlook pandas pardot pendo puppet ruby rust sage scala sketch slack spanish spark spring stripe swift ' +
    'workday amplitude claude copilot').split(' '));
  // Short forms that are not capitals-only.
  var ANY_CASE = new Set('sql aws css seo gcp php dbt sap etl'.split(' '));
  // The same thing written two ways.
  var SAME = [['aws', 'amazon web services'], ['crm', 'customer relationship management'], ['pos', 'point of sale'],
    ['kubernetes', 'k8s'], ['gcp', 'google cloud', 'google cloud platform'], ['excel', 'microsoft excel', 'ms excel'],
    ['ehr', 'emr', 'electronic health records', 'electronic medical records'], ['cpr', 'cardiopulmonary resuscitation'],
    ['bls', 'basic life support'], ['acls', 'advanced cardiac life support'], ['rn', 'registered nurse'], ['cpa', 'certified public accountant'],
    ['pmp', 'project management professional'], ['seo', 'search engine optimization'], ['erp', 'enterprise resource planning'],
    ['wms', 'warehouse management system'], ['node.js', 'nodejs', 'node'], ['next.js', 'nextjs'], ['react', 'react.js', 'reactjs'], ['vue', 'vue.js'],
    ['c#', 'csharp'], ['c++', 'cpp'], ['.net', 'dotnet'], ['postgres', 'postgresql'], ['p&l', 'profit and loss'], ['kpi', 'kpis', 'key performance indicators'],
    ['microsoft office', 'ms office', 'office 365', 'microsoft 365'], ['ga4', 'google analytics'], ['ml', 'machine learning'],
    ['a/b testing', 'a/b test', 'a/b tests', 'split testing'], ['osha 30', 'osha 30-hour'], ['osha 10', 'osha 10-hour']];
  var LABEL = { 'javascript': 'JavaScript', 'typescript': 'TypeScript', 'powerpoint': 'PowerPoint', 'quickbooks': 'QuickBooks', 'github actions': 'GitHub Actions',
    'node.js': 'Node.js', 'postgresql': 'PostgreSQL', 'mysql': 'MySQL', 'hubspot': 'HubSpot', 'power bi': 'Power BI', 'bigquery': 'BigQuery', 'servsafe': 'ServSafe' };

  var KNOWN = new Set(SKILLS);
  ['c#', 'react.js', 'vue.js', 'asp.net'].forEach(function (s) { KNOWN.add(s); });
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  // Longest first, so "inventory management" wins over "inventory".
  var FINDER = new RegExp('(^|[^A-Za-z0-9])(' + Array.from(KNOWN).filter(function (s) { return s !== 'go' && s !== 'r'; })
    .sort(function (a, b) { return b.length - a.length; }).map(function (s) { return esc(s).replace(/[ -]/g, '[ -]+'); }).join('|') + ')(?![A-Za-z0-9+#])', 'gi');
  var BY_FORM = {};
  KNOWN.forEach(function (s) { BY_FORM[s.replace(/[ -]+/g, ' ')] = s; });

  var PREF = /\b(?:preferred|nice[- ]to[- ]haves?|bonus|a plus|desired|desirable|ideally|not required|good to have|would be (?:great|helpful))\b/i;
  var REQ = /\b(?:required|requirements?|must(?:[- ]haves?)?|minimum|mandatory|essential|basic qualifications|need to have|you have|you(?:'|’)ll need|you will need|what you(?:'|’)ll bring|what you bring)\b/i;
  var HEAD_REQ = /^\W*(?:(?:minimum|basic|key|job|required|essential)\s+)?(?:requirements?|qualifications?|must[- ]haves?|skills(?: and experience)?|what you(?:(?:'|’)ll| will)? (?:need|bring|have)|what we(?:'|’)re looking for|who you are|about you|you have)\W*$/i;
  var HEAD_PREF = /^\W*(?:preferred|nice[- ]to[- ]haves?|bonus|desired|desirable|good to have|pluses)\b.{0,40}$/i;
  var HEAD_ANY = /^\W*(?:(?:key |job )?(?:responsibilities|duties)|the role|what you(?:'|’)ll do|what you will do|about (?:us|the .*)|benefits?|perks|compensation|pay|how to apply|overview|summary|(?:job )?description|our .{0,25}|why .{0,30}|equal .*)\W*$/i;

  function isSkill(raw, word, before, after) {
    if (word === 'excel') return raw === 'Excel' && !/^\s+(?:in|at|as|within)\b/.test(after);
    if (NAMES.has(word)) return /^[A-Z]/.test(raw) && !/(?:^|[.!?:•*]\s*|^\s*-\s*)$/.test(before);
    // Three letters or fewer (RN, CDL, BLS): only as capitals.
    if (/^[a-z]{2,3}$/.test(word) && !ANY_CASE.has(word)) return raw === raw.toUpperCase();
    return true;
  }

  function skillsIn(line) {
    var out = [], rest = line, m;
    FINDER.lastIndex = 0;
    while ((m = FINDER.exec(line)) !== null) {
      var word = BY_FORM[m[2].toLowerCase().replace(/[ -]+/g, ' ')], at = m.index + m[1].length;
      if (word && isSkill(m[2], word, line.slice(0, at), line.slice(at + m[2].length))) {
        out.push({ word: word, raw: m[2] });
        rest = rest.slice(0, at) + ' '.repeat(m[2].length) + rest.slice(at + m[2].length);
      }
    }
    // A letter and a plain word: only as a language.
    (line.match(/(?:^|[\s,;(\/])R(?=[\s,;.)\/]|$)/g) || []).forEach(function () { out.push({ word: 'r', raw: 'R' }); });
    (line.match(/(?:[,;\/(]\s*|\b(?:and|or|in|with|using)\s+)Go\b(?!\s+(?:to|for|live|beyond|ahead|back))/g) || []).forEach(function () { out.push({ word: 'go', raw: 'Go' }); });
    return { found: out, rest: rest };
  }

  function label(word, raw) {
    if (LABEL[word]) return LABEL[word];
    return raw === raw.toUpperCase() && raw.length > 6 && !/\d/.test(raw) ? raw.charAt(0) + raw.slice(1).toLowerCase() : raw;
  }

  // Lines, then sentences: "Must know SQL; React is a plus" is one required and one preferred skill.
  function lines(text) {
    var out = [];
    String(text || '').replace(/\r/g, '').split(/\n+|[•●▪·]\s+/).forEach(function (l) {
      l.split(/(?<=[.;!?])\s+/).forEach(function (s) { if (s.trim()) out.push(s.trim()); });
    });
    return out;
  }

  /** What a posting asks for: {skills: [{word, label, count, level}], words: [{word, count}]}. level: required, preferred or mentioned. */
  function read(posting) {
    var section = 'mentioned', skills = {}, words = {};
    lines(posting).forEach(function (line) {
      if (line.length <= 60) {
        if (HEAD_PREF.test(line)) section = 'preferred';
        else if (HEAD_REQ.test(line)) section = 'required';
        else if (HEAD_ANY.test(line)) section = 'mentioned';
      }
      var level = PREF.test(line) ? 'preferred' : REQ.test(line) ? 'required' : section;
      var got = skillsIn(line);
      got.found.forEach(function (f) {
        var s = skills[f.word] || (skills[f.word] = { word: f.word, label: label(f.word, f.raw), count: 0, level: 'mentioned' });
        s.count++;
        if (level === 'required' || (level === 'preferred' && s.level === 'mentioned')) s.level = level;
      });
      got.rest.toLowerCase().split(/[^\p{L}\p{N}'’-]+/u).forEach(function (w) {
        w = w.replace(/^['’-]+|['’-]+$/g, '').replace(/['’]s$/, '');
        if (w.length < 3 || /^\d/.test(w) || STOP.has(w) || STOP.has(w.replace(/['’]/g, ''))) return;
        words[w] = (words[w] || 0) + 1;
      });
    });
    var rank = { required: 0, preferred: 1, mentioned: 2 };
    var by = function (a, b) { return b.count - a.count || a.word.localeCompare(b.word); };
    return {
      skills: Object.keys(skills).map(function (k) { return skills[k]; }).sort(function (a, b) { return rank[a.level] - rank[b.level] || by(a, b); }).slice(0, 40),
      words: Object.keys(words).filter(function (k) { return words[k] > 1; }).map(function (k) { return { word: k, label: k, count: words[k] }; }).sort(by).slice(0, 12)
    };
  }

  // Lower case, single spaces, no punctuation except what is part of a name (C++, C#, .NET, P&L, CI/CD).
  function flat(s) {
    return ' ' + String(s).toLowerCase().replace(/[^\p{L}\p{N}+#&.\/]+/gu, ' ').replace(/[.\/]+(?= |$)/g, '').trim() + ' ';
  }
  // Enough of a word to see that managed, manager and management belong together.
  function stem(w) { return w.length >= 6 ? w.slice(0, 5) : w.replace(/s$/, ''); }
  function has(hay, term) {
    var t = flat(term).trim(), one = t.replace(/s$/, '');
    // "Python/SQL" is two skills written together, so a slash also ends a word.
    return new RegExp('[ /]' + esc(t) + 's?(?=[ /])').test(hay) || (one.length > 3 && new RegExp('[ /]' + esc(one) + '(?=[ /])').test(hay));
  }

  /** have = the words are there; near = the same idea in other words, on one line; miss = not found. */
  function status(term, resume, resumeLines) {
    var forms = [term];
    SAME.forEach(function (g) { if (g.indexOf(term) >= 0) forms = forms.concat(g); });
    if (forms.some(function (f) { return has(resume, f); })) return 'have';
    var parts = flat(term).trim().split(' ').filter(function (w) { return w.length > 2 && w !== 'and'; });
    if (parts.length > 1 && resumeLines.some(function (l) { return parts.every(function (p) { return l.indexOf(' ' + stem(p)) >= 0; }); })) return 'near';
    if (parts.length === 1 && parts[0].length >= 8 && resume.indexOf(' ' + parts[0].slice(0, 6)) >= 0) return 'near';
    return 'miss';
  }

  function check(posting, resume) {
    var r = read(posting), cv = String(resume || '').trim();
    r.compared = cv.length > 0;
    if (r.compared) {
      var all = flat(cv), each = lines(cv).map(flat);
      r.skills.concat(r.words).forEach(function (s) { s.status = status(s.word, all, each); });
    }
    return r;
  }

  root.ATSPosting = { read: read, check: check };
  if (!root.document) return;

  var TEMPLATE = `
<div class="jm-in">
<div class="jm-f"><label for="jmJob">The job posting</label><textarea id="jmJob" maxlength="20000" placeholder="Paste the full posting: duties, requirements and all."></textarea></div>
<div class="jm-f"><label for="jmCv">Your resume <small>optional</small></label><textarea id="jmCv" maxlength="50000" placeholder="Paste your resume to see which of those words it already has."></textarea><p class="jm-file"><button type="button" class="jm-pick" id="jmPick">Or choose a PDF or Word file</button><input type="file" id="jmFile" accept=".pdf,.docx" hidden aria-label="Resume file, PDF or Word"><span id="jmFileSay" role="status"></span></p></div>
</div>
<div class="jm-acts"><button type="button" class="btn btn--main" id="jmRun">Check the posting</button><button type="button" class="btn btn--out-l" id="jmClear">Clear</button><p class="jm-say" id="jmSay" role="status"></p></div>
<p class="jm-note">Free, as often as you like. The check runs in your browser, so neither text is sent to us.</p>
<div class="jm-out" id="jmOut" tabindex="-1" hidden></div>
`;

  function start(box) {
    if (!box.querySelector('#jmJob')) box.innerHTML = TEMPLATE;
    var $ = function (id) { return box.querySelector('#' + id); };
    var job = $('jmJob'), cv = $('jmCv'), out = $('jmOut'), say = $('jmSay'), input = $('jmFile'), fileSay = $('jmFileSay');
    var page = box.getAttribute('data-page') || 'keyword-extractor', file = null, readId = 0;

    function tell(text, bad) { say.textContent = text; say.classList.toggle('is-bad', !!bad); }
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
    function hide() { out.hidden = true; out.replaceChildren(); }
    function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }

    function pills(list) {
      var ul = el('ul', 'jm-pills');
      list.forEach(function (s) {
        var li = el('li', s.status ? 'is-' + s.status : '');
        if (s.status) { var i = el('b', '', { have: '✓', near: '≈', miss: '+' }[s.status]); i.setAttribute('aria-hidden', 'true'); li.append(i); }
        li.append(s.label);
        if (s.count > 1) li.append(el('small', '', s.count + ' times'));
        ul.append(li);
      });
      return ul;
    }
    function group(title, note, list) {
      if (!list.length) return;
      var g = el('div', 'jm-g'), h = el('p', 'jm-gh', title + ' ');
      if (note) h.append(el('span', '', note));
      g.append(h, pills(list));
      out.append(g);
    }

    function render(r) {
      out.replaceChildren();
      var n = r.skills.length, of = function (k, v) { return r.skills.filter(function (s) { return s[k] === v; }); };
      var none = 'We did not recognize a skill by name in this posting.';
      if (!r.compared) {
        out.append(el('p', 'jm-sum', n ? 'This posting names ' + plural(n, 'skill') + ' we recognize.' : none),
          el('p', 'jm-sub', n ? 'Add your resume above to see which ones it already has.' : 'Look at the repeated words below, and read the requirements yourself.'));
        group('Listed as required', '', of('level', 'required'));
        group('Listed as preferred', '', of('level', 'preferred'));
        group('Also mentioned', '', of('level', 'mentioned'));
        group('Words it repeats', '', r.words);
      } else {
        var have = of('status', 'have'), miss = of('status', 'miss');
        out.append(el('p', 'jm-sum', n ? 'Your resume names ' + have.length + ' of the ' + plural(n, 'skill') + ' we found in this posting.' : none),
          el('p', 'jm-sub', 'This compares words only. It is not a score, and no employer sees it.'));
        var must = miss.filter(function (s) { return s.level === 'required'; }), rest = miss.filter(function (s) { return s.level !== 'required'; });
        var rule = 'add one only if it is true for you.';
        group('Required, not found:', rule, must);
        group(must.length ? 'Other skills not found:' : 'Not found:', must.length ? 'same rule.' : rule, rest);
        group('Close, in other words:', 'use the posting’s wording if it means the same thing.', of('status', 'near'));
        group('Already on your resume:', '', have);
        group('Words the posting repeats, on your resume too:', '', r.words.filter(function (s) { return s.status !== 'miss'; }));
        group('Words the posting repeats, not on your resume:', '', r.words.filter(function (s) { return s.status === 'miss'; }));
      }
      var next = el('div', 'jm-next'), p = el('p');
      p.append(el('b', '', r.compared ? 'Want it matched for you?' : 'Want your resume matched to this posting?'),
        'ATSHack rewrites your resume for this posting, using only what is already on it. A PDF and a Word file by email in about 60 seconds, with no account.');
      var b = el('button', 'btn btn--main', 'Tailor my resume to this job · $1');
      b.type = 'button';
      b.addEventListener('click', tailor);
      next.append(p, b);
      out.append(next);
      out.hidden = false;
    }

    function run() {
      var text = job.value.trim(), mine = cv.value.trim();
      if (text.length < 100) { hide(); tell('Paste the full posting first, at least a paragraph.', true); job.focus(); return; }
      if (mine && mine.length < 50) { hide(); tell('That resume text is very short. Paste all of it, or leave the box empty.', true); cv.focus(); return; }
      var r = check(text, mine);
      render(r);
      tell('');
      out.focus({ preventScroll: true });
      out.scrollIntoView({ block: 'start' });
      if (root.gtag) root.gtag('event', 'keyword_extractor_run', { page: page, length: text.length, skills: r.skills.length, with_resume: r.compared });
    }

    function tailor() {
      if (root.gtag) root.gtag('event', 'posting_check_tailor', { page: page, with_resume: !!cv.value.trim() });
      var go = function () { location.assign('/tailor/'); };
      var send = function () {
        root.ATSHandoff.putTailor({ source: 'tools', mode: 'tailor', job: job.value.trim(), resumeText: cv.value.trim(), file: file, fileName: file ? file.name : '', at: Date.now() }).then(go, go);
      };
      if (root.ATSHandoff) return send();
      var s = document.createElement('script');
      s.src = '/assets/handoff-store.js?v=20261229q';
      s.onload = send;
      s.onerror = go;
      document.head.append(s);
    }

    async function readFile(f) {
      var id = ++readId;
      if (!f) return;
      var no = function (m) { file = null; fileSay.textContent = m; };
      if (/\.doc$/i.test(f.name)) return no('Save this Word file as .docx or PDF.');
      if (!/\.(pdf|docx)$/i.test(f.name)) return no('Please choose a PDF or Word file.');
      if (f.size > 5 * 1024 * 1024) return no('That file is over 5 MB.');
      fileSay.textContent = 'Reading ' + f.name + '…';
      try {
        // The Tailor page's own reader. Pages without app.js get the two small helpers it calls.
        root.extractTextFromFile = root.extractTextFromFile || function (d) {
          return d.arrayBuffer().then(function (b) { return root.mammoth.extractRawText({ arrayBuffer: b }); }).then(function (x) { return x.value; });
        };
        root.looksLikeBrokenExtraction = root.looksLikeBrokenExtraction || function () { return false; };
        var got = await (await import('/assets/tailor-resume-file.js?v=20261224u')).readResume(f);
        if (id !== readId) return;
        var text = (got.display || got.text || '').trim();
        if (text.length < 50) return no('This file has no readable text. It may be a scan. Paste the text instead.');
        cv.value = text.slice(0, 50000);
        file = f;
        fileSay.textContent = f.name + ' added.';
        hide();
      } catch (e) {
        if (id === readId) no('We could not read that file. Paste the text instead.');
      }
    }

    $('jmRun').addEventListener('click', run);
    $('jmClear').addEventListener('click', function () {
      readId++; file = null; job.value = ''; cv.value = ''; input.value = ''; fileSay.textContent = ''; hide(); tell(''); job.focus();
    });
    $('jmPick').addEventListener('click', function () { input.value = ''; input.click(); });
    input.addEventListener('change', function () { readFile(input.files[0]); });
    // Text changed by hand no longer matches the chosen file, and old results no longer match the text.
    cv.addEventListener('input', function () { readId++; file = null; fileSay.textContent = ''; hide(); });
    job.addEventListener('input', hide);

    // The no-sign-up checker: the resume that was just graded is ready for this second check.
    var graded = document.getElementById('graderResult'), note = document.querySelector('[data-jm-after]');
    if (graded && note) {
      new MutationObserver(function () {
        var shown = graded.style.display !== 'none' && graded.childElementCount > 0;
        note.hidden = !shown;
        if (shown && root._graderResumeText && cv.value !== root._graderResumeText) {
          readId++;
          hide();
          cv.value = root._graderResumeText;
          file = root._graderResumeFile || null;
          fileSay.textContent = 'This is the resume you just graded.';
        }
      }).observe(graded, { childList: true, attributes: true, attributeFilter: ['style'] });
    }
  }
  [].forEach.call(document.querySelectorAll('[data-posting-match]'), start);
})(typeof window === 'undefined' ? globalThis : window);
