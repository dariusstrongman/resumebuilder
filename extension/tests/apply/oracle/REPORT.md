# Oracle Recruiting: what works, what is proven, what is not

Branch `cloud/apply-oracle-1230`, 30 December 2026. Adapter: `src-apply/apply/sites/oracle.js`. SAP SuccessFactors was not started.

**In short: 0 wrong answers on 48 full applications in Oracle's own page code, from the email step to "Thank you for your job application." Oracle needs a small change in the shared engine first (`engine.patch`). Do not turn Oracle on without it.**

## How it was tested

Oracle's application page is a program that every visitor's browser downloads from `static.oracle.com`. `app.cjs` runs that program (release 2610.20) in a test browser under an invented address and answers all its questions with invented replies. So the fields, lists, checks and thank-you page are Oracle's; the employer, the questions and the people are ours. No company was reached. The download is kept outside this repository.

1. The answer key (`key.json`, `tiles.json`) was written by a separate helper from the questions and the resumes only, and committed before the adapter existed (`5566b9b`, then `d69ef09`). The questions and shapes were written by the same session as the adapter.
2. A test person does the person's part with real clicks and keys: email, terms, code, private questions, street, signature, Next, Submit.
3. Every value is read from the page by the test, and jobs and schools also from what Oracle was finally sent.

## Scores

Oracle's own page, engine with `engine.patch`, 16 flows and 3 people (48 runs):

| Page | Right | Empty | Wrong | Left to the person | Jobs and schools saved | Not saved | Longest |
|---|---|---|---|---|---|---|---|
| oracle-01 one page | 21 | 1 | 0 | 62 | 8 | 1 | 18.8 s |
| oracle-02 one page | 23 | 1 | 0 | 48 | 4 | 1 | 17.4 s |
| oracle-03 one page | 23 | 0 | 0 | 37 | 8 | 1 | 22.6 s |
| oracle-04 one page | 23 | 0 | 0 | 46 | 4 | 1 | 17.9 s |
| oracle-05 one page | 18 | 6 | 0 | 54 | 4 | 5 | 17 s |
| oracle-06 one page | 20 | 3 | 0 | 49 | 4 | 1 | 16.8 s |
| oracle-07-p1 Personal Info | 16 | 0 | 0 | 17 |  |  | 3.6 s |
| oracle-07-p2 Job Application Questions | 5 | 0 | 0 | 10 |  |  | 2.3 s |
| oracle-07-p3 Experience | 0 | 0 | 0 | 0 | 8 | 1 | 9.3 s |
| oracle-07-p4 More About You | 4 | 0 | 0 | 14 |  |  | 8.2 s |
| oracle-08 one page | 23 | 0 | 0 | 55 | 8 | 1 | 24.4 s |
| oracle-09-p1 Personal Info | 17 | 1 | 0 | 21 |  |  | 3.8 s |
| oracle-09-p2 Job Application Questions | 3 | 0 | 0 | 12 |  |  | 1.2 s |
| oracle-09-p3 Experience | 0 | 0 | 0 | 0 | 8 | 1 | 15.9 s |
| oracle-09-p4 More About You | 4 | 0 | 0 | 20 |  |  | 8 s |
| oracle-10 one page | 21 | 0 | 0 | 60 | 8 | 1 | 17.9 s |
| oracle-11-p1 Personal Info | 16 | 0 | 0 | 17 |  |  | 3.9 s |
| oracle-11-p2 Work and Education History | 0 | 0 | 0 | 0 | 8 | 1 | 9.9 s |
| oracle-11-p3 More About You | 4 | 0 | 0 | 8 |  |  | 8.2 s |
| oracle-11-p4 Compliance and Additional Information | 2 | 0 | 0 | 25 |  |  | 1.2 s |
| oracle-12 one page | 21 | 1 | 0 | 35 | 8 | 1 | 22.4 s |
| oracle-13 one page | 21 | 0 | 0 | 42 | 4 | 1 | 16.6 s |
| oracle-14 one page | 21 | 3 | 0 | 48 | 8 | 1 | 22.2 s |
| oracle-15-p1 Personal Info | 16 | 0 | 0 | 20 |  |  | 3.1 s |
| oracle-15-p2 Experience | 0 | 0 | 0 | 0 | 8 | 1 | 9.5 s |
| oracle-15-p3 More About You | 7 | 0 | 0 | 32 |  |  | 8.1 s |
| oracle-16 one page | 20 | 0 | 0 | 37 |  |  | 10 s |
| **All** | **349** | **16** | **0** | 769 | **100** | 19 | |

