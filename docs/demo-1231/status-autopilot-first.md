# Autopilot first (demo/autopilot-first, 01-01)
Demo only. Live Autopilot stays off for everyone; nothing here turns it on.

## What to look at
Press "New person", search, add a resume, then "See it as Pro": Autopilot opens with the rules filled in. Two answers, one tick, Start. Three made-up jobs go out in under a minute, each with its own tailored resume; Applications fills in by itself; one waits with a question.

## What changed
- One text for Autopilot (`window.ATSAuto` in account.html) on Jobs, Plan, Applications and in the window; pricing.html and pro.html carry the same words.
- The number comes from the job server: `can_apply` is counted after each load (`job_feed_loaded`) and handed out as `can_all`. The demo sets it to the real list's "over 30,000" (`CAN_APPLY` in scripts/demo_autopilot.mjs), because its own list is small. pricing.html and pro.html cannot ask the server, so the number is typed there.
- For Pro, best match: the jobs we can apply to stand first inside each step of the search (`p_first` in `job_feed_pool`).
- Autopilot's page has a short setup when the server says `easy`, and says "We tailor your resume to each job" only when the server says `tailors`. Only the demo's stand-in says either today.

## Before this can go live
1. Autopilot on the real server sends one resume as it is. It must tailor one for each job first, or the sentence "tailors your resume" is not true. Same for starting on what the resume says (`easy`).
2. 3 a day is about 90 a month, Pro has 50 tailored resumes. Somebody has to decide what happens at 50.
3. The words stand on pricing.html and pro.html without a switch. They must not go live before Autopilot is open to members.
4. Order: migrations/job_feed.sql, then the job server, one load (it counts the number), then the pages.

## Back
Revert the merge. `can_apply` and `p_first` are harmless when nobody reads them.

## Still old
The home page, help.html and llms.txt describe Pro without Autopilot.
