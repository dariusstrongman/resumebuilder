# Outside review, 12-30

| Branch | Verdict | Score | Worst fault |
|---|---|---|---|
| glide-account | SHIP | 9 | None of its own. Its Plan card breaks when joined with resumes and autopilot (see "Joining") |


## cloud/glide-account-1230: SHIP, 9

**Run by me:** its own test, 1,789 of 1,789 (Chromium and WebKitGTK, 1440, 1024 and 390).
**Money and promises:** I compared every changed line with the base. Prices, offers, billing calls, the delete-account text and the "how long files stay" text are unchanged.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | Small. The styles only work when `glide.css` loads before `glide-account.css`: `.g-big{margin:0}` and `.have__big{margin-top:14px}` have equal weight, so the later file wins. Fine alone, broken after joining | `assets/glide-account.css` (`.have__big`), `account.html:28` | Load `/assets/glide.css` once more after the page is up: "Pay as you go" touches the big "$1" | Write `.have .have__big{margin-top:14px}` |

**Look, 1440 and 390:** the navy card, big number, bar and single amber button match the picked look. It says more than the look (a next step, what Pro includes); that is useful and still calm.

## cloud/glide-resumes-1230: FIX (two short lines), 8

**Run by me:** its own test, all pass (760 checks, both browsers, 1440, 1024 and 390). The text about how long files stay is the same, word for word. Prices come from the same place as before.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | `glide.css` is linked without a version. Browsers may keep the old file, and next to the account branch it loads a second time and overrides that branch | `account.html:29` | Join with account, open Plan: the plan name and the "$1" overlap at 1440 and 390 | Delete `<link rel="stylesheet" href="/assets/glide.css">`; keep account's link with a version, before all page styles |
| 2 | The page title is still the old one: 34px, weight 600 on a computer and 30px on a phone. Plan and Settings have 44px / 33px, weight 560. The titles jump when you change tabs | `account.html`, `#resumesView .page-h` | Joined build: open Resumes, then Plan, at 1440. Title top 96px, then 106px | Add `g-head` to that header, as the account branch does |
| 3 | Small. "Your last resume" stands over the newest saved one, not the last used (its report says so too) | `assets/saved-resumes.js`, `nameLines` | Use an older resume again: the words stay on the newest | "Your newest resume" |

**One thing to know:** opening the tab now fetches the newest resume's file from the order server without a press. No cost to the person, but more load.

**Look:** real first pages instead of grey lines is better than the picked look. The first card is one wide card and not three equal ones, which is fine. The look's "Tailor a resume" button at the top right is missing; the page has its amber button in the first card instead.

## cloud/glide-jobs-1230: FIX, 7

