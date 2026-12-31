# Plan and Settings in the Glide look (lane "account")

See it: `node scripts/dash_preview.mjs`, then open http://127.0.0.1:8790 and pick a person at the top. Invented people, nothing can be bought.

## What changed

**Plan.** One navy card says what you have, what is left and when new ones come, with one amber button and one short line about the next step. What you pay stands under it.

| Person | The next step |
|---|---|
| Nothing bought | Start with one job you want. Tailor my resume · $1 |
| One resume | "You have tailored 1 resume so far." Tailor my resume · $1 |
| 10-pack | Found a job? Use a credit on it. Tailor my resume · 1 credit |
| 10-pack, 1 or 2 left | Nearly used up. Use it when you find a job you like. Credits never expire. |
| Pro, monthly or yearly | Found a job? Tailor your resume for it. It is included. |
| Canceled, still running | What is left is yours to use until the day Pro ends |
| Payment failed | Fix my payment |

Pro has a new card, "What your Pro includes". Tailoring to each job comes first, then the cover letter, the saved resumes and the job list. Prices, offers, button words and the calls behind them are as they were.

**Settings.** About you, Finding jobs, My answers for applications, Email (with the password), Privacy and data. "For developers" (the API) stays last. "Job you want" moved to Finding jobs. My answers and the job search show only for the accounts that have them switched on, as before.
"Saved" stands under the field in a line that is always there, so nothing moves. A failed save keeps the words, offers Try again and says what we know: check your connection, sign in again, or just "Not saved."

**assets/glide.css.** No name was renamed or removed. New: `g-head`, `g-h2`, `g-dark`, `g-big`, `g-bar`, `g-note`, `g-link`, `g-field`, `g-say`, `g-focus`, and the colors `--g-kick --g-bad --g-badb --g-edge --g-ondark --g-focus`.
`g-btn` now also works on a link (it came out blue and underlined), uses the page's font, and has a focus ring and an off state. Put `g-focus` on a page's panel and everything in it gets a visible ring, blue on light and amber on navy.

**Files.** `assets/glide-account.css` is new. The old Plan and Settings rules left `assets/dash-plan.css`, which keeps the page title, the first steps and the empty Resumes page. In `account.html`: two stylesheet links, the two panels, a few lines in `paintPlan` and in the self-saving fields.

## Tests

| Test | Result |
|---|---|
| `node scripts/test-glide-account.mjs` (new; Chromium and WebKitGTK at 1440, 1024 and 390, side by side) | 1,789 of 1,789 |
| `scripts/test-dash-plan.mjs`, Chromium 390, 768, 1440 | 535 of 547, the same 12 fail on the base |
| `scripts/test-dash-plan.mjs`, WebKitGTK 390, 1440 | 343 of 351, the same 8 fail on the base |
| `scripts/test-dashboard.mjs`, both browsers | 102 fail, the same 102 as on the base |

The new test covers 12 people on Plan and 4 on Settings: contrast of every text (AA), field edges, focus rings, button size, no jump while loading or saving, no new price, one amber button, and the exact billing calls.

## Open

1. **The existing tests were not green to begin with.** Their failures on `glide-base-1230` are in Applications, Resumes, the account menu and the editor (old names such as "My jobs"). They belong to other lanes and were left alone. In WebKitGTK the `test-dash-plan` walk for a new person stops at an arrow key the test driver does not know, also on the base.
2. WebKit here is WebKitGTK, not Safari on a real iPhone or Mac. Its phone-sized window never gets the focus, so focus rings were not checked there (17 pages). They were checked in the other five.
3. "You have tailored 1 resume so far" needs the order to be counted on the account. Someone who paid $1 without signing in sees the page for "nothing bought".
4. Several lanes may add the `glide.css` link to `account.html`. Keep one when putting them together, before the pages' own css files.

## Pictures

Each picture: Chromium on top, WebKit below, at 1440, 1024 and 390. The name says the person and the page. `not-saved.jpg` is the failed save, `delete.jpg` the delete account part.
