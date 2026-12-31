## cloud/glide-speed-1230: FIX, 6

No README and no summary; only tables of numbers. The branch was still being pushed to at 02:39 UTC.
SPEEDTEST

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **The early loading has its own copy of the file versions.** Jobs and Autopilot changed theirs, so after joining the old files are fetched first and the new ones after: slower than before, for exactly the people it wants to help | `account.html`, script in the head (`job-feed.js?v=20261230bg3`, `job-feed.css?v=20261230left`, `autopilot-page.js?v=1230e`, `autopilot-page.css?v=1230d`) | I joined it with the five others and opened `#feed` as a returning member: `job-feed.js` came as `bg3` and as `glide`, the css twice too | One list of versions at the top (`window.ATS_V = {...}`), used by the early part and by the loaders |
| 2 | **The Jobs tab on a phone did not get faster in my run:** 3,292 ms before, 3,272 ms after (its own table says 3,779 and 3,096, one run each). Fewer bytes (463 to 378 KB) and requests (69 to 61) are real. Layout shift is 0.241 where 0.02 is allowed. In its own table 65 of 602 checks still fail (122 before) | `account.html`, `reports/glide-speed-1230/after.txt` | `node scripts/dash-check.mjs --browser chromium --width 390 --tabs feed,resumes` on both | Say the middle of 5 runs. Then the jump on Jobs at 390. The one on Resumes is fixed in the resumes branch |
| 3 | With "save data" on, code for other tabs never loads by itself. Someone who applied and sits on Resumes or Plan is not told that a job needs them | `account.html`, `quiet_` returns without calling `done` | Browser with save data, an application that needs an answer, open `#resumes`: `apply.js` is not there after 9 seconds. On the base it is | Let the apply part start after `atshack:up` also with save data |
| 4 | Small. No report | | | A page with what changed and what stays open |