**Run by me:** JOBSTEST The changed old tests were compared line by line: same checks with new names, one of them stricter (no "apply" for people who can't). The check for a lone dot went away together with the dots.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Untrue button.** "Tailor and apply" only opens `/tailor/`. Nothing is applied for. Its report admits it, the page does not | `assets/job-feed.js`, `actions()`, `tailor = button(... can ? 'Tailor and apply' ...)` | Pro with apply on, first job, press the amber button: you land on `/tailor/` | Until it is one step: "Tailor my resume" for everybody |
| 2 | **It pushes the $1 where there is nothing to gain.** With a 100% match it says "you have all of them" and still shows the amber "Tailor it for $1". The plan (7:30 PM, case 2) wants "Your resume already fits this job" and a quiet "Tailor it anyway" | `assets/job-feed.js`, `fits()` and `actions()` | No plan, any of the three free jobs | When `m.total && m.have.length === m.total`: that text, main button to the posting or Apply, tailoring second |
| 3 | **A slow job turns into another job.** Opened by its address, no answer in 6 seconds: the address changes to `#feed` and the first job of the list stands there, without a word. I asked for job 1005 and saw "Store Manager" | `assets/job-feed.js`, `bring()` and `lostJob()` | Hold the `job` call for 7.5 seconds, open `#feed/<id>` for a job on a later page | In `lostJob` without a reason, say "This job did not load. Try again." and keep the address |

Not built here, because the plan got them later: circle of real steps, "About this job", the button by the title, Pro only. `cloud/glide-jobs-2-1230` builds on this branch and is not part of this review. It takes over faults 1 and 2, so check them there.

**Look:** closest to the picked look of all pages: tiles, rings, facts, yellow box. It falls short in: the ring caption ("Strong match") wraps in two lines on a phone; the list rows have five lines where the look has three; one yellow button is far below the title on a phone with a long job title (about 700px down).

## cloud/glide-panel-1230: SHIP, 8

Two new files that no page loads yet, so nothing changes for visitors.

**Run by me:** its own test, 755 of 755 in both browsers. I also opened states of my own. Never found: a second send, a "Sent" without proof or the person's own word, "Nothing was sent" without the server saying so.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Says "Opening the job" while it only waits.** The plan wants "Waiting its turn" | `assets/app-panel.js`, `VIEW.run` (`x.state === 'queued' ? 'open'`) | Open a card with `state: 'queued', line: 0` | A step or a line "Waiting its turn" for `queued` |
| 2 | Order of the steps is fixed: details, then resume. Without the tick box the resume goes after Send, with it before the answers. The plan says the order comes from the run | `assets/app-panel.js`, `STEPS` | Card `working`, `step: 'fill'`, `fileOut` set: "Attaching your resume" stands as still to come | Take `order` from `progress()` (apply-sheet) |
| 3 | A question asks for the answer again for every company: `remember: false` | `assets/app-panel.js`, `simple()` | Answer one, open the same question elsewhere | Put the real question screen in the slot before launch |
| 4 | Colours of the letter tiles are a third set, see "One product?" | `TINTS` | | One shared list |

**Look:** fits: same cards, tiles and buttons. "It went through" is the amber button although nobody knows yet; make "See the company's page" or "Open the job" the main one, so that nobody confirms by habit.

## cloud/glide-autopilot-1230: SHIP after fault 1, 9

**Run by me:** new look test 250 of 250 in Chromium and 250 of 250 in WebKitGTK. The older page test: 294 of 294 in Chromium. The permission text still comes from the server and nothing else; "What we never do" is unchanged. Pause throws away an older answer: good. Every number is the server's.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **It adds `glide.css` to the page once more, at the end**, whenever Autopilot is on. That overrides the styles of the other pages | `account.html`, the loader (`part('link', '/assets/glide.css?v=1230a')`) | Account branch plus this one, Autopilot on, open Plan: 14px gap becomes 0, "Pay as you go" lies on the "$1" | Remove that link; the page has it in its head after joining |
| 2 | An older fault it keeps: signed in as somebody else in a second tab, this page still acts, on the other person's Autopilot (Pause, Turn on, rules). Read in the code, not run | `account.html`, `ATSApplyCalls.make` without `who` | Tab 1 Ann, tab 2 sign in as Ben, tab 1 press "Turn on" | Comes with `break-apply` (`who: user.id`). Do not switch Autopilot on without it |
| 3 | Small. `#autopilot` typed by hand opens the setup and not the first screen | `assets/autopilot-page.js`, `route()` | New person, type the address | Decide, then change the old test with it |

**Look:** very good at 1440 and 390, and honest when offline or paused. It differs from the picked look in one thing: there the title and Pause stand above the dark card, here they are inside. Next to Resumes, Jobs and Plan, where the title is above, it looks like another page. On a computer two amber buttons stand under each other ("Send all 2", "Do them all").

## cloud/glide-speed-1230: FIX, 6

No README and no summary; only tables of numbers. The branch was still being pushed to at 02:39 UTC.
SPEEDTEST

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **The early loading has its own copy of the file versions.** Jobs and Autopilot changed theirs, so after joining the old files are fetched first and the new ones after: slower than before, for exactly the people it wants to help | `account.html`, script in the head (`job-feed.js?v=20261230bg3`, `job-feed.css?v=20261230left`, `autopilot-page.js?v=1230e`, `autopilot-page.css?v=1230d`) | I joined it with the five others and opened `#feed` as a returning member: `job-feed.js` came as `bg3` and as `glide`, the css twice too | One list of versions at the top (`window.ATS_V = {...}`), used by the early part and by the loaders |
| 2 | **The Jobs tab on a phone did not get faster in my run:** 3,292 ms before, 3,272 ms after (its own table says 3,779 and 3,096, one run each). Fewer bytes (463 to 378 KB) and requests (69 to 61) are real. Layout shift is 0.241 where 0.02 is allowed. In its own table 65 of 602 checks still fail (122 before) | `account.html`, `reports/glide-speed-1230/after.txt` | `node scripts/dash-check.mjs --browser chromium --width 390 --tabs feed,resumes` on both | Say the middle of 5 runs. Then the jump on Jobs at 390. The one on Resumes is fixed in the resumes branch |
| 3 | With "save data" on, code for other tabs never loads by itself. Someone who applied and sits on Resumes or Plan is not told that a job needs them | `account.html`, `quiet_` returns without calling `done` | Browser with save data, an application that needs an answer, open `#resumes`: `apply.js` is not there after 9 seconds. On the base it is | Let the apply part start after `atshack:up` also with save data |
| 4 | Small. No report | | | A page with what changed and what stays open |

## cloud/systems-a-1230 (Paylocity, Apploi): FIX, 8

**Run by me:** all 10 practice scores pass, 0 wrong answers, both planted mistakes noticed. Through the server runner: Paylocity 35 of 35, Apploi 33 of 33. SUITEA

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Can still say "Yes, graduated" for somebody who has not.** A bare year counts as finished as soon as it is this year. "2023 - 2027" becomes a degree on January 1, 2027, months before the exam. The branch fixed next year, not this one | `extension/src-apply/apply/person.js`, `me.schools`, `open:` | `applyPerson.read()` with "2022 - 2026" on a day in 2026: `open: false`. "2023 - 2028": `open: true` | With no month (`end.month` is 0) and `end.year === today.getFullYear()`: neither yes nor no, leave "Did you graduate?" open |
| 2 | The criminal-record promise of its report is true for the settings, not for a saved answer to a question in other words. Same hole as in systems-b, see there | `fill.js`, `NEVER` | see systems-b | see systems-b |

Good: a sign-in form beside "thank you" only counts with the address and the words of that system. Apploi stays "Not confirmed". The old test that broke was right and the code was changed, not the test. The report names what is not proven on a real page.

## cloud/systems-b-1230 (JazzHR, UKG, ADP): FIX, 7

STATEB
**Run by me:** through the server runner, all green. SUITEB

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Criminal and health questions are answered from an earlier saved answer, though the report says "now always the person's".** The word list is too short. On the JazzHR practice form, with "No" saved, these were filled in: pleaded guilty or no contest, charged with an offense, been in jail, registered sex offender, driving record, pregnant. Only "convicted" stayed open. The person still presses Send on these systems, so it is seen, but it is not what is promised | `extension/src-apply/apply/fill.js`, `THEIRS` | Add these questions to the "short" form and save "No" to each, run `score.cjs jazzhr short --list` | Use one list for all: the `HEALTH` and `BACKGROUND` lists in `apply-sends.mjs` of break-autopilot already have most of these |
| 2 | The same end-of-form rule was solved in two ways: here `insideJob()`, in systems-a `message.inside` | `rules.js`, `sites.js` | Merge a and b: conflict in `rules.js`, `fill.js`, `more.js` | Keep `insideJob()` (it also checks the address of the form), add Apploi's address to it, drop `message.inside` |

Good: "Start Date" of an old job no longer gets the day for the new one, and "no shift ticked" is no longer "can't work nights". Both were wrong answers on every system.

## cloud/systems-c-1230 (SmartRecruiters, Workable, Ashby, Dayforce): SHIP, 8

STATEC
**Run by me:** RUNC SUITEC

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | A debug file is in the branch | `extension/tests/apply/systems-c/debug.cjs` | | Remove it |
| 2 | "Can you lift 50 pounds?" is answered from the settings. The report asks for a decision | `answers.js` (older) | | Decide once for all systems |

Good: I tried to trick the two new rules. "Are you bound by a non-compete agreement?" is a plain question now, and "... and do you agree to our terms?" behind it still stops. "Sign in to your account to view and complete your application" still does not count as sent. A "Next" that sent by itself now says "Not confirmed", which is the honest one.

## cloud/break-autopilot-1230: FIX (one list), 8

**Run by me:** all its tests, same numbers as reported: 320 of 320, 292 of 292 with random lives, 21 of 21 trick forms in a real browser. The runner's part 3 was green; `autopilot-web` failed once with "fetch failed" while my machine was busy and passed 3 of 3 alone. No old test was changed. No switch was changed.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Agreements in other words still go out with a saved "Yes".** Held: "Do you agree to our terms?" Goes out: "Do you understand and agree to our terms?", "Have you read and accepted our privacy policy?", "Are you willing to agree to binding arbitration?", "Please confirm you agree to the terms (type YES)" | `apply-runner/src/apply-sends.mjs`, `PLEDGE` | Give `doubt()` one field with that question, `source: 'answer'`, value "Yes": it returns '' | Stop on any `agree|accept|consent|acknowledg|certif|attest|arbitration` together with a yes, and take known plain ones out ("agree on a schedule") |
| 2 | **Record and health in other words too**, with a saved "No": found to have broken the law, been to court for theft, pending legal matters, let go from a job, a condition that limits lifting, in recovery | the same file, `BACKGROUND`, `HEALTH` | the same way | Add: `broken the law`, `legal (matters?|action|proceeding)`, `\bcourt\b(?! (filing|report))`, `let go`, `condition`, `recovery` |
| 3 | Its open fault A is real and needs the owner: without the database it goes on for up to 24 hours, also after a plan ended or an account was locked | `autopilot.mjs`, `barred()` | in its report | I agree with its advice: an answer counts for 30 minutes, then wait. Do this before Autopilot is switched on |
| 4 | Small. Lever's European address (`jobs.eu.lever.co`) and the normal one count as two jobs | `autopilot.mjs`, `link()` | same id at both addresses: different marks | Drop `eu.` as for Greenhouse |

Good: a changed place or title now stops a job on its way, "Wal-Mart" is "Walmart", and the plan is asked about once more right before the click.
