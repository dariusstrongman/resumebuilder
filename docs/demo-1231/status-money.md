# money: every moment money comes up

Walk it again: `node scripts/test-money.mjs --width 1440` and `--width 390` (starts its own demo, 62 or 63 checks each, pictures with `--shots DIR`).

## Worst thing found, fixed
**A person with a 10-pack was charged $1.** Jobs said "Uses 1 of your 10", then Tailor said $1.00 and opened the checkout unless they typed their code. Now Tailor finds the 10-pack on the account and uses it by itself: "From your 10-pack, 10 left", button "Uses 1 of your 10". Pro's 50 still go first. A press made before the pack has been read waits for it instead of opening a checkout. This is in the real page code (app.js), so the live site has the same problem until it is released.

## What changed
- Locked job: the price and "Cancel anytime" stand under the button, then what is free: "You still have 2 free jobs today" or "3 new free jobs come tomorrow".
- One offer at a time: "10 resumes for $5" in the top bar is gone on Jobs and on Plan, and quiet elsewhere. The Pro button under the list is quiet; the filled one belongs to the open job.
- A resume that already shows everything a job asks for is no longer sold a $1 tailoring. The button is "Apply on their site"; tailoring is a switch, off.
- The same words everywhere in the dashboard: resumes left (not credits, uses or tailorings), 10-pack, $15 a month, $99 a year, Yearly, Cancel anytime.
- The 10-pack card says "Jobs stay at 3 a day", so nobody buys it to open locked jobs.
- After $1: one short Pro offer. The line that files are kept only "while you're a Pro member" is gone: it was not true. After the 10-pack: no second offer.
- After Pro: what they now have, and where to cancel. Plan has its own "Cancel Pro" and, once canceled, "Keep Pro"; it says "Renews each month until you cancel".
- The Go Pro window closes when they go Back; before, it stayed on top of the next tab.
- Coming from a second job, Tailor asks "Use the job you just picked?" instead of "Use what you just checked?".

No price is new or changed.

## For the owner to decide
- The top bar offer was amber. It is now quiet and hidden on two tabs. That is calmer and may sell less.
- Before the checkout for Pro there is still one window that repeats monthly or yearly, because the refund terms stand there.

## Before any of this goes live
- The `?v=` numbers of the changed files were not raised, to keep the lanes easy to join.
- "Cancel Pro" asks the order server for its cancel step, the one the renewal notice already uses. Only the stand-in was tried here.
- The refund words (10 days on yearly, past months not refunded) match terms.html.

## Tests
- Pass: test-money (new), test-free-day-page, test-tailor-bugs, test-dash-plan at 390.
- Fail the same way on demo/all without this lane: test-dash-plan at 1440 and test-dash-joined (the Resumes page jumps while it loads; the corners of its buttons), test-new-person, test-order-page (one line), test-own-resume (2), test-dashboard (2), test-glide-resumes, test-jobs-master (stops in dashboard_world.mjs).
- Could not run: test-job-feed-page (a file it needs is not in this repository) and everything in WebKit (not installed), so nothing was looked at in Safari.

LANE COMPLETE
