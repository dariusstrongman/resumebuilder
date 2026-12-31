# Ashby, SmartRecruiters, Workable, BambooHR

Four adapters, 70 employers' forms rebuilt, invented people only. **No wrong answer in any of the final runs.** Nothing was typed into, sent to or signed up for on a real site.

Built on the shared engine of apply-proof-1230 at 950ae31d. My own engine patch is gone, its hooks are in the shared engine.

## Scores

Three invented people on every form. *Yours* = rightly left to the person.

| System | Employers | Runs | Right | Empty, though known | Wrong | Yours |
|---|---|---|---|---|---|---|
| Ashby, built against | 10 | 30 | 158 | 13 | **0** | 319 |
| Ashby, unseen half | 10 | 30 | 151 | 5 | **0** | 342 |
| SmartRecruiters, built against | 8 (16 pages) | 48 | 259 | 12 | **0** | 380 |
| SmartRecruiters, unseen half | 9 (17 pages) | 51 | 294 | 5 | **0** | 427 |
| Workable, built against | 9 | 27 | 216 | 2 | **0** | 241 |
| Workable, unseen half | 10 | 30 | 191 | 2 | **0** | 376 |
| BambooHR, built against | 7 | 21 | 197 | 18 | **0** | 439 |
| BambooHR, unseen half | 7 | 21 | 172 | 2 | **0** | 132 |

- **The very first run on the unseen half, before any fix (right / empty / wrong):** Ashby 151 / 4 / 0, SmartRecruiters 294 / 5 / 0, Workable 191 / 2 / 0, BambooHR 163 / 5 / 0.
- **Stopped, as it should:** a bot check after Submit on all four, a bot check in front of the form on SmartRecruiters, and refusals after Submit (Ashby: spam, limit, corrections; the others: corrections). None was read as sent.

Hostile copies, one person, every form, **0 wrong**, and every open required question on the person's list except in 12 cases (see 1 below): slow pages, fields drawn anew twice while we fill, the page's own resume reader writing wrong names over ours (also after we finished), odd spaces in labels, a first press that gets lost, a phone country guessed from abroad (SmartRecruiters, Workable).

`guards.test.cjs`, 170 checks, all pass: questions worded the other way round, the same question twice, a text below that turns it round, "I certify" with a saved answer, emergency contacts, the person's own typing and pressing, the trap field, postal code box, an entry the page refuses, look-alike links, Submit out of reach. The reversed questions are also tried the way Autopilot hands answers over.

Mistakes the hostile copies and guards found on the way, all fixed: a name the page overwrote late, a list with two answers left half chosen, an answer the person had pressed on BambooHR changed by us, a phone number that lost its country.

## Is the test itself any good?

- The answer keys were committed before the first adapter (`git log`, "before any adapter"). **I wrote both, so they are not independent.** ADAPTERS.md asks for someone who has not seen the code.
- The key changed three times afterwards. Each time the saved question and the form's question differed only in a star, a comma or an example in brackets, and the fill was right.
- With names and mail addresses swapped on purpose (`--break`) the score fails, so it can see a mistake.
- Read-only, offline, on saved real pages: the Ashby adapter found **587 of 587** questions on 40 live pages, Workable **1157 of 1158** on 62, with the right required mark each time. For SmartRecruiters only one real capture keeps the inner parts: 5 of 5.

## Where the shapes come from

