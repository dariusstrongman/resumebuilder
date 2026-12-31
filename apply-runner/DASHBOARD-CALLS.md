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

While the server is closed (practice), or real for named people only, `status` says `on: false, closed: true` to every chosen member who is not named on the server. Their other calls get 503 `closed`; stop, take out, take a yes back and delete work for them as always, also without Pro and without the mark. `practice: true` in `status`, `GET jobs` and on every card: it goes to our own practice form. Never show such a card as sent, and never book it as an application.

## The calls

| Call | Answer |
|---|---|
| `GET jobs` | `{ jobs: [card], sites: ['greenhouse','lever'], quick: [], today: { sent, limit: 3 }, `**`tailors: false, modes: ['review']`**` }` |
| `POST jobs` | body `{ facts, applications: [one application] }` -> `{ ok, jobs: [card], refused: [{ id, reason }] }` |
| `POST jobs/:id/send` | body `{ seen, answers, agreed }` -> `{ ok: true }` or `{ ok: false, reason, job: card }`. **`use` is ignored**. An answer over `max` (5,000 without one), or with nothing in it that can be seen, is `questions`: it is never cut |
| `POST jobs/:id/later` | `{ ok: true }` |
| `DELETE jobs/:id` | `{ ok, sent, file }`, `sent` and `file` as at `DELETE replies/:id`: **only without them is "Nothing was sent" true.** `ok: false` while it is being sent. What was sent stays known, so it never goes twice |
| `GET jobs/:id/resume` | the file, `application/pdf` |
| **`GET jobs/:id/picture`** | **`image/jpeg`: the company's form as we filled it in. Only when `card.picture`** |
| **`GET jobs/:id/copy`** | **every answer and file that was sent, and `leftEmpty`: the optional questions nobody answered. Only when `card.copy`, for 7 days** |
| **`POST jobs/:id/live`** | **`{ ok, url }`, see below. Only when `card.live`** |
| **`POST jobs/:id/effort`** | **`{ seconds, taps }` since the last report, see below -> `{ ok: true }`** |
| `POST stop` | `{ ok: true }` |
| `GET / PUT / DELETE answers` | as in `apply-calls.js` |
| **`DELETE me`** | **everything about this member goes, at once -> `{ ok: true }`** |

Pictures and files need the sign-in too: fetch them and show a `blob:` address, never a plain `<img src>`.

## The line

Apply, Send and Start again are always taken and go into one line; nothing depends on an open page. About 4 are worked on at once, in the order of the presses, but whoever has less running goes first, never two at once at one company. A restart of the server changes nothing about it.

| Where | What |
|---|---|
| `GET jobs` | also `day: { used, limit }` (sent today, plus what is on the way or waits for them: the same sum a refusal uses), `room: { running, most }`, `consent` (below) |
| card in the line | `state: "queued"`, or `"sending"` after Send, with `line` (1 = next), `waits: "turn" \| "company"`, `waitFrom`, `waitTo` in whole minutes |
| card at `check` | `until`: when it goes, in ms (7 days). No page is open for it |
| `POST jobs` refuses | `daily` with `next` (when their next day begins, ms), `line-full` (10 in the line), `busy` (this id is known), `server-off`, `site`, `fields`, `off` (no consent taken here). `plan`: their Pro is not active, asked for by the server at `POST jobs`, `send` and `again`; when it can't be read the reason is `server-off`. `tz` (`Intl` name of the browser) in the body sets whose day it is; `tomorrow: true` keeps it for the next day instead of refusing; `POST jobs/:id/send` takes both too. Such a card has `from` (ms) and no `line` |
| `POST jobs/:id/stop` | `{ ok, state }`; `closed` after Submit |

## Apply for me without asking again

Off unless `GET jobs` says `consent: { on: true, version, words, all }`. `words` holds `<company>` where the company's name goes.

