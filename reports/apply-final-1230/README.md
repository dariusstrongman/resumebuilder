# Apply, the last joined version

December 30, 2026. Branch `cloud/apply-final-1230`. Practice forms, invented people and local servers only. **No real company page was opened, nothing was sent to anybody, no live server or database was called. Nothing is switched on, no switch was changed, Autopilot is off.**

## In short

- Server, form filling and page are in one branch. `cloud/apply-all-1230` was finished at 05:31 UTC, one hour after the start, and is in with its report.
- **Every finding of the second review is fixed**, each with a test that fails on the code before. The three repro scripts show the faults before and none after.
- The joining and the tests brought up **seven more faults**, also fixed (below).
- **Tests on the final code: server 1,960 good, page 7,112 good, form filling 152 of 152 files. 0 bad**, except two parts that show faults which are known and open (below).
- **No system may send by itself.** Greenhouse is ready for a first try with a person looking and pressing Send, after the look at a real form under "Before launch".
- Server and page belong together. Install the server first, then the page, see "Install".

## What is joined

| Branch | Commit | Conflicts, and what was kept |
|---|---|---|
| apply-all-1230 | `e84288e3` (finished; started from `164c37f7`) | `test-apply-page.mjs`: the joined one |
| apply-ask-2-1230 | `252a16b5` | none. The matcher is this one, plus what apply-all changed after it |
| apply-line-2-1230 | `b8128a11` | none |
| apply-join-sheet-1230 | `855183ac`, holds apply-join-1230 `6a4c97f5` | `account.html`, `apply-calls.js`: both. `apply.js`, 13 places, see below |
| main | `93a4d361` | `scripts/account-delete`: ours, it also knows Autopilot's table `accounts`. Taken in because the page with the job tags needs the job server that is in main |

**`who: user.id` is in the calls** (`account.html:1399`), and its test passes: another account signed in in a second tab gets nothing of the first person's.

**The 13 places in `apply.js`:** both sides had solved "how did it end" in their own way. Kept: the page side's rule that only our server's word counts, and the server side's rule that Undo reaches our server at once, also when the page is closed right after it. Names, towns and phone numbers from abroad are the server side's.

## The findings of the second review

"Before" is the joined code without the fixes. All tests with a number are in `scripts/test-apply-final.mjs`, at 1440 and 390.

| | Finding | Fix | Test |
|---|---|---|---|
| **2.1** | Sent although "for all my jobs" was switched off, or never on | Server: `kind: "all"` counts only while it is on there (`dashboard.mjs`). It was in apply-all already. Page: the first job of a new "for all" says "this job"; when the server took the yes away, the page says so. **New, both sides:** a page that promised "nothing before you press Send" tells the server (`look: true`), so a yes given on another device does not send it either | `2.1 ...` (3 parts); `break.test.mjs "switched off elsewhere"` (3 checks) |
| **2.2** | An emptied private answer came back under other words | The list in `standing.mjs` is much wider than the patch. The page knows the same words and no longer offers to remember such an answer | `scripts/test-private-words.mjs` (153 checks, 96 fail before); `permission.test.mjs "emptied"` |
| **3.1** | "Which days can you NOT work" kept as when they can | Kept only from a question about all of their availability. The patch still let "your job now", "at your last job" and "to start" through; those are out too | `3.1 ...`; `test-private-words.mjs` |
| **3.2** | "We ask you before we send it", and then it stood still | The page asks our server to fill it in for a look, and says the sentence only when that worked. Otherwise: "We stopped it ... Press Start again". The patch looked once and missed a browser that was still closing. The stand-in server now stops the job like the real one | `3.2 ...` (5 parts), and 2 with the real server |
| **3.3** | "Start again" took the old one away and started nothing | The new one keeps its place while the old one is closed | `3.3 ...` (4 parts) |
| **3.4** | The server did not take an answer, and the page said nothing is lost | It says so, the "nothing is lost" line goes away, **and it tries again by itself** | `3.4 ...` (2 parts) |
| **3.5** | "Nothing was sent" about one that went out | "We could not see how the last try ended ... Check your email". The list says "Not sure yet" | `3.5 ...` |
| **4.1** | "Remember my answers" off, and it was remembered | The setting goes back to what it was before this form, read fresh from the server | `4.1 ...` (3 parts); real server: `test-apply-sheet.mjs "emptied, and Remember taken off"` |
| **4.2** | An emptied answer was sent after all | The server is told, also when a number is no number any more. Tried again when it does not answer | `4.2 ...` (3 parts); the same real server part |
| **4.3** | Their form offers other choices, the page showed the old ones | The new ones are shown, an answer that is not among them is dropped. Also on the screen with one question | `4.3 ...` (2 parts) |

The patches were read one by one. None was used as it is; the reasons stand in the table.

### The three scripts, before and after

