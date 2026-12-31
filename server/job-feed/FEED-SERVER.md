# "Jobs for you" on our own server

The list of open jobs in the U.S. (about 1.2 million) and the search over it. The dashboard asks it; the rules are in `supabase/functions/_shared/job-feed/`, the same files the first version on Supabase used.

This repository is public. How the server is reached, set up, opened, closed and restored is written down outside of it. Never put an address, a user, a key's name or a way in into this file, a commit or an issue.

## What is here

| | |
|---|---|
| `server.mjs`, `worker.mjs`, `person.mjs`, `limits.mjs` | The door and the counting |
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
