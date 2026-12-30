# Autopilot: the exact calls

Base address, sign-in, origin and the errors 401, 403, 429, 5xx: as in DASHBOARD-CALLS.md. Everything here is off until two switches of ours are on: Autopilot at all, and the hiring system.

**`GET status`** gets one more field: `autopilot: true | false`. False or missing: show nothing about it.

## The calls

| Call | Body | Answer |
|---|---|---|
| `GET autopilot` | | the state, see below |
| `PUT autopilot` | `{ rules, kit, applied }` (any of them) | `{ ok: true, state }` or `{ ok: false, field, reason }` |
| `POST autopilot/fits` | `{ rules }` | `{ ok: true, fits, sendable, capped }`. Saves nothing |
| `POST autopilot/first` | `{ out: [ids] }` | `{ ok: true, jobs: [up to 5] }`. Sends nothing. `out` leaves those out for good and the next ones come |
| `POST autopilot/start` | `{ words, version, out: [ids] }` | `{ ok: true, state: 'running' }` or `{ ok: false, reason }` |
| `POST autopilot/pause` | | `{ ok: true, state: 'paused', sending: { id, title, company } \| null }` |
| `POST autopilot/resume` | | `{ ok: true, state: 'running' }` or `{ ok: false, reason }` |
| `POST autopilot/withdraw` | | `{ ok: true, state: 'new', sending }`. The consent ends. Rules and record stay |
| `GET autopilot/log?before=` | | the record, see below |
| `DELETE me` | | everything, Autopilot too. Nothing new for the page |

### `GET autopilot`

```json
{ "ok": true, "state": "new",
  "rules": null,
  "start": { "titles": [], "place": "Plano, TX", "miles": 25, "remote": "also",
             "pay": null, "pay_unit": "hour", "pay_unknown": false, "shifts": [], "shift_unknown": false,
             "hours": [], "hours_unknown": false, "skip": [], "match": 60, "most": 3 },
  "maxDay": 3,
  "kit": { "resume": "Sam Sample Resume.pdf", "at": 1798672000000 },
  "words": "I authorize ATSHack to find and submit ...", "version": "2026-12-30",
  "agreed": null,
  "today": { "sent": 0, "waiting": 0, "skipped": 0 },
  "note": "" }
```

`state`: `new` (no consent), `paused` (by them or by us), `running`. `agreed`: `{ version, at }` or null. `note`: one plain sentence when we paused it ourselves, or when a hiring system is resting. `words`: always show the text from here, never one of your own.
`rules: null`: nothing saved yet, fill the form from `start`. `start` knows only the place from the setup and sensible defaults: take title and pay from the job search.

### rules

| Field | Values |
|---|---|
| `titles` | 1 to 5 of `{ title, level }`. `level`: `any`, `intern`, `entry`, `lead`, `manager`, `director`. A plain text counts as level `any` |
| `place`, `miles`, `remote` | `miles` 5, 10, 25, 50 or 100. `remote`: `no`, `also`, `only`. `place` may be empty only with `only` |
| `pay`, `pay_unit` | lowest pay, `hour` or `year`; null = any pay. A range fits when its top reaches it |
| `shifts` | any of `day`, `evening`, `night`, `weekend`; empty = any |
| `hours` | any of `full`, `part`; empty = any |
| `pay_unknown`, `shift_unknown`, `hours_unknown` | **true = also jobs that do not say it.** False when missing |
| `skip` | company names, 100 at most |
| `match` | lowest match percent, 0 to 95. A job without a percent fits only at 0 |
| `most` | a day, 1 to `maxDay`. A ceiling, never a goal |

`PUT` answers for a wrong one: `{ "ok": false, "field": "miles", "reason": "fields" }`. `field` is the name above, for titles `titles`.

**A change while it runs counts from the next job on.** What is already in the line and not started is looked at again under the new rules, and taken out when it no longer fits. Nothing pauses, no new consent.

### kit

What an application is made of, because nobody is there to press: `{ "profile": {...}, "resume": {...}, "resumeText": "...", "saved": {...}, "country": "US" }`: the fields of the same name you put into an application for `POST jobs`. Facts and saved answers are the ones the setup keeps (`PUT me`, `PUT answers`); do not send them again. Send the kit before `first` and again when the resume changes.

