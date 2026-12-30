"""The 12 invented people. Nobody here is real: names, employers, schools and license numbers are made up.
Phone numbers use the 555-01xx range kept for fiction, and email and web addresses use the reserved example domains.

A job is (title, employer, city, (start year, start month), (end year, end month) or None, [bullets]).
A skill is (name, level). `date` picks a date style from DATE_STYLES.
"""

MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
ABBR = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
SEASON = ["Winter", "Winter", "Spring", "Spring", "Spring", "Summer", "Summer", "Summer", "Fall", "Fall", "Fall", "Winter"]

DATE_STYLES = {
    "long": (lambda y, m: f"{MONTHS[m-1]} {y}", " \u2013 ", "Present"),
    "slash0": (lambda y, m: f"{m:02d}/{y}", " - ", "Present"),
    "short_to": (lambda y, m: f"{ABBR[m-1]} {y}", " to ", "Present"),
    "year": (lambda y, m: f"{y}", " \u2013 ", "Present"),
    "iso": (lambda y, m: f"{y}-{m:02d}", " \u2013 ", "Present"),
    "dot": (lambda y, m: f"{ABBR[m-1]}. {y}" if m != 5 else f"May {y}", " \u2013 ", "Present"),
    "apos": (lambda y, m: f"{ABBR[m-1]} \u2019{y % 100:02d}", " \u2013 ", "Now"),
    "slash": (lambda y, m: f"{m}/{y}", "\u2013", "Current"),
    "caps": (lambda y, m: f"{ABBR[m-1].upper()} {y}", " \u2014 ", "PRESENT"),
    "season": (lambda y, m: f"{SEASON[m-1]} {y}", " \u2013 ", "Present"),
    "eu": (lambda y, m: f"{m:02d}.{y}", " \u2013 ", "Present"),
    "long_current": (lambda y, m: f"{MONTHS[m-1]} {y}", " - ", "Current"),
}


def dates(person, job):
    one, sep, now = DATE_STYLES[person["date"]]
    return one(*job[3]) + sep + (one(*job[4]) if job[4] else now)