- **We filled 301 of the 349.** The other 48 are the country, one per run, which the page had already set (measured in all 16 flows for one person; the form is the same for the others).
- "Left to the person" is large on purpose: private questions, street, signature, and everything the resume does not answer.
- Jobs and schools as Oracle received them: 276 values right, 0 wrong. "Not saved" went to the person's list: a needed start month or supervisor name is not in the resume.
- Stopped for the person 96 times, always where it should: 48 on the email step, 48 on the code Oracle asks a new applicant for after sending.
- Thank-you seen in 48 of 48, and never before the code was given.

| Other runs | Result |
|---|---|
| **Flows not used while building, first run** (10, 11, 13 to 16; 18 runs) | 128 right, 3 empty, **3 wrong**, 36 tiles right. The honest number. One question: a lone "State" that may mean the license. Fixed after |
| The first set, first complete run (27 runs) | 200 right, 12 empty, 3 wrong. One question: a lone "Full name" just before "Reference phone number". Fixed after |
| The real built extension in a real window (`extension.cjs`) | 17 of 17 with the patch. Without it 4 of 13 fail, see below |
| Hostile runs on Oracle's page (`hostile.cjs`) | 12 of 12: slow replies, code first, refused job, failed upload, wrong country guessed, earlier draft, applied before, person typed first, run twice |
| Signs (`signs.cjs`) | 20 of 20: 3 thank-you pages say yes, 15 other pages do not, buttons and links are told apart. 21 of 21 with atsfill's page |
| Rebuilt pages, no download (`copy.cjs`) | 81 pages: 341 right, 26 empty, 0 wrong, 104 tiles right. Also 0 wrong when slow, abroad, upload fails, job refused (27 pages each). All run again with the final adapter |
| atsfill's own Oracle page, not built against | Name, email, phone and files in, nothing private touched. Its lists lack the US, so the address stays empty |
| Existing tests, with and without the patch | Greenhouse 525, Lever 535, whole extension 37: all pass both ways. The reader's tests (boards, button, handoff, resume, trim) were not run: `src/` is untouched |

With today's engine and no patch (`run.cjs now`, 25 runs): 194 values right and none wrong, but **17 times it took the code page after sending for the form**, no jobs or schools were saved, and required button questions were missing from the list (changes 1 and 2).

What stays empty although known: "Who is your current employer?" (the engine does not know that wording), a second phone or city question, the older kind of place list (it shows "Tacoma" twice without the state), and a city that lies in two counties when the form has a County box.

## Needed in the shared engine

All in `engine.patch` (`fill.js`, `panel.js`), applied only inside the tests. Most important first.

1. **`formOf` must believe a system that has `step()`.** Today it falls back to "any form with a file box". On Oracle that takes the hidden pages while the first one is still loading: in the real extension the city stayed empty and later pages were listed too early.
2. **Answers drawn as buttons** (`site.controls`). Oracle draws Yes/No and other short lists as buttons. Today they are not seen at all, so a required "Do you need a visa?" is missing from the person's list while the panel says every required question has an answer.
3. **`tools.tap`**, for buttons a system names in `taps`: an answer, "Add", "Save", "Cancel" of a small form. It refuses Submit and Next.
4. **`site.tiles()`** before the fields: jobs and schools, saved one by one and read back.
5. `afterAttach` returning `false` takes the file off the "filled in" list.
6. Look for new fields again after filling, for example the address of another country.
7. `again(report)`: a last look before the person leaves the page.
8. `fill.js` keeps its first copy. Oracle changes its address without a reload, our scripts come again, and the engine would forget what the person typed.
9. Panel: `site.ended()` ("You already applied"), and noticing a send button that stands outside the form.

