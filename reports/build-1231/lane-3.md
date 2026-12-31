# Lane 3: Search and server

**State:** done. Branch `cloud/build-3-1231`. Nothing is installed on a server and no switch was changed.

## `count` with the best three
`ask({ action: 'count', best: true, prefs })`, `prefs` as for `save`. Saves nothing.
```
{ ok, total, types: [{ title, count }], jobs: [up to 3 rows, as in "list": id title company place remote miles pay_min pay_max pay_unit pct ...],
  also: ['Key holder', ...]        titles from the resume that are not in the search (left out when there are none)
  nopay: 7                         how many of total do not say what they pay, when a lowest pay is asked
  hides, back: { pay, keep_no_pay, hours, level, days, never }      back = exactly what comes back without that filter
  checking: 40 }                   instead of jobs: ask the same again, the numbers are already right
```
`jobs` are the first three of the list this very search would show, in the same order with the same match. A free member is only told of the free jobs of today.

## `sort: 'near'`
`ask({ action: 'list', sort: 'near' })`, Pro only like `new`. Closest first over the whole search, page by page, remote jobs after them. The answer says `sorts: ['best', 'new', 'near']`: show "Closest" only when it stands there (it is missing without a city, for only remote, and on the server of today).
Also new in `list`: `knows` (what this server can do), `also`. In `job`: `job.years` ("2+ years") and `job.license` ("RN license"), '' when the posting does not say.

## `ATSJobSearch.dial(o)`
```
var d = ATSJobSearch.dial({ label: 'How far', value: 25, min: 1, max: 250, slide: 150, after: 'miles', change: function (v) { ... } });
var p = ATSJobSearch.dial({ label: 'Lowest pay', value: null, min: 0, max: 400, slide: 100, before: '$', after: 'an hour', empty: 'Any', parts: true, aside: hourYearButtons, change: f });
p.use({ value: 50000, max: 900000, slide: 250000, step: 1000, after: 'a year', parts: false });     // hour to year
d.node, d.input, d.value(), d.set(v), d.ok(), d.bad('words')
```
`value` is null when `empty` is given and nothing is typed. `change` comes at most once a frame. It needs `job-search.js` and `job-search.css`.

