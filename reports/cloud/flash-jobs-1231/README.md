# flash-jobs: no more flashes in the Jobs tab

The one command (Node 22 and Playwright; the first time it fetches a small free database):

    npm i --prefix .job-feed @electric-sql/pglite; node scripts/frames_jobs.mjs --width 1440 --ms 1500

Click it yourself: `sh scripts/dashboard_all.sh`, then open http://127.0.0.1:4800/?who=sides

## The rule, now the same everywhere in the tab
What was there stays until what comes is here, then it goes in one step. Seen before: there in the next frames. Takes longer than 0.3 s: the old one gets lighter, slowly. Grey bars only where nothing was there yet.

## Found and fixed
| Where | What was wrong |
|---|---|
| All / Near you / Remote | rows faded at once, grey bars over the job, the page moved 16 px on a phone (base branch); a focus ring could come up after a click in Safari |
| After a resume changed | the next visit started from grey bars |
| Reload | the open job fell to grey bars for as long as our server took (1.6 s at 1500 ms) |
| Reload with a job open, phone | started from a grey list, then grey bars, then the job |
| Changing the search | everything went away for grey bars. Now "Looking for jobs" over the old list, with nothing to press in it |
| Opening a job and going back, phone | the whole page started at a third of its strength each time |
| First visit, phone | the list was pushed down after it was there |
| Phone, the offer | the facts under it moved 2 to 5 px when it came |
| Slow answers | new rows could snap from full to light and back |
| Kept lists | could be shown after somebody else signed in from another tab |

## Proof (invented people, this computer only)
- `scripts/frames_jobs.mjs`, every frame: first visit, second visit, reload, reload on a job, another tab and back, sort, kind of work, opening a job, show more, changing the search, Apply up to Sent. Server at 0, 400 and 1500 ms, 1440 and 390: all good in Chromium and WebKit.
- `scripts/test-switch-frames.mjs`: 48 of 48 in Chromium and in WebKit.
- `scripts/test-kept-lists.mjs`: 22 of 22 in both. Kept lists go after a change of search, resume, plan or applications; no row of one person shows to the next. Five of the first eleven fail on the code before.
- `scripts/test-job-feed-page.mjs`: Chromium 1558 of 1558, WebKit 1558 of 1558 too. `scripts/test-job-search.mjs` 588 of 588. Of the 83 of 87: both failing checks were old expectations (every press asks the server), rewritten. Three more at 1440 looked at the job before while the new one was on its way.
- `scripts/refresh_frames.py` on the home page, Tailor, the Builder and the dashboard: no flash. This was run because `assets/so-attrib.js`, which every page loads, was changed (a reload now finds its picture also when a tab or job was opened since the page came).
- Pictures looked at: 1440 and 390, four of them here.

## Not done, or not perfect
- WebKit here draws a frame only every 60 to 100 ms, so there it proves moves, grey bars and blanks, not strength from one frame to the next.
- First and second visit by address start with grey bars until our server answers: nothing was there before.
- On a wide screen a job not seen before keeps the old job beside the marked row until it is here. At 1500 ms that is 1.5 s, lighter from 0.3 s on.
- The soft change between the four top tabs itself belongs to lane flash-rest and is not judged here.
- The page test and the previews need `supabase/functions/_shared/job-feed/*.mjs` and `migrations/job_feed.sql` from `dash-join-1231` beside this branch. They are not committed here.

## To go live
Together: `account.html`, `assets/job-feed.js`, `assets/job-feed.css`, `assets/so-attrib.js`. No server change.

## For the owner to decide
Nothing.
