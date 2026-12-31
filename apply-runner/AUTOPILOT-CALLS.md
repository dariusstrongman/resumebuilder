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
             "pay": null, "pay_unit": "hour", "shifts": [],              "hours": [], "unsaid": "ask", "skip": [], "match": 60, "mode": "hybrid", "alone": 85, "most": 3 },
  "maxDay": 3,
  "kit": { "resume": "Sam Sample Resume.pdf", "at": 1798672000000 },
  "words": "I authorize ATSHack to find and submit ...", "version": "2026-12-30.2",
  "modes": { "auto": "...", "hybrid": "...", "review": "..." },
  "agreed": null, "agree": false,
  "today": { "asking": 0, "sent": 0, "waiting": 0, "skipped": 0, "yours": 0 },
  "note": "" }
```

`state`: `new` (no consent), `paused` (by them or by us), `running`. `agreed`: `{ version, at, mode, alone }` or null. `note`: one plain sentence when we paused it ourselves, (plan ended, account locked, the plan could not be checked for a day; for more than 30 minutes it stays `running`, says so here and sends nothing until there is an answer, new consent words), or when a hiring system is resting. After such a pause the person presses resume. `words`: always show the text from here, never one of your own.
`rules: null`: nothing saved yet, fill the form from `start`. `start` knows only the place from the setup and sensible defaults: take title and pay from the job search.

### The three modes

| `mode` | The sentence (`modes` in the state has it) |
|---|---|
| `auto` | Every job we can send that fits your rules is sent without asking you. |
| `hybrid`, the default | Strong matches are sent without asking you. The other jobs that fit wait for one tap. |
| `review` | Nothing is sent before you tap it. |

`alone` is the "send by itself" percent of `hybrid`, from `match` to 100, 85 when missing. "Today: about N would go by themselves, M would ask you" comes from `fits`: `modes: { auto: { alone, ask, out, later }, hybrid: {...}, review: {...} }`: by themselves today, a question today, left out by this mode (only `auto`: the posting leaves something unsaid), later because of the day's ceiling or the 10 questions. The four always add up to `sendable`, and `fits` and `sendable` are the same for every mode. Questions already waiting are not in it (`today.asking`). It has all three for the rules you sent, so each card can show its own line.

**Switching:** `PUT` with the new mode; nothing pauses. A freer mode (review < hybrid < auto, and also a lower `alone` or `unsaid: apply`) needs the consent again: `PUT` answers ok, and `GET autopilot` says `agree: true`. Until the person ticks the words again (`start`, no new list of five needed) it works as they agreed before. Show that, do not hide it. Stricter needs nothing and counts at once: a job in the line that would now wait goes back to `asks`.

**What waits for a tap** stands in `asks` of the log's first page: `[{ id, title, company, place, miles, remote, pay_min, pay_max, pay_unit, shift, hours, pct, url, at, till, yes, unsaid: ['pay'], why }]`. `why` is the sentence to show: "They do not say the pay." or "70% match, below your 85%." At most 10 at once, each for a week. They are filled up also when the day's ceiling is used; what is tapped then goes out the next day. `yes: true`: tapped, on its turn.

| Call | Answer |
|---|---|
| `POST autopilot/yes` `{ ids: [...] }` | `{ ok: true, ids }`; reasons `paused`, `gone`, `off`, `plan`, ... They go out one after the other, inside the day's ceiling |
| `POST autopilot/no` `{ ids: [...] }` | `{ ok: true, ids }`. Never offered again |

### rules

| Field | Values |
|---|---|
| `titles` | 1 to 5 of `{ title, level }`. `level`: `any`, `intern`, `entry`, `lead`, `manager`, `director`. A plain text counts as level `any` |
| `place`, `miles`, `remote` | `miles` any whole number from 1 to 250. `remote`: `no`, `also`, `only`. `place` may be empty only with `only` |
| `pay`, `pay_unit` | lowest pay, `hour` or `year`; null = any pay. A range fits when its top reaches it |
| `shifts` | any of `day`, `evening`, `night`, `weekend`; empty = any |
| `hours` | any of `full`, `part`; empty = any |
| `unsaid` | what if a posting does not say the pay, the hours or the shift you have a rule for? One answer for all three. `ask` (when missing): it waits for one tap; in `auto`, where nobody is asked, it is left out. `skip`: left out. `apply`: apply anyway, freer, so it needs the consent again. A stated value that breaks a rule is always a no |
| `skip` | company names, 100 at most. Rather one too many: the name anywhere in the company's as whole words, spaces and hyphens do not count ("Walmart" is "Wal-Mart Stores"), and the company's corner of the hiring system |
| `mode`, `alone` | see above |
| `match` | lowest match percent, 0 to 95. A job without a percent fits only at 0 |
| `most` | a day, 1 to `maxDay`. A ceiling, never a goal. Sent and not confirmed count, skipped and left to the person do not |

`PUT` answers for a wrong one: `{ "ok": false, "field": "miles", "reason": "fields" }`. `field` is the name above, for titles `titles`.

**A change while it runs counts from the next job on.** What is already in the line and not started is looked at again under the new rules, and taken out when it no longer fits. Nothing pauses, no new consent. A new `place` takes out everything that was measured from the old one; what is near the new one is found again.

**Rules we can't check** (saved by an older version, a field missing): `rules` is null, it is paused, and `note` says: save them again.

**Most postings do not name these.** Counted on the live list 12-30, Greenhouse jobs without it: pay 96%, shift 90%, full or part time 66%. `fits` tells how many each rule leaves out (`out`) and how many fitting ones leave something unsaid (`unsaid`).

### kit

What an application is made of, because nobody is there to press. The resume in it is what each job's own resume is made from. It is never sent itself: `{ "profile": {...}, "resume": {...}, "resumeText": "...", "saved": {...}, "country": "US", "tz": "America/Chicago" }`: the fields of the same name you put into an application for `POST jobs`. `tz` is the browser's zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`): the day and its ceiling turn at midnight there; without it at midnight Central. Facts and saved answers are the ones the setup keeps (`PUT me`, `PUT answers`); do not send them again. Send the kit before `first` and again when the resume changes.