| Call | What |
|---|---|
| `POST jobs` with `consent: { version, words, kind: "job" }` in the application | words with the company filled in. It goes to the end without Check and Send, unless something is the person's: an answer nobody gave, a signature, any box to agree to, convictions and checks, a code, a human check. Then the card stops as always, with `consentStop` |
| `PUT consent` `{ all: true, version, words }`, `DELETE consent` | for every new job; off also takes it back for what is on its way, as below. `kind: "all"` in an application counts only while it is on here: a page from before it was switched off gets Check and Send. For the first job, before this is saved, send `kind: "job"`. `look: true` in an application without `consent`: the page they pressed on said that nothing goes before Send, so the setting does not count for this one. Without `look` and without `consent` the setting counts |
| `PUT me` with `picked: true` | the person chose the private answers themselves. Without it a saved "decline" counts as not chosen: an optional private question stays empty and stands in `leftEmpty`, a required one stops |
| `PUT me` with `facts.avail` | when they can work, in their own words. Goes in word for word where the form lets them write, never as a choice from a list |
| kind `rules` (Autopilot) | a plain "my information is true" box is ticked only when the words hold exactly `You may tick a box that says my information is true.` |
| `DELETE jobs/:id/consent` | takes it back for one; `closed` once Submit is pressed. The company's page is not opened any more, or closes at once: the card becomes `needs you`, code `stopped`, with `why` and `canAgain: true`. `POST jobs/:id/again` then fills it in for a look, and it waits at `check` as any other job. A card that waits at `check` already stays there |
| card | `consent: { kind }` while it holds |

A private answer (gender, race, Hispanic, veteran, disability, orientation, transgender, pronouns) that was emptied stays empty until it is chosen again in the setup (`PUT me`): not from an older setting, not from an answer saved by its question, not from a page that was open before, and not in a job that stands in the line. `POST jobs/:id/answer` with an empty `answer` opens a question on the card again (`emptied: true`); with `remember: true` the saved one goes too.

## The company emailed a code

After Send some companies ask for a code from the person's own mailbox. The card then has `state: "confirm with employer"`, `code: "emailed"`, `live: true`, `why`, `codeTill` (until when the company's page stays open, in ms), `codeTries` (wrong ones so far), `codeSentTo`, `codeKind: { length, letters }` (read from the page), `codeFrom` (a sender its page names, or `""`), `codeSays` (the company's words after a code it did not take), `codeNew` (how many new codes were asked for), `codeAgain` (one more may be asked for, 3 at most).

| Call | Answer |
|---|---|
| `POST jobs/:id/code` | `{ code }`, typed by the person -> `{ ok: true }` at once, state `checking`. `{ ok: false, reason }`: `fields`, `busy` (one is being tried), `late`, `closed` |
| `POST jobs/:id/again` | while it waits: "Send me a new code". Greenhouse has no button for that, so the same application is submitted afresh; only the newest code works. After `canAgain: true`: "Start again", with the same answers and Send -> `{ ok }` |

Then: `sent`; or `confirm with employer` with one more in `codeTries`; or `not confirmed` after 75 seconds at most, never sent again. No code entered in time, or a crash while it waited: `needs you`, code `nocode`, `canAgain`: the company does not have it, proven (its page still asked, or no code ever went in). The code is passed on, never kept. The live view stays as the second way.

## Did they get back to you?

One question per application, one tap. Needs no mail, no DNS and no setting. Nobody is written to: it only stands in the dashboard.

| Call | Answer |
|---|---|
| `GET replies` | `{ ok, jobs: [{ id, title, company, place, sentAt, by, status, statusBy, statusAt, reason, ask, again, undo }] }`. `ask: true` first, the longest waiting on top |
| `POST replies/:id` | `{ status: "interview" \| "question" \| "no" \| "nothing" \| "offer" }` or `{ undo: true }` -> `{ ok, job }`. Works at any time, also before we ask |
| `POST replies` | `{ id: "<uuid>", title, company, place, appliedAt }`: the person marked a job as applied themselves (`appliedAt` in milliseconds, a number) -> `{ ok, job }` |
| `DELETE replies/:id` | removes this application, whatever it is doing: it is stopped first (up to 12 seconds), then the job, its files, the press and this line go -> `{ ok: true, sent, file }`. `reason: "gone"`: nothing was here (any more). `sent: "yes"` or `"maybe"`: Send went through before, **removing it here does not take it back at the company: say so**. `file: true`: the company may already have the resume file. `{ ok: false, reason: "closing" }`: it is still stopping and goes by itself; say so and leave it in the list. A job once sent is never sent again, also after it was removed |

- `id` is the application's own id for what we sent, so `replies` and `jobs` fit together. **A sent card leaves `GET jobs` after 7 days; here it stays** (a year, or until the person deletes it).
- `by`: `server` (we read the company's confirmation) or `person` (they told us). What ended as `not confirmed` is not here: the person can add it with `POST replies`.
- `statusBy`: `person` or `mail`. `ask`: show the question now. `status: ""`: no answer. **Never show "no answer" as a no.**
- When: 7 days after it was sent, 10 days after "Nothing yet", then 14 days after that. Three times at most. A question nobody answers goes away after 14 days. The server counts, the page only looks at `ask`. `again: true`: another question is still to come.
- The same call twice (a double tap, two open tabs) changes nothing.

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
