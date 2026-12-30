// Invented postings and resumes (12-30), each marked by hand: is this requirement on the resume?
// have = a fair reader says yes; near = partly, or not clear; miss = no. No real person, employer or posting.
// The first 42 were used while the matcher was being improved. The last 12 ("unseen") were written after that and scored once,
// before any fix they led to: 65 of 80 right, where the old matcher had 29. That first score is the honest one to quote.
const p = (trade, posting, resume, want, unseen) => ({ trade, posting, resume, want, unseen: !!unseen });
export const PAIRS = [
p('Retail supervisor', `Store Supervisor
Requirements
- 2+ years of retail experience
- Cash handling and loss prevention
- Inventory counts and visual merchandising
- Microsoft Excel
- Open availability including weekends
Preferred
- Bilingual in Spanish`,
`Dana Reyes
Shift Lead, Corner Market, 2020 - 2024
- Handled cash and balanced 4 registers a night
- Counted inventory every Sunday
- Excelled at training new cashiers
Skills: customer service, fluent in Spanish`,
{ '2+ years': 'near', 'cash handling': 'have', 'loss prevention': 'miss', 'inventory counts': 'have', 'visual merchandising': 'miss', 'microsoft excel': 'miss', 'bilingual': 'have', 'spanish': 'have' }),
p('Med-surg nurse', `Registered Nurse, Med-Surg
Requirements:
- Active RN license
- BLS and ACLS required
- Experience with Epic
- IV insertion and wound care
- 1 year of acute care experience
Preferred: telemetry, PALS`,
`Sam Okafor, Registered Nurse
RN License, State of Texas
Certifications: Basic Life Support (BLS); ACLS in progress
Staff Nurse, Lakeside Hospital, 2021 - Present
- Inserted IVs and dressed wounds for 5 patients per shift
- Charted in Cerner
- Helped pals on the unit with an epic flu season`,
{ 'rn license': 'have', 'bls': 'have', 'acls': 'near', 'epic': 'miss', 'iv insertion': 'have', 'wound care': 'near', '1 year': 'near', 'telemetry': 'miss', 'pals': 'miss' }),
p('CNA', `Certified Nursing Assistant
Requirements
- Current CNA certification
- CPR certification
- Vital signs, bathing and feeding
- Hoyer lift experience
- Able to lift 50 lbs`,
`Priya Lane
Certified Nursing Assistant, Ohio
CPR and First Aid certified
- Took vital signs for 12 residents each shift
- Bathed, fed and dressed residents
- Used mechanical lifts for transfers`,
{ 'cna certification': 'have', 'cpr certification': 'have', 'vital signs': 'have', 'bathing': 'have', 'feeding': 'have', 'hoyer lift': 'near', 'lift 50 lbs': 'miss' }),
p('Medical office, not a nurse', `Clinic Nurse
Requirements
- RN license required
- Phlebotomy
- Electronic medical records
- Patient education`,
`Jo Bell
Medical Receptionist, 2019 - 2023
- Scheduled visits for 3 RNs and 2 registered nurses on call
- Updated the EMR for 40 patients a day
- Enrolled patients in the portal`,
{ 'rn license': 'miss', 'phlebotomy': 'miss', 'electronic medical records': 'have', 'patient education': 'miss' }),
p('CDL driver', `Regional Truck Driver
Requirements
- Class A CDL
- Hazmat endorsement
- 2 years of tractor-trailer experience
- Pre-trip inspections and electronic logs
- Clean driving record`,
`Luis Ortega
Delivery Driver, 2018 - 2024
- Drove a 26-foot box truck, Class B CDL
- Completed pretrip inspections daily
- Kept electronic logs
- Clean driving record since 2016`,
{ 'class a cdl': 'miss', 'hazmat endorsement': 'miss', '2 years': 'near', 'tractor-trailer': 'miss', 'pre-trip inspections': 'have', 'electronic logs': 'have', 'clean driving record': 'have' }),
p('CDL driver, long form', `Flatbed Driver
Must have CDL Class A and a TWIC card. Load securement and tarping required. DOT medical card required. Tanker endorsement is a plus.`,
`Ray Dunn
Commercial Driver’s License, Class A, with tanker and hazmat endorsements
Transportation Worker Identification Credential
- Secured loads with chains and straps
- Tarped lumber and steel
- Hauled flatbed freight in 11 states`,
{ 'cdl class a': 'have', 'twic card': 'have', 'load securement': 'have', 'tarping': 'have', 'medical card': 'miss', 'tanker endorsement': 'have' }),
p('Welder', `Welder / Fabricator
Requirements
- MIG, TIG and stick welding
- Read blueprints and weld symbols
- AWS D1.1 certification
- Plasma cutting
- Overhead crane`,
`Kim Tran
Welder, Harbor Steel, 2017 - 2024
- Welded carbon steel using GMAW and GTAW
- Blueprint reading and tape measure work
- Cut plate with a plasma table
- Ran reports in Amazon Web Services`,
{ 'mig': 'have', 'tig': 'have', 'stick welding': 'miss', 'read blueprints': 'have', 'weld symbols': 'miss', 'aws d1.1': 'miss', 'plasma cutting': 'have', 'overhead crane': 'miss' }),
p('Electrician', `Journeyman Electrician
Requirements
- Journeyman electrician license
- Conduit bending, motor controls and panel installation
- National Electrical Code
- OSHA 30
- 4 years of commercial experience`,
`Ana Wolfe
Journeyman Electrician, licensed in Colorado (JW card)
7 years of commercial and industrial electrical work
- Bent and installed conduit in 3 hospitals
- Installed panels to 400 amps to NEC standards
- OSHA 10-hour card`,
{ 'journeyman electrician license': 'have', 'conduit bending': 'have', 'motor controls': 'miss', 'panel installation': 'have', 'national electrical code': 'have', 'osha 30': 'miss', '4 years': 'have' }),
p('HVAC', `HVAC Service Technician
Requirements
- EPA 608 Universal
- NATE certification preferred
- Refrigerant recovery, brazing, and ductwork
- Heat pumps and rooftop units
- Valid driver's license`,
`Omar Diaz
HVAC Tech, 2016 to 2024
EPA Section 608 Universal Certification
- Recovered refrigerant and brazed copper line sets
- Installed heat pumps and RTUs
- Repaired duct work
Driver license: Texas, Class C`,
{ 'epa 608 universal': 'have', 'nate certification': 'miss', 'refrigerant recovery': 'have', 'brazing': 'have', 'ductwork': 'have', 'heat pumps': 'have', 'rooftop units': 'have', "driver's license": 'have' }),
p('Plumber', `Plumber
Requirements
- Drain cleaning, water heaters and gas piping
- Backflow testing certification
- PEX and copper pipe
- 3+ years as a plumber
- On-call rotation`,
`Tess Hall
Apprentice Plumber, 2023 - 2024
- Cleared drains and replaced water heaters
- Soldered copper pipe
- Worked around natural gas meters`,
{ 'drain cleaning': 'near', 'water heaters': 'have', 'gas piping': 'miss', 'backflow testing': 'miss', 'pex': 'miss', 'copper pipe': 'have', '3+ years': 'miss' }),
p('Line cook', `Line Cook
Requirements
- ServSafe Food Handler card
- Sauté, grill and fryer stations
- Knife skills
- Food prep and portion control
- Work nights and weekends
Nice to have: Toast POS`,
`Noé Peña
Line Cook, Café Olé, 2021 - 2024
- Ran the saute and grill stations on 200-cover nights
- Prepped food and portioned proteins
- Made toast and omelets at Sunday brunch
ServSafe Food Handler, 2023`,
{ 'servsafe food handler': 'have', 'sauté': 'have', 'grill': 'have', 'fryer': 'miss', 'knife skills': 'miss', 'food prep': 'have', 'portion control': 'near', 'toast pos': 'miss' }),
p('Kitchen manager', `Kitchen Manager
Requirements
- ServSafe Manager certification
- Food cost control and menu planning
- Scheduling for a crew of 15
- HACCP
- Inventory ordering`,
`Bea Stone
Sous Chef, 2019 - 2024
ServSafe Food Handler
- Planned menus each season
- Ordered inventory from 6 vendors
- Kept food cost at 28 percent
- Set the schedule for 14 cooks`,
{ 'servsafe manager': 'miss', 'food cost control': 'near', 'menu planning': 'have', 'scheduling': 'near', 'haccp': 'miss', 'inventory ordering': 'have' }),
p('Bookkeeper', `Bookkeeper
Requirements
- QuickBooks Online
- Accounts payable and accounts receivable
- Bank reconciliations and month-end close
- Payroll in Gusto
- Associate degree in accounting`,
`Lee Marsh
Office Bookkeeper, 2018 - Present
- AP/AR for 3 companies in Quick Books Online
- Reconciled 9 bank accounts monthly
- Closed the books at month end
- Ran payroll in ADP
A.A.S. in Accounting`,
{ 'quickbooks online': 'have', 'accounts payable': 'have', 'accounts receivable': 'have', 'bank reconciliations': 'have', 'month-end close': 'have', 'payroll': 'have', 'gusto': 'miss', 'associate degree': 'have' }),
p('Staff accountant', `Staff Accountant
Requirements: Bachelor's degree in Accounting, GAAP, general ledger, journal entries, Excel pivot tables. CPA preferred. NetSuite is a plus. 3-5 years of accounting experience.`,
`Max Cole
BS Accounting, 2017
Accountant, 2018 - 2024
- Posted journal entries and tied out the GL
- Built PivotTables in Excel
- Managed key customer accounts in Net Suite
- CPA candidate, 2 of 4 exams passed`,
{ "bachelor's degree": 'have', 'gaap': 'miss', 'general ledger': 'have', 'journal entries': 'have', 'pivot tables': 'have', 'cpa': 'near', 'netsuite': 'have', '3-5 years': 'near' }),
p('Java developer', `Backend Developer
Requirements
- Java and Spring Boot
- SQL and PostgreSQL
- Docker, Kubernetes
- CI/CD
- REST APIs
Preferred
- Go
- React`,
`Ivy Chen
Software Developer, spring 2020 - 2024
- Built JavaScript front ends and reacted quickly to outages
- Tuned Postgres and MySQL queries
- Ran K8s clusters with Dockerized services
- Set up continuous integration and continuous delivery
- Shipped RESTful APIs
- Helped teams go live`,
{ 'java': 'miss', 'spring boot': 'miss', 'sql': 'near', 'postgresql': 'have', 'docker': 'have', 'kubernetes': 'have', 'ci/cd': 'have', 'rest apis': 'have', 'go': 'miss', 'react': 'miss' }),
p('Data analyst', `Data Analyst
Must have: SQL, Python, R, Tableau or Power BI
Must have: A/B testing and data visualization
Nice to have: Snowflake, dbt
2+ years of analytics experience`,
`Robin R. Vance
Analyst, 2021 - 2024
- Wrote SQL and python scripts for weekly reports
- Built PowerBI dashboards
- Ran A/B tests on checkout
- Shoveled every snowflake off the ramp`,
{ 'sql': 'have', 'python': 'have', 'r': 'miss', 'tableau': 'miss', 'power bi': 'have', 'a/b testing': 'have', 'data visualization': 'near', 'snowflake': 'miss', 'dbt': 'miss', '2+ years': 'near' }),
p('Embedded engineer', `Embedded Engineer
Requirements
- C++ and Python
- C#
- Linux
- Git
- Bachelor's degree in Electrical Engineering`,
`Theo Park
Firmware Developer
- Wrote C and assembly for motor boards
- Digital design and GitHub Actions
- Unix and Linux build machines
B.S. Electrical Engineering`,
{ 'c++': 'miss', 'python': 'miss', 'c#': 'miss', 'linux': 'have', 'git': 'near', "bachelor's degree": 'have' }),
p('IT support', `Help Desk Technician
Requirements
- CompTIA A+ certification
- Active Directory and password resets
- Windows and macOS
- ServiceNow ticketing
- Microsoft 365
Preferred: Network+`,
`Gia Novak
IT Support Specialist, 2022 - 2024
CompTIA A+
- Reset passwords and managed users in AD
- Imaged Windows laptops and cleaned windows in the lab
- Closed 30 tickets a day in Service Now
- Rolled out Office 365`,
{ 'comptia a+': 'have', 'active directory': 'have', 'password resets': 'have', 'windows': 'have', 'macos': 'miss', 'servicenow': 'have', 'microsoft 365': 'have', 'network+': 'miss' }),
p('Cloud administrator', `Cloud Administrator
Requirements
- AWS certification
- Terraform
- Identity and access management
- Incident response
- Bash scripting`,
`Uma Shah
AWS Certified Solutions Architect
- Wrote Terraform modules
- Owned IAM for 4 accounts
- Access to incident dashboards
- No experience with Bash yet; scripts in PowerShell`,
{ 'aws certification': 'have', 'terraform': 'have', 'identity and access management': 'have', 'incident response': 'miss', 'bash': 'miss' }),
p('Warehouse', `Warehouse Associate
Requirements
- Forklift certification
- RF scanner and pallet jack
- Picking and packing
- Shipping and receiving
- Stand for 10 hours
- High school diploma or GED`,
`Vic Moss
Warehouse Worker, 2019 - 2023
- Certified forklift operator
- Picked and packed 120 orders a shift
- Used RF scanners and electric pallet jacks
- Shipped and received freight
G.E.D., 2018`,
{ 'forklift certification': 'have', 'rf scanner': 'have', 'pallet jack': 'have', 'picking and packing': 'have', 'shipping and receiving': 'have', 'high school diploma or ged': 'have' }),
p('Machinist', `CNC Machinist
Requirements
- CNC lathes and mills
- G-code
- GD&T
- Calipers and micrometers
- Blueprint reading
- 5+ years of machining experience`,
`Pat Quill
Machinist with 8 years of machining experience
- Set up Haas CNC mills and a manual lathe
- Edited G code
- Checked parts with calipers and a micrometer
- Read prints and geometric dimensioning and tolerancing callouts`,
{ 'lathes': 'have', 'mills': 'have', 'g-code': 'have', 'gd&t': 'have', 'calipers': 'have', 'micrometers': 'have', 'blueprint reading': 'near', '5+ years': 'have' }),
p('Teacher', `Third Grade Teacher
Requirements
- State teaching license
- Lesson planning and classroom management
- Guided reading and phonics
- IEP meetings
- Google Classroom
Preferred: ESL endorsement`,
`Nia Ford
Third Grade Teacher, 2018 - 2024
Texas Educator Certificate, EC-6
- Planned lessons for 24 students
- Managed a classroom of 24
- Led guided reading groups
- Wrote goals for Individualized Education Programs`,
{ 'teaching license': 'near', 'lesson planning': 'have', 'classroom management': 'near', 'guided reading': 'have', 'phonics': 'miss', 'iep': 'have', 'google classroom': 'miss', 'esl endorsement': 'miss' }),
p('Administrative assistant', `Administrative Assistant
Responsibilities
- Answer phones and schedule meetings
- Prepare expense reports in Concur
Requirements
- Calendar management and travel booking
- Microsoft Word, Excel, Outlook
- Type 60 WPM`,
`Cam Reed
Office Assistant, 2020 - 2024
- Answered a 6-line phone and scheduled meetings for 4 managers
- Booked travel and kept calendars
- Submitted expense reports
- Grew by word of mouth in every role
- MS Office: Excel, Outlook`,
{ 'answer phones': 'have', 'schedule meetings': 'have', 'expense reports': 'have', 'concur': 'miss', 'calendar management': 'near', 'travel booking': 'have', 'microsoft word': 'near', 'excel': 'have', 'outlook': 'have', '60 wpm': 'miss' }),
p('Medical assistant', `Medical Assistant
Requirements
- CMA or RMA certification
- Venipuncture, EKG and injections
- Rooming patients and vitals
- eClinicalWorks
- Prior authorizations`,
`Eli Grant
Medical Assistant, 2021 - 2024
Certified Medical Assistant (CMA), AAMA
- Drew blood and ran electrocardiograms
- Gave injections and flu shots
- Roomed 30 patients a day and took vital signs
- Requested prior auths`,
{ 'cma': 'have', 'venipuncture': 'have', 'ekg': 'have', 'injections': 'have', 'rooming patients': 'have', 'vitals': 'have', 'eclinicalworks': 'miss', 'prior authorizations': 'have' }),
p('Auto technician', `Automotive Technician
Requirements
- ASE certification
- Brake repair and suspension
- Engine diagnostics with scan tools
- Oil changes and tire rotation
- Own hand tools`,
`Hal Cruz
Lube Tech, 2022 - 2024
- Changed oil and rotated tires on 25 cars a day
- Took breaks on schedule during a hiring suspension
- Used base coat paint
- Own full set of hand tools`,
{ 'ase certification': 'miss', 'brake repair': 'miss', 'suspension': 'miss', 'engine diagnostics': 'miss', 'scan tools': 'miss', 'oil changes': 'have', 'tire rotation': 'have', 'hand tools': 'have' }),
p('Carpenter', `Finish Carpenter
Requirements
- Finish carpentry, crown molding and baseboard
- Cabinet installation
- Framing and drywall
- Concrete formwork
- Power tools
- Reliable transportation`,
`Wes Boone
Carpenter, 2015 - 2024
- Installed cabinets and crown moulding in 60 homes
- Framed walls and hung drywall
- Delivered concrete results on tight deadlines
- Power and hand tools`,
{ 'finish carpentry': 'near', 'crown molding': 'have', 'baseboard': 'miss', 'cabinet installation': 'have', 'framing': 'have', 'drywall': 'have', 'concrete formwork': 'miss', 'power tools': 'have' }),
p('Digital marketer', `Marketing Specialist
Requirements
- SEO and Google Ads
- Email marketing in Mailchimp
- Google Analytics
- Copywriting
- Social media
Preferred: Adobe Photoshop, HubSpot`,
`Lia Frost
Marketing Coordinator, 2020 - 2024
- Search engine optimization for 40 pages
- Ran paid search in AdWords
- Sent weekly MailChimp emails
- Reported traffic from GA4
- Wrote copy for ads and social media posts`,
{ 'seo': 'have', 'google ads': 'have', 'email marketing': 'near', 'mailchimp': 'have', 'google analytics': 'have', 'copywriting': 'near', 'social media': 'have', 'photoshop': 'miss', 'hubspot': 'miss' }),
p('Customer support', `Customer Support Representative
Requirements
- Zendesk and Salesforce
- Live chat and inbound calls
- De-escalation
- Typing 45 WPM
- French or Portuguese`,
`Zoë Martin
Call Center Agent, 2021 - 2024
- Took 60 inbound calls and 20 live chats a day
- Logged cases in Salesforce CRM
- Calmed upset callers
Languages: Français (fluent)
Typing speed: 55 WPM`,
{ 'zendesk': 'miss', 'salesforce': 'have', 'live chat': 'have', 'inbound calls': 'have', 'de-escalation': 'near', '45 wpm': 'have', 'french': 'have', 'portuguese': 'miss' }),
p('Project manager', `Project Manager
Requirements
- PMP
- Agile and Scrum
- Risk management and budgeting
- Jira
- Stakeholder management
- 5 years of project management experience`,
`Ty Brooks
Project Manager, 2016 - 2024
Project Management Professional (PMP), 2019
8+ years of project management experience
- Led scrum ceremonies in JIRA
- Managed a $2M budget
- Stayed agile when plans changed
- Kept a risk log for each project`,
{ 'pmp': 'have', 'scrum': 'have', 'risk management': 'near', 'budgeting': 'near', 'jira': 'have', 'stakeholder management': 'miss', '5 years': 'have' }),
p('Loan officer', `Mortgage Loan Officer
Requirements
- NMLS license
- FHA and VA loans
- Loan origination
- Encompass
- CRM
- Sales experience`,
`Fay Ross
Loan Officer, 2019 - 2024
NMLS #000000
- Originated 80 loans a year
- Closed FHA, VA and conventional loans
- Duties encompass follow-up in our customer relationship management system`,
{ 'nmls license': 'have', 'fha': 'have', 'va loans': 'have', 'loan origination': 'have', 'encompass': 'miss', 'crm': 'have' }),

p('Dental assistant', `Dental Assistant
Requirements
- Dental x-rays and radiology certification
- Four-handed dentistry
- Dentrix
- Sterilization and infection control
- CPR certification`,
`Gwen Ash
Dental Assistant, 2020 - 2024
- Took dental X-rays for 15 patients a day
- Sterilized instruments and set trays
- Four handed chairside assisting
- BLS/CPR certified`,
{ 'dental x-rays': 'have', 'radiology certification': 'miss', 'four-handed dentistry': 'near', 'dentrix': 'miss', 'sterilization': 'have', 'infection control': 'miss', 'cpr certification': 'have' }),
p('Security officer', `Security Officer
Requirements
- Guard card
- CCTV monitoring and access control
- Report writing
- First aid certification
- Overnight shifts`,
`Abe Lunn
Security Guard, 2018 - 2023
State guard card, active
- Monitored closed-circuit television for 3 buildings
- Wrote incident reports each shift
- Checked badges at the front desk`,
{ 'guard card': 'have', 'cctv': 'have', 'access control': 'near', 'report writing': 'have', 'first aid certification': 'miss' }),
p('Pharmacy technician', `Pharmacy Technician
Requirements
- PTCB certification
- Prescription processing
- Sterile compounding
- Inventory management
- Insurance claims`,
`Mei Lowe
Certified Pharmacy Technician (CPhT), PTCB
- Processed 300 prescriptions a day
- Compounded creams (non-sterile)
- Resolved insurance claim rejections
- Ordered stock weekly`,
{ 'ptcb certification': 'have', 'prescription processing': 'have', 'sterile compounding': 'miss', 'inventory management': 'near', 'insurance claims': 'have' }),
p('Landscaper', `Landscape Crew Leader
Requirements
- Irrigation repair
- Mowing, pruning and mulching
- Pesticide applicator license
- Skid steer
- Driver's license`,
`Hugo Paz
Landscaper, 2017 - 2024
- Mowed and pruned 30 properties a week
- Repaired irrigation lines
- Ran a skid-steer loader
- Studying for the pesticide applicator license`,
{ 'irrigation repair': 'have', 'mowing': 'have', 'pruning': 'have', 'mulching': 'miss', 'pesticide applicator license': 'near', 'skid steer': 'have', "driver's license": 'miss' }),
p('Hair stylist', `Hair Stylist
Requirements
- Cosmetology license
- Color, highlights and balayage
- Blowouts and haircuts
- Appointment scheduling in Vagaro
- Retail product sales`,
`Kit Dove
Licensed Cosmetologist, Nevada
- Cut and colored hair for 8 clients a day
- Balayage and foil highlights
- Booked clients in Square Appointments
- Sold hair products`,
{ 'cosmetology license': 'have', 'color': 'have', 'highlights': 'have', 'balayage': 'have', 'blowouts': 'miss', 'haircuts': 'near', 'appointment scheduling': 'near', 'vagaro': 'miss' }),
p('Civil engineer', `Civil Engineer
Requirements
- PE license
- AutoCAD Civil 3D
- Stormwater design
- Bachelor's degree in Civil Engineering
- 4+ years of experience`,
`Ned Hart, EIT
B.S.C.E., Civil Engineering, 2019
Design Engineer, 2019 - 2024
- Drew site plans in AutoCAD Civil 3D
- Designed storm water systems for 12 sites
- Taught PE to middle schoolers as a volunteer`,
{ 'pe license': 'miss', 'autocad civil 3d': 'have', 'stormwater design': 'have', "bachelor's degree": 'have', '4+ years': 'near' }),
p('Recruiter', `Recruiter
Requirements
- Full-cycle recruiting
- Applicant tracking system experience, Greenhouse preferred
- LinkedIn Recruiter
- Onboarding
- SHRM-CP preferred`,
`Ada Finch
Recruiter, 2020 - 2024
- Full cycle recruitment for 60 hires a year
- Tracked applicants in an ATS
- Onboarded new hires
- Volunteer in a community greenhouse`,
{ 'full-cycle recruiting': 'have', 'applicant tracking system': 'have', 'greenhouse': 'miss', 'linkedin recruiter': 'miss', 'onboarding': 'have', 'shrm-cp': 'miss' }),
p('Paralegal', `Paralegal
Requirements
- Paralegal certificate
- Legal research in Westlaw or LexisNexis
- Document review and e-filing
- Notary public
- Microsoft Office`,
`Rory Kent
Legal Assistant, 2019 - 2024
- Researched case law in Lexis Nexis
- Reviewed 2,000 documents for discovery
- E-filed motions in 3 counties
- Microsoft Word and Excel
Commissioned Notary Public`,
{ 'paralegal certificate': 'miss', 'legal research': 'near', 'westlaw': 'miss', 'lexisnexis': 'have', 'document review': 'have', 'e-filing': 'have', 'notary public': 'have', 'microsoft office': 'near' }),
p('Barista', `Barista
Requirements
- Espresso machines and latte art
- Cash register and POS systems
- Food handler's permit
- Early morning shifts
- Customer service`,
`Sol Vega
Barista, 2022 - 2024
- Pulled shots on a two-group espresso machine
- Rang up 200 orders a shift on the register
- Provided friendly customer service
- Food Handler Card, 2024`,
{ 'espresso machines': 'have', 'latte art': 'miss', 'cash register': 'have', 'pos systems': 'near', "food handler's permit": 'have', 'customer service': 'have' }),
p('Social worker', `Case Manager
Requirements
- LMSW or LCSW
- Case management and crisis intervention
- Motivational interviewing
- Medicaid
- Bilingual (Spanish) preferred`,
`Iris Vann
Case Worker, 2018 - 2024
Licensed Master Social Worker (LMSW)
- Managed 45 cases
- Interviewed families
- Helped clients enroll in Medicaid and Medicare
- Spanish: beginner`,
{ 'lmsw': 'have', 'case management': 'near', 'crisis intervention': 'miss', 'motivational interviewing': 'miss', 'medicaid': 'have', 'bilingual': 'miss', 'spanish': 'near' }),
p('UX designer', `Product Designer
Requirements
- Figma and Sketch
- Wireframing and prototyping
- User research
- Accessibility (WCAG)
- HTML and CSS`,
`Jules Orr
Designer, 2020 - 2024
- Designed in Figma; hand-drew a sketch for each idea
- Built wireframes and prototypes
- Ran user interviews and usability tests
- Checked contrast against WCAG 2.1
- HTML5, CSS3`,
{ 'figma': 'have', 'sketch': 'miss', 'wireframing': 'near', 'prototyping': 'near', 'user research': 'near', 'wcag': 'have', 'html': 'have', 'css': 'have' }),
p('Hotel front desk', `Front Desk Agent
Requirements
- Opera PMS
- Guest check-in and check-out
- Reservations
- Night audit
- Cash handling
- Conversational Spanish a plus`,
`Tim Oduya
Hotel Clerk, 2021 - 2024
- Checked in 80 guests a day
- Took reservations by phone
- Balanced the cash drawer
- Sang in the city opera chorus`,
{ 'opera pms': 'miss', 'check-in and check-out': 'near', 'reservations': 'have', 'night audit': 'miss', 'cash handling': 'near', 'spanish': 'miss' }),

// ---- unseen
p('Veterinary technician', `Veterinary Technician
Requirements
- Licensed veterinary technician (LVT)
- Anesthesia monitoring and dental cleanings
- Venipuncture and catheter placement
- Digital radiography
- Avimark
- Lift 40 lbs`,
`Bo Whitlow
Vet Assistant, 2021 - 2024
- Restrained animals and drew blood
- Placed IV catheters under supervision
- Took digital radiographs
- Cleaned kennels`,
{ 'licensed veterinary technician': 'miss', 'anesthesia monitoring': 'miss', 'dental cleanings': 'miss', 'venipuncture': 'have', 'catheter placement': 'have', 'digital radiography': 'have', 'avimark': 'miss' }, 1),
p('Insurance agent', `Insurance Agent
Requirements
- Property and casualty license
- Policy renewals and quotes
- Applied Epic
- Outbound calls
- 2 years of insurance sales experience`,
`Mona Kerr
Insurance Sales Agent
4 years of insurance sales experience
- Licensed in property and casualty, Florida
- Renewed 300 policies a year
- Prepared auto and home quotes
- Made 50 outbound calls a day`,
{ 'property and casualty license': 'have', 'policy renewals': 'have', 'quotes': 'have', 'applied epic': 'miss', 'outbound calls': 'have', '2 years': 'have' }, 1),
p('Solar installer', `Solar Installer
Requirements
- OSHA 10
- PV module installation
- Roof work and fall protection
- Conduit runs
- NABCEP certification preferred
- Valid driver's license`,
`Jax Hill
Roofer, 2020 - 2024
- Installed shingles on 90 homes
- Used fall protection harnesses daily
- OSHA 30 card
- Driver's license`,
{ 'osha 10': 'near', 'pv module installation': 'miss', 'fall protection': 'have', 'conduit runs': 'miss', 'nabcep certification': 'miss', "driver's license": 'have' }, 1),
p('HR generalist', `HR Generalist
Requirements
- Benefits administration and open enrollment
- Employee relations
- FMLA and ADA compliance
- Workday HCM
- PHR or SHRM-CP
- Bachelor's degree`,
`Lena Voss, PHR
HR Coordinator, 2019 - 2024
- Administered benefits for 400 employees
- Ran open enrollment each fall
- Tracked FMLA leave
- Each workday started with a safety huddle
B.A. Psychology, State University`,
{ 'benefits administration': 'have', 'open enrollment': 'have', 'employee relations': 'miss', 'fmla': 'have', 'workday hcm': 'miss', 'phr': 'have', "bachelor's degree": 'have' }, 1),
p('Physical therapist assistant', `Physical Therapist Assistant
Requirements
- PTA license
- Gait training and therapeutic exercise
- Manual therapy
- SOAP notes
- CPR certification`,
`Remy Cho
Physical Therapy Aide, 2022 - 2024
- Set up therapeutic exercises for 15 patients a day
- Cleaned tables with soap and water
- Walked patients between parallel bars
CPR certified`,
{ 'pta license': 'miss', 'gait training': 'miss', 'therapeutic exercise': 'have', 'manual therapy': 'miss', 'soap notes': 'miss', 'cpr certification': 'have' }, 1),
p('QA tester', `QA Tester
Requirements
- Manual and automated testing
- Selenium
- Test cases and bug reports in Jira
- SQL
- Agile`,
`Dev Anand
QA Analyst, 2020 - 2024
- Wrote test cases and reported bugs in Jira
- Automated 200 tests with Selenium WebDriver
- Queried MySQL to check data
- Worked in two-week sprints`,
{ 'automated testing': 'have', 'selenium': 'have', 'test cases': 'have', 'jira': 'have', 'sql': 'near', 'agile': 'near' }, 1),
p('Graphic designer', `Graphic Designer
Requirements
- Adobe Illustrator, InDesign and Photoshop
- Typography
- Print production
- Brand guidelines
- After Effects preferred`,
`Suki Bright
Designer, 2018 - 2024
- Illustrated and laid out a 40-page catalog in InDesign
- Adobe Creative Suite: Photoshop, InDesign
- Wrote brand guidelines for 3 clients
- Sent files to print`,
{ 'illustrator': 'miss', 'indesign': 'have', 'photoshop': 'have', 'typography': 'miss', 'print production': 'near', 'brand guidelines': 'have', 'after effects': 'miss' }, 1),
p('Childcare teacher', `Toddler Teacher
Requirements
- CDA credential
- Diapering and potty training
- Circle time and lesson plans
- CPR and First Aid certification
- Brightwheel`,
`Ava Penn
Child Care Assistant, 2021 - 2024
- Changed diapers and potty trained 2-year-olds
- Led circle time songs
- Logged meals in Brightwheel
- Pediatric CPR/First Aid, expires 2028
Child Development Associate (CDA), in progress`,
{ 'cda credential': 'near', 'diapering': 'near', 'potty training': 'have', 'circle time': 'have', 'lesson plans': 'miss', 'cpr and first aid': 'have', 'brightwheel': 'have' }, 1),
p('Painter', `Commercial Painter
Requirements
- Spray equipment and drywall repair
- Scaffolding and boom lift
- Surface preparation
- Color matching
- 3+ years of painting experience`,
`Ike Lund
Painter
5 years of residential painting experience
- Sprayed cabinets with airless equipment
- Patched and repaired drywall
- Prepared surfaces: sanded, caulked, primed
- Matched colors for touch-ups`,
{ 'spray equipment': 'near', 'drywall repair': 'have', 'scaffolding': 'miss', 'boom lift': 'miss', 'surface preparation': 'have', 'color matching': 'have', '3+ years': 'have' }, 1),
p('Supply chain analyst', `Supply Chain Analyst
Requirements
- Demand planning and forecasting
- SAP
- Advanced Excel with VLOOKUP
- Vendor negotiations
- APICS certification preferred`,
`Omar Pell
Buyer, 2019 - 2024
- Forecasted demand for 900 SKUs
- Negotiated with 25 vendors
- Built VLOOKUP and pivot reports in Excel
- Drained sap from maple lines as a teen`,
{ 'demand planning': 'near', 'forecasting': 'have', 'sap': 'miss', 'excel': 'have', 'vlookup': 'have', 'vendor negotiations': 'have', 'apics certification': 'miss' }, 1),
p('Phone technician', `Field Technician
Requirements
- Fiber splicing and coax cable
- Ladder work up to 28 feet
- Customer education
- OTDR
- Bucket truck
- Associate degree or 2 years of experience`,
`Rae Quinn
Cable Technician, 2020 - 2024
- Ran coaxial cable and spliced fiber
- Tested lines with an OTDR
- Drove a bucket truck
- Taught customers to use their equipment`,
{ 'fiber splicing': 'have', 'coax cable': 'have', 'customer education': 'near', 'otdr': 'have', 'bucket truck': 'have', '2 years': 'near' }, 1),
p('Butcher', `Meat Cutter
Requirements
- Meat cutting and trimming
- Band saw and slicer
- Food safety
- Wrapping and labeling
- HACCP certification`,
`Gus Tolan
Butcher, 2016 - 2024
- Cut and trimmed beef, pork and lamb
- Ran the band saw and grinder
- Wrapped and labeled 200 packages a day
- Followed HACCP logs`,
{ 'meat cutting': 'near', 'trimming': 'have', 'band saw': 'have', 'slicer': 'miss', 'food safety': 'near', 'wrapping': 'have', 'labeling': 'have', 'haccp certification': 'miss' }, 1),
];