| Script | Before | After |
|---|---|---|
| `line-repro` | line 2b: three private answers still saved. Lines 1 and 2 were already good | none saved |
| `join-repro` | R1 "Nothing was sent", R3 `avail: "Sundays"`, R4 sent, R6 application lost, R7 and R8 stand still as "Stopped" | R1 "not sure", R3 not kept, R4 waits, R6 there, R7 and R8 "Ready to send" |
| `sheet-repro` | S1 still remembered, S2 the emptied text in the list, S3 sent with the opposite, S4 old choices | S1 gone, S2 asked again, S3 empty and waits, S4 new choices |

R5 looks for a screen that the one-screen version does not have any more. `3.4` tests the same fault.

## What came up on the way, and is fixed

| Fault | Fix | Test |
|---|---|---|
| **A form whose own script posts one press twice: two arrive.** Known and open since break-apply | The first post goes, the second gets the company's same answer. Another one goes only after the company turned the first down, or for a code (`runner.mjs`, `once`) | `break.test.mjs "a form that sends twice"` |
| An older list that comes in late took a new application off the page | It is known when each list was asked for | `3.3 an old list comes in late` |
| "Start again" pressed twice asked twice | One press | `3.3 start again, pressed twice` |
| "It is being sent already", when our server only said "too often" | It says that it did not reach our server | `3.2 our server says too often` |
| Undo that does not reach our server, with the box ticked: it could still go out | The page goes on trying to take it out | `undo not reached, the box ticked` |
| "Nothing was sent" after Undo, when our server's word about it got lost | "We could not see how it ended. Check your email." | `undo, it went out by itself ...` |
| Our own line is gone, and the card said the company's page went elsewhere | "We could not reach the company's page. Nothing was sent." | `break.test.mjs "the line is gone"` |

"Delete everything" now says on the page what it costs: we no longer know what was sent.

## Tests on the final code

Run on `c2e6f289`. After it only one test and this report changed. Chromium 159 and WebKitGTK, on one machine with 4 processors, several sets side by side.

| Server | Good | Bad |
|---|---|---|
| `run.sh`, parts 1 to 7 | 1,519 | 0 (part 3 run twice, see "two servers" below) |
| `first-try`, all 23 cases | 161 | 0 |
| `break`, all regular cases | 47 | 0 |
| `break-it`, 8 cases, killed at every write | 41 | 0 |
| `permission` | 41 | 0 |
| `autopilot-practice`, `autopilot-break-forms` | 74, 21 | 0 |
| `replies`, `track` | 35, 21 | 0 |
| `break`, the two open faults, only when named | 0 | 2 |

| Page | Chromium, 1440 and 390 | WebKitGTK, 1440 and 390 |
|---|---|---|
| `test-apply-final`, the findings, with the real server in Chromium | 172 | 156 |
| `test-apply-page` | 495 | 495 |
| the same with the real server: codes, background, Undo | 94 | not run |
| `test-apply-sheet`, real server | 152 | 140 |
| `test-apply-break`, real server | 124 | Chromium only |
| `test-apply-setup` | 238 | 238 |
| `test-dashboard` | 840 | 834 |
| `test-dash-plan` | 547 | 547 |
| `test-job-feed-page` | 591 | 591 |
| `test-saved-resumes`, `test-job-page` | 294, 564 | not run |

None bad. **Without a browser:** better wording 497, private words 153, job list and job tags 960, account delete, names, dates and links, all good.

**Form filling (`all.cjs`): 152 of 152 files.** `one-flow` hung once without a word until its time limit, as the reviewer had seen it too; alone it passes, 16 of 16. The planted mistakes are all noticed. The three `reader` files that were red in apply-all pass here.

## Old tests that were changed, and why

| Test | Why |
|---|---|
| `test-apply-page.mjs`, "the search answers" | main's job server sends the distance as `miles`; the test only set the older `far` |
| `test-apply-sheet.mjs`, "one job" | It did not wait for the copy in My jobs, as the reviewer had found |
| `autopilot-break-line.test.mjs`, two servers | It took today's clock. Started within 32 minutes of midnight in Chicago it ran into the next day, which has its own number: 8 checks failed at 23:40 and passed with a start at noon. The code was right |
| `break.test.mjs`, two "open" parts | They pass now, so they run with the others |
| `apply_stub.mjs` (stand-in server) | It stops a job whose yes was taken back, drops `all` when it is off, and opens an emptied question, as the real server does |

No check was taken out or made weaker.

## Which form systems are ready

| | |
|---|---|
| **First try on a real form, the person looks and presses Send** | Greenhouse |
| **Filling in is ready on practice forms, the person sends** | Lever, Paylocity, Apploi, JazzHR, UKG, ADP Workforce Now, SmartRecruiters, Workable, Ashby, Dayforce, BambooHR, CareerPlug, Hireology, Phenom, Oracle, Taleo, Paycor, iCIMS, SuccessFactors, Workday |
| **Not ready** | ADP MyJobs (its first Apply can already send), UKG with Quick Apply (nobody has seen that form) |
| **Sending by itself** | None. All are off for our server in `switches.json` |

