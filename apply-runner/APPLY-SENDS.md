# Pressing Apply sends this application

One press, one application. **Off on every server** until the main session switches it on, after about 20 real applications that people checked first.

`sh apply-runner/deploy/server.sh apply-sends on|off` writes the switch. It is read fresh every time: off counts at once, also for forms that are being filled in. No file, or anything but `{ "on": true }`, is off.

## What the dashboard must do

1. Ask `GET /api/jobs`. It says `applySends` (true or false) and `applyWords`.
2. **Only if `applySends` is true,** show the words of `applyWords` right at the Apply button, unchanged and readable before the press: **Pressing Apply sends this application**
3. On the press, hand the job over with `POST /api/jobs`:

```
{ "facts": { ... },                         the saved settings, as before
  "applications": [ {
    "id": "<uuid>",                         one per press
    "url": "https://...",                   the application's own address
    "title": "...", "company": "...",
    "resume": { "name", "type", "base64" }, "resumeText": "...", "letter": { ... } or nothing,
    "profile": { ... }, "answers": [ { "ask", "answer" } ], "country": "US",
    "approvedAt": 1798661153279,            milliseconds
    "show": { "place": "...", "pay": "..." },
    "press": { "at": 1798661153279, "shown": "Pressing Apply sends this application", "job": "<the same id>", "url": "<the same url>" }
  } ] }
```

`title` has to be the title in the company's own ad: it is looked for on the form's page. `press.shown` is what the person really had on the screen. Never send `press` when the words were not there. If the switch is off, leave `press` out.

4. Show what comes back: for each job `applies: true` (it goes by itself if the form allows it) or `applies: false` with `applyReason`: `off`, `no-press`, `other-words`, `other-job`, `old-press`. Those wait for a check. `refused: busy` means the same press is already there, for example from another device: show it as pressed.

| What `GET /api/jobs` says | Show |
|---|---|
| `wait: "review"`, with `why` | "Needs you", the reason, and the card with Send |
| `wait: "live"` | "Needs you", and the button that opens the page |
| `state: "sent"`, `copy: true` | "Sent", and "See what was sent" |
| `state: "not confirmed"` | "Not confirmed. Check your email." Never an Apply button for this job again |

5. **The copy:** `GET /api/jobs/<id>/copy` gives `answers`, `files` (name, type, base64), `link`, `at` and `pressed` (who, at, words, title, company, url, sent). It is here for 7 days. Keep it in the member's account, or mail it to them, when the job turns to sent.

## When a press is enough

All of it, looked at a moment before the click, or the card comes instead:

- switch on, the exact words, pressed for this job, less than a day ago, and the press is on record
- every field that has to be filled in is, and every answer comes from the resume, the profile, a setting or a saved answer
- no box or line that agrees to something, no "by clicking you agree", no signature
- no question about health, background or identity, also when it is not required and also when we have an answer saved
- the form's page shows the title of the job they pressed, and its address still answers and does not say closed

A bot check or a sign-in always goes to the person. After they did it, the application goes only if everything above holds. Once they had the card, only what they saw there and their Send count.

**Two decisions in here, easy to change** (`src/apply-sends.mjs`): "May you work in the US?" and "Do you need a sponsor?" with a saved yes or no do not stop it; citizenship and the kind of visa do. "Are you 18 or older?" does stop it.

## Right before the click

The daily limit, the limit per company, "already sent", Stop and the stop button for everybody are asked in the step that records the send. Stop is asked once more after that; the record is then taken back, because nothing was pressed yet. Then the page compares every field, box and answer with what was looked at. One difference, and the button is not pressed. After the click the rules from before hold: no receipt is "Not confirmed", and nothing is ever sent twice.

**What is left:** the job's address is asked a moment before the click, not in the same instant. A job that closes in between is refused by the company, not by us.
