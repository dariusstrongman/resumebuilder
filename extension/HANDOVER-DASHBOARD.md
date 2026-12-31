# How the dashboard hands a job to the extension

For the helper who builds Jobs. Branch `apply-proof-1230`. **Version 1.** Not in the store yet, so this only works in a Chrome that has `extension-build/unpacked-apply` loaded.

The page always starts the talk, through Chrome's own channel (`externally_connectable`). There is no script of ours in the dashboard, and nothing goes through a server.

```js
const EXTENSION_ID = 'haeklaodfpkehjncgkjifleknfaladpc';   // the test build. The store gives its own ID later, so keep it in one place
const ask = (message) => new Promise((done) => {
  if (!window.chrome?.runtime?.sendMessage) return done(null);          // not Chrome, or no extension that listens to this site
  const timer = setTimeout(done, 1500, null);
  chrome.runtime.sendMessage(EXTENSION_ID, message, (answer) => { void chrome.runtime.lastError; clearTimeout(timer); done(answer || null); });
});
```

## The four messages

| Message | Send | Answer |
|---|---|---|
| `apply.hello` | `{ type, v: 1 }` | `{ ok: true, v: 1, sites: ['greenhouse', 'lever', ...] }`. Only systems that are switched on are in `sites`. `phenomHosts`: the employer addresses with Phenom that we know. Any other Phenom address is refused with `site`. `null` means: no extension |
| `apply.start` | `{ type, v: 1, application }` | `{ ok: true, id, site, step: 'opened' }`, or `step: 'ask'` when the extension first shows its own small window to ask for that site. Or `{ ok: false, reason }` |
| `apply.results` | `{ type, v: 1 }` | `{ ok: true, results: [{ id, answer: 'sent', at }] }` |
| `apply.saved` | `{ type, v: 1, ids: [...] }` | `{ ok: true }`. The extension forgets those results |

`application`:

| Field | Needed | What |
|---|---|---|
| `id` | yes | the row's id in `applications` (a uuid) |
| `url` | yes | the job's own link or its application link, https |
| `title`, `company` | yes | shown in the panel |
| `resume` | yes | `{ name: 'Robin-Vale.pdf', type: 'application/pdf', base64: '...' }`, PDF or DOCX, 5 MB at most |
| `resumeText` | yes | the text of that same resume exactly as stored in `resumes.tailored_resume_text`, with its `**` marks and upright-bar parts |
| `letter` | no | `{ name, type, base64, text }` |
| `profile` | no | what the person confirmed on their account: `{ firstName, lastName, email, phone, city, state, country, street, zip, preferredName, linkedin, github, website }`, all plain strings. **Send it when you have it.** It beats anything read from the resume text |

| `country` | no | `'US'` when the job is in the United States. Without it, a work permit question that doesn't name the country stays with the person |
| `answers` | no | the person's own words for exactly these questions of this job: `[{ ask, answer }]`, 60 at most. `answer` is text, or a list when several choices may be picked |
| `about` | no | what they answered about this one company: `{ heard: 'Indeed', worked: 'never', applied: 'no', relatives: 'no', referral: 'no' }`. The choices are `PER_COMPANY` in `src-apply/apply/questions-data.js`. Never send a standing answer here |
| `saved` | no | what they confirmed on their account beyond `profile`: `{ middle, street, street2, zip, startDate: '2027-01-18', licenses: [{ name, short, number, state, issued, expires }], languages: [{ name, fluent, levels }], availability: { Monday: { from, to } or { all: true } } }`. Anything of another shape is dropped |

