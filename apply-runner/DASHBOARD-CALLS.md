# "Jobs for you" and the apply server: the exact calls

For the site side. Base address: `https://api.atshack.com/apply` (`window.ATS_APPLY`). The calls are the ones of `assets/apply-calls.js` on `cloud/apply-screens-1230`; what is new or different stands in **bold**. Only Greenhouse and Lever, only chosen members, 3 applications a day, Review only.

**Origin:** only `https://www.atshack.com`. **Sign-in:** `Authorization: Bearer <Supabase access token>` on every call. The server asks Supabase who that is and whether `app_metadata.apply` is `true`.

| Status | Means | Show |
|---|---|---|
| 401 | no sign-in, or an old one | "Sign in again" |
| 403 `{ ok: false, reason: 'off' }` | this member is not chosen | nothing about applying |
| 429 | too often | try again after `Retry-After` seconds |
| 5xx | our server | "Our server did not answer. Nothing is lost." |

## First: is it on for this member?

**`GET status`** -> `{ ok: true, on: true | false, only: null | link }`. `only`: the server takes this one job and refuses every other with `server-off`. Show "Apply for me" only on the job with the same board and number (`/<board>/jobs/<number>`; the host may be `boards.` or `job-boards.`). `null`: every Greenhouse job. Ask it once after sign-in and load `apply.js` only when `on` is true. A member who is not chosen gets `on: false`, never an error.

## The calls

| Call | Answer |
|---|---|
| `GET jobs` | `{ jobs: [card], sites: ['greenhouse','lever'], quick: [], today: { sent, limit: 3 }, `**`tailors: false, modes: ['review']`**` }` |
| `POST jobs` | body `{ facts, applications: [one application] }` -> `{ ok, jobs: [card], refused: [{ id, reason }] }` |
| `POST jobs/:id/send` | body `{ seen, answers, agreed }` -> `{ ok: true }` or `{ ok: false, reason, job: card }`. **`use` is ignored** |
| `POST jobs/:id/later` | `{ ok: true }` |
| `DELETE jobs/:id` | `{ ok }`. `false` while it is being sent. What was sent stays known, so it never goes twice |
| `GET jobs/:id/resume` | the file, `application/pdf` |
| **`GET jobs/:id/picture`** | **`image/jpeg`: the company's form as we filled it in. Only when `card.picture`** |
| **`GET jobs/:id/copy`** | **every answer and file that was sent. Only when `card.copy`, for 7 days** |
| **`POST jobs/:id/live`** | **`{ ok, url }`, see below. Only when `card.live`** |
| **`POST jobs/:id/effort`** | **`{ seconds, taps }` since the last report, see below -> `{ ok: true }`** |
| `POST stop` | `{ ok: true }` |
| `GET / PUT / DELETE answers` | as in `apply-calls.js` |
| **`DELETE me`** | **everything about this member goes, at once -> `{ ok: true }`** |

Pictures and files need the sign-in too: fetch them and show a `blob:` address, never a plain `<img src>`.

## application

```
{ id: "<uuid, one per press>", url, title, company, country: "US",
  resume: { name: "x.pdf", type: "application/pdf", base64 }, resumeText: "<at least 50 characters>",
  profile: { firstName, lastName, email, phone, city, state, country, street, zip, linkedin, github, website, preferredName },
  approvedAt: Date.now(), mode: "review", show: { place, pay, feed } }
```

- `url` is the job's own address: `https://job-boards.greenhouse.io/<board>/jobs/<number>`, `https://boards.greenhouse.io/...` or `https://jobs.lever.co/<company>/<id>`. Anything else: `refused: site`.
- `title` as in the company's ad. File at most 5 MB, PDF or .docx.
- `facts`: the member's standing answers, `HANDOVER-DASHBOARD.md`. Leave out what we don't know; then it is asked.
- `tailor: true` is not built. **`tailors: false`: leave the choice "write it for this job" out for now.** The file that is handed over is the file that goes.

`reason`: `link`, `site`, `fields`, `resume`, `approval` (`approvedAt` older than a day), `limit` (3 today), `busy` (this press is already here), `closing` (you took it out a moment ago: try again in two seconds), `duplicate`, `twin`, `server-off`.

## card

```
{ id, feed, title, company, place, pay, link, resume, tailored: null,
  state, code, why, proof, at, seen,
  rows: [[question, answer]],                       what stands in the form, in its order
  asks: [{ ask, kind, options, max?, now?, aboutUs? }],
  agrees: [{ id, text, kind, options?, links }],    id is the number to use in "agreed"
  picture: true | false, live: true | false, copy: true | false,
  fileOut: 0 | <ms> }                               when the resume left our server for the company's page
```

`state` is as in `apply-calls.js`: `queued`, `working`, `check`, `sending`, `sent`, `confirm with employer`, `not confirmed`, `needs you`, `failed`.

**Three things are different from the stand-in:**

1. **The resume waits for Send.** While `fileOut` is 0 the company's page does not have the file. Greenhouse and Lever both take a file the moment it is attached, so we fill in everything else first and stop. Say so at the button, next to the file's name: **"Your resume goes to <company> when you press Send."** Drop the old line "Some companies get your resume as soon as we start". What the form does get while we fill it in: what is typed, for example the city and the email address, which both forms check while typing.
2. **After Send the form is filled in again, with the file, and sent.** That takes 20 to 60 seconds in `sending`. If the form changed in the meantime, the card comes back as `check` with a new `seen` and `why`. Then `fileOut` can already hold a time: say it.
3. **`live: true`: the company's page is open for the member right now** (a bot check, a code, an agreement we may not tick). Show one big button, "Finish it here", also for `confirm with employer`. Don't show "The company's form opens empty" then.

After an unclear end (`not confirmed`) there is never a second try. Don't offer Apply for that job again.

## Finish it here

1. On the press: `POST jobs/:id/live` -> `{ ok: true, url: "https://api.atshack.com/apply/live#<one-time key>" }`, or `{ ok: false, reason: 'closed' }`.
2. Put `url` into an `<iframe allow="">` over the whole screen (`position: fixed; inset: 0; height: 100dvh`). It has its own Close button. Your CSP needs `frame-src https://api.atshack.com`.
3. It says `postMessage({ atshack: 'live', closed: true })`. Check `event.origin === 'https://api.atshack.com'`, take the iframe away and ask `GET jobs`.

The key is for this one job and ends after 30 minutes. Don't keep it. The live view counts its own seconds and taps.

## Seconds and taps

While one job's check screen is open: count the seconds the page is visible (stop after 60 seconds without a touch, a key or a scroll) and the taps and clicks. Report every 15 seconds and right before Send, only what came since the last report. No questions, no answers, nothing else.

## How long a page is open

A press on Apply opens this one job's address for 20 minutes, a press on Send for another 20. Nothing else opens it. `check` can wait up to 7 days: it needs no open page.
