# Autopilot's server

The extension fills in an application in the person's own browser. Right before it presses Send, it asks this server. Without a clear yes, nothing is sent.

**Nothing here is live.** These are files only. After the install everything is off until you switch it on.

## Before you go live

1. **Decide how many applications the plan includes.** I set 50 a month for Pro monthly and yearly, the same number as the tailorings on your account page. Nothing on the site promises a number of applications yet. To change it: `update apply.plans set per_month = 50;`
2. **The extension and the dashboard need the changes listed below.** Until then they don't talk to this server. I did not change them, and the two have not been tested together.
3. **The privacy pages must change first.** They have to say that we keep the list of jobs Autopilot sent, and the page's thank-you text for 180 days. The store answer "No network requests of its own" is no longer true either.

## What is here

| File | What |
|---|---|
| `sql/00-check.sql` | looks if the database is ready, changes nothing |
| `sql/01-apply.sql` | the whole server: tables, rules, functions |
| `sql/02-hourly.sql` | the clean-up, once an hour |
| `sql/99-undo.sql` | takes everything out |
| `client/gate.js`, `client/server.js` | take the place of the extension's stand-in `gate.js` |
| `client/prints.js` | the fingerprints, the same file for the dashboard and the extension |
| `tests/` | `sh apply-server/tests/all.sh`, about a minute. It starts its own Postgres and throws it away |

There is no edge function. An edge function would need the `service_role` key, and would be one more part that can be slow or down. These rules sit in the database, so one step can check and write everything. No secret is needed, and everybody may read the code.

## How a job goes

1. **Start.** The signed-in dashboard calls `apply_start` with up to 25 jobs: link, company, and two fingerprints (answers, files). It gets a **run key**. The key is good for these jobs only, for 12 hours, and ends when the person signs out or presses Stop. The extension never gets the person's sign-in.
2. **Ask.** With everything filled in, the extension calls `apply_claim`. A yes is a one-time permission for 60 seconds.
3. **Press.** The extension writes "SUBMITTING" to disk and calls `apply_use`. That uses up the permission, once, by our clock. Only then does it press.
4. **Result.** `apply_result` says how it ended.

The extra step 3 matters. If the yes to step 2 gets lost, we know nothing was pressed, and the job is free again after a minute. If the yes to step 3 gets lost, nothing is pressed either, and the job stays blocked until the extension tells us so.

### What is checked

| Rule | How | Reason sent back |
|---|---|---|
| Signed in | that very sign-in must still exist, and the account must not be blocked | `signed-out` |
| Plan | an active Pro subscription, 3 days of patience for a late renewal | `plan`, `plan-limit` |
| Approval | same job, same answers, same files, within 12 hours | `approval` |
| Stop | stops all devices, also between ask and press | `stopped` |
| Daily limit | 10, the person can choose 1 to 25. The last 24 hours count, not the calendar day, so no clock or time zone gives a second day | `daily` |
| Company | 2 in 30 days, by its name and by its name in the address | `company-limit` |
| Never twice | the server reads the job's number from the link itself. Another link, resume, device or company name makes no difference. The database refuses a second one too | `duplicate` |
| Switches | everything, one system, one company, extensions that are too old | `off`, `system-off`, `company-off`, `version` |
| One permission per approval | | `used`, `expired` |

Not confirmed, Confirm with employer and "It did not go through" also block the job for good. Only a clear refusal by the page, or proof that nothing was pressed, opens it for a new approval.

### Results

