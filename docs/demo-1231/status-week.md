# week: the same person after a week

To see it: `node scripts/demo_all.mjs 4800`, then press **A week later** in the demo strip. New person, See it as free and See it as Pro go on working from there. Everything is made up.

## What stands there
- Applications: 2 need an answer (two quick questions for a form, a company that asked something), 1 is being sent and lands under Sent by itself after about half a minute, 5 sent (1 a week old, to follow up), 1 interview in a few days, 2 saved, and in Past 1 no and 1 job that closed.
- Resumes: their own, and 7 made for these same jobs. Past jobs, dates and numbers are the same in all of them; only the order and the words follow the posting.
- Jobs: their search with match numbers, without the job that closed. My answers: 22 of 25 filled in. Plan: Pro since 5 days, 46 of 50 left.

## Changed on the site's own pages
- "They asked a question" now stands under Needs you until the person presses I answered (with Undo). Before, it stood unnoticed under Sent, and the line was listed among the answers we sent.
- A job that closed before they applied says so, is not asked "Did they write back?", and no longer counts as an application on Plan.
- The day of an interview names the weekday: Mon, Jan 4.
- Without Pro, somebody who had jobs reads "Your 13 jobs are still saved here. Pro shows them again." Before, the page looked as if they had never applied.
- Phone: a message at the bottom goes away by itself (a tap could keep it there for good), and the green Sent mark is a mark again, not a bar.

## Checked
- `node scripts/test-demo-week.mjs` walks it at 1440 and 390: all pass. It answers the questions, sends, undoes, opens every page, and goes to free and back to a new person.
- scripts/dashboard_world.mjs: three application tests could not start since the demo was joined (`w.page is not a function`); they run again.
- test-dash-plan: 630 of 630. test-dashboard: all but one, "stored text is never written as HTML". It trips over an innerHTML for an icon in assets/jobs-page.js that came with another lane; no stored text is in it.
- Failing before this lane and after it, the same ones: applications-page (also stops at 300 applications, its browser closes), -stacks, -master. own-resume fails two steps (sign out; delete, then Tailor) on demo/all too. app-panel needs a page that is not in this repository, and webkit is not installed here, so Safari was not checked.
- Run again after the last join: the week walk (46 of 46), dashboard, -stacks (3 of 273 fail: a small jump on a phone when Resumes comes in, no longer the 6 on a computer) and -master (5 of 256, as before). Not run again then: applications-page and dash-plan.

## For the owner
- Without Pro the list of applications is closed, also for jobs a free person adds. That is the switch at the top of assets/jobs.js, left as it was.
- After applying without a tailored resume, the job's full page still offers "Tailor my resume for this job" as its yellow button. Worth a second look.

LANE COMPLETE
