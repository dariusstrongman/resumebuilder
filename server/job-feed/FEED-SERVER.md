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

`ctl.sh go --closed` does the same without the last step: no address, no daily run, switch off. While it works it asks the API's page every 15 seconds and stops itself when that is slow or wrong three times in a row. `ctl.sh timer on` starts the daily run.

### Only the last code back (near / remote filter, 12-30)

Order when it goes live: the tables and functions first, then the service restarts, as `ctl.sh setup` does. Before that, keep the running code: `cp -a /opt/job-feed/app /opt/job-feed/undo-where`.

Back: put only the code back and leave the functions. The code from before calls `job_feed_pool` with three values and gets what it always got (tested).

```
mv /opt/job-feed/app /opt/job-feed/app.where && mv /opt/job-feed/undo-where /opt/job-feed/app && systemctl restart job-feed
```

Do not run the old `job_feed.sql` over the new functions: it stops, because `job_feed_fit` returns one column less there, or leaves two `job_feed_pool` side by side. If the old file must run again, as it also does in every `setup` from the old code, first drop both and run it in the same go:

```sql
begin;
drop function public.job_feed_pool(uuid, int, int, text, boolean);
drop function public.job_feed_fit(uuid);
\i migrations/job_feed.sql   -- the old one
commit;
```

## Who gets it

Chosen accounts only, until `JOB_FEED_FOR=everyone` is put in `/etc/job-feed/service.env` (then `systemctl restart job-feed`). An account is chosen when Supabase says `app_metadata.job_feed` is `true`. Only the service key can write that part of an account, so nobody can choose themselves. Everybody else gets the same answer as when the switch is off. A change counts within a minute.

```sql
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}') || '{"job_feed": true}' where email = '...';      -- take it back: raw_app_meta_data - 'job_feed'
```

## Measured

**The list** (whole U.S., 30 days, source file of December 30, 14:30 UTC)

| | First load | The next refresh |
|---|---|---|
| Jobs that are live after it | **1,178,632** of 1,618,290 rows read | 1,177,780 |
| Everything | **48 min 45 s** | 20 min 25 s |
| of that: reading over the internet | 4 min 17 s | 1 s, the source files were the same. On a day with new files, add up to 4 minutes, plus reading the new postings |
| of that: trimming | 42 min 2 s | 17 min 48 s |
| of that: loading and swapping | 2 min 26 s | 2 min 36 s |
| Searches had to wait at the swap | 15 ms | 541 ms |
| Most disk used while it runs | 5.8 GB of the list's 20 GB | **11.2 GB** |
| Disk used afterwards | 5.8 GB | 11.2 GB, because the list from the day before is kept |
| Least memory free, of 16 GB | 11.1 GB (15.0 when idle) | 9.6 GB |

The jobs table is 4.0 GB, 67 MB of it indexes. The database used 0.9 GB of memory after the speed test.

**On your disk:** 20 GB are set aside for the list, plus about 1 GB for the two Docker images. So about 9 of your 30 GB stay free, and the list can never take more. `go` refuses to start below 30 GB free, and a refresh stops when the server has less than 8. If that is too tight, use `DISK_GB=16 bash ctl.sh go`. That leaves little room for the list to grow.

**100 people at once** (same second, different searches in 12 cities, two resumes each, limited to one and a half processors for the service and the same for the database)

| | Half within | 95 of 100 within | All within | Errors |
|---|---|---|---|---|
| First list ever, every job counted against both resumes | 11 s | 17.6 s | 18.6 s | 0 |
| The list again | 2.5 s | 3.2 s | 3.3 s | 0 |
| One job each | 0.2 s | 0.26 s | | 0 |

One person alone: 0.64 s for a first list of 194 jobs, 0.18 s for the list again. **The 10 to 19 seconds are slow, and only happen when 100 people open their very first list in the same moment.** After that the counts are remembered.

**The neighbour**: a small service on the same machine, asked every second, which counts a little and writes a file to disk each time

