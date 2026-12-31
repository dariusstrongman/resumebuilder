# Dashboard speed and access (12-30)

## Run it
```
npm i --prefix .job-feed @electric-sql/pglite     # once
node scripts/dash-check.mjs                       # both browsers, about 2 minutes each
node scripts/dash-check.mjs --browser chromium --tabs plan,settings --fails --why
```
Invented accounts only. Each line is page, what, number, limit, pass or fail. `--why` names the elements behind a fail.
The slowed phone: 100 ms per answer on a shared 1.6 Mbit line (both browsers), and a 4 times slower processor at 390 (Chromium only).
The member measured is a returning one (the browser remembers that Jobs for you is on).
It takes about 100 to 120 s per browser, not the one minute asked for.

Not measured: WebKit (WebKitGTK here) has no main-thread blocking or reduced-motion check. Its layout shift is "blocks that jumped",
a rougher measure that reported 0 where Chromium saw shifts, so trust Chromium for shift.

## Before and after
Every number: `before-after.md`. Base run: `base.txt`. Mine: `after.txt`, with elements in `after-why.txt`.

| At 390 wide, base → now | feed | applications | one job | autopilot | resumes | plan | settings |
|---|---|---|---|---|---|---|---|
| Chromium: tab up (ms, limit 2500) | 3712 → 3187 | 2251 → 2260 | 3176 → 3038 | 3925 → 3326 | 2657 → 2378 | 2325 → 2211 | 2238 → 2298 |
| WebKit: tab up (ms) | 3279 → 2712 | 2159 → 2196 | 3131 → 3037 | 3727 → 3298 | 2546 → 2304 | 2200 → 2187 | 2140 → 2160 |
| KB until up (limit 400) | 464 → 378 | 334 → 336 | 462 → 419 | 465 → 364 | 373 → 298 | 343 → 298 | 341 → 340 |
| Requests until up (limit 50) | 72 → 61 | 47 → 50 | 68 → 62 | 76 → 66 | 60 → 49 | 51 → 47 | 51 → 51 |
| Files for other tabs first (0) | 8 → 0 | 1 → 0 | 4 → 0 | 10 → 0 | 10 → 0 | 6 → 0 | 0 → 0 |
| Layout shift on load (0.02) | 1.301 → 0.241 | 0 → 0 | 0.128 → 0 | 0 → 0 | 0.228 → 0.228 | 0 → 0 | 0 → 0 |
| Press to content, first (ms, 1000) | 319 → 488 | 16 → 18 | 75 → 96 | 274 → 273 | 181 → 189 | 18 → 32 | 22 → 23 |

| Failing lines, all widths | Chromium base | now | WebKit base | now |
|---|---|---|---|---|
| load until the tab is up (ms) | 4 | 3 | 4 | 3 |
| bytes until the tab is up (KB, gzip) | 3 | 1 | 3 | 1 |
| requests until the tab is up | 6 | 4 | 7 | 5 |
| files for other tabs asked before this one is up | 6 | 0 | 6 | 0 |
| layout shift on load | 9 | 6 | 0 | 0 |
| layout shift after tab change | 1 | 1 | 0 | 0 |
| tap targets under 44 px | 13 | 10 | 13 | 10 |
| heading problems | 1 | 1 | 1 | 1 |
| problems with text at 200% | 10 | 10 | 11 | 11 |
| things that still move with reduced motion | 21 | 0 | 0 | 0 |
| **total** | **74** | **36** | **45** | **31** |

Chromium, slowed phone, one run each. Timings move by some tens of ms between runs; press-to-reaction moved more.

## What changed (all under the pages, no page restyled)
- Code for tabs nobody opened now waits: apply, Jobs for you, job page, match, find jobs, API part. It is fetched when that tab is
  pressed, or once the open tab is up and the line is quiet for 1.5 s (8 s at most; not at all with data saver on).
  This moves bytes later, it does not remove them: a whole visit is still about 465 KB.
  Settings still loads apply and Jobs for you with it: "Change my search" leads into them, and code arriving late redrew over its form.
- The open tab's own files are asked for at once and side by side (`rel=preload`, members with the marks only).
- The footer no longer jumps while a tab fills (`min-height` on the page and on the feed).
- A press on "Jobs for you" paints the tab before the list is drawn.
- Reduced motion: nothing slides on the dashboard. Footer links have a finger-sized hit area; on phones the two footer rows are 10px further apart.
- Login, billing and apply calls are unchanged.

One cost: pressing "Jobs for you" within about 2 s of opening another tab now waits for its files (first press to content went from
about 320 to 490 ms; limit 1000).

