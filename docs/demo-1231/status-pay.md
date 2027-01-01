# Pay estimates (branch demo/pay): PAY IN DEMO

Where a job lists no pay, the list says "$54k to $75k, estimate" and the job says "Our estimate, from similar jobs near Dallas" (or in Texas, or across the US, adjusted for Texas). Plum, never the color of a listed pay. A listed pay always wins.

**How:** `supabase/functions/_shared/job-feed/pay_guess.mjs`. Groups of kind of work (title words, then family), level and area (45 miles around a large city, state, US). Middle half of the listed pay. At least 10 listings from 5 companies, high no more than 1.5 times low, wrong units thrown out. Half hourly, half yearly under one name: no estimate.

**Test (12-31, 48,599 jobs, at most 3 a company, whole companies hidden):** 79 percent of the real pay is in or within 10 percent of our range, 52 percent inside it. An estimate exists for about 40 percent of the jobs without pay. Jobs paid in the other unit than their kind: 56 percent. Large company hiring systems (Ashby, Lever): 63 to 65 percent. Many large employers never list pay, so nobody can test those.
Switched off by the daily self test: software engineer, IT support, electrician, store manager, office manager, construction manager, cyber security and a few more. "Teacher" has none.

**Never the company's pay:** it is its own field (`est`); `pay_min`, `pay_max` and `pay_unit` stay empty. The lowest pay filter, the order, the match, Tailor, Apply, Autopilot and the emails do not read it. A job without listed pay is never hidden by our estimate, and is still hidden when a person asked for listed pay only.

**Units:** the estimate uses the unit of the listed jobs of the same kind in that search (3 or more), else the usual unit of that work. Listed pay itself is mixed: 16 percent of the listed jobs with a known kind use the less usual unit. Idea, not built: add "about $46k a year" in small type to those.

**Check:** `node scripts/test-pay-guess.mjs`. The demo reads `scripts/job_feed/pay_sample.json` (ranges only).

## Launch, not done
1. Merge to main, then install the job server files the usual way (`server/job-feed/ctl.sh install`) and restart its service.
2. Make the table once as the load user: `node server/job-feed/pay.mjs`. After that the daily refresh makes it (`refresh.mjs`); under 70 percent in its own test, it shows no estimates that day.
3. Publish the site files (`account.html`, `assets/job-feed.*`, `assets/job-search.*`).
Undo: `drop table job_feed_pay`. The pages say "Pay not listed" again within 10 minutes.
