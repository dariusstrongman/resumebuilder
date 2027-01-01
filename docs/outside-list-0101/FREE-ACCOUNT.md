# The free account, as an outside reader met it (January 1)

Branch `cloud/free-account-0101`, from `origin/main`. Live code, no demo switches, nothing deployed. Checked in the code and in the made-up preview only; nobody signed in anywhere.

| | What was said | True? | Now |
|---|---|---|---|
| a | Opening the builder creates an empty "General Resume" | True | Fixed in the builder and in the dashboard |
| b | The words about saved things contradict each other | True | One rule, one wording |
| c | The dashboard does not link to the free builder | True | One link, where there is no resume yet |
| d | Two tabs overlap for a moment | True | 0 frames, measured |
| e | Settings has no sign out | True | Added |

## a. The empty resume

The builder's source is in this repo (`builder-app/src`), so it is fixed there, and `builder/` is built anew from it. (`main` rebuilt here gives the same size and the same words as the bundle that was committed, so the source is the right one.)

- **Cause:** `#/start` and `#/r/<id>` saved a blank record at once, and a signed-in person's blank record was sent to the account.
- **Rule** (`hasWriting` in `model.ts`): a resume is saved once it holds a word, a picture or a section the person named. A look, a career stage, the resume's own name or an empty entry does not count. Until then it lives in the tab only (a reload keeps it, closing the tab does not) and nothing says "Saved".
- **Changed on purpose:** since December 29, picking only a look was kept as a draft. That goes against the new rule, so it is not any more. `e2e/continue.mjs` now expects this.
- **Old empty ones:** hidden in the builder's list, the dashboard and the editor's list, and not counted. **They are not deleted**, they are still rows in the table. If the question "which are empty" fails or takes over 4 seconds, the list shows all.
- **Left:** an old row with an empty job in it holds the words "Job title", so it still shows.

## b. How long things stay

> Your saved resumes stay until you delete them. Without Pro, their PDF and Word files are deleted after 30 days.

**What the code shows:** the text is a row in `resumes` that nothing in this repo deletes except the person; the builder saves it for free; the Tailor page says an order made while signed in stays in the dashboard until it is deleted.
**What it cannot show:** the job that deletes files runs on the order server, which is not in this repo. The 30 days rest on the privacy page, the dashboard and your rule. Please confirm two things there: the 30 days, and that a signed-in $1 order is saved.

- The sentence, or its short form, now stands in Resumes, the line on a resume whose file goes soon, Plan, Privacy, Help, Contact, the home page questions and `llms.txt`.
- Pro no longer sells "saved resume history" or "Every resume saved". It sells what is only Pro: the files stay. Changed in Plan, home, Pricing, Pro, Help, Terms, ATS guide, the page after an order, pay-once tools, vs Teal.
- Gone: "$1 resumes arrive by email. Pro saves them here too." The Tailor page says the opposite.
- **Please read `privacy.html` and `terms.html` before this goes live**: one sentence changed in each.
- **One open question:** the dashboard makes the files again from the text when somebody downloads. So a person without Pro can still download after 30 days, and "the files stay" is a small thing to sell. The old privacy text said so ("so you can still download them"); that half sentence is gone with the new wording.

## c. The free builder

Under "Upload my resume" on the empty Resumes page: "No resume yet? Build one free". It is not there once a resume is.

## d. Two tabs at once

Every painted frame after a press, 1440 and 390, server at 0 and 400 ms, a new free account and a Pro one, calm and with fast presses (`scripts/test-tab-overlap.mjs`).

| | Frames with two tabs' words |
|---|---|
| Before, new free account | 63 of about 290 for 7 switches (9 each, about 150 ms), at both widths and both delays |
| After, both accounts | 0 |

The old page was faded out over the new one on purpose. Now it goes in the same frame the new one arrives. When Autopilot opens for the first time its white outline stands there without words for 2 to 5 frames; the old fade used to hide that.

## e. Sign out

Settings, Account, last line of "Sign-in". It is the same sign out as in the round menu, and it asks first when something is not saved.

## Proposals, nothing built

**Plan, settings and sign out.** Keep one place: the round button, at the same spot on every page, with the same four lines (Dashboard, Plan and billing, Settings, Sign out). Today the other pages say "Account" and leave out Plan. Give the button the word "Account" beside the letter on a wide screen, so it reads as a menu. No second row of links.

**Past grades.** Keep the date, the score and the file name of each grade for who is signed in, never the resume, and show them as a short list under Resumes. It needs a new table and a line in the privacy page, which today says a graded resume is not kept.

**Change your email.** A "Change" button beside Email in Settings. The sign-in service can send a link to the new address, and the change counts once it is pressed. First check that Stripe and the 10-packs go by the account and not by the address.

**Export your data.** One button in Privacy and data: a zip with each resume as Word, the jobs as a table, and the profile and answers as text. It can be made in the browser from what the person may already read, so the server needs nothing new.

## Checks

- All pass: `test-free-account` (new), `test-tab-overlap` (new), `test-glide-resumes`, `test-glide-account`, `test-dash-plan`, the tab parts of `test-premium` and `test-dash-joined`, and in the builder `nothing-saved` (new), `account-save`, `delete-undo`, `continue`, `account`, `save-tabs`, `journey`, `steady`, `fast-typing`.
- Fail the same way on `main`, so not from here: 7 lines of `test-saved-resumes`, and the builder's `smoke`, `c5` and `c7`. `smoke` and `c7` wait for old price words.
- Not run: Safari's engine (not installed here), the builder's PDF checks (no drawing was changed), `tailor-handoff` (needs an address from outside).
- **Left for the merge:** `py scripts/gen_sitemaps.py --write --refresh-dates`, then `gen_llms.py --write`. The page dates need the full history, which this copy does not have.
