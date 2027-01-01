# Pay estimates (branch demo/pay): PAY IN DEMO

Where a job lists no pay, the list says "$54k to $75k, estimate" and the job says "Our estimate, from similar jobs near Dallas" (or in Texas, or across the US and federal wage data, adjusted for Dallas). Plum, never the color of a listed pay. A listed pay always wins.

**Listed pay first.** Many postings say the pay only in their text. `pay_text.mjs` reads it where it is certain (35 percent of the postings without a pay field) and it becomes listed pay. It agrees with the company's own pay field 97 times in 100. Bonuses, differentials, budgets and amounts that contradict each other are left alone.

**How:** `pay_guess.mjs`, in steps. At least 10 listings from 5 companies each, a company's repeats counted once, wrong units thrown out.
0. The same company's own listings of the same title and level elsewhere, moved half the way to this place ("from this company's other listings for this job").
1. Narrow: the middle half of much the same jobs, high about 1.5 times low at most.
2. Wide: about 2 times at most; the same words first, then the field of work at that level.
3. Widest: the same words, the field, then the job's noun, up to about 3 times, in clean numbers ("$70k to $180k").
Nothing when the daily self test on hidden companies says even that misses too often, or the title names no work.

**Places:** every pay is moved to the US level, compared, and moved back. The place index is federal (387 metro areas, and the rest of each state) corrected by our own listings. Level II and III, nights, part time, as needed and travel move the pay a little (1 to 9 percent), as learned from the listings. Union says nothing measurable.

**Federal wage data:** U.S. Bureau of Labor Statistics, Occupational Employment and Wage Statistics, May 2025, bls.gov/oes. Public domain; BLS asks to be named as the source, so the job page says "from similar jobs across the US and federal wage data, adjusted for Dallas". Today's listed pay is 1.007 times the May 2025 middle pay of the same work and place, so no yearly percent is added; our own listings set the level every day. The federal pay of each occupation was tested as a blend and lost to our own listings, so only the place index is used. The repository holds only that small table (`server/job-feed/wages.json`).
New release, each spring: download the metro, state and national files from bls.gov/oes/tables.htm, run `python scripts/job_feed/wages_table.py FOLDER YEAR server/job-feed/wages.json`, run the check below, install.

**Test (1-1, 43,775 jobs, at most 4 a company, whole companies hidden from the method):** real pay in or within 10 percent of the range, and jobs without pay that get an estimate.

| | fits before | fits now | covered now |
|---|---|---|---|
| all | 76.0 | 78.2 | 95.5 |
| large metro | 76.3 | 77.6 | 95.8 |
| middle metro | 76.9 | 79.4 | 95.5 |
| small city | 76.3 | 78.6 | 95.4 |
| rural | 75.7 | 81.8 | 96.1 |
| remote | 69.2 | 73.8 | 91.5 |

Covered before: 83 to 85. Step 1: 77.7. Step 2: 78.4. Step 3 alone: 79.2, typically 2.35 times from low to high.
Lowest states, before and now: LA 64.2, 68.2. WV 64.8, 68.7. DC 70.7, 71.3. RI 76.1, 73.2 (97 jobs). WY 70.8, 73.4. GA 74.8, 74.8. TX 71.2, 75.0. NC 73.7, 75.4. MT 72.0, 75.5. HI 71.8, 75.8.

**Data centers:** their jobs pay about a fifth more than the same words elsewhere, so the range is moved by that and made 2.25 times wide, both learned each day. 169 hidden jobs of 98 companies: 80 percent fit (63 without the move). The move was always learned without the hidden companies, but the idea came from looking at these same misses, so expect a little less. Without 20 data center companies listing pay, it says "Pay not listed".

**Sales:** the listings mix base pay and pay with commission, and mostly do not say which. Nothing is taken out; a wide sales estimate adds "It may include commission".

**Never the company's pay:** it is its own field (`est`); `pay_min`, `pay_max` and `pay_unit` stay empty. The lowest pay filter, the order, the match, Tailor, Apply, Autopilot and the emails do not read it. A job without listed pay is never hidden by our estimate, and is still hidden when a person asked for listed pay only.

**Units:** the estimate uses the unit of the listed jobs of the same kind in that search (3 or more), else the usual unit of that work. Listed pay itself is mixed: 16 percent of the listed jobs with a known kind use the less usual unit. It stays as the company wrote it.

**Check:** `node scripts/test-pay-guess.mjs`. The demo reads `scripts/job_feed/pay_sample.json` (ranges only, without the company step).

## Launch, not done
1. Merge to main, then install the job server files the usual way (`server/job-feed/ctl.sh install`) and restart its service.
2. Pay written in a posting's text shows after the next load of that posting.
3. Make the table once as the load user: `node server/job-feed/pay.mjs`. After that the daily refresh makes it (`refresh.mjs`); under 70 percent in its own test, it shows no estimates that day.
4. Publish the site files (`account.html`, `assets/job-feed.*`, `assets/job-search.*`).
Undo: `drop table job_feed_pay`. The pages say "Pay not listed" again within 10 minutes.
