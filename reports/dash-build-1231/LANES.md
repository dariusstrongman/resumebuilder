# Six lanes for the dashboard build (12-31)

**Start from** `origin/dash-build-1231`. **Master, approved and locked on 12-31:** `reports/glide-1230/look/dashboard.html` (serve its folder on 127.0.0.1:4632). Its rules: `reports/glide-1230/PLAN.md`, newest notes win. What is there and what is missing, part by part: `reports/dash-base-1230/GAP.md` (its line numbers in `account.html`, `job-feed.js` and `apply.js` are older than the moves below).
See the page: `sh scripts/dashboard_all.sh`, http://127.0.0.1:4800, five invented people.

## What is in this branch
- main, apply-final-1230 (e68e0d58), search-filters-1230 (85a4ddec), autopilot-miles-1230 (7938b4fb), and the master with its own tests.
- Moved as they were: search form -> `job-search.js/.css`; plan -> `plan-page.js`; settings -> `settings-page.js`; My answers -> `answers-page.js`.
- The look: colours, radius, type and button sizes of the master are in `glide.css`. No band, dark titles. Everything inside the pages still has its old layout: that is your lane.
- Empty files, loaded by nothing yet: `jump.js/.css`, `reply-address.js/.css`, `good-news.js`. Empty hidden places in `account.html`: `#jumpPlace`, `#jumpHost`, `#searchHost`, `#newsHost`, `#setMenu`, `#setAnswers` with `#replyHost` and `#answersHost`.

## Decided
Job page order as in the master (tailoring strip, facts, About this job, Save, You have; Checked against stays). Search filters are in. The own tracker for people without Pro is built behind `WHO_CAN_USE_JOBS` in `assets/jobs.js`; the switch itself is not touched. The Autopilot tab shows only when the server says `autopilot: true`. All / Near you / Remote, kinds of work, Checked against and Select stay, placed quietly in the master's style.

## For every lane
- Only lane 1 edits `account.html`, `glide.css`, `dash-bar.css`. Need a line there: write it into your report as `NEEDS LANE 1: ...` with the exact line. Nobody edits a file of another lane.
- `assets/apply.js`: only lane 4. `assets/apply-calls.js`: nobody; a missing call is a finding.
- `.g-btn--go` (yellow) only for tailoring, applying and paying. Every other main button is `.g-btn--main` (navy). Buttons stay at least 44 px high (the master draws 40).
- Colours, radius and shadow only through the names in `glide.css` (`--g-*`, `--r-md`, `--r-lg`, `--g-card`, `--g-over`). Dark cards, gradients and 20 px corners still written into your own css go.
- Never `startViewTransition`. An open menu or panel stays still while cards move. Parts glide when their height changes, not with reduced motion.
- No check is removed or made weaker. A check on a colour or a place may change with the look; words, prices, states and calls never.
- Nothing is switched on, no real company form, invented people only, no invented number.
- Changed a file: leave its version alone, lane 1 sets one new version for all at the join.

## Lane 1: Frame
**Files:** `account.html`, `glide.css`, `dash-bar.css`, `account-menu.js`, `jump.js`, `jump.css`
**GAP parts:** 1, 11
**May call:** `ATSDashTabs.name() / again() / number(tab, n, user) / many(yes, user)`; event `atshack:tab` (detail: the tab). For the jump box: the rows of `ATSSavedResumes` store, `jobStore.jobs()`, and the loaded jobs. **Lane 2 adds `jobs()` to what `ATSJobFeed.mount` returns** (id, title, company, place); until it is there, leave jobs out.
**Reads from the page, does not draw:** `#planTag` is painted by `plan-page.js` (lane 6), the numbers by lanes 2 and 4, how many answers are missing by `ATSApplySetupScreen.items` (lane 6).
**PLAN notes:** FEEL (real mark in the bar, tab bar at the bottom of a phone, Ctrl K and /, page change 180 ms). SMOOTH, the shared part: put `RZ` (glide of a height) into `glide.css` and a small shared helper `ATSGlide.height(node, change)` in `account.html`, first thing, because lanes 2 to 6 use it.
**Watch:** `--bar` is 68 px wide and 104 px on a phone today; with the tabs at the bottom the button of a job (`--jf-dock`), the line `.ap-bar` and `#toast` need the height of the tab bar.
**Tests:** `test-dash-joined`, `test-dashboard`, `test-applications-stacks` (part `band`), `dash-check.mjs`, first paint; new `test-jump`. From the master: `ac` (all pages), the menu half of `mo`, `sm` for the bar and the menus.

