# "Jobs for you" on our own server

The list of open jobs in the U.S. (about 1.2 million) and the search over it. The dashboard asks it; the rules are in `supabase/functions/_shared/job-feed/`, the same files the first version on Supabase used.

This repository is public. How the server is reached, set up, opened, closed and restored is written down outside of it. Never put an address, a user, a key's name or a way in into this file, a commit or an issue.

## What is here

| | |
|---|---|
| `server.mjs`, `worker.mjs`, `person.mjs`, `limits.mjs` | The door and the counting |
| `inside.mjs` | The search our own Autopilot asks. Off unless it is switched on |
| `link_door.mjs`, `link_thread.mjs`, `links.mjs`, `away.mjs` | A pasted job link becomes the posting, for Add a job and the tailor. `away.mjs` holds every safety rule of a request to a page a stranger named |
| `schema.mjs` | The database rules, made from `migrations/job_feed.sql` |
| `refresh.mjs`, `load.mjs`, `guard.mjs`, `health.mjs` | The new list every night. A bad or short list is not taken; people keep the one from before |
| `refit.mjs`, `refit_apply.sql`, `refit_back.sql` | Reads the hard requirements of the running list again after a change in `hard.mjs`, and takes it back |

## Rules that hold

- Only signed-in people get an answer, and only about their own rows. Free members see 3 jobs a day. The one exception is `read_link`: it holds nothing about anybody, and a visitor may ask it 4 times a minute and 20 times a day.
- The text of a resume is used for one answer. It is not stored and not logged. Logs hold a code and a time, never a person.
- A new list is swapped in one step. Until then, and when anything fails, the list from before stays.
- New code must read the list and the database functions of the code before it, and the other way round: that is the way back. Never run an older `job_feed.sql` over newer functions.

## Tests

```
npm i --prefix .job-feed @electric-sql/pglite                once
node server/job-feed/test.mjs                                the rules of the server
node server/job-feed/test-links.mjs                          the job link reader, without the internet
node server/job-feed/test-links-door.mjs                     its door, and the list asked by address
node scripts/test-read-link.mjs                              the pages that take a link, in Chromium and WebKit
node scripts/test-job-feed.mjs                               search and free limit; with JOB_FEED_HOME=server the server's own database rules
node scripts/test-applied-out.mjs                            jobs applied to leave the list; one order over all pages
node scripts/test-job-types.mjs                              several kinds of work in one search
node scripts/test-inside.mjs                                 Autopilot's search
node scripts/test-match-number.mjs                           the match number
node scripts/test-job-feed-page.mjs                          the page, in Chromium and WebKit
```

## Search filters (branch search-filters-1230, not live)
`save` and `count` take, beside title(s), place, miles (any whole number from 1 to 250), remote and pay (up to 9,999,999): `hours` [full, part], `shift` [day, evening, night, weekend], `level` [entry, lead, manager, director], `days` 1, 3 or 7, `never` (up to 30 companies or title words, 60 letters each), `keep_no_pay` (true). All optional; what is wrong is refused by its name.
- `list` sends them back in `prefs.filters`; a job card has `unlisted: ["hours", "shift", "level"]` where the posting leaves out what was asked. Such jobs stay, under those that say it, within the same block (same area and typed title first).
- `count` answers `total`, `types: [{title, count}]`, `hides` (how many each filter leaves out) and `back` (how many of those would come back without it), and saves nothing. One at a time for each person, out of the same 120 a minute: a page waits about 300 ms after the last move.
- A date filter leaves out jobs without a date. A title without a level counts as "not listed" for entry only.
- `keep.sh keep|undo|redo filters` is the way back, `install-filters.sh` the order of the install.

## Job links (branch link-reader-1231, not live)
`{action: 'read_link', link}` gives `{ok: true, job: {title, company, place, pay, text, closed, cut}}` or `{ok: false, why}`. What the posting does not say is `''`.
- Order: our own list by address (only when the list has its `hash (url)` index), then the public posting address of Greenhouse, Lever, SmartRecruiters, Workday, Workable, Recruitee or BambooHR, then the page itself when robots.txt allows it and it holds schema.org JobPosting (Ashby and most others).
- LinkedIn, Indeed, Glassdoor and ZipRecruiter are never asked. A site that says no gets no second request.
- The text goes into the person's box and from there to the tailor as the posting they pasted: one way, one guard. Never put it anywhere else in an order.
- Install: 1. on the server `sudo bash /opt/job-feed/keep.sh keep links`; 2. the usual deploy; 3. `echo "create index concurrently if not exists job_feed_jobs_url on job_feed_jobs using hash (url);" | sudo bash /opt/job-feed/ctl.sh sql feed` (new lists make their own); 4. ask one link; 5. `ON = true` in `assets/read-link.js`, a new version behind its name in the four pages, publish.
- Way back: `ON = false` and publish; `sudo bash /opt/job-feed/keep.sh undo links`. The index may stay: the older program does not look at it.
