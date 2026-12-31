# Flash and loading flaws outside the Jobs tab (lane flash-rest)
Branch cloud/flash-rest-1231, made from dash-flash-base-1231. Not live.

**See it:** `node scripts/test-rest-frames.mjs` (about a minute, needs `npm i --prefix .job-feed @electric-sql/pglite`)
27 checks at 1440 and 390 px, servers 400 ms away: all pass here, 25 of 27 fail on main. Also run at 0 and 1500 ms (`--ms 0,1500`): what failed there on the way was fixed and run again, all pass.
To click through it: `sh scripts/dashboard_all.sh`. To film any part: `node scripts/frames_rest_sweep.mjs --part tabs --ms 400 --width 390`.

## What flashed (servers 400 ms away, unless it says other)
| Control | Before (main) | After |
|---|---|---|
| Applications, reload | cards, then grey bars for 1.7 s, then cards again | the cards stay |
| Applications, each reload | the line under the title and the head of Add a job stood there once more each time (3 times after two reloads) | once |
| Applications, open or close a stack | words in the cards jump 5 to 10 px | they glide |
| Autopilot, second visit | empty page for about 0.8 s, every time | there at once |
| Autopilot, first visit | could be an empty page for up to 2.4 s | its outline at once, content after about 1.7 s; at once when the page had been quiet before |
| Autopilot, Back from a job | the old job stays about 0.8 s | the page at once |
| Autopilot, Pause and On | the card of today goes out and comes in again | it changes in place |
| Autopilot, reload | the outline was drawn two times | one time |
| Resumes, reload | sheets, empty for 0.25 s, then one by one | the sheets stay |
| Resumes, first visit | grey, empty, then one sheet after the other | all sheets together; read ahead once the page is quiet |
| Settings, from part to part | nearly empty for about 50 ms | there at once |
| Settings, API, second visit | grey bars again for 0.8 s | there at once, asked again quietly |
| Settings, reload | the menu moves 29 px on a phone when the number of missing answers comes | the number stands there from the start |
| Search button in the bar, every load | moves 131 px (phone 115 px) when the plan comes | the plan of the last visit has its place |
| Foot of the page, change of tab | goes away and comes back after about 0.4 s | stays when the next page is already there |

Filmed, no real fault: Saved, Past, adding a job, side panel, 3-dots menu, preview, opening and leaving the editor, plan page (Pro, 10-pack, no plan), account menu.

## The rules behind it
- What was there stays until the new is ready. Grey only where nothing was yet.
- What was read stays in the memory of the open page and is asked again quietly. Kept in the browser: only the plan line and the number of missing answers, for this sign-in only. Another sign-in drops them.
- A tab nobody opened yet is read once the page is quiet, not for people who save data.

## Older tests (Chromium)
Good: parts of Autopilot (page, look), Applications (page, stacks), refresh, tabs, board, bars, plan, account, resumes, My answers. Not run: test-bar-master (needs the approved page, not in the repo), test-dash-joined, WebKit (not installed here).
- test-applications-master at 1440: one check (a button 44 high) fails now and then, on the base branch too: it measures while the card still moves.
- test-saved-resumes: the same 3 checks fail on main and here.
- test-glide-account at 390 sometimes says "no focus" and stops with an error, on main too.

## Left as it is
- On the very first visit ever the plan and the number have no place yet, so they still move things once.
- First visit to Applications within a second or two of loading: grey places until our apply server answered. API and My answers: a wait the first time.
- "I have a code" without a plan: the line under it moves down 85 px at once, by the person's own press.
- A message at the bottom goes to the top when a job of Autopilot is opened within its 6 seconds. It is meant to stay off the Done button.
- Picture of a kept board during a reload: a press on a card does nothing until the real board is there (it was grey bars before).
- dashboard/edit/index.html still names the old version of saved-resumes.js. Lane resume-check may raise it to 1231rest.
- Slow files (not servers) were not filmed. Nothing to report on job-feed.js or the inside of the editor: they were not looked into.

## For the owner to decide
Nothing. Before release: join with flash-jobs (both touch account.html) and run both frame checks once more.

![A reload of Applications: before, in the middle, after](reload-applications.png)
