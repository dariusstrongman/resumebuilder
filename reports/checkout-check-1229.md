FIX

# Checkout check, 12-29

Checked `page-advice-1229` at 552c64b against `main` at 1b6804f. Everything was mocked: no order, payment or sign-in left the test machine.
Browsers: Chromium and WebKit 26.6, at 390 and 1440 wide. Line numbers are on the branch.

The change in 552c64b works, and no order was sent twice by itself. Four new problems came in with this branch. Fix 1 to 3 before it goes live. 4 is small.

## New on this branch (live main does not have these)

### 1. A refresh can bring back dead buttons, including "Buy a 10-pack" and "Manage subscription"
`assets/so-attrib.js:48` (what counts as busy) and `:65` (puts the saved page back).

The new "refresh opens on what was there" code saves the page's HTML, disabled buttons included. It skips a busy page only when the disabled button has `data-pay`. These buttons do not have it.

- **Account:**
  1. Sign in and open `/account.html#settings`.
  2. Press "Buy a 10-pack code", or as a Pro member "Manage subscription" or "View billing history".
  3. Refresh before the server answers.
  - Result: the button is disabled, and still disabled after a second refresh. "View billing history" also keeps saying "Loading…". The same happens to "Manage subscription" on `#plan`. That one worked again when the page was opened from a link instead of refreshed.
- **Editor, downloads:** open `/dashboard/edit/?id=...`, press PDF, refresh before the file comes. PDF and Word are both disabled, and PDF says "Preparing...".
- **Editor, whole page:** open a saved resume while the connection fails, so it says "We could not open that resume". Refresh with a good connection. The resume loads underneath, but the message stays and the downloads stay disabled.

Seen in Chromium and WebKit. Main: every one of these works after the refresh.

### 2. A paid customer's page never asks for the resume if `paper.js` does not load
`success.html:200`, called from `:221`, before the order is requested at `:329`.

1. Come back from checkout to `/success.html?session_id=...` while `/assets/paper.js` fails to load once.
2. The script stops with "ATSPaper is not defined". After 20 seconds the server had been asked 0 times, and the page still said "Writing your resume".

A refresh with the file available shows the resume. Seen in Chromium and WebKit. Main: the resume shows.

Same cause, checked in Chromium at 390:
- `/assets/file-names.js` missing: the page says "Your resume is ready" but has no download buttons (`success.html:447`).
- `paper.js` missing on `/tailor/` or `/tailor.html`: a code order is never sent and the page says the connection dropped (`assets/tailor-progress.js:166`). No credit is used.

Main shows the files and completes the order in both cases.

### 3. "Nothing was sent" is shown for an order that was sent
`assets/fail.js:22`. The offline check comes before the "could not confirm" check.

1. Place a code or Pro order.
2. Go offline after it is sent, and stay offline until the page stops checking (200 seconds).
3. The page says: "You're offline. Nothing was sent. ... Connect and try again." The server had received and run the order. The "Check again" button is missing.
4. Reconnect more than 10 minutes after ordering and press the button, as the page advises. A second order goes out and the mock counted two runs.

Seen in Chromium and WebKit. Main: it says it could not confirm the order and to check email first. Pressing again on main also sends a second order, but the customer was warned.

### 4. Finished files can appear about 20 seconds late (small)
`assets/tailor-progress.js:125`. The download buttons wait for the page picture.

Finish a code order on `/tailor/` while cdnjs.cloudflare.com hangs. The buttons came after 21 seconds in Chromium and WebKit. Main: 1 second. The success page is not affected.

## Already on live main too

### 5. A card order that drops late still gets the long wait
`assets/tailor-flow.js:158`, the `late()` part. It covers every order with a ticket, so also $1 signed in and $1.50.

1. Press the order button on a very slow line, and let it drop 40 seconds or more after sending (tested at 45 and 47 seconds).
2. The button stays off until about 200 seconds after the order. Then the page says "We couldn't confirm this one ... Please don't order again yet", although only a checkout link was requested.

