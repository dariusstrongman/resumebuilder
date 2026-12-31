# Building the tailor box for real

The box replaces one step: `toTailor()` in the dashboard's Jobs tab opens a box, not `/tailor/`. The order server stays the one that decides prices, plans and payment. That server is not in this repo, so what it does is taken from what the pages here send and expect; check the points marked (check) on it.

## What already exists here
- The press: `toTailor()` and `deal()` in `assets/job-feed.js`; `startTailor()` in `account.html`. Both stay for "Edit first".
- The frame: `.js-win` in `assets/job-search.css` (window on a computer, full sheet on a phone). The preview uses it as it is.
- The resume that is picked and the match: `resumeFor()`, `matchOf()`, `offerFor()` in `assets/job-feed.js`.
- Reading a file: `assets/tailor-resume-file.js` and `extractTextFromFile` in `app.js`. A posting pasted by mistake: `assets/job-ad-ask.js`.
- The order: `buildTailorBody()` and `requestTailoring()` in `assets/tailor-flow.js`: one ticket for each order, no second order while the first is not answered, a fresh sign-in with each order.
- After paying: `success.html` asks `{ mode: 'fulfill', session_id }` until the files are there.
- Going back to the page a person came from: `return_to` exists for Pro (`assets/pro-step.js`), not for a single resume or a 10-pack bought with one.
- The words for a failed read or a canceled checkout: `assets/fail.js`, `assets/tailor-flow.js`.

## Files to touch
1. New `assets/tailor-box.js` and `.css`, loaded at the first press only. Start from `src/box.js` and `src/box.css` here; the sample match, file reading and waiting come out.
2. `assets/job-feed.js`: `toTailor()` opens the box; the strip and the main button learn "being made"; `caseOf()` "made" gets Open, PDF and Word.
3. `account.html`: hands over the saved resumes, `offer()`, the order call and `getFiles()`; on return it reads `#feed?order=...` once and cleans the address.
4. `assets/tailor-flow.js`: today it reads `window.isProUnderCap`, `RESUMEGO_USER_ID`, `ATSSell`, `WEBHOOK_URL` and `getPromoCode` from the Tailor page, and it uses `confirm()`. Pass these in as arguments, so both pages share one order path. Do not copy it.
5. `success.html`: stays for orders from the Tailor page and as the way back when the dashboard does not open.

## Server answers needed
| What | Today | Needed |
|---|---|---|
| Checkout for one resume or 10 | `payment_url` | the same, with `return_to`: only a fixed list of our own places, never a free address. Both ways back: paid and canceled |
| The order while it is made | `fulfill` answers `processing`, then files | the same, plus the job it belongs to, so another device shows it too |
| "Which orders of mine are open?" | none | a list for the signed-in person: being made, ready, failed. The dashboard asks once when it opens |
| The finished resume | Pro: a row in `resumes`. One-off: files and email, deleted after 7 days | a row for a signed-in person who paid once, with title, company and job (check) |
| Save an uploaded resume | none: the dashboard never adds a new row by itself | an answer that saves text and name, once for the same text |
| Match of a new resume | the job's answer carries matches for saved resumes only | the same check for the resume just saved |
| Which resume belongs to a job | `applications.resume_id`, but that list is Pro only (`WHO_CAN_USE_JOBS` in `assets/jobs.js`) | the job kept on the resume itself, or that list for everyone |

## Money: never twice, never lost
- **Two presses, two tabs, a slow line.** One order number is made when the box opens and goes with every try. The server gives the same card page for the same number. The button stays off until the page leaves.
- **Paid, then the tab is closed.** Making starts from the payment message of the card company, not from the person coming back (check). The email goes out either way, and the open-orders list shows it at the next visit.
- **The payment message comes twice, or together with `fulfill`.** One order, one making: the server marks the payment number before it starts.
- **Paid, but making fails.** Try again on the server by itself. After that the job says so in amber, with the refund words of today. Never "try again" with a second payment.
- **Pro.** One is counted when the order is taken and given back if it fails. A second press with the same order number counts nothing.
- **Pro, none left, or the plan is not known.** The price stands on the button before the press. If the server then says "this one costs money", the box shows the price and waits for a new press. It never opens the card page by itself.
- **The price** is what the server says. The box sends what was picked (1, letter, 10), never an amount that is trusted.
- **10 for $5.** This resume is the first of the 10. The code has to be on the account before the person is back, or the next job asks for $1 again.
- **Back from the card page without paying.** "Checkout canceled. Nothing was charged." comes only after the server says the order is not paid. A person can pay and still press Back.
- **The resume and posting** are never in the address, only the order number. An order is shown to its own signed-in owner only.

## Other risks
- Privacy page: one-off results are "deleted after 7 days". Showing them on the job and under Resumes for good needs new words there and on the Tailor page, approved by the owner, before this goes live.
- An uploaded resume is saved only when the person goes on, as the box says. Closing the box saves nothing.
- One page is used without asking, as recommended today. Two pages is behind "Edit first".
- The box is a new way to the same order, so count its steps in the statistics before the Tailor step is taken away.

## Order of work
1. Server: order number, open-orders list, `return_to`, saving for one-off orders. Test with sample payments: press twice, close the tab, Back after paying, message twice, making fails.
2. `tailor-flow.js` without page globals. The Tailor page must work exactly as before.
3. The box for Pro with a saved resume: no card page, so the smallest risk.
4. Upload, paste, "Looks right?" and saving.
5. The card path for $1, $1.50 and 10 for $5, behind a switch, first for the owner's own account.
6. New privacy words, then everyone. The switch back to the Tailor page stays for a while.
