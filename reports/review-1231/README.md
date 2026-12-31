# Review of four lanes (12-31)
Reviewed, not fixed. Sample people, this computer only. Each branch against the one it was made from.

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
