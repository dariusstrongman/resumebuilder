## cloud/glide-jobs-1230: FIX, 7

**Run by me:** page test 652 of 652 in Chromium at 390 and 1440 (the base has 4 failures). The changed old tests were compared line by line: same checks with new names, one of them stricter (no "apply" for people who can't). The check for a lone dot went away together with the dots.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Untrue button.** "Tailor and apply" only opens `/tailor/`. Nothing is applied for. Its report admits it, the page does not | `assets/job-feed.js`, `actions()`, `tailor = button(... can ? 'Tailor and apply' ...)` | Pro with apply on, first job, press the amber button: you land on `/tailor/` | Until it is one step: "Tailor my resume" for everybody |
| 2 | **It pushes the $1 where there is nothing to gain.** With a 100% match it says "you have all of them" and still shows the amber "Tailor it for $1". The plan (7:30 PM, case 2) wants "Your resume already fits this job" and a quiet "Tailor it anyway" | `assets/job-feed.js`, `fits()` and `actions()` | No plan, any of the three free jobs | When `m.total && m.have.length === m.total`: that text, main button to the posting or Apply, tailoring second |
| 3 | **A slow job turns into another job.** Opened by its address, no answer in 6 seconds: the address changes to `#feed` and the first job of the list stands there, without a word. I asked for job 1005 and saw "Store Manager" | `assets/job-feed.js`, `bring()` and `lostJob()` | Hold the `job` call for 7.5 seconds, open `#feed/<id>` for a job on a later page | In `lostJob` without a reason, say "This job did not load. Try again." and keep the address |
| 4 | Small. "I have done this" is 40px high, 44 is the rule (found by the speed branch, measured again by me) | `assets/job-feed.css:53`, `.jf .jf-did` | Any job with something missing | `min-height:44px` |

Not built here, because the plan got them later: circle of real steps, "About this job", the button by the title, Pro only. `cloud/glide-jobs-2-1230` builds on this branch and is not part of this review. It takes over faults 1 and 2, so check them there.

**Look:** closest to the picked look of all pages: tiles, rings, facts, yellow box. It falls short in: the ring caption ("Strong match") wraps in two lines on a phone; the list rows have five lines where the look has three; one yellow button is far below the title on a phone with a long job title (about 700px down).
