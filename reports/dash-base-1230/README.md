# One clean dashboard to build on (12-30)

Branch `cloud/dash-base-1230`. Not live, no pull request, no other branch touched. The look did not change and nothing of the new master design is built.
**What the new look needs, part by part, and how to share the work:** `GAP.md` in this folder.

See it: `sh scripts/dashboard_all.sh`, then http://127.0.0.1:4800 (five invented people). Nothing is sent, bought or asked of a real server.

## What is joined
| Branch | Newest commit in it | Brings |
|---|---|---|
| cloud/dash-polish-1230 (holds cloud/dash-all-1230) | b9ae1feb | Movement, circle, bars, calmer board, five people |
| cloud/dash-resumes-1230 | 951ef698 | Resumes shelf, numbers inside the tabs, new order of a job |
| main | 93a4d361 | Several kinds of work in one search, the new match number, job server code, deleting an account |

Both dashboard branches moved on during the work. Their new commits were taken in as they came; after the final test run only reports and test lines.

## Conflicts and how they were solved
| File | Both sides wanted | Now |
|---|---|---|
| `assets/job-feed.js`, a job | polish: soft entrance, old job fades. resumes: About this job right after the facts, Save at the end | The new order, coming in the polish way. The Save part keeps its focus when the box above it changes |
| `assets/job-feed.js`, the list | main: tags, "Kind of work" buttons, "All kinds", "No saved resume shows this work yet". Ours: other buttons, words and movement | Everything from main, in our buttons and words. The search still says it in one sentence |
| `account.html`, loading apply and Jobs | main: the old way to load. Ours: one list of versions, files come when needed | Ours. **`who: user.id` is kept** in the call to our apply server |
| `account.html`, `dash-bar.css`, numbers in the tabs | polish: hanging over the tab. resumes: inside the tab | Inside the tab (the newer decision in PLAN.md). A changed number still changes softly |
| `scripts/dashboard_world.mjs` | Two ways to give each person their own PDF | Both: a given one first, else made from the resume's words |
| `scripts/test-*.mjs` | Same lines changed twice | Both checks |
| File versions | `1230pol`, `1230res`, `1230all` | One: `1230base`, also for `dash.css`, `account.css` and the editor page |

## Faults found by joining, fixed
1. **"Experience: Not listed" for a posting that asks for 2 years.** Main's server counts years in its number and no longer sends them as a line. The page now reads them from the posting's own words, and says nothing when it does not have the words.
2. **"Store Manager at Northgate, Dallas, TX" as the start of About this job.** Main's server now puts that line, with the town, in front of the posting. It is skipped.
3. **"Back to Autopilot" could lead to Jobs** when the page was still loading. It was in both branches before.
4. **Safari before 16.4** could not read `better-wording.js` (a lookbehind), so nobody there was offered better words. Rewritten, same results. This test had failed for some days.

## Files
Every file `account.html` and its scripts name exists. Nothing is loaded twice or in two versions: checked in the page source and in the browser, going through all nine addresses (44 files).

## Tests
`node scripts/test-dash-all.mjs`: every page test of the dashboard in pieces, side by side.

| | 1440 | 390 | 1024 |
|---|---|---|---|
| Chromium, final code, everything | 5,028 of 5,028 | 4,925 of 4,925 | 3,114 of 3,114 |
| WebKit, everything, one join earlier | 4,988 of 4,988 | 4,877 of 4,877 | 3,072 of 3,073 |
| WebKit, final code: jobs, premium, dashboard, joined, board | 1,700 of 1,701 | 1,723 of 1,723 | 1,701 of 1,701 |

The last join changed `job-feed.js` and three lines of `account.html` (a refresh keeps the list on the screen). WebKit was run again only for what that touches.

The two misses in WebKit were in the tests:
- 1024, dashboard: a place was measured while the board still moved. A newer commit of dash-polish mends it, and it passes in the last run.
- 1440, "can be pressed again" after a refresh: it counted the picture of the old job, which fades for 0.2 seconds and must not be pressed. The test leaves it out now; the page was fine in 16 of 16 looks. Passes since, see the last commit.

One odd result in Chromium at 390 came once and not again in 11 runs: "five in the background" handed one of five jobs over twice. Both had the same number, and the server refuses a second one with the same number, so nothing would go out twice.

Other tests, all pass: job-feed 274, match-number 365, inside 141, job-types 84, applied-out 96, order-page 347, `tests/*.test.mjs` 33, job-match, cleanup-letter, cover-email, edit-link, editor-parse, grade-fix, grade-who, grader-fixes, grader-relay, late-order, left-early, so-attrib, tailor-bugs, old-safari.
- `test-late-pdf`: 498 of 500. The two need Playwright's own WebKit, which is not on this machine. Same on main.
- `server/job-feed/test.mjs`: passes, with the packages `pg` and `pg-copy-streams` installed (they are not in the repo).
- `test-dates` needs `TZ=America/Chicago` in front, then it passes. Same on main.

**Old tests that had to change, and why**
| Test | Why |
|---|---|
| Invented job lists (`job_feed/looks.mjs`, `apply_world.mjs`, `dash_people.mjs`) | Main's server puts the best match first, by a new number. The tests press "the first job" and expect a certain one. There the newest now stands first, as before. The real order is still tested in `test-job-feed`, `test-match-number` and the first part of `test-job-feed-page` |
| Jobs page: 21 jobs instead of 17, "88%" instead of "5 of 8 matched" | Main's server finds more jobs and sends the number |
| Jobs page: 200 jobs | A page of the list is 30 now, it was 60. The test presses "Show more" |
| Jobs page: about does not move | It measured the place in the middle of the entrance. Now without the movement |
| Jobs page: facts that are not there | Its posting did name years. Now it does not |
| Apply page: 84 miles | The server sends `miles` now, not only `far` |
| Dashboard: one button on each card | Sent and Interview have none since the premium pass (point 5) |
| Premium: ring and bars | "2 years" is no longer one of the things counted: 4 and 6 of 7, before 5 and 7 of 8. The ring is compared with the number the server sent |
| Apply page: leaving and coming back | On a phone the bar goes when this job is the only one running. The test pressed it in the moment before. It presses the job's own button now |
| Autopilot look: the tabs did not move | Its returning member had no remembered numbers. A real one has |

New checks: years from the posting (5 cases), the server's first line is not taken for the posting.

## Open
1. **The master is not approved.** `GAP.md` starts with five things to decide. It follows the master of 12-31, 12:39 AM; the master is still being changed.
2. **"License" no longer shows in a job.** Main's server does not send it. Once `about` comes from the server, "Experience" goes as well. The server should send both as facts.
3. **Search filters** are ready on origin/search-filters-1230, not installed and not in here. That branch has another `scripts/test-about.mjs` with the same name as ours.
4. WebKit here is WebKitGTK, not Safari on an iPhone. It cannot be asked for reduced motion or data saver, so those run in Chromium only.
5. Nothing was tried against a real server.
6. `assets/app-panel.js` is tested but no page loads it, as before.
