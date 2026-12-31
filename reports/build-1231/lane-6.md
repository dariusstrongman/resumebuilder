# Lane 6: Account (12-31)

Branch `cloud/build-6-1231`, on top of dash-build-1231 (64cbecfd) and lane 1 (0a06fc74). Plan and billing, Settings in five parts, My answers, API and the reply address card have the shape and the words of `look/dashboard.html`, with real data. Nothing switched on, no price changed, no order sent anywhere.

Pictures, master left and real page right: `lane-6/`. `plan-*`, `answers-*`, `search-*`, `settings-*`, `api-*`, `privacy-*` at 1440, 1024 and 390; `rows-open-*` (each kind of answer, open), `reply-address-*` (every step).

## What is there
- **Plan and billing** (`plan-page.js`): Pro, 5 or fewer left, 0 left, Pro with a pack, 10-pack, no plan, yearly, canceled, payment failed, not loaded, period over. Checkout, billing and pack orders send the same bodies as before. "Go Pro" still opens the window with the refund terms, on the period chosen in the card.
- **Settings** (`settings-page.js`): `#answers`, `#search`, `#settings`, `#api`, `#privacy`. A new password signs out the other devices, with Try again (from main).
- **My answers** (`answers-page.js`): one row for each answer, saved by itself, one after the other, "Not saved" with Try again on the row. Only the changed row goes to the server. "From your resume" stands only where a saved resume says exactly that. The number counts what `items()` counts. The fields are the ones of the setup screen (`apply-setup.js`, `fields`).
- **API** (`account-api.js`): same calls, all states.
- **Reply address** (`reply-address.js/.css`): all steps of the master. Nothing loads it, and `mount()` draws nothing without `live: true`.

## Order of use, Pro with a 10-pack: LOOK AT THIS BEFORE RELEASE
Asked for: the 50 of the month, then the pack, then $1. The page counts and says it like that. **The code here does not do it by itself:** a pack is used only when the person types its code on the Tailor page (`app.js`, `getPromoCode`). A typed code goes along even while the 50 are not used up, and without a code nothing in this repo takes the pack at 0 left. What the order server then does (n8n, not in this repo) I could not see. So the box also says "Add your code when you tailor", with "Show my code" on the page. Once the server takes the pack by itself, that sentence can go.

## Different from the master on purpose
- Buttons are 44 px high (master 40). Monthly/Yearly and the answer choices look as small as in the master inside a 44 px field.
- Focus ring 3 px and field edges with 3 to 1 contrast, because the page tests ask for it. The master draws both lighter.
- No "Visa ending 4242": we do not store the card.
- "Show my code" beside "I have a code"; a tie between two prices is said in words on a wide screen.
- "We apply for you" and "Every job that fits" stand only where the account has them or apply is open to everybody. Everyone else reads what Pro has today.
- "So far" counts all three since the first day.
- More rows in My answers than in the master (all questions we keep), rare ones closed under "Asked less often"; also standard boxes, sending without asking, delete my answers. "Age" and "Where you work" instead of "18 or older" and "Distance": those are the questions we keep.
- "Asked by Northgate Home", years of work and "We ask you every time" are left out: the server does not send them.
- Job search shows Hours, Level, Posted and Never show only once they are saved in the search.
- "Job you want" only while there is no saved search.
- Without Pro there is no My answers in the menu, as today (the server gives answers only to accounts with apply).
- "You have tailored 1 resume so far" for people without a plan is gone, the master has no place for it.

## Tests (Chromium; WebKit is not installed on this machine, so nothing was checked there)
| Test | Result |
|---|---|
| test-dash-plan | 207 of 207, 207 of 207, 207 of 207 |
| test-glide-account | 328 of 328, 328 of 328, 327 of 327 |
| test-my-answers (new) | 102 of 102, 102 of 102, 102 of 102 |
| test-reply-address (new, three widths) | 165 of 165 |
| test-apply-setup | 119 of 119, 119 of 119 |
| test-password-devices | all 198 |
| test-dashboard | 422 of 422, 420 of 420 |
| test-dash-joined | all 99, all 99 |
| test-apply-page, all parts, 1440 and 390 | 502 of 502 |
| test-apply-final, only "3.2 turned off", 1440 and 390 | all 2, all 2 (the rest is lane 4) |
| test-premium, faults | all 6, all 6 |
| test-private-words | all 153 |
| test-jump | all 279 |

Master's checks carried over: `lf` in test-dash-plan (3 and 0 left, amber edge, note, price), `an` in test-my-answers, `gm` and `ml` in test-reply-address.

Changed checks: where the master has other words or another place, the check now asks for those (for example "7 of 10 resumes left" instead of "of 10 credits left", the green bar instead of "Costs least"). The checks on calls, bodies, prices, saving, contrast, size and focus are the old ones. Four things the old page said are no longer checked because the page no longer has them: the next-step line on Plan, "None used yet", "You have tailored 1 resume so far", and "Tailor my resume" with its price on Plan. `$81` was added to the known prices (12 x 15 - 99, from the master). `dashboard_world.mjs` now gives the sign-in token the account's marks, as the real one has them.

test-glide-account can end with exit 1 although every check passes: on "pro-busy plan" the window sometimes has no focus, so the rings are not checked on that page. The same happens on dash-build-1231 without my changes (3 of 3 runs).

## For others
NEEDS LANE 1: the old HTML inside `#planView .plan-real` and `#settingsView` in `account.html` is dead, both files draw their page themselves. It can become an empty `<div class="plan-real"></div>` and an empty `#settingsView` that keeps only the `.sk-api` lines in `#apiBody`. The rules for `.settings-view>.set` and `.plan-real .have` in `dash-bar.css` are dead too.
NEEDS LANE 4: `route()` in `apply.js` still opens `#answers` as a page over the dashboard; `answers-page.js` takes that back in the same moment. It can go when it suits.
NEEDS LANE 5: `ATSReplyAddress.short(node, { go })` is the row "Where should companies reply?" for Autopilot, empty until the mailbox is live.

## Open points
- The order of use above: ask the order server before release.
- `apply-runner/MAIL-CALLS.md` (app-mail-1230) is not on GitHub. The card names the calls it needs at the top of `reply-address.js`; whoever connects it maps the server's names there.
- The newest main (2a0fb24c) deletes notes that this branch line changed (`extension/README.md`, `reports/dash-resumes-1230/README.md`, `server/job-feed/FEED-SERVER.md`): conflicts for the join. I left that merge out.
- One edit was stopped by auto mode and not made: a thinner focus ring in test-glide-account. The check is unchanged and the pages keep 3 px.

LANE COMPLETE
