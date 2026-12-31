# One screen with all questions, on the join (branch cloud/apply-join-sheet-1230)

Made from the finished `cloud/apply-join-1230`, with `origin/apply-sheet-1230` (6d63465b) merged in. Nothing is merged elsewhere or installed. Only invented forms and servers on the test machine were used. What the join itself fixed stands in this file on `cloud/apply-join-1230`; all of it is in here too.

## What changed against apply-sheet-1230
- Conflicts were only in `account.html` (version marks: both sides kept) and `scripts/test-apply-page.mjs` (the one screen's steps, with the join's wait on a visible bar).
- From the join: a second click on Send does nothing (`assets/apply.js:504`), and without a line after Send the page no longer says that nothing is sent (`assets/apply.js:92`, `:102`). Undo opens the job again (`assets/job-feed.js:112`, `:367`, `:385`).
- `progress()` and the one screen are as they came.
- New: `scripts/test-apply-sheet.mjs`, the one screen against the real apply server. `scripts/job_feed/apply_first.mjs` now also says what the company got and when.

## The one screen with the real server (apply-line-1230, 7838f1a9)
Counted at the invented company, not on the page. In every case each job got there once at most. What the page says about "not sent" is written down with the time and compared with what the company had.

| Case | How it ended |
|---|---|
| One job, five open questions, Send clicked twice | sent once, one call, their own words arrived, in My jobs with the copy |
| Five at once, finished one by one | five sent, each once |
| Undo at once, Undo while it is filled in, then apply again | only the third press went out |
| Stop while it is filled in; Stop right after Send | stopped both times, nothing had gone out |
| Stop when the company already has it | "Stop came after Send", then "Sent to" |
| Reload after Apply, on the screen, after Send | answers kept, sent once |
| Offline at Apply, while answering and at Send | says it was not sent, does not go by itself later, then once |
| The answer to Send lost and the line down | claims nothing, then "Sent to", once |
| Two tabs, both press Send (Chromium only) | sent once |

## Test totals, Chromium and WebKitGTK, 1440 and 390, on the final code
| Test | Checks | Failed |
|---|---|---|
| test-apply-page | 990 | 0 |
| test-apply-page, real apply server | 296 | 0 |
| test-apply-sheet, real apply server | 256 | 0 |
| test-apply-setup | 440 | 0 |
| test-dashboard | 1674 | 0 |
| test-dash-plan | 730 | 0 |
| better-wording (no browser) | 497 | 0 |

test-dashboard in WebKit at 1440 stopped once with "fetch failed", because two runs shared one browser driver. Alone it passes, 413 of 413; that is the number counted above. test-job-feed-page ran on the join only: `assets/job-feed.js` is the same file.

    APPLY_SERVER=<checkout of apply-line-1230, built for tests> NODE_PATH=<where playwright is> node scripts/test-apply-sheet.mjs

## Pictures
Looked at, 1440 and 390: `*-1-sheet.jpg` as it opens, `*-2-open.jpg` after Send with open answers (1440 and 390), `*-3-filled.jpg` ready to send, and `390-the-line-drops-during-Send-1-no-line.jpg`. Nothing overlaps or is cut off. The name on them is the test server's invented person.

## Open
- The real server does not send `group`, `input`, `number` or `picks` with a question yet. So with it the questions stand without the headings "About you" and so on, and a number is a plain text field. With the stand-in all of it works.
- Two tabs could not be tested in WebKitGTK, which runs one window per driver. WebKit was not Safari on a real phone.
- The open points of the join apply here too: the older job server in the branch, and a Send that arrives more than 20 seconds late.
