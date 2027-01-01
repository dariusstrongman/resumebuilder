# Handoff: demo/one-yes-autopilot

Demo only. Nothing here is live. Runs with `node scripts/demo_all.mjs [port]`. Code commits: b024db3e, b56db2ed. A trial merge with demo/all at e0368948 had no conflicts.

## Done (built, browser checked at 1440 and 390)
- One card covers Apply and Autopilot, asked once. Turning it off in Settings stops both.
- No yellow "needs your OK" box; the picked mode is always the one in force.
- One line on top of Autopilot from the real settings (what, where, how many a day, how it sends). Off says it is off and sends nothing.
- "Needs you" on Autopilot shows the same jobs and number as Applications. Before, it counted only its own log.
- Free and pack: "Tailor my resume, $1" (pack: "uses 1 of N") and "Apply on their site", then "Did you apply?" once. "Apply" alone only where Pro really applies. "Pro applies for you." once per screen.
- Saved cards say "Tailor my resume" without a price, because the panel they open shows it.
- Manual tracking on every plan: "I already applied" is one press, the day can be changed. "Any news?" has They replied, Interview, Offer, Turned down, each with Undo; Interview offers a date.
- Presses, free: link to Applied 2 with their own resume, 4 tailored (one on the demo checkout). From Jobs, tailored: 4.

## Left
- The last full rerun was cut off by a 300 second limit in the local receipt tool, not by a failure. In it these passed: test-one-yes and the new test-demo-link parts at both widths, test-autopilot-first, test-autopilot-mail, test-demo-free-apps, test-demo-truth. Not finished in that rerun: test-demo-phone, test-my-answers and the older test-demo-link parts. Those passed earlier, before the last small wording and button edits, except part "theirs", whose test was then updated and passes.
- Join into demo/all, then look at it once more there.
- Dragging cards: no such code exists, so it was left out. No limit on tracked jobs was found in the code searched.

## How to check
- `node scripts/test-one-yes.mjs --width 1440|390 --shots DIR`
- `node scripts/test-demo-link.mjs DIR --only freeflow,manual,free,theirs --width 1440|390`; older parts: add,first,pick,far,suggest,tap,taps,facts,old,setup,refused
- `node scripts/test-autopilot-first.mjs`, and the same for test-autopilot-mail, test-demo-free-apps, test-demo-truth, test-demo-phone, test-my-answers
- Needs playwright and @electric-sql/pglite (`npm i --prefix .job-feed @electric-sql/pglite`).

## Fail before this work too (compared with 0aeb3984)
- test-demo-week, test-applications-master (button height), test-applications-stacks (phone jump), test-applications-page ("never under Applications"), test-jobs-master, test-money, test-premium, test-open-jobs-page ("to Tailor").
- test-job-feed-page could not start in the upload used (facts.mjs missing). test-app-panel needs a page under reports/ that is not in the repo, so its edited lines never ran.

## Traps
- Change a file in assets: raise its version in account.html (ATS_V or ?v=), or browsers keep the old one.
- autopilot-page.js has a later function theirs(); a second one with that name silently replaces it. The Applications list is waiting().
- The words of the card in assets/apply.js (ONE_YES) must equal ONE in scripts/demo_autopilot.mjs letter for letter.
- apply-plan.js loads late; jobs-page.js wayOf() has the fallback words until then.
- Only Autopilot and the card sit behind ATS_ONE_YES. The free buttons and "Any news?" are NOT behind a switch, so merging to main would change the live page.
- Live needs: the server must store the one yes and its version, and a change by hand must win over a later reply. The demo does not prove either. The one card also does not say "my information is true", which the old Autopilot box did.
