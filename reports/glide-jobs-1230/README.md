# Jobs page in the picked look (12-30)

See it, on your own computer, with invented people and jobs:

    sh scripts/jobs-preview.sh

Then open http://127.0.0.1:4390/ and pick a person: Pro who can apply, Pro with apply switched off, no plan, ten-pack.

## What changed
- **List**: letter tile, title, company, place, pay, day, match ring. Best match, Newest, All / Near you / Remote, paging, the kept search and every older state are still there. "Change or clear" is now "Change search"; clearing is inside it.
- **Job page**: Pay, Hours, Shift, Experience, Distance, Posted. License shows only when they ask for one. A fact the posting leaves out says "Not listed" in grey. A fact the server does not send at all is not mentioned.
- **Tailoring offer**: the numbers come from the plan, pack and price the dashboard already reads. When the plan did not load, nothing is said about cost.
- **Skills**: "You have", "They also ask for" and "I have done this".
- **Moves**: a press shows at once, the next job comes in softly, waiting places have the size of the real thing. On a phone the job opens over the list, "All jobs" stays in sight and leads back to the same spot.
- **Extra**: a job opens by its address even when it is on a later page of the list. That is what brings people back from Tailor to the right job.
- In `account.html` only the lines that load this page: one new line (`offer`) and three file versions.

## Please know
1. **Tailor and apply in one go does not exist in the code yet.** The button goes to Tailor with the job and the resume, and the bar there leads back to this job. Once the finished resume is with the job, the main button is "Apply with my tailored resume".
2. **"Tailor and apply" shows only where we can really apply**: the person has apply, and our server can fill in that company's form. Elsewhere it says "Tailor my resume". Today a ten-pack person can't apply from here (applying needs the job list, which is Pro only), so they see "Uses 1 of your 7 left." with "Tailor my resume".
3. **"I have done this" is kept in this browser only**, under the person's own account, and is removed after sign-out. The job server has no place for it yet. It goes to nobody, does not change the match number and is not on any resume.
4. The small picture of the resume beside the job is gone, as in the picked look. The choice of resume is still there.

## Tests
`node scripts/test-job-feed-page.mjs` (add `--browser`, `--width`, `--part page|look`, `--lane 1` to run pieces side by side)

| | 390 | 1440 |
|---|---|---|
| Chromium | 329 of 329 | 323 of 323 |
| WebKit (WebKitGTK) | 329 of 329 | 323 of 323 |

1,304 of 1,304. Before this change, two checks per run failed on this branch, because the server copy in this repo sends fewer facts than the live one; the test now adds those facts.

- `test-apply-page` (Chromium, 390 and 1440): it follows the new buttons. All parts pass except "undo during the hand-over", which fails the same way without this change. The parts that need the real apply server were not run.
- `test-apply-setup`: 440 of 440, Chromium and WebKit. `test-old-safari`: passes.
- `test-dashboard` (Chromium): 26 checks at 1440 and 25 at 390 already failed on this branch. The list of failures is exactly the same after this change.

## Open
- Checked with the server copy in this repo, not with the live job server. Its own rules for "near / remote" and for leaving out applied jobs are not in this copy, so those were tested with a stand-in.
- Someone has to decide where "I have done this" should live on the server.
- On a phone, a long Shift text can push the two facts under it down by one line when it arrives.
- The tab still says "Jobs for you". That is the bar lane's.

## Pictures
Each name at 1440 and 390, made by `node scripts/jobs_pictures.mjs FOLDER`: pro-list, pro-job, pack-job, no-plan-job, free-limit, long-title, not-listed, i-have-done-this, answer-kept, saved, waiting, loading, one-job, many-jobs, no-jobs, offline, signed-out, search, new-search, all-near-remote, no-resume.
