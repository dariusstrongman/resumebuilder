# Apply, all parts joined

December 30, 2026. Branch `cloud/apply-all-1230`. Practice forms, invented people and local servers only. **No real company page was opened, nothing was sent to anybody, no live server or database was called. Nothing is switched on and no switch was changed. Autopilot is off.**

## In short

- All seven branches are in, and every fix the reviewer lists for them is done.
- **0 wrong answers on every scored practice form, no job sent twice, nothing sent without a yes.**
- **No system is ready to send by itself.** 21 systems fill in without a mistake on practice forms, with the person pressing Send. One (ADP MyJobs) is only recognised. None was ever tried on a real page.
- **Three things have to be looked at once on a real Greenhouse form before launch**, see "Before launch".
- The old tests found one mistake of mine, and I fixed the code: the wider list of agreement words also stopped the plain "my information is true" box, which the person's consent does cover.

## What is joined

Start: `break-apply-1230` at `cd2f999`. These are the newest commits at the end. The last ones of `apply-line-2` and `apply-ask-2` came after the big runs; they hold only reports, one test and one test tool.

| Branch | Commit | Conflicts, and what was kept |
|---|---|---|
| apply-line-2-1230 | `b8128a1` | `dashboard.mjs`, `DASHBOARD-CALLS.md`: both. "All jobs" switched off counts also while a job is just being taken in |
| apply-ask-2-1230 | `252a16b` | none |
| systems-b-1230 | `3c9c04e` | `answers.js`: both |
| systems-a-1230 | `76688f5` | `fill.js`, `more.js`, `run.sh`: both. `rules.js`: `insideJob()` |
| systems-c-1230 | `f328ce4` | `fill.js`, `run.sh`: both |
| break-autopilot-1230 | `03ac49f` | `store.mjs`: both. The last look before the click asks about consent, plan, account and switch |
| autopilot-core-2-1230 | `884dbf4` | none |

Reviewer's report: `review-1230` at `66c9857`. `who: user.id` is still in `account.html`.

## The reviewer's fixes

| Fix | Done | How |
|---|---|---|
| A bare end year this year is neither yes nor no | yes | `person.js` says `unsure`. "Did you graduate?" and "highest degree" stay open, and the setup does not suggest that degree. The year itself still goes in |
| One list for a criminal record and health, never from a saved answer, all systems | yes | `applyTheirs` in `work-wordings.js`. `answers.js` asks it for every system, `apply-sends.mjs` for everything sent without a look. The site no longer offers to remember such an answer |
| Keep `insideJob()`, drop `message.inside` | yes | With Apploi's receipt address (`receiptAt`). Apploi stays "Not confirmed" |
| Wider lists in `apply-sends.mjs` | yes | All of the reviewer's examples wait now, and are tests. Plain ones still go ("agree on a schedule", "authorized to work") |
| The database's answer counts 30 minutes | yes | Then Autopilot waits, says so, and goes on by itself when there is an answer. After a day it pauses, as before |
| "I live outside the US" in the setup | yes | State and ZIP go away, no country is sent. The whole foreign number stands there to check |
| Numbers written with 00 | yes | `apply.js` and `person.js`. "Munich, DE" is no longer Delaware |
| Debug file removed | yes | |
| Parts 5, 6 and 7 in `run.sh` | yes | 5 = systems a, 6 = b, 7 = c |
| The Ashby runner test is not steady (his later version) | yes | It waits up to 5 seconds for the count |

**"Can you lift 50 pounds?"** Only their own saved answer to exactly that question is used. Not the setting, not another weight, not other words. With "reasonable accommodation" in it, it is always asked. The setup no longer asks how much they can lift, because it would save nobody a question.

**What this costs the person:** more questions. A record, health, a driving record, smoking and "essential functions" are asked at every company, also when they answered the same words before.

## Tests on the joined code

This machine has Chromium 159; the tests are pinned to 161. No WebKit here.