## What is built
- **Change search** is the master's panel: jobs as tags, "Your resume also fits", place, near or remote, any distance from 1 to 250, any pay up to 400 an hour or 900,000 a year, keep jobs without pay, More filters, the live count with a bar for each job, "Pay hides N", the best three, Start over.
- **A new person** gets the same form as a page of its own.
- **One result:** count, bars, best three, "hides", list and tab number come from the same search in the database.
- **On the server:** the search used to look farther away when a filter left few jobs, so asking for more pay could show *more* jobs. Now only a rare job widens the search, never pay or a filter.
- With a lowest pay, jobs that list it stand first, inside the chosen distance. An empty city is taken and shows only remote jobs.
- **An older server** (today's live one): the panel leaves out the count, More filters and free distances, and offers 10, 25, 50 and 100 miles. It learns this from the server's answer.
- Kept: every field error, not saved, signed out, server busy or away, towns while typing, up to 6 jobs, pasted lists, Clear my search with Undo (now with the filters too), a late list does not close it. New: it closes when the person goes to another tab.

## Pictures (left the master, right the real page)
[1440 open](lane-3/1440-open.jpg), [filters](lane-3/1440-filters.jpg), [pay nobody lists](lane-3/1440-pay.jpg), [1024 filters](lane-3/1024-filters.jpg), [390](lane-3/390-panel.jpg), [390 city](lane-3/390-city.jpg).
Only on the real page: [no plan and 10-pack](lane-3/plans.jpg), [older server, new person, search cleared](lane-3/real-only.jpg), [new person at 1440](lane-3/first-search-1440.jpg).

## Different from the master on purpose
1. "Clear my search" stands after "We keep this search for next time." (on a phone at the end of the panel). It makes our server forget the search and has to stay. "Start over" only empties the panel and keeps the first job and the city.
2. Small buttons have an invisible 44 px box around them, minus and plus are 44 px. Rows of chips stand 3 px farther apart for that.
3. The title bar on a phone is 57 px high, not 33, so the close button can be hit. "Start over" and "Change" stand level with the words beside them (5 px lower in the master).
4. Minus is grey at the lowest number, plus at the highest.
5. What grows or shrinks in the form glides; the master jumps there.
6. The focus starts on the title, not on the close button (a fault named in GAP.md).
7. A free member sees only today's free jobs under "Best right now", never others.
8. The city field on a phone has 16 px letters, or an iPhone zooms in.

## Tests
| Test | Result |
|---|---|
| `test-job-search` (new: ci, fi, py9, the search part of sm, older server, trouble, plans) | 1440, 1024 and 390: 294 of 294 each, after the last merge |
| `test-one-result` (new: the walk 0 to 900k on the server, best three = list, closest, city, years, license) | 1,288 of 1,288, also with `JOB_FEED_HOME=server` |
| `test-filters` 344, `test-job-feed` 274, `test-inside` 147, `test-match-number` 365, `test-job-types` 83, `test-words` 36, `test-about-server` 12, `test-applied-out` 96, `server/job-feed/test.mjs` 45, `test-keep.sh` 50 | all pass |
| `test-job-feed-page` | 1440: 766 of 766, 390: 770 of 770 |
| `test-dash-joined`, 1440 | 99 of 99 |

**Not run: WebKit.** It is not on this machine. Please run `test-job-search --browser webkit` before release.
In `test-job-feed-page` the lines about the search form follow the new panel. One title is a tag now, an empty city disables the button and says why, and the words are "We keep this search for next time." The page tests of the panel take 51 ms as the worst frame at a quarter of the processor. The one exception is closing it: 250 ms until lane 2 has the line below.
**Speed**, 600,000 invented jobs on a local Postgres 16, 12,400 fits: list 173 ms (before 170), count 127 (127), best three 167 more, closest 168.

## Install and undo of the server part (not done)
1. Install as written in `server/job-feed/install-filters.sh`. It keeps the old program first, then puts in the program and the database functions together.
2. Undo: `sudo bash /opt/job-feed/keep.sh undo filters`. The database functions stay. Checked: the program of `main` passes `test-job-feed` 274, `test-job-types` 84, `test-inside` 141 and `test-applied-out` 96 on them.
3. The new functions also went over the ones of search-filters-1230 without an error.
4. Page and server can go live in either order.
5. After the install one check by hand: a search without filters shows about as many jobs as before. With a lowest pay it can show fewer, because it no longer looks farther away for that reason.

## For the others
NEEDS LANE 2: in `ATSJobSearch.make({ ... })` add `close: function () { editing = false; if (behind) renew(); var c = head.querySelector('.jf-change'); if (c) c.focus({ preventScroll: true }); },` (the list is still there, so it need not be drawn again)
NEEDS LANE 2: `chips(p)`: without `p.place` say "remote only", not "within 25 miles of"; and no "Look within 50 miles" then.
NEEDS LANE 2: "Experience" and "License" from `r.job.years` and `r.job.license` when they are strings ('' is "Not listed").
NEEDS LANE 1: `ask` in `account.html` hands over the header `Retry-After` of a refused question as `after` (seconds) on the answer.
NEEDS LANE 2: `ask` in `job-feed.js` puts it on the error: `e.after = r && r.after;` before `throw e`. The panel reads it already; that path can only be tested once both lines are in.
Lane 5: `ATSJobSearch.dial` needs `job-search.js` and `job-search.css` on the Autopilot tab too, also when Jobs was never opened.

## Open points
- A search that finds nothing cannot be saved, as in the master ("Nothing fits yet"). Before, it could.
- The panel asks for the best three with every count. Two counts run at once on the server; when it is busy the panel says "Counting" and asks again, however often it takes. It waits `e.after` seconds when the error has it, else 1 second.

LANE COMPLETE
