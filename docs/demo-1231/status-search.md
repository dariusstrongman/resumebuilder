# search: where it stands

**What a person sees now**
- Nothing fits: "The closest jobs", and one plain sentence that says what was let go: farther away, remote, not remote, or paying less. No other job sites.
- No such job anywhere ("astronaut"): "We have no jobs for "astronaut" today. These are other jobs near Dallas." Different kinds of work, not 20 of one kind, and no longer called "Similar job".
- A pay that no job lists: "None of these jobs lists its pay."
- Titles to tap stand behind "Or look for:". They are near titles of the same work (zookeeper: veterinary assistant, animal care), never a shop or a town.
- Slips are read: nurce, electrition, zokeeper. So is what people call a job: cop, bouncer, lunch lady, garbage man, babysitter, uber. The page says how it was read.
- Real jobs are not taken for slips any more: farmer was read as framer, beekeeper as bookkeeper, bouncer as counter.
- A town with a slip is found: "Dalas, TX", "pheonix az", "Terlinga, TX". A town we do not know is still refused, not guessed.

**The demo's jobs** (scripts/demo_jobs.mjs)
- They carry real titles. Before, "nurce" got jobs called "Lead Nurce", and "work from home" got "Work From Home Assistant".
- How many there are fits the place: hundreds of store managers around Dallas, a handful of cashier jobs in Chugwater, WY. Zoos and tattoo shops are only in some cities.
- The site's own search finds them, so the demo shows what the real search does.

**Checks**
- node scripts/test-real-searches.mjs --show : 49 searches, 298 of 298.
- node scripts/test-closest.mjs : 51 of 51. test-job-feed: 274. test-job-types: 84. test-free-day-page: 105.
- By hand in the browser at 1440 and 390: a search with slips, a title tapped, refresh.
- test-job-feed-page.mjs does not start on demo/all: it needs job-feed/facts.mjs, which is only on another branch. With that one helper put in for the run, 7 checks fail at 1440 and 8 at 390, and the same ones fail without the changes of this lane. They wait for old words or for a server that is not here.

**For the owner**
- Nothing is live. Before it works on the site, the job server needs the new search files and the changed job_feed_fit in migrations/job_feed.sql.
- The list of towns had San Francisco 32 miles out in the sea, so 25 miles around it missed the city. Fixed in supabase/seed/us_places.csv; the live list may have the same mistake.

**Still weak**
- "Part time" and "evening" are not used to choose jobs; the page does not say so.
- "Exact match" also counts other names for the same work (Store Associate for cashier).

LANE COMPLETE