| Set | Result |
|---|---|
| Extension, all files (`all.cjs`) | **149 of 152** |
| Runner, `run.sh` parts 1 to 7 | **all green** |
| `first-try`, all 23 cases | 163 good, 0 bad (2 were bad at first: the truth box, fixed) |
| `permission` | 39 good, 0 bad |
| `break`, all 22 regular cases | 41 good, 0 bad |
| `break-it`, 8 cases | 41 good, 0 bad |
| `autopilot` / `-break` / `-break-line` / `-web` | 300 / 346 / 292 / 16 good, 0 bad |
| `autopilot-practice`, real browser | 74 good, 0 bad |
| `autopilot-break-forms`, 19 trick forms | 21 good, 0 bad |
| 1,000 new random Autopilot lives | 1,980 applications, none broke a rule |
| `track`, `replies` | 21 and 35 good |
| Account delete (`test_apply.mjs`), database function on a throwaway Postgres | pass |
| Page: setup, 1440 and 390 | 119 of 119 at each |
| Page: break, with the real server, 1440 and 390 | 62 of 62 at each |
| Page: apply, with the real server, 1440 and 390 | 413 of 415, then 20 of 20 for the part with the 2, see below |

**The 3 red files** are `reader button`, `reader resume` and `reader handoff`: the Tailor button, not form filling. They fail on `break-apply-1230` too, with the same counts.

**The 2 page checks** are one check at both widths ("it is in My jobs as applied, with its copy"). It looked before the copy was written. It fails on `break-apply-1230` as well, and that report names it. It now waits up to 5 seconds for the same thing.

**Which commit:** the full extension run and `run.sh` 1 to 7 ran on `164c37f`. After it only `apply-sends.mjs` changed (the truth box). On `b1abb73`, the last commit with code, I repeated what uses that file: parts 3 and 4, `first-try` (consent, boxes, the line), `permission` and the page tests. `permission` ran once more after the last join. The other sets ran on one of these two.

### Answers on the practice forms

"Empty" = we could have known it. The planted mistakes were all noticed.

| Set | Right | Empty | **Wrong** |
|---|---|---|---|
| Paylocity, 17 forms, 20 people | 3,060 | 43 | **0** |
| Apploi, 18 forms, 20 people | 4,008 | 18 | **0** |
| JazzHR, 14 forms, 20 people | 2,946 | 36 | **0** |
| UKG, 9 forms, 20 people | 2,119 | 48 | **0** |
| ADP, 9 forms, 20 people | 2,167 | 29 | **0** |
| SmartRecruiters, 14 forms, 20 people | 3,252 | 32 | **0** |
| Workable, the same | 2,198 | 32 | **0** |
| Ashby, the same | 2,067 | 32 | **0** |
| Dayforce, the same | 3,532 | 32 | **0** |
| Unseen forms, open part | 23,514 | 11,433 | **0** |
| Workday, plain and hostile | 2,505 | not counted | **0** |

Greenhouse (732 checks), Lever (805), BambooHR, CareerPlug, Hireology, Phenom, Oracle, Taleo, Paycor, iCIMS and SuccessFactors: 0 wrong as well. The second unseen set (216 fills) ran without an error, but this run does not score its answers.

Compared with the branches alone, a few answers fewer are right: lifting is asked now.

### Old tests that were changed, and why

| Test | Why |
|---|---|
| `one-matcher`: 6 checks on lifting | They wanted "lift 50" answered from the setting or from another weight. That is the opposite of the decision above. Now they check that it is not |
| The answer keys for lifting in `practice`, `systems-a`, `systems-c` | The same. An answer from the setting now counts as wrong |
| `autopilot`: "20 hours without the database: it goes on" | The new rule is 30 minutes |
| `autopilot-break-forms` 52 and 54 | They allowed a saved answer to exactly the same health question. Now it has to be left empty |
| `autopilot-break-line`: a broken file ends as `stopped` | The line says `rules-off` there since `apply-line-2`. Nothing goes out, as before |
| `systems-c.test.mjs`, `test-apply-page.mjs` | Wait for the count and for the copy, see above |

