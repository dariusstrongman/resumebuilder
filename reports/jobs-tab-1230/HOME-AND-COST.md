# Where "Jobs for you" would live, and what it costs (12-30)

Nothing here is switched on.

**How it runs.** Once a day a GitHub Action (free for a public repository) reads the free job list, drops copies, and sends only what changed to one small Supabase function that can touch the job list and nothing else. A second function answers the tab. If a day's list is broken or under 60 percent of yesterday's, nothing changes and the run fails, which sends an email.

**Size, measured on Texas (139,523 jobs, posted in 60 days or undated, copies gone):**

| | Per job | Texas | Whole U.S. [estimate from the row counts] |
|---|---|---|---|
| With the posting kept for tailoring | 3.7 KB | 522 MB | 30 days: about 1.15 million jobs, 4.3 GB. 60 days: about 1.75 million, 6.5 GB |
| Without the posting, only the 40 or so kinds of work we recognize | 0.5 KB | 20 MB | about 0.27 GB |

**Speed, on this PC:** a search 0.02 to 0.06 s with Texas loaded. Not measured on Supabase, and not with the whole country loaded.

| Home | Per month | Fits? |
|---|---|---|
| Supabase Free | $0 | **No.** 500 MB for the whole project, customers' data included. Even the small version would take about half of it |
| **Supabase Pro** (my pick) | **$25** | Yes for 30 days: 8 GB of disk and the smallest server are included. Above 8 GB: $0.125 a GB. If 1 GB of memory is too slow, the next server adds about $5 |
| The Oracle server already running | $0 | Has room, but it would become a public service with customers' searches on it. That needs its own security work first |

Prices from supabase.com/pricing, read December 30, 2026, before tax. On 12-10 Darius said to skip the $25 plan, so this is his call.

**To switch on, in order** (each step has its undo in the file it names): the plan, `migrations/job_feed.sql`, `supabase/seed/us_places.csv` into `job_feed_places`, `node scripts/job_feed_engine.mjs`, both functions, the load secret, a first load, an outside check, `window.ATS_JOB_FEED = 1` in the head of `account.html`, and last `job_feed_settings.enabled = true`.

## Could a smaller start fit the free plan? [measured on raw rows, sizes estimated]

- The 10 biggest cities hold about 12 percent of the jobs: roughly 150,000. Without the posting text that is about 80 MB, with it about 560 MB, so only without.
- Without kept text, Tailor needs the posting at the moment it is pressed. Our server could read about 2 of 3 employer pages in the link check; for the rest the person pastes it. And what the free database already holds has to be checked first.
