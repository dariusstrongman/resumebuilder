# Review of dash-feel-1230 (7f96479a) against origin/main (00d238da)

**SHIP `cloud/dash-feel-1230`. Do not ship `dash-feel-1230` as it was:** it could show one member's job title to the next member, lose words typed while a save was running, and lose a job after an Undo.

All data in the tests is invented. File and line numbers of the faults are those of the reviewed commit, 7f96479a.

## One thing you should know first

The repo's WebKit test driver did not block outside addresses (the Chromium one does). An extra check of mine pressed "Buy a 10-pack code" on a local copy of the pricing page in WebKit, and so probably sent **6 `buy_pack` requests to the live order server** (n8n.stromation.com) on Dec 30, between about 16:36 and 16:40 UTC. They had no email, no sign-in and `site_url` `http://127.0.0.1:...`. Nothing was paid. I did not see the answers, so I cannot say whether the server refused them or opened checkout sessions that nobody will pay. If you see unpaid $5 sessions from that time, they are mine. The driver is closed now (commit 4e57a95) and a test holds it closed.

The WebKit half of the dashboard test has had the same hole. It presses no buy button on those pages, but it did load outside scripts.

## The known flaw: Save alone in a third row on a phone

Already fixed in the reviewed commit (dfd06a7). Measured at 390 and 360, inside the dashboard and at `/dashboard/edit/`: two rows, 120 px high, Save, Word and PDF together on the first. Nothing changed here. The repo's own test holds it.

## Faults found and fixed (the frozen list)

| # | Fault | Where | Fixed in |
|---|---|---|---|
| 1 | **The "Back to ..." note did not say whose it was.** Signed out in another tab, or with an expired sign-in, the next member in that tab saw the last one's job title on Pricing, Help and the others, for up to 6 hours. From the editor of a job the button also said "your jobs" but led to Resumes. | `account.html:1160`, `assets/from-dash.js:10` | 87e9c13 |
| 2 | **Words typed while a save was running were called saved** and then lost on leaving. A save within 0.8 s of typing also left an old draft, which could come back later over newer words. | `assets/editor/editor.js:240, 353` | fff167d |
| 3 | **With unsaved words, pressing a tab and then "Keep editing"** left the wrong tab marked, closed the job behind the editor, and made "Back to (job)" lead to that tab. Going from one resume's editor to another's dropped the words without asking. | `assets/dash-view.js`, `route()` | f58e480 |
| 4 | **Sign-out left whole resumes on a shared computer:** the editor's drafts (`atshack_edit_draft_*`), and unsaved job notes and a half-pasted job in the tab. It also signed out first and asked about unsaved words after, when they could no longer be saved. | `assets/account-menu.js:43-62` | 9ad170e |
| 5 | **One resume open in two tabs:** the second save wrote over the first without a word. | `assets/editor/editor.js:351` | fcee62f |
| 6 | **Opening or reloading the editor's address when the account does not load** gave an empty page; the reason and the retry button were hidden. | `assets/account.css:363` | 92ca8b6 |
| 7 | **A job could be lost after Undo.** Undone while the line was down, then edited: "This job was deleted in another tab", and it was gone. Reading the list again dropped it too. | `assets/jobs.js`, `write()` and `reload()` | 0c51401 |
| 8 | **By keyboard,** Back from the editor lost the cursor when it was opened from a resume's window. | `assets/dash-view.js:18` | aac6dad |
| 9 | Test tools: two WebKit failures were the tests' own (the driver scrolls before it presses; the Builder's script policy forbids `eval`). Outside addresses were reachable in WebKit. | `scripts/dashboard_world.mjs` | 1a65b81, 4e57a95 |

Faults 2 (the typing part), 4 (the drafts) and 5 are older than this branch. They are fixed because the brief asked for them.

New words on the screen, one line only, for fault 5: "This resume was also changed in another tab. Your words are still here. Save again to keep yours." It follows the sentence the jobs list already uses.

Every new test for faults 1 to 8 was also run on the reviewed code in Chromium at 1440, and fails there.

## What was checked and found good

- **Signed-out visitors, 9 pages, 390 and 1440, branch against main (Chromium):** same picture and same requests; `from-dash.js` is never loaded. Two differences were looked into. Tailor at 1440 shows one of two pictures at random, on main as well. The Builder loaded its fonts at a different moment in some runs. First paint is within the noise of the measurement: on the Builder 76 ms against 72, on Tailor 88 against 88 (middle of 12 runs, 390).
- **Buying (Chromium):** the repo's press test, which includes the 10-pack, Pro and the $1 Builder download with a failing and a hanging server, has 0 wrong; 6 of its cases run again with the dashboard's bar at both widths, 0 wrong. The buying buttons on all 9 pages lead to the same place with and without the bar.
- **Own pictures looked at:** the editor on phone and desktop, the question about unsaved words at 360, 390 and 1440, Pricing, Builder and Tailor with the bar.

## Tests run on the fixed code

| Test | Chromium 390 / 1440 | WebKitGTK 390 / 1440 |
|---|---|---|
| test-dashboard | pass (268 / 265) | pass (268 / 265) |
| test-saved-resumes | pass | pass (282 checks in all four) |
| test-job-page | pass (564) | pass (564) |
| test-job-emails | pass (1310) | pass (1310) |
| test-job-match | pass | pass |
| press_check.py | pass (206 presses) | not run |

Also pass: test-editor-parse, test-edit-link, test-dates, test-old-safari, test-order-page, test-tailor-bugs, test-late-order.
The dashboard test ran twice in full on the final code, all pass; 60 jobs are on the screen after about 0.7 s on a slowed processor. The WebKit tests of the other suites have drivers of their own, which still can reach outside addresses; they run on demo pages without buying.

## Not tested

- **The press test in WebKit.** It needs Playwright's own WebKit, which is not on this machine. WebKit here is WebKitGTK, not Safari on an iPhone.
- A real purchase, real Stripe pages, a real sign-in, the real database. The mock follows the row rules but is not Supabase.
- A real screen reader. Names, roles and the cursor were checked, not the speech.
- test-job-feed, test-left-early and test-cover-email: they need packages this machine does not have. They fail the same way on the reviewed commit.

## Left as it is

- Signing out in one tab removes drafts of every resume in this browser, also of an editor left open in another tab. The words there stay on the screen, and Save works after signing in again as the same member.
- Two saves of one resume within the same fraction of a second can still cross: the check reads first and then writes. Closing that needs a rule on the server.
- `resumegoProStatus` (member id, plan, end date) and `atsDashShape` (sizes and counts) stay after sign-out, as on main. They hold no resume or job.
- Signed out while the editor's address is open, the sign-in page leads back to the dashboard, not to that resume.
- At 320 wide the editor's bar has three rows; the brief asked for 390 and 360.
