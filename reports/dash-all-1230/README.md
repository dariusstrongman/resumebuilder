# The whole new dashboard, joined (12-30)

Branch `cloud/dash-all-1230`. Not live, not merged, no pull request. Invented people, jobs and companies only; nothing was sent, bought, or asked of a live server.

## See it: one command

    sh scripts/dashboard_all.sh

Then open http://127.0.0.1:4800 and pick a person at the top: **new**, **no plan**, **ten-pack**, **Pro with applying and Autopilot on**. "Phone size" is beside it. Needs Node 22.

## What is joined
Started from `applications-2-1230` (9519a4a0). The newest commit of each lane is in.

| Order | Lane | Newest commit taken | Joined in |
|---|---|---|---|
| 1 | glide-account-1230 | 20226563 | a20adcf0 |
| 2 | glide-resumes-1230 | f2c853eb | addda657 |
| 3 | glide-panel-1230 | ff9fe2a0 | 65e80171 |
| 4 | glide-autopilot-1230 | 9fd88ae2 | c445d8b2 |
| 5 | glide-jobs-2-1230 (with apply-sheet-1230 in it) | 6b01631a | 252116db |
| 6 | glide-speed-1230 | dbf7445c | 4ee40200 |

Both sides were kept on every conflict. In `assets/apply.js` the board's cards, Stop all and side panel work together with the one-screen questions and `progress()`.

## The reviewer's fixes

| Lane | Fix | Done |
|---|---|---|
| all | One `glide.css` link, before the page styles | Yes. A fifth copy the review did not list was hidden in `job-feed.css` as an `@import`; removed |
| account | `.have .have__big` keeps its 14px | Yes, and a test measures the gap |
| resumes | Title like the others; "Your newest resume"; links 44px wide | Yes |
| resumes | "Tailor a resume" at the top right | No. Its lane left it out so there is one amber button |
| jobs | "Tailor and apply" is not an untrue button | Partly. It opens Tailor, then you come back and press Apply. The page says so under the button |
| jobs | No push to buy when the resume already fits | Yes, "Apply on their site" is the main button and tailoring is off |
| jobs | "This job did not load. Try again." | Yes. It keeps its address, no other job takes its place |
| jobs | "I have done this" 44px high | Yes |
| panel | "Waiting its turn" | Yes, on the card, in the side panel, in the circle and in `app-panel.js` |
| panel | Step order from `progress()` | Yes. Card, side panel and circle read the same step and the same words |
| panel | Look first, then "It went through" | Yes, in `app-panel.js` |
| panel | A question asks again for every company | Not in `app-panel.js`. The real question screen, which does remember, is the one people see |
| autopilot | `#autopilot` typed by hand opens the first screen | Yes |
| autopilot | Another person signed in in a second tab | Yes, `who` from break-apply was taken over: the page stops and asks to sign in again |
| autopilot | Same button shapes; one amber button at a time | Yes |
| autopilot | Title above the dark card, on the band | Yes |
| speed | One list of file versions | Yes, `window.ATS_V` in `account.html`; the early part and every loader use it |
| speed | Data saver: they still hear that a job needs them | Yes |
| speed | Middle of 5 runs, and the jump on Jobs | Yes, see below |
| one product | One list of tile colours | Yes, `assets/tile.js` |
| one product | Titles with the same class, size and height | Yes, one rule in `dash-bar.css` |

**One panel only.** The plan says the side panel is the `#apply/<id>` view and there is no second one. So `assets/app-panel.js` is joined, fixed and tested, but no page loads it.

## Found and fixed while joining
- The number on Jobs made its tab wider when it arrived and pushed the others. Both numbers now hang over their tabs.
- On a first visit the Jobs tab came only seconds later, and `#feed` showed Applications until then.
- "Add a job" (new person) and "3 saved" (Resumes) were dark words on the dark band.
- The line about Autopilot pushed the job list down. Its place is kept now.
- On a phone the line about Autopilot stood above a single open job.
- "Back to Autopilot" led to Applications when you came from there. The button now says where it goes.
- A refresh of Jobs showed the jobs, then grey boxes, then the jobs again. It now keeps what was on the screen until the new list is here.
- At 1024, which the Jobs lane had not tested, the facts of a job moved while loading.

## Tests
Last full result of each suite: **23,267 of 23,270**.

