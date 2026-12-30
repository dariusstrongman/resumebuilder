/** Skills people really list for common jobs, matched on the job title. First match wins, so special titles stand before broad ones.
 * A title we do not know gets nothing: no list is better than "Teamwork". Shown as "add only if true". */
type Role = { title: RegExp; skills: string[]; crew?: true };

const roles: Role[] = [
  // Office and support titles that contain other trades' words
  { title: /medical (?:billing|cod)|billing special/i, skills: ["ICD-10", "CPT coding", "Claims submission", "Insurance verification", "Denial management", "EHR systems", "HIPAA compliance", "Payment posting"] },
  { title: /medical (?:reception|secretary|office)|patient (?:access|services|registration)/i, skills: ["Patient scheduling", "Insurance verification", "EHR systems", "HIPAA compliance", "Multi-line phones", "Copay collection", "Patient intake", "Medical records"] },
  { title: /medical assistant|\bCMA\b/i, skills: ["Vital signs", "Phlebotomy", "EKG", "Injections", "Patient intake", "EHR systems", "HIPAA compliance", "Medication refills"] },
  { title: /pharmacy tech/i, skills: ["Prescription filling", "Inventory management", "Insurance claims", "Medication counting", "Compounding", "HIPAA compliance", "Customer service", "Cash handling"] },
  { title: /dental/i, skills: ["Chairside assisting", "Dental X-rays", "Sterilization", "Dental charting", "Patient scheduling", "Dentrix", "Infection control", "Insurance verification"] },
  { title: /\bCNA\b|nurs(?:e|ing) (?:aide|assistant)|caregiver|home health|personal care|direct support/i, skills: ["Vital signs", "Activities of daily living", "Patient transfers", "Infection control", "CPR", "Meal preparation", "Medication reminders", "Care documentation"] },
  { title: /\bnurse\b|\bRN\b|\bLPN\b|\bLVN\b|nursing/i, skills: ["Patient assessment", "Medication administration", "IV therapy", "Wound care", "Epic", "Care planning", "Patient education", "BLS", "Triage"] },
  { title: /legal (?:assistant|secretary)|paralegal/i, skills: ["Legal research", "Document drafting", "E-filing", "Case management", "Discovery", "Westlaw", "Calendar management", "Client intake"] },
  { title: /human resources|\bHR\b|recruit|talent acq/i, skills: ["Recruiting", "Onboarding", "Interview scheduling", "HRIS", "Benefits administration", "Employee relations", "Applicant tracking systems", "Payroll"] },
  { title: /payroll/i, skills: ["Payroll processing", "ADP", "Timekeeping", "Wage garnishments", "Payroll taxes", "Excel", "Benefits deductions", "Reconciliation"] },
  { title: /bookkeep|accounts (?:payable|receivable)|accounting (?:clerk|assistant)/i, skills: ["QuickBooks", "Accounts payable", "Accounts receivable", "Bank reconciliation", "Invoicing", "Excel", "Payroll", "Month-end close"] },
  { title: /accountant|\bCPA\b|auditor/i, skills: ["GAAP", "General ledger", "Month-end close", "Account reconciliation", "Financial reporting", "Excel", "QuickBooks", "Tax preparation"] },
  { title: /financial analyst|finance analyst|\bFP&A\b/i, skills: ["Financial modeling", "Forecasting", "Budgeting", "Variance analysis", "Excel", "Power BI", "Financial reporting", "SQL"] },
  { title: /business analyst|systems analyst/i, skills: ["Requirements gathering", "Process mapping", "User stories", "SQL", "Excel", "Stakeholder interviews", "Jira", "Gap analysis"] },
  { title: /data (?:scien|engineer)|machine learning/i, skills: ["Python", "SQL", "Machine learning", "Data pipelines", "Pandas", "Statistics", "Airflow", "Data modeling"] },
  { title: /data entry/i, skills: ["Data entry", "10-key", "Excel", "Data verification", "Record keeping", "Google Sheets", "Filing", "Typing"] },
  { title: /data analyst|reporting analyst|\banalytics\b|\banalyst\b/i, skills: ["SQL", "Excel", "Tableau", "Power BI", "Data analysis", "Data validation", "Dashboards", "Report writing"] },
  // Technology
  { title: /help ?desk|(?:IT|desktop|technical) support|\bIT (?:tech|special)/i, skills: ["Troubleshooting", "Active Directory", "Ticketing systems", "Windows", "Microsoft 365", "Hardware repair", "Password resets", "Remote support", "Networking"] },
  { title: /network (?:eng|admin|tech)|(?:systems?|server) admin/i, skills: ["Windows Server", "Linux", "Active Directory", "Routing and switching", "Firewalls", "VPN", "Backups", "Virtualization"] },
  { title: /cyber|information security|security (?:analyst|engineer)/i, skills: ["SIEM", "Incident response", "Vulnerability scanning", "Risk assessment", "Network security", "NIST", "Log analysis", "Access control"] },
  { title: /\bQA\b|software test|test engineer/i, skills: ["Test cases", "Regression testing", "Bug tracking", "Jira", "Selenium", "API testing", "Test plans", "Agile"] },
  { title: /\bUX\b|\bUI\b|product designer/i, skills: ["Figma", "Wireframing", "Prototyping", "User research", "Usability testing", "Design systems", "User flows", "Accessibility"] },
  { title: /software|developer|programmer|front.?end|back.?end|full.?stack|devops|web engineer|accessibility engineer/i, skills: ["Programming", "Testing", "Debugging", "Code review", "Version control", "REST APIs", "SQL", "Documentation", "Agile"] },
  // Warehouse, driving, making and building
  { title: /dispatch|logistic|transportation (?:coord|special|manager|superv)/i, crew: true, skills: ["Scheduling", "Route planning", "Radio communication", "DOT regulations", "Load planning", "Data entry", "GPS tracking", "Freight coordination"] },
  { title: /warehouse|forklift|material handler|order (?:picker|selector)|picker|\bpacker\b|stocker|shipping|receiving|inventory|distribution cent/i, crew: true, skills: ["Forklift operation", "Warehouse management systems (WMS)", "Cycle counts", "OSHA 10", "Order picking", "Shipping and receiving", "RF scanners", "Pallet jack", "Inventory control"] },
  { title: /\bCDL\b|truck|(?:delivery|route|bus|van) driver|\bdriver\b|courier/i, skills: ["Commercial driver's license (CDL)", "Route planning", "Vehicle inspections", "DOT regulations", "Delivery logs", "Load securing", "GPS navigation", "Defensive driving"] },
  { title: /quality (?:inspect|control|tech|assur)/i, skills: ["Visual inspection", "Calipers and micrometers", "Blueprint reading", "Root cause analysis", "ISO 9001", "Sampling", "Defect tracking", "GD&T"] },
  { title: /welder|welding/i, skills: ["MIG welding", "TIG welding", "Stick welding", "Blueprint reading", "Metal fabrication", "Grinding", "Plasma cutting", "Welding symbols"] },
  { title: /machinist|\bCNC\b/i, skills: ["CNC operation", "CNC setup", "G-code", "Blueprint reading", "Calipers and micrometers", "Lathe", "Milling", "Tolerances"] },
  { title: /electrician|electrical (?:apprentice|tech)/i, skills: ["Wiring", "Conduit bending", "National Electrical Code (NEC)", "Troubleshooting", "Blueprint reading", "Panel installation", "Lockout/tagout", "OSHA 10"] },
  { title: /plumb|pipefitter/i, skills: ["Pipe fitting", "Soldering", "Drain cleaning", "Water heaters", "Leak detection", "Fixture installation", "Blueprint reading", "Plumbing code"] },
  { title: /\bHVAC\b|refrigeration/i, skills: ["EPA 608 certification", "Refrigerant handling", "System diagnostics", "Preventive maintenance", "Ductwork", "Electrical troubleshooting", "Thermostats", "Equipment installation"] },
  { title: /carpent|framer|cabinet/i, skills: ["Framing", "Finish carpentry", "Blueprint reading", "Power tools", "Measuring and layout", "Drywall", "Cabinet installation", "OSHA 10"] },
  { title: /mechanic(?!al)|(?:auto|automotive|diesel|service) tech/i, skills: ["Engine diagnostics", "Brake repair", "Oil changes", "Electrical diagnostics", "Diagnostic scanners", "Suspension repair", "Preventive maintenance", "ASE certification"] },
  { title: /maintenance|facilit(?:y|ies) tech|handyman/i, skills: ["Preventive maintenance", "Electrical repair", "Plumbing repair", "HVAC basics", "Work orders", "Power tools", "Lockout/tagout", "Drywall repair"] },
  { title: /construction|laborer|roofer|concrete|mason/i, crew: true, skills: ["OSHA 10", "Power tools", "Blueprint reading", "Site cleanup", "Concrete work", "Material handling", "Scaffolding", "Demolition"] },
  { title: /machine operator|assembl|production|manufactur|factory/i, crew: true, skills: ["Machine operation", "Assembly", "Quality checks", "Lockout/tagout", "Work instructions", "Hand and power tools", "5S", "Safety procedures"] },
  { title: /landscap|groundskeep|lawn/i, crew: true, skills: ["Mowing", "Irrigation", "Pruning", "Planting", "Equipment maintenance", "Hardscaping", "Pesticide application", "Edging"] },
  // Food, homes, stores and phones
  { title: /\bcook\b|\bchef\b|kitchen|food prep/i, crew: true, skills: ["Food safety", "ServSafe", "Food preparation", "Grill station", "Knife skills", "Inventory ordering", "Kitchen sanitation", "Recipe scaling"] },
  { title: /barista|coffee/i, crew: true, skills: ["Espresso drinks", "Cash handling", "POS systems", "Food safety", "Customer service", "Opening and closing", "Latte art", "Inventory ordering"] },
  { title: /server\b|waiter|waitress|bartend|\bhost(?:ess)?\b|restaurant|food service/i, crew: true, skills: ["POS systems", "Cash handling", "Food safety", "Menu knowledge", "Upselling", "Opening and closing", "Table service", "Alcohol service"] },
  { title: /housekeep|janitor|custodi|cleaner/i, crew: true, skills: ["Floor care", "Deep cleaning", "Laundry", "Chemical safety", "Restocking supplies", "Waste removal", "Room turnover", "Sanitizing"] },
  { title: /security (?:guard|officer)|loss prevention/i, skills: ["Patrols", "Access control", "Incident reports", "CCTV monitoring", "De-escalation", "First aid", "Radio communication", "Guard card"] },
  { title: /cashier|retail|store|merchandis|sales associate/i, crew: true, skills: ["Cash handling", "POS systems", "Stocking", "Merchandising", "Customer service", "Returns and exchanges", "Inventory counts", "Opening and closing"] },
  { title: /call cent|customer (?:serv|supp|care|success)|client serv/i, crew: true, skills: ["Customer service", "CRM software", "Call handling", "Live chat support", "Order processing", "Complaint resolution", "Zendesk", "Data entry"] },
  { title: /real estate|realtor|leasing/i, skills: ["Property showings", "MLS", "Lease agreements", "Contract negotiation", "Tenant screening", "Market analysis", "Yardi", "Client follow-up"] },
  { title: /\bsales\b|account (?:exec|manag)|business develop/i, crew: true, skills: ["Prospecting", "Cold calling", "Salesforce", "Lead generation", "Contract negotiation", "Account management", "Product demos", "Pipeline management"] },
  // Offices, schools and projects
  { title: /executive assistant|personal assistant/i, skills: ["Calendar management", "Travel arrangements", "Expense reports", "Meeting minutes", "Microsoft Office", "Event planning", "Correspondence", "Confidential records"] },
  { title: /clerk|admin|\boffice\b|reception|secretary/i, skills: ["Data entry", "Filing", "Scheduling", "Record keeping", "Multi-line phones", "Spreadsheets", "Written communication", "Microsoft Office"] },
  { title: /project (?:manag|coord)|scrum|program manag/i, skills: ["Project scheduling", "Budget tracking", "Risk management", "Stakeholder communication", "Jira", "Microsoft Project", "Agile", "Status reports"] },
  { title: /product manag|product owner/i, skills: ["Product roadmaps", "User stories", "Backlog management", "User research", "A/B testing", "Jira", "Product launches", "SQL"] },
  { title: /social media|content (?:creat|manag)/i, skills: ["Content calendars", "Instagram", "TikTok", "Canva", "Copywriting", "Video editing", "Social media analytics", "Community management"] },
  { title: /marketing|\bSEO\b/i, skills: ["Digital marketing", "Email marketing", "SEO", "Google Analytics", "Social media", "Copywriting", "Campaign management", "Google Ads"] },
  { title: /graphic|designer/i, skills: ["Photoshop", "Illustrator", "InDesign", "Typography", "Brand guidelines", "Print production", "Figma", "Layout design"] },
  { title: /child ?care|daycare|nanny|preschool/i, skills: ["Child supervision", "CPR", "First aid", "Activity planning", "Early childhood education", "Meal preparation", "Parent communication", "Diapering"] },
  { title: /teacher|teaching|tutor|paraprofessional|instructor|\baide\b/i, skills: ["Lesson planning", "Classroom management", "Differentiated instruction", "Google Classroom", "Student assessment", "IEPs", "Parent communication", "Small group instruction"] },
  { title: /social worker|case (?:manag|worker)|counselor/i, skills: ["Case management", "Crisis intervention", "Client intake", "Treatment planning", "Community resources", "Case notes", "Motivational interviewing", "Advocacy"] },
  { title: /\bhair|barber|cosmetolog|stylist|\bnail\b|esthetic/i, skills: ["Haircutting", "Hair color", "Styling", "Client consultations", "Sanitation", "Appointment booking", "Retail sales", "Cosmetology license"] },
  { title: /mechanical engineer|design engineer/i, skills: ["SolidWorks", "AutoCAD", "GD&T", "Prototyping", "Finite element analysis", "Design for manufacturing", "Tolerance analysis", "Technical drawings"] },
  { title: /civil engineer|structural engineer/i, skills: ["AutoCAD", "Civil 3D", "Site grading", "Stormwater design", "Construction documents", "Permitting", "Cost estimating", "Structural analysis"] },
];

const crewSkills = ["Shift scheduling", "Staff training"];

/** Ten at most. A lead of a crew also gets scheduling and training. Unknown title: an empty list. */
export function skillsForTitle(title: string): string[] {
  const role = roles.find((entry) => entry.title.test(title));
  if (!role) return [];
  const leads = role.crew && /supervis|manager|\blead\b|team leader|foreman/i.test(title);
  return leads ? [...role.skills.slice(0, 6), ...crewSkills, ...role.skills.slice(6)].slice(0, 10) : role.skills;
}

export const allRoleSkills = [...new Set([...roles.flatMap((role) => role.skills), ...crewSkills])];