This misses the "about 5 seconds" goal for late drops only. Orders that drop at once are fine. Main: same.

### 6. A Pro member is told "You weren't charged" when the plan check has not finished
`assets/tailor-flow.js:158` relies on `isProUnderCap()`, which is false until the plan is read (`app.js:154`).

1. As a Pro member open `/tailor.html` while the plan look-up is slow (8 seconds) or fails. The button says $1.00.
2. Order, and let the line drop after 1 second.
3. The page says "You weren't charged", but the server ran it as a Pro order. Pressing again while it still runs sent a second order: two of the 50 used in the mock.

Main: same.

### 7. Pressing again after a refresh, while the order still runs, sends a second order
`assets/tailor-flow.js:143-146`. The page asks once, gets "still working", then sends a new order.

1. Place a code order and refresh after 1 second. The page does warn you to wait.
2. Press the button again while the first order runs. Two orders are sent.

If the first order has already finished, the branch now shows that result and sends nothing. Main sends a second order in both cases.

### 8. Two tabs can swap card orders
`assets/handoff-store.js:8-9`. All tabs share one storage slot.

Fill `/tailor/` in two tabs with different resumes and press both buttons within a moment. In Chromium the first tab went to checkout with the second tab's resume and email, and the second tab sent nothing. It did not happen in the one WebKit run. Main: same.

### 9. The last result stays after signing out
`assets/tailor-progress.js:30`. The saved result is not tied to an account.

Finish an order on `/tailor/`, sign out, and open `/tailor/` in the same tab. "Your last resume is ready, View" still opens the member's resume. It also shows when another account signs in in that tab. Main: same.

### 10. With browser storage fully blocked, card orders cannot start from `/tailor/`
`assets/tailor-workspace.js:443`. The page says "That didn't go through" and the button works, but every try ends the same way. `/tailor.html` works. Main: same.

**About 3, 6 and 7:** a comment in the code says the real server answers the same order sent again within 5 minutes with the first result. My mock does not do that, and I did not check the real server. If it is true, 6 and a quick second press in 7 would not use a second credit. In 3 the second press comes after more than 10 minutes, so it would not help there.

## What passed

| Check | Result |
|---|---|
| Card order drops as it is sent: $1 and $1.50, guest and signed in, both pages, both widths and browsers | Told "You weren't charged" in 1 second or less, one order sent, nothing more sent in the next 9 seconds, button works, second press reaches checkout. In Chromium at 1440, `/tailor.html` was covered by the site's own check, without $1.50 signed in |
| Code and Pro orders whose line drops (Chromium 390, WebKit 1440) | Page waits, shows the finished resume, one order |
| Pro order start to finish, plan read from a mocked subscription, double click | One order, sign-in token sent, files shown, still there after a refresh |
| Pro member at 50 of 50 | Button says $1.00, asks before checkout. Yes, no, back button and dropped line all work |
| Signed in but no token available | Nothing sent, asks to sign in |
| Double click, back from checkout, refresh while the checkout link is made | No extra order, button works |
| Two tabs with code orders | Two separate orders |
| Storage blocked or full: code orders, `/tailor.html`, paid page | All work |
| 10-pack button on the pricing page when the request drops | Message shown, button works |

## The site's own checks

| Check | Result |
|---|---|
| Page choice | Pass (112) |
| File names | Pass (42) |
| Gap report | Pass (78) |
| Empty order | Pass (10) |
| Waiting screen: `fails`, `pages`, `wait` | Pass (196, 66, 24) |
| Other script tests | Pass, except the two below |

- `scripts/test-so-attrib.mjs` fails on the branch and passes on main. The new code reads `performance`, which the test's fake browser does not have. Real browsers do, so this is the test and not the site, but its checks no longer run.
- `scripts/test-old-safari.mjs` (new on this branch) fails on `assets/posting-match.js`. That line is on main too. It uses a pattern that Safari before 16.4 cannot read. I did not test an old Safari.

## Not checked

The real server, real Stripe, real sign-in, and real phones. Two people sharing one browser were only tested as in 9.