| | Half | 95 of 100 | Slowest | Failed |
|---|---|---|---|---|
| Before | 5.3 ms | 7.9 ms | 8.6 ms | 0 of 67 |
| First load: reading | 5.2 ms | 8.2 ms | 24 ms | 0 of 257 |
| First load: trimming | 4.7 ms | 7.4 ms | 23 ms | 0 of 2,522 |
| First load: loading | 4.8 ms | 7.6 ms | **322 ms, once** | 0 of 146 |
| 100 people at once | 4.8 ms | 6.2 ms | 6.5 ms | 0 of 30 |
| The next refresh, all of it | 4.4 ms | 7.6 ms | 52 ms | 0 of 1,227 |

The one slow answer came while the big table was written to disk. The database now writes in small steps, and the two loads after that had 52 and 90 ms at most.

## The rules, tested

| What | Result |
|---|---|
| Signed out, unknown, ended, forged (4 kinds), ending while remembered | 401, nothing else in the answer |
| Free, 10-pack, stopped Pro | 3 jobs a day and one true number. No fourth job by its number, by another tab, another search or "forget me" |
| Pro | Every page |
| Asking with another person's number, or for their resume | Own rows only, 404 for the resume |
| Resume text | A made-up word from the resumes was searched for afterwards in all database files, logs and temporary folders: not there. In memory it is dropped after each answer |
| Another website in a browser | 403. Only `https://www.atshack.com` is allowed, also not `atshack.com` without www |
| Limits | 120 a minute per person, 300 per address, 6 at once per person, 20 bad sign-ins per address. A made-up address in the header does not help |
| From the service to this machine or your inner network | Blocked, tried |

**Broken days.** `bad_days.mjs` plays 23 cases with invented jobs. The list people see stayed exactly the same when the source was away, cut off, had renamed columns, empty texts, far fewer jobs or twice as many, or when the run or the database was killed.

**With the full list** I also tried:

| | |
|---|---|
| The load killed in the middle | Same list, the space is free again |
| The database killed in the middle | Answers again after 11 s, same list. 5 left-over files are swept away |
| Disk short before the start | It does not start, and the alarm says how much is missing |
| Disk short in the middle | Stopped within a second, same list |
| Machine restarted, and once cut off hard, during a refresh | All back by itself, after 12 s when cut off hard, same list. The cut-off refresh started again by itself 10 minutes later |

**The alarm** is the second line of `/job-feed/health`. It is `list up to date`, or the reason why not.

**Caddy**, tried here on port 8443 with Caddy 2.6.2: valid, and opening and shutting put back exactly the same Caddyfile. The rest of the API answers as before. With a broken piece, or when the API does not answer after the change, the old file comes back by itself. With the service down, only `/job-feed` answers 502.

**Undo**, tried in the middle of a refresh: done in 6 s. Address, services, users, folders, the 20 GB and the database image were gone, the Caddyfile was the old one and the API answered. The Node image stays: it was on the real server before us.

**`go` from nothing to open**, once more with the finished code: 47 min 50 s, 1,177,159 jobs, every check good, the address open at the end. The neighbour, asked 2,871 times: half in 4.7 ms, 95 of 100 in 7.2 ms, slowest 90 ms, none failed. 100 first lists at once: half in 9.8 s, all in 16 s.

## Easy jobs first

A job gets the mark `easy` when a person applies at an address of one of five systems: Greenhouse, Lever, Hireology, Dayforce, Paycor. The facts are from `ALL.md` and `switches.json` on `cloud/apply-all-1230`: switched on, no account, no email step, no check a person must solve, and at most two of three questions left to the person. The reason each other system is out is in `easy.mjs`.

- **82,687 jobs, 7.0 percent of the list**, have it.
- In the sorted list, an easy job that is a good match (at least half of what is asked for, right level) gets a push of a fifth. So it goes before equal and slightly better matches, and never before a clearly better one. A weak match gets no push.
- The page shows "Often few questions to apply".
- "Probably" is meant: those numbers come from rebuilt forms. None of the five has taken a real application from us. For Lever and Greenhouse, `ALL.md` does not rule out a hidden check.

Closed jobs drop out in two ways: a job that left the source's list is gone after the next refresh, and a job whose page says "closed" when somebody opens it disappears for everybody at once and stays away after a refresh.

## Faults found and fixed

