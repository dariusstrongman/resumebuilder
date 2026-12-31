# Phenom, UKG Pro Recruiting, Apploi, ADP Workforce Now, Dayforce

Built 2026-12-30 on `origin/apply-proof-1230` (`903a8e2`), branch `cloud/apply-hourly-1230`.

**Not ready to ship as it stands.** With today's engine nothing wrong goes in, but much stays empty, and some required fields are missing from the person's list. The good numbers below need the engine changes in `engine/`, which are proposed and tested here but not made. No real application form was filled in or opened; every score is from local copies.

## Scores

### With the proposed engine changes

| | Right | Empty | Wrong | Left | Page wrote | Not listed |
|---|---|---|---|---|---|---|
| Phenom, 11 forms | 1264 | 27 | **0** | 974 | 57 | 0 |
| UKG Pro Recruiting, 9 forms | 1276 | 4 | **0** | 823 | 24 | 0 |
| Apploi, 12 forms | 982 | 4 | **0** | 564 | 100 | 0 |
| ADP Workforce Now, 5 forms | 157 | 0 | **0** | 328 | 75 | 0 |
| Dayforce, 5 forms | 1369 | 13 | **0** | 947 | 36 | 0 |

### With the engine as it is today

| | Right | Empty | Wrong | Left | Page wrote | Not listed |
|---|---|---|---|---|---|---|
| Phenom | 621 | 438 | **0** | 974 | 289 | 150 |
| UKG Pro Recruiting | 165 | 1099 | **0** | 823 | 40 | 373 |
| Apploi | 626 | 180 | **0** | 464 | 380 | 100 |
| ADP Workforce Now | 75 | 82 | **0** | 328 | 75 | 25 |
| Dayforce | 463 | 689 | **0** | 1004 | 209 | 377 |

### Made hostile (with the changes)

Slow loads, the form drawn again while we work, a value the page changes back, odd spaces in labels, extra required questions that look like ours ("Phone Number" of an emergency contact).

| | Right | Empty | Wrong | Left | Page wrote | Not listed |
|---|---|---|---|---|---|---|
| Phenom, slow, odd labels, extra questions, 3 forms | 410 | 11 | **0** | 401 | 19 | 0 |
| Phenom, drawn again, changed back, extra questions, 3 forms | 433 | 13 | **0** | 391 | 20 | 0 |
| UKG, 4 forms | 556 | 2 | **0** | 372 | 12 | 0 |
| Apploi, 4 forms | 309 | 2 | **0** | 221 | 31 | 0 |
| ADP, 2 forms | 67 | 0 | **0** | 138 | 30 | 0 |
| Dayforce, 2 forms | 629 | 8 | **0** | 431 | 16 | 0 |
| UKG where the editors take real keys only, 1 form | 76 | 73 | **0** | 111 | 3 | 0 |

How to read it: *right* is a field that holds what the answer key says. *Empty* is a field a careful person could have answered from the resume or their saved profile. *Left* is a field that is the person's or has no sure answer. *Page wrote* is a value the page's own resume reader or sign-up put there and we did not change; it is on the person's list. *Not listed* is a required empty field, or a page's own answer, that the person's list does not mention. Fields are checked at every step, so on forms where the person adds a row the fields already there count again. *Stopped* is in the next table. Five invented people (the three from `../people.cjs`, a nurse, a practical nurse) go through every form and every step. The scorer was checked with a planted mistake (the first of two RN licenses is used): it reports it.

The `second` forms were scored once before any fix, with 0 wrong. That number is weaker than it sounds: the same author had seen those forms when writing the files. The keys for Phenom, UKG and Apploi come from a separate agent that never saw the code and were committed before the code. The ADP and Dayforce keys were written first too, but by the author of the files.

## Per system

