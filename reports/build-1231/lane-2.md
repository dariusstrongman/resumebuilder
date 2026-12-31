# Lane 2: Jobs

Branch `cloud/build-2-1231`. Files: `assets/job-feed.js`, `assets/job-feed.css`. `assets/tile.js` did not need a change.
Every picture: **left the approved master, right the real page** with invented people. The master shows its own invented jobs, so names and numbers differ.

| | |
|---|---|
| Pro, 1440 | ![](lane-2/1440-pro.jpg) |
| 10-pack, 1440 | ![](lane-2/1440-pack.jpg) |
| Pro and no plan, 1024 | ![](lane-2/1024-pro.jpg) ![](lane-2/1024-free.jpg) |
| Phone, list and job | ![](lane-2/390-pro.jpg) |
| Phone, no plan | ![](lane-2/390-free.jpg) |
| Scrolled down | ![](lane-2/1440-down.jpg) |
| Applying, Sent | ![](lane-2/1440-run.jpg) ![](lane-2/1440-sent.jpg) |
| 0 left this month | ![](lane-2/1440-zero.jpg) |
| Phone, applying and 0 left | ![](lane-2/390-run.jpg) |

## What is built
- **Two panels.** From 901 px the list and the job fill the screen and scroll on their own. Title, ring and button stay in view, with a line under them once the job is scrolled. A phone shows one of them and the page scrolls.
- **List.** Three short lines a job, match and miles on the right, a blue dot for new today. "1 to 7 of 102 jobs" under it: a press goes one screen down, the next 30 come on the way, at the end back to the top. Not there when all fit, and not on a phone.
- **A press selects at once** (when the mouse goes down). Up, Down, J and K. A key held down asks our server only for the job they stop at.
- **Sort is a dropdown.** Newest, Best match, and Closest as soon as the server says `sorts: [..., 'near']` (lane 3).
- **Search as small buttons under the title.** Each opens Change search. They show the new filters too: hours, level, posted, hidden.
- **Job page in the approved order:** tailoring strip, facts with signs, About this job, Save, You have, They also ask for, Checked against.
- **Tailoring strip.** One block for each thing they ask for, one short line of price. The same size at 46, 3 and 0 left, with a pack and without a plan, on and off. When an application starts, the strip says so in the same room.
- **Used up.** At 0 left without a pack, tailoring is off by itself, says "$1 until Jan 19", and the button says "Apply". Turned on by hand: "Tailor for $1 and apply". Turned on while it was included: off again when the next one costs money.
- **Save** says "Saved to your list" with Undo.
- `jobs()` for the jump box: `{ id, title, company, place, pct }`.
- `years`, `license` and `unlisted` from lane 3's server are shown when they are sent. Until then it works as before.

## NEEDS
- **NEEDS LANE 1:** `account.html`, `offer:` in the Jobs part. The day the 50 come back is missing. Until it is there the strip says "$1 for this one". Last part of the line, instead of `{ kind: 'one', pack: ... }`:
  `{ kind: 'one', until: isPro ? (function() { var f = new Date(getCapWindowStart(sub.current_period_start, sub.plan)), n = new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + 1, new Date(sub.current_period_start).getUTCDate())), e = new Date(sub.current_period_end); return fmtDate(n < e ? n : e).replace(/, \d{4}$/, ''); })() : '', pack: (/\$\d+/.exec(document.querySelector('#packSell .buy__price strong').textContent) || [''])[0] }`
- **NEEDS LANE 1:** `glide.css`, the letter tile is light for every company in the master: `.g-tile{background:#F9FAFC;box-shadow:0 0 0 1px #10182814,0 1px 2px #1018280d;color:#3A4661;font-weight:700}`. Jobs has it already; lanes 4 and 5 stopped colouring theirs too.
- **NEEDS LANE 1:** `scripts/test-dash-joined.mjs`, "one company, one colour" still wants a coloured tile. It should want the same light tile on Jobs, Applications and Autopilot.
- **NEEDS LANE 1:** `account.html`, `early(n)`: a refresh shows the kept Jobs page for a moment without its styles, because the file is only preloaded. It was so before this build too. The line: `l.rel = /\.css$/.test(n) ? 'stylesheet' : 'preload'; if (l.rel === 'preload') l.as = 'script';`
- **NEEDS LANE 4:** `scripts/test-apply-page.mjs`, three checks on places: "You press Send" stands in `.jf-deed` now, and the ring stands left of the main button, both beside the title, also at 1024. I changed these three lines, take them at the join.
- **NEEDS LANE 3:** at the join `scripts/test-job-feed-page.mjs` has a conflict in the search parts: take lane 3's lines for the search, mine for the sort (`sortBy`), the strip and the order.

