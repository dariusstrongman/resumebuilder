# Tailor box, a page to click before anything is built

**Show it:** `open reports/tailor-box-1231/index.html` (one file, works without a server; on Windows or Linux open it in any browser)

The bar on top switches the eight states. "Start over" shows the job before the first press, "Phone size" the phone sheet. Nothing is sent, read or paid. "Choose file" uses a sample file; pasted text is really read, in your browser only.

## What works, and its proof
- **It is the live page.** Behind the box stands the real Jobs tab of this repo, taken while it ran with its sample people, with its own styles. Compared picture on picture before the press: 8 of 1,296,000 dots differ at 1440, none of 329,160 at 390. See `shots/live-left-preview-right-*.png`.
- **The box** has the frame, buttons and letters of the live "Change search" window. Prices, Pro's count and most sentences are the ones the site shows today.
- **All eight states**, plus: use another resume, paste, "Looks right?", cover letter ($1.50), 10 for $5, "Edit first", opening the finished resume.
- `node reports/tailor-box-1231/check.mjs` presses through all of it at 1440 and 390 (Chromium, about 15 s): all 102 checks right, no error, nothing asked outside, nothing wider than the screen.

## Presses, from the job to Apply with the finished resume
| Person | Today | With the box |
|---|---|---|
| Free, saved resume | 6: Tailor, Tailor again on the Tailor page, pay, PDF, back, Apply | 5: Tailor, Tailor, pay, PDF, Apply |
| Free, no resume (picking the file not counted) | 7 | 6 |
| Pro | 5: Tailor, Tailor again, close the result, back, Apply | 3: Tailor, Tailor, Apply |

Paying counts as one press. Today's numbers: the way up to the finished resume was pressed on the real pages with a made-up order server; the last steps (PDF, back, Apply) were counted from the buttons on those pages.

## What does not work, or is only shown
- The card page and the Tailor page are only named, not copied.
- The other jobs, tabs and buttons of the dashboard do nothing here; a line says so.
- The match of pasted text is a small sample check. The real one is the server's.
- A person with a 10-pack already has no state of their own. It would be the Pro way with "Uses 1 of your 7".
- Looked at in Chromium only, not in Safari.

## Choices made without asking
- The email box and the page length are gone: the account's email, one page. "Edit first" still has both.
- While it is made, the strip on the job says so, not the box. The box is closed, the person can go on looking.
- Right after it is ready, Open, PDF and Word stand where the "Tailor it again" switch is.
- For Pro the box still asks for a second press, so nobody uses one of their 50 by accident.

## For the owner to decide
1. **Keep a $1 resume for good?** The box says it is in Resumes. Today's privacy page says one-off results are deleted after 7 days. Either those words change, or a $1 resume shows on the job for 7 days only.
2. **Should a free person's job remember its resume?** The list that keeps this is for Pro only today.
3. **10 for $5 inside the box**, as shown, or only the $1?

## Found on the way
- The shared sample person turns "Google Sheets" into "Microsoft Excel" in the finished resume. It is made-up data, but it shows something tailoring must never do. Worth changing in `scripts/dash_people.mjs`.

## Making it again
`sh scripts/dashboard_all.sh` once (fetches a part), then in `reports/tailor-box-1231/src`: `node take.mjs /tmp/taken.json && node make.mjs /tmp/taken.json`. How to build it for real: `BUILD.md`.