1. **The 20 GB for the list were not really set aside.** Making the file system gave them back: only 6 of 20 GB were taken. The server could have filled up later. Now they are held, and taken again at every setup.
2. **100 people at once got errors.** Counting blocked everything else, and answers came after up to 36 s or not at all. Counting is now about five times faster, with the same answers on 1,500 real postings, and goes one person at a time.
3. **A killed database left up to 3 GB of dead files each time.** Before every refresh they are found and removed.
4. **No alarm when space gets short.** Disk, memory and the server's own disk are now checked before the start and every second.
5. **A killed refresh looked fine**: its result still said "good" from the day before. Now it says it was stopped.
6. **A refresh cut off by a restart was only done again the next day.** Now 10 minutes after the start.
7. **A first list with most sources missing would have been taken.** Now it stops when more than a tenth is missing.
8. **Half a state file after a power cut** stopped every later refresh. Now it is written in one step, and a broken one is ignored.
9. **A stuck download would have waited 33 hours**: 120,000 was meant as milliseconds, but the reader counts seconds.
10. **Cut-off or shrunken source files** are recognised, and yesterday's jobs of that source stay.
11. The words remembered while matching would have grown for weeks. Now there is a limit.

## Not proven

- **Your server itself.** Its ARM processor, its disk speed and how busy the API is. The images and packages exist for ARM, but none of it ran on ARM.
- **Control groups.** The stand-in used the older kind (v1) with the same limits. Ubuntu 24.04 normally uses v2. The disk weight (`IOWeight`) had no effect here and may have none on yours.
- **Real sign-ins.** A stand-in answered for Supabase. "Own rows only" rests on Supabase's row rules. The rule for `subscriptions` is in this repository, **the ones for reading `resumes` and `profiles` are not**. Check them (step 2).
- **A new day's list.** The second refresh read the same source files again.
- **A real power cut.** The hard stop killed all programs, but the disk kept its memory.
- **Your real Caddyfile.** `go` stops when it does not have exactly one line `api.atshack.com {`, there and in `/opt/atshack-api/Caddyfile`.
- **Installing the Node packages through `ctl.sh`.** The same command worked in the same image, but here the packages were already in the folder.

## Left to do on the server, in this order

1. **Is there room?** `df -h /` must show 30 GB free (20 for the list, 2 for images, 8 that always stay for the API), `free -g` 12 GB available. Not enough: nothing is changed, `go` says so.
2. **Check Supabase's row rules** in its SQL editor. Every line must show `true`, and `resumes`, `subscriptions` and `profiles` each need a SELECT rule with `auth.uid()`:
   ```sql
   select relname, relrowsecurity from pg_class where relname in ('resumes','subscriptions','profiles') and relnamespace = 'public'::regnamespace;
   select tablename, cmd, qual from pg_policies where tablename in ('resumes','subscriptions','profiles');
   ```
3. **Does `api.atshack.com` go through Cloudflare's proxy?** If yes, do not open yet: all visitors would look like a few addresses and share their limit of 300 a minute. The Caddy piece would first have to trust Cloudflare's address header.
4. **Run `go`** (top of this page), inside `tmux` so a lost connection does not stop it. Allow one to two hours. At the end it prints the API's times before and while loading. If they got worse, run `ctl.sh undo`.
5. **Point your watcher** at `https://api.atshack.com/job-feed/health` and let it look for the words `list up to date`. Without this nobody hears the alarm.
6. **The page is not connected yet.** `account.html` still asks Supabase. In its own release: replace `window.SUPABASE_URL + '/functions/v1/job-feed'` with `'https://api.atshack.com/job-feed'`, and set `window.ATS_JOB_FEED = 1` in `auth-config.js`. Until then no customer sees anything.
7. **The next day** look at `ctl.sh status`. The refresh starts at 4:30 AM Central.

Saved searches are only in this database, and there is no backup of them. If the disk is lost, people type their search again.

## Run the tests

```
node server/job-feed/test.mjs                                the rules of the server, 1 second
node scripts/test-job-feed.mjs                               search, free limit, easy first (needs: npm i --prefix .job-feed @electric-sql/pglite)
JOB_FEED_HOME=server node scripts/test-job-feed.mjs          the same with the server's own database rules
node server/job-feed/bad_days.mjs                            broken lists and kills, about a minute (needs Postgres, Python with duckdb and pytz)
/opt/job-feed/ctl.sh check 100                               on the server: rights, limits, 100 people at once
```
