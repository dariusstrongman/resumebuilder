# Paste a job link (12-30)

A person pastes a link instead of the whole posting. The box fills with the title, company, place, pay and full text, and a card under it shows what was read so they can check it. Nothing is deployed and no existing page was changed.

## Result

86 saved links to real single postings (30 December 2026), 70 named employers, 42 different site domains:

| | Links | |
|---|---|---|
| **Read fully** | **63** | title, company and the posting's text |
| **Read partly** | **7** | text and title are there, but no data to confirm them, or the company or place is missing |
| **Not read** | **16** | 8 closed (2 of them still offer their text), 5 sites that refuse, 2 pages with nothing to read, 1 address that did not answer |

Of the 70 that were open and let us in, 63 were full and 7 partly.

How "fully" was checked: the same links were opened in Chromium and the text on screen was compared with ours, line by line. That worked for 57 of the 63. In 6 cases (04, 29, 34, 60, 79, 81) the site blocked or broke in the test browser, so those rest on the site's own data only. "Fully" means the posting itself. Now and then a side block of the page (a benefits list, a company blurb, a pay note) is not in the site's data and is left out; 17 is the clearest case.

Pay is shown when the site gives it, or when the text states one clear amount with a period. Otherwise the card says "Not found".

## What to know before switching it on

1. **It has not run on Supabase.** It ran on this computer with Deno 2.9.10, and the tests also pass on 2.1.4. The function opens its own connections (`Deno.connect`, `Deno.startTls`), because that is the only way to be sure it reaches the address that was checked. Try one link right after deploying; if Supabase does not allow this, every link will say the site did not answer.
2. **Limits are per running copy of the function unless you choose otherwise.** You asked for nothing to be stored beyond a short cache, so counts and cache live in memory. Supabase may run several copies, and then the limits are looser. `migrations/link_reader.sql` plus `LINK_READER_SHARED=1` makes them exact. It stores a count under a one-way code that changes daily, and a posting for 15 minutes at most.
3. **SmartRecruiters:** its data address says no to robots, so it is not used. Its normal pages carry the same facts and are read instead.
4. **iCIMS is not proven.** Its addresses did not resolve from here, so its part has only been written, not seen working.
5. **The saved pages contain other companies' posting texts, in a public repo.** E-mail addresses, phone numbers, long codes and the contact names I saw are replaced, and they are kept as JSON, so they never show as pages of the site. A name inside a posting may remain. To keep them out of the public repo, delete `tests/link-reader/pages`; `record.ts` makes new ones.

## Lines to add

Tailor, `tailor/index.html`, before `</body>`:

```html
<script src="/assets/link-reader.js?v=20261230a" data-box="#go-job" data-after=".posting-stage" defer></script>
```

Old Tailor page, `tailor.html`, before `</body>`:

```html
<script src="/assets/link-reader.js?v=20261230a" data-box="#jobText" defer></script>
```

Dashboard, `account.html` as it is on `cloud/dash-final-1230` (main has no "Add a job" box yet), before `</body>`:

```html
<script src="/assets/link-reader.js?v=20261230a" data-box="#addText" data-title="#addTitle_" data-company="#addCompany" data-keep-link defer></script>
```

All three pages already load `auth-config.js`, which gives the function's address. The link stays as the first line in the dashboard, because "Add a job" saves it from there.

Words on those pages that will no longer be true:

- `tailor/index.html`: "Paste the full job posting here." and "Copy all of it: title, duties and requirements."
- `tailor.html`: "(not the URL)" in the box
- `app.js`: "Tip: pasting the full job description text gives better results than a URL." and "We cannot open links."
- `assets/jobs-page.js` (dashboard branch): "We can't open links from here. Open the posting, copy its text and paste it here."

## Switching it on

1. `supabase functions deploy link-reader --no-verify-jwt` (people use Tailor without an account; `grader-relay` works the same way).
2. Paste a link on the demo page. It is only accepted from atshack.com; add others with `LINK_READER_ORIGINS`.
3. Add the lines above.

Optional: `LINK_READER_AGENT`, the name sites see. It is `JobLinkReader/1.0` now. A web address in it is good manners; keep the word JobLinkReader.

## How it reads

