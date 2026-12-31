# Applications board, part 2 (12-30)

Branch `cloud/applications-2-1230`, started from `applications-1230` (d0c7e936, with its HANDOVER.md). Not live, not merged. Invented people, jobs and companies only.

## See it
    npm i --prefix .job-feed @electric-sql/pglite && node scripts/applications_preview.mjs 4620

Then open http://127.0.0.1:4620/ and pick 0, 1, 3, 4, 20, 60 or 300 applications. It runs on local test servers and sends nothing.

## What changed
**Board**
- Needs you, Applying, Sent and Interview are always there, so nothing shifts when a job moves. An empty one says so.
- Saved jobs are not in the picked mock. They stand as a row under the four columns (on a phone as a fifth button), only when there are any, so Apply and Tailor stay one press away.
- Newest 3 a column, 2 on a phone, the rest as "N more". Needs you is never stacked. As in the mock, a single card left over is shown instead of "1 more".
- An open stack scrolls inside its column. By keyboard the focus goes to the first card that was under it; Escape or "Stack them again" closes it and the focus is back on the stack. A search opens the columns and leaves the stacks as they were.
- Open stacks and an open Past survive a reload in the same tab. Signing out clears that.
- A job that was just changed stands first in its new column. In the handover version it could vanish into the stack.
- An interview today or tomorrow, then offers, come first under Interview, so neither hides in a stack.

**Past**
- Closed drawer at the bottom, says why: "3 said no, 22 went quiet, 5 closed". An old "No reply" now counts as went quiet.
- A change by the person moves a quiet job up again. For one that said no, "They want to talk", "They made an offer" or "Move it back to Sent" does. Nothing is deleted.
- If removing a job failed, its line in Past says so and offers Try again.

**Top of every tab (look 3, "Bold top")**
- One dark band behind bar and title, same height on every tab, drawn by the page itself, so there is no light flash. White sliding pill, light titles, at least 4.5 to 1.
- The real numbers (sent, interviews) from 1181px wide. Zero is left out, offers are not counted as interviews.
- The plan left of the picture: "PRO 46 left", "7 resumes left" or "Get 10 for $5", and "Pro is paused" after a failed payment. Empty until the plan is known, and when it could not be loaded.
- Other pages: put the title in `.page-h` or `.jf-head`, never draw a band. On Jobs the line about Autopilot now stands under the title. The parts of Settings are cards.

**Faults found on the way and fixed**
- The line at the bottom of the screen ("Stopped", "Undo") covered Send in the side panel on a computer. It now stands beside the panel.
- With the editor's address and an account that does not load, the page was empty. It says why again.

## Tests, last run of each part
| Test | Chromium | WebKit (WebKitGTK) |
|---|---|---|
| `test-applications-page.mjs`, 0 to 300 jobs and a slow server | 1440: 366 of 366, 1024: 366 of 366, 390: 380 of 380 | every part passes at 1440, 1024 and 390 |
| `test-applications-stacks.mjs` (new): stacks, reload, keyboard, names, Past, offline, slow, long titles, band, plan | 90 of 90 at each width | 1440: 82 of 82, 390: 82 of 82, 1024: 57 of 57 (without its parts `every` and `line`) |
| `test-dashboard.mjs`, moved to the board | 1440: 420 of 420, 390: 422 of 422 | 410 of 412 and 418 of 420; the 4 misses were a click during the slide, corrected in the test, and that part then passed |
| `test-apply-page.mjs`, moved to the board | 1440: 167 of 167, 390: 168 of 168 | only the five moved parts, all pass |
| `test-dash-plan.mjs` | 2 misses, see below | not run |
| `test-job-feed-page.mjs` | 440 of 444, see below | not run |

WebKit is WebKitGTK here, not Safari on a Mac or iPhone. It cannot ask for reduced motion or measure layout jumps, so these two were checked in Chromium only.

    node scripts/test-applications-stacks.mjs [--browser webkit --lane 1] [--width 390] [--only stacks]
    node scripts/test-applications-page.mjs [--browser webkit --lane 2] [--width 390] [--only "60 applications"]

## Open
1. **New mail does not move a job up by itself.** No mail data is stored with a job, so there is nothing to react to. What works: a code the company emailed stands under Needs you, and the person can say "They want to talk". The note in the drawer says exactly that. When mail is stored later, a new `updated_at` lifts a quiet job; one that said no also needs its status changed.
2. Resumes moves a little while loading (0.19 on a phone, 0.06 at 1440): the last resume comes in above the list. It was so before this branch and belongs to the resumes lane (`test-dash-plan`, 1 miss at each width).
3. `test-job-feed-page`: "why it fits" and "tailor" miss at both widths. The same two missed at the start of this branch. Not looked into, they belong to the jobs lane.
4. `feel-walk.mjs` and `remove-walk.mjs` only measure and judge nothing. They still look for the old list.
5. An interview without news for 30 days stays under Interview. The plan only says "30 days without an answer", and that is read as "after sending".

## Pictures
`1440-*.jpg` and `390-*.jpg`: 1 board, 2 open stack, 3 Past, 4 a job from Past, 5 one application, 6 none, 7 saved jobs, 8 saved jobs open.
