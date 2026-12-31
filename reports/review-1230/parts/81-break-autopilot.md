## cloud/break-autopilot-1230: FIX (one list), 8

**Run by me:** all its tests, same numbers as reported: 320 of 320, 292 of 292 with random lives, 21 of 21 trick forms in a real browser. The runner's part 3 was green; `autopilot-web` failed once with "fetch failed" while my machine was busy and passed 3 of 3 alone. No old test was changed. No switch was changed.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Agreements in other words still go out with a saved "Yes".** Held: "Do you agree to our terms?" Goes out: "Do you understand and agree to our terms?", "Have you read and accepted our privacy policy?", "Are you willing to agree to binding arbitration?", "Please confirm you agree to the terms (type YES)" | `apply-runner/src/apply-sends.mjs`, `PLEDGE` | Give `doubt()` one field with that question, `source: 'answer'`, value "Yes": it returns '' | Stop on any `agree|accept|consent|acknowledg|certif|attest|arbitration` together with a yes, and take known plain ones out ("agree on a schedule") |
| 2 | **Record and health in other words too**, with a saved "No": found to have broken the law, been to court for theft, pending legal matters, let go from a job, a condition that limits lifting, in recovery | the same file, `BACKGROUND`, `HEALTH` | the same way | Add: `broken the law`, `legal (matters?|action|proceeding)`, `\bcourt\b(?! (filing|report))`, `let go`, `condition`, `recovery` |
| 3 | Its open fault A is real and needs the owner: without the database it goes on for up to 24 hours, also after a plan ended or an account was locked | `autopilot.mjs`, `barred()` | in its report | I agree with its advice: an answer counts for 30 minutes, then wait. Do this before Autopilot is switched on |
| 4 | Small. Lever's European address (`jobs.eu.lever.co`) and the normal one count as two jobs | `autopilot.mjs`, `link()` | same id at both addresses: different marks | Drop `eu.` as for Greenhouse |

Good: a changed place or title now stops a job on its way, "Wal-Mart" is "Walmart", and the plan is asked about once more right before the click.
