# Review of four lanes (12-31)
Reviewed, not fixed. Sample people, this computer only. Each branch against the one it was made from. See it: `git show origin/cloud/review-1231:reports/review-1231/README.md`

## flash-jobs: FIX (one fault, small to repair)
Judged: `59ddc2f7`.
1. **Bad: an old list that stays, under "Looking for jobs".** 1440 and 390, server 1500 ms.
   - Did: Change search, 25 to 30 miles, Show jobs. While "Looking for jobs" stood there, pressed Change search again, closed it with Escape.
   - Happened: the new list never comes. The heading says "Looking for jobs" for good, over the old list with the old 25 miles and the old counts. Another tab and back does not help, only a reload. The second form also starts from 25, so saving it puts the old search back over the new one. Not on the base branch: there is no button to press then. Picture: `jobs-stuck-390.webp`
   - Where: `assets/job-feed.js:283` (`open` gives up the load), `:285` (`close` does not ask again), `:197` (the heading is changed, only the body is locked), `:307` (the form is filled from the old list).
   - Fix: lock the head too while a list for another search is on its way. Or: remember it in `open`, load again in `close`, and fill the form from what was just saved.

Good: seven quick presses on All, Near you, Remote with answers out of order, order and side together, jobs pressed quickly, away and back, two reloads in a row, a list that fails and Try again. Counts, marked side and opened job agree each time at 0 and 1500 ms, 1440 and 390. Its own frame checks pass here.
Older, not this lane: on a wide screen a reload keeps the picture of the opened job, then puts the first job in its place (base too).

## flash-rest: FIX (one fault, small to repair)
Judged: `98572a45`.
1. **Middle: Applications still jumps on a reload when our server is slow.** 1440 and 390, 1500 ms.
   - Did: Applications, reload. Happened: 11 cards, at 2.6 s only 7, "2 need an answer from you" is gone and so is the number in the bar, at 3.2 s all 11 again. On a phone 10, 6, 10. When the lists are slow too, the wrong state stays 3.6 s. Picture: `applications-reload-1500.webp`
   - Where: `assets/jobs-page.js:192`. After 2.5 s (`WAIT`, line 15) it takes the kept picture away whether the apply server has answered or not.
   - Its test says "a reload keeps the cards" here, because it only sees when all of them go. It should count them.
   - Fix: while the picture stands, wait for the answer or a refusal, with a much longer limit.
2. **Middle, older (base too): a job typed right after a reload is lost.** Did: reload at 1500 ms, Add a job, typed it, saved within about 3 s. Happened: the page loads again at `?sent=yes` and nothing is saved. Where: `account.html:236`, the form works before `assets/jobs-page.js:149` listens to it. Fix: keep the save button off until then.

Good: quick change of tabs, Pause and On five times, resumes and editor open and close, a draft survives a reload, apply server answering 500, second visits. Another person on the same browser sees no plan, number, card or resume of the one before. Its own checks pass at 400 and 1500 ms.

## resume-check: FIX ("Ready to send" is said too easily)
Judged: `e1de9141`. Looks like the approved design at 1440 and 390. One difference: on a phone the page is the whole sheet made small (Zoom in helps), the design has it at reading size.

Did: opened the sample resume in the editor with one thing broken at a time. Happened: all of these say "Ready to send, 6 of 6", at both widths. The line in the Tailor window, `success.html` and `order.html` uses the same rules.
All lines are in `assets/editor/resume-check.js`.

| How bad | What was in the resume | Where, and how to fix |
|---|---|---|
| Bad | "fifteen (15) years", "20-plus years", "15 full years" with 8 years of job dates. "Twenty-five years" is read as 5 and "adds up". Picture: `ready-but-fifteen-years.webp` | `:43`, `:44`. Read these forms; a number with "year" near it that is not understood is no pass |
| Bad | "Trained ____", "Trained \<number>", "X%", "(insert number)", "Company Name", name "FULL NAME" | `:72` knows only some of them. Add these |
| Bad | `marisol@vega@example.com`, `@example.con`, a phone with 9 digits | `:69` finds an address inside a broken one: look at the whole piece. `:107` takes 8 digits: a US number without + has 10, or 11 with a 1 |
| Middle | A job that ends in Feb 2029, one from Jan 1019 | `:114` looks only at a start in the future. Check the end too, and years before 1940 |
| Small | HTML tags, `&amp;`, invisible letters, the same line twice, a job without a title | `readable`. Add them |

Good: no phone, no email, too long, 12 years, mixed dates, broken letters, unusual heading. Its own tests pass: 27 rules, 135 in the browser, 34 for the line.

## autopilot-needs: FIX (daily maximum; the rest held)
Judged: `7c26ad1f`, against `apply-ready-1231`. Sample forms and invented people only. It is off for everybody, so nobody is touched today.

1. **Bad before it goes on: more than the daily maximum when the time zone changes.**
   - Did: maximum 3, three sent, then the page said another time zone, as after a flight or on a second device. Happened: three more, 6 in 2.3 hours, with three more resumes ordered.
   - Where: `apply-runner/src/autopilot.mjs:137` and `:140` (sent, older), `:395` (resumes ordered, new here). The line behind it counts by the same zone (`store.mjs:187`).
   - Fix: a new time zone counts from the next day on, or also allow never more than the maximum in any 24 hours.
2. **Middle: the file itself is not checked.** Did: a made-up maker with the right person, job and text, but a PDF of somebody else. Happened: sent. Where: `autopilot-maker.mjs:20`. Fix, before a real maker is connected: read the words of the PDF and compare them with the text.
3. **Small:** Delete everything, then start again the same day: three more. To the same companies again was not seen. For the owner: fine or not?

Held: 681 random runs of my own against the stand-in line, 2719 sent applications, with pauses, withdrawals, no plan, stop for everything, restarts, two servers at once, a maker that breaks or gives another person's resume: none twice, none over the maximum, none with another person's text. In 273 of them (1107 sent) the state was also noted at the moment of sending: none after a stop, none without permission. Its own tests pass: needs 152, letter 25, autopilot 312, break 346, break-line 292, web 16. Not run: `autopilot-practice`, `-break-forms`.

## The first three together
They fit: no conflict, and the joined page passes the frame checks of both flash lanes, kept lists 22, switch 48, resume check 135, ready line 34, and my own presses. The faults above come along, so repair first.
Not in the way: `dashboard/edit/index.html:86` still asks for `saved-resumes.js?v=1231dash`, `account.html` for `1231rest`. Set both the same.

## About this review
Chromium only, no Safari. At the end all four branches were fetched again: no newer commits. To decide for the owner: number 3 of Autopilot.