`reason`: `'site'` (we don't fill in that site), `'resume'` (missing, wrong type or too big), `'link'`, `'fields'`, `'version'`. For every one of them, open the plain link.

## The Apply button

1. On load: `apply.hello`. Then `apply.results`; move each `sent` job to **Applied** with the page's own save, and after the save worked send `apply.saved`. Do the same whenever the page becomes visible again (`visibilitychange`), because the person answers in another tab.
2. On click with the extension: `apply.start`. If the answer is not `ok`, open `url` in a new tab.
3. On click without it: open `url` in a new tab and offer the extension.

Move a job to Applied only on a `sent` result or the person's own click. The extension reports `sent` only after the person answers **Yes** to "Did you send it?" It never guesses, and **No** sends nothing back.

## Autopilot (new messages, the four above stay as they are)

Off until the person switches it on in the extension's own page. `auto.open` opens that page.

| Message | Send | Answer |
|---|---|---|
| `auto.open` | `{ type, v: 1 }` | opens the switch, the saved answers and the limits |
| `auto.start` | `{ type, v: 1, applications: [...], limit }`, 25 at most. Each one is an `application` as above plus `answers: [{ ask, answer }]` (the person's own words for exactly that question) and `approvedAt` (milliseconds, today) | `{ ok: true, jobs }` or `{ ok: false, reason, id }`: `off`, `busy`, `permission`, `site`, `approval`, `fields`, `resume`, `link` |
| `auto.status` | `{ type, v: 1 }` | `{ ok, on, state, stops, jobs: [{ id, state, reason, why, at, asks }] }` |
| `auto.sent` | `{ type, v: 1, id }` | `{ ok: true, sent: { at, state, site, resume, letter, proof, answers: [{ ask, answer }] } }`, or `{ ok: false }` when this computer didn't send it. Private answers come as `{ ask, answer: '', private: true }` and never leave the extension |
| `auto.pick` | `{ type, v: 1 }`, only from the page we opened (below) | `{ ok: true, rules: { titles, places, lowest }, limit }` or `{ ok: false }` |
| `auto.stop` | `{ type, v: 1 }` | `{ ok: true, finishing }`. `finishing: true` means one is being sent right now and can't be called back |

`state` of a job: `waiting`, `working`, `sent`, `confirm with employer`, `not confirmed`, `needs you`, `failed`. `asks` lists the questions that stopped it, word for word: ask the person, then start that job again with the answers. `stops` counts every ending by system and reason.

Move a job to **Applied** only on `sent`. Show `confirm with employer` as urgent: the application is in, and the person has to enter a code. Never offer "send again" for `not confirmed`; offer "It went through" and "It did not".

New fields in every `application`, needed for Autopilot: `country: 'US'` when the job is in the United States (without it, questions that don't name the country stay with the person), `place` (text) and `match` (0 to 100).

**Today's questions: one list for all jobs, before anything is sent.**

| Message | Send | Answer |
|---|---|---|
| `auto.prepare` | `{ type, v: 1, applications: [...] }`, no `approvedAt` needed | `{ ok: true, jobs }`. Reads the forms one by one in a window behind the others. Writes nothing into them, sends nothing |
| `auto.questions` | `{ type, v: 1 }` | `{ ok: true, reading, jobs: [{ id, state, why, more }], questions: [{ key, ask, kind, options, max, private, jobs: [ids] }] }`. States: `waiting`, `reading`, `ready`, `questions`, `needs you`, `sent already`. `more: true`: the form has more pages, and may ask more on the way |
| `auto.answer` | `{ type, v: 1, answers: [{ key, answer, keep }] }`. For a list, `answer` is one of `options`, word for word. An empty answer takes one back | `{ ok: true, left }` |
| `auto.go` | `{ type, v: 1, approvedAt }` | `{ ok: true, jobs }`, or `reason`: `questions`, `nothing`, `busy`, `old` (older than a day, or Chrome was closed: prepare again), `approval` |

Two questions are one only when the words and the choices are the same. Jobs with an open question are left out of `auto.go` and stay in the list.

**Every day, on its own.** The person sets the rules in the extension's own page. Once a day the extension opens `/account.html?autopilot=daily` in a window behind the others. When that address is open and the person is signed in: send `auto.pick`, pick new jobs that fit (not applied yet, at most `limit`), and send `auto.start` with `standing: true` and no `approvedAt`. The answer has `jobs`, `skipped: [{ id, reason }]` (`title`, `place`, `match`, `permission`, `person-only`) and `step: 'approve'` when the person first gets the list to send with one press, which is the normal setting. The extension checks every job against the rules again. No answer within 3 minutes, for example when nobody is signed in: the window closes, and it tries again later, three times a day at most.

**Autopilot is switched off for every system in this build**, so `auto.start` answers `off` or `person-only` for every job.

`auto.start` can also answer `person-only`: on that system the person always sends it themselves. `auto.status` has `daily: { on, when, waiting, summary: { day, sent, held, unconfirmed, needs, failed, skipped } }`.

Permission for a site needs a click in the extension's own window, so the first job on each system goes through `apply.start`. `auto.start` answers `permission` until then.

## Line them up: the day's jobs one after the other

The jobs open in one window, filled in as far as we can. The person does what is left on each page and presses Submit. We never do. One job is always prepared ahead in the next tab, never more, because many forms send the resume to the company as soon as it is attached. Autopilot can stay off, and every system in `apply.hello` counts.

| Message | Send | Answer |
|---|---|---|
| `lineup.start` | `{ type, v: 1, applications: [...] }`, 1 to 10, in order. Each one is an `application` as above, with `answers` if you have them | `{ ok: true, jobs }`: the window is open. `{ ok: true, step: 'ask' }`: our own window explains and Chrome asks once for all sites, so watch the status. `{ ok: false, reason, id }`: `fields`, `link`, `site`, `resume` (one bad job refuses the whole line, `id` names it), `busy` (a line is open: offer `lineup.focus`), `already` (every one was sent before), `company-limit` (nothing left after two per company), `size` (too much for the browser's memory: send fewer) |
| `lineup.status` | `{ type, v: 1 }`, every 2 seconds is fine | `{ ok: true, on, jobs: [{ id, step, by, later, left, seconds, now }] }` |
| `lineup.focus` | `{ type, v: 1 }` | brings the window to the front, or `{ ok: false, reason: 'closed' }` |
| `lineup.stop` | `{ type, v: 1 }` | `{ ok: true }`. Open pages stay open, nothing more is prepared, and our panel on those pages stops working |

- `step`: `waiting`, `open`, `pressed` (Submit was pressed, no receipt and no answer yet), `sent`, `already` (sent before, so not opened), `company-limit` (two applications to one company in 30 days is the most, so not opened), `closed` (the person closed the tab).
- `by`, only when sent: `page` (we saw the receipt) or `person` (they said so). Never write "confirmed" for `person`.
- `left`: how many things are open on the page that is showing. Missing until it is filled in. Later pages of the same form are not counted.
- After three jobs in a row on one system that were not sent, the line goes on with the other systems first, and our panel says so.
- `later: true`: put off in our panel. The panel lists these again at the end. `seconds`: how long the page was in front of the person before they pressed Submit.
- Every sent job also comes through `apply.results`. Move it to Applied from there, then `apply.saved`.
- `already` jobs don't come through `apply.results` a second time. Show "You already sent this one" and offer the Applied button.
- The line is forgotten 4 hours after the last activity, and when Chrome closes. Then offer the ones that are not sent again.
- Questions beforehand are optional: `auto.prepare` with `lineup: true` (works with Autopilot off, on every system whose permission is there), then `auto.questions` and `auto.answer`, then `lineup.start` with the same ids. We add the answers. Never `auto.go`. Only the first page of a form is read, and nothing behind a sign-in.
- Phenom job links often lead on to another system. When the job page says `externalApply: true`, send its `applyUrl` as `url`. Otherwise the person has to go on without us.

## Who may send

- Chrome itself only lets `https://www.atshack.com/account*` reach the extension (`externally_connectable` in the manifest). If Jobs moves to another address, tell me: that line has to change.
- The extension checks again: the origin is exactly `https://www.atshack.com`, it is the top page and not a frame, the type is one of the four, and every field has the right type and length.
- Job sites and other extensions can't send any of these.
- The answers hold no resume and no personal data, only job ids.

The resume and the profile are held in the browser's memory until the application tab closes, 2 hours at most, and are never written to disk by this path.