| | Chromium 1440 | Chromium 1024 | Chromium 390 | WebKit 1440 | WebKit 1024 | WebKit 390 |
|---|---|---|---|---|---|---|
| The joined page (new) | 91 of 91 | 91 of 91 | 91 of 91 | 85 of 85 | 85 of 85 | 85 of 85 |
| Applying | 225 of 225 | 225 of 225 | 225 of 225 | 222 of 223 | 222 of 223 | 225 of 225 |
| Jobs page | 500 of 500 | 500 of 500 | 506 of 506 | 499 of 500 | 500 of 500 | 506 of 506 |
| Autopilot, look | 125 of 125 | 125 of 125 | 125 of 125 | 125 of 125 | 125 of 125 | 125 of 125 |
| Autopilot, page | 147 of 147 | 147 of 147 | 147 of 147 | 147 of 147 | 147 of 147 | 147 of 147 |
| Applications board | 369 of 369 | 369 of 369 | 383 of 383 | 369 of 369 | 369 of 369 | 383 of 383 |
| Stacks, Past, band, plan badge | 90 of 90 | 90 of 90 | 90 of 90 | 82 of 82 | 82 of 82 | 82 of 82 |
| Dashboard | 420 of 420 | 419 of 419 | 422 of 422 | 414 of 414 | 414 of 414 | 422 of 422 |
| Plan and first steps | 182 of 182 | 182 of 182 | 183 of 183 | 182 of 182 | 182 of 182 | 183 of 183 |
| Plan and Settings look | 301 of 301 | 301 of 301 | 301 of 301 | 301 of 301 | 301 of 301 | 284 of 284 |
| Resumes look | 129 of 129 | 127 of 127 | 125 of 125 | 127 of 127 | 127 of 127 | 125 of 125 |
| app-panel.js (not loaded) | 193 of 193 |  | 192 of 192 | 193 of 193 |  | 192 of 192 |
| One-time setup | 110 of 110 | 110 of 110 | 110 of 110 | 110 of 110 | 110 of 110 | 110 of 110 |
| Saved resumes | 77 of 77 |  | 77 of 77 | 76 of 76 |  | 76 of 76 |
| Page of one job | 285 of 285 |  | 285 of 285 | 285 of 285 |  | 285 of 285 |
| Emails for a job | 1241 of 1241 |  | 1241 of 1241 | 1241 of 1241 |  | 1241 of 1241 |

**The three misses, all WebKit.** Twice "the line and the day" (Applying) and once "Resumes work meanwhile" (Jobs) used a fixed wait of 0.4 or 0.2 seconds that was too short on a busy machine. The tests now wait for the event itself; their parts then passed: 3 of 3 at each width, and the Jobs parts it can be in.

**Good to know**
- The full run of both browsers was followed by one change in the page (a refresh of Jobs, below). After it, the joined page, Applying, Jobs, Autopilot's look and the setup ran again in full in both browsers. The other suites were not repeated.
- In that full run the first 15 parts of Applying in Chromium at 1440 found no job list, all at the same time. I did not find out why. The same parts passed right after, and in both other full runs.

`node scripts/test-dash-all.mjs` runs all page tests in pieces, side by side (about 25 minutes for each browser; `--browser`, `--width` and `--only` narrow it). WebKit is WebKitGTK here, not Safari on an iPhone.
`scripts/test-dash-joined.mjs` is new: what only the joined page can get wrong.

**Old tests that had to change, and why**

| Test | Why |
|---|---|
| Autopilot look and page | Its tab is now the bar's; the title stands over the card; a new person first sees what it is (reviewer) |
| Apply page | A waiting job says "Waiting its turn" and claims no step (plan); "My jobs" is the board; at 1024 the main button stands under the title, because that column is about 550px wide |
| Applications page | Two questions stand on one screen now, so "Next" is gone |
| Jobs page | A size of 43.99997px counts as 44; after a refresh it waits for the new list, not the kept picture of the old one |
| Account | The contrast check now knows the dark band behind the title |
| Resumes | "Your newest resume"; positions are measured after the page has slid in |
| Dashboard | Late resume names show an empty place, not a name that changes; the public website's account link is checked only above 1100px, where it exists |
| Side panel | The step words are those of the plan |

Not run in WebKit, because WebKitGTK cannot be asked for them: reduced motion and data saver.

## Speed
Slowed phone, 390 wide, Chromium, middle of 5 runs. "Before" is the Jobs branch without the speed lane.

| | Before | Now | Limit |
|---|---|---|---|
| Jobs is up | 4,502 ms | 3,897 ms | 2,500 |
| KB until it is up | 487 | 435 | 400 |
| Requests | 74 | 69 | 50 |
| Resumes is up | 2,995 ms | 2,825 ms | 2,500 |
| Layout shift, Jobs, returning member | not measured | under 0.02 | 0.02 |

In both five-run columns the measured member had not seen Autopilot before; for that one first visit the list still moves once (0.183, before 0.632).

## Open
1. **Jobs is still slower than its limit on a slow phone.** What is left is many small files and one call after the other. That needs bundling.
2. **"Tailored N of M" is left out**, as in the Jobs lane: nobody can know that number before the resume is written.
3. **"Pro fills in and sends it for you" is off** until launch day: `window.ATS_APPLY_LAUNCHED = true`.
4. **The live job server has to send `posting`** for "About this job". This repo's copy does not. Without it the page shows the requirement lines and a link.
5. **Before Autopilot is switched on:** the rest of `break-apply-1230` and `break-autopilot-1230` with the reviewer's points. Only the `who` guard is in here.
6. New mail does not move an application up by itself. No mail data is stored with a job.
7. Not tried on a real iPhone or against a real server.

## Pictures
`pictures/<person>-<width>-<tab>.jpg`: four people, 1440 and 390, 45 pictures. The tab `job` is one open job on a phone. The newest resume shows another invented person's page, because every download in the test world gives the same sample file.