PEOPLE = [
    dict(id="p01", name="Renata Mu\u00f1oz-Ib\u00e1\u00f1ez", head="Registered Nurse, Medical-Surgical and Telemetry", city="San Antonio, TX", phone="(210) 555-0142", email="renata.munoz@example.com", web="renatamunoz.example", font="Carlito", date="long",
         summary="Bilingual registered nurse with nine years on busy hospital floors. Calm with new graduates, families and full units.",
         jobs=[("Charge Nurse, Medical-Surgical and Telemetry Step-Down Unit", "Mission Bend Regional Hospital", "San Antonio, TX", (2021, 3), None, ["Lead 11 nurses and aides on a 32-bed night unit.", "Cut late medication scans from 9% to 3% in one year.", "Teach the unit class on reading telemetry strips."]),
               ("Staff Nurse, Telemetry", "Loma Verde Medical Center", "Austin, TX", (2018, 6), (2021, 2), ["Cared for five to six cardiac patients per shift.", "Trained 14 new nurses on the bedside charting system."]),
               ("Patient Care Technician", "Loma Verde Medical Center", "Austin, TX", (2016, 1), (2018, 5), ["Took vital signs and drew blood for 20 patients a day."])],
         edu=[("Bachelor of Science in Nursing", "Hill Country State College", "2018")],
         lic=["Registered Nurse, Texas, License 0001427, expires 08/2028", "Advanced Cardiovascular Life Support (ACLS), expires 05/2027"],
         skills=[("Telemetry monitoring", "Expert"), ("IV therapy", "Expert"), ("Wound care", "Advanced"), ("Spanish", "Fluent"), ("Discharge planning", "Intermediate")]),
    dict(id="p02", name="S\u00f8ren Kj\u00e6rgaard", head="Journeyman Electrician, Commercial and Industrial", city="Duluth, MN", phone="218-555-0117", email="s.kjaergaard@example.com", web="kjaergaard-electric.example", font="Liberation Sans", date="slash0",
         summary="Licensed electrician with 12 years in schools, clinics and food plants. Reads prints well and leaves panels clean.",
         jobs=[("Journeyman Electrician", "Northshore Power & Controls", "Duluth, MN", (2019, 4), None, ["Run conduit and wire motor controls for plants up to 480 volts.", "Lead a four-person crew on school remodels.", "Passed 38 of 38 city inspections since 2021."]),
               ("Apprentice Electrician, Second Through Fourth Year", "Iron Range Wiring Co.", "Hibbing, MN", (2015, 5), (2019, 3), ["Pulled wire and set boxes in 60 new homes.", "Kept the tool room stocked and tagged."]),
               ("Warehouse Associate", "Lakehead Building Supply", "Duluth, MN", (2013, 6), (2015, 4), ["Picked and loaded 90 orders a day by forklift."])],
         edu=[("Electrical Construction Diploma", "Twin Ports Technical College", "2015")],
         lic=["Journeyman Electrician, Minnesota, License 0002211", "OSHA 30-Hour Construction, 2022"],
         skills=[("Conduit bending", "Expert"), ("Motor controls", "Advanced"), ("Blueprint reading", "Advanced"), ("PLC troubleshooting", "Intermediate"), ("Forklift", "Certified")]),
    dict(id="p03", name="Zo\u00eb Achterberg", head="High School Science Teacher", city="Grand Rapids, MI", phone="616.555.0163", email="zoe.achterberg@example.org", web="msachterberg.example", font="Carlito", date="short_to",
         summary="Chemistry and biology teacher who runs hands-on labs on a small budget.",
         jobs=[("Chemistry and Biology Teacher", "Riverbend High School", "Grand Rapids, MI", (2020, 8), None, ["Teach five classes of 28 students, grades 10 to 12.", "Raised the state science pass rate from 61% to 74%.", "Won $6,200 in grants for lab equipment."]),
               ("Long-Term Substitute Teacher, Integrated Science and Special Education Inclusion", "Oak Hollow Middle School", "Holland, MI", (2019, 1), (2020, 6), ["Planned and taught daily lessons for 130 students.", "Wrote progress notes for 12 individual education plans."]),
               ("Lab Assistant", "Lakeview State University", "Allendale, MI", (2017, 9), (2018, 12), ["Mixed solutions and set up benches for nine weekly labs."])],
         edu=[("Bachelor of Science, Biology Education", "Lakeview State University", "2018")],
         lic=["Michigan Standard Teaching Certificate, Secondary Science, License 0003098"],
         skills=[("Lesson planning", "Expert"), ("Classroom management", "Advanced"), ("Google Classroom", "Expert"), ("Lab safety", "Advanced")]),
    dict(id="p04", name="Nguy\u1ec5n Th\u1ecb H\u1ea1nh", head="Bookkeeper, Restaurants and Small Retail", city="Garden Grove, CA", phone="(714) 555-0129", email="hanh.nguyen@example.net", web="hanhbooks.example", font="Liberation Sans", date="year",
         summary="Full-charge bookkeeper for 15 years. Closes the month in four days and answers questions in plain words.",
         jobs=[("Full-Charge Bookkeeper", "Golden Lotus Restaurant Group", "Westminster, CA", (2017, 2), None, ["Keep books for seven restaurants with $9.4 million in sales.", "Moved payroll for 160 people to a new system with no missed checks."]),
               ("Accounts Payable Clerk", "Harbor Street Imports", "Long Beach, CA", (2012, 7), (2017, 1), ["Paid 400 vendor bills a month.", "Found $31,000 in double payments in one review."]),
               ("Office Assistant", "Tran Family Dental", "Garden Grove, CA", (2009, 3), (2012, 6), ["Answered phones and balanced the cash drawer every day."])],
         edu=[("Associate of Science, Accounting", "Bolsa Community College", "2011")],
         lic=["Certified Bookkeeper, Certificate 0004410, 2016"],
         skills=[("QuickBooks", "Expert"), ("Payroll", "Expert"), ("Excel", "Advanced"), ("Sales tax filing", "Advanced"), ("Vietnamese", "Native")]),
    dict(id="p05", name="Marcus Bellwether", head="CDL-A Truck Driver, Tanker and Hazmat", city="Tulsa, OK", phone="+1 918 555 0188", email="mbellwether@example.com", web="bellwetherhauls.example", font="Carlito", date="iso",
         summary="Class A driver with 1.1 million miles and no preventable accidents.",
         jobs=[("Tanker Driver, Hazardous Materials", "Red Fork Fuel Transport", "Tulsa, OK", (2018, 10), None, ["Haul fuel to 45 stations across three states.", "Hold a clean record through 22 roadside inspections.", "Coach new drivers on loading rack safety."]),
               ("Over-the-Road Driver", "Prairie Line Freight", "Wichita, KS", (2014, 3), (2018, 9), ["Drove 2,600 miles a week in a 53-foot dry van.", "Delivered on time on 98% of loads."]),
               ("Diesel Shop Helper", "Bellamy Truck Repair", "Tulsa, OK", (2012, 5), (2014, 2), ["Changed oil, tires and brakes on 15 trucks a week."])],
         edu=[("High School Diploma", "Osage Trail High School", "2011")],
         lic=["Commercial Driver License, Class A, Oklahoma, endorsements H, N and T", "TWIC card, expires 11/2027"],
         skills=[("Tanker loading", "Expert"), ("Electronic logs", "Advanced"), ("Pre-trip inspection", "Expert"), ("Route planning", "Advanced")]),
    dict(id="p06", name="Fran\u00e7ois Lef\u00e8vre-Oduya", head="Executive Chef", city="New Orleans, LA", phone="504 555 0175", email="chef.lefevre@example.com", web="lefevrecooks.example", font="Liberation Sans", date="dot",
         summary="Chef with 16 years in hotel and neighborhood kitchens. Steady on food cost, kind on the line.",
         jobs=[("Executive Chef", "The Magnolia Arms Hotel", "New Orleans, LA", (2019, 9), None, ["Run three kitchens and a staff of 42.", "Brought food cost from 36% to 29%.", "Write a new menu four times a year."]),
               ("Sous Chef and Cr\u00eape Station Lead", "Caf\u00e9 \u00c9toile du Bayou", "Lafayette, LA", (2014, 5), (2019, 8), ["Led dinner service for 180 covers a night.", "Cut food waste by a third with a daily prep list."]),
               ("Line Cook", "Dockside Oyster House", "Biloxi, MS", (2010, 1), (2014, 4), ["Worked grill and fry stations five nights a week."])],
         edu=[("Diploma in Culinary Arts", "Gulf Coast Culinary Institute", "2009")],
         lic=["ServSafe Food Protection Manager, Certificate 0006077, expires 03/2029"],
         skills=[("Menu costing", "Expert"), ("P\u00e2tisserie", "Intermediate"), ("Inventory", "Advanced"), ("French", "Fluent"), ("Banquets", "Expert")]),
    dict(id="p07", name="\u0141ukasz Wi\u015bniewski-Hart", head="Senior Software Engineer, Payments", city="Chicago, IL", phone="312-555-0136", email="lukasz.hart@example.com", web="lukaszhart.example", font="Carlito", date="apos",
         summary="Backend engineer who likes boring, reliable systems. Ten years with Python, Go and PostgreSQL.",
         jobs=[("Senior Software Engineer, Payments Platform and Reliability", "Ledgerleaf", "Chicago, IL", (2021, 11), None, ["Own a payments service that handles 4 million charges a month.", "Cut failed payouts by 62% with safer retries.", "Mentor three engineers."]),
               ("Software Engineer II", "Parcelwise", "Remote", (2018, 2), (2021, 10), ["Built the label service in Go and PostgreSQL.", "Moved 30 jobs from cron to a queue with no downtime."]),
               ("Junior Developer", "Brightfin Studio", "Milwaukee, WI", (2015, 6), (2018, 1), ["Wrote Django pages and tests for 11 client sites."]),
               ("Help Desk Intern", "Kettle Moraine College", "Milwaukee, WI", (2014, 9), (2015, 5), ["Closed about 25 support tickets a week."])],
         edu=[("Bachelor of Science, Computer Science", "Kettle Moraine College", "2015")],
         lic=["Certified Kubernetes Administrator, 2023"],
         skills=[("Python", "Expert"), ("Go", "Advanced"), ("PostgreSQL", "Expert"), ("Kubernetes", "Intermediate"), ("C++", "Beginner"), ("Polish", "Native")]),
    dict(id="p08", name="Siobh\u00e1n O\u2019Dowd", head="Registered Dental Hygienist", city="Boston, MA", phone="(617) 555-0154", email="siobhan.odowd@example.com", web="odowdrdh.example", font="Liberation Sans", date="slash",
         summary="Dental hygienist with eight years in family and children\u2019s practices.",
         jobs=[("Registered Dental Hygienist", "Beacon Family Dentistry", "Boston, MA", (2020, 2), None, ["See eight to ten patients a day for cleanings and X-rays.", "Raised six-month recall visits from 58% to 71%."]),
               ("Dental Hygienist, Pediatric and Special Needs Patients", "Harborlight Children\u2019s Dental", "Quincy, MA", (2017, 8), (2020, 1), ["Taught brushing to 900 children in school visits.", "Charted in Dentrix and took digital X-rays."]),
               ("Dental Assistant", "Neponset Dental Care", "Dorchester, MA", (2014, 10), (2017, 7), ["Set up trays and helped two dentists chairside."])],
         edu=[("Associate of Science, Dental Hygiene", "Bay Colony Community College", "2017")],
         lic=["Dental Hygienist, Massachusetts, License 0008123", "Local Anesthesia Permit, Massachusetts, 2018"],
         skills=[("Dentrix", "Expert"), ("Digital X-rays", "Advanced"), ("Patient education", "Expert"), ("Irish Gaelic", "Intermediate")]),
    dict(id="p09", name="Thandiwe Mokoena-Price", head="Distribution Center Operations Supervisor", city="Memphis, TN", phone="901-555-0191", email="thandiwe.price@example.com", web="tmprice.example", font="Carlito", date="caps",
         summary="Warehouse supervisor who grew from picker to running a 60-person shift.",
         jobs=[("Distribution Center Operations Supervisor, Second Shift Outbound and Returns", "Bluff City Fulfillment", "Memphis, TN", (2022, 1), None, ["Run a 60-person shift that ships 18,000 boxes a night.", "Cut injuries from 11 to 4 in a year.", "Hired and trained 35 people for peak season."]),
               ("Inventory Control Lead", "Delta Ridge Logistics", "Olive Branch, MS", (2018, 7), (2021, 12), ["Raised count accuracy from 96.1% to 99.4%.", "Ran cycle counts on 12,000 bins."]),
               ("Order Picker", "Delta Ridge Logistics", "Olive Branch, MS", (2016, 3), (2018, 6), ["Picked 140 lines an hour with a scanner."])],
         edu=[("Certificate in Supply Chain Management", "Mid-South Community College", "2020")],
         lic=["Lean Six Sigma Yellow Belt, 2021", "Forklift Operator, Classes I and IV, renewed 02/2026"],
         skills=[("SAP EWM", "Advanced"), ("Shift scheduling", "Expert"), ("Safety training", "Advanced"), ("Excel", "Intermediate")]),
    dict(id="p10", name="Jos\u00e9 \u00c1ngel Pe\u00f1a", head="HVAC Service Technician", city="Phoenix, AZ", phone="602.555.0108", email="jose.pena@example.com", web="penahvac.example", font="Liberation Sans", date="season",
         summary="Service tech for homes and small stores. Good at finding the real problem the first time.",
         jobs=[("Lead HVAC Service Technician", "Saguaro Air & Heat", "Phoenix, AZ", (2020, 3), None, ["Handle six to eight service calls a day in peak summer.", "Hold a 4.9 rating over 700 customer reviews.", "Train two helpers a year."]),
               ("Installer", "Copper State Mechanical", "Mesa, AZ", (2016, 9), (2020, 2), ["Installed 220 split systems and heat pumps.", "Brazed, pulled vacuum and charged lines to spec."]),
               ("Maintenance Helper", "Palo Brea Apartments", "Tempe, AZ", (2014, 6), (2016, 8), ["Changed filters and fixed leaks in 310 units."])],
         edu=[("HVAC-R Certificate", "Valley Trades Institute", "2016")],
         lic=["EPA Section 608 Universal, Certificate 0010334", "NATE Certified, Air Conditioning Service, 2021"],
         skills=[("Heat pumps", "Expert"), ("Refrigerant recovery", "Expert"), ("Electrical diagnosis", "Advanced"), ("Customer service", "Advanced"), ("Spanish", "Native")]),
    dict(id="p11", name="Priya Raghunathan-Cole", head="Senior Litigation Paralegal", city="Raleigh, NC", phone="(919) 555-0121", email="priya.cole@example.org", web="priyacole.example", font="Carlito", date="eu",
         summary="Litigation paralegal with 11 years in civil cases, from intake through trial.",
         jobs=[("Senior Litigation Paralegal and E-Discovery Coordinator", "Whitlock Tan & Avery LLP", "Raleigh, NC", (2019, 5), None, ["Manage documents for 25 open cases.", "Prepared exhibits for nine jury trials.", "Set up a review process that saved 300 hours a year."]),
               ("Paralegal", "Dunmore Legal Group", "Durham, NC", (2015, 2), (2019, 4), ["Drafted discovery requests and filed in state and federal court.", "Kept the calendar for four attorneys."]),
               ("Legal Receptionist", "Dunmore Legal Group", "Durham, NC", (2013, 8), (2015, 1), ["Took 70 calls a day and opened new client files."])],
         edu=[("Bachelor of Arts, Political Science", "Piedmont Hills University", "2013")],
         lic=["North Carolina Certified Paralegal, Certificate 0011902", "Notary Public, North Carolina, expires 10/2028"],
         skills=[("Relativity", "Advanced"), ("Legal research", "Expert"), ("Trial preparation", "Expert"), ("Tamil", "Fluent")]),
    dict(id="p12", name="Bj\u00f6rk Hallgr\u00edmsd\u00f3ttir-Lee", head="Customer Support Team Manager", city="Portland, OR", phone="503-555-0170", email="bjork.lee@example.com", web="bjorklee.example", font="Liberation Sans", date="long_current",
         summary="Support manager for software and online stores. Builds teams that answer fast and write clearly.",
         jobs=[("Customer Support Team Manager", "Fernwood Outfitters", "Portland, OR", (2021, 6), None, ["Lead 14 agents on chat, email and phone.", "Cut first reply time from nine hours to two.", "Kept yearly turnover at 12%."]),
               ("Senior Support Specialist, Billing and Escalations", "Tidepool Software", "Seattle, WA", (2017, 4), (2021, 5), ["Solved 45 billing cases a day with a 96% satisfaction score.", "Wrote 80 help articles."]),
               ("Barista and Shift Lead", "Quiet Owl Coffee", "Portland, OR", (2014, 5), (2017, 3), ["Opened the store and trained nine new baristas."]),
               ("Front Desk Clerk", "Rose Quarter Inn", "Portland, OR", (2012, 9), (2014, 4), ["Checked in up to 60 guests a night."])],
         edu=[("Bachelor of Arts, Communication", "Willamette Falls College", "2014")],
         lic=["HDI Support Center Manager, Certificate 0012556, 2022"],
         skills=[("Zendesk", "Expert"), ("Coaching", "Expert"), ("Workforce scheduling", "Advanced"), ("SQL", "Beginner"), ("Icelandic", "Native")]),
]