### applied

`[{ url, company, title }]`, 10,000 at most, the newest first (the search itself is told the first 1,000, the rest is looked at here): what the person has in the job tracker as applied, and what they marked as closed or not wanted. These are never picked. Send it with the kit and whenever you open the page. What this server sent itself it knows.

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

Reasons for `start`: `words` (not ours: load again), `rules`, `kit`, `first` (the list of 5 was not asked for with these rules), `off`, `plan` (the plan has ended), `locked`, `mark`, `unchecked` (we can't look up the plan right now). `resume` can also say `agree`: no consent on file, or the words have changed since; then show them again and call `start`.

### `GET autopilot/log`

```json
{ "ok": true,
  "sent": [{ "id": "7f…", "title": "Data Center Technician", "company": "Example Hosting", "place": "Plano, TX", "at": 1798672000000,
             "state": "sent", "proof": "Thank you for applying", "copy": true, "picture": true }],
  "yours": [{ "id": "8a…", "title": "NOC Technician", "company": "Sample Networks", "place": "Dallas, TX", "at": 1798671000000,
              "reason": "question", "say": "It asks something only you can answer.", "url": "https://…", "can": "answer" }],
  "skipped": [{ "title": "Systems Technician", "company": "Demo Corp", "at": 1798670000000, "reason": "closed", "say": "The job is closed." }],
  "going": [{ "id": "9b…", "title": "…", "company": "…", "state": "queued", "say": "Your resume for this job is being made." }],
  "more": null }
```

`going` with a `say`: the job waits for its own resume, and that is the reason to show. The others go on meanwhile.

Newest first, 50 at a time. `more`: the value for `before`, or null. `sent` holds only what went out. What may have gone out stands in `yours` with the reason `unsure`: never counted as sent, never tried again. `id` is the application's number for `jobs/:id/copy` and `jobs/:id/picture`.

`can: "answer"`: the card is still on our server, open it with the calls you have (`GET jobs`, `answer`, `send`). `can: "open"`: only on the company's page, `url`. A card turns from `answer` to `open` after 7 days.

## A resume of its own for every job

A job goes through these steps: a look at the form (`src/form-look.mjs`: is there a place for a cover letter?), one order (`src/autopilot-maker.mjs`), waiting, then the line as before. Without a finished resume for exactly this person and this job nothing goes to the line.

- **The maker is one small part** with two calls, `order` and `look`; its file says what goes in and out. The server has none yet: with real jobs every one of them waits and nothing is sent. Practice has a made-up one.
- **Never two orders for one job.** The order is on disk before the maker is called, filed under the posting's address, and stays there for a year. A crash, a second server, a pause or a new try find it. If nobody knows whether an order arrived, it is not given again.
- **Never more orders a day than the server's maximum** (3), in the person's own day. One that ends at a question counts too.
- **Used only when** the maker says finished, the file is whole, person, job and order number are the ones we asked for, their last name is in it, and their own resume has not changed since.
- **Cover letter:** a place for a file gets the file, a field to type in gets the text, a form without a place or with more than one gets none.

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
| `resume` | a week went by and there is no resume made for this job. Nothing was sent |
| `again` | our time ran out, one press goes on (`POST jobs/:id/again`). The form is filled in again and comes back to them to check and send |
| `cut` | "We stopped before sending." A restart or our own trouble ended it twice, and the record proves that nothing went out. After the first time it goes back in line by itself (until then in `skipped`) |
| `unsure` | "Not sure it arrived." Never sent again by itself |
| `look` | we could not read the whole form, or a rule of ours stopped it |

| `skipped` | Means |
|---|---|
| `closed` | the job was gone |
| `before` | they applied there before, or it was sent already |
| `twice` | same company and same title as one before |
| `rules` | no longer fits after the rules changed |
| `system` | that hiring system is resting or off |
| `stopped` | paused or consent withdrawn before it went out |
| `taken` | they took it out of the list |
| `full` | the day was used up, it may come again another day |
| `trouble` | our own problem, nothing was sent |

Jobs that never fitted the rules are not listed.
