# "Where?": where it stands (01-01)

**What a person sees now**
- Two fields side by side, on a phone too: State, then City. The same in the first search, in Change search and in Autopilot's rules.
- State: the 50 states and DC by name. "vi" finds Virginia, "VA" too. Puerto Rico is not in the open list, but "pue" or "PR" finds it, and so does a Puerto Rico ZIP code.
- City: only towns of that state, in our own list, the ones with the most open jobs first. Grey until there is a state. A 5-digit ZIP code always works and brings its state. "Arlington, VA" pasted or typed into City fills both.
- Another state: a city that is not in it goes, one that is there too stays.
- State without a city: the whole state is searched ("All of Virginia"). The miles are hidden then, and the list says "In Virginia".
- Filled in beforehand only from their saved search, the town in their account, or the address at the top of their saved resume. No location, no time zone.
- The place always stands with its state: "25 miles from Arlington, VA", "How far from Arlington, VA", "other jobs near Arlington, VA", "22201, VA".
- A slip is still read ("pheonix"), but never lands in another state.

**What is saved and sent** stays one text: "Arlington, VA", "22201, VA", or "Virginia" for a whole state ("New York State" and "Washington State", because New York and Washington are cities). Old saved searches work as they are.

**Where it is**
- assets/job-search.js: ATSJobSearch.where, the one control for all places. assets/autopilot-page.js only uses it.
- supabase/functions/_shared/job-feed: sources.mjs (wholeState, inState, townOf), core.mjs ("places" with a state, "save" answers with the place).
- migrations/job_feed.sql: column job_feed_places.open, functions job_feed_towns and job_feed_count_towns, and the whole state in job_feed_fit.
- scripts/demo_town_open.mjs: the real counts per town of 01-01, for the demo only.

**At launch, in this order**
1. The job server first: the SQL (server/job-feed/schema.mjs makes it for our own server), then the code. server/job-feed/load.mjs counts the towns after each load; run `select job_feed_count_towns();` once as the owner so the order is right before the next load.
2. The pages after that. A new page with an old server would read "Virginia" as the town Virginia in Minnesota.
3. Autopilot's own server is not in this repo. It hands the place on as text, so "Virginia" reaches the job server and works there, but look first whether it measures miles itself. Until that is checked, Autopilot could ask for a city.
4. Speed: the plain question for a whole state was measured on the full list, read only: cashier in Texas 14 ms, manager in all of California with remote 224 ms (one metro: 44 ms). Time the whole search once more after the SQL is in.

**Undo**: put the pages back first, then the server code. The column and the two functions may stay, nothing old reads them. A search saved as a whole state has to be picked again after an undo: the old server does not know it.

**Left as it is**
- The address of the company in the footer (Dallas, Texas), and the made-up resume of the demo.
- The application answers have a City and a State box of their own, so nothing is guessed there.
- The browser extension's "is this job also on the company's own site" still takes the largest town when a job ad gives a town without a state.

**Check**: node scripts/test-where.mjs (390 and 1440).