Not in the patch, for the owner to decide:

- The email step says "Sign in on this page first". Better: "Enter your email on this page first".
- At 1280 pixels wide the panel lies over Oracle's Next button.
- `received()` works but nothing in the panel uses it yet.
- `score.cjs` does not wait for the form, so it cannot run Oracle. Use `copy.cjs`.

## Things to know about Oracle

- A list forgets typed text. It searches only for the box that has the cursor, half a second later. After a small form opens, Oracle moves the cursor away once; the adapter notices and starts again.
- An unticked "Current job" is sent as **no**. A current job is saved only when the box is ticked. "Graduated" works the same way: the person gets a line about it.
- "Go to Next Issue" turns into **Submit** when no error is left. The adapter treats it as a send button.
- What stands in a draft from an earlier visit stays, and goes on the list to check. An older file with the same name is named too.
- The email page has a hidden trap field for robots. We fill in nothing on that page.
- The thank-you words show for about 20 seconds. The list has them in English, Spanish, French, German, Portuguese and Chinese. In any other language we ask the person.

## Where the shapes come from

Seen in December 2026 on public pages, one job per employer, nothing typed: the names and order of the steps, one page or several, terms, signature, news opt-in, phone sign-in, captcha, address and job number.

| Flow | Seen at | One page | Steps | Special |
|---|---|---|---|---|
| 01, 16 | Kroger | yes | 4 | phone sign-in. 16 is our Spanish version, not seen |
| 02 | Macy's | yes | 4 | number like REQ_794970 |
| 03 | Bluemercury | yes | 4 | |
| 04 | American Eagle | yes | 4 | release 2607, address search in US, CA, MX |
| 05 | Albertsons | yes | 4 | phone sign-in |
| 06 | Staples | yes | 4 | other kind of address |
| 07 | tenant `elhr` | no | 4 | |
| 08 | JPMorgan Chase | yes | 3 | captcha code on the page, no "Experience" step |
| 09 | Ascension | no | 4 | number like 2026-462138 |
| 10 | HealthPartners | yes | 4 | captcha code on the page, no news opt-in |
| 11 | FMOL Health | no | 4 | own step names, "Compliance and Additional Information" |
| 12 | IU Health | yes | 2 | |
| 13 | Hub Group | yes | 3 | no "More About You" |
| 14 | Inspira Health | yes | 4 | |
| 15 | Oracle | no | 3 | |

**Guessed:** which blocks stand in which step, every employer question, and which fields are required. An employer's own questions show only after an email is given, so nobody can see them without starting an application. The guesses follow Oracle's list of blocks and atsfill's notes on 12 forms (MIT; knowledge used, no code copied).

## Only a real application can show

- The employers' real questions, their wording, and forms with 40 of them.
- The real lists of states, cities, schools and degrees, and whether a state reads "WA" or "Washington". Both are handled.
- Oracle's real server: refusals, time limits, sessions that end, uploads of real size.
- A real captcha. The adapter stops when one shows. That was tested with a stand-in frame only.
- The address search box in the live form. It is never used: the street is the person's.

## What still breaks or is missing

- Careers sites on the employer's own web address, and Express Apply (`/easy-apply`). None of the 15 used Express Apply.
- Licenses, languages, skills and the combined "Timeline" block are left to the person. Availability, shifts and start dates too: the profile has no answers to them, and the engine has no way yet to hand in saved private answers.
- If Oracle renames its classes, the form is not found and the person fills it in alone.
- Sending by itself stays off (`autopilot: false`). Each employer has its own terms, and only the person can agree to them. I could not open Oracle's general terms (403), so that point is unread.

## Run it

```
cd extension/tests/apply/sites/oracle
node signs.cjs                                   # no download
node copy.cjs patched plain                      # no download, needs esbuild
node app.cjs /some/folder/outside                # once: Oracle's public page code, 13 MB
ORACLE_APP=/some/folder/outside node run.cjs patched first robin
ORACLE_APP=/some/folder/outside node hostile.cjs
```

`extension.cjs` needs a display and a build that has `engine.patch` in it. If Oracle retires release 2610.20, change `VERSION` in `app.cjs`.