| State | Uses the plan | Can become |
|---|---|---|
| `sent` (needs the page's own words) | **yes, one** | nothing else, ever |
| `not confirmed` | no | `sent`, `confirm with employer` |
| `confirm with employer` (needs the page's own words) | no | `sent` |
| `needs you`, `failed` | no | open for a new approval |

Results are written to the person's disk first and repeated until the server answers, for up to 29 days. Saying one twice changes nothing. If a job was pressed and we hear nothing for an hour, it becomes `not confirmed` with the reason `no-result`. The real answer can still correct that. If the person says "It went through", the job counts as sent and uses one of the plan.

### What it can't do

- **A changed extension can lie to us.** It can press without asking, or report false results. It only runs in that person's own browser, so it can't reach other people's data or limits.
- **Never twice needs a job number we can read in the link.** The same opening posted on two systems, or posted again under a new number, looks like two jobs. The company limit still holds.
- **The page's thank-you text can hold a first name.** Email addresses and phone numbers are taken out, names are not.
- **Two systems only: Greenhouse and Lever.** A new one is one row, off until you turn it on. Its `link` needs exactly three groups: region (may be empty), company, job number. SmartRecruiters uses two different numbers for one job, so it must not be added before that is solved.

## Saved answers

**The server keeps none.** Work permission, visa, gender, race, veteran, disability and every other saved answer stay on the person's computer. The server can't even be sent them: there is no field for them. A new computer asks again, seven questions once.

The server gets only fingerprints. They are made with a random key that goes from the dashboard to the extension and never to us, so we can't guess a yes or no from them. Fingerprints are deleted after 32 days.

If you ever want answers to follow a person to a second computer: only harmless ones (how did you hear about us, earliest start), only after a clear yes, deleted after 180 days without use, at once on request. Never the ones named above.

**On the person's computer there is something to fix.** The extension's `autoLog` keeps every answer of the last 500 applications with no end date. It should drop them after 30 days, and the extension's page needs a "Delete my answers" button.

### What the server does keep

| What | How long |
|---|---|
| that a job was handled: system, job number, state, times | as long as the account exists, because "never twice" needs it |
| the company's name | 32 days |
| the page's thank-you text | 180 days |
| jobs that were not sent | 31 days |
| run keys (only as a hash) | 30 days |
| our numbers, without people | 400 days |

- **`apply_mine`** shows a person what we hold about them (the newest 500 jobs).
- **`apply_forget`** deletes at once: runs, fingerprints, thank-you texts, links to the job list, jobs never asked for. The bare record of the rest goes after 31 days. Deleting it at once would reset the monthly plan and the daily limit with one click. Tell the person that Autopilot no longer remembers those jobs after that.
- **Deleting the account** deletes everything about the person at once.

## Our numbers

In the SQL Editor, or from n8n with the `service_role` key it already has:

```sql
select jsonb_pretty(public.apply_numbers(7));
```

It counts per day and system: `start`, `allowed`, `refused` (with reason), `pressed`, and every ending with its reason. No person, company or job is in it, and a reason we don't know counts as `other`. `allowed` minus `pressed` is permissions that were never used. `pressed` minus the endings is sends we never heard about.

**Automatic pause.** A system is paused when, of its last 30 endings in 24 hours, at least 5 failed, from at least 3 people, and the share is 30% or more and three times the usual of the last 7 days. One person counts 3 times at most. A question only the person can answer is not a failure. The pause stays until you lift it. **It does not send you a message**: let n8n read `apply_numbers` every 15 minutes and write to you when `pausedAt` is set.

## Cost and size

Measured on a test computer with 4 cores, not on Supabase. Worst case: every person sends all 50 every month.

| People | Applications a month | Database in the first month | After a year (calculated) | Extra cost a month |
|---|---|---|---|---|
| 100 | 5,000 | 6 MB | about 35 MB | $0 on Pro |
| 1,000 | 50,000 | 58 MB | about 0.35 GB | $0 on Pro |
| 10,000 | 500,000 | 573 MB | about 3.2 GB | $0 while the disk stays under 8 GB. Plan $5 more for a Small computer |

- What stays of a month after 180 days: 17 MB per 1,000 people.
- 20 people pressing at the same instant: ask, press and report took about 30 ms together, over 600 applications a second. 10,000 people need about 6 a second in a busy hour (my estimate). Supabase's small computers are slower, and the internet adds its own time.
- Traffic at 10,000 people: about 5 GB a month (estimate).
- With an edge function in between, 10,000 people would be near the 2 million calls Pro includes.
- The hourly clean-up at 10,000 people took half a second with nothing to do, 2.5 seconds with a backlog.

Prices from [supabase.com/pricing](https://supabase.com/pricing) on 12-30: Pro is $25 a month with 8 GB of disk, then $0.125 per GB, 250 GB of traffic, and a Micro computer ($10) paid by the included credit. Calls to the database are not charged one by one. I don't know which Supabase plan you are on or how full it is.

## Go live

Do the steps in this order. Each SQL file: open it, copy all of it, paste it in Supabase, SQL Editor, Run.

1. **Backup.** Supabase, Database, Backups: see that there is one from today.
2. Run `sql/00-check.sql`. Every line must say `true`. If one says `false`, stop.
3. Run `sql/01-apply.sql`. It works completely or not at all, and changes no table of the site.
4. Database, Extensions: turn on `pg_cron`. Then run `sql/02-hourly.sql`.
5. See that strangers get nothing. Put in the two public values from `auth-config.js`:
   ```sh
   curl -s "$SUPABASE_URL/rest/v1/rpc/apply_claim" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H 'content-type: application/json' \
     -d '{"p_key":"x","p_job":"00000000-0000-4000-8000-000000000000","p_url":"x","p_answers":"x","p_files":"x","p_version":"1"}'
   # must say: {"ok": false, "reason": "signed-out"}
   curl -s "$SUPABASE_URL/rest/v1/rpc/apply_mine" -H "apikey: $SUPABASE_PUBLISHABLE_KEY" -H 'content-type: application/json' -d '{}'
   # must say: permission denied
   ```
6. Set the number of applications per plan (see the top).
7. Make the changes to the dashboard and the extension below, and publish the new privacy texts.
8. Turn it on, one system first:
   ```sql
   select apply.turn('greenhouse', true);
   select apply.turn('all', true);
   ```
9. Send one application with your own account, to a job you really want. Then look at `apply_numbers(1)`: `start`, `allowed`, `pressed`, `sent`, one each.
10. After some quiet days: `select apply.turn('lever', true);`

### Stop and undo

| What | How |
|---|---|
| Stop everything, now | `select apply.turn('all', false);` The next click is already refused. One already pressed can't be called back |
| Stop one system | `select apply.turn('greenhouse', false, 'why');` |
| Lift a pause, or turn it back on | `select apply.turn('greenhouse', true);` |
| Never apply to a company | `select apply.block_company('Name');` and back with `apply.block_company('Name', false)` |
| Refuse old extensions | `update apply.config set min_version = '2.1.0';` |
| Take it all out | `select cron.unschedule('apply-sweep');` then `sql/99-undo.sql`. **This deletes the memory of what was sent**, so a later install could send a job twice. Prefer the first line |

## What the dashboard has to change

Load `client/prints.js`. On Start:

```js
const printKey = applyPrints.newKey();
const jobs = await Promise.all(applications.map(async (a) => ({ id: a.id, url: a.url, company: a.company, ...await applyPrints.of(a, printKey) })));
const { data: run, error } = await sb.rpc('apply_start', { p_jobs: jobs, p_version: extensionVersion });
if (error || !run.ok) return;                       // show run.reason; nothing starts
// run.refused holds the jobs that may not go, with the reason. Only the others are handed over:
await ask({ type: 'auto.start', v: 1, runKey: run.key, printKey, applications: applications.filter((a) => run.jobs.includes(a.id)), limit });
```

- `extensionVersion`: `apply.hello` has to answer with it. Today it doesn't.
- Never store `runKey` or `printKey`, and never send `printKey` to a server.
- `apply_mine` is the truth for all devices: limit, used today, plan, every job with state and proof. Each job has a `ref`.
- `apply_tell({ p_ref, p_went })` for "It went through" and "It did not". `apply_by_hand({ p_url, p_company })` when the person sent one without Autopilot. `apply_stop()`, `apply_set_limit({ p_limit })`, `apply_forget()`.
- Moving a job to Applied stays the page's own save, only on `sent`.

## What the extension has to change

1. Put `gate.js`, `server.js` and `prints.js` in `src-apply/apply/`, and add the new two to `APPLY_FILES` in `build.py`. Fill in `server.js` with the two public values. The build refuses `fetch(`: allow it in `gate.js` only.
2. `worker.js`: `apply.hello` also answers `version`. `auto.start` takes `runKey` and `printKey` (64 characters of 0-9a-f each), refuses without them, and hands them to `startRun`.
3. `begin`: keep `runKey` in every job (`job.runKey`), because a result can come a day later. Keep `printKey` with the packets, in memory only.
4. `auto.ready`: ask with
   ```js
   const prints = await applyPrints.of(packet, printKey);
   yes = await claimSubmit({ runKey: job.runKey, job: job.id, url: job.site.form, ...prints, version: chrome.runtime.getManifest().version, limit });
   ```
   and after SUBMITTING is written and read back, as the last thing before `press: true`:
   ```js
   if (!(await usePermit({ runKey: job.runKey, job: job.id, token: yes.token }))) {
     await end(auto, job, 'needs', 'no-server', { pressed: false }); soon();
     return { press: false, why: job.why };
   }
   ```
5. `record`: also call `report({ runKey, job: job.id, state, reason: job.code, proof: job.proof, pressed: !!job.pressed })` and don't wait for it. `state` is the word `status()` shows (`needs` is `needs you`, `held` is `confirm with employer`, `unconfirmed` is `not confirmed`). `pressed` may be false only when the button was surely not pressed: that opens the job again.
6. `stopRun`: also `haltRun(runKey)`.
7. `WHY` needs words for `signed-out`, `plan`, `plan-limit`, `system-off`, `company-off`, `version`, `used`, `expired`. The run pauses on `off`, `daily`, `no-server`, `signed-out`, `plan`, `plan-limit`, `stopped`, `version`.
8. The saved answers (`auto.facts`) are not in the fingerprint, because we must not know them. The extension has to remember them at Start and stop with `approval` if they changed before the click.

## What was tested

`sh apply-server/tests/all.sh`: 51 tests, all green, on Postgres 16. They run against the real SQL file, installed by a user without superuser rights, on the site's own `applications` and `subscriptions` files.

- **Two sessions at once:** the same job from two devices, the last place of the day, of the company and of the plan, the same permission pressed twice, Stop against the click, 21 results at once, many people during the clean-up.
- **Strangers:** no sign-in, a wrong key, another person's key, job, permission and rows, no access to any table.
- **Permissions:** expired (also by waiting a real minute), used twice, stopped or switched off between ask and press.
- **Clocks:** a browser clock a day or 7 minutes off, either way.
- **Server trouble:** down, silent, broken, strange answers, answers lost on the way. Never a permission.
- **Do the tests notice?** I broke 13 rules on purpose, one at a time. The tests caught every one.

Not tested: a real Supabase project, its API (the tests use a small stand-in for it), `pg_cron`, and the changed extension and dashboard, which don't exist yet. Step 5 and step 9 of Go live are there for that.
