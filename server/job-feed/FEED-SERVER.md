# "Jobs for you" on our own server

The list of open jobs in the U.S. (about 1.2 million) and the search over it. The dashboard asks it; the rules are in `supabase/functions/_shared/job-feed/`, the same files the first version on Supabase used.

This repository is public. How the server is reached, set up, opened, closed and restored is written down outside of it. Never put an address, a user, a key's name or a way in into this file, a commit or an issue.

## What is here

| | |
|---|---|
| `server.mjs`, `crew.mjs`, `worker.mjs`, `person.mjs`, `limits.mjs` | The door and the counting |
| `inside.mjs` | The search our own Autopilot asks. Off unless it is switched on |
| `schema.mjs` | The database rules, made from `migrations/job_feed.sql` |
| `refresh.mjs`, `load.mjs`, `guard.mjs`, `health.mjs` | The new list every night. A bad or short list is not taken; people keep the one from before |
| `refit.mjs`, `refit_apply.sql`, `refit_back.sql` | Reads the hard requirements of the running list again after a change in `hard.mjs`, and takes it back |

## Rules that hold

- Only signed-in people get an answer, and only about their own rows. Free members see 3 jobs a day.
- The text of a resume is used for one answer. It is not stored and not logged. Logs hold a code and a time, never a person.
- A new list is swapped in one step. Until then, and when anything fails, the list from before stays.
- New code must read the list and the database functions of the code before it, and the other way round: that is the way back. Never run an older `job_feed.sql` over newer functions.

## Tests

```
npm i --prefix .job-feed @electric-sql/pglite                once
node server/job-feed/test.mjs                                the rules of the server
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
- `count` answers `total`, `types: [{title, count}]`, `hides` (how many each filter leaves out) and `back` (how many of those would come back without it), and saves nothing. One at a time for each person, out of the same 120 a minute: a page waits about 300 ms after the last move. The number is the one the list then shows, with a resume or without: both read the resume and the applications fresh and take `not`.
- Two counts at once for the whole server, eight more wait up to a second. Everyone else gets 503 `busy` with `Retry-After: 1`: the page keeps "counting" and asks again a second later, it never shows an old number as the new one. The same answer comes when the database runs out of time. `COUNTS_AT_ONCE` changes the two.
- A date filter leaves out jobs without a date. A title without a level counts as "not listed" for entry only.
- The search looks further by itself only when the job itself is rare, never because of pay or a filter. So more pay never shows more jobs, and `back` is exactly what comes back.
- With a lowest pay, jobs that list it stand before those that do not, inside the chosen distance (`np`, `job_feed_pool_of`).
- `count` with `best: true` adds `jobs` (the first three of the list this search would show; a free member: only today's free jobs), `also` (titles from the resume) and `nopay`. `checking` instead of `jobs`: ask again.
- `list` takes `sort: "near"` (Pro): the closest first, remote ones last. The answer says `sorts`, `knows` and `also`. `job` says `years` and `license` in the posting's words, '' when it does not say (`facts.mjs`).
- A search without a city is taken: only its remote jobs count. "Near me" without a city is counted (0) and not saved.
- Checked by `node scripts/test-one-result.mjs`, also with `JOB_FEED_HOME=server`. The program of main runs on these database functions, so `undo` works.
- `keep.sh keep|undo|redo filters` is the way back, `install-filters.sh` the order of the install. The install goes back by itself when a step fails or the API or the job service does not answer afterwards, and can be run again. Undo puts the older program back before it touches the database. `bash server/job-feed/test-keep.sh` tries all of it on a folder of its own.
- Run the install with no time limit on it. If it is cut off without a last word, run the undo (it can be repeated), then the install again.
- After an undo, never deploy from a checkout without the search filters: its database step fails ("cannot change return type of existing function") and leaves that program without a start.
