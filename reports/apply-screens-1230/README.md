# Applying from the dashboard: the screens

Press Apply on a job, or tick several. Our server fills in the form, the person looks it over and presses Send. **It is switched off for visitors.** Everything here runs against a stand-in server with an invented person, jobs and companies. No real application was filled in or sent.

See it on your computer (Node 22; the first start fetches one free part):

```
sh scripts/apply-preview.sh
```

Then open http://127.0.0.1:4390/account.html#feed. Pictures of 20 states, phone and computer: [index.html](index.html).

## What a person gets

- **The list:** best matches first, one line on why it fits, pay, place, and "Few questions" when our server says so. Each job has a tick and Apply. That button then shows how the job stands.
- **Resume:** we pick the best one, or they choose. The tailored version is shown line by line before it goes, and they can send their own instead.
- **States:** Waiting, Filling in, Needs you, Sent, Not confirmed, Failed. After Stop it says Stopped. "Sent" appears only when the server reports the company's confirmation.
- **Needs you:** big buttons, one job after the other, the agreement text in full with their own tick. The next job is there as soon as they press Send.
- **My answers:** a repeating answer is asked once and kept, with a tick to not keep it. They can change or delete each one. Questions about health, background or identity are never kept.
- **Review** is the only way it sends. Hybrid and Auto are drawn, locked and marked "Coming later".
- **Stop everything** and the daily limit are at the top.

## Measured

Slowed phone in Chromium: 390 wide, processor 4 times slower, 400 ms for each server answer, 185 jobs in the list. Time from the press to the change on the screen:

| Press | Middle | Worst | Times |
|---|---|---|---|
| Tick a job | 106 ms | 160 ms | 7 |
| Apply on one job | 100 ms | 128 ms | 7 |
| Apply to 7 picks | 110 ms | 110 ms | 1 |
| Open what needs you | 132 ms | 132 ms | 1 |
| Answer Yes | 120 ms | 120 ms | 1 |
| Send, the next job is there | 79 ms | 106 ms | 7 |
| Stop everything | 78 ms | 78 ms | 1 |

- **The 100 ms aim is met for some presses and just missed for others.** An empty button takes 30 ms on the same setup. The numbers move by 20 to 30 ms between runs. This is a slowed computer, not a real phone. WebKit was not timed.
- With nothing open, an application takes one or two taps and about a quarter of a second of waiting. The rest of the 10 seconds is reading time. No real person was timed.

Repeat it: `node scripts/feel-apply.mjs`

## Tests

`sh scripts/test-apply.sh` runs both suites at 390 and 1440 wide, in Chromium and WebKit: **716 checks, all pass.** They cover empty, slow, offline, signed out, limit reached, job closed, about 200 jobs, long titles, and keyboard. For screen readers I checked names, groups and focus, but did not listen with a real one.

The older dashboard test passes in Chromium (453 checks). In WebKit 6 checks fail, about the list's place after removing a job and the outside pages. I ran both of those on `dash-feel-1230` without my changes and they fail there too. Its "useful within a second" check also fails on this machine, with and without my changes.

## What the server still needs

All calls are in `assets/apply-calls.js`, each marked "there" or "NEW". **`cloud/runner-mailbox-1230` does not exist on GitHub.** I used the names from `apply-phone-1230`, and read `apply-runner-oracle-1230`, which holds the mailbox work.

New for the runner:

1. Tailor the resume for each job and return the changed lines
2. Accept "tailored" or "own" with Send, and serve either file
3. Keep, change and delete answers
4. Return today's count and limit
5. Say which systems usually ask few questions
6. Give the job's feed number back

The feed needed two small additions, the system and up to three matching points for each job. They are in `supabase/functions/_shared/job-feed/core.mjs` on this branch.

## Limits to know

- **Every job system is off in the runner's own switch file.** Until that changes, no job gets an Apply button.
- **Sign-ins, codes and bot checks at a company open its own page in a new tab,** and that form starts empty. The runner has a live view for this; it is not built into the dashboard.
- Picks are handed over one at a time while the page is open. Closing it early brings up the browser's warning, and the rest is not handed over.
- The runner returns at most 100 applications, so older ones would drop out of the list.
- The feed's "same" question for the extension is still in the feed service. No screen uses it. The runner's code `chrome-only` is recognised but never shown.

## For you to decide

1. **Do tailored versions use the 50 a month in Pro?** The screens don't say anything about it. If they count, the page must say so before the press.
2. **May our server keep answers such as work permission?** The screens do, because you asked for "ask once". The notes in `cloud/apply-server-1230` advise against it, and the privacy page would have to change first.
