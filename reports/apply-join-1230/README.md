# The join: background run + job type tags (branch cloud/apply-join-1230)

Started from `origin/apply-bg-tags-1230` (67445960), which joins 46f5e077 and eae67037. Nothing is merged or installed. Only invented forms and servers on the test machine were used.

## What was wrong and is fixed
The join itself broke nothing: the few tests that failed at first also fail on both sides alone (they need the newer job server, see below). These faults were there before the join or came up with the real server. Each has a test that fails on the old code.

| Fault | Fix | Test in `scripts/test-apply-page.mjs` |
|---|---|---|
| After Undo the person stood on the next job, without "Apply for me". It happened when Undo came before the list was asked again, or when the job server keeps the job in the list | `assets/job-feed.js:367`: where the page moved them is known at once | "undo opens the job again, a slow list" and ", it stays in the list" |
| The same on a phone, when it was the only job | `assets/job-feed.js:112` and `:385` | ", the only one" |
| The same when the list had the job back already and was not asked again | `assets/job-feed.js:385` | ", the list has it back already" |
| Two clicks on Send made two calls. The company still got it once, our server refused the second | `assets/apply.js:431` | "Send, clicked twice" |
| Without a line after Send the page said "Nothing is sent without you" while the application was on its way | `assets/apply.js:92` and `:102` | "no line after Send" |

`account.html`: only the version marks of `apply.js` and `job-feed.js`.

Tests only: `WEBKIT_LANE` lets several WebKit runs go side by side, the arrow keys work in WebKit, one real server case can be run by name, "undo and stop one" no longer reads the words of a hidden bar (it failed about 1 time in 10), and `scripts/job_feed/apply_first.mjs` keeps the job's own number from the list.

## Test totals, Chromium and WebKitGTK, 1440 and 390, on the final code
| Test | Checks | Failed |
|---|---|---|
| test-apply-page | 870 | 0 |
| test-apply-page, real apply server (apply-line-1230, 7838f1a9) | 296 | 0 |
| test-job-feed-page, with the job server of job-types-1230 (51278c4) | 1338 | 0 |
| test-apply-setup | 440 | 0 |
| test-dashboard | 1674 | 0 |
| test-dash-plan | 730 | 0 |

Run once, before the last three fixes, which do not touch those pages: test-job-page and test-saved-resumes, no failures. Without a browser: test-job-feed 92, safe-next, file-names, edit-link, dates (needs `TZ=America/Chicago`), all good.

In the final side by side run test-dashboard in WebKit at 1440 stopped with "fetch failed", because two runs shared one browser driver. Alone it passes, 413 of 413; that is the number counted above.

## Open
- **The job server in this branch is older than the tags page.** With it, test-job-feed-page fails in "kinds of work", "pro" and "tailor", exactly as eae67037 does alone. The 1338 checks above ran in a scratch copy with job-types-1230 merged in. That merge is not in this branch.
- WebKit was WebKitGTK, not Safari on a real phone.
- The apply server branch lists open points of its own: `reports/apply-line-1230/HANDOVER.md` there.
- Not tested: a Send that gets lost and arrives at our server more than 20 seconds later. The page would say "It was not sent. Press Send again" by then. It would still go once, because the server refuses the second.