The page is opened once. In this order: the JobPosting data for search engines (JSON-LD, or the same facts as attributes); the hiring system's public data when that is missing or thin (Greenhouse, Lever, Ashby, Workday, SmartRecruiters, Workable, Recruitee, BambooHR, Oracle, iCIMS, and company sites showing Greenhouse or Ashby jobs); then the main text of the page, always marked "partly".

`browser.ts` is the empty place for a browser-based reader. Nothing calls out while it is null.

Libraries: Mozilla Readability 0.6.0 (Apache-2.0) and deno-dom 0.1.56 (MIT). No AI is used.

## Safety

- **Links:** only http and https on the normal ports; no bare addresses, passwords in links, inside names or Supabase's own.
- **Addresses:** every name is looked up, every answer must be public, and the connection goes to that exact address. The same checks run on each redirect (5 at most) and on robots.txt.
- **Sizes and times:** 3 MB a page, 8 MB for hiring data, 8 seconds a step, 20 seconds in all. Packed files are counted unpacked. Pages built to choke a parser are turned away first; testing found one 10 KB page that would have taken 88 seconds.
- **Limits:** 12 links in 10 minutes and 80 a day per person, 40 requests a minute per site.
- **Refusals:** LinkedIn, Indeed, ZipRecruiter and Glassdoor are never contacted, also not through a short link. A robots rule, a 401, 403 or 429, or a "prove you are human" page ends it, with no second try elsewhere.
- **Page text:** only ever plain text. Hidden text and invisible characters are dropped. The posting still goes into your tailoring prompt later, as pasted text does today, so that prompt must keep treating it as data.
- **Storage:** nothing is logged. Links that look personal (with a token, say) are not cached.

## Tests

| What | Result |
|---|---|
| 86 saved postings played back | all as expected |
| 17 groups of wrong links, hostile links and hostile sites, limits, cache, closed and lists | all pass |
| Page part with real copy and paste, 390 and 1440 | Chromium 70 of 70, WebKit 70 of 70 |
| Copies of both real Tailor pages with the line added, 390 and 1440, Chromium | fills, nothing sticks out, no script errors |
| Real run: demo page, function and live sites on this computer | works, about 1 second a link |
| Certificate for the wrong name | refused |
| The database file on PostgreSQL 16 | works; visitors and signed-in users are locked out |
| The site's own tests and words check | pass |

Two limits of these tests: WebKit here is the Linux build (WebKitGTK 2.52), not Safari on an iPhone, and at 390 the page sat in a frame that wide. This computer reaches the web through a proxy that looks names up itself, so live reading went through the proxy, and the direct connection was tested against a server on this computer. The dashboard was tested with its own paste reader and the demo page, not signed in.

```
deno test -A --config supabase/functions/link-reader/deno.json tests/link-reader
deno run -A --config supabase/functions/link-reader/deno.json tests/link-reader/local.ts      # then open the address it names in its first lines
deno run -A --config supabase/functions/link-reader/deno.json tests/link-reader/one.ts <link>
```

## Files

- `supabase/functions/link-reader/`: the function
- `assets/link-reader.js`: the page part
- `migrations/link_reader.sql`: optional shared limits
- `reports/link-reader-1230/demo.html`, `pictures/`
- `tests/link-reader/`

## Every saved link

The number is the file in `tests/link-reader/pages`.