## The systems

**Ready for a first try on a real form, with the person looking and pressing Send:** Greenhouse. It is the only one tested as a whole through the server, the consent and Autopilot.

**Filling in is ready on practice forms, the person sends:** Lever, Paylocity, Apploi, JazzHR, UKG, ADP Workforce Now, SmartRecruiters, Workable, Ashby, Dayforce, BambooHR, CareerPlug, Hireology, Phenom, Oracle, Taleo, Paycor, iCIMS, SuccessFactors, Workday.

**Not ready:**

| | |
|---|---|
| ADP MyJobs | Only recognised. Its first Apply can already send |
| UKG with Quick Apply | A form nobody here has seen |
| Every system, sending by itself | All are on "chrome" in the server's `switches.json`, so our server opens none of them. `lane.json` does not exist |
| Knowing that it was sent | Only Paylocity counts as seen, Greenhouse and Lever as reported by others. All others end as "Not confirmed" |

Always the person's: the human check at JazzHR, BambooHR, CareerPlug and iCIMS, the code at ADP, the accounts at UKG, Workday, Taleo, iCIMS and SuccessFactors, and Paylocity's acknowledgement.

## Before launch: look at once on a real form

1. **Greenhouse, before Send:** does the real form post anything to the job's own address before Send? We hold that back. If it does, `efforts.stops` says `held-back:1` or more, and the form may act up.
2. **Greenhouse, before Send, other addresses:** write down everything it posts. With that list the two faults under "Open" (sent early, sent twice by its own script) can be closed.
3. **Greenhouse, after Send:** is the thank-you page the one we expect?
4. For every other system, the thank-you page once, before it may say "Sent".

## Open

**Needs a decision**

| | |
|---|---|
| "Delete everything", then the same job again: it is sent twice, because the list of sent jobs is deleted too | Keep a mark nobody can read, or say so before deleting |
| "Can you stand for a whole shift?" is still answered from the setting | You decided on lifting only. The setting asks nearly the same words. The careful way would be to treat it like lifting |
| A pay range counts when its top reaches the wish | "15 to 100" passes "at least 22" |

**Known, not fixed**

- A Greenhouse form that sends by itself to an address we don't know arrives before Send, and may arrive again with Send. A form whose own script posts twice arrives twice. Both need the list above.
- "Mumbai, IN" without a country code in the number still reads as Indiana. Ticking "I live outside the US" prevents it.
- Autopilot: another currency passes as US dollars, "remote" for people in another state only, yearly pay with part time, and a new resume saved while one application is on its way. Each has a failing test that runs only when named (`open`).
- After "ask me first", a job on its way stops and needs one press on "Start again". The page's sentence "We ask you before we send it" does not say so yet.
- Moving the time zone east past midnight gives somebody a second day's limit. 25 a day at most still holds.
- Somebody with only one name can't go on.
- The record and health lists are made by hand, so words are certainly missing. In doubt a word is on the list.
- `account-delete` exists on other branches too; they need the changes that came with `autopilot-core-2`.
- `apply-sends.mjs` now reads a file of `extension/`. `deploy/send.sh` sends both folders, so nothing changes there, but `apply-runner` alone no longer starts.
- The five page branches (`glide-*`) are not in here. The reviewer names the clashes with this one: keep `who: user.id`.

## Run it again

```
(cd extension/tests && npm ci); (cd apply-runner && npm ci)
node extension/tests/apply/all.cjs                       about 40 minutes
sh apply-runner/test/run.sh                              about 10 minutes, or one part: 1 to 7
sh apply-runner/test/no-way-out.sh node apply-runner/test/first-try.test.mjs "consent"        by name; also permission, break, break-it, autopilot-practice
npm i --prefix .job-feed @electric-sql/pglite            once, for the page tests
APPLY_SERVER=$PWD node scripts/test-apply-break.mjs      also test-apply-page.mjs, test-apply-setup.mjs
```