## Left different on purpose
1. **The full pay in the facts** ("$56,000 to $64,000 a year"). The master shortens it. In the list it is short like the master, and a screen reader hears it in full. The rule says that checks on prices do not change.
2. **Best match stays the first order.** The master opens with Newest. That is what the page asks the server, not a look.
3. **Buttons are 44 px high**, the master draws 40 (LANES.md). **No gradients** on buttons, strip and tile (LANES.md).
4. **All / Near you / Remote and kinds of work** stand quietly over the first job and scroll away with the list. The master has no place for them.
5. **The light behind the chosen row slides for 0.16 s.** In the master it jumps. An existing check asks for it.
6. **On a phone no row is marked in the list**, because no job is open there. "All jobs" stays in sight while the job scrolls.
7. **While an application runs the strip tells how it stands**, with "See it". The master leaves the offer there, switched off.
8. **The circle has four parts**, one for each step our server reports. The master draws one line that guesses the half of a step.
9. **What the master does not draw and the page has:** the state of a job in its row (Saved, In line, Sent), few details, similar job, above or below the level, the free limit with Go Pro, "Not clear on your resume", how the form is sent, Checked against. The fuller sentence for a job where tailoring does not help. Find jobs like this and the foot of the page, below the screen.
10. **A match under 40% is grey** in the list. The master has no such job; green is only for a good match.
11. "Full time" stands as the server sends it, the master writes "Full-time".

## Tests
On the last code of this branch, with dash-build-1231 and build-1-1231 merged, Chromium:

| Test | 1440 | 1024 | 390 |
|---|---|---|---|
| Jobs page (`test-job-feed-page`) | 770 of 770 | 770 of 770 | 774 of 774 |
| The master's tests on the real page (`test-jobs-master`) | 101 of 101 | 101 of 101 | 83 of 83 |
| `test-premium` | 60 of 60 | 60 of 60 | 57 of 57 |
| `test-about` | 114 of 114 | | |

`smooth` alone: 15 of 15 at 1440 and at 1024. At 390 12 of 12 in five runs of six; once the first press on a job took a frame of 100 ms at a quarter of the speed (limit there: 84).

Beside my lane, on the code just before the last merge (which brought only a report and server files):
- `test-apply-page` 753 of 753 and `test-dashboard` 1,261 of 1,261 at the three widths, `test-apply-final` 156 of 156, `test-apply-break` 62 of 62 (1440), `test-private-words` 153 of 153, `test-apply-sheet` all 76 at 1440.
- `test-apply-sheet` at 390: 71 of 72 while many tests ran side by side ("five at once": no job to apply to). Alone, three times: all good.
- **`test-dash-joined` 96 of 97 at each width.** The one that fails is "one company, one colour": it still wants a coloured tile (NEEDS LANE 1).
- **WebKit was not run:** it is not installed on this machine.

Changed with the look, none removed: where the test looks for the sort, the order of the job page and the words of the strip, now those of the master. The two bars became the blocks: the test counts how many are shown, can be shown and are missing. New: `scripts/test-jobs-master.mjs`, the master's `st`, `ls`, `lx`, `ph`, `tl` and the Jobs part of `sm` on the real page, also in `test-dash-all.mjs` as `master`. `smooth` measures frames on a processor slowed 4 times, so run it alone: `node scripts/test-jobs-master.mjs --only smooth`.

## Open points
- **WebKit** has to run once at the join.
- **The day in "$1 until Jan 19"** waits for the line in `account.html`. The tests give it to the page by themselves.
- **Tried together with lane 3** (build-3-1231, not merged here): its panel opens over the list, closes, saves, and Closest shows up by itself. In that try "Under a mile" stood once after "12 miles". The stand-in of the preview reorders jobs, so this may not be the server: lane 3 should look at it on its own server test.
- **First visit on a phone:** when the search buttons need two lines, the list moves down once. From the second visit on their room is kept.
- **A phone turning from the list to a job** needs up to 5 frames on a processor slowed 4 times, everything else 3. At full speed that is about one frame.
- **Very long company names** are cut in the row, the town stays readable. The job shows the full name.

LANE COMPLETE