| System | Seen | Guessed |
|---|---|---|
| Ashby | 40 live application pages, one at a time, 2026-12-30, and Ashby's own public page code. 20 are used | Delays. How a year alone is taken in a school entry, so it is left |
| SmartRecruiters | Page data and markup of 17 employers from public captures, one with every inner part | How lists take a press. **The small forms for jobs and schools** (names from public code). Date format |
| Workable | Markup of 19 employers from public captures | **The small forms for jobs and schools** (names from Workable's field list). The choices of closed lists, marked `guess` in shapes.json |
| BambooHR | Public job data of 14 employers, live | All markup: from atsfill's notes and test page, not from a page we saw |

The Ashby pages were opened as any visitor would. Its robots.txt keeps crawlers out of `/api/`; the page calls that address itself when it opens, I did not call it.

Company names are replaced. The invented numbers in links lead nowhere.

## Bot checks and terms

| System | Bot check | What the terms say about automated applying |
|---|---|---|
| Ashby | Not on the page. A hidden score (reCAPTCHA) decides at Submit and can answer "possible spam" | Nothing for candidates: the [terms](https://www.ashbyhq.com/terms) are for employers. [Spam protection](https://docs.ashbyhq.com/job-board-application-spam-protection) can refuse what looks like a bot |
| SmartRecruiters | **Yes, at once** (DataDome, first form page). I stopped looking there | No rule on it. Spamming and automatic access to other users' data are forbidden: [candidate terms](https://www.smartrecruiters.com/legal/terms-of-use/) |
| Workable | Turned away after one wrong address of mine, so I stopped there too. Turnstile runs at Submit | No rule found in the [job seeker terms](https://jobs.workable.com/terms). Workable [marks AI-assisted applications](https://help.workable.com/hc/en-us/articles/35293126257815) for employers |
| BambooHR | A visible "I'm not a robot" above Submit, by the notes | No rule for candidates. [Terms](https://www.bamboohr.com/legal/terms-of-service) forbid robots that copy content |

I am not a lawyer and read these once. No `autopilot: false` is set, because none clearly forbids it. That is the owner's call. In practice Autopilot will hand BambooHR to the person every time, and Ashby may refuse it.

## Needed in the engine

1. **`look()` in `fill.js` loses questions.** When the page draws itself anew at the wrong moment, or two questions have the same words, the last line (`report.left.filter(...)`, "rows the page has taken away") drops required questions that are still there. Seen 12 times: 10 on BambooHR, 2 on SmartRecruiters. The panel then does not show them. Autopilot is safe, it counts open questions again. Fix, tried here and undone: before a row is dropped, look for a question with the same label that is not on the list yet, and point the row at it. With it all 12 are gone.
2. **SmartRecruiters cannot start from a job link yet.** The form has another number than the job, so `worker.js` gives nothing to that page. `link()` in the adapter finds the form's address on the job page: the worker should go there in the same tab and accept its number.
3. `answers.js` (Autopilot) drops text in brackets before it compares. "Authorized to work? (Answer No if you need a visa)" then equals the plain question. It also answers a question that stands on the page twice, and does not look at `item.note`. The list form in `fill.js` does all three right. The Ashby adapter covers the note itself.
4. Known answers left empty because the wording is not on the engine's list: "Degree", "Discipline/Field of Study", "LinkedIn Profile, if available", "Please advise which city you currently reside in", "College - Bachelor of Arts", "Please attach cover letter".

## Only a real page can show

- If each site keeps what we write, above all Ashby, which saves every change on its side.
- The small job and school forms of SmartRecruiters and Workable, and their dates.
- The whole way inside the installed extension: these four were tried on rebuilt pages, not from a dashboard click.
- The thank-you pages. Ashby's is certain from its code, the others come from notes.
- If SmartRecruiters' bot check also stops a normal person's Chrome.
- BambooHR as a whole.

## Existing tests, after the merge

All pass: Greenhouse 732, Lever 796, look-alikes 78, flow 37, Autopilot 62. Before the merge also button 58, handoff 47, boards 243, resume 39, trim 64.

## Run it

```
cd extension/tests/apply/modern
node run.cjs ashby                       # also smartrecruiters, workable, bamboohr
node run.cjs ashby --mode=slow,redraw,rewrite,odd,lose --who=robin
node run.cjs workable --break            # has to fail
node guards.test.cjs
```

## The questions of SmartRecruiters and Workable were replaced

December 30, 2026. The first test forms of these two held question texts read from `autoapplycv`, which is for noncommercial use. They are gone from the forms: every company question that is not also in our other test forms was written new (`invent.py`), with the same kind of field. The scores above are from the first forms, the ones in `ALL.md` say which forms they are from.