## Lane 2: Jobs
**Files:** `job-feed.js`, `job-feed.css`, `tile.js`
**GAP parts:** 2
**May call:** `ATSJobSearch.make(h)` -> `form(prefs)` (contract at the top of `job-search.js`); `o.apply()` = apply.js: `progress`, `press`, `agree`, `stand`, `takes`, `open`; `o.offer()`, `o.price()`, `o.tailor()`, `o.say()`; event `atshack:apply`.
**Must keep for others:** `show moved back paint stale` of the feed, `.jf-change` (Settings presses it), `.jf-head`, `.jf-body`, `.jf-plain`, `.jf-second`, `.jf-acts`, `.jf-bad`, `.jf-hint` (apply, Autopilot and My answers use them).
**PLAN notes:**
- JOB LIST: three short lines, "1 to 7 of 102 jobs" at the bottom, a press goes one screen down, loads the next 30 on the way, at the end back to the top; hidden when all fit and on a phone.
- NOTHING MOVES: the tailoring strip is the same size in every plan, at 46, 3 and 0 left, on and off.
- USED UP, the job page half: at 0 left tailoring is off by itself, "$1 until Jan 19", "Tailor for $1 and apply". A switch turned on while it was included goes off when the next one costs money.
- FEEL, the list half: list and job scroll on their own from 901 px, arrow keys, J and K, sort as a dropdown.
**Tests:** `test-job-feed-page`, `test-premium` (job, bars, circle, refresh), `test-about`. From the master: `st`, `ls`, `lx`, `ph`, `tl`, the Jobs part of `sm`.

## Lane 3: Search and server
**Files:** `job-search.js`, `job-search.css`, `supabase/functions/_shared/job-feed/*`, `migrations/job_feed*`, `server/job-feed/*`
**GAP parts:** 3; from 2 the server list (sort by distance, `about`, years and licence as facts)
**May call:** what `job-feed.js` hands over: `ask`, `say`, `head`, `body`, `live`, `titles`, `had`, `prefs`, `open`, `cancel`, `saved`, `cleared`, `again`. The panel goes into `#searchHost`. Need more from the list: ask lane 2 for a line.
**Tell the others early:** the shape of `count` with the best three, and `sort: "near"`.
**PLAN notes:**
- ONE RESULT FOR EVERYTHING: count, bars, best three, "Pay hides N", list, tab number and Autopilot's `fits` from the same filtered result. With its required walk from 0 to 900k on page and server.
- SEARCH FILTERS: no shift, no "Today", no "Distance hides N". "More filters" only when the server's answer shows that it knows them.
- ANY NUMBER, in Change search: distance and pay typed, minus and plus, slider. **Export the control as `ATSJobSearch.dial(o)`**, lane 5 uses it.
- EMPTY CITY: we never put words into a box the person emptied; then only remote jobs count. The server refuses this today (`place`).
- COUNT IS BUSY (503 `busy`): the panel keeps showing "counting" and asks again after `Retry-After`, however often it takes. Never an error, never a zero, never an old number shown as the new one. Lane 3 owns it (`job-search.js`, `test-job-search`). State on `cloud/build-3-1231` at b4348adb, PARTLY there: it stays busy and asks again, but always after 1 second, and after 6 tries it says "The count is not answering right now". Its test expects the old number to stay.
  NEEDS LANE 1: `ask` in `account.html` throws the header away. Hand it over as `after` (seconds) on the answer of a refused question; NEEDS LANE 2: `ask` in `job-feed.js` puts it on the error as `e.after`. The server already lets the page read the header (`Access-Control-Expose-Headers`). Check this at the final join.
**No install:** server code is written and tested, not put on a server.
**Tests:** `test-job-feed`, `test-match-number`, `test-job-types`, `test-filters`, `test-words`, `test-inside`, `test-about-server`; new `test-job-search`. From the master: `ci`, `fi`, `py9` (the walk through the pay).

