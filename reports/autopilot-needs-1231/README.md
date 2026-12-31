# Autopilot: distance, own resume, cover letter (12-31)

Branch `cloud/autopilot-needs-1231`, from `apply-ready-1231`. Autopilot is off for everybody and stays off. Only invented people, the repo's own sample forms and a made-up resume maker were used. No paid call, no real company. No page was changed, so there are no pictures.

**In short:** the three gaps are closed in the program. Autopilot still can't send a real application: nothing makes real resumes for it yet, and without one every job waits.

## What works, and its proof
| What | Proof |
|---|---|
| **Distance.** Every whole number from 1 to 250 is taken, anything else is refused by name, old saved values stay valid. The rule itself is the commit from `autopilot-miles-1230` | `autopilot-needs` part `miles` |
| **A resume for each job.** Ordered once, waited for while other jobs go on, used only when it is finished and person, job and order number are right. Otherwise the job stays in the queue with a sentence that says why | parts `own`, `waiting`, `wrong` |
| **The stored resume is never sent in its place** | parts `own`, `wrong` |
| **Limits.** Never two orders for one job, never more than 3 a day | parts `limits`, `double` |
| **Halfway.** Killed at 8 moments, two servers at once, 9 ways to stop at 4 moments, somebody else's resume | parts `killed`, `double`, `stop`, `wrong` |
| **Cover letter.** The form is looked at first. A place for a file gets the file, a field gets the text, no place gets none. Read from what the sample company received | `autopilot-letter` part `sent` |
| **The look at the form** fills in nothing, posts nothing, and ends at a bot check, a code page or a refusal | `autopilot-letter` parts `look`, `no` |

The maker is one small file with two calls: `apply-runner/src/autopilot-maker.mjs`. All steps: `apply-runner/AUTOPILOT-CALLS.md`.

## Tests on the final code
| Set | Good | Bad |
|---|---|---|
| new: `autopilot-needs` / `autopilot-letter` | 152 / 25 | 0 |
| `autopilot` / `-break` / `-break-line` / `-web` | 312 / 346 / 292 / 16 | 0 |
| `autopilot-practice`, every part / `-break-forms`, in real browsers | 74 / 21 | 0 |
| the line: `steps`, `crash`, `data`, `closed-door`, four parts of `apply-sends` | 26 / 20 / 19 / 31 / 18 | 0 |
| account delete `test_apply.mjs` | all passed | 0 |

`run.sh` as a whole was not run (rule of PLAN.md). Changes to older tests: miles 5 and 7 are now right, not wrong; the test servers have a made-up maker; in `real line` the look at the form is a stand-in, and "every other trace gone" now also removes the order.

## Also found and fixed
- A company page that opened a second window by itself ended the whole apply program. Now that window gets nothing and the rest goes on (`autopilot-letter` part `window`).
- "Delete everything" and the account delete script know the new table of orders.

## What does not work yet
1. **No real resume maker is connected.** It has to give back finished files under our order number.
2. **Over 100 miles finds only jobs up to 100.** The job search knows 10, 25, 50 and 100. Autopilot asks for the next wider one and measures itself, so 37 is exact, but 250 brings nothing from beyond 100. To change: `server/job-feed/inside.mjs:32`, `supabase/functions/_shared/job-feed/core.mjs:23`, and the limit of 5 to 200 in `migrations/job_feed.sql:47`. That is the job server and its live database, so I left it.
3. **The look opens the company's page once more per job.** It sees the first page of a form only, which is enough for Greenhouse, the one system that is on.
4. If the server dies in the middle of an order, nobody knows if it arrived. That job is never ordered again and goes to the person after a week.
5. A resume changed after the job is already in the line: that one job still goes out with the one from before. Known since 12-30.

## Gates that are in the way (not loosened)
- **The permission says "my approved profile, documents and answers".** A resume and a letter made for one job have not been seen by the person before they go out. The words are unchanged.
- **3 orders a day.** A job that stops at a question has used one, so fewer than 3 may be sent.

## For the owner to decide
1. Does today's permission cover a resume and letter nobody looked at? If not: new words, and everybody agrees again.
2. Should a job that stops at a question use up one of the 3 resumes? Today it does, the cheaper way.
3. Should the job search go beyond 100 miles, or the page stop at 100?

## The one command
    cd apply-runner && node --no-warnings test/autopilot-needs.test.mjs
