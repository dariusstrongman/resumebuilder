## cloud/systems-b-1230 (JazzHR, UKG, ADP): FIX, 7

The report was a draft at my first look; the final one came at 03:14 UTC. The code did not change in between.
**Run by me:** through the server runner, all green. All 26 practice test files pass, 0 wrong answers, planted mistakes noticed. SUITEB

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Criminal and health questions are answered from an earlier saved answer, though the report says "now always the person's".** The word list is too short. On the JazzHR practice form, with "No" saved, these were filled in: pleaded guilty or no contest, charged with an offense, been in jail, registered sex offender, driving record, pregnant. Only "convicted" stayed open. The person still presses Send on these systems, so it is seen, but it is not what is promised | `extension/src-apply/apply/fill.js`, `THEIRS` | Add these questions to the "short" form and save "No" to each, run `score.cjs jazzhr short --list` | Use one list for all: the `HEALTH` and `BACKGROUND` lists in `apply-sends.mjs` of break-autopilot already have most of these |
| 2 | The same end-of-form rule was solved in two ways: here `insideJob()`, in systems-a `message.inside` | `rules.js`, `sites.js` | Merge a and b: conflict in `rules.js`, `fill.js`, `more.js` | Keep `insideJob()` (it also checks the address of the form), add Apploi's address to it, drop `message.inside` |

Good: "Start Date" of an old job no longer gets the day for the new one, and "no shift ticked" is no longer "can't work nights". Both were wrong answers on every system.
