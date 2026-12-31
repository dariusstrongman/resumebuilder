# Autopilot core 2, 12-30

Autopilot is switched off for everyone and stays off. Only invented people and the local test company were used.

**The counting run: 384 good, 1 bad over all Autopilot sets.** The one bad check looked for an old code word; what it guards (nothing goes out) held. See "The one bad".
**The line was not declared final.** `reports/apply-line-2-1230/README.md` had not appeared on its branch after 75 minutes of asking every 3 minutes. The run uses the newest commit there, `1a2bf5fc`, which was still the newest when this was written. If that branch gets more commits, join them and repeat.

Start: `origin/autopilot-core-1230` at 2b5e6120 (HANDOVER.md was there at once).

## 1. The plain truth box
**Why it waited.** The box stood in the same part of the page as the Submit button, and the button's words were read as part of the box: "I certify ... complete.* Submit application". That is more than "my information is true", so it went to the person. `standard()` was right and is not loosened.

**The fix**
| Where | What |
|---|---|
| `apply-runner/src/page-more.js:40` | a send button's words are left out, but only when they say nothing but "submit / send / apply / next / continue (my application)". "Agree to arbitration and submit" stays in and stops |
| `apply-runner/src/page-more.js:46` `beyond` | finds what the box's own words do not show: a link or button that opens more, a picture, folded-away words of any length, words drawn by the style sheet, a title or description somewhere else, and words behind the box up to the next question |
| `apply-runner/src/page-more.js:147` | all of that is read once more right before Submit, also for a box the page ticked by itself |
| `apply-runner/src/standing.mjs:61` `plainTruth` | the sentence is right AND no link AND nothing of the above |
| `apply-runner/src/runner.mjs:267,278`, `apply-runner/src/apply-sends.mjs:58-60` | use `plainTruth` |

**It also closed three real holes.** On the old code, three of the new cases were ticked and SENT although the page also spoke of arbitration: in a part behind the box, in words from the style sheet, and in a description elsewhere on the page.

Tested (`test/autopilot-world.mjs:48,50`): 4 plain boxes are ticked and arrived ticked. 15 others wait and nothing arrived: arbitration, background check, contact consent, terms, an extra promise, a link, arbitration at the end of 6,000 letters, and the hidden kinds above.

## 2. Private questions, read from what the form received
`test/autopilot-practice.test.mjs:59` reads the application as the company's server got it (`received`, `autopilot-world.mjs:96`), not our own copy. Gender, Hispanic, veteran, race and disability. No product code had to change.
- nothing chosen: all five empty, also with an old "decline" nobody picked
- saved choices: each stands there as chosen, also when the form insists
- the same person empties them: the next form has all five empty
- required without a choice: stops, nothing arrived. One saved choice does not answer the others

## 3. Account delete
**The delete script was wrong, not this branch.** Autopilot has a new table `accounts` (plan, locked and permission mark, one row per person). The branch already deletes it with the person. `apply_person.js` did not know the table and stopped, as it should with an unknown one.
- `scripts/account-delete/apply_person.js:13`: `accounts` is known, counted per person, and has to be 0 afterwards.
- `scripts/account-delete/test_apply.mjs:21,60`: both people get such a row, so there are 12 rows instead of 10. The test switch file now names its people, because an empty list means nobody.
- An unknown table still stops it.

The folder was not on this branch. It was copied from `origin/job-server-1230`, the newer of two versions. **That branch and `origin/account-delete-1230` need the same two changes.** `test_live.py` was not run: it works on the live server and database.

## 4. The full run, on the joined version 1d3034ba
| Set | Good | Bad |
|---|---|---|
| `three people` (3 people, 30 jobs) | 13 | 0 |
| `standard form` | 14 | 0 |
| `real line` | 9 | **1** |
| `refused` | 2 | 0 |
| `plan` (plan ended) | 4 | 0 |
| `private questions` | 9 | 0 |
| `truth box` (3 parts) | 22 | 0 |
| `autopilot.test.mjs` | 295 | 0 |
| `autopilot-web.test.mjs` | 16 | 0 |
| **Sum** | **384** | **1** |

**The one bad**: "a restart without Autopilot: what it had put in the line does not go out". It did not go out. The check expected the code `stopped`; the line now says `rules-off` there on purpose and keeps `stopped` for the person's own Stop (its HANDOVER.md). The check now expects `rules-off`, and also proves that the company's page was never opened, which it did not do before. `real line` repeated with that check (d01b1a28, only this test differs): 10 good, 0 bad. The other sets were not repeated for it.

### The four older sets
| Set | Before the join (e7f11365) | Joined (1d3034ba) |
|---|---|---|
| `apply-sends` | 51 good, 0 bad | 54 good, 0 bad |
| `check` | 32 good, 0 bad | 33 good, 0 bad |
| `modes` | 36 good, 0 bad | 36 good, 0 bad |
| `first-try`, every case | 161 good, 0 bad | 168 good, 0 bad |

The sets ran in parts side by side, and each part counts its own "no errors", so sums are a little higher than in one piece.

### Also run on the joined version
| Set | Result |
|---|---|
| account delete `test_apply.mjs` | 16 good, 0 bad |
| extension `one-matcher`, `near-misses`, `hidden-fields` | 416, 274, 75 good, 0 bad |
| the line's new `break-it`, every case | 43 good, 0 bad (16 + 13 + 4, and `restart` in 5 parts, 10. A first try of `restart` in one piece was too long; it was stopped and run again in parts) |
| the line's new `permission` | 38 good, 0 bad |

## Open
1. The line: join its final commit once its report is there, then repeat the full run.
2. Take the two account-delete changes over to the two branches named above.
3. The truth box is strict on purpose. On a real form it will still wait when there is a heading such as "Certification" in the same part, a small help button, or a line of text between the box and the button. Which real forms do that was not looked at.
4. Not done here: the review of the final hash and the test of the page together with core and queue (HANDOVER.md, point 6).
5. Run with Playwright 1.63 and Chromium 159 as installed on this machine, not with the pinned 1.66.1.

## How to run
As in `reports/autopilot-core-1230/HANDOVER.md`. New parts: `autopilot-practice.test.mjs "private questions"`, `"truth box one"`, `"truth box two"`, `"truth box three"`. Account delete: `node scripts/account-delete/test_apply.mjs apply-runner`.