### applied

`[{ url, company, title }]`, 1,000 at most: what the person has in the job tracker as applied, and what they marked as closed or not wanted. These are never picked. Send it with the kit and whenever you open the page. What this server sent itself it knows.

### `POST autopilot/fits`

`{ "ok": true, "fits": 212, "sendable": 41, "capped": false, "out": [{ "rule": "pay", "count": 140 }, { "rule": "match", "count": 30 }] }`. `out`: which rule left out how many of the jobs the search found, the biggest first, so you can say "140 more do not name a pay". Rules: `level`, `exact` (similar title or farther away), `remote`, `distance`, `pay`, `shift`, `hours`, `company`, `match`. `sendable`: on a system that is on, and not applied to before. It is not a promise: whether a form asks for something new shows only on the form. `capped: true`: say "more than". One count at a time per person: a second one before the answer gets `{ ok: false, reason: 'often' }`.

### `POST autopilot/first`

```json
{ "ok": true, "jobs": [{ "id": "4711", "title": "Data Center Technician", "company": "Example Hosting", "place": "Plano, TX", "miles": 6,
  "remote": false, "pay_min": 24, "pay_max": 29, "pay_unit": "hour", "shift": "Days", "hours": "Full time", "pct": 78,
  "url": "https://boards.greenhouse.io/example/jobs/4711" }] }
```

An empty list is an honest answer: nothing fits right now. `{ ok: false, reason: 'rules' | 'kit' }`: that is missing.

### `POST autopilot/start`

`words` and `version` exactly as `GET autopilot` gave them, after the person ticked the box. We keep the words, the version, the time and the rules of that moment. `first` and `fits` can also answer `{ ok: false, reason: 'search', why: 'place' | 'title' | 'pay' | 'busy' | 'server' }`: the search did not take it, `place` means we do not know that place.

Reasons for `start`: `words` (not ours: load again), `rules`, `kit`, `first` (the list of 5 was not asked for with these rules), `off`. `resume` can also say `agree`: no consent on file, or the words have changed since; then show them again and call `start`.

### `GET autopilot/log`

```json
{ "ok": true,
  "sent": [{ "id": "7f…", "title": "Data Center Technician", "company": "Example Hosting", "place": "Plano, TX", "at": 1798672000000,
             "state": "sent", "proof": "Thank you for applying", "copy": true, "picture": true }],
  "yours": [{ "id": "8a…", "title": "NOC Technician", "company": "Sample Networks", "place": "Dallas, TX", "at": 1798671000000,
              "reason": "question", "say": "It asks something only you can answer.", "url": "https://…", "can": "answer" }],
  "skipped": [{ "title": "Systems Technician", "company": "Demo Corp", "at": 1798670000000, "reason": "closed", "say": "The job is closed." }],
  "going": [{ "id": "9b…", "title": "…", "company": "…", "state": "queued" }],
  "more": null }
```

Newest first, 50 at a time. `more`: the value for `before`, or null. `sent[].state`: `sent` or `not confirmed`; not confirmed is never counted as sent and never tried again. `id` is the application's number for `jobs/:id/copy` and `jobs/:id/picture`.

`can: "answer"`: the card is still on our server, open it with the calls you have (`GET jobs`, `answer`, `send`). `can: "open"`: only on the company's page, `url`. A card turns from `answer` to `open` after 7 days.

## The reasons

Always show `say`; use the code only for icons and groups.

| `yours` | Means |
|---|---|
| `question` | an answer we do not have |
| `sign` | a signature, a release, an agreement |
| `about-you` | criminal record, health, or who somebody is |
| `code` | the company emails a code |
| `check` | a "are you human" check |
| `account` | the company wants an account or a sign-in |
| `by-hand` | this company takes no applications from a server |
| `look` | we could not read the whole form, or a rule of ours stopped it |

| `skipped` | Means |
|---|---|
| `closed` | the job was gone |
| `before` | they applied there before, or it was sent already |
| `twice` | same company and same title as one before |
| `rules` | no longer fits after the rules changed |
| `system` | that hiring system is resting or off |
| `stopped` | paused or consent withdrawn before it went out |
| `trouble` | our own problem, nothing was sent |

Jobs that never fitted the rules are not listed.