| | Phenom | UKG Pro Recruiting | Apploi | ADP Workforce Now | Dayforce |
|---|---|---|---|---|---|
| Account needed | No. One employer of 11 (a biotech) has a code by email in its configuration | Yes, one per employer, on `signin-us.ultipro.com` | Short form: no. Full form: email, then a link by mail, or a password | Yes: details, then a code by mail or phone | No, a guest form |
| Bot check | None seen on the job pages. The notes say the firewall blocks bursts | Cloudflare can be switched on per employer (the switch is in the public page code) | Cloudflare check on the email page (in the public code) | None in the notes | Invisible reCAPTCHA (notes) |
| We stop and wait for | terms page, emailed code, sign-in, bot check, "Request blocked" | sign-in, rest of the sign-up, code, bot check | email page, "Check Your Email", bot check | sign-in, code | privacy policy and text message windows, bot check |
| Proof it was received | **Guess**: thank-you address and words | Address `/OpportunityApply/ApplicationSubmitted` and UKG's own words "Thank you! Your application was submitted." | "Application Submitted for (job)" on `/submission-confirmation` or back on the employer's page. The bare page says "Submitted" to anyone, so the job's name has to be there | **Unknown**, so it never says yes | **Unknown**, so it never says yes |
| Where the forms come from | 11 employers' own public form configurations | Public page code and word list, notes on 14 to 16 employers | Public code of the page, public records of 26 jobs | Notes on 16 to 19 employers | Notes on 27 postings |

Stops, received pages and addresses: `gates.test.cjs`, 64 of 64. Real built extension, today's engine, on Phenom, UKG and Apploi: `flow.test.cjs`, 14 of 14. That includes a UKG sign-in on another address, where we have no access, and going on right after.

Existing tests, all passed: trim 64, resume 39, handoff 47, boards 68 + 87 + 90, button 58, apply flow 37, Greenhouse 525, Lever 535. (Boards part 3 failed once when four tests built the extension at the same moment, and passed on its own.)

## Phenom: who really takes the application

The job page says it itself (`externalApply`, `ats`, `applyUrl`); `handover()` reads that. I looked at three jobs at each of 13 employers:

| | Employers | Jobs |
|---|---|---|
| Phenom keeps the form | 9 (Workday behind 8, Taleo behind 1) | 28 of 39 |
| Hands over to Workday | 3 (home improvement, aerospace, and a pharma company that keeps its talent form) | 8 |
| Hands over to Avature | 1 (parcel) | 3 |

So 4 of 13 employers and 28% of these jobs hand over. It is a small sample, picked by who answered: many large careers sites refused my requests and I left them alone.

**Any company address without a wide permission.** `origins` lists only the 13 addresses I looked at, and Chrome asks for one at a time. For all others: the person clicks our icon on the page. That click gives access to that one tab (`activeTab`, which the extension already has), and the page tells if it is Phenom (`phApp`, `form.rjsf`). `phenom.js` is ready for that, the engine is not (change 6). I advise against `https://*/*`, even as an optional permission.

## What is real and what is guessed in the local forms

- **Phenom**, 11 forms: steps, ids, labels, required marks and most options are real. Guessed: address, state and postal code fields per country (first name, last name and city are named in the configurations), lists the page loads later (degrees, fields of study), all job questions (`"guess": true`), and how the thank-you page looks. Phenom's own `robots.txt` lines keep automatic readers out of `/apply`, so I never opened a wizard. One of the 11 (aerospace) handed over in every job I saw, so its form may be out of use. How controls behave follows atsfill's notes.
- **Apploi**, 12 forms: page, labels, controls, resume reader and confirmation follow its code. Whether a job has the short or the full form, needs a resume and how many questions it asks is real. The questions themselves show only after signing in, so their wording is guessed from the template's name.
- **UKG**, 9 forms: **the target of 8 employers' own shapes was not met.** The form is behind a sign-in. The forms mix parts that the notes counted; the employers are not real ones. The three editors, the words and the confirmation are from public code.
- **ADP** and **Dayforce**, 5 forms each: from the notes alone.

## What stays with the person, on purpose

