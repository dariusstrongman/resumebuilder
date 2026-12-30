/* The Resume-to-Job Check: what one job posting asks for, and which of it is already on a resume.
   Used by /keyword-extractor.html, /ats-resume-checker-no-sign-up.html, /tailor-resume-to-job-description.html, /workday-ats.html and /resume-grader.html.
   - One engine for all of them. No server, no cost: both texts stay in the browser. Only counts go to analytics.
   - read() takes the posting apart. Resume finds each requirement in the resume and keeps the place of the words it went by,
     so the page can mark them. check() puts the two together.
   - Matching is measured over the marked pairs in tests/posting-pairs.mjs: node scripts/posting_pairs_score.mjs --unseen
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
    'keras|jupyter|figma|sketch|adobe xd|photoshop|illustrator|indesign|invision|jira|confluence|trello|asana|monday.com|slack|salesforce|hubspot|marketo|' +
    'pardot|mailchimp|sendgrid|intercom|zendesk|freshdesk|servicenow|sap|oracle|netsuite|quickbooks|xero|workday|greenhouse|lever|icims|taleo|bamboohr|adp|' +
    'paylocity|paychex|ukg|stripe|shopify|wordpress|webflow|contentful|drupal|seo|sem|ppc|google ads|meta ads|facebook ads|linkedin ads|tiktok ads|' +
    'google analytics|ga4|mixpanel|amplitude|pendo|hotjar|semrush|ahrefs|screaming frog|agile|scrum|kanban|waterfall|prince2|itil|six sigma|kaizen|5s|pmp|' +
    'pmi-acp|csm|cspo|cissp|cisa|cism|ceh|comptia|aws certified|azure certified|gcp certified|cpa|mba|phd|bachelors|masters|gaap|ifrs|sox|hipaa|gdpr|ccpa|' +
    'fcpa|aml|kyc|ferpa|glba|pci|cscp|cpim|cpsm|mph|rn|bsn|cna|lpn|slp|bls|acls|pals|nrp|ccrn|crna|cpn|ocn|epic|cerner|meditech|allscripts|mychart|ehr|emr|' +
    'osha|nccer|msha|epa|epa 608|ibew|iuoe|fall protection|forklift|crane|wac|cdl|p&l|kpi|okr|sdr|bdr|tco|roi|ebitda|ebit|cogs|gross margin|' +
    'net margin|arpu|mau|wau|dau|jwt|oauth|saml|sso|ldap|active directory|graphql|grpc|websocket|mqtt|etl|elt|cdc|cqrs|ddd|tdd|bdd|unit testing|' +
    'integration testing|e2e|playwright|cypress|selenium|junit|pytest|vitest|rabbitmq|sqs|pubsub|redis streams|apache kafka|apache spark|apache flink|' +
    'apache airflow|apache hadoop|openshift|ansible|puppet|datadog|newrelic|new relic|sentry|grafana|prometheus|splunk|kibana|logstash|cloudwatch|' +
    'stackdriver|azure monitor|devops|platform engineering|mlops|data engineering|analytics engineering|ml|ai|nlp|computer vision|reinforcement learning|' +
    'supervised learning|deep learning|llm|gpt|openai|anthropic|claude|gemini|llama|stable diffusion|vector database|weaviate|qdrant|milvus|' +
    'chromadb|langchain|llamaindex|langgraph|prompt engineering|autogen|crewai|semantic kernel|copilot|lifecycle marketing|content marketing|' +
    'brand marketing|performance marketing|growth marketing|demand gen|abm|field marketing|partner marketing|email marketing|social media|' +
    'influencer marketing|affiliate marketing|cro|onboarding|customer service|customer support|customer success|customer retention|customer escalations|' +
    'cash handling|cash reconciliation|point of sale|pos|merchandising|visual merchandising|loss prevention|store operations|inventory management|' +
    'inventory control|inventory|scheduling|staff scheduling|food safety|servsafe|data entry|microsoft office|microsoft excel|microsoft word|powerpoint|' +
    'outlook|excel|google sheets|google workspace|google drive|sharepoint|pivot tables|patient care|patient assessment|medication administration|' +
    'vital signs|infection control|wound care|iv therapy|phlebotomy|electronic health records|case management|care coordination|accounts payable|' +
    'accounts receivable|bookkeeping|payroll|budgeting|forecasting|financial reporting|financial analysis|month-end close|general ledger|reconciliation|' +
    'invoicing|auditing|tax preparation|project management|program management|stakeholder management|vendor management|change management|risk management|' +
    'process improvement|procurement|purchasing|contract negotiation|negotiation|supply chain|logistics|shipping and receiving|order picking|' +
    'warehouse management|wms|rf scanner|pallet jack|new hire training|staff training|coaching|mentoring|performance reviews|recruiting|employee relations|' +
    'conflict resolution|de-escalation|quality control|quality assurance|preventive maintenance|blueprint reading|plumbing|hvac|carpentry|welding|osha 10|' +
    'osha 30|cpr|first aid|lesson planning|classroom management|curriculum development|differentiated instruction|iep|bilingual|spanish|french|' +
    'data analysis|data visualization|statistics|a/b testing|dashboards|crm|erp|account management|cold calling|lead generation|upselling|public speaking|' +
    'technical writing|copywriting|video editing|event planning|calendar management|travel arrangements|help desk|technical support|troubleshooting|' +
    'cybersecurity|safety training|route planning|dot regulations|clean driving record|dispatching|machine learning|requirements gathering|user research|' +
    'wireframing|prototyping|market research|lean manufacturing|lean six sigma|linux|windows server|windows|macos|unix|server hardware|servers|vmware|' +
    'hyper-v|office 365|microsoft 365|microsoft teams|ticketing systems|ticketing|network troubleshooting|cisco|routers|switches|firewalls|vpn|lan/wan|' +
    'tcp/ip|dns|dhcp|fiber cabling|copper cabling|structured cabling|cable management|powershell|bash|scripting|technical documentation|data backup|' +
    'penetration testing|vulnerability management|incident response|conduit bending|conduit|motor controls|plc|plcs|plc programming|allen-bradley|' +
    'ladder logic|variable frequency drives|vfd|three-phase|low voltage|panel installation|wire pulling|wiring|national electrical code|nec|local codes|' +
    'building codes|soldering|brazing|pipefitting|pipe fitting|pipe threading|drain cleaning|water heaters|backflow testing|refrigerant handling|' +
    'refrigeration|refrigerant recovery|ductwork|sheet metal|boilers|chillers|furnaces|heat pumps|air conditioning|rooftop units|multimeter|multimeters|' +
    'hand tools|power tools|hand and power tools|framing|drywall|finish carpentry|trim work|roofing|tile installation|flooring|painting|concrete finishing|' +
    'concrete work|concrete|masonry|rebar|formwork|excavation|skid steer|backhoe|excavator|heavy equipment|mig welding|tig welding|stick welding|mig|tig|' +
    'flux-core|arc welding|metal fabrication|oxy-fuel cutting|plasma cutting|grinding|cnc machining|cnc programming|cnc|lathe|lathes|mills|micrometers|' +
    'calipers|gd&t|tooling|weld symbols|blueprints|schematics|wiring diagrams|electrical schematics|technical drawings|scaffolding|rigging|lockout/tagout|' +
    'lockout tagout|confined space|hydraulics|pneumatics|engine diagnostics|diagnostic scanners|brake repair|brakes|suspension|alignments|oil changes|' +
    'tire rotation|transmission repair|landscaping|irrigation|solar installation|patient assessments|patient education|patient intake|patient scheduling|' +
    'patient transport|patient records|medication management|iv insertion|wound dressing|catheter care|catheter insertion|tracheostomy care|' +
    'ventilator management|telemetry|triage|ekg|ekgs|ecg|venipuncture|specimen collection|blood draws|injections|vaccinations|charting|electronic charting|' +
    'electronic medical records|eclinicalworks|athenahealth|nextgen|pointclickcare|insurance verification|prior authorizations|prior authorization|' +
    'medical billing|medical coding|icd-10|cpt coding|cpt|hcpcs|medical terminology|discharge planning|care plans|care planning|range of motion|bathing|' +
    'dressing|feeding|toileting|activities of daily living|adls|transfers|patient lifts|hoyer lift|mechanical lifts|blood pressure|glucose monitoring|' +
    'blood glucose monitoring|dementia care|hospice care|home health|sterile technique|sterilization|autoclave|infection prevention|compounding|' +
    'sterile compounding|prescription processing|inventory of medications|dental x-rays|x-rays|radiography|ultrasound|surgical instruments|cash register|' +
    'cash registers|pos systems|pos system|point-of-sale|point of sale systems|registers|cash drawers|cash drawer|cash deposits|planograms|planogram|' +
    'store displays|displays|stocking|restocking|stocking shelves|markdowns|price changes|returns and exchanges|refunds|opening and closing|open and close|' +
    'shoplifting prevention|shrink reduction|shrink|cycle counts|cycle counting|inventory counts|inventory audits|clienteling|product knowledge|' +
    'cross-selling|gift wrapping|fitting rooms|sales floor|sales reporting|square|lightspeed|picking and packing|pick and pack|picking|packing|palletizing|' +
    'shrink wrapping|shrink wrap|loading and unloading|loading docks|loading dock|dock operations|receiving|shipping|shipping labels|bills of lading|' +
    'bill of lading|packing slips|staging|put-away|putaway|rf scanners|rf scanning|barcode scanners|barcode scanning|handheld scanners|reach truck|' +
    'reach trucks|order picker|cherry picker|stand-up forklift|sit-down forklift|pallet jacks|electric pallet jack|electric pallet jacks|conveyor systems|' +
    'warehouse management systems|warehouse management system|sap ewm|manhattan|quality inspection|quality inspections|quality checks|hazardous materials|' +
    'hazmat|expense reports|expense reporting|travel booking|meeting minutes|meeting coordination|meeting scheduling|minute taking|filing|file management|' +
    'records management|document management|document preparation|multi-line phones|multi-line phone system|multi-line phone systems|phone systems|' +
    'answering phones|mail distribution|office supplies|supply ordering|purchase orders|google docs|google calendar|google suite|g suite|word processing|' +
    'typing|mail merge|microsoft outlook|microsoft powerpoint|microsoft access|vlookup|spreadsheets|spreadsheet|databases|database management|transcription|' +
    'proofreading|notary|adobe acrobat|docusign|zoom|canva|front desk|visitor management|billing|benefits administration|new hire paperwork|i-9|hris|' +
    'classroom instruction|behavior management|positive behavior support|small-group instruction|small group instruction|guided reading|phonics|' +
    'literacy instruction|math instruction|reading intervention|student assessment|student assessments|assessments|progress monitoring|parent communication|' +
    'parent conferences|parent-teacher conferences|individualized education programs|ieps|iep development|special education|esl|esol|' +
    'english language learners|child development|early childhood education|diapering|potty training|meal preparation|circle time|curriculum planning|' +
    'curriculum|google classroom|smart boards|smartboard|canvas|powerschool|brightwheel|teaching strategies gold|play-based learning|co-teaching|tutoring|' +
    'lesson plans|montessori|pre-trip inspections|pre-trip inspection|post-trip inspections|pre-trip and post-trip inspections|vehicle inspections|' +
    'vehicle inspection|vehicle maintenance|electronic logging devices|electronic logging device|eld|elds|hours of service|dot compliance|backing|' +
    'load securement|tarping|tie-downs|air brakes|manual transmission|box truck|box trucks|tractor-trailer|tractor trailer|flatbed|reefer|tanker|dry van|' +
    'liftgate|hand truck|hand trucks|dolly|gps navigation|gps|route optimization|delivery routes|proof of delivery|passenger assistance|' +
    'wheelchair securement|defensive driving|delivery logs|log books|food preparation|food prep|prep cooking|line cooking|grill|grilling|fryer|fryers|' +
    'deep fryer|saute|sautéing|sauté|knife skills|menu planning|menu development|recipe development|recipe scaling|recipes|catering|baking|pastry|' +
    'cake decorating|bread making|espresso|espresso machine|espresso machines|latte art|bartending|mixology|cocktails|wine knowledge|wine service|' +
    'wine pairing|table service|taking orders|order taking|hosting|reservations|opentable|toast|toast pos|aloha|micros|dishwashing|dish machine|sanitation|' +
    'kitchen equipment|commercial kitchen equipment|haccp|temperature logs|portion control|food cost control|food cost|food costing|food costs|labor cost|' +
    'labor costs|labor cost control|inventory ordering|food ordering|allergen awareness|plating|butchery|meat cutting|slicers|opening and closing duties|' +
    'health codes|health code compliance|cash-out|side work|bank reconciliations|bank reconciliation|account reconciliation|account reconciliations|' +
    'journal entries|month-end closing|year-end close|financial statements|financial statement preparation|financial modeling|budget preparation|' +
    'budget analysis|variance analysis|cash flow forecasting|cash flow|tax returns|tax compliance|sales tax|payroll processing|payroll taxes|1099s|w-2s|' +
    'collections|credit analysis|credit reports|loan processing|loan origination|loan documents|loan applications|mortgage lending|underwriting|' +
    'fraud detection|anti-money laundering|bank secrecy act|bsa|teller operations|vault|check processing|wire transfers|deposits|account opening|' +
    'cost accounting|fixed assets|accruals|audit support|internal controls|internal audit|audits|sox compliance|quickbooks online|adp workforce now|' +
    'sage intacct|hyperion|bloomberg terminal|bloomberg|invoice processing|vendor payments|1040|cra|risk assessment|claims processing|policy renewals|' +
    'social media marketing|content creation|graphic design|video production|photography|public relations|grant writing|fundraising|report writing|' +
    'data collection|surveying|crm software|salesforce crm|customer relationship management|call handling|inbound calls|outbound calls|live chat|' +
    'appointment scheduling|dispatch|cleaning|deep cleaning|janitorial|floor care|floor buffing|laundry|housekeeping|security patrols|surveillance|cctv|' +
    'crowd control|de-escalation techniques|bilingual spanish|bilingual english/spanish|mandarin|portuguese|vietnamese|korean|haitian creole|arabic|tagalog|' +
    'american sign language|asl'
 +
    '|shingles|underlayment|flashing|tpo|epdm|flat roofs|gutters|brake jobs|suspension work|scan tools|ac recharge|timing belts|hybrid vehicles|electric vehicles|capillary sticks|lis|centrifuge|pediatric draws|bloodborne pathogens|wound treatment|pressure injuries|insulin administration|blood sugar checks|long-term care|skilled nursing|med pass|diamond grading|jewelry repair|watches|engagement rings|ring sizing|brannock device|new hire training|weighing|bagging|labeling|metal detectors|safety talks|productivity tracking|crew leadership|clearinghouse|claim denials|denials|appeals|medicare|medicaid|commercial payers|test cases|test plans|ios|android|postman|software testing|bug triage|bug tracking|regression testing|query tuning|replication|failover|database backups|database migration|algebra|geometry|calculus|standards-aligned lessons|safe sleep|infant care|bottle feeding|sign language|wheel-lift trucks|jump starts|lockouts|tire changes|towing|roadside assistance|appliance delivery|handheld devices|dough stretching|calzones|plate carrying|table setting|buffet setup|cashier\'s checks|wire requests|cash drawer balancing|symitar|damage estimates|xactimate|property claims|policy reviews|roof measurement|sourdough|croissants|bread|deck oven|proofer|dough|lamination|gluten-free baking|baker\'s percentages|production schedules|cake orders|shaping|appraisals|title work|closing disclosures|loan guidelines|mortgage processing|income verification|asset verification|flood certifications|fannie mae|freddie mac|fha loans|va loans|encompass|trid|garnishments|wage levies|tax withholdings|941 filings|multi-state payroll|timesheets|e-filing|efile|tax planning|1099 forms|1120|1065|schedule c|ultratax|drake|lacerte|proseries|turbotax|job costing|profit and loss statements|p&l statements|customer invoices|billing disputes|benefits enrollment|open enrollment|hr basics|vendor negotiations|facilities management|space planning|executive calendars|board meetings|board materials|10-key|ten-key|data verification|data cleanup|data validation|crm data entry|firewall configuration|firewall rules|fortinet|sonicwall|meraki|palo alto|vlans|vlan|network monitoring|wan|landing zones|aws solutions architect|identity and access management|vpc|cloudwatch|cloud security|cost optimization|infrastructure as code|crowdstrike|nessus|qualys|mitre att&ck|phishing|threat hunting|security awareness training|log analysis|endpoint protection|vulnerability scans|soc 2|nist|iso 27001|unit testing|agile|pull requests|visual schedules|communication boards|behavior data|behavior plans|behavior intervention plans|behavior tracking|cpi training|crisis prevention|homework help|attendance|lesson handouts|conversation practice|bulletin boards|tesol|tefl|classroom setup|quizzes|fillings|crowns|extractions|impressions|chairside assisting|four-handed dentistry|dentrix|eaglesoft|open dental|panoramic x-rays|instrument trays|refill requests|drive-through window|insurance rejections|pioneerrx|unit dose packaging|controlled substances|usp 797|immunizations|immunization|adult immunizations|flu shots|rooming patients|prescription refills|wheelchair lift|student management|route sheets|asphalt|gravel|tri-axle trucks|quad-axle trucks|lowboy trailers|lowboy|dump trucks|dump truck|tarps|14-passenger vans|15-passenger vans|passenger vans|shuttle|luggage handling|parcels|parcel delivery|driver app|route apps|clamp truck|clamp trucks|gmp|good manufacturing practices|dock scheduling|freezer|cold storage|ltl freight|ltl|ups worldship|ups|fedex|usps|shipping software|product rotation|date rotation|stock rotation|shelf stocking|pallet stocking|facing shelves|mattresses|adjustable bases|consumer financing|financing|closing sales|big-ticket sales|furniture sales|store schedules|store budgets|employee schedules|vendors|cheese|wine|customer accounts|plasma torch|shop drawings|fit-up|layout|overhead crane|tape measure|baseboard|cabinetry|cabinets|stair parts|built-ins|countertops|doors|trim|finish nailer|routers|scribing|camera inspection|camera inspections|sewer machines|hydro jetting|leak repair|gas piping|copper pipe|water lines|supply lines|fixture installation|menu costing|line management|sauces|allergen protocols|kitchen inventory|special orders|espresso drinks|milk steaming|grinders|bean grinding|cash out|air conditioners|thermostats|compressors|electrical panels|light fixtures|lighting|receptacles|fire alarm systems|fire alarms|security systems|service calls|preventative maintenance|punch lists|seasonal displays|window displays|product displays|visual displays|end caps|mannequins|signage|stretch wrap|order fulfillment|fulfillment|freight|heat sealers|scales|developmental milestones|developmental screenings|creative curriculum|classroom observations|state standards|state licensing ratios|common core|lesson delivery|sensory activities|nap time|insurance claims|copays|check-in and check-out|patient check-in|electronic health record|ehr software|lab results|lab specimens|medication reconciliation|medication carts|fall prevention|isolation precautions|foley catheters|g-tube feeding|suctioning|oxygen therapy|pain management|post-op care|pre-op|discharge instructions|hygiene|personal care|companionship|housekeeping duties|disk imaging|laptop imaging|device imaging|mobile device management|intune|jamf|sccm|group policy|remote desktop|password resets|hardware repair|software installation|network cabling|wireless networks|wi-fi|printers|help desk tickets|end-user support|user accounts|azure ad|entra id|okta|sharepoint online|sql server|splunk|wireshark|nagios|siem|patch management|backups|disaster recovery|cloud storage|restful apis|rest apis|api integration|unit tests|git|github|code reviews|google sheets|xero|concur|sap concur|bill.com|expensify|microsoft dynamics|dynamics 365|accounts reconciliation|vendor statements|payment batches|check runs|ach payments|1099 reporting|1099 filing|w-9s|sales tax returns|general ledger entries|trial balance|balance sheets|income statements|bank deposits|petty cash|credit cards|corporate cards|credit card reconciliation|loan servicing|customer due diligence|suspicious activity reports|cash counting|currency counting|cash limits|atm balancing|financial planning|investment accounts|portfolio analysis|tax preparation software|prep lists|mise en place|flat-top|flat top|broiler|convection oven|pizza oven|steam table|cold prep|hot line|grill station|saute station|fry station|salad station|banquet service|coffee brewing|food labeling|first in, first out|fifo|food temperatures|walk-in coolers|liquor inventory|bar inventory|wine list|floor plans|tableside service|dish pit|trip logs|electronic logs|logbooks|bill of ladings|dvir|pre-trip checks|vehicle logs|route planning software|delivery apps|refrigerated freight|loading ramps|pallet jack operation|straps|chains|cargo securement|passenger safety|student safety|two-way radio|hvac systems|ductless systems|gas lines|gas furnaces|copper pipe|pex|sewer lines|snake drains|sump pumps|garbage disposals|toilets|faucets|cabinet installation|crown molding|table saw|miter saw|nail guns|laser level|estimates|job estimates|material takeoffs|bids|spray equipment|caulking|weed control|mowing|pruning|chainsaws|mulching'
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

  // Plain English words that are also names of products or languages: they count only when written as a name (capital, not opening a sentence).
  var NAMES = new Set(('access|aloha|drake|encompass|asana|bash|canvas|chef|cisco|confluence|express|flask|french|gemini|greenhouse|intercom|lambda|lever|lightspeed|llama|looker|' +
    'manhattan|micros|notion|oracle|outlook|pandas|pardot|pendo|puppet|ruby|rust|scala|sketch|slack|spark|spring|square|stripe|swift|toast|windows|workday|zoom|' +
    'amplitude|claude|copilot|toast pos').split('|'));
  // Ordinary words that are a skill in one place and plain English in another: they count only inside a list or under requirements, never on their own in a sentence.
  var LISTED = new Set(('appeals|bagging|denials|labeling|watches|weighing|gutters|towing|replication|failover|attendance|bread|cabinets|cheese|countertops|crowns|doors|dough|extractions|fillings|financing|freezer|gravel|impressions|layout|luggage handling|parcels|phishing|quizzes|routers|sauces|shaping|shuttle|tarps|trim|vendors|wine|asphalt|agile|timesheets|cold storage|grinders|alignments|assessments|audits|backing|baking|bathing|billing|brakes|cash flow|catering|charting|cleaning|collections|concrete|curriculum|' +
    'databases|deposits|displays|dispatch|dressing|feeding|filing|flooring|framing|grilling|grinding|hosting|injections|laundry|manhattan|mills|packing|painting|' +
    'pastry|picking|plating|receiving|recipes|refunds|registers|reservations|roofing|rigging|sales floor|servers|shipping|spreadsheets|staging|stocking|suspension|' +
    'switches|transfers|triage|tutoring|typing|vault|onboarding|coaching|recruiting|compliance|logistics|purchasing|negotiation|auditing|forecasting|' +
    'budgeting|backups|bids|chains|estimates|freight|fulfillment|hygiene|lighting|medications|printers|scales|signage|straps|toilets|panels|register|housekeeping|sanitation|scripting|ticketing|wiring|conduit|grill|cocktails|dolly|tooling|dispatching|safety training').split('|'));
  // Short forms that are not capitals-only.
  var ANY_CASE = new Set('sql aws css seo gcp php dbt sap etl git'.split(' '));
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
  var LABEL = { 'linux': 'Linux', 'powershell': 'PowerShell', 'javascript': 'JavaScript', 'typescript': 'TypeScript', 'powerpoint': 'PowerPoint', 'quickbooks': 'QuickBooks', 'github actions': 'GitHub Actions',
    'node.js': 'Node.js', 'postgresql': 'PostgreSQL', 'mysql': 'MySQL', 'hubspot': 'HubSpot', 'power bi': 'Power BI', 'bigquery': 'BigQuery', 'servsafe': 'ServSafe' };

  var KNOWN = new Set(SKILLS.concat(['medications', 'panels', 'register', 'msn', 'g-code', 'vitals', 'soap notes']));
  ['c#', 'react.js', 'vue.js', 'asp.net'].forEach(function (s) { KNOWN.add(s); });
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  // Longest first, so "inventory management" wins over "inventory".
  var FINDER = new RegExp('(^|[^A-Za-z0-9])(' + Array.from(KNOWN).filter(function (s) { return s !== 'go' && s !== 'r'; })
    .sort(function (a, b) { return b.length - a.length; }).map(function (s) { return esc(s).replace(/[ -]/g, '[ -]+') + (/[a-z]{3}$/.test(s) && !/s$/.test(s) && !NAMES.has(s) ? 's?' : /[a-z]{4}s$/.test(s) && !/(?:ss|ics|us|is)$/.test(s) && !NAMES.has(s) ? '?' : ''); }).join('|') + ')(?![A-Za-z0-9+#])', 'gi');
  var BY_FORM = {};
  KNOWN.forEach(function (s) { BY_FORM[s.replace(/[ -]+/g, ' ')] = s; });
  KNOWN.forEach(function (s) { var many = s.replace(/[ -]+/g, ' '); if (/[a-z]{4}s$/.test(s) && !/(?:ss|ics|us|is)$/.test(s) && !NAMES.has(s) && !BY_FORM[many.slice(0, -1)]) BY_FORM[many.slice(0, -1)] = s; });
  KNOWN.forEach(function (s) { var one = s.replace(/[ -]+/g, ' '); if (/[a-z]{3}$/.test(s) && !/s$/.test(s) && !BY_FORM[one + 's']) BY_FORM[one + 's'] = s; });

  var PREF = /\b(?:preferred|nice[- ]to[- ]haves?|bonus|a plus|desired|desirable|ideally|not required|good to have|would be (?:great|helpful))\b/i;
  var REQ = /\b(?:required|requirements?|must(?:[- ]haves?)?|minimum|mandatory|essential|basic qualifications|need to have|you have|you(?:'|’)ll need|you will need|what you(?:'|’)ll bring|what you bring)\b/i;
  var HEAD_REQ = /^\W*(?:(?:minimum|basic|key|job|required|essential)\s+)?(?:requirements?|qualifications?|must[- ]haves?|skills(?: and experience)?|what you(?:(?:'|’)ll| will)? (?:need|bring|have)|what we(?:'|’)re looking for|who you are|about you|you have)\W*$/i;
  var HEAD_PREF = /^\W*(?:preferred|nice[- ]to[- ]haves?|bonus|desired|desirable|good to have|pluses)\b.{0,40}$/i;
  var HEAD_ANY = /^\W*(?:(?:key |job )?(?:responsibilities|duties)|the role|what you(?:'|’)ll do|what you will do|about (?:us|the .*)|benefits?|perks|compensation|pay|how to apply|overview|summary|(?:job )?description|our .{0,25}|why .{0,30}|equal .*)\W*$/i;

  function isSkill(raw, word, before, after, level) {
    // An ordinary word counts under requirements, or when a comma, a slash or "and" puts it in a list with others.
    if ((LISTED.has(word) || LISTED.has(word + 's')) && level === 'mentioned' && !(/(?:[,\/&]|\b(?:and|or))\s*$/i.test(before) && /^\s*(?:[,.;\/&]|$|(?:and|or)\b)/i.test(after)) && !/^\s*,/.test(after)) return false;
    // "a landscaping company", "our logistics team": that is who they are, not what they ask for.
    if (/^\s+(?:company|companies|business|firm|industry|group|shop|store|department|team|center|options)\b/i.test(after) && level === 'mentioned') return false;
    if (word === 'scheduling' && /flexible\s*$/i.test(before)) return false;
    if (word === 'excel') return raw === 'Excel' && (!/^\s+(?:in|at|as|within|with)\b/.test(after) || /\b(?:advanced|intermediate|microsoft|ms|strong|basic|in|with|using)\s*$/i.test(before));
    // "Network+" is one certificate, "network" is not: a plus, a digit or a slash after the word means it is part of a longer name.
    if (/^[+\/&][A-Za-z]?/.test(after) && !/^\/[A-Za-z]/.test(after)) return false;
    // "- Bash scripting" and "- Git" are list items; "Access to reliable transport" and "Express interest" open a sentence.
    if (NAMES.has(word)) return /^[A-Z]/.test(raw) && (!/(?:^|[.!?:•*]\s*|^\s*[-–]\s*)$/.test(before) || (level !== 'mentioned' && /^\s*(?:$|[,;\/(]|(?:and|or) [a-z]*[A-Z]|(?:experience|scripting|skills?|certifi\w+|required|preferred|is|or similar)\b)/.test(after)));
    // Three letters or fewer (RN, CDL, BLS): only as capitals.
    if (/^[a-z]{2,3}$/.test(word) && !ANY_CASE.has(word)) return raw === raw.toUpperCase();
    return true;
  }

  // Certificates and licenses by their full name. The whole name is kept: "CompTIA Network+", never just "CompTIA".
  var CERTS = new RegExp('(?:^|[^A-Za-z0-9])(' + [
    'CompTIA (?:A|Network|Security|Server|Cloud|Linux|Project|Data|CySA|PenTest|CASP)\\+(?: ?/ ?(?:Network|Security)\\+)*', 'CompTIA (?:ITF|CASP)\\+?', '(?:Network|Security|Server|Linux|CySA|Cloud)\\+', 'A\\+(?= cert)',
    'AWS Certified(?: [A-Z][a-z]+){1,4}', 'AWS certifications?', '(?:Microsoft|Azure|Google Cloud|Salesforce|Cisco|Kubernetes) [Cc]ertifications?', 'CCN[AP]', 'CISSP', 'CISM', 'CISA', 'CEH', 'ITIL(?: ?v?[34])?(?: Foundations?)?', 'PMP', 'CAPM', 'CSM', 'MCSA',
    'ServSafe(?: (?:Food )?(?:Manager|Handler|Alcohol|Protection Manager)s?)?', '[Ff]ood [Hh]andler(?:[’\']?s)?(?: (?:card|permit|certificate|certification|license))?', '[Ff]ood (?:[Ss]afety|[Pp]rotection) (?:[Mm]anager )?[Cc]ertifica(?:te|tion)', 'TIPS(?=[ -][Cc]ert)', '(?:TIPS|TABC|RBS) [Cc]ertifi(?:ed|cation)', 'TABC', '(?:alcohol|liquor) (?:server|service) (?:permit|certification|license)',
    'OSHA[ -]?(?:10|30)(?:[ -]?[Hh]our)?', '(?:EPA )?(?:Section )?608(?: Universal| Type I{1,3})?(?: certifi(?:ed|cation))?', 'EPA (?:Section )?608(?: Universal)?', 'NATE(?=[ -][Cc]ert)', 'NATE [Cc]ertifi(?:ed|cation)', 'ASE(?: Master)?(?: [Tt]echnician)?(?: [Cc]ertifi(?:ed|cations?))', 'AWS D1\\.\\d', 'NCCER', 'NCCCO', '[Jj]ourneyman(?:[’\']s)?(?: (?:electrician|plumber|plumbing|electrical|HVAC))?(?: (?:license|card|certificate))', '[Mm]aster (?:electrician|plumber)(?: license)?', '(?:HVAC|electrical|plumbing|contractor[’\']?s?) (?:license|certification)',
    '[Ff]orklift (?:certifi(?:ed|cation|cate)|license|operator certifi(?:cate|cation))', '(?:[Cc]lass [ABC] )?CDL(?:[- ](?:[Cc]lass )?[ABC]\\b)?(?: license| permit)?', '[Cc]ommercial [Dd]river[’\']?s? [Ll]icense', '(?:[Hh]az[Mm]at|HAZMAT|[Tt]anker|[Pp]assenger|[Ss]chool [Bb]us|[Dd]oubles(?:/| and )[Tt]riples|[Aa]ir [Bb]rake)s? endorsements?', 'TWIC(?: card)?', '(?:DOT )?[Mm]edical [Cc]ard', 'DOT [Pp]hysical',
    'BLS(?:/CPR)?(?: certifi(?:ed|cation))?', 'ACLS', 'PALS', 'NRP', 'TNCC', 'CCRN', 'CEN', 'CPR(?: ?(?:/|and|&) ?(?:AED|[Ff]irst [Aa]id))?(?: certifi(?:ed|cation))?', '[Ff]irst [Aa]id(?: ?(?:/|and|&) ?CPR)?(?: certifi(?:ed|cation))', 'RN(?: license)?', '[Rr]egistered [Nn]urse license', 'LPN(?: license)?', 'LVN', 'CNA(?: (?:license|certification|certificate))?', '[Cc]ertified [Nn]ursing [Aa]ssistant', 'CMA', 'RMA', 'CCMA', 'CPhT', 'PTCB', '[Pp]harmacy [Tt]echnician (?:license|certification|registration)', 'CPC', 'CCS', 'RHIT', '[Pp]hlebotomy certification',
    'CPA(?: license)?', 'CFA', 'CFP', 'CMA', 'EA', '[Ee]nrolled [Aa]gent', 'NMLS(?: (?:license|registration|number))?', '[Ss]eries (?:6|7|24|63|65|66)(?:(?:, |,? and |/)(?:6|7|24|63|65|66))*(?: licenses?)?', 'SHRM-(?:CP|SCP)', 'S?PHR', '[Nn]otary [Pp]ublic(?: commission)?', '(?:[Ll]ean )?[Ss]ix [Ss]igma(?: (?:[Gg]reen|[Bb]lack|[Yy]ellow) [Bb]elt)?', '(?:[Ll]ife|[Pp]roperty and [Cc]asualty|[Pp]roperty & [Cc]asualty|P&C|[Ii]nsurance) (?:insurance )?license',
    '(?:[Vv]alid |[Cc]urrent )?(?:[Ss]tate )?[Tt]eaching (?:certificate|certification|license|credential)', '(?:[Ee]arly [Cc]hildhood |[Ss]pecial [Ee]ducation |ESL )(?:certificate|certification|endorsement|license)', '[Cc]hild [Dd]evelopment [Aa]ssociate(?: \\(CDA\\))?', 'CDA(?: credential)?', '[Pp]araprofessional certifi(?:cate|cation)', 'ParaPro', 'Praxis',
    '[Gg]uard card', '[Ss]ecurity (?:guard )?license', '[Pp]esticide applicator license', '[Ss]ecurity clearance', '[Ss]ecret clearance'
  ].join('|') + ')(?![A-Za-z0-9])', 'g');

  // Any certificate, license or permit by the words around it: "substitute teaching permit", "TESOL or TEFL certificate".
  var PAPER = /(?:[A-Za-z][\w'’+-]*(?: \([A-Z]\))?(?:\/[A-Za-z][\w'’+-]*)? (?:and |or )?){1,5}(?:certifications?|certificates?|licenses?|permits?|credentials?|endorsements?|clearance)\b/g;
  var PAPER_LEAD = /^(?:.*\b(?:with|have|hold|holds|holding|obtain|get|an?|the|valid|current|active|required|requires|including|be|must|your|our|of|is|any|need|needs|to|for|helpful|preferred|unrestricted|plus)\s+)/i;
  // Product names: "payroll in Gusto", "using IT Glue", "(Fortinet, SonicWall)". Only where a tool is being named, never a place or a company.
  var TOOL_CUE = /\b(?:using|use|uses|software like|tools? like|such as|systems? like|programs? like|platforms? like|(?:[Pp]ayroll|[Ii]nvoices|[Ii]nvoicing|[Oo]rders|[Tt]ickets|[Tt]icketing|[Rr]ecords|[Cc]harting|[Ss]cheduling|[Dd]ocumentation|[Rr]eports|[Bb]ooks|[Dd]ata|[Ll]oans|[Ff]iles|[Bb]udgets|[Ee]xperience|proficien\w+|knowledge|familiar\w*|skills?|certified|trained|timesheets|gradebook) (?:in|with|on|of))\s+((?:[A-Z][\w+#.]*(?:[ -][A-Z][\w+#.]*){0,3})(?:(?:, (?:and |or )?| and | or )[A-Z][\w+#.]*(?:[ -][A-Z][\w+#.]*){0,3})*)/g;
  var PAREN = /\(((?:[A-Z][\w+#.\/-]*(?: [A-Z0-9][\w+#.]*){0,2})(?:(?:, (?:and |or )?| and | or )[A-Z][\w+#.\/-]*(?: [A-Z0-9][\w+#.]*){0,2})+)\)/g;
  // Capital short forms in a requirement (VLAN, TRID, FHA) are nearly always a skill. These are not.
  var SHORT = /(?:^|[^A-Za-z0-9-])([A-Z]{3,5}s?)(?![A-Za-z0-9+-])/g;
  var NOT_SHORT = /^(?:USA|LLC|PTO|EOE|GED|EEO|AND|THE|FOR|NOT|ALL|MUST|WITH|YOU|ARE|OUR|PER|DAY|MON|TUE|WED|THU|FRI|SAT|SUN|LBS|MVR|DOE|ASAP|FAQ|CEO|CFO|COO|CTO|INC|DOT|TBD|HMO|FSA|HSA|PPO|ADA|AAP|VEVRA|NOW|HOT|NEW|PAY|JOB|ONLY|PLUS|EST|CST|PST|BOH|FOH|OTR|WPM|MPH|HIPAA?)$/;
  var NOT_TOOL = /^(?:I|A|The|We|You|Our|Your|This|That|English|Spanish|Bilingual|Mondays?|Tuesdays?|Wednesdays?|Thursdays?|Fridays?|Saturdays?|Sundays?|Weekends?|Holidays?|Nights?|January|February|March|April|May|June|July|August|September|October|November|December|Alabama|Alaska|Arizona|Arkansas|Colorado|Connecticut|Delaware|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|Jersey|Mexico|York|Carolina|Dakota|Oklahoma|Oregon|Pennsylvania|Rhode|Tennessee|Utah|Vermont|Virginia|Washington|Wisconsin|Wyoming|Must|Experience|Requirements?|Preferred|Tier|Level|Grade|Grades|State|United|Texas|California|Florida|Ohio|High|Bachelor\S*|Associate\S*|Master\S*|GED|Type|Class|Pay)$/;

  // Everyday tasks in the posting's own words: "schedule meetings", "load and unload trailers", "pull wire".
  var DO = 'answer|schedule|book|file|verify|process|reconcile|prepare|load|unload|pack|pick|stock|restock|apply|operate|pull|install|repair|replace|troubleshoot|test|inspect|draft|enter|count|set up|build|plan|administer|collect|dispense|deliver|receive|label|image|configure|reset|review|audit|post|balance|ring up|wrap|bend|weld|solder|cut|grade|write|teach|lead|order|clean|sanitize|sterilize|maintain|update|track|run|take|create|assemble|calibrate|document|record|chart|transport|draw|change|drive|greet and seat|serve|mix|cook|break down|plate|portion|date|code|bill|approve|open|close|fix|check in|scan|sort|palletize|stage|tutor|diagnose|service|mount|hang|frame|sand|paint|clean|fill|refill|dispatch|collate|index|assess|screen|monitor|onboard|recruit|train|coach|issue|submit|research|analyze|forecast|negotiate|migrate|deploy|debug|patch|back up|sew|trim|slice|bake|knead|shape|scale|steam|brew|pour|garnish|change|bathe|feed|lift and transfer|supervise|proctor|grade';
  function ing(v) {
    if (v.indexOf(' ') > 0) return v.replace(/^(\w+)/, function (w) { return ing(w); });
    if (/^(?:cut|run|scan|wrap|trim|set|plan|stop|tag|sew)$/.test(v) && v !== 'sew') return v + v.slice(-1) + 'ing';
    return (/[^e]e$/.test(v) ? v.slice(0, -1) : v) + 'ing';
  }
  // Too loose to start a duty with any object ("lead projects", "run food"): they still count with a known one ("run payroll").
  var LOOSE = /^(?:lead|run|document|monitor|take|plan|create|change|close|open|order|enter|drive|cut|answer|clean|build|record|issue|service|research|date|code|track|count|apply|update|set up|serve|review|use|slice|train|coach|shape|fill|submit|train|stock|post|write|bill|test|scale|sort|hang)$/;
  function verbs(list) { return list.concat(list.map(ing)).join('|'); }
  var DO_ALL = verbs(DO.split('|')), DO_TIGHT = verbs(DO.split('|').filter(function (v) { return !LOOSE.test(v); }));
  var END = '(?=\\s*(?:[,.;:()/]|$|\\b(?:and|or|for|in|on|with|to|at|from|using|per|before|after|during|as|that|so|by|while|into|of|through|within|each|daily|weekly|accurately|quickly|safely)\\b))';
  var IT = 'phones?|phone calls|calls|inbound calls|meetings|conferences|travel|appointments|orders|work orders|purchase orders|payments|returns|refunds|exchanges|invoices|statements|accounts|accounts payable|expense reports|reports|records|files|charts|trailers|trucks|pallets|boxes|shelves|displays|registers?|cash|cash drawers|tills?|the till|the drawer|deposits|sales|sales reports|inventory|wire|cable|conduit|panels|fixtures|lighting|outlets|circuits|equipment|machines|machinery|vital signs|vitals|medications|insurance|insurance coverage|specimens|samples|blood|dressings|catheters|lesson plans|lessons|meals|dishes|food|ingredients|proteins|recipes|menus|drinks|cocktails|coffee|food orders|laptops|computers|workstations|passwords|tickets|software|servers|networks|printers|payroll|taxes|tax returns|journal entries|loans|loan applications|applications|claims|checks|vehicles|routes|deliveries|packages|freight|minutes|meeting minutes|notes|correspondence|letters|mail|supplies|labels|shipping labels|tires|brakes|oil|pipes?|pipe|drains|water heaters|fixtures|walls|cabinets|concrete|forms|spreadsheets|databases?|calendars|schedules|budgets|forecasts|contracts|grades|grade books|papers|small groups|reading groups|parent conferences|behavior|progress|assessments|tests|state tests|circle time|activities|art projects';
  var TASKS = new RegExp('(?:^|[^A-Za-z])((?:' + DO_ALL + ')(?:,? (?:and|or|&) (?:' + DO_ALL + '))?(?: (?:the|a|all))?(?: (?!and |or |for |with |to |in |on |our |your |their |new |daily |great )[a-z-]+){0,2}? (?:' + IT + '))(?![A-Za-z-])' + END, 'gi');
  // The same verbs with any short object, but only where a duty starts: a bullet, "will", "to", or the next item of a list of duties.
  var DUTY = new RegExp('(?:^\\W*|\\b(?:will|to|and|or|include|includes|duties:|responsibilities:)\\s+|[,;:]\\s+(?:and\\s+)?)((?:' + DO_TIGHT + ')(?: (?:and|or) (?:' + DO_TIGHT + '))? ((?:(?:the|a|an|all) )?[a-z][a-z’\'-]+(?: [a-z][a-z’\'-]+){0,2}?))' + END, 'gi');
  var ANY_DO = new RegExp('^(?:' + DO_ALL + ')$', 'i');
  var RATE = /\b(?:type|typing)(?: (?:speed(?: of)?|at least|of))? \d{2,3}\+? ?(?:wpm|words per minute)\b/gi;

  // Conditions a resume cannot "match by keyword": shown on their own small line.
  var NUM = '(?:\\d{1,2}|one|two|three|four|five|six|seven|eight|ten)';
  var ASKS = [
    new RegExp('\\b(?:(?:at least|minimum(?: of)?|a minimum of) )?' + NUM + '(?: ?(?:-|–|to) ?\\d{1,2})?\\+?(?: or more)?(?: ?\\(\\d\\))? ?\\+? ?(?:years?|yrs?|months?)(?:[’\']|\\b)(?! old| or older| and older| of age)', 'i'),
    /\b(?:high school diploma(?:(?: or|\/) ?(?:GED|equivalent))*|GED|associate(?:[’']?s)? degree(?: in [a-z]+(?: (?:engineering|sciences?|administration|education|studies|arts|management|technology|systems|justice|work|health|nursing|development|accounting|marketing|design))?)?|associate[’']s|(?:bachelor|master)[’']?s?(?: degree)?(?: in [a-z]+(?: (?:engineering|sciences?|administration|education|studies|arts|management|technology|systems|justice|work|health|nursing|development|accounting|marketing|design))?(?:(?:, [a-z]+(?: (?:engineering|sciences?|administration|education|studies|arts|management|technology|systems|justice|work|health|nursing|development|accounting|marketing|design))?)*,? or (?:an? )?(?:(?:related|similar) field|[a-z]+(?: (?:engineering|sciences?|administration|education|studies|arts|management|technology|systems|justice|work|health|nursing|development|accounting|marketing|design))?))?)?|college degree)\b/i,
    /\b(?:lift|lifting|carry|move)(?:ing)?(?:,? (?:and|or|\/) ?(?:carry|move|push|pull|lift)(?:ing)?)*(?: (?:up to|at least|over|boxes up to|items up to|packages up to|loads up to))? \d{2,3}\+? ?(?:lbs?\b\.?|pounds)/i,
    /\b(?:stand(?:ing)?(?: and walk(?:ing)?)?|on your feet) (?:for )?(?:long periods|extended periods|(?:up to |the |an )?(?:entire |full |\d{1,2}[- ]hours?(?: at a time)?|\d{1,2} hours|\d{1,2}-hour shifts?|all day)(?:shift)?)/i,
    /\b(?:rotating|overnight|night|evening|weekend|early morning|morning|day|swing|graveyard|split|first|second|third|1st|2nd|3rd|\d{1,2}[- ]hour)(?:(?:,? (?:and|or|\/) ?|, ?)(?:rotating|overnight|night|evening|weekend|holiday|morning|day|second|third|2nd|3rd))* (?:shifts?|availability|hours|rotation)\b/i,
    /\b(?:(?:some |occasional |most |every other |alternating )?(?:nights|evenings|weekends|weekend days|holidays)(?:(?:,| and| or|, and|, or) (?:some )?(?:nights|evenings|weekends|holidays))*)\b/i,
    /\b(?:(?:some|occasional|every other|every|most|rotating) )(?:weekend|saturday|sunday)s?(?: work)?\b|\b(?:saturdays?|sundays?)(?: (?:and|or) (?:saturdays?|sundays?|holidays))? (?:work|availability|required|shifts?)\b/i,
    /\b(?:(?:\d{1,2}(?::\d\d)? ?(?:am|pm|a\.m\.|p\.m\.)?) ?(?:-|–|to) ?(?:\d{1,2}(?::\d\d)? ?(?:am|pm|a\.m\.|p\.m\.)?),? )?(?:mon|tues?|wednes|thurs?|fri|satur|sun)(?:day)? ?(?:-|–|to|through) ?(?:mon|tues?|wednes|thurs?|fri|satur|sun)(?:day)?(?:,? \d{1,2}(?::\d\d)? ?(?:am|pm)? ?(?:-|–|to) ?\d{1,2}(?::\d\d)? ?(?:am|pm)?)?/i,
    /\bTB test\b/i, /\b(?:stand|on your feet) (?:on your feet )?(?:all (?:shift|day)|for (?:a |the )?(?:full |entire )?(?:shift|day))\b/i,
    /\bon[- ]call(?: (?:rotation|shifts?|duty|schedule|coverage))?/i, /\bovertime\b/i,
    /\b(?:valid |current |clean )?(?:state )?driver[’']?s[’']? license\b/i, /\b(?:clean |good |acceptable |safe |satisfactory )(?:driving record|MVR|motor vehicle record)\b/i, /\breliable transportation\b/i,
    /\b(?:up to )?\d{1,3}(?: ?(?:-|–|to) ?\d{1,3})? ?% (?:(?:overnight|local|regional) )?travel\b|\b(?:(?:some|occasional|frequent|regular|overnight|local|regional|light) )?travel (?:up to |about |approximately )?\d{1,3} ?%|\b(?:some|occasional|frequent|regular|overnight) travel\b|\btravel (?:between|to) (?:sites|locations|job sites|stores|branches|schools|client sites)\b|\b(?:willing|able) to travel\b/i,
    /\b(?:criminal )?background(?:,? (?:and|or|&) (?:credit|drug|reference))? (?:checks?|screening|investigation)\b/i, /\b(?:some |occasional )(?:evenings|late days|nights)\b/i, /\b\d{1,2}(?::\d\d)? ?p\.?m\.? ?(?:-|–|to) ?\d{1,2}(?::\d\d)? ?a\.?m\b/i, /\b(?:about |up to )?\d{2}(?:-\d{2})? hours (?:a|per) week\b/i, /\b(?:immunization (?:records?|proof)|proof of (?:immunization|vaccination)|TB (?:screening|test))\b/i, /\b\d{2} college credit(?: hour)?s\b/i, /\b(?:pre-employment )?drug (?:test|screen|screening|testing)\b/i, /\bfingerprint(?:ing| clearance)?\b/i,
    /\b(?:at least|minimum age(?: of)?|must be(?: at least)?) (?:18|19|21|23|25)(?: years? (?:old|of age))?(?: or older)?\b|\b(?:18|19|21|23|25)(?: years? (?:old|of age))? (?:or|and) older\b|\b(?:18|19|21|23|25)\+(?! ?(?:years?|yrs?|months?|lbs?|hours?|minutes?|people|students|stores|locations|employees|vehicles|pounds|miles|teams?) (?!old))(?=\s|[.,;)]|$)/i
  ];
  // A perk or a company fact is not a condition: "paid holidays", "weekends off", "serving families for 30 years".
  var PERK = /\b(?:paid|off|no|never|closed|free|discount|bonus|double time|differential|401|insurance|pto|accrue|we offer|benefits?)\b/i;
  function asksIn(line, level) {
    var out = [];
    ASKS.forEach(function (re, i) {
      Array.from(line.matchAll(new RegExp(re.source, 'gi'))).forEach(function (m) {
      if (/(?:mon|tue)\w* ?(?:-|–|to|through) ?(?:thu|fri)/i.test(m[0])) return;
      var clause = line.slice(Math.max(0, m.index - 28), m.index + m[0].length + 22);
      if (i === 0 && !(level !== 'mentioned' || /experience|^\S+(?: or more)? (?:years?|months?) (?:in|as|of|with|[a-z]+ing)\b/i.test(line.slice(m.index, m.index + 60)))) return;
      if (i === 0 && /\b(?:for|over|nearly|past|last|celebrat\w*|serving|since) (?:the )?(?:past |last |over )?$/i.test(line.slice(0, m.index)) && !/experience/i.test(line.slice(m.index, m.index + 40))) return;
      var kind = /overtime/i.test(m[0]) ? 'overtime' : /shift|nights|evenings|weekend|holidays|on[- ]call|availability|saturday|sunday/i.test(m[0]) ? 'time' : '';
      if (kind && PERK.test(clause)) return;
      if (i === 5 && level === 'mentioned' && !/\b(?:must|work|available|availability|required|include|shift|schedule)\b/i.test(line)) return;
      if (kind === 'overtime' && level === 'mentioned') return;
      out.push(m[0].trim().replace(/[.,]$/, ''));
      });
    });
    return out;
  }

  // Short lists under requirements: "experience with server hardware, Linux, fiber and copper cabling".
  var CUE = /\b(?:experience(?:d)?|proficien(?:t|cy)|knowledge|familiar(?:ity)?|skill(?:ed|s)?|expertise|background|competen(?:t|cy)|comfortable|understanding|working|trained|fluen(?:t|cy)|hands-on|certified) (?:with|in|of|using|on)\s+|\b(?:ability to|able to|must|can) (?:use|operate|run|program|repair|install|read)\s+|^(?:[A-Za-z ]{0,30}(?:requirements?|qualifications?|skills?(?: needed)?|must[- ]haves?|needs?|preferred|nice to have|bonus|a plus)):\s*/gi;
  var SHARED = /^(?:cabling|wiring|systems?|equipment|tools|software|repairs?|maintenance|installation|handling|reporting|controls|engines|scanners|trucks|machines|welding|counts?|records|payments?|plumbing|carpentry|construction|displays|orders|instruction|assessments?|inspections?)$/i;
  var LEAD = /^(?:(?:a|an|the|some|any|all|strong|solid|basic|advanced|prior|previous|proven|excellent|good|great|working|hands-on|various|common|modern|other|similar|related|relevant|general|intermediate|extensive|deep|recent|current|valid|both|or|and|using|with|in|of|on|knowledge|experience|proficiency|proficient|familiarity|familiar|understanding|skills?|ability|able|to|use|operate|as|well)\s+)+/i;
  var TAIL = /\s+(?:skills?|experience|knowledge|ability|required|preferred|desired|helpful|needed|certification|a plus|is a plus|is required|is preferred|is helpful|a must|etc\.?|or similar|or equivalent|or better|principles|practices|techniques|concepts|software|programs?|tools?|platforms?)$/i;
  // One of these in a list item means it is not the name of a skill.
  var NOT = /\b(?:our|your|we|you|who|that|this|these|their|them|it|is|are|was|be|been|will|would|can|may|must|have|has|had|years?|yrs?|months?|weeks?|days?|hours?|shifts?|weekends?|nights?|evenings?|holidays?|lbs?|pounds|team|teams|people|person|others|customers|clients|guests|patients|students|children|families|staff|environment|environments|setting|settings|role|roles|field|fields|industry|company|store|office|warehouse|kitchen|hospital|school|clinic|degree|diploma|ged|equivalent|minimum|able|ability|willing|willingness|attitude|attention|detail|details|communication|communicator|verbal|written|interpersonal|organizational|organized|organization|organizing|teamwork|leadership|problem|problems|problem-solving|solving|multitask|multitasking|multi-tasking|time|priorities|pressure|deadlines|pace|fast|fast-paced|reliable|reliability|dependable|punctual|positive|friendly|professional|professionalism|honest|integrity|motivated|self-starter|flexible|flexibility|passion|passionate|energetic|english|background|check|drug|license|record|transportation|travel|age|older|lift|lifting|stand|standing|walk|bend|kneel|climb|physical|benefits|pay|salary|least|plus|either|similar|every|each|new|high|volume|busy|entry|high-volume|work|working|job|jobs|position|full-time|part-time|and|or|not|no|from|at|by|for|as|if|when|while|within|across|over|under|up|then|than|but|so|more|most|very|also|etc|such|like|internship|internships|science|retail|grocery|bootcamp|management|related|smartphone|without|help|safe|tight|stockroom|welder|treatment|rooms|computer|computers|options|area|areas|bit|lot|kind|type|types|great|love|interest|practice|practices|private|public|local|state|federal|industry|including|include|includes|using|use|used|to)\b/i;
  var NOT_IN_TASK = /\b(?:that|which|who|this|it|you|we|us|safe|good|more|other|people|team|customer|guest|company|is|are|be|will|time)\b/;
  function listsIn(line, taken) {
    var out = [], m;
    CUE.lastIndex = 0;
    while ((m = CUE.exec(line)) !== null) {
      var rest = line.slice(m.index + m[0].length).split(/[.;:()!?]|\s[-–—]\s|\b(?:who|that|which|while|when|because|so that|in order|is required|are required|is preferred|required|preferred)\b/)[0];
      var parts = rest.split(/\s*,\s*(?:and\s+|or\s+)?/), items = [];
      parts.forEach(function (p) {
        var two = p.split(/\s+(?:and|or|&)\s+/);
        for (var i = 0; i < two.length; i++) {
          var a = two[i].trim(), b = (two[i + 1] || '').trim().split(/\s+/);
          // "fiber and copper cabling" is one item: the last word belongs to both.
          if (two[i + 1] && /^[a-z-]+$/i.test(a) && b.length === 2 && SHARED.test(b[1])) { items.push(p.trim()); break; }
          items.push(a);
        }
      });
      // One item after a cue is often plain talk ("experience in retail"); a list of two or more is what people write skills in.
      if (items.length > 1) items.forEach(function (raw) {
        var x = raw.replace(LEAD, '').replace(TAIL, '').replace(TAIL, '').replace(/^["“]|["”]$/g, '').trim();
        var n = x.split(/\s+/).length, core = x.replace(/\s+(?:and|or|&)\s+/, ' ');
        if (!x || x.length < 3 || n > 4 || NOT.test(core) || x.split(' ').some(function (w) { return NOT_TOOL.test(w); }) || /^[\d$]/.test(x) || STOP.has(x.toLowerCase()) || /(?:ly|ing to)$/i.test(x)) return;
        if (n === 1 && !/^[A-Z]/.test(x) && x.length < 5) return;
        if (taken.some(function (w) { return flat(x).indexOf(flat(w)) >= 0 || flat(w).indexOf(flat(x)) >= 0; })) return;
        out.push(x);
      });
      CUE.lastIndex = Math.max(CUE.lastIndex, m.index + m[0].length);
    }
    return out;
  }

  // A short line under requirements is a requirement, even when no list of ours knows its name: "Balayage and highlights", "Night audit".
  var SOFT = /\b(?:bonus|campus|boots|assistance|stairs|supervisory|crawl|authorized|authorization|eligible|eligibility|citizen|resident|ethic|personality|smile|reference|references|resume|cover|letter|portfolio|legally|legal right|comfortable|eager|willingly|judgment|punctuality|initiative|integrity|respectful|patience|empathy|creative|creativity|independent|independently|thinker|thinking|learner|habits|appearance|bilingual|shoes|smart|curious|commitment|sense|humor|responsible|trustworthy|player|courteous|compassion|compassionate|proof|vaccinated|vaccination|availability|available|open|schedule|start|immediately|hire|hired|week|month|year)\b/i;
  function itemsIn(line, found) {
    var body = line.replace(/^[\s\-–•*·]+/, '').replace(/\([^)]*\)/g, ' ').replace(/[.;]\s*$/, '').trim();
    if (body.split(/\s+/).length > 10 || /[:;.!?]\s/.test(body) || HEAD_REQ.test(line) || HEAD_PREF.test(line) || HEAD_ANY.test(line)) return;
    var parts = body.split(/\s*,\s*(?:and\s+|or\s+)?|\s+(?:and|or|&)\s+/);
    // "Manual and automated testing": the first word needs the last one.
    var pair = body.match(/^([A-Za-z-]+) (?:and|or) [a-z-]+ ([a-z]+)$/);
    if (pair && (SHARED.test(pair[2]) || /^(?:testing|training|sales|therapy|services?|cleanings?|lines?|tests?)$/.test(pair[2])) && !NOT.test(body.replace(/ (?:and|or) /, ' ')) && !SOFT.test(body) && !found.some(function (f) { return flat(body).indexOf(flat(f.word)) >= 0; })) { found.push({ word: body.toLowerCase(), raw: body }); return; }
    parts.forEach(function (raw, k) {
      var x = raw.split(/\s+(?:in|with|using|for|on|at|to|from|as|is|are|by|such)\b/)[0].replace(LEAD, '').replace(TAIL, '').replace(TAIL, '').trim(), n = x.split(/\s+/).length;
      // A tool named after it stands on its own: "legal research in Westlaw or LexisNexis".
      var tool = k || / /.test(raw) ? raw.match(/\s(?:in|with|using|on)\s+([A-Z][\w.+#]+(?: [A-Z][\w.+#]+)?)$/) : null;
      if (tool && !tool[1].split(' ').some(function (w) { return NOT_TOOL.test(w); }) && !NOT.test(tool[1]) && !SOFT.test(tool[1]) && !found.some(function (f) { return flat(f.word).indexOf(flat(tool[1])) >= 0 || flat(tool[1]).indexOf(flat(f.word)) >= 0; })) found.push({ word: tool[1].toLowerCase(), raw: tool[1], cert: true });
      if (n === 1 && /\s(?:in|with|using|for|on|at|to|from|as|is|are|by|such)\b/.test(raw)) return;
      if (/\s{2}/.test(raw) || x.length < 4 || n > 4 || !/^[A-Za-z][A-Za-z0-9 .'’+#\/-]*$/.test(x) || NOT.test(x) || SOFT.test(x) || PAPER_WORDS.test(x) || STOP.has(x.toLowerCase()) || /ly$/i.test(x) || x.split(' ').some(function (w) { return NOT_TOOL.test(w); })) return;
      var inside = found.filter(function (f) { return flat(x).indexOf(flat(f.word)) >= 0 || flat(x).indexOf(flat(f.raw)) >= 0 || flat(f.word).indexOf(flat(x)) >= 0; });
      // The fuller name wins over one plain word of it: "irrigation repair", not "irrigation".
      var short = inside.length === 1 && /^[A-Z]{2,5}$/.test(inside[0].raw) && !ANY_CASE.has(inside[0].word) && new RegExp('^[A-Z][a-z]+ ' + esc(inside[0].raw) + '$').test(x);
      if (short) { inside[0].word = x.toLowerCase(); inside[0].raw = x; } else if (inside.length === 1 && !inside[0].cert && !inside[0].task && inside[0].word.indexOf(' ') < 0 && n > 1 && n < 4 && flat(x).indexOf(flat(inside[0].raw)) >= 0 && !NAMES.has(inside[0].word) && !LABEL[inside[0].word] && !/[A-Z].*[A-Z]/.test(inside[0].raw)) {
        inside[0].word = x.toLowerCase(); inside[0].raw = x;
      // "installing and repairing pumps": a lone word before "and" may belong to the next one, so a short plain word is let go.
      } else if (!inside.length && (n > 1 || /^[A-Z]/.test(x) || parts.length > 1 && x.length > 4)) found.push({ word: x.toLowerCase(), raw: x });
    });
  }
  var PAPER_WORDS = /\b(?:certifi\w+|licen[cs]e\w*|permits?|cards?|credentials?|endorsements?|clearance)\b/i;

  function skillsIn(line, level, seen) {
    var out = [], rest = line, m;
    // Full certificate names first, blanked out so a part of one is never read as a skill of its own.
    CERTS.lastIndex = 0;
    while ((m = CERTS.exec(line)) !== null) {
      var full = m[1].trim(), from = m.index + m[0].length - m[1].length;
      out.push({ word: full.toLowerCase().replace(/\s+/g, ' '), raw: full, cert: true });
      rest = rest.slice(0, from) + ' '.repeat(m[1].length) + rest.slice(from + m[1].length);
    }
    var body = rest;
    FINDER.lastIndex = 0;
    while ((m = FINDER.exec(body)) !== null) {
      var word = BY_FORM[m[2].toLowerCase().replace(/[ -]+/g, ' ')], at = m.index + m[1].length;
      if (word && isSkill(m[2], word, body.slice(0, at), body.slice(at + m[2].length), level)) {
        var joined = body.slice(0, at).match(/(?:^|[,(]\s*|\b(?:with|of|in|and)\s+)([a-z]+ (?:and|or) )$/);
        if (joined && /^[a-z]+ [a-z]+$/.test(word) && SHARED.test(word.split(' ')[1]) && !NOT.test(joined[1].split(' ')[0]) && !STOP.has(joined[1].split(' ')[0])) {
          out.push({ word: joined[1] + word, raw: joined[1] + m[2] });
        } else if (out.length && LISTED.has(out[out.length - 1].word) && out[out.length - 1].end === at - 1 && body.charAt(at - 1) === ' ' && word.indexOf(' ') < 0) {
          var one = out[out.length - 1];
          one.word += ' ' + word; one.raw += ' ' + m[2]; one.end = at + m[2].length;
        } else if (!(LISTED.has(word) && out.length && /[A-Za-z0-9+#]\s$/.test(body.slice(0, at)) && out[out.length - 1].end === at - 1)) out.push({ word: word, raw: m[2], end: at + m[2].length });
        rest = rest.slice(0, at) + ' '.repeat(m[2].length) + rest.slice(at + m[2].length);
      }
    }
    var add = function (x, cert) {
      x = x.trim();
      if (!x || out.some(function (f) { return flat(f.word).indexOf(flat(x)) >= 0; })) return;
      out = out.filter(function (f) { return flat(x).indexOf(flat(f.word)) < 0; });
      out.push({ word: x.toLowerCase(), raw: x, cert: cert });
    };
    (line.match(PAPER) || []).forEach(function (p) {
      p = p.replace(PAPER_LEAD, '').replace(PAPER_LEAD, '').replace(/^(?:and|or)\s+/i, '');
      if (/driver[’']?s?/i.test(p) && !/commercial|cdl/i.test(p) || p.split(' ').length < 2 || /^(?:state|professional|related|relevant|similar|other|business|industry)\s\w+$/i.test(p) || NOT.test(p.replace(/licenses?|record/gi, ' '))) return;
      add(p, true);
    });
    if (level !== 'mentioned' || /\b(?:using|use|in|with|on)\b/.test(body)) {
      [TOOL_CUE, PAREN].forEach(function (re, k) {
        if (k === 1 && level === 'mentioned') return;
        re.lastIndex = 0;
        while ((m = re.exec(body)) !== null) m[1].split(/, (?:and |or )?| and | or /).forEach(function (x) {
          x = x.replace(/[.]$/, '');
          if (x.length > 2 && !x.split(' ').some(function (w) { return NOT_TOOL.test(w); }) && !NOT_SHORT.test(x)) add(x, true);
        });
      });
    }
    if (level !== 'mentioned' && body !== body.toUpperCase()) {
      SHORT.lastIndex = 0;
      while ((m = SHORT.exec(body)) !== null) if (!NOT_SHORT.test(m[1])) add(m[1], true);
    }
    var words = body.split(/\s+/).filter(function (w) { return /[A-Za-z]{2}/.test(w); });
    if (level !== 'mentioned' && words.length > 3 && words.filter(function (w) { return /^[A-Z]/.test(w); }).length < words.length * 0.5) {
      Array.from(body.matchAll(/([,(\/]|\b(?:with|or|and|using|in|know|knows|of|on|like|either)) ?([A-Z][A-Za-z0-9+#]{2,}(?: [A-Z][A-Za-z0-9+#]+){0,2})(?=\s*(?:[,.;()\/]|$|(?:and|or|is|are|a|experience|software|skills|required|preferred|certification|for|to)\b))/g)).forEach(function (hit) {
        var x = hit[2];
        if (x.split(' ').some(function (w) { return NOT_TOOL.test(w); }) || NOT_SHORT.test(x) || seen.indexOf(flat(x)) >= 0) return;
        if (/^(?:in|of|on)$/.test(hit[1]) && !/\b(?:experience|knowledge|proficien\w+|skilled|certified|trained|fluent|billing|payroll|work(?:ing)?|charting|scheduling|ticketing|coding|programming) (?:in|of|on) ?$/i.test(body.slice(0, hit.index + hit[1].length + 1))) return;
        add(x, true);
      });
    }
    [TASKS, DUTY, RATE].forEach(function (re) {
      re.lastIndex = 0;
      while ((m = re.exec(body)) !== null) {
        var task = (m[1] || m[0]).trim(), low = task.toLowerCase();
        var more = re === DUTY && !/ /.test(m[2]) && body.slice(m.index + m[0].length).match(/^ (?:and|or) ([a-z]+) [a-z]+(?=\s*[,.;]|$)/);
        if (more && !ANY_DO.test(more[1])) { task += more[0]; low = task.toLowerCase(); }
        // A named skill already covers it, or the phrase swallowed a pronoun or a soft word.
        if (NOT_IN_TASK.test(low) || (re === DUTY && (NOT.test(m[2]) || STOP.has(m[2]) || m[2].split(' ').some(function (w) { return STOP.has(w) && !/^(?:the|a|an|all)$/.test(w); }))) || out.some(function (f) { return flat(f.word).indexOf(flat(low)) >= 0 || (flat(low).indexOf(flat(f.word)) >= 0 && (f.cert || f.word.indexOf(' ') > 0)); })) continue;
        out = out.filter(function (f) { return f.cert || flat(low).indexOf(flat(f.word)) < 0; });
        out.push({ word: low, raw: low, task: true });
      }
    });
    // A letter and a plain word: only as a language.
    (body.match(/(?:^|[\s,;(\/])R(?=[\s,;.)\/]|$)/g) || []).forEach(function () { out.push({ word: 'r', raw: 'R' }); });
    (line.match(/(?:[,;\/(]\s*|\b(?:and|or|in|with|using)\s+)Go\b(?!\s+(?:to|for|live|beyond|ahead|back))/g) || []).forEach(function () { out.push({ word: 'go', raw: 'Go' }); });
    if (level !== 'mentioned' && /^\W*Go(?:\s*$|\s*[,(\/]|\s+(?:and|or)\s+[A-Z])/.test(line)) out.push({ word: 'go', raw: 'Go' });
    if (level !== 'mentioned') listsIn(line, out.map(function (f) { return f.word; })).forEach(function (x) { out.push({ word: x.toLowerCase(), raw: x }); });
    if (level !== 'mentioned') itemsIn(line, out);
    // "Pass a", "welcome all": a phrase that was cut short.
    out = out.filter(function (f) { return f.cert || !/ (?:a|an|the|all)$/i.test(f.word); });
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
      l.replace(/([.;!?])\s+/g, '$1\n').split('\n').forEach(function (s) { if (s.trim()) out.push(s.trim()); });
    });
    return out;
  }

  /** What a posting asks for: {skills: [{word, label, count, level}], words: [{word, count}]}. level: required, preferred or mentioned. */
  function read(posting) {
    var none = Object.create, section = 'mentioned', skills = none(null), words = none(null), asks = none(null), askLines = none(null), own = [];
    // The company and place are named in the opening lines: never a skill.
    var all = lines(posting), opening = flat(all.slice(0, 2).join(' '));
    all.forEach(function (line, at) {
      if (line.length <= 60) {
        if (HEAD_PREF.test(line)) section = 'preferred';
        else if (HEAD_REQ.test(line)) section = 'required';
        else if (HEAD_ANY.test(line)) section = 'mentioned';
      }
      var level = PREF.test(line) ? 'preferred' : REQ.test(line) ? 'required' : section;
      var conditions = asksIn(line, level), plain = line;
      conditions.forEach(function (c) { plain = plain.replace(c, ' '); });
      // The title line names the job, not a skill (a license in it still counts).
      var title = at === 0 && line.length <= 60 && !/[,:;]/.test(line);
      var got = skillsIn(plain, level, opening);
      if (title) got.found = got.found.filter(function (f) { return f.cert; });
      conditions.forEach(function (c) { var k = c.toLowerCase(); asks[k] = asks[k] || c; askLines[k] = askLines[k] || { text: line, level: level }; });
      // Its own requirement lines, word for word: our list of names can miss some, the posting itself does not.
      if (level !== 'mentioned' && !HEAD_REQ.test(line) && !HEAD_PREF.test(line) && line.length > 3 && !/equal opportunity|we offer|\bbenefits\b/i.test(line)) own.push({ text: line.replace(/^[-–•*]\s*/, ''), level: level });
      got.found.forEach(function (f) {
        var s = skills[f.word] || (skills[f.word] = { word: f.word, label: f.cert ? f.raw : label(f.word, f.raw), count: 0, level: 'mentioned', line: line });
        s.count++;
        if ((level === 'required' && s.level !== 'required') || (level === 'preferred' && s.level === 'mentioned')) { s.level = level; s.line = line; }
      });
      got.rest.toLowerCase().split(/[^\p{L}\p{N}'’-]+/u).forEach(function (w) {
        w = w.replace(/^['’-]+|['’-]+$/g, '').replace(/['’]s$/, '');
        if (w.length < 3 || /^\d/.test(w) || STOP.has(w) || STOP.has(w.replace(/['’]/g, ''))) return;
        words[w] = (words[w] || 0) + 1;
      });
    });
    // "forklift" beside "forklift certification", or "welding" beside "MIG welding": keep the fuller name.
    Object.keys(skills).forEach(function (a) {
      Object.keys(skills).forEach(function (b) {
        if (a !== b && skills[a] && skills[b] && flat(b).indexOf(flat(a)) >= 0) {
          var rankOf = { required: 0, preferred: 1, mentioned: 2 };
          if (rankOf[skills[a].level] < rankOf[skills[b].level]) skills[b].level = skills[a].level;
          skills[b].count += skills[a].count;
          delete skills[a];
        }
      });
    });
    var many = none(null);
    Object.keys(skills).forEach(function (k) { var one = termTokens(skills[k].label, false).map(function (t) { return t.norm; }).join(' ') || k; if (many[one] && many[one] !== k) { skills[many[one]].count += skills[k].count; delete skills[k]; } else many[one] = k; });
    var rank = { required: 0, preferred: 1, mentioned: 2 };
    var by = function (a, b) { return b.count - a.count || a.word.localeCompare(b.word); };
    return {
      skills: Object.keys(skills).map(function (k) { return skills[k]; }).sort(function (a, b) { return rank[a.level] - rank[b.level] || by(a, b); }).slice(0, 60),
      words: Object.keys(words).filter(function (k) { return words[k] > 1; }).map(function (k) { return { word: k, label: k, count: words[k] }; }).sort(by).slice(0, 12),
      asks: Object.keys(asks).filter(function (a) { return !Object.keys(asks).some(function (b) { return a !== b && b.indexOf(a) >= 0; }); }).map(function (k) { return asks[k]; }),
      askLines: askLines,
      own: own.slice(0, 40)
    };
  }

  // Lower case, single spaces, no punctuation except what is part of a name (C++, C#, .NET, P&L, CI/CD).
  function flat(s) {
    return ' ' + String(s).toLowerCase().replace(/[^\p{L}\p{N}+#&.\/]+/gu, ' ').replace(/[.\/]+(?= |$)/g, '').trim() + ' ';
  }
  // ---- The resume side: is a named requirement on the resume, and where?
  // Everything below keeps the place of each word in the resume, so the page can mark the exact words it went by.

  // Same length in and out, so a place in the folded text is the same place in the resume.
  function clean(s) {
    return String(s || '').replace(/\r\n?/g, '\n').replace(/\ufb01/g, 'fi').replace(/\ufb02/g, 'fl').replace(/\ufb00/g, 'ff').replace(/\ufb03/g, 'ffi').replace(/\ufb04/g, 'ffl')
      .replace(/[\u00ad\u200b\ufeff]/g, '').replace(/[\u00a0\u2009\u202f]/g, ' ').normalize('NFC');
  }
  function fold(s) {
    return s.toLowerCase().length === s.length && /^[\x00-\x7f]*$/.test(s) ? s.toLowerCase() : s.split('').map(function (c) {
      if (c === '’' || c === '‘') return "'";
      if (c === '–' || c === '—' || c === '‑') return '-';
      return c < '\u0080' ? c.toLowerCase() : (c.normalize('NFD').charAt(0).toLowerCase().charAt(0) || c);
    }).join('');
  }

  function map(text) { var o = {}; text.split('|').forEach(function (pair) { var kv = pair.split('='); kv[0].split(',').forEach(function (k) { o[k] = kv[1]; }); }); return o; }
  // Written short on resumes.
  var SHORTHAND = map('mgmt=management|maint=maintenance|equip=equipment|svc,svcs=service|cust=customer|appt,appts=appointment|dept=department|mfg=manufacturing|acct,accts=account|cert,certs=certification|lic=license|licence=license|licenced=licensed|moulding,mouldings=molding|yrs,yr=years|hrs,hr=hours|auths,auth=authorization|vitals=vital signs|rx=prescription|rxs=prescription|html5=html|css3=css|css2=css|electrocardiogram,electrocardiograms=ekg|programme=program|coaxial=coax|catalogue=catalog|labour=labor|colour=color|jewellery=jewelry|tyre,tyres=tire');
  // Past forms that no ending gives away.
  var PAST = map('drove,driven=drive|wrote,written=write|taught=teach|built=build|led=lead|took,taken=take|ran=run|sold=sell|kept=keep|bent=bend|drew,drawn=draw|gave,given=give|held=hold|made=make|bought=buy|brought=bring|fed=feed|hung=hang|laid=lay|sent=send|spoke,spoken=speak|swept=sweep|ground=grind|dealt=deal|rang=ring|grew,grown=grow|wove,woven=weave|sewn=sew|shot=shoot|reset=reset|set=set|cut=cut|put=put|did,done=do|oversaw=oversee|overseen=oversee|froze,frozen=freeze|tore,torn=tear|wound=wound');
  var ROOTS = map('maintenance=maintain|administration=administer|entry=enter|entries=enter');
  var KEEP_S = /^(?:pals|acls|bls|aws|gps|pos|dns|gis|cms|lms|wms|hris|ios|saas|paas|sas|sms|css|rds|ecs|eks|adls|lis|ups|usps|nms|pms|sales|news|canvas|jenkins|kubernetes|pandas|windows|always|series|diabetes|texas|dallas|sims|teams|logistics|sops|chess)$/;
  // Short words that fall together once a final e is gone: plan and plane, car and care.
  var PAIR = /^(?:car|bar|plan|tap|pip|cap|tub|star|scrap|fil|rat|win|not|cod|mat|strip|shap|cur)$/;

  function single(w, raw) {
    if (KEEP_S.test(w) || (raw && raw.length <= 5 && raw === raw.toUpperCase() && /[A-Z]/.test(raw))) return w;
    if (raw && /^[A-Z]{2,5}s$/.test(raw)) return w.slice(0, -1);
    if (w.length < 4 || /(?:ss|us|is|ics)$/.test(w) && w !== 'menus') return w;
    if (/ies$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
    if (/(?:ss|x|ch|sh|zz)es$/.test(w)) return w.slice(0, -2);
    return /s$/.test(w) ? w.slice(0, -1) : w;
  }
  // manage, manages, managed and managing share one key. management does not: that is root().
  function keyOf(n) {
    var w = PAST[n] || n, cut = null;
    if (/ied$/.test(w) && w.length > 4) return w.slice(0, -3) + 'y';
    if (/ing$/.test(w) && w.length >= 5 && /[aeiouy]/.test(w.slice(0, -3))) cut = w.slice(0, -3);
    else if (/ed$/.test(w) && w.length >= 5 && /[aeiouy]/.test(w.slice(0, -2)) && !/e$/.test(w.slice(0, -2))) cut = w.slice(0, -2);
    if (cut !== null) {
      if (/([bdgklmnprtv])\1$/.test(cut) && !/ll$/.test(cut)) return cut.slice(0, -1);
      return PAIR.test(cut) ? cut + '~' : cut;
    }
    if (/[^e]e$/.test(w) && w.length >= 4) { cut = w.slice(0, -1); return PAIR.test(cut) ? cut + '~' : cut; }
    return w;
  }
  function rootOf(k) {
    var w = ROOTS[k] || k;
    for (var i = 0; i < 2; i++) {
      var m = w.match(/^(.{4,}?)(?:ization|iz|ations?|itions?|ions?|ments?|ances?|ences?|ers?|ors?|als?|ures?|ists?|iv|at|ag|ery|y|i|e)$/);
      if (!m) break;
      w = m[1];
    }
    return w;
  }

  var TOKEN = /(?:\.net(?![a-z])|[\p{L}\p{N}]+(?:'\p{L}+|\.(?:js|net|io|ai|com)(?![a-z])|\.\p{N}+|\.\p{L}(?![\p{L}\p{N}])|&\p{L}(?![\p{L}\p{N}]))*)(?:\+\+|[+#])?/gu;
  var SKIP = /^(?:the|a|an|of|and|or)$/;
  // gap: 0 = the words touch, 1 = a comma, slash, "and" or bracket between them, 2 = a new line, bullet or sentence.
  function tokens(text) {
    var low = fold(text), out = [], last = 0, gap = 2, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(low)) !== null) {
      var between = low.slice(last, m.index), raw = text.slice(m.index, m.index + m[0].length), w = m[0], start = m.index;
      last = m.index + m[0].length;
      if (/\n\s*\n|[•●▪·*;|!?\t]|\.\s|\n\s*[-–]/.test(between)) gap = 2;
      // A line that simply wrapped goes on; a new line that starts with a capital or a number is a new thought.
      else if (/\n/.test(between)) gap = /[a-z]/.test(text.charAt(start)) && !/[.:]\s*$/.test(between.split('\n')[0]) ? gap : 2;
      else if (/[,()\/&:"“”\[\]]|\s-+\s/.test(between)) gap = Math.max(gap, 1);
      if (/^(?:\p{L}\.)+\p{L}$/u.test(w)) w = w.replace(/\./g, '');
      if (/^[\d.]+\+$/.test(w)) w = w.slice(0, -1);
      w = w.replace(/'s$/, '').replace(/'/g, '');
      if (w === 'and' || w === 'or') { gap = Math.max(gap, 1); continue; }
      if (SKIP.test(w)) continue;
      var n = SHORTHAND[w] || single(w, raw);
      n.split(' ').forEach(function (part, i) {
        part = i || n.indexOf(' ') > 0 ? single(part) : (SHORTHAND[w] ? single(part) : part);
        var k = keyOf(part);
        out.push({ raw: raw, w: w, norm: part, key: k, root: rootOf(k), gap: i ? 0 : gap, start: start, end: last, first: !i && gap === 2 });
      });
      gap = 0;
    }
    return out;
  }
  function verbForm(t) { return !!PAST[t.w] || /(?:ed|ing)$/.test(t.w) && t.key !== t.w || t.first; }

  // The same thing under another name. Every pair here is a real equal, not a neighbor.
  var EQUAL = SAME.concat(('active directory,ad|identity and access management,iam|ci/cd,continuous integration,cicd|rest api,restful api|docker,dockerized|power bi,powerbi|amazon web services,aws|google ads,adwords|google analytics,ga4|' +
    'general ledger,gl|accounts payable,ap|accounts receivable,ar|month end close,monthly close|national electrical code,nec|programmable logic controller,plc|variable frequency drive,vfd|rooftop unit,rtu|gd&t,geometric dimensioning and tolerancing|' +
    'mig,gmaw|tig,gtaw|stick,smaw|mig welding,gmaw|tig welding,gtaw|stick welding,smaw|flux core,fcaw|ekg,ecg|venipuncture,phlebotomy,blood draw,draw blood|iep,individualized education program|esl,esol,ell,english as a second language|electronic log,eld,electronic logging device,elog|' +
    'twic,transportation worker identification credential|cctv,closed circuit television,surveillance camera|search engine optimization,seo|human resources information system,hris|electronic health record,electronic medical record,emr,ehr|iv,intravenous|lockout tagout,loto|material safety data sheet,safety data sheet,msds,sds|' +
    'quality assurance,qa|quality control,qc|personal protective equipment,ppe|standard operating procedure,sop|kpi,key performance indicator|user experience,ux|user interface,ui|activities of daily living,adl|range of motion,rom|blood pressure,bp|vital signs,vitals|prescription,rx|pre trip inspection,pretrip|' +
    'bilingual,fluent in spanish,fluent spanish,spanish fluent|spanish,espanol|french,francais|portuguese,portugues|high school diploma,hs diploma|forklift,lift truck,powered industrial truck,fork truck|rf scanner,rf gun|cash register,register|bill of lading,bol|microsoft word,ms word,word|microsoft outlook,ms outlook,outlook|microsoft powerpoint,powerpoint|microsoft teams,ms teams|' +
    'javascript,js|typescript,ts|nurse aide,nurse assistant,nursing assistant|applicant tracking system,ats|proof of delivery,pod|computer aided design,cad|first in first out,fifo|computer numerical control,cnc|point of sale,pos|warehouse management system,wms|commercial driver license,cdl|water heater,hot water heater|recruiting,recruitment|onboarding,new hire orientation|bookkeeping,kept books|crown molding,crown moulding|' +
    'aseptic technique,sterile technique|dry wall,drywall,sheetrock|air conditioning,ac|heating ventilation and air conditioning,hvac|hazardous material,hazmat|post trip inspection,posttrip|tractor trailer,semi truck,18 wheeler,eighteen wheeler|user acceptance testing,uat|object oriented programming,oop|machine learning,ml').split('|').map(function (g) { return g.split(','); }));

  // Neighbors: seeing one does not prove the other, so it is shown as unclear and the person decides.
  var NEIGHBORS = {};
  ('customer service=guest service,client service,customer support,customer care,help customer,assist customer,serve customer,serve guest,cashier,front desk|customer support=customer service,help desk,call center|cash handling=cashier,cash drawer,cash register,till,count cash,balance drawer|pos=cash register,ring up,square,toast,clover,aloha|cash register=pos,cashier,ring up|' +
    'loss prevention=shrink,theft,shoplifting|inventory management=inventory,cycle count,stock count,stock level,order stock|inventory control=inventory,cycle count,stock count|inventory counts=inventory,cycle count|de-escalation=upset,angry,difficult customer,conflict resolution|hoyer lift=mechanical lift,patient lift|wound care=wound|drain cleaning=clear drain,unclog drain,snake drain|' +
    'sql=mysql,postgresql,sql server,sqlite,tsql,bigquery,redshift|git=github,gitlab,bitbucket|docker=container|kubernetes=openshift,eks|calendar management=calendar|copywriting=wrote copy,content writing|microsoft office=excel,powerpoint,microsoft word,outlook|microsoft word=microsoft office|excel=microsoft office,google sheets,spreadsheet|powerpoint=microsoft office|outlook=microsoft office|' +
    'blueprint reading=read print,blueprint,shop drawing,construction drawing,schematic|blueprints=print,shop drawing|finish carpentry=crown molding,trim,baseboard|email marketing=email campaign,newsletter,send email|data visualization=dashboard,tableau,power bi,looker|dashboards=tableau,power bi,looker|electronic health records=epic,cerner,meditech,athenahealth,eclinicalworks|crm=salesforce,hubspot,zoho|erp=sap,netsuite,dynamics 365|ticketing=servicenow,zendesk,jira,freshdesk|' +
    'help desk=it support,technical support|technical support=it support,help desk|food safety=servsafe,haccp,food handler|sanitation=clean,sanitize|scheduling=set shift,shift schedule|staff scheduling=schedule|coaching=mentor,train|mentoring=coach,train|staff training=train|new hire training=train,onboard|payroll=timesheet|bookkeeping=quickbooks,accounts payable|agile=scrum,sprint,kanban|scrum=agile,sprint|infection control=ppe,sterile|sterile technique=sterile|' +
    'food prep=prep cook|order picking=pick order,picker|warehouse management system=sap ewm,manhattan|teaching license=educator certificate,teacher certification|state teaching license=educator certificate,teacher certification|medical records=ehr,chart|troubleshooting=diagnose|vendor management=vendor,supplier|stakeholder management=stakeholder|preventive maintenance=maintenance,pm|merchandising=display,planogram|visual merchandising=display,planogram,mannequin|project management=project manager,project coordinator|quality control=quality check,inspect|data entry=type,enter data|appointment scheduling=book client,book appointment,book patient,schedule client,schedule patient|user research=user interview,usability test|legal research=case law,westlaw,lexisnexis|access control=badge|osha 10=osha 30|cpr=bls').split('|')
    .forEach(function (g) { var kv = g.split('='); NEIGHBORS[kv[0].replace(/-/g, ' ')] = kv[1].split(','); });

  // A short form that is also a word, a name or a state counts only in capitals ("PALS", not "pals").
  var LOWER_OK = /^(?:pos|crm|erp|hvac|cnc|ekg|ecg|emr|ehr|html|css|sql|cpr|gps|seo|wms|hris|tig|mig|osha|aws|php|gcp|dbt|etl|cad|rf|iv|api|ux|ui|vpn|cctv|plc|ppe|xml|json|haccp|cdl|k8s|ms|js|servsafe)$/;
  // Products named with an everyday word: on a resume they count only with a capital.
  var PRODUCT = /^(?:epic|snowflake|concur|gusto|sage|react|spark|unity|maya|ruby|slack|teams|monday|notion|clover|revel|procore|tanner|oracle|opera|harvest|front|gong|figma|jira|tableau|airtable|affirm|vagaro|mindbody|canva)$/;
  // Words that are a skill in one place and plain talk in another. Tested on the words just before and after.
  var TALK = { concrete: /\| (?:results?|steps?|examples?|plans?|evidence|improvements?|goals?|savings|action)/, suspension: /(?:hiring|license|student|account|\bin school|policy) \|/, brakes: /a \|/, shipping: /\| (?:code|features?|products?|restful|apis?|software|releases?)/,
    painting: /\| (?:a (?:clear )?picture)/, framing: /\| (?:the|a|conversations?|questions?|problems?)/, doors: /open(?:ed|ing)? \|/, agile: /(?:stay|stayed|be|being|was|remain|remained) \|/, word: /\| of mouth/, lead: /\| (?:the|a)/, filing: /\| complaints?/, driving: /\| (?:sales|growth|revenue|results|change|adoption)/, canvas: /(?:a|on|the) \|/, welding: /\| (?:together )?(?:teams?|relationships?)/ };
  var NO_STEP = /^(?:management|control|service|care|support|safety|marketing|system|work)$/;
  var FIXED = /^(?:machine|deep|reinforcement|supervised) learning$|^social media|^front desk|^active directory|^building codes?$|^national|^customer service$|^operating system|^sales floor|^first aid$|^human resources/;
  var BROAD = /^(?:change|project|time|case|team|data|customer|client|quality|program|people|staff|business|office|general|field|event|record|product|process|system|service|sale|store|new|staffing|performance|account|user|vendor|order|patient|food|social|content|digital|team|public|computer)$/;
  var TAILS = /^(?:control|management|processing|operation|procedure|preparation|system|software|reporting|compliance)$/;

  var NOT_YET = /\b(?:in progress|pursuing|studying|candidate|expected|enrolled|working (?:on|towards?)|eligible|expired|lapsed|pending|exams? passed|applied for|scheduled for)\b/;
  var STARTING = /\b(?:beginner|(?:currently|still|am|now) learning|learning (?:to|the basics)|exposure to|interested in|hoping to|(?:want|eager) to learn|basic knowledge|studying)\b/;
  function denied(before) {
    return /(?:\bnon-|\b(?:no|without|lack(?:s|ing)?)(?: \w+)? (?:experience|knowledge|training|background|certification|license)(?: (?:with|in|of|on|using))?(?: [\w\/]+,?)?(?: (?:and|or))? ?|\bnot (?:yet )?(?:certified|licensed|trained|familiar|experienced|a|an|used|worked)(?: (?:in|with|on|as))? ?|\bnever (?:used|worked (?:with|in|on)|held|done) ?|\bnot ?)$/.test(before);
  }

  function Resume(text) {
    var self = this;
    this.text = clean(text); this.low = fold(this.text); this.tk = tokens(this.text); this.segs = [];
    this.tk.forEach(function (t, i) { if (t.gap === 2 || !self.segs.length) self.segs.push([]); self.segs[self.segs.length - 1].push(i); t.seg = self.segs.length - 1; });
    // "Certified Lactation Counselor (CLC)": the resume explains its own short forms.
    this.own = shortForms(this.text);
  }
  function shortForms(text) {
    var out = [], re = /((?:[A-Za-z][\w'’-]*[ ,]+(?:(?:and|of|the|for|in|&) )*){1,6}[A-Za-z][\w'’-]*) ?\(([A-Z][A-Za-z&]{1,6})\)/g, m;
    while ((m = re.exec(text)) !== null) {
      var letters = m[2].replace(/s$/, '').replace(/&/g, '').toLowerCase(), all = m[1].split(/[\s,-]+/), take = [], i = letters.length - 1;
      for (var j = all.length - 1; j >= 0 && i >= 0; j--) {
        if (all[j].charAt(0).toLowerCase() === letters.charAt(i)) i--;
        else if (!/^(?:and|of|the|for|in|&)$/i.test(all[j])) break;
        take.unshift(all[j]);
      }
      if (i < 0 && letters.length > 1) out.push([m[2].replace(/s$/, ''), take.join(' ')]);
    }
    return out;
  }
  Resume.prototype.around = function (from, to) {
    var a = this.low.lastIndexOf('\n', from - 1) + 1, b = this.low.indexOf('\n', to), line = this.low.slice(a, b < 0 ? this.low.length : b);
    return { before: this.low.slice(Math.max(a, from - 70), from), after: this.low.slice(to, Math.min(b < 0 ? this.low.length : b, to + 50)), line: line, clause: this.low.slice(Math.max(a, from - 60), from).replace(/^.*[;|•]/, '') + this.low.slice(from, Math.min(b < 0 ? this.low.length : b, to + 45)).replace(/[;|•].*$/, '') };
  };
  /** have, near (being learned, expired) or '' (said not to be there). */
  Resume.prototype.weigh = function (from, to, word, paper) {
    var a = this.around(from, to), talk = TALK[word];
    if (denied(a.before)) return '';
    if (talk && talk.test((a.before.split(/\s+/).slice(-3).join(' ').trim() + ' | ' + a.after.trim()).trim())) return '';
    return (paper ? NOT_YET : STARTING).test(a.clause) ? 'near' : 'have';
  };

  function sameWord(t, r, alone) {
    if (t.norm === r.norm) return true;
    if (t.key !== r.key) return false;
    return !alone || (/ing$/.test(t.norm) && verbForm(r));
  }
  // "Sterilized" is sterilization. "Educated" is not education, nor is "applied" an application.
  function didIt(t, r) { return /ation$/.test(t.norm) && !/^(?:educ|appli|organiz|inform|oper|present|reserv|loc|found|st|reput|corpor|associ)ation$/.test(t.norm) && t.root === r.root && /ed$/.test(r.w); }
  // One word standing alone has to be that word: a name in capitals where the name is also plain English, a short form in capitals.
  function rightCase(t, r, next) {
    if (t.norm === 'r') return r.raw === 'R';
    if (t.norm === 'go') return r.raw === 'Go' && !(next && next.gap === 0 && /^[a-z]/.test(next.raw));
    if (t.norm === 'word' || t.norm === 'excel') return /^[A-Z]/.test(r.raw) && !(next && next.gap === 0 && /^(?:in|at|as)$/.test(next.w));
    if (NAMES.has(t.norm) || NAMES.has(t.w) || PRODUCT.test(t.norm)) return /^[A-Z]/.test(r.raw) && !(r.first && next && next.gap === 0 && /^[a-z]/.test(next.raw));
    if (t.norm.length <= 4 && t.caps && !LOWER_OK.test(t.norm)) return /[A-Z].*[A-Z]/.test(r.raw) || /\d/.test(r.raw);
    return true;
  }

  // The words in the posting's order, together. Also "quick books" for QuickBooks, and "MIG and stick welding" for MIG welding.
  Resume.prototype.phrase = function (T) {
    var tk = this.tk, hits = [], n = T.length, glued = T.map(function (t) { return t.norm; }).join('');
    for (var i = 0; i < tk.length; i++) {
      var ok = i + n <= tk.length;
      for (var j = 0; ok && j < n; j++) ok = (sameWord(T[j], tk[i + j], n === 1) || n === 1 && didIt(T[j], tk[i])) && (!j || tk[i + j].gap <= T[j].gap);
      if (ok && n === 1) ok = rightCase(T[0], tk[i], tk[i + 1]) && !(T[0].norm === 'r' && (this.text.charAt(tk[i].end) === '.' || !(tk[i].gap || (tk[i + 1] || { gap: 2 }).gap)));
      if (ok) { hits.push([tk[i].start, tk[i + n - 1].end]); continue; }
      if (glued.length >= 6) {
        var s = '';
        for (var g = 0; g < 4 && i + g < tk.length && s.length < glued.length && (!g || !tk[i + g].gap); g++) s += tk[i + g].norm;
        if (s === glued && g !== n) { hits.push([tk[i].start, tk[i + g - 1].end]); continue; }
      }
      if (n < 2) continue;
      for (j = 0, ok = i + n - 1 <= tk.length; ok && j < n - 1; j++) ok = sameWord(T[j], tk[i + j]) && (!j || !tk[i + j].gap);
      if (ok && (tk[i + n - 1] || { gap: 2 }).gap === 1) for (j = i + n - 1; j < i + n + 6 && j < tk.length && tk[j].gap < 2; j++) if (!tk[j].gap && sameWord(T[n - 1], tk[j])) { hits.push([tk[i].start, tk[i + n - 2].end], [tk[j].start, tk[j].end]); break; }
    }
    return hits;
  };
  // "Inserted IVs" is IV insertion; "changed oil" is oil changes. The doing word comes first, its object soon after.
  Resume.prototype.done = function (T) {
    var tk = this.tk, n = T.length;
    if (n < 2 || n > 4) return [];
    for (var v = 0; v < n; v += n - 1) {
      if (NO_STEP.test(T[v].norm)) continue;
      for (var i = 0; i < tk.length; i++) {
        if (tk[i].root !== T[v].root || !verbForm(tk[i]) || (tk[i].norm === T[v].norm && !tk[i].first && !PAST[tk[i].w])) continue;
        var need = T.filter(function (t, k) { return k !== v; }), hits = [[tk[i].start, tk[i].end]];
        for (var j = i + 1; j < tk.length && j <= i + 5 && tk[j].gap < 2 && need.length; j++) {
          if (tk[j + 1] && !tk[j + 1].gap && need[0].norm === tk[j].norm + tk[j + 1].norm) { hits.push([tk[j].start, tk[j + 1].end]); need.shift(); }
          else if (need[0].key === tk[j].key) { hits.push([tk[j].start, tk[j].end]); need.shift(); }
        }
        if (!need.length) return hits;
      }
    }
    return [];
  };
  // Every word of it somewhere in one line, in any form.
  Resume.prototype.close = function (T, named) {
    var tk = this.tk, best = [];
    if (T.length < 2) {
      var t = T[0];
      if (!t || t.norm.length < 6 || t.key.length < 5 && t.root.length < 5 || named || PRODUCT.test(t.norm) || NAMES.has(t.norm)) return [];
      return tk.filter(function (r) { return r.key === t.key || (r.root === t.root && t.root.length > 4 && !/er$|or$/.test(r.norm) === !/er$|or$/.test(t.norm)); }).slice(0, 3).map(function (r) { return [r.start, r.end]; });
    }
    this.segs.some(function (seg) {
      var hits = [];
      return T.every(function (t) { var i = seg.filter(function (x) { return tk[x].root === t.root; })[0]; if (i === undefined) return false; hits.push([tk[i].start, tk[i].end]); return true; }) && (best = hits);
    });
    return best;
  };

  function contains(T, G) {
    for (var i = 0; i + G.length <= T.length; i++) if (G.every(function (g, j) { return g.norm === T[i + j].norm; })) return i;
    return -1;
  }
  var CACHE = Object.create(null);
  function termTokens(s, asIs) {
    if (CACHE[s + asIs]) return CACHE[s + asIs];
    var T = tokens(s);
    T.forEach(function (t, i) {
      if (!i) t.gap = 0;
      if (t.gap === 2) t.gap = 1;
      t.caps = asIs ? /^[A-Z0-9&+#]{2,5}s?$/.test(t.raw) : t.norm.length <= 4 && !/^(?:till|word|dry|wall|fuel|wage|food|care|lift)$/.test(t.norm);
      t.proper = asIs && i > 0 && /^[A-Z]/.test(t.raw);
    });
    return (CACHE[s + asIs] = T);
  }
  var GROUPS = null;
  function otherNames(label, extra) {
    GROUPS = GROUPS || EQUAL.map(function (g) { return g.map(function (x) { return { text: x, T: termTokens(x, false) }; }); });
    var T = termTokens(label, true), out = [T];
    var groups = GROUPS.concat(extra.map(function (g) { return g.map(function (x) { return { text: x, T: termTokens(x, true) }; }); }));
    groups.forEach(function (g) {
      // The longest name in it: "Microsoft Excel", not the "Excel" inside it.
      var from = g.filter(function (m) { return m.T.length && contains(T, m.T) >= 0; }).sort(function (a, b) { return b.T.length - a.T.length; })[0], at;
      if (!from) return;
      at = contains(T, from.T);
      g.forEach(function (m) {
        if (m === from) return;
        // A word that stands for something else on its own is swapped only when it is the whole name ("AP", "register").
        if (T.length > from.T.length && /^(?:ap|ar|ad|gl|bp|ac|stick|register|word|js|ts|ats|pod|bol)$/.test(m.text)) return;
        out.push(T.slice(0, at).concat(m.T, T.slice(at + from.T.length)));
      });
    });
    return out;
  }

  // Licenses and certificates: near names are different papers. have and near read the folded resume; how(term) may refuse by class, type or number.
  var MINE = /(?:\b(?:to|with|by|under|for|assist(?:ed|ing|s)?|support(?:ed|ing|s)?|alongside|\d+)\s+(?:(?:the|an?|our|other|\d+)\s+)?)$/;
  function paper(t, have, near, caps) { return { t: t, have: have, near: near, caps: caps }; }
  var PAPERS = [
    paper(/\b(?:rn|registered nurse)\b/, /\brn\b|\bregistered nurse\b/g, null, 1), paper(/\bl[pv]n\b/, /\bl[pv]n\b|\blicensed (?:practical|vocational) nurse\b/g, null, 1),
    paper(/\b(?:cna|certified nurs(?:ing|e) (?:assistant|aide))\b/, /\bcna\b|\bcertified nurs(?:ing|e) (?:assistant|aide)\b|\bstna\b|\bstate[- ]tested nurs(?:ing|e) (?:assistant|aide)\b/g, /\bnurs(?:ing|e) (?:assistant|aide)\b/g, 1),
    paper(/\bcma\b(?! or)/, /\bcma\b|\bcertified medical assistant\b/g, /\bmedical assistant\b/g, 1), paper(/\bcma or rma\b/, /\b(?:cma|rma)\b|\b(?:certified|registered) medical assistant\b/g, null, 1),
    paper(/\brma\b/, /\brma\b|\bregistered medical assistant\b/g, /\bmedical assistant\b/g, 1), paper(/\bccma\b/, /\bccma\b|\bcertified clinical medical assistant\b/g, null, 1),
    paper(/\b(?:cpht|ptcb)\b/, /\bcpht\b|\bptcb\b|\bcertified pharmacy tech(?:nician)?\b/g, /\bpharmacy tech(?:nician)?\b/g, 0),
    paper(/^bls\b(?!\/cpr)/, /\bbls\b|\bbasic life support\b/g, null, 1), paper(/^acls/, /\bacls\b|\badvanced (?:cardiac|cardiovascular) life support\b/g, null, 1), paper(/^pals/, /\bpals\b|\bpediatric advanced life support\b/g, null, 1),
    paper(/^cpr(?: cert\w*)?$/, /\bcpr\b|\bcardiopulmonary resuscitation\b/g, /\bbls\b|\bbasic life support\b/g, 0), paper(/^first aid(?: cert\w*)?$/, /\bfirst[- ]aid\b/g, null, 0),
    paper(/^cda\b|child development associate/, /\bcda\b|\bchild development associate\b/g, null, 1),
    paper(/\bteach\w* (?:certif|licen|cred)/, /\bteach\w* (?:certif\w+|licen[cs]e|credential)|\b(?:certified|licensed) teacher/g, /\beducator'?s? (?:certif\w+|licen[cs]e)/g, 0),
    paper(/\btwic\b/, /\btwic\b|\btransportation worker identification\b/g, null, 0), paper(/\bmedical card\b|\bdot physical\b/, /\b(?:dot )?medical (?:card|examiner'?s? certificate)\b|\bdot physical\b/g, null, 0),
    paper(/\bnate\b/, /\bnate\b/g, null, 1), paper(/^ase\b/, /\base\b/g, null, 1), paper(/\baws d1/, /\bd1\.\d\b/g, null, 0), paper(/^nmls/, /\bnmls\b/g, null, 0), paper(/\bnotary/, /\bnotary\b/g, null, 0),
    paper(/^cpa\b/, /\bcpa\b|\bcertified public accountant\b/g, null, 1), paper(/^pmp\b/, /\bpmp\b|\bproject management professional\b/g, /\bcapm\b/g, 1), paper(/^guard card$|^security (?:guard )?license$/, /\bguard card\b|\b(?:licensed )?security (?:officer|guard) (?:license|card|registration)\b|\blicensed security (?:guard|officer)\b/g, null, 0),
    paper(/^food handler/, /\bfood handlers?'?s? (?:card|permit|cert\w*|license)\b|\bservsafe (?:food )?handler\b|\bservsafe (?:food (?:protection )?)?manager\b|\bfood handler\b/g, /\bservsafe\b/g, 0),
    paper(/^servsafe (?:food )?handler/, /\bservsafe[^\n]{0,12}\b(?:food )?(?:handler|manager)/g, /\bservsafe\b|\bfood handler/g, 0), paper(/^servsafe.*manager/, /\bservsafe[^\n]{0,24}\bmanager\b|\bcertified food (?:protection|safety) manager\b/g, null, 0), paper(/^servsafe/, /\bservsafe\b/g, /\bfood (?:handler|safety|protection)/g, 0),
    paper(/^osha[ -]?30/, /\bosha[ -]*(?:certified )?30\b|\b30[ -]hour osha\b/g, null, 0), paper(/^osha[ -]?10/, /\bosha[ -]*(?:certified )?10\b|\b10[ -]hour osha\b/g, /\bosha[ -]*30\b/g, 0),
    paper(/608/, /\b608\b/g, /\bepa[ -]cert\w*/g, 0), paper(/\bforklift (?:cert|lic|oper)/, /\bforklift[^\n;,.]{0,24}\b(?:certif\w+|licen[sc]\w*)|\b(?:certified|licensed)[^\n;,.]{0,14}\bforklift/g, /\bforklifts?\b/g, 0),
    paper(/journeyman/, /\bjourneym[ae]n\b/g, null, 0), paper(/^master (?:electrician|plumber)/, /\bmaster (?:electrician|plumber)\b/g, null, 0),
    paper(/(?:green|black|yellow) belt/, null, /\bsix sigma\b/g, 0), paper(/\bdriver'?s?'? licen/, /\bdriver'?s?'? licen[cs]e\b|\bcdl\b|\bdriver'?s?'? lic\b/g, null, 0)
  ];
  var CLASS = /(?:class[ -]?([abc])\b|\bcdl[ -:]*([abc])\b)/;
  Resume.prototype.papers = function (term) {
    var self = this, low = fold(term).replace(/^(?:valid|current|active|state) /, ''), spots = [], near = [], note = '';
    var find = function (re, caps) {
      var out = [], m;
      re.lastIndex = 0;
      while ((m = re.exec(self.low)) !== null) {
        var raw = self.text.slice(m.index, m.index + m[0].length);
        if (caps && /^[a-z&]{2,5}$/.test(m[0]) && raw !== raw.toUpperCase()) continue;
        if (caps && MINE.test(self.low.slice(Math.max(0, m.index - 24), m.index))) continue;
        if (/^s\b/.test(self.low.slice(m.index + m[0].length)) && caps) continue;
        out.push([m.index, m.index + m[0].length]);
      }
      return out;
    };
    var kind;
    if (/\bcdl\b|commercial driver/.test(low) && !/endorsement/.test(low)) {
      var want = (low.match(CLASS) || []).filter(Boolean)[1], got = find(/\bcdl\b|\bcommercial driver'?s?'? licen[cs]e\b/g, 0), rank = 'cba';
      got.forEach(function (h) {
        var c = (self.around(h[0], h[1]).line.match(CLASS) || []).filter(Boolean)[1];
        if (!want || (c && rank.indexOf(c) >= rank.indexOf(want))) spots.push(h);
        else if (!c) { near.push(h); note = 'Your resume does not say which class.'; } else note = 'Your resume says Class ' + c.toUpperCase() + '.';
      });
      kind = 1;
    } else if (/^(?!process )[\w'\/ -]+ endorsements?$/.test(low)) {
      var word = low.replace(/'s\b/g, '').replace(/s? endorsements?.*/, '').split(' ').pop();
      find(new RegExp('\\b' + esc(word) + '\\b', 'g'), 0).forEach(function (h) { (/endorse|\bcdl\b|commercial driver/.test(self.around(h[0], h[1]).line) ? spots : near).push(h); });
      if (near.length && !spots.length) { near = []; }
      kind = 1;
    } else if (/^(?:comptia )?(a|network|security|server|cloud|linux|project|data|cysa|pentest|casp)\+/.test(low)) {
      spots = find(new RegExp('\\b' + esc(low.match(/(\w+)\+/)[1]) + '\\+', 'g'), 0);
      kind = 1;
    } else PAPERS.some(function (p) {
      if (!p.t.test(low)) return false;
      if (p.have) spots = find(p.have, p.caps);
      else spots = find(new RegExp('\\b' + low.match(p.t)[0] + '\\b', 'g'), 0);
      if (p.near && !spots.length) near = find(p.near, 0);
      if (/608/.test(low) && /universal/.test(low)) { near = spots.filter(function (h) { return !/universal/.test(self.around(h[0], h[1]).line); }); spots = spots.filter(function (h) { return near.indexOf(h) < 0; }); if (near.length) note = 'Your resume does not say Universal.'; }
      return (kind = 1);
    });
    if (!kind) {
      // Any other license or certificate: its subject and a word for a paper have to stand in the same line.
      var m = low.match(/^(.*?)[ -](?:certifi(?:ed|cations?|cates?)|licen[cs]es?|permits?|cards?|registration|credentials?|clearance)$/);
      if (!m || /(?:^| )(?:credit|gift|time|business|gas|score|debit|punch|building|parking)$/.test(m[1])) return null;
      // "CPR and First Aid certification" is two papers.
      var both = m[1].split(/ ?(?:\/|&|\band\b) ?/);
      if (both.length === 2 && both.every(function (x) { return PAPERS.some(function (p) { return p.t.test(x); }); })) {
        both = both.map(function (x) { return self.papers(x); });
        var held = both.filter(function (x) { return x.status === 'have'; });
        return { status: held.length === 2 ? 'have' : both.some(function (x) { return x.status !== 'miss'; }) ? 'near' : 'miss', hits: both[0].hits.concat(both[1].hits), note: held.length === 1 ? 'Your resume shows only one of the two.' : '' };
      }
      var T = termTokens(m[1], false).filter(function (t) { return !/^(?:valid|current|active|state)$/.test(t.norm); }), shown = false;
      this.segs.forEach(function (seg) {
        if (spots.length) return;
        var hits = [], tk = self.tk;
        if (!T.length || !T.every(function (t) { var i = seg.filter(function (x) { return tk[x].root === t.root || tk[x].key === t.key; })[0]; if (i !== undefined) hits.push([tk[i].start, tk[i].end]); return i !== undefined; })) return;
        shown = true;
        var p = seg.filter(function (x) { return /^(?:certif|licens|permit|credential|commission|clearanc)/.test(tk[x].norm); })[0];
        if (p !== undefined) spots = hits.concat([[tk[p].start, tk[p].end]]);
      });
      if (!spots.length && shown && m[1].length > 3) note = 'Your resume names ' + term.replace(/^(?:valid|current|active|state) /i, '').replace(/[ -]\S+$/, '') + ', but no certificate or license for it.';
    }
    var keep = function (list, low) { return list.map(function (h) { return { h: h, s: self.weigh(h[0], h[1], '', true) }; }).filter(function (x) { return x.s && (low || x.s === 'have'); }); };
    var have = keep(spots);
    if (have.length) return { status: 'have', hits: have.map(function (x) { return x.h; }), note: '' };
    var half = keep(spots, true);
    if (half.length) return { status: 'near', hits: half.map(function (x) { return x.h; }), note: 'Your resume shows it as not finished or not current.' };
    half = keep(near, true);
    return half.length ? { status: 'near', hits: half.map(function (x) { return x.h; }), note: note } : { status: 'miss', hits: [], note: note };
  };

  function tidy(hits) {
    var out = [];
    hits.slice().sort(function (a, b) { return a[0] - b[0] || b[1] - a[1]; }).forEach(function (h) { var l = out[out.length - 1]; if (l && h[0] < l[1]) l[1] = Math.max(l[1], h[1]); else out.push(h.slice()); });
    return out;
  }
  /** One requirement: {status: have | near | miss, hits: [[from, to]], note}. */
  Resume.prototype.find = function (label, names, named, inside) {
    var self = this, term = clean(label).trim(), byPaper = this.papers(term);
    if (byPaper) return byPaper;
    var forms = otherNames(term, this.own.concat(names || [])), low = fold(term).replace(/[-\s]+/g, ' ');
    var pick = function (hits, word) {
      var good = [], half = [];
      hits.forEach(function (h) { var s = self.weigh(h[0], h[1], word); if (s === 'have') good.push(h); else if (s) half.push(h); });
      return good.length ? { status: 'have', hits: good, note: '' } : half.length ? { status: 'near', hits: half, note: 'Your resume shows it as something you are still learning.' } : null;
    };
    var best = null, i, got;
    for (i = 0; i < forms.length; i++) {
      got = pick(this.phrase(forms[i]), forms[i].length === 1 ? forms[i][0].norm.replace(/^(brake|door)$/, '$1s') : fold(label));
      if (got && got.status === 'have') { best = best && best.status === 'have' ? { status: 'have', hits: best.hits.concat(got.hits), note: '' } : got; }
      best = best || got;
    }
    if (best) return best;
    if (!FIXED.test(low)) for (i = 0; i < forms.length; i++) {
      got = this.done(forms[i]);
      if (got.length && got.every(function (h) { return self.weigh(h[0], h[1], '') === 'have'; })) return { status: 'have', hits: got, note: '' };
    }
    // Two in one: "shipping and receiving", "fiber and copper cabling", "load and unload trailers".
    var two = !inside && term.split(/\s*(?:,|\/|&|\b(?:and|or)\b)\s*/i).filter(Boolean);
    if (two && two.length > 1 && two.length < 5 && two.every(function (x) { return x.length > 1; })) {
      var last = two[two.length - 1].split(/\s+/);
      if (last.length > 1 && two[0].indexOf(' ') < 0) two = two.map(function (x, k) { return k < two.length - 1 && x.indexOf(' ') < 0 && !/^[A-Z]{2,}$/.test(x) ? [x].concat(last.slice(1)).join(' ') : x; });
      var each = two.map(function (x) { return self.find(x, names, named, true); }), yes = each.filter(function (x) { return x.status === 'have'; }), some = each.filter(function (x) { return x.status !== 'miss'; });
      var hits = [].concat.apply([], some.map(function (x) { return x.hits; }));
      if (yes.length === each.length || (yes.length && / or /i.test(term))) return { status: 'have', hits: hits, note: '' };
      if (some.length) { var gone = two.filter(function (x, k) { return each[k].status === 'miss'; }); return { status: 'near', hits: hits, note: gone.length ? 'We did not find ' + gone.join(' or ') + '.' : '' }; }
    }
    if (/[+#\d]/.test(term)) return { status: 'miss', hits: [], note: '' };
    if (!FIXED.test(low)) for (i = 0; i < forms.length; i++) {
      got = this.close(forms[i], named).filter(function (h) { return self.weigh(h[0], h[1], fold(label)); });
      if (got.length) return { status: 'near', hits: got, note: '' };
    }
    var next = NEIGHBORS[low] || NEIGHBORS[termTokens(term, true).map(function (t) { return t.norm; }).join(' ')], T = forms[0], core = low.replace(/ (?:systems?|software|skills?|platforms?|tools?)$/, '');
    next = next || NEIGHBORS[core];
    EQUAL.forEach(function (g) { if (!next && (g.indexOf(low) >= 0 || g.indexOf(core) >= 0)) g.forEach(function (x) { next = next || NEIGHBORS[x]; }); });
    for (i = 0; next && i < next.length; i++) {
      got = [];
      otherNames(next[i], []).forEach(function (N) { if (!got.length) { got = self.phrase(N); if (!got.length) got = self.done(N); } });
      got = got.filter(function (h) { return self.weigh(h[0], h[1], ''); });
      if (got.length) return { status: 'near', hits: got.slice(0, 3), note: '' };
    }
    // All but the last word of a longer name.
    if (T.length > 2) { got = this.phrase(T.slice(0, -1)); if (got.length) return { status: 'near', hits: got.slice(0, 3), note: '' }; }
    // "Food cost" without the "control" is a start, not a yes.
    if (T.length > 1 && TAILS.test(T[T.length - 1].norm) && !(T.length === 2 && BROAD.test(T[0].norm)) && !named) {
      got = this.phrase(T.slice(0, -1));
      if (!got.length && T.length === 2) got = this.tk.filter(function (t) { return t.root === T[0].root; }).map(function (t) { return [t.start, t.end]; });
      if (got.length) return { status: 'near', hits: got.slice(0, 3), note: '' };
    }
    return { status: 'miss', hits: [], note: '' };
  };

  // ---- Years, school and the rest of the conditions.
  var WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, ten: 10 };
  function plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  /** Years covered by the job dates, overlaps counted once. School lines are left out. null = no dates to read. */
  Resume.prototype.span = function (now) {
    var mon = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec', at = '(?:(' + mon + ')[a-z]*\\.?,? +|(\\d{1,2})/)?((?:19|20)\\d\\d)';
    var re = new RegExp(at + '\\s*(?:-+|to|through|until)\\s*(?:' + at + '|(present|current|now|today))', 'g'), jobs = [], m, self = this;
    while ((m = re.exec(this.low)) !== null) {
      var line = this.around(m.index, m.index + m[0].length).line;
      if (/universit|college|bachelor|associate'?s? degree|\bdiploma|high school|\bdegree\b/.test(line)) continue;
      var num = function (name, digits, year, end) { var k = name ? mon.split('|').indexOf(name) : digits ? digits - 1 : 0; return +year * 12 + k + (end && (name || digits) ? 1 : 0); };
      var a = num(m[1], m[2], m[3]), b = m[7] ? now.getFullYear() * 12 + now.getMonth() : num(m[4], m[5], m[6], true);
      if (b > a && b - a < 720) jobs.push([a, b, m.index, m.index + m[0].length]);
    }
    if (!jobs.length) return null;
    jobs.sort(function (x, y) { return x[0] - y[0]; });
    var sum = 0, end = 0;
    jobs.forEach(function (j) { sum += Math.max(0, j[1] - Math.max(j[0], end)); end = Math.max(end, j[1]); });
    return { years: sum / 12, hits: jobs.map(function (j) { return [j[2], j[3]]; }) };
  };
  var GENERIC = /^(?:year|month|experience|work|working|related|relevant|similar|least|minimum|more|prior|previous|recent|professional|required|preferred|equivalent|strong|proven|hands|role|environment|must|plu|in|with|as|on|for|at|to|from|or|field|position|setting|and|is|be|have|has|full|time|paid|total|combined|any|other|using|need|you|your|our|we|will)$/;
  function subject(s) { return termTokens(s.slice(0, 90), false).filter(function (t) { return !GENERIC.test(t.norm) && !/\d/.test(t.norm) && t.norm.length > 2; }); }

  Resume.prototype.condition = function (ask, line, now) {
    var self = this, low = fold(clean(ask)), m, hits;
    var first = function (re) { var x = self.low.match(re); return x ? [[x.index, x.index + x[0].length]] : []; };
    // Years.
    if ((m = low.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|ten)\b.*?\b(year|yr|month)/)) && !/of age|years? old|older/.test(low)) {
      var need = +(WORDS[m[1]] || m[1]) / (m[2] === 'month' ? 12 : 1), rest = fold(clean(line)), about = subject(rest.slice(rest.indexOf(low) + low.length).split(/[.;:]/)[0]), best = null, re = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|ten)\+?(?: or more)? ?(?:\+ )?(years?|yrs?)\b/g, x;
      var topic = about.slice(0, 5).map(function (t) { return t.w; }).join(' ');
      while ((x = re.exec(this.low)) !== null) {
        var n = +(WORDS[x[1]] || x[1]), ctx = this.around(x.index, x.index + x[0].length), after = termTokens(ctx.after.split(/[.;]/)[0] || ' ', false).concat(termTokens(ctx.before.split(/[.;]/).pop() || ' ', false));
        if (/\bage|old\b/.test(ctx.after.slice(0, 8))) continue;
        var fits = !about.length || about.some(function (t) { return after.some(function (r) { return r.root === t.root; }); });
        var s = n >= need ? (fits ? 'have' : 'near') : fits ? 'miss' : null;
        if (s && (!best || s === 'have' || (s === 'near' && best.status === 'miss'))) best = { status: s, hits: [[x.index, x.index + x[0].length]], note: s === 'near' ? 'Your resume says ' + plural(n, 'year') + ', but not clearly of this.' : s === 'miss' ? 'Your resume says ' + plural(n, 'year') + '.' : '' };
      }
      if (best && best.status === 'have') return best;
      var span = this.span(now);
      if (span) {
        var y = Math.round(span.years), text = 'The job dates on your resume add up to about ' + (span.years < 0.75 ? 'half a year or less' : plural(Math.max(1, y), 'year')) + '.';
        if (span.years + 0.3 < need) return { status: best && best.status === 'near' ? 'near' : 'miss', hits: best ? best.hits : [], note: text };
        return { status: 'near', hits: span.hits, note: text + ' Only you know how many count.' };
      }
      return best || { status: 'near', hits: [], note: 'We could not read job dates on your resume.' };
    }
    // School. A higher degree covers a lower one.
    var LEVEL = [[/\bph\.?d|doctorate/, 5], [/master/, 4], [/bachelor|college degree/, 3], [/associate/, 2], [/high school|\bged\b/, 1]], want = LEVEL.filter(function (l) { return l[0].test(low); }).pop();
    if (want) {
      var got = [], add = function (level, re, src) { var r; re.lastIndex = 0; while ((r = re.exec(src)) !== null) got.push([level, r.index, r.index + r[0].length]); };
      add(5, /\bPh\.?D\b|\b[Dd]octor(?:ate| of)\b/g, this.text); add(4, /\b[Mm]aster['’]?s?(?: [Dd]egree| of| in)\b|\bM\.[SA]\.|\bMBA\b|\bM\.?Ed\b|\bMSN\b|\bMSW\b|\bMS (?:in )(?=[A-Z])/g, this.text);
      add(3, /\b[Bb]achelor['’]?s?(?: (?:[Dd]egree|of|in)(?: (?:in|of))?(?: [A-Z][a-z]+)?)?|\bB\.\s?[SA]\.(?:[A-Z]\.)*|\bB(?:BA|SN|FA|Sc|SCE|SEE|SME|SW)\b|\bB[SA](?=,? (?:in |of )?(?!Office|Excel|Word)[A-Z][a-z])/g, this.text);
      add(2, /\b[Aa]ssociate['’]?s?(?: [Dd]egree| of| in)\b|\bA\.\s?A\.(?:\s?S\.)?|\bA\.\s?S\.|\bA(?:AS|SN|DN)\b|\bA[AS](?= in )/g, this.text); add(1, /\b[Hh]igh [Ss]chool(?: [Dd]iploma| [Gg]raduate)?|\bG\.?E\.?D\.?(?![a-z])|\bHS [Dd]iploma/g, this.text);
      got = got.filter(function (g) { return self.weigh(g[1], g[2], '', true) === 'have' && !(g[0] === 1 && /\bhigh school (?:student|teacher|math|english|coach|science|football|basketball)/.test(self.low.slice(g[1], g[1] + 28))); });
      hits = got.filter(function (g) { return g[0] >= want[1]; }).map(function (g) { return [g[1], g[2]]; });
      if (hits.length) {
        var field = (low.match(/ in (.+)$/) || [])[1], F = field ? subject(field) : [];
        if (F.length && !hits.some(function (h) { var l = tokens(self.around(h[0], h[1]).line); return F.some(function (f) { return l.some(function (r) { return r.root === f.root; }); }); })) return { status: 'near', hits: hits, note: 'Your resume shows the degree, not clearly in this field.' };
        return { status: 'have', hits: hits, note: '' };
      }
      return { status: 'miss', hits: [], note: got.length ? 'Your resume shows a lower level of school.' : '' };
    }
    if ((m = low.match(/(\d{2,3})\+? ?(?:wpm|words)/))) {
      x = this.low.match(/(\d{2,3})\+? ?(?:wpm|words per minute)/);
      if (!x) return { status: 'miss', hits: [], note: '' };
      return { status: +x[1] >= +m[1] ? 'have' : 'miss', hits: [[x.index, x.index + x[0].length]], note: +x[1] >= +m[1] ? '' : 'Your resume says ' + x[1] + '.' };
    }
    if (/driving record|\bmvr\b|motor vehicle/.test(low)) { hits = first(/(?:clean|good|safe|excellent)(?: \w+)? (?:driving record|mvr|motor vehicle record)|(?:no|zero) (?:accidents|violations)/); return { status: hits.length ? 'have' : 'miss', hits: hits, note: '' }; }
    if (/driver'?s?'? licen/.test(low)) return this.papers("driver's license");
    // The rest is for the application form or the interview. It is marked only if the resume happens to say it.
    if ((m = low.match(/(\d{2,3})\+? ?(?:lb|pound)/))) { x = this.low.match(/(?:lift|carr|move)\w*[^\n.;]{0,24}?(\d{2,3})\+? ?(?:lb|pound)/); hits = x && +x[1] >= +m[1] ? [[x.index, x.index + x[0].length]] : []; }
    else if (/on[- ]call/.test(low)) hits = first(/\bon[- ]call\b/);
    else if (/overnight|night|evening|weekend|holiday|saturday|sunday|rotating|swing|graveyard|\bshift/.test(low)) { m = low.match(/overnight|night|evening|weekend|holiday|saturday|sunday|rotating|swing|graveyard/); hits = m ? first(new RegExp('\\b' + m[0] + 's?\\b[^\\n.;]{0,20}\\b(?:shifts?|avail\\w*)|\\bavail\\w*[^\\n.;]{0,30}\\b' + m[0] + 's?\\b')) : []; }
    else if (/overtime/.test(low)) hits = first(/\bovertime\b/);
    else if (/travel/.test(low)) hits = first(/\b(?:willing|able) to travel\b|\btravel(?:ed|s)? (?:to|between|up to)\b|\b\d+ ?% travel\b/);
    else hits = [];
    return { status: hits.length ? 'have' : 'miss', hits: hits, note: '', form: true };
  };

  // What to do about it, honestly. One sentence for each requirement that is missing or unclear.
  var PAPER_WORD = /licen[cs]e|certif|\bcard\b|permit|endorsement|credential|clearance|registration|(?:comptia|network|security|server|\ba)\+/i;
  function kindOf(s) {
    if (PAPER_WORD.test(s.label) || new RegExp('\\b(?:licensed|certified|registered)\\b[^,;]*\\(' + esc(s.label) + '\\)', 'i').test(s.line || '') || PAPERS.some(function (p) { return p.t.test(fold(s.label)); }) || /^(?:cdl|class [abc] cdl|cissp|cism|cisa|ceh|ccn[ap]|csm|cfa|cfp|shrm.*|s?phr|lmsw|lcsw)$/i.test(s.label)) return 'paper';
    return NAMES.has(s.word) || LABEL[s.word] || PRODUCT.test(s.word) || /^(?:Google|Microsoft|Adobe|Apple|Amazon|QuickBooks|Salesforce|Oracle|SAP|Workday|ServiceNow|Python|SQL|Java|Excel|Tableau|Photoshop|Zendesk|Terraform|Docker|Kubernetes)\b/.test(s.label) || /^[A-Z]/.test(s.label) && s.cert || /[a-z][A-Z]|[+#]|\.js$/.test(s.label) ? 'tool' : 'work';
  }
  function step(s) {
    if (s.kind === 'years') return s.status === 'near' ? 'Count only the years that fit, then say the number in your summary.' : 'Do not round up. If you have more than your resume shows, add the missing jobs and dates.';
    if (s.kind === 'school') return s.status === 'near' ? 'If your degree fits, write out its full name and field.' : 'Add it only if you finished it. If the posting accepts experience instead, make your experience easy to find.';
    if (s.kind === 'paper') return s.status === 'near' ? 'If you hold this one now, write its full name the way the posting does. If you are still working on it, say that.' : 'Add it only if you hold it, with its full name. If you do not, leave it off.';
    if (s.kind === 'speed') return 'Test yourself, then add your real number.';
    if (s.kind === 'tool') return s.status === 'near' ? 'If you have used it, name it the way the posting does.' : 'Add it only if you have used it, in the bullet for the job where you used it.';
    return s.status === 'near' ? 'If it means the same work, use the posting’s words for it.' : 'Add it only if you have done it, in the bullet for the job where you did it.';
  }

  // "Tableau or Power BI": with one of them on the resume, the other is not a gap.
  function oneOf(skills) {
    var byLine = Object.create(null);
    skills.forEach(function (s) { (byLine[s.line] = byLine[s.line] || []).push(s); });
    Object.keys(byLine).forEach(function (line) {
      var low = line.toLowerCase(), row = byLine[line].map(function (s) { return { s: s, at: low.indexOf(s.label.toLowerCase()) }; }).filter(function (x) { return x.at >= 0; }).sort(function (a, b) { return a.at - b.at; });
      for (var i = 0; i < row.length; i++) {
        var set = [row[i].s], or = false, j = i;
        while (j + 1 < row.length) {
          var gap = low.slice(row[j].at + row[j].s.label.length, row[j + 1].at);
          if (!/^\s*(?:,|,?\s*or\b)\s*$/.test(gap)) break;
          set.push(row[++j].s);
          if (/or/.test(gap)) { or = true; break; }
        }
        if (!or) { i = j; continue; }
        var yes = set.filter(function (s) { return s.status === 'have'; })[0];
        if (yes) set.forEach(function (s) { if (s.status !== 'have') s.or = yes.label; });
        i = j;
      }
    });
  }

  function check(posting, resume, now) {
    var text = clean(posting), r = read(text), cv = clean(resume).trim();
    r.compared = cv.length > 0;
    r.conds = r.asks.map(function (a) { return { label: a, line: r.askLines[a.toLowerCase()].text, level: r.askLines[a.toLowerCase()].level }; });
    if (!r.compared) return r;
    var R = new Resume(cv), names = shortForms(text), papers = {};
    // "Certified Nursing Assistant" in the title and "CNA certification" below it are one paper.
    r.skills = r.skills.filter(function (s) {
      var low = fold(s.label), at = -1;
      PAPERS.some(function (p, i) { return p.t.test(low) && ((at = i), true); });
      return at < 0 || !papers[at] && (papers[at] = true);
    });
    r.resume = R.text;
    r.skills.forEach(function (s) {
      var at = s.line.indexOf(s.label), named = /^[A-Z]/.test(s.label) && at > 0 && !/(?:^\W*|[.:;!?]\s*)$/.test(s.line.slice(0, at));
      var got = /\b\d{2,3}\+? ?(?:wpm|words per minute)/i.test(s.label) ? R.condition(s.label, s.label, now || new Date()) : R.find(s.label, names, named);
      s.status = got.status; s.hits = tidy(got.hits); s.note = got.note; s.kind = /wpm|words per minute/i.test(s.label) ? 'speed' : kindOf(s); s.step = got.status === 'have' ? '' : step(s);
    });
    oneOf(r.skills);
    r.words.forEach(function (s) { s.status = R.phrase(termTokens(s.word, false)).length ? 'have' : 'miss'; });
    r.conds.forEach(function (c) {
      var got = R.condition(c.label, c.line, now || new Date()), low = c.label.toLowerCase();
      c.status = got.status; c.hits = tidy(got.hits); c.note = got.note; c.form = !!got.form;
      c.kind = got.form ? 'form' : /degree|diploma|\bged\b|bachelor|associate|master/.test(low) ? 'school' : /years?|yrs?|months?/.test(low) ? 'years' : 'paper';
      c.step = got.status === 'have' ? '' : /record/.test(low) ? 'Say it only if it is true. Employers can check.' : step(c);
    });
    return r;
  }

  // Postings hold every word there is: "constructor" is not a name in these lists (12-30, a real posting stopped the check).
  [SHORTHAND, PAST, ROOTS, LABEL, TALK, NEIGHBORS, BY_FORM, WORDS].forEach(function (d) { Object.setPrototypeOf(d, null); });
  /** Is this one of the skills this file knows by name? The job feed keeps only those (supabase/functions/_shared/job-feed/sources.mjs). */
  function known(x) { return !!BY_FORM[String(x).toLowerCase().trim().replace(/[ -]+/g, ' ')]; }
  root.ATSPosting = { read: read, check: check, known: known };
  if (!root.document) return;

  var TEMPLATE = `
<div class="jm-in">
<div class="jm-f"><label for="jmJob">The job posting</label><textarea id="jmJob" maxlength="20000" placeholder="Paste the full posting: duties, requirements and all."></textarea></div>
<div class="jm-f"><label for="jmCv">Your resume</label><textarea id="jmCv" maxlength="50000" placeholder="Paste your resume text, all of it."></textarea><p class="jm-file"><button type="button" class="jm-pick" id="jmPick">Or choose a PDF or Word file</button><input type="file" id="jmFile" accept=".pdf,.docx" hidden aria-label="Resume file, PDF or Word"><span id="jmFileSay" role="status"></span></p></div>
</div>
<div class="jm-acts"><button type="button" class="btn btn--main" id="jmRun">Check my resume against this job</button><button type="button" class="btn btn--out-l" id="jmClear">Clear</button><p class="jm-say" id="jmSay" role="status"></p></div>
<p class="jm-note">Free, as often as you like, with the whole answer on this page. It runs in your browser, so neither text is sent to us. No resume at hand? Leave that box empty to see what the job asks for.</p>
<div class="jm-out" id="jmOut" tabindex="-1" hidden></div>
`;

  function start(box) {
    if (!box.querySelector('#jmJob')) box.innerHTML = TEMPLATE;
    var $ = function (id) { return box.querySelector('#' + id); };
    var job = $('jmJob'), cv = $('jmCv'), out = $('jmOut'), say = $('jmSay'), input = $('jmFile'), fileSay = $('jmFileSay');
    var page = box.getAttribute('data-page') || 'keyword-extractor', file = null, readId = 0;

    function tell(text, bad) { say.textContent = text; say.classList.toggle('is-bad', !!bad); }
    // What is missing is said at the empty box itself: on a phone the button is a screen below it (need.js)
    function need(field, words, filled) {
      hide(); tell('');
      if (!root.ATSNeed) { tell(words, true); field.focus(); return; }
      root.ATSNeed.say(field, words, { fields: [field], filled: filled });
    }
    function clearNeeds() { if (root.ATSNeed) [job, cv, $('jmPick')].forEach(function (n) { root.ATSNeed.clear(n); }); }
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
    function hide() { out.hidden = true; out.replaceChildren(); }

    var marks = {};
    function pills(list) {
      var ul = el('ul', 'jm-pills');
      list.forEach(function (s) {
        var li = el('li', s.status ? 'is-' + s.status : '');
        li.append(s.label);
        if (s.count > 1) li.append(el('small', '', s.count + ' times'));
        ul.append(li);
      });
      return ul;
    }
    function group(title, note) {
      var g = el('div', 'jm-g');
      g.append(el('h4', 'jm-gh', title));
      if (note) g.append(el('p', 'jm-gn', note));
      out.append(g);
      return g;
    }
    function listed(title, list) { if (list.length) group(title).append(pills(list)); }

    // Go to the words in the marked resume below. Only ever on a click.
    function jump(s, cls, text) {
      var b = el('button', cls, text);
      b.type = 'button';
      b.addEventListener('click', function () {
        var m = marks[s.hits[0][0]];
        if (!m) return;
        m.focus({ preventScroll: true });
        m.scrollIntoView({ block: 'center' });
      });
      return b;
    }
    // The line of the resume the words stand in, for "your resume says".
    function said(r, s) {
      if (!s.hits.length) return '';
      var from = r.resume.lastIndexOf('\n', s.hits[0][0] - 1) + 1, to = r.resume.indexOf('\n', s.hits[0][1]);
      return short(r.resume.slice(from, to < 0 ? r.resume.length : to), s.hits[0][0] - from);
    }
    function short(text, at) {
      var t = text.replace(/^[\s\-–•*·]+/, '').trim();
      if (t.length <= 150) return t;
      var from = Math.max(0, (at || 0) - 60);
      return (from ? '… ' : '') + t.slice(from, from + 140).replace(/^\S*\s/, from ? '' : '$&').replace(/\s+\S*$/, '') + ' …';
    }
    var LEVEL = { required: 'Required', preferred: 'Preferred', mentioned: 'Mentioned' };

    // One requirement, where the posting asks for it, and what to do.
    function rows(r, list) {
      var ul = el('ul', 'jm-rows');
      list.forEach(function (s) {
        var li = el('li', 'is-' + s.status), h = el('p', 'jm-rh');
        h.append(el('b', '', s.label.charAt(0).toUpperCase() + s.label.slice(1)), ' ', el('span', 'jm-tag', LEVEL[s.level]));
        li.append(h);
        var from = short(s.line, s.line.indexOf(s.label));
        if (from.toLowerCase().replace(/\W+$/, '') !== s.label.toLowerCase()) li.append(el('p', 'jm-q', 'The posting: “' + from + '”'));
        if (s.status === 'near' && s.hits.length && s.kind !== 'years') {
          var q = el('p', 'jm-q', 'Your resume: “' + said(r, s) + '” ');
          q.append(jump(s, 'jm-link', 'Show it'));
          li.append(q);
        }
        li.append(el('p', 'jm-st', (s.note ? s.note + ' ' : '') + s.step));
        ul.append(li);
      });
      return ul;
    }

    function found(r, list) {
      var ul = el('ul', 'jm-pills');
      list.forEach(function (s) {
        var li = el('li', 'is-have'), b = jump(s, 'jm-hit', s.label);
        b.append(el('span', 'sr-only', ', show it in your resume'));
        li.append(b);
        ul.append(li);
      });
      return ul;
    }

    // The resume itself, every word the check went by marked where it stands.
    function marked(r, all) {
      var g = group('Your resume, with those words marked'), spots = [], box = el('div', 'jm-res'), at = 0;
      all.forEach(function (s) { if (s.status === 'have' || s.status === 'near') s.hits.forEach(function (h) { spots.push([h[0], h[1], s.status]); }); });
      spots.sort(function (a, b) { return a[0] - b[0] || (a[2] === 'have' ? -1 : 1); });
      if (spots.length) {
        var key = el('p', 'jm-gn jm-keys');
        key.append(el('mark', 'is-have', 'Green'), ' is what the posting asks for. ', el('mark', 'is-near', 'Dashed yellow'), ' is close, or not clear.');
        g.append(key);
      } else g.append(el('p', 'jm-gn', 'We found none of the posting’s requirements in it.'));
      marks = {};
      var last = null;
      spots.forEach(function (p) {
        if (p[1] <= at) { marks[p[0]] = marks[p[0]] || last; return; }
        var from = Math.max(p[0], at);
        last = el('mark', 'is-' + p[2], r.resume.slice(from, p[1]));
        last.tabIndex = -1;
        box.append(r.resume.slice(at, from), last);
        marks[p[0]] = last; at = p[1];
      });
      box.append(r.resume.slice(at));
      g.append(box);
    }

    // The posting's own lines, word for word: our list of names can miss some, the posting itself does not.
    function own(r) {
      if (!r.own.length) return;
      var g = group('The posting’s requirements, in its own words', r.compared ? 'Read these too, because a check like this can miss some. Green is on your resume. Yellow is missing or not clear. Unmarked words were not checked.' : ''), ul = el('ul', 'jm-own');
      r.own.forEach(function (line) {
        var li = el('li'), text = line.text, low = text.toLowerCase(), at = 0, spots = [];
        r.skills.concat(r.compared ? r.conds.filter(function (c) { return !c.form; }) : []).forEach(function (s) {
          var i = low.indexOf(s.label.toLowerCase());
          if (i >= 0 && !spots.some(function (p) { return i < p[1] && p[0] < i + s.label.length; })) spots.push([i, i + s.label.length, s.status]);
        });
        spots.sort(function (x, y) { return x[0] - y[0]; }).forEach(function (p) {
          li.append(text.slice(at, p[0]), el('mark', p[2] ? 'is-' + p[2] : '', text.slice(p[0], p[1])));
          at = p[1];
        });
        li.append(text.slice(at));
        ul.append(li);
      });
      g.append(ul);
    }

    function offer(r) {
      var next = el('div', 'jm-next'), p = el('p');
      p.append(el('b', '', r.compared ? 'Want it rewritten for this job?' : 'Want your resume matched to this posting?'),
        'ATSHack rewrites your resume for this posting, using only what is already on it. A PDF and a Word file by email in about 60 seconds, with no account. ' +
        (r.compared ? 'Your resume and the posting come along, so you do not paste them again.' : 'The posting comes along, so you do not paste it again.'));
      var b = el('button', 'btn btn--main', 'Tailor my resume to this job · $1');
      b.type = 'button';
      b.addEventListener('click', tailor);
      next.append(p, b);
      out.append(next);
    }

    function render(r) {
      out.replaceChildren();
      var n = r.skills.length, none = 'We did not recognize a requirement by name in this posting.';
      if (!r.compared) {
        out.append(el('h3', 'jm-sum', n ? 'What this posting asks for' : none),
          el('p', 'jm-sub', n ? 'Add your resume above and check again to see which of these it already shows.' : 'Read its requirements yourself. The words it repeats are below.'));
        ['required', 'preferred', 'mentioned'].forEach(function (k) { listed({ required: 'Listed as required', preferred: 'Listed as preferred', mentioned: 'Also mentioned' }[k], r.skills.filter(function (s) { return s.level === k; })); });
        listed('Conditions', r.conds);
        own(r);
        listed('Words it repeats', r.words);
        offer(r);
      } else {
        var rank = { required: 0, preferred: 1, mentioned: 2 };
        var all = r.skills.concat(r.conds.filter(function (c) { return !c.form; })), either = all.filter(function (s) { return s.or; });
        var count = all.filter(function (s) { return !s.or; }).sort(function (a, b) { return rank[a.level] - rank[b.level]; }), of = function (v) { return count.filter(function (s) { return s.status === v; }); };
        var have = of('have'), near = of('near'), miss = of('miss'), form = r.conds.filter(function (c) { return c.form; });
        out.append(el('h3', 'jm-sum', count.length ? 'Your resume shows ' + have.length + ' of the ' + count.length + (count.length === 1 ? ' thing' : ' things') + ' we found in this posting' : none));
        out.append(el('p', 'jm-sub', (count.length ? near.length + (near.length === 1 ? ' is' : ' are') + ' not clear and ' + miss.length + (miss.length === 1 ? ' is' : ' are') + ' missing. We counted the skills, licenses, schooling and years we could name in the posting. ' : '') + 'It is a word check for you, not a score. No employer sees it.'));
        if (miss.length) group('Missing from your resume').append(rows(r, miss));
        if (near.length) group('Not clear on your resume').append(rows(r, near));
        if (have.length) group('Already on your resume', 'Choose one to see where it stands.').append(found(r, have));
        if (either.length) {
          var g = group('Not needed as well', 'The posting takes one or the other.'), ul = el('ul', 'jm-own');
          either.forEach(function (s) { ul.append(el('li', '', s.label + ': your resume already shows ' + s.or + '.')); });
          g.append(ul);
        }
        if (form.length) group('Be ready to answer', 'These rarely go on a resume. The application or the interview may ask.').append(pills(form.map(function (c) { return { label: c.label }; })));
        offer(r);
        marked(r, all.concat(form));
        own(r);
        if (n < 4) listed('Words the posting repeats', r.words);
      }
      out.hidden = false;
    }

    function run() {
      var text = job.value.trim(), mine = cv.value.trim();
      clearNeeds();
      if (text.length < 100) return need(job, 'Paste the full job posting first, at least a paragraph.', function () { return job.value.trim().length >= 100; });
      if (mine && mine.length < 50) return need(cv, 'That resume text is very short. Paste all of it, or leave the box empty.', function () { var n = cv.value.trim().length; return !n || n >= 50; });
      var r = check(text, mine);
      render(r);
      tell('');
      out.focus({ preventScroll: true });
      out.scrollIntoView({ block: 'start' });
      if (root.gtag) root.gtag('event', 'keyword_extractor_run', { page: page, length: text.length, skills: r.skills.length, with_resume: r.compared, shown: r.skills.filter(function (s) { return s.status === 'have'; }).length });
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
      clearNeeds();
      var no = function (m) { file = null; if (!root.ATSNeed) { fileSay.textContent = m; return; } fileSay.textContent = ''; root.ATSNeed.say($('jmPick'), m, { filled: function () { return cv.value.trim().length >= 50; } }); };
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
      readId++; file = null; job.value = ''; cv.value = ''; input.value = ''; fileSay.textContent = ''; hide(); tell(''); clearNeeds(); job.focus();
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
