# Where "Jobs for you" would live, and what it costs (12-30)

Nothing here is switched on.

**How it runs.** Once a day a GitHub Action (free for a public repository) reads the free job list, drops copies, and sends only what changed to one small Supabase function that can touch the job list and nothing else. A second function answers the tab. If a day's list is broken or under 60 percent of yesterday's, nothing changes and the run fails, which sends an email.

**Whole U.S., measured on this PC on December 30** (30 days, copies gone, a local Postgres; not measured on Supabase):

| | |
|---|---|
| Jobs | 1,153,295 |
| Size, with the posting kept for tailoring | 4.2 GB, indexes 83 MB of it |
| First load | 2 min 21 s, 7,975 calls. Over the internet it will be slower |
| Same list again the next day | 44 s, nothing sent |
| The undo | 0.1 s, nothing left behind |

| Invented people | 100 | 1,000 |
|---|---|---|
| First list of the day, half under / 95 of 100 under | 0.20 s / 0.62 s | 0.19 s / 0.62 s |
| The list again | 0.03 s / 0.40 s | 0.03 s / 0.40 s |
| One job | 0.003 s | 0.003 s |
| Their searches and scores | 7 MB | 64 MB |

People came one after the other, not all at once. Supabase's smallest server has less memory than this PC, so the first list can be slower there. That is the first thing to check after the switch.

Without the posting text, only the 40 or so kinds of work we recognize, the whole country would be about 0.27 GB [estimate].

| Home | Per month | Fits? |
|---|---|---|
| Supabase Free | $0 | **No.** 500 MB for the whole project, customers' data included. Even the small version would take about half of it |
| **Supabase Pro** (my pick) | **$25** | Yes for 30 days: 4.2 GB of the 8 GB of disk, and the smallest server is included. Above 8 GB: $0.125 a GB. If 1 GB of memory is too slow, the next server adds about $5 |
| The Oracle server already running | $0 | Has room, but it would become a public service with customers' searches on it. That needs its own security work first |

Prices from supabase.com/pricing, read December 30, 2026, before tax. On 12-10 Darius said to skip the $25 plan, so this is his call.

**To switch on:** Darius moves the plan to Pro. Then the main session runs `py scripts/job_feed/launch.py --go` (tables, places, both functions, the secret, the first load; the tab stays off), an outside check, and `--open`. The page switch `window.ATS_JOB_FEED = 1` in `account.html` is its own release. `--close` hides the tab again, `--undo` takes everything out.

## Could a smaller start fit the free plan? [measured on raw rows, sizes estimated]

- The 10 biggest cities hold about 12 percent of the jobs: roughly 150,000. Without the posting text that is about 80 MB, with it about 560 MB, so only without.
- Without kept text, Tailor needs the posting at the moment it is pressed. Our server could read about 2 of 3 employer pages in the link check; for the rest the person pastes it. And what the free database already holds has to be checked first.
