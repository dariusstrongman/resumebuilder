# Pay estimates (branch demo/pay): PAY IN DEMO

Where a job lists no pay, the list says "$54k to $75k, estimate" and the job says "Our estimate, from similar jobs near Dallas" (or in Texas, or across the US, adjusted for Texas). Plum, never the color of a listed pay. A listed pay always wins.

**How:** `supabase/functions/_shared/job-feed/pay_guess.mjs`, in steps. Groups of kind of work, level and area (45 miles around a large city, state, US), at least 10 listings from 5 companies, wrong units thrown out.
1. Narrow: the middle half of much the same jobs, high no more than 1.5 times low.
2. Wide: the narrowest range that holds most of the group, high no more than about 2 times low. The same words first, then the field of work at the same level ("from purchasing jobs in Texas").
3. Nothing, when the daily self test on hidden companies says the real pay misses the wide range more than 1 time in 3.

**Test (12-31, 48,599 jobs, at most 3 a company, whole companies hidden):** real pay in or within 10 percent of the range: step 1 79 percent, step 2 76, together 78. Jobs without pay that get an estimate: 41 percent in step 1, 45 in step 2, together about 85.
At step 2: electrician 87 percent, office manager 79, store manager 78, software engineer 78, purchasing 76, teacher 73 (80 at step 1), IT support 73. Jobs paid in the other unit than their kind: 66. A field alone, without the job's own noun: 71.
School teachers and day care teachers are two kinds of work: the school pays about twice as much.
A data center title only uses other data center jobs. Its standard technicians get the wide range (6 of 8 hidden ones fit, so thin); senior technicians, engineers, construction and managers there stay "Pay not listed". Of the data center jobs without pay, 4 percent get an estimate.
Nothing for: titles that name no work ("Team lead", "Ambassador"), rare work, mixed levels (many directors, partners, scientists, sales on commission).

**Never the company's pay:** it is its own field (`est`); `pay_min`, `pay_max` and `pay_unit` stay empty. The lowest pay filter, the order, the match, Tailor, Apply, Autopilot and the emails do not read it. A job without listed pay is never hidden by our estimate, and is still hidden when a person asked for listed pay only.

**Units:** the estimate uses the unit of the listed jobs of the same kind in that search (3 or more), else the usual unit of that work. Listed pay itself is mixed: 16 percent of the listed jobs with a known kind use the less usual unit. It stays as the company wrote it.

**Check:** `node scripts/test-pay-guess.mjs`. The demo reads `scripts/job_feed/pay_sample.json` (ranges only).

## Launch, not done
1. Merge to main, then install the job server files the usual way (`server/job-feed/ctl.sh install`) and restart its service.
2. Make the table once as the load user: `node server/job-feed/pay.mjs`. After that the daily refresh makes it (`refresh.mjs`); under 70 percent in its own test, it shows no estimates that day.
3. Publish the site files (`account.html`, `assets/job-feed.*`, `assets/job-search.*`).
Undo: `drop table job_feed_pay`. The pages say "Pay not listed" again within 10 minutes.
