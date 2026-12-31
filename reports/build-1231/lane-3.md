# Lane 3: Search and server

**State:** in work. The three things lanes 2 and 5 wait for are in this branch.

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
