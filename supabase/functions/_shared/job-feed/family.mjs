// family.mjs (12-30): what kind of work a job title is. One list for both sides: the daily load marks each job with it, and the search marks what
// a person typed with it, so "warehouse associate" also finds an order picker. A title that fits nothing gets no family and is found by its words only.
// "Customer service rep" at a pizza shop, a gas station or a truck rental counter is store work, not office work: the posting's own words decide.

const STORE_WORDS = /\b(pizza|cash register|cashier|register|fuel|convenience store|store (team|manager|operations)|in[- ]store|restock|stock(ing)? shelves|rental equipment|truck rental|propane|hitch|sandwich|kitchen|crew|dining|oven|merchandis\w+|clean restrooms|tips)\b/i;
const OFFICE_WORDS = /\b(call cent(er|re)|contact cent(er|re)|inbound (calls?|phone)|outbound calls?|phone queue|tickets?|crm|claims|policyholders?|accounts? receivable|billing|office (setting|environment)|work from home|headset|typing|wpm)\b/i;

// order matters: the first that fits wins
const RULES = [
  ['nurse-practitioner', /\bnurse practitioner|\b(fnp|pmhnp|agnp|crnp|aprn)\b/],
  ['licensed-practical-nurse', /\b(lpn|lvn)\b|licensed (practical|vocational) nurse/],
  ['nursing-assistant', /\b(cna|stna|pct)\b|(certified )?(nursing|nurse|nurse'?s) (assistant|aide)|patient care tech/],
  ['registered-nurse', /registered nurse|\brn\b|\b(charge|staff|travel|icu|er|or|med[- ]?surg|clinic|school|hospice|home health) nurse\b/],
  ['medical-assistant', /\b(medical|clinical) assistant\b/, /\bmanager|director/],
  ['caregiver', /\bcaregiver|home health aide|\bhha\b|personal care (aide|assistant|attendant)|direct support professional/],
  ['pharmacy-technician', /pharmacy tech/],
  ['store-manager', /\b((assistant|general|co|deputy|associate) )?store manager\b|\bstore (director|leader)\b|\b(shop|retail|boutique|branch retail) manager\b|assistant (store|retail) (manager|leader)|\bgeneral manager\b.*\b(store|retail)\b/],
  ['retail-supervisor', /\b(store|retail|sales floor|shift|front end) (supervisor|lead|leader)\b|\bkey ?holder\b|\bdepartment (supervisor|manager)\b/, /warehouse|production|manufactur|nurs/],
  ['retail-associate', /\b(retail|store|sales floor|merchandise|beauty|apparel|footwear|front end|grocery|deli|bakery|produce) (sales )?(associate|clerk|team member|specialist|worker|assistant|representative)\b|\b(cashier|stocker|merchandiser|sales associate|retail sales|stock (associate|clerk))\b/, /warehouse|manager|director/],
  ['forklift-operator', /\b(forklift|fork ?lift|reach truck|cherry picker|lift truck|powered industrial truck)\b/, /technician|mechanic|sales/],
  ['warehouse-manager', /\b(warehouse|distribution|fulfillment|dc|logistics|shipping) (operations )?(manager|supervisor|lead|director)\b/],
  ['warehouse-worker', /\b(order|case|parts) (picker|puller|selector|filler|builder)\b|\b(material|package|freight|cargo|baggage) handler\b|\bpicker\b|\bpacker\b|\bpick(ing)? (and|&|\/) ?pack|\bloader\b|\b(warehouse|fulfillment|distribution|shipping|receiving|logistics|dock|inventory)\b.*\b(associate|worker|clerk|operator|specialist|team member|technician|helper|attendant|coordinator|handler|selector|laborer|person)\b|^warehouse\b|\bwarehouse(man|person)\b/, /engineer|software|analyst|sales|architect|driver|manager|director|maintenance/],
  ['truck-driver', /\b(cdl|truck|delivery|route|tractor[- ]trailer|box truck|shuttle|semi) ?(driver|operator)\b|\bdriver\b.*\bcdl\b/],
  ['administrative-assistant', /\b(administrative|admin|executive|office|clerical|legal|department|program) (assistant|associate|clerk|secretary|coordinator|specialist)\b|\bsecretary\b|\bexecutive administrative\b/, /sales|medical office assistant|chef|producer/],
  ['receptionist', /\breceptionist\b|\bfront desk\b/],
  ['office-manager', /\boffice (manager|administrator|supervisor)\b/],
  ['data-entry', /\bdata entry\b|\bdata clerk\b/],
  ['bookkeeper', /\bbookkeep|accounts? (payable|receivable)|\b(ap|ar)[ /](clerk|specialist|coordinator)\b|\baccounting (clerk|assistant|specialist|associate)\b|\bpayroll (clerk|specialist|coordinator|administrator)\b/],
  ['accountant', /\baccountant\b/],
  ['customer-service', /\bcustomer (service|care|support|experience|success|solutions) (rep\w*|associate|agent|specialist|advisor|coordinator|advocate|team member|assistant|professional)\b|\bcall cent(er|re)\b|\bcsr\b/],
  ['software-engineer', /\b(software|backend|back[- ]end|frontend|front[- ]end|full[- ]?stack|web|mobile|ios|android|java|python|\.net|application|embedded software|platform|firmware) (engineer|developer|programmer)\b|\bsoftware development engineer\b|\bsde\b/, /sales|manager|director/],
  ['data-scientist', /\bdata scientist\b|\bmachine learning (engineer|scientist)\b/],
  ['data-engineer', /\bdata (platform )?engineer\b|\betl developer\b/],
  ['data-analyst', /\b(data|business intelligence|bi|reporting|analytics) analyst\b/],
  ['it-support', /\bhelp ?desk\b|\b(it|desktop|technical|service desk|computer|end user) (support|technician|analyst|specialist)\b|\bservice desk\b/, /sales|audit/],
  ['devops', /\b(devops|site reliability|cloud infrastructure|cloud) engineer\b|\bsre\b|\bdevops\b/],
  ['cyber-security', /\b(cyber ?security|information security|infosec|soc|security operations) (analyst|engineer|specialist|architect)\b/],
  ['project-manager', /\b(project|program) manager\b/, /construction/],
  ['construction-manager', /\bconstruction (project )?manager\b|\bsuperintendent\b/, /school/],
  ['electrician', /\belectrician\b/], ['hvac', /\bhvac\b/], ['maintenance-technician', /\bmaintenance (tech\w*|mechanic|worker|associate)\b/],
  ['teacher', /\bteacher\b/, /assistant|aide|substitute/], ['cook', /\b(line|prep|grill|short order) cook\b|^cook\b/], ['security-guard', /\bsecurity (guard|officer)\b/, /information|cyber|systems/]
];

/** @returns {string|null} posting: the job's own text, when there is one; it decides the counter jobs. */
export function family(title, posting = '') {
  const t = String(title || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  for (const [name, yes, no] of RULES) {
    if (!yes.test(t) || (no && no.test(t))) continue;
    if (name === 'retail-supervisor' && posting && !/store|retail|sales floor|key ?holder|department/.test(t) && !STORE_WORDS.test(posting)) continue;   // a shift supervisor at a refinery
    if (name === 'customer-service' && posting && STORE_WORDS.test(posting) && !OFFICE_WORDS.test(posting)) return 'retail-associate';
    return name;
  }
  return null;
}
/** What a person typed: "store manager, retail lead" can be two. */
export const families = (typed) => [...new Set(String(typed || '').split(/\s*[,;/]\s*/).map((t) => family(t)).filter(Boolean))];
// ---- does a word belong to this kind of work? "React" on a store job is not a skill, and neither is "Windows" on a cleaning job.
const set = (s) => new Set(s.split('|'));
// words the skill list knows, but that a posting mostly uses for something else, whatever the job
const VAGUE = set('transfer|transfers|scale|scales|alignment|server|r|go|attendance|vendor|vendors|negotiation|ai|brake|brakes|recruiting|temperature|reacts|closing|opening|register|registers|reading|writing|vital|vitals|assessment|assessments|collection|impression|impressions|display|displays|filling|door|doors|chain|chains|dressing|staging|lighting|deposit|deposits|shaping|backup|abm|layouts|lift|signage|onboarding|dashboard|certification|certifications|licensure|designated certifications|additional certifications|maintain certifications|licenses|current|react|estimate|extraction|injection|pruning|surveillance|layout|accrual|epa|cpt|graphic design|surgical instrument|internal control');
const TECH = set('python|sql|javascript|typescript|java|kotlin|golang|rust|ruby|php|swift|scala|c++|c#|csharp|r|react|react.js|reactjs|next.js|node.js|vue|angular|svelte|django|flask|spring|spring boot|express|.net|aspnet|asp.net|aws|gcp|azure|ec2|s3|lambda|rds|eks|ecs|kubernetes|docker|terraform|cloudformation|jenkins|gitlab|github|git|ci/cd|postgres|postgresql|mysql|mongodb|redis|elasticsearch|snowflake|bigquery|databricks|airflow|dbt|kafka|spark|hadoop|tensorflow|pytorch|agile|scrum|devops|ml|machine learning|nlp|llm|llms|gpt|openai|claude|gemini|llama|copilot|linux|unix|macos|bash|scripting|powershell|windows|windows server|servers|vmware|cisco|routers|switches|firewalls|vpn|tcp/ip|dns|dhcp|wi-fi|rest apis|restful apis|graphql|grpc|etl|elt|cdc|tooling|unit testing|integration testing|cypress|selenium|code review|code reviews|databases|android|ios|figma|sketch|telemetry|database management|data engineering|platform engineering|infrastructure as code|cybersecurity|active directory|statistics|tdd|bdd|ddd');
const HR_SYSTEMS = set('workday|greenhouse|lever|icims|taleo|bamboohr|adp|paylocity|paychex|ukg|successfactors');
const TRADE = set('concrete|masonry|rebar|formwork|drywall|framing|roofing|flooring|painting|plumbing|hvac|carpentry|welding|mig|tig|rigging|excavation|excavator|backhoe|suspension|wiring|conduit|soldering|brazing|pipefitting|refrigeration|boilers|chillers|furnaces|schematics|blueprints|hydraulics|pneumatics|cnc|lathe|mills|calipers|tanker|crane');
const CARE = set('rn|bsn|msn|cna|cnas|lpn|bls|acls|pals|nrp|epic|cerner|meditech|patient care|patient assessment|vital signs|infection control|wound care|iv therapy|phlebotomy|medication administration|medications|medication|personal care|care plans|care plan|telemetry|ekg|charting|injections|triage|home health|long-term care|skilled nursing|catheter care|bathing|toileting|feeding');
const SHIP = set('shipping|receiving|ups|fedex|freight|chain|inventory|labeling');
const GROUP_OF = {}; const of = (f) => GROUP_OF[f] || '';
const AWAY = { warehouse: [TECH, CARE, set('concrete|roofing|drywall|flooring|hvac')], retail: [TECH, TRADE, CARE], nursing: [TECH, TRADE, SHIP], office: [TECH, TRADE], tech: [TRADE, CARE, SHIP] };
const KEEP = { warehouse: set('scales|crane|welding|suspension'), retail: set('signage|register|registers|displays'), office: set('accrual|internal control|cpt|windows|databases|sql|collection|windows server|epic|patient care|personal care'), nursing: set('dressing|telemetry|assessment|assessments|epic|vitals'), tech: set('react|r|go|server|ai|dashboard|dashboards|epic') };
/** label: a skill read from the posting; line: where it stands; title: the job's own title */
export function belongs(label, fam, line = '', title = '') {
  const x = label.toLowerCase().trim(), g = of(fam);
  if (HR_SYSTEMS.has(x)) return /\b(experience|proficien\w+|knowledge|familiar\w*|skilled|use of|using)\b[^.;]{0,60}/i.test(line) && !/\b(apply|application|candidate|account|profile|log ?in|portal)\b/i.test(line) && (g === 'office' || g === '' || g === 'tech');
  if (KEEP[g] && KEEP[g].has(x)) return true;
  if (VAGUE.has(x)) return !g && x === 'react' && /engineer|develop/i.test(title);
  if (g) return !AWAY[g].some((s) => s.has(x));
  return !(TECH.has(x) && /\b(driver|cook|chef|cleaner|janitor|housekeep|teacher|guard|crew|cashier|caregiver|mechanic|maintenance|installer|laborer|attendant|server|bartender|barista|hvac|electrician|plumber)\b/i.test(title));
}
export const GROUPS = {
  warehouse: ['forklift-operator', 'warehouse-worker', 'warehouse-manager'], retail: ['store-manager', 'retail-supervisor', 'retail-associate'],
  nursing: ['registered-nurse', 'licensed-practical-nurse', 'nursing-assistant', 'nurse-practitioner', 'medical-assistant'],
  office: ['administrative-assistant', 'receptionist', 'office-manager', 'data-entry', 'bookkeeper', 'accountant', 'customer-service'],
  tech: ['software-engineer', 'data-scientist', 'data-engineer', 'data-analyst', 'it-support', 'devops', 'cyber-security']
};
for (const g in GROUPS) for (const f of GROUPS[g]) GROUP_OF[f] = g;