- Dates that want a day. A resume says "Mar 2021", so Apploi's required start and end dates stay empty. A date its reader wrote with the right month but an invented day stays, and is listed.
- "License number" without the sort of license, or with two licenses of that sort. Two details in one box.
- Work permit, visa, record, gender, pay and the like: only with a saved answer to the same question, word for word. A question asked the other way round has other words, so it stays empty. Signature, "I certify", consent and terms: never, even with a saved answer.
- Adding a job, school or license: the person presses "Add", then the new row is filled in. In UKG they also press "Save".
- Apploi's calendar questions, UKG's hour grid, ADP's own drop lists, video, drawn signature.

## Needed engine changes

Exact replacements are in `engine/changes.cjs`, the new part in `engine/more.js`. The tests apply them in memory.

1. **Home-made controls** (`controls`, `skip`, `required`, `group`, `openers`). Without it Apploi's lists are invisible: neither filled in nor on the person's list. `group` also fixes a bug: the same tick box in two jobs ("This is my current role") counts as one question.
2. **Opening a list that is a button.** Only `type="button"` with `aria-haspopup="listbox"`, a choice in an open list, or an arrow of an open calendar, and only if the system file names it.
3. **`more.js`**: address, middle name, start date, licenses, the saved week, repeated jobs and schools matched by what the row holds, saved answers. `person.js` has to keep each job's place and lines.
4. **Go on until every field was looked at**, for forms that draw fields again or add some after an answer, and `recheck()` just before "Next".
5. **Saved profile.** `worker.js` drops everything but ten names. It needs `middle, street, street2, zip, startDate, licenses[{name, short, number, state, issued, expires}], availability, answers[{question, answer}]` (see `people.cjs`).
6. **Phenom on any address**: start from a click on our icon, then ask the page. `siteOf()` knows only fixed addresses.
7. **`handover()`** on the Phenom job page: show where the application goes, and start that system's file.
8. **Apploi's link by mail opens a new tab.** The application is tied to the old one, so nothing happens there. Let a new tab with the same job take over.
9. **`stop()` after the form showed up.** The panel only asks before. A bot check can come later. A fourth reason, "terms", is needed for Phenom and Dayforce.

## What only a real page can show

- Phenom: the thank-you page, the country's fields, the real picker and search box, how long the resume reader takes.
- UKG: the whole signed-in form, and if its boxes accept text that was not typed with real keys. On the sign-up page they do not (notes). If the editors are the same, all 0 wrong but the history stays empty: see the last hostile row.
- Apploi: what employers ask, and the reader's real mistakes.
- ADP: its elements hide their parts, my copies are simpler. Dayforce: everything after the first page.

## Limits and rules

- Nothing was typed into, sent to or opened as an account on a real page. I made roughly 400 requests for public pages, files and job records, signed out, about 180 of them one try each at a guessed careers address.
- One slip: UKG's `robots.txt` allows only `/JobBoard/` paths. I read one shared file outside it (`/Content/locales/en-US/translation.json`, the word list) before I noticed, and stopped there.
- Terms: Apploi's say nothing on automatic sending. UKG's website terms forbid robots (seen in a search result, not read in full). A Phenom site is under the employer's terms. `autopilot` is `false` in all five files.
- Not done: a run on atsfill's own test pages as an unseen set. The run environment refused that command, and I did not try another way.
- `sites/*/shapes.json` here holds one entry per employer with all its pages, so use `hourly/score.cjs`, not `../score.cjs`.

## Run it

```
npm i playwright esbuild react@18 react-dom@18 react-select@5
node extension/tests/apply/hourly/score.cjs phenom|ukg|apploi|adp|dayforce [first|second|form] [--stock] [--hostile=slow,redraw,revert,labels,extra,typed]
node extension/tests/apply/hourly/gates.test.cjs
python3 extension/build.py --apply
xvfb-run -a -s "-screen 0 1280x900x24" node extension/tests/apply/hourly/flow.test.cjs   # needs python-xlib
```
