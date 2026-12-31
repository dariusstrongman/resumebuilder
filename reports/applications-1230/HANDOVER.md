# Applications page, handover (12-30, 7:35 PM). Not live, not merged

## Where things are
- `assets/apps-board.js` draws the board, `assets/jobs-page.js` decides which card stands where, holds the side panel (`#jobs/<id>`) and the Past drawer. `assets/apps-board.css` is their look.
- `assets/dash-bar.css`, the header and tab script in `account.html`, `assets/account-menu.js`: top bar, sliding tint, account picture and menu.
- `assets/apply.js`: `cards()` gives the board what the apply server has in hand. `#apply/<id>` and `#autopilot/do/<id>` stand at the side over the board from 861px, and take the whole screen below that.
- The branch also holds the Autopilot page and the background Apply branch (merged in, neither is live).

## Done
- Columns by state, one button per card, number on the tab, panel, letter tiles, cards that slide, reduced motion, search from 10 jobs, phone buttons with counts.
- Tabs Jobs, Applications, Autopilot (only when the server offers it), Resumes. Plan and Settings under the picture; `#plan`, `#settings`, `#api`, `#feed`, `#jobs`, `#job/<id>` still work.
- Moved: last resume to Resumes; job sites to Jobs (or the end of Applications without that tab); Add a job is a button; Getting started stands under the empty page.
- Stacks (3 per column, 2 below 861px, Needs you never) and Past (said no or otherwise closed, or 30 days without an answer or a change).
- The board without stacks passed in Chromium at 1440, 1024 and 390 and WebKit at 390; the 7 WebKit fails at 1440 and 1024 were measured while the panel was still sliding in. The first-visit jump is gone.

## Last run, with stacks and Past: 6 or 7 of about 255 checks fail in every engine and width
1. "the stack says how many": the test also reads the tile letters. Read `.bd__pile > span:last-child`.
2. "Past says why" with 20 jobs: the page says "3 closed", the test wants "said no". Look at how old statuses (rejected, ghosted, withdrawn) get their reason in `assets/jobs.js` and in the test data, then decide which side is wrong. Not looked into yet.
3. "the panel is closed and the card moved" with 60 jobs: REAL fault. The card just moved lands inside the stack of its new column, so the person does not see it. A card changed just now should stand on top (`touched` is on every job).
4. "past-panel, nothing wider than the screen", WebKit 1440 only, once: probably measured while the panel slid in. Check it.

## Left
- The four points above, then look at pictures of the stack, open stack, Past and the panel (nobody has looked at these yet).
- New mail does not move a job up yet: there is no mail data on a job. Only a change does (`touched`), so the note in the drawer says exactly that.
- Older tests still expect the old list: `scripts/test-dashboard.mjs`, `test-job-feed-page.mjs`, `test-apply-page.mjs`, `feel-walk.mjs`, `remove-walk.mjs`. None of them has been touched yet. Rows, chips, `#todayPart`, `#applyTop`, `#tabPlan`, `#tabSettings` are gone; the new selectors are in `scripts/test-applications-page.mjs`.
- `rows()` in `assets/apply.js` is still used by the Autopilot page; the part for `o.list` there is no longer used.
- Autopilot's sending and handoff have only run on made-up data.

## Run the tests
    npm i --no-save playwright && npx playwright install --with-deps chromium webkit
    npm i --prefix .job-feed @electric-sql/pglite
    node scripts/test-applications-page.mjs --browser chromium --width 1440 --shots shots

`--browser` chromium or webkit, `--width` 1440, 1024 or 390; `--shots` needs an existing folder.
To click through: `node scripts/applications_preview.mjs 4620` (0, 3, 20 and 60 jobs, all invented).
