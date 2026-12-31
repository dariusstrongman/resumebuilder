# The signed-in dashboard, put together

The page is `account.html`. Pictures here are of invented people and companies, made by `node scripts/test-dashboard.mjs --shots DIR`.

| File | What it does |
|---|---|
| `assets/jobs.js` | The one list of jobs: reads, writes, stages, the way a pasted posting is read. The switch `WHO_CAN_USE_JOBS` is at its top. |
| `assets/jobs-page.js` | Draws the Jobs tab and opens one job (`#job/<id>`). |
| `job-page.js`, `job-match.js`, `job-emails.js`, `find-jobs.js`, `saved-resumes.js` | The pieces, loaded after the list is on the screen. |
| `proposed.sql` | Columns the page uses by itself once they are there. Not run. |

## A tailored resume and its job

Pressing "Tailor my resume" on a job notes the job and the time in this browser and carries the posting and the latest resume to the Tailor page.
On the next visit a new saved resume is linked when its company matches the job. When that is not certain the page asks, under Today. It never guesses.

What is missing for a certain link, all on the server's side or in checkout, so nothing was changed there:

1. The order does not carry the job's id. `buildTailorBody` in `assets/tailor-flow.js` and the checkout session would need a `job_id`.
2. The server does not answer with the id of the `resumes` row it saved, and does not write `applications.resume_id` itself.
3. A $1 order is sent by email and is not saved in `resumes`, also for a signed-in person. With the tracker open to everyone, those resumes cannot come back to their job until they are saved.
4. The note is kept in one browser for 14 days. An order started on a phone and looked at on a computer is not linked; it can be chosen under Edit details.
5. A posting that is pasted on the Tailor page itself is not kept with the job.

A pasted link is not opened: a page cannot read another site. Title and company come from the link's own words when it has them.