Already fine on the base, so left alone: fonts (preloaded with `font-display:optional`, so no jump), and a tab opened before shows
at once (under 50 ms), with no old data shown as new.

## Tests
Chromium, mine against the base on this machine. The base already fails some checks; none of the failures are new.

| test | result, same names fail on the base unless all pass |
|---|---|
| test-dashboard | 52 failures on both (run again on the final code) |
| test-applications-page | 2 of 206 on both |
| test-job-feed-page | 440 of 444 on both |
| test-autopilot-page | 2 of 200 on both |
| test-apply-page | 2 of 383 on both |
| test-dash-plan | 535 of 547 on both |
| test-apply-setup, test-saved-resumes, test-job-page, tests/*.test.mjs | all pass |

The existing tests were **not** run in WebKit (only `dash-check` was).

## Merging
- `account.html` conflicts with `cloud/glide-jobs-1230` in two places (apply loader, feed loader). Keep this branch's lines
  (the `await when(...)` ones) and take their version strings.
- **Version strings:** the preload list near the top of `account.html` must carry the same `?v=` as the loaders. Jobs and autopilot
  change them (`job-feed`, `autopilot-page`, `glide.css`). If they differ, `dash-check` fails "files asked for twice".
- panel, autopilot, resumes and account merge without conflict (checked against their heads at 02:30 UTC 12-31).
- A branch `cloud/glide-jobs-2-1230` also exists. It was not on the list and was not checked.

## What each branch still has to fix
Run at 02:20 to 02:30 UTC 12-31: jobs 62d9714, panel ff9fe2a, autopilot 9fd88ae, resumes f2c853e, account 2022656.
Loading numbers on those branches are the base's and are left out here: this branch is what fixes them. Lines are as on that branch.

### jobs
- Feed jumps on load (0.63 total at 390; base 0.89). `div#feedView` moves 0.19 at all widths: the Autopilot row is put above it
  after the page is up (`account.html`, `document.getElementById('feedView').before(row)`). The "Find jobs like this" box
  (`account.html:203`) is drawn under an unfinished list and pushed down. Keep a place for both.
- Also 0.19 shift after pressing the tab at 390.
- `assets/job-feed.css:53`: `.jf .jf-did` is 40px high ("I have done this"), needs 44.
- `assets/find-jobs.js:92`: the box heading is an h3 straight under the h1; make it h2.

### panel
- Nothing found in 10 states at 1440, 1024 and 390 (Chromium, on its demo page): tap targets, contrast, names, headings, focus, 200% text,
  reduced motion, overflow.
- It is not wired into `account.html`, so load time and shift on the real dashboard are unmeasured. When wiring it, load
  `app-panel.js` and `.css` at the first card press or through `when(['jobs'])`, not with the page.

### autopilot
- Its own page: nothing found beyond the header items below.
- The row it puts above the feed causes a jump on Jobs for you (`assets/autopilot-page.js:498`, `account.html:1417`).
  Feed shift totals 1.31 at 390 on this branch against 0.89 on the base.
- Its new tab makes the header overflow further at 200% text (bar lane's header).

### resumes
- `assets/saved-resumes.css:27`: `.svr .svr-link` has no `min-width`; "PDF" is 27px, "Edit" 26px, "Word" 36px wide
  (made at `assets/saved-resumes.js:694` and `:696`). Needs 44.
- `assets/glide-resumes.css:64`: `.svr-row .svr-acts{flex-wrap:nowrap}` makes the page 148px too wide at 390 with 200% text
  (WebKit), 28px at 1440.

### account
- Nothing of its own found on Plan or Settings. What fails there is the shared header.

## Still failing on this branch, and whose it is
- **Bar lane (header, Applications board; not in the cloud):** at 390 "Plan" is 27px wide and "Account" 40px high; at 200% text the
  header is 210 to 440px too wide at 1024; "Open" is 41x33 (`autopilot-page.js`, `said()`); stage chips 42px (`assets/account.css:133`);
  job rows 43px in WebKit (`assets/account.css:145`).
- **Job page:** at 200% text some words in the email box and headings are reported cut off (`assets/job-emails.css:16-21`,
  `assets/job-page.css:12-13`); at 390 the "Closed" stage label runs 74px wide (`assets/job-page.css:31`). Check these by eye.
- **Jobs for you, Resumes:** the items listed under jobs and resumes above.
- **Load time on the slowed phone:** feed, job page and Autopilot are still 3.0 to 3.3 s against 2.5, with 61 to 67 requests
  against 50 (Settings has 51). What is left is the chain sign-in, account reads, then each feature's own reads, and about 30 separate files.
  Getting further needs bundling files or changing calls, neither done here.
