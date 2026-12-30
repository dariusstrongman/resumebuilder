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
  var LABEL = { 'linux': 'Linux', 'powershell': 'PowerShell', 'javascript': 'JavaScript', 'typescript': 'TypeScript', 'powerpoint': 'PowerPoint', 'quickbooks': 'QuickBooks', 'github actions': 'GitHub Actions',
    'node.js': 'Node.js', 'postgresql': 'PostgreSQL', 'mysql': 'MySQL', 'hubspot': 'HubSpot', 'power bi': 'Power BI', 'bigquery': 'BigQuery', 'servsafe': 'ServSafe' };

  var KNOWN = new Set(SKILLS.concat(['medications', 'panels', 'register', 'msn']));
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
    if (word === 'excel') return raw === 'Excel' && !/^\s+(?:in|at|as|within|with)\b/.test(after);
    // "Network+" is one certificate, "network" is not: a plus, a digit or a slash after the word means it is part of a longer name.
    if (/^[+\/&][A-Za-z]?/.test(after) && !/^\/[A-Za-z]/.test(after)) return false;
    if (NAMES.has(word)) return /^[A-Z]/.test(raw) && !/(?:^|[.!?:•*]\s*|^\s*-\s*)$/.test(before);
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
    'CPA(?: license)?', 'CFA', 'CFP', 'CMA', 'EA', '[Ee]nrolled [Aa]gent', 'NMLS(?: (?:license|registration|number))?', '[Ss]eries (?:6|7|24|63|65|66)(?:(?:, |,? and |/)(?:6|7|24|63|65|66))*(?: licenses?)?', 'SHRM-(?:CP|SCP)', 'S?PHR', '[Nn]otary [Pp]ublic(?: commission)?', '(?:[Ll]ean )?[Ss]ix [Ss]igma(?: (?:[Gg]reen|[Bb]lack|[Yy]ellow) [Bb]elt)?', '(?:life|property and casualty|insurance) (?:insurance )?license',
    '(?:[Vv]alid |[Cc]urrent )?(?:[Ss]tate )?[Tt]eaching (?:certificate|certification|license|credential)', '(?:[Ee]arly [Cc]hildhood |[Ss]pecial [Ee]ducation |ESL )(?:certificate|certification|endorsement|license)', '[Cc]hild [Dd]evelopment [Aa]ssociate(?: \\(CDA\\))?', 'CDA(?: credential)?', '[Pp]araprofessional certifi(?:cate|cation)', 'ParaPro', 'Praxis',
    '[Gg]uard card', '[Ss]ecurity (?:guard )?license', '[Pp]esticide applicator license', '[Ss]ecurity clearance', '[Ss]ecret clearance'
  ].join('|') + ')(?![A-Za-z0-9])', 'g');

  // Any certificate, license or permit by the words around it: "substitute teaching permit", "TESOL or TEFL certificate".
  var PAPER = /(?:[A-Za-z][\w'’+-]*(?: \([A-Z]\))?(?:\/[A-Za-z][\w'’+-]*)? (?:and |or )?){1,5}(?:certifications?|certificates?|licenses?|permits?|credentials?|endorsements?|clearance)\b/g;
  var PAPER_LEAD = /^(?:.*\b(?:with|have|hold|holds|holding|obtain|get|an?|the|valid|current|active|required|requires|including|be|must|your|our|of|is|any|need|needs|to|for|helpful|preferred|unrestricted|plus)\s+)/i;
  // Product names: "payroll in Gusto", "using IT Glue", "(Fortinet, SonicWall)". Only where a tool is being named, never a place or a company.
  var TOOL_CUE = /\b(?:using|use|uses|software like|tools? like|such as|systems? like|programs? like|platforms? like|(?:payroll|invoices|invoicing|orders|tickets|ticketing|records|charting|scheduling|documentation|reports|books|data|loans|files|budgets|experience|proficien\w+|knowledge|familiar\w*|skills?|certified|trained|timesheets|gradebook) (?:in|with|on|of))\s+((?:[A-Z][\w+#.]*(?:[ -][A-Z][\w+#.]*){0,3})(?:(?:, (?:and |or )?| and | or )[A-Z][\w+#.]*(?:[ -][A-Z][\w+#.]*){0,3})*)/g;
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
    /\b(?:high school diploma(?:(?: or|\/) ?(?:GED|equivalent))*|GED|associate(?:[’']?s)? degree(?: in [a-z]+)?|associate[’']s|(?:bachelor|master)[’']?s?(?: degree)?(?: in [a-z]+(?:(?:,| or| and|, or) [a-z]+){0,2})?|college degree)\b/i,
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
    if (level !== 'mentioned') listsIn(line, out.map(function (f) { return f.word; })).forEach(function (x) { out.push({ word: x.toLowerCase(), raw: x }); });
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
    var section = 'mentioned', skills = {}, words = {}, asks = {}, own = [];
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
      conditions.forEach(function (c) { asks[c.toLowerCase()] = asks[c.toLowerCase()] || c; });
      // Its own requirement lines, word for word: our list of names can miss some, the posting itself does not.
      if (level !== 'mentioned' && !HEAD_REQ.test(line) && !HEAD_PREF.test(line) && line.length > 3 && !/equal opportunity|we offer|\bbenefits\b/i.test(line)) own.push({ text: line.replace(/^[-–•*]\s*/, ''), level: level });
      got.found.forEach(function (f) {
        var s = skills[f.word] || (skills[f.word] = { word: f.word, label: f.cert ? f.raw : label(f.word, f.raw), count: 0, level: 'mentioned' });
        s.count++;
        if (level === 'required' || (level === 'preferred' && s.level === 'mentioned')) s.level = level;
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
    var rank = { required: 0, preferred: 1, mentioned: 2 };
    var by = function (a, b) { return b.count - a.count || a.word.localeCompare(b.word); };
    return {
      skills: Object.keys(skills).map(function (k) { return skills[k]; }).sort(function (a, b) { return rank[a.level] - rank[b.level] || by(a, b); }).slice(0, 40),
      words: Object.keys(words).filter(function (k) { return words[k] > 1; }).map(function (k) { return { word: k, label: k, count: words[k] }; }).sort(by).slice(0, 12),
      asks: Object.keys(asks).filter(function (a) { return !Object.keys(asks).some(function (b) { return a !== b && b.indexOf(a) >= 0; }); }).map(function (k) { return asks[k]; }),
      own: own.slice(0, 14)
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
    var bare = term.replace(/^(?:valid|current|active) /, '').replace(/ (?:certifi(?:ed|cation|cate)s?|licen[sc]es?|cards?|permits?|registration|credentials?)$/, '');
    if (bare !== term) {
      var known = [bare];
      SAME.forEach(function (g) { if (g.indexOf(bare) >= 0) known = known.concat(g); });
      if (known.some(function (f) { return has(resume, f); })) return /^(?:rn|lpn|lvn|cna|bls|acls|pals|cpr|cdl|cdl.*|class [abc] cdl|cpa|servsafe.*|osha 10|osha 30|twic|nmls|cpht)$/.test(bare) ? 'have' : 'miss';
      return 'miss';
    }
    // "CompTIA A+" is not close to "CompTIA Network+", nor OSHA 10 to OSHA 30.
    if (/[+\d]/.test(term)) return 'miss';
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

    // Years, lifting, shifts, licenses and travel: one small line. Then the requirements in the posting's own words, found names marked.
    function extras(r) {
      if (r.asks.length) {
        var a = el('p', 'jm-asks');
        a.append(el('b', '', 'Also asks for: '), r.asks.join(' · '));
        out.append(a);
      }
      if (!r.own.length) return;
      var box = el('div', 'jm-g'), ul = el('ul', 'jm-own');
      box.append(el('p', 'jm-gh', 'Its requirements, in its own words'));
      r.own.forEach(function (line) {
        var li = el('li'), text = line.text.length > 260 ? line.text.slice(0, 257).replace(/\s+\S*$/, '') + '…' : line.text, low = text.toLowerCase(), at = 0, spots = [];
        r.skills.forEach(function (s) {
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
      box.append(ul);
      if (r.compared) box.append(el('p', 'jm-key', 'Green is on your resume. Yellow is not, or is there in other words. Unmarked text is for you to read.'));
      out.append(box);
    }

    function render(r) {
      out.replaceChildren();
      var n = r.skills.length, of = function (k, v) { return r.skills.filter(function (s) { return s[k] === v; }); };
      var none = 'We did not recognize a skill by name in this posting.';
      if (!r.compared) {
        out.append(el('p', 'jm-sum', n ? 'What this posting asks for' : none),
          el('p', 'jm-sub', n ? 'Add your resume above to see which of these it already has. We can miss some, so read the posting’s own list too.' : 'Read its requirements yourself. The words it repeats are below.'));
        group('Listed as required', '', of('level', 'required'));
        group('Listed as preferred', '', of('level', 'preferred'));
        group('Also mentioned', '', of('level', 'mentioned'));
        extras(r);
        group('Words it repeats', '', r.words);
      } else {
        var have = of('status', 'have'), miss = of('status', 'miss');
        out.append(el('p', 'jm-sum', n ? 'This posting, next to your resume' : none),
          el('p', 'jm-sub', 'This compares words only. It is not a score, and no employer sees it. We can miss some, so read the posting’s own list too.'));
        var must = miss.filter(function (s) { return s.level === 'required'; }), rest = miss.filter(function (s) { return s.level !== 'required'; });
        var rule = 'add one only if it is true for you.';
        group('Required, not found:', rule, must);
        group(must.length ? 'Other skills not found:' : 'Not found:', must.length ? 'same rule.' : rule, rest);
        group('Close, in other words:', 'use the posting’s wording if it means the same thing.', of('status', 'near'));
        group('Already on your resume:', '', have);
        extras(r);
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
