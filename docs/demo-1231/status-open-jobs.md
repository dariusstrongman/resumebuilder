# open-jobs: a free account opens every job

Demo only. Nothing is live, no database was touched.

## What is different
- Jobs looks and works the same for free and Pro: list, pages, order, company, text, match. Free has no Apply; a job we can fill in ourselves shows a quiet "Apply for me, Pro".
- The filled button on every job is "Tailor my resume, $1". Without a resume it asks for the file, then opens Tailor with this job and that resume. A resume already made for this job is the one exception: there it is "Apply on their site", with "Tailor it again" as a switch.
- A resume that shows everything they ask for still reads "You can send it as it is." The $1 button stands there too.
- First search: "Near me and remote" is chosen and in sight. Saved searches stay as they are.
- Without a resume a job names up to 6 things it asks for, with "Add your resume" and the study line word for word.

## Jobs we can apply to (Pro)
Apply works on Greenhouse jobs only. In the real list that is about 3 in 100; in the demo it is 1 in 3, so it can be tried. Pro sees "We can apply" on the row and on the job, and "Only jobs we can apply to" over the list. Free sees neither. The rule stands in three places that must stay the same: greenhouse() in assets/apply.js, ours() in core.mjs, job_feed_ours in job_feed.sql.

## The quiet caps (free only, never shown until reached)
100 opened jobs, 30 different searches and 400 pages of the list a day. They are columns in job_feed_settings (opens_per_day, searches_per_day, pages_per_day): change one with a single update. A row has no link until its job was opened. The same job or search again costs nothing. Over a cap, one plain sentence.

## For launch, in this order
1. Database: run migrations/job_feed.sql (through server/job-feed/schema.mjs on our own server). It adds the three settings, job_feed_days.searches and pages, job_feed_look, job_feed_ours, a new job_feed_open and a new job_feed_pool (one more setting at its end, so the code before still works). It can run twice. Needs the OK for a database change.
2. Job server: core.mjs and worker.mjs together (worker.mjs lists which functions may be called). Then server/job-feed/live_check.mjs; its cap check is new and has only been read, not run.
3. Site: job-feed.js, job-search.js, plan-page.js, jobs-page.js, account.html, pricing.html, pro.html. Server first: the old page on the new server shows every job but no count; the new page on the old server would show 3.
4. "We apply for you on jobs marked so" on pricing.html and pro.html may go out only once applying is open to every Pro member. The Plan tab checks that by itself, the two pages do not.
5. The home page card and llms.txt still describe Pro as a tracker and saved resumes.

## To switch 3 a day back on
- After launch: put the earlier site and job server code back. The database can stay: job_feed_take, job_feed_today, job_feed_lately, job_feed_jobs_by_id and free_per_day = 3 are still there for it. Jobs opened that day stay open.
- The demo's own 3-a-day (ask before opening, locked rows) is commit ee55ddca: revert the commit "Jobs: a free account opens every job".

## Checks
node scripts/test-open-jobs.mjs, test-open-jobs-page.mjs, test-money.mjs, test-new-person.mjs, test-job-feed.mjs, test-job-types.mjs, test-applied-out.mjs. test-job-feed-page.mjs does not start in this branch (facts.mjs is missing), before this work too; its 3-a-day parts are taken out.
