# "Jobs for you" on our own server: what was proven, and what is left

December 30, 2026. Branch `cloud/feed-server-1230`. Nothing is live. The real server was not reached or touched.

**In short: the whole U.S. list loads and runs inside the limits we set, and a small service beside it hardly notices.** Everything below ran on a stand-in server: Ubuntu 24.04 with systemd, Docker and Caddy, 4 cores, 16 GB of memory, 30 GB of disk free. The people were invented, the jobs were the real free list. The stand-in has an Intel/AMD processor. Yours is ARM, so its times will differ.

## Go live, and back

As root on the server, from a checkout of this branch:

```
git clone --depth 1 -b cloud/feed-server-1230 https://github.com/dariusstrongman/resumebuilder /root/job-feed-src
bash /root/job-feed-src/server/job-feed/ctl.sh go
```

`go` looks first (disk, memory, Caddyfile, API), installs, loads the list, checks rights and speed with 100 invented people, and only then opens `api.atshack.com/job-feed`. It stops at the first thing that is wrong, and nothing is reachable until the last step. It can be started again and goes on where it was.

```
/opt/job-feed/ctl.sh undo      everything out: address, services, list, saved searches, files
/opt/job-feed/ctl.sh shut      only the address
/opt/job-feed/ctl.sh back      the list from the day before
/opt/job-feed/ctl.sh status    how it is
```

## Measured

@@MEASURED@@

## The rules, tested

@@RULES@@

## Easy jobs first

A job gets the mark `easy` when a person applies at an address of one of five systems: Greenhouse, Lever, Hireology, Dayforce, Paycor. The facts are from `ALL.md` and `switches.json` on `cloud/apply-all-1230`: switched on, no account, no email step, no check a person must solve, and at most two of three questions left to the person. The reason each other system is out is in `easy.mjs`.

- **82,687 jobs, 7.0 percent of the list**, have it.
- In the sorted list, an easy job that is a good match (at least half of what is asked for, right level) gets a push of a fifth. So it goes before equal and slightly better matches, and never before a clearly better one. A weak match gets no push.
- The page shows "Often few questions to apply".
- "Probably" is meant: those numbers come from rebuilt forms. None of the five has taken a real application from us. For Lever and Greenhouse, `ALL.md` does not rule out a hidden check.

Closed jobs drop out in two ways: a job that left the source's list is gone after the next refresh, and a job whose page says "closed" when somebody opens it disappears for everybody at once and stays away after a refresh.

## Faults found and fixed

@@FAULTS@@

## Not proven

@@NOTPROVEN@@

## Left to do on the server, in this order

@@STEPS@@

## Run the tests

```
node server/job-feed/test.mjs                                the rules of the server, 1 second
node scripts/test-job-feed.mjs                               search, free limit, easy first (needs: npm i --prefix .job-feed @electric-sql/pglite)
JOB_FEED_HOME=server node scripts/test-job-feed.mjs          the same with the server's own database rules
node server/job-feed/bad_days.mjs                            broken lists and kills, about a minute (needs Postgres, Python with duckdb and pytz)
/opt/job-feed/ctl.sh check 100                               on the server: rights, limits, 100 people at once
```