| # | Result | Read from | Title | Place | Pay |
|---|---|---|---|---|---|
| 01 | full | page data | Manager, Recruiting and Interviewing Operations | Atlanta, US; Chicago, US (remote possible) | $133,000 to $199,600 a year |
| 02 | full | hiring system | Senior Engineering Manager, Growth | Pittsburgh, PA | $204,000 to $306,000 |
| 03 | full | hiring system | Manager, Software Engineering - AI Platform | San Francisco, CA • New York, NY • United States | $258,000 to $376,000 |
| 04 | full | page data | Product Manager | New York, New York |  |
| 05 | full | page data | Physician (3:00pm - 11:00pm ET) - Virtual Urgent Care | Remote (US) | $227,226 to $255,000 a year |
| 06 | empty |  |  |  |  |
| 07 | full | hiring system | Senior Associate, DashMart - Learning & Development Strategy & Operations | Chicago, IL; Los Angeles, CA; New York City, NY; Phoenix, AZ; San Francisco, CA; Seattle, WA; Washington D.C. | $72,000 to $105,900 |
| 08 | full | hiring system | Senior Quality Analyst, Khan Kids (12 month contract, 40 hours/week, $55/hour) | San Mateo, CA / Remote (Continental US + Hawaii + Canada Only) | $55 an hour |
| 09 | full | hiring system | Product Marketing Designer (Contract) | Remote |  |
| 10 | full | page data | Administrative Business Partner | Singapore, Singapore |  |
| 11 | full | page data | Account Director | New Jersey - Lyndhurst |  |
| 12 | closed |  |  |  |  |
| 13 | full | page data | Account Manager Enterprise Partnerships, Alabama & Mississippi Gulf Coast | Montgomery, AL; Mobile, AL; Biloxi, MS; Gulfport, MS; D'Iberville, MS; Birmingham, AL | $85,000 to $115,000 a year |
| 14 | full | page data | (CAD) Customer Success Manager - 8 Month Contract - West | Remote or Mississauga | $37.45 to $52.52 an hour |
| 15 | full | page data | Paid Growth Lead, International | London, England, United Kingdom | £92,000 to £126,000 a year |
| 16 | full | page data | Head of Global Security Assurance | San Francisco, California, US (remote possible) | $250,000 to $300,000 a year |
| 17 | full | page data | Technical Program Manager, Compute Infrastructure | San Francisco, California, US (remote possible) | $207,000 to $285,000 a year |
| 18 | full | page data | Senior / Staff Fullstack Engineer | European Union (remote possible) |  |
| 19 | full | page data | Porto Site Lead | Porto, Portugal (remote possible) | €4,116 to €6,183 a month |
| 20 | full | hiring system | Implementation Methodology Engineer | US, CA, Santa Clara |  |
| 21 | full | hiring system | Target Security Specialist | 5455 Clyde Park Ave SW, Wyoming,MI 49509-9722, US | $17.75 an hour |
| 22 | full | hiring system | MTS/SMTS/LMTS/ Software Engineer | India - Hyderabad, India (remote possible) |  |
| 23 | full | hiring system | Telehealth Registered Nurse | Work At Home-Ohio, US (remote possible) |  |
| 24 | full | hiring system | Senior Clinical Research Associate | Taiwan - Taipei, Taiwan |  |
| 25 | full | hiring system | Registered Client Service Associate | ONE 10TH STREET, US |  |
| 26 | full | hiring system | Wealth Management Solutions - APAC Investment Strategy - Investment Strategist - Executive Director / Vice President | Hong Kong |  |
| 27 | full | hiring system | Principal Network Developer | Nashville, TN, United States, Abilene, TX, United States, Austin, TX, United States, Chicago, IL, United States, Pittsburgh, PA, United States, Philadelphia, PA, United States | $102,300 to $209,500 a year |
| 28 | partly | hiring system | The Core Engineering, Dallas Vice President, AI/ML Engineer | Dallas, TX, United States |  |
| 29 | full | page data | Nurse | Singapore | SGD 48,000 to SGD 54,000 a year |
| 30 | full | page data | PACU Nurse - Wayzata MN | Wayzata, Minnesota, US | $38.20 to $49.89 an hour |
| 31 | full | page data | 西醫 - 註冊護⼠ Registered Nurse | Hong Kong |  |
| 32 | full | page data | Material Handler / Warehouse | Greenwood, South Carolina, US |  |
| 33 | full | page data | Warehouse Driver | Pittsburgh, Pennsylvania, US |  |
| 34 | full | page data | Warehouse Assistants (2 Positions) - Māngere, Auckland / February 2027 Start | Māngere, Auckland, New Zealand |  |
| 35 | full | page data | Senior Technical Success Engineer | London, GB (remote possible) |  |
| 36 | full | page data | Senior Manager, Preconstruction | Oakland, US (remote possible) |  |
| 37 | full | page data | MEL Lead - Monitoring, Evaluation & Learning | Bukoba, TZ |  |
| 38 | full | page data | Data Engineer | Buenos Aires, AR |  |
| 39 | partly | page text | Regional Campaign Manager, Northern California |  |  |
| 40 | full | page data | Mechanical Engineer-Must be Local to Athens area | Athens, GA |  |
| 41 | full | page data | Industrial Controls Panel Builder / Electrical Installer | Houston, TX | $25 to $35 an hour |
| 42 | full | page data | Instrumentation & Electrical (I&E) Technician with Pneumatic | Houma, LA |  |
| 43 | partly | page text | Counselor |  |  |
| 44 | full | page data | Plant Operations Manager | Bogalusa, Louisiana, US |  |
| 45 | partly | page text | Einkäufer (m/w/d) |  |  |
| 46 | full | page data | Mitarbeiter (m/w/d) Produktionsversorgung in einem GMP-Betrieb - Quereinsteiger willkommen | Fürth, Bayern, DE |  |
| 47 | closed |  |  |  |  |
| 48 | full | page data | Elektroniker (m/w/d) | Würzburg, BY, DE |  |
| 49 | full | page data | Freiberuflicher Dozent (m/w/d) zur Aus- und Weiterbildung von Einsatzkräften in der Feuerwehrschule Burgkirchen | Burgkirchen an der Alz, BY, DE |  |
| 50 | full | page data | Azure Engineer III | Ciudad de México, Mexico City, Mexico |  |
| 51 | full | page data | HIRING**SEI LOGISTICS Delivery Driver | Naples, Florida, US | $22 an hour |
| 52 | closed |  |  |  |  |
| 53 | full | page data | Casual Cashiers Servers Food Runners Hourly + Tips | Irvine, CA, US | $20 to $24 an hour |
| 54 | refused |  |  |  |  |
| 55 | refused |  |  |  |  |
| 56 | full | page data | SAP SuccessFactors Employee Central Payroll (ECP) Consultant | US |  |
| 57 | badlink |  |  |  |  |
| 58 | closed, text offered | page data | PROGRAM ANALYST (PLANS & PROGRAMS) | Peterson AFB, CO | $109,246 a year |
| 59 | closed, text offered | page data | PROGRAM ANALYST | Miami, FL | $133,953 a year |
| 60 | full | page data | Senior Independent AI Engineer / Architect | Remote (AF, AX, AL, DZ) | $120 to $170 an hour |
| 61 | full | page data | Relentlessly Curious Payments Operations Specialist | Remote (US) | $75,000 to $95,000 a year |
| 62 | refused |  |  |  |  |
| 63 | partly | page text | Python Backend Engineer |  |  |
| 64 | full | page data | Solutions Architect, New Logo | DE |  |
| 65 | refused |  |  |  |  |
| 66 | closed |  |  |  |  |
| 67 | closed |  |  |  |  |
| 68 | full | page data | Crew Member | Yonkers, New York, US |  |
| 69 | full | page data | Constituent Services Representative II | VARIOUS LOCATIONS ACROSS SAN ANTONIO, TX, US | $41,211.56 to $61,817.34 a year |
| 70 | refused |  |  |  |  |
| 71 | full | page data | Philanthropy Coordinator | San Francisco, CA, US (remote possible) | $70,900 to $72,700 a year |
| 72 | closed |  |  |  |  |
| 73 | full | page data | Warehouse Automation Manager, Engineering | Bengaluru, KA, IN |  |
| 74 | empty |  |  |  |  |
| 75 | partly | page text | Gemini Customer Experience Sales Specialist, Google Cloud |  |  |
| 76 | partly | page text | Chaplain Hlth - 0.5 FTE - Ann Arbor |  |  |
| 77 | full | page data | Aide Sondeur F/H | Strasbourg, GES, FR | €2,100 to €2,200 a month |
| 78 | full | page data | Site Supply Chain Manager | Skipton, GB |  |
| 79 | full | page data | Manager - Innovation Farm | Saint Augustine, Tunapuna/Piarco Regional Corporation, Trinidad and Tobago | TTD 254,136 to TTD 353,760 a year |
| 80 | full | page data | Community Nurse | Salisbury, South West England, GB | £32,073 to £39,043 a year |
| 81 | full | page data | Data Science PhD Intern | Remote (US) | $36 to $41 |
| 82 | full | hiring system | Account Executive, Start Ups | Hybrid |  |
| 83 | full | hiring system | Backend Engineer, Source Code: Repository Services (Ruby) | Remote, United Kingdom |  |
| 84 | full | hiring system | Data Engineer | San Francisco Bay Area | $160,000 to $200,000 |
| 85 | full | hiring system | Backend Engineer III, User Safety | Remote - United States | $164,200 to $229,900 |
| 86 | full | page data | Analytics Engineer, Conversational Analytics | New York, NY |  |