## Lane 4: Applications and Resumes
**Files:** `apps-board.*`, `jobs-page.js`, `app-panel.*`, `apply.js`, `apply.css`, `job-page.*`, `saved-resumes.*`, `glide-resumes.css`, `good-news.js`
**GAP parts:** 4, 6
**May call:** `ATSAppPanel.open / close / update` and its event `atspanel:change` (tested, but no page loads it: use it, do not write a third panel); `ATSJobs` store `jobs / get / save / remove / onChange`; `ATSPaper.pages`; `ATSTile`.
**Must keep for others:** everything `ATSApply.mount` returns; what it hands to `ATSAnswersPage.make` (lane 6) and to Autopilot (`kit`, `setUp`, `field`, `rows`, `answers`). Apply's safety and its words about what was sent are the ones of apply-final-1230: keep them word for word.
**PLAN notes:**
- APPLICATIONS (one side panel, follow up after 7 days next to the person's own day, what we sent, Undo, search over all columns).
- THREE FIXES (3), own tracker without Pro: behind `WHO_CAN_USE_JOBS`. Did you apply?, Applied, Interview, Saved, Past, add by hand. Never Applying, codes or "we sent".
- EMAILED CODE: company, `codeSentTo`, `codeFrom`, a running clock from `codeTill`, `codeKind`, `codeTries`, `codeSays`. Unknown is left out. The emailed code from the person's inbox ("Use this code") waits for the mailbox.
- GOOD NEWS: fireworks. Once for a job a company's email moved, on the next visit.
- MOVEMENT: a card moves without `startViewTransition`, with the profile menu and the panel open.
**Tests:** `test-applications-page`, `test-applications-stacks` (all but `band`), `test-premium` (ask, board), `test-app-panel`, `test-job-page`, `test-job-emails`, `test-glide-resumes`, `test-saved-resumes`, `test-apply-page`, `test-apply-final`, `test-apply-sheet`, `test-apply-break`, `test-private-words`. From the master: `aq`, `fa`, `pa` (fireworks), `tf` (Resumes), the panel half of `mo`.

## Lane 5: Autopilot
**Files:** `autopilot-page.*`, `autopilot-early.js`
**GAP parts:** 5
**May call:** what `account.html` hands over in `ATSAutopilotPage.mount`: `calls`, `kit`, `setup`, `field`, `rows`, `answers()`, `search()`, `applied()`, `places()`; `ATSJobSearch.dial` (lane 3); `ATSReplyAddress.short(node)` (lane 6, hidden); `apply-runner/AUTOPILOT-CALLS.md`. The consent text comes from the server, word for word.
**PLAN notes:**
- AUTOPILOT, and THREE FIXES (1) and (2): one short row when finished or paused; up to 5 typed jobs.
- ANY NUMBER, in the rules (the server takes 1 to 250 now) and "Send up to N a day", 1 to 3.
- ACTIVITY NEVER GROWS THE PAGE: newest 5, "Show N older" in its own box, filters count everything.
- MY ANSWERS ON AUTOPILOT and WHAT GOES ON EVERY APPLICATION: missing answers with Yes and No right there. Read what is missing from `ATSApplySetupScreen.items`, save with `calls.saveMe`.
**Leave out until the server sends it:** the step of a running job (or read it from `GET jobs`), "9 of your 21 jobs", Undo for No.
**Tests:** `test-autopilot-page`, `test-autopilot-look`. From the master: `au`, `lo`.

## Lane 6: Account
**Files:** `plan-page.js`, `settings-page.js`, `answers-page.js`, `reply-address.*`, `account-api.js`, `glide-account.css`, `dash-plan.css`, `apply-setup.*`
**GAP parts:** 7, 8, 9, 10
**May call:** what `account.html` and `apply.js` hand over (contracts at the top of the three files). Money: `startPlanCheckout`, `openPortal`, `buyPack` and the bodies they send stay as they are.
**PLAN notes:**
- PRO WITH A 10-PACK: the month's 50 first, then the pack, then $1. Menu and Plan name both. Check the order against the server's code and say what you found; no test purchase.
- RUNNING LOW, the plan half: the badge always shows what is left, 5 or fewer: amber edge and a note. `#planTag` is painted here.
- WHERE COMPANIES REPLY, with own Gmail and "can be skipped": build it in `reply-address.js`. **It stays hidden until the mailbox is live.** Calls and states: `apply-runner/MAIL-CALLS.md` on the local branch app-mail-1230 (62850579, not on origin).
- Settings in five parts, each with an address (`#settings`, `#answers`, `#api` keep working). My answers row by row; "22/24" counts what `items()` counts.
**Tests:** `test-glide-account`, `test-dash-plan`, `test-apply-setup`, new `test-reply-address`. From the master: `lf`, `an`, `gm` and `ml` (reply address).

## Every PLAN note, once
| Note | Lane |
|---|---|
| Single filtered result | 3 |
| Dial-in numbers: the control and Change search | 3 |
| Dial-in numbers: Autopilot rules, a day's limit | 5 |
| Empty city | 3 |
| Bottom line of the job list | 2 |
| Newest 5 in Activity | 5 |
| Used up: tailoring off by itself, price on the button | 2 |
| Running low: badge and note | 6 |
| Pack order | 6 |
| Strip where nothing moves | 2 |
| Own tracker without Pro | 4 |
| Reply address card, hidden | 6 |
| Fireworks | 4 |
| Height glides: the helper | 1 |
| Cards move without startViewTransition | 4 |
| Answers on Autopilot, what goes on every application | 5 |
| Emailed code details | 4 |

**Join order:** 1, 6, 4, 5, 2, 3.

## Running the tests
`node scripts/test-dash-all.mjs --browser chromium --shard 0/24` to `23/24`, one part on each E2B machine. New in the list: nothing was taken out. Not in that list, run them beside it: `test-apply-final`, `test-apply-break`, `test-apply-sheet`, `test-private-words` and the server tests. The three apply tests need `APPLY_SERVER=.`, `npm i` in `apply-runner`, and esbuild, react, react-dom, react-select in `extension/tests`.
The master's tests are written for its own names (`#det`, `#c0`): carry over the ones of your lane under `scripts/`.
