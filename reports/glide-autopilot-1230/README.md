# Autopilot in the Glide look (12-30)

See it locally (one command, invented people and jobs, nothing is sent), then open http://127.0.0.1:4610/

    npm i --silent --no-fund --no-audit --prefix .job-feed @electric-sql/pglite && node scripts/autopilot_preview.mjs

It is still switched off: nothing is loaded or shown unless the server's status says `autopilot: true`.

## What changed
- **Its own tab**, between Applications and Resumes, only when the server says yes. From the second visit on it stands there from the first paint.
- **Dark band on top**: on, paused or done for today; the number sent today; the daily limit; one button, Pause or Turn on. Every number comes from the server. Without a number it says "No number for today yet".
- **True at every moment**: an answer that was on its way when Pause was pressed is thrown away (before, it could show "on" again). Offline or no answer: "This is how it stood at 7:37 PM."
- **Order**: Should we send these? / You could finish these / going out / not sure / sent / skipped (folded) / the rules with Change. The two lists have one main button each, and it keeps its place while you answer.
- **First visit**: one screen with what it does, what it can not do, what we never do, and one button.
- **Setup**: the steps slide, the foot with the live count keeps its height, and the numbers for the three ways have their place before they arrive.
- **States**: plan ended (with a link to Plan), permission changed, nothing yet, limit reached, slow, offline, no answer, 0 and 60 rows (long lists start with 8), very long titles.
- When nothing new came from the server, nothing is drawn again. The keyboard focus stays where it was.
- "Show older ones" no longer loses the older ones at the next refresh.
- WebKit, keyboard only: with Tab the permission now scrolls into view before the box. This failed at 390 on the starting branch too. The rule itself is unchanged.
- An unknown place could get through when Save was pressed right after a live count: the server's "too often" was taken for a yes. Now it is asked again. The starting branch has this bug, and its old test fails on it when run without `--shots`.

The permission text still comes from the server only, and the "What we never do" list is unchanged; tests compare both word for word. The server calls are the same ones. One is made sooner: coming back to the page asks again at once.

Small wording changes outside those two: "Nothing new is sent while it is paused" (one can already be on its way), and while paused the first list says nothing goes out.

Files: `assets/autopilot-page.js`, `assets/autopilot-page.css`, `assets/autopilot-early.js` (new, small), a few lines in `account.html`, the preview and tests, and two arrow keys in the test driver `scripts/dashboard_world.mjs`.

## Tests
WebKit here is WebKitGTK, not Safari on a real iPhone. Layout shift is measured in Chromium; WebKit has no such number, so there the tests compare positions.

| | Chromium 1440 | Chromium 390 | WebKit 1440 | WebKit 390 |
|---|---|---|---|---|
| `scripts/test-autopilot-page.mjs` (was there) | 147 of 147 | 147 of 147 | 147 of 147 | 147 of 147 |
| `scripts/test-autopilot-look.mjs` (new) | 125 of 125 | 125 of 125 | 125 of 125 | 125 of 125 |

Also the new one in Chromium at 1024: 125 of 125. The only change to the old test is a `--lane` option, so WebKit runs side by side. The old test is green with and without `--shots`.

Neighbours, compared with the untouched starting branch. They fail there too, in the same places:
- applications page: 2 of 206 fail, both on layout shift at the first visit
- apply page: 2 of 383 fail ("Stop all")
- job feed page: 8 of 888 fail
- dashboard: many fail, for example it still expects the name "My jobs". One more failed once with this branch (WebKit 1440, "saved, and the job shows the new words"); it did not come back in two more runs.

## Open
1. **#autopilot typed by hand** still opens setup for someone new, because the existing tests expect it. The tab opens the first screen, `#autopilot/about`. So do not link new people to plain `#autopilot`.
2. **For the bar lane**: if the bar brings its own tab, give it `data-tab-name="autopilot"`. This page then uses it and only sets its link; selecting it and the arrow keys are then the bar's job.
3. **Six tabs on a phone** fit at 390 with smaller letters. That rule can go when Plan and Settings move under the picture.
4. **"Done for today"** stands under "Autopilot is on" and does not replace it, because the existing tests expect that title.
5. The first time ever on a browser, the tab appears when the server has answered, so the tabs beside it move once.
6. Not tried against the real server or on a real phone.

## Pictures
`<browser>-<width>-<state>.jpg` in this folder. Start with `chromium-1440-on.jpg`, `chromium-390-on.jpg`, `chromium-1440-first-visit.jpg`.