Everything but Greenhouse, Lever and Paylocity ends as "Not confirmed" until a person has seen its real thank-you page once.

## Before launch: one look at a real Greenhouse form, by a person

1. Does the form post anything to the job's own address before Send? We hold that back.
2. **After Send, does it post more than once to that address, as part of the normal way?** New here: only one goes through. `efforts.stops` says `doubled:1` or more when that happened. If the normal way needs two, sending ends as "Not confirmed", so look at this first.
3. Everything it posts to other addresses before Send, written down. With that list the first point under "Open" can be closed.
4. Is the thank-you page the one we expect?

## Open

**Needs a decision**

- "Delete everything", then the same job again: it is sent a second time, because the list of sent jobs is deleted too. The page says so now. A mark that nobody can read would prevent it, but something would stay.
- "Can you stand for a whole shift?" is still answered from the setting. Lifting is not.
- Autopilot: a pay range counts when its top reaches the wish.

**Known, not fixed**

- **A form that sends by itself to an address we don't know arrives before Send.** Unlikely at Greenhouse, but it breaks the first rule. It needs the list from "Before launch". Its test runs only when named: `break.test.mjs "open: sends another way before Send"`.
- "Mumbai, IN" without a country code in the phone number reads as Indiana. "I live outside the US" prevents it.
- Somebody with only one name can't go on.
- The lists of private words are made by hand. In doubt a word is on the list, which costs a question.
- Autopilot's own open points stand in `reports/apply-all-1230/README.md`.
- The new design branches (`glide-*`) are not in here. When they come: keep `who: user.id`, and give `apply.js` a new version mark.
- Not run: `walls.sh` and `deploy/tests.sh` (they need the server's Docker images), Safari on a real phone (WebKitGTK stood in for it).

## Install, server and page together

Only with the owner's go. **The server comes first:** the new server is safe with the old page, but the old server can still send for an old page after "for all my jobs" was switched off.

1. **Close the door.** On the server, in `/opt/apply-dash`: `sh apply-runner/deploy/dash.sh halt`. No job is taken, nothing is sent. Wait until `dash.sh status` shows nothing running.
2. **Keep the old version:** `cp -a /opt/apply-dash /opt/apply-dash.before` and `docker tag apply-dash apply-dash:before`. Also a copy of `/srv/apply-dash`, for emergencies only (see Undo).
3. **Put the new code there:** `extension` and `apply-runner` of this commit, both folders. `apply-runner` alone does not start.
4. `sh apply-runner/deploy/dash.sh install`. It starts closed: everything goes to the practice company in the same container. The database gets its new columns by itself.
5. **Try it closed.** `dash.sh go` (the halt from step 1 is still on; everything still goes to the practice company). With a marked account: apply once and look, once with the box ticked, "Ask me before you send it", "for all" on and off. Nothing can leave.
6. **The page:** merge this branch into main (GitHub Pages). `apply.js?v=1231h` and `apply-calls.js?v=1231f` make browsers fetch the new files. Pages that are still open are the old ones; the server handles them.
7. Try step 5 again on the real page. The server is still closed.
8. The look at one real form, with one job only: `dash.sh real https://job-boards.greenhouse.io/<board>/jobs/<number>`.
9. Open for every Greenhouse job (`real any`) only after that. Autopilot, `lane.json` ("without asking") and the other systems stay off. Each is its own decision.

**Undo, in this order:**

1. `dash.sh halt`. This alone stops everything within seconds.
2. The page: revert the merge in main.
3. The server: `docker tag apply-dash:before apply-dash`, the old folder back in its place, then `dash.sh fake`. The halt stays until you say `go`.
4. **Leave the database as it is.** The old code ignores the new columns. A copy from before would forget what was sent since then, and the same job could go out twice.

These steps were read from the scripts, not run: nothing here may touch the live server.

## Run it again

```
(cd extension/tests && npm ci); (cd apply-runner && npm ci --ignore-scripts); npm i --prefix .job-feed @electric-sql/pglite
export NODE_PATH=$PWD/extension/tests/node_modules
python3 extension/build.py --apply --tests
APPLY_SERVER=$PWD node scripts/test-apply-final.mjs            the findings; also test-apply-break, test-apply-sheet, test-apply-page
node scripts/test-private-words.mjs                            no browser
sh apply-runner/test/run.sh 1                                  parts 1 to 7
sh apply-runner/test/no-way-out.sh node apply-runner/test/break.test.mjs        also first-try, break-it, permission, autopilot-practice
node extension/tests/apply/all.cjs
```

APPLY FINAL COMPLETE
