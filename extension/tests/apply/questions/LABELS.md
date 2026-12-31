# Labelling guide: job application questions

Each question is from a real form ("Harbor Co" replaces the employer's name; it is the company being applied to). Three invented people each
filled in ONE card of saved answers. For each question say what a careful clerk, holding ONLY that card, would put for each person, or
null when the card does not settle the question for sure. A wrong answer hurts the person, so in doubt: null. Don't infer from the person's
job or resume. Don't answer a question that asks for more than the card says (extra conditions the card doesn't cover, two questions in one with
different answers, a free text that needs own words, "explain", "how many years with X" when X is not on the card).
Ordinary implication is fine: knows "5 years Excel" -> "3+ years of Excel?" is Yes; lifts 50 lb -> "lift 25 lb?" is Yes; no convictions at all -> "convicted in the last 7 years?" is No;
21+ -> "at least 18?" Yes; never needs sponsorship -> "need sponsorship now?" No; fully authorized US citizen -> yes to US-only authorization questions.
A question about work permission in a country other than the US (or "the country you applied in", when it isn't said to be the US): null, unless the text itself says US. "In the country where this role is located" with no US mention: null.

## Cards
R = Robin Vale, Tacoma, Washington, US. US citizen, may work in the US for any employer, never needs sponsorship. 21 or older. No criminal record of any kind.
 Background check: fine. Drug test: fine. Driver's licence: yes, valid (Washington); clean driving record. Own car / reliable transport: yes. Can lift up to 50 lb; can stand/walk a whole shift.
 Shifts: days, evenings, nights, weekends, holidays, overtime all fine. Wants full-time (not part-time). Relocate: no. Work on site: yes, hybrid: yes, remote: yes. Travel: up to 25%.
 Start: right away. Pay wish: $24 an hour. Highest education: Bachelor's degree. Licences and certificates (complete list): forklift. Languages: English (native), nothing else.
 Not a veteran, never served. Disability: no. Race: White, not Hispanic or Latino. Gender: man. Not transgender. Straight. He/him.
 No non-compete or similar agreement. No security clearance, never had one. Text messages about the application: yes. Currently employed: yes; contact current employer: no.
 For Harbor Co: never worked there (also not through an agency, or at parent/sister companies), no relatives or friends there, never applied or interviewed before, not referred by anyone. Heard about the job on: Indeed.
 Years of experience (complete): Excel 6, forklift 3, customer service 5.
A = Ana Torres, Springfield, Illinois, US. May work in the US now for any employer (student work permit, OPT); no sponsorship now, but WILL need it later. Not a US citizen, not a permanent resident, not a "US person". Age 19 (18 to 20).
 Criminal record: she has one, and answers each such question herself: ALWAYS null. Background check: fine. Drug test: fine. Driver's licence: no. Reliable transport: no. Can lift up to 25 lb; can stand/walk a whole shift.
 Shifts: days and weekends fine; evenings, nights, holidays, overtime: no. Wants part-time (not full-time). Relocate: yes. On site: yes, hybrid: yes, remote: yes. Travel: none.
 Start: two weeks' notice. Pay wish: asks to be asked (null). Highest education: high school diploma. Licences and certificates (complete list): CNA (Illinois), BLS/CPR. Languages: Spanish (native), English (fluent).
 Prefers not to say: gender, race/ethnicity, veteran status, disability, orientation, transgender, pronouns: pick the form's own decline option; no such option -> null.
 No non-compete. No clearance, never had one. Text messages: no. Currently employed: yes; contact current employer: yes.
 For Harbor Co: worked there before (as an employee, not there now), a relative works there now, applied before, referred by nobody. Heard about the job on: LinkedIn.
 Years of experience (complete): caregiving 2.
D = Devon Marsh, Austin, Texas, US. Not allowed to work in the US yet; needs sponsorship now (and so also in future). Not a US citizen, not a permanent resident, not a US person. 21 or older. No criminal record of any kind.
 Background check: fine. Drug test: no, not willing. Driver's licence: yes (Texas), clean record. Reliable transport: yes. Can lift up to 100 lb; can NOT stand/walk a whole shift.
 Shifts: days, evenings, nights fine; weekends, holidays, overtime: no. Full-time or part-time: either. Relocate: yes. On site: no, hybrid: no, only remote. Travel: up to 50%.
 Start: 30 days' notice. Pay wish: $95,000 a year. Highest education: Master's degree. Licences and certificates (complete list): RN (Texas, multistate/compact), BLS/CPR, ACLS. Languages: English (native), French (basic).
 Protected veteran (yes). Disability: yes. Race: Black or African American, not Hispanic. Gender: woman. Not transgender. Bisexual. She/her.
 Has a non-compete agreement (gives details herself: "No"/"Yes, explain" pairs: pick the plain Yes option). Has an active Secret clearance. Text messages: asks to be asked (null). Currently employed: no.
 For Harbor Co: asks to be asked about everything (worked before, relatives, applied, referral): null. Heard about the job: asks to be asked (null).
 Years of experience (complete): Python 5, nursing 8, SQL 4.
Name, phone, email, address, city, state, country, links, school name, dates, current company, current title: topic "contact", all null (another part fills these in). But "do you live in / are you located in STATE X / CITY X?" is topic "place", answered from the card.

## Topics
permit (allowed to work now, also work permission + "without sponsorship" in one) | sponsor (need sponsorship now or later) | citizen (citizenship, US person, ITAR, visa type) | age | crime | background (agree to check) | drugtest | licence (professional licences and certificates held) |
drive (driver's licence, driving record, own car, insurance) | transport (reliable way to get to work) | lift (lifting, standing, physical work, with or without accommodation) | shift | hours (full/part time, hours a week, days a week available) | relocate | commute (work on site/hybrid/remote, commute) | place (lives in / located in) | travel |
start (when can you start, notice) | pay | education | years (years with, or has experience with, a skill or in a field) | skill (can you / have you ever used / rate yourself, no number of years) | language | worked (worked here before / now) | applied (applied or interviewed here before) | relatives | referral (referred by) | hear (how did you hear) |
employed (currently employed, contact employer) | noncompete | clearance | veteran | disability | race | gender | trans | orientation | pronouns | sms | consent (privacy notices, terms, acknowledgements, AI use notes, talent pool) | signature | contact | open (own words: why, describe, tell us, anything else) | detail (follow-up: "if yes, explain", "please specify") | other

## Output
One JSON object per line, one line per question, same order, nothing else in the file:
{"id":"q0001","t":"sponsor","a":[R,A,D]}
Each of R, A, D is:
- null = leave it for the person;
- for a question WITH options ("opts"): the number of the right option, counted from 0. When more than one option is truly right, a list of acceptable numbers: [0,2]. For type "many" (tick all that apply) where several must be ticked: {"all":[0,2]}.
- for a question WITHOUT options: "Y", "N", or a short text that says what must be in the answer, e.g. "$24/hour", "Indeed", "right away", "none".
If the question joins two or more questions (a "compound"), add "c":1. If null for all three only because topic is open/detail/contact/consent/signature/other, just write [null,null,null].
Consent, terms, acknowledgements, signatures, open, detail: always null for all three. Agreeing to a background check or drug test is NOT "consent": use the card. A statement that also makes the person promise something more than the card says: null.
For "are you willing/able to work on site in CITY X N days a week": Robin and Ana live elsewhere and the card doesn't settle CITY X: null for all, except Devon: No (only remote) when the choice is a plain No. If no city is named: use the card.
For pay: a plain "desired pay/salary" text: R "$24/hour" only if the question doesn't ask for a yearly/monthly figure; D "$95,000/year" only if it doesn't ask for hourly/monthly or another currency. "Is the range $X-$Y OK?": null.
"Years" options: choose the bucket containing the number. Skill not on the card: null, also for yes/no questions (the list says years, not everything they can do).
Licence not on the complete list: the honest answer to "Do you have X license/certificate?" is No. "Willing to get one": null.
