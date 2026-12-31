# apply-line-1230: handover (12-30, 7:35 PM Central)

Background version of the apply server. NOT installed. Installing needs the coordinator's go. The branch only gets new commits, nothing rewritten.

## State at 33a8d922
Both review findings on 4e3834a6 are fixed and tested. Recheck by the reviewer has not happened yet. Results on 33a8d922: consent 21, boxes 4, line/day/killed/two tabs 20, limits 9, modes 35, crash 17, steps 26, data 19, check 33, apply-sends 51, near misses 274, all good, 0 bad. The set "the code, slow right, slow wrong, one job" had not finished: run it. The four new or changed consent checks fail on the old code, as they should.

## The two findings and their fixes
1. The resume left although the consent was gone.
   - `store.add` no longer sets `packet.give`. Only the person's Send does.
   - `store.holds(held)`: the row still says consent = 1 and the system is in the lane. `store.fileMay(held, packet)`: Send pressed, or the consent holds.
   - `runner.mjs` run(): `withheld = !fileMay(...)`; asked again in 'auto.claim' just before the packet goes to the page. `dashboard.mjs` going: `file` uses `holds`.
2. An emptied private answer came back from an older saved one.
   - `standing.mjs` together(kept, said): with `picked: true` every private question comes from this press only, empty or missing included. Used by POST jobs.

## Permission check, twice
`store.rulesNo(held)` for kind 'rules': before the way out is asked for and the page is opened, and again in `claim` right before Submit. No mayGo = no. New end codes: `rules-off` ("Autopilot is off, so this one was not sent.") and `rules-day` (3 a day reached). `stopped` and `daily` no longer mean Autopilot.

Also done: a short list of allowed names above the truth box; a truth box with a link stops; Stop at the code step says so; a kept "for all jobs" under older consent words counts no more; the launcher calls the job list slow when it hangs, not when nobody is there.

## Merge of the form-filling part
apply-ask-1230 96e0e1f7 is merged in 9326ad31 (one conflict in `answers.js`: keep both `fromSkill` and `fromAvail`, with `fromAvail` after the block for own answers). ONE MORE commit is coming on that branch ("Server" and similar skills). Merge the final one after its page tests and the reviewer's recheck, then rerun consent, boxes, check, near-misses, one-matcher.

## Still open
1. Run the missing set, merge the last form-filling commit, rerun, send the hash to the reviewer (recheck only on the two findings) and to the page builder (full day with "keep it for tomorrow", and the emailed code).
2. Autopilot's own test (branch autopilot-core-1230, practice case 33, a plain truth box) still stopped at the person at its last run on 4e3834a6. Cause not known. Do not loosen `standard()` to get it green.
3. Optional, not built: `seen` for "I have read" boxes.
4. Rules that stay: optional private question without a choice stays empty; required without a choice stops; not readable for certain stops; signatures, legal terms and criminal record are always the person's; the hands-free lane stays off (no lane.json) and real sending stays limited to the one approved job until the coordinator says otherwise; start with 2 at once.

## Tests
Run on Linux, away from the laptop:

    (cd extension/tests && npm i && npx playwright install --with-deps chromium)
    (cd apply-runner && npm i --ignore-scripts)
    export NODE_PATH=$PWD/extension/tests/node_modules
    mkdir -p extension-build && python3 extension/build.py --apply --tests
    cd apply-runner
    node test/first-try.test.mjs                          # every case, slow; or by name:
    node test/first-try.test.mjs consent
    node test/first-try.test.mjs boxes
    node test/first-try.test.mjs "the line,the day,killed,two tabs"
    node test/first-try.test.mjs "the code,slow right,slow wrong,one job"
    node test/first-try.test.mjs "limits and settings"
    for t in apply-sends check modes steps data crash track replies phone; do node test/$t.test.mjs; done
    sh test/run.sh                                        # the older suites side by side
    cd ../extension/tests/apply && node one-matcher.test.cjs && node near-misses.test.cjs

They talk only to the stand-in company in test/fake-company.cjs. Never open or fill in a real form as a test. Run one first-try set per machine: the timed cases need the processor for themselves.