USUAL = dict(summary="SUMMARY", jobs="WORK EXPERIENCE", edu="EDUCATION", lic="LICENSES AND CERTIFICATIONS", skills="SKILLS")
UNUSUAL = dict(summary="A BIT ABOUT ME", jobs="WHERE I MADE A DIFFERENCE", edu="WHERE I LEARNED", lic="PAPERS I EARNED", skills="MY TOOLBOX")

LAYOUTS = {
    "one-column": "One column",
    "dates-right": "Dates at the right margin",
    "two-columns": "Two columns",
    "table": "Table",
    "text-boxes": "Text boxes",
    "header-footer": "Contact details in header and footer",
    "icons": "Icons beside contact details",
    "icon-links": "Icons only, with the details in the link",
    "skill-bars": "Skill bars",
    "headings": "Unusual headings",
}
KINDS = {"docx": "Word file", "word.pdf": "PDF from the Word file", "browser.pdf": "PDF printed from a browser"}


def headings(layout):
    return UNUSUAL if layout == "headings" else USUAL


def lines(person, layout):
    """The true text of a resume, one entry per printed line: (block, text). A skill bar still 'says' its level to a person."""
    h = headings(layout)
    out = [("name", person["name"]), ("name", person["head"])]
    out += [("contact", person[k]) for k in ("city", "phone", "email", "web")]
    out += [("h-summary", h["summary"]), ("summary", person["summary"]), ("h-jobs", h["jobs"])]
    for i, j in enumerate(person["jobs"]):
        out += [(f"job{i}", j[0]), (f"job{i}", dates(person, j)), (f"job{i}", j[1]), (f"job{i}", j[2])] + [(f"job{i}", b) for b in j[5]]
    out.append(("h-edu", h["edu"]))
    out += [("edu", x) for e in person["edu"] for x in e]
    out.append(("h-lic", h["lic"]))
    out += [("lic", x) for x in person["lic"]]
    out.append(("h-skills", h["skills"]))
    out += [("skills", f"{n} {lv}") for n, lv in person["skills"]]
    return out
