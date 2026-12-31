# Jobs page, step 2 (12-30): the circle, About this job, the fair offer

See it, on your own computer, with invented people and jobs:

    sh scripts/jobs-preview.sh

Then open http://127.0.0.1:4390/ and pick a person. "Pro, can apply" has the Apply button; its applications go to a stand-in on your own computer.

## What changed
**The main button** sits by the title, the match ring next to it. It stays in view while you scroll. On a phone it is a bar at the bottom that covers nothing.

**The circle.** Apply turns into a circle with four pieces, one for each real step. It only draws what `progress()` in `assets/apply.js` says, in the order it says.

| Our server says | The button shows |
|---|---|
| waiting in line | grey circle, "Waiting its turn", its number in line in the box below |
| opening, answers, resume, sending | the piece lights up, the step in words |
| a question, a code | amber: "Answer 1 question", "Type the code" |
| the company's page confirmed it | green check, "Sent" |
| stopped, failed, unknown result | no check: "See what happened" or "See how it stands", and why in plain words |
| the day is full, kept | grey circle, "Kept for tomorrow" |
| no answer from our server | stays at the last known step and says so |

After a reload the same job opens at its true step. "Apply" never shows before our server has said that no application is running. If it can't say, the button is "Try again".

**About this job.** The start of the posting, "What you do", "Read all of it" and the link to the original. Scripts, pictures and tags are dropped, everything goes in as text.

**The offer, three cases.**
1. The resume has something they ask for but not clearly: tailoring is on, with the study line and its link from `assets/sell-facts.js`.
2. The resume shows everything: "Your resume already fits this job", tailoring is off.
3. Something is missing: says what, no push to buy, tailoring is off.

A switch turns tailoring on or off, and the main button follows:

| | Tailoring on | Tailoring off |
|---|---|---|
| Pro with apply, where we can fill in the form | Tailor and apply | Apply |
| Pro otherwise, ten-pack | Tailor my resume | Apply on their site |
| No plan | Tailor my resume, $1 | Apply on their site |

## Please know
1. **"Tailored N of M" is left out, and so are the bars.** Tailoring gets one resume and the posting. It does not get the answers saved under "I have done this", so nobody can say before it is written how much the new resume will show. To show a true number, those answers have to go along to the Tailor page and into the resume, with the person's yes. Until then the box only says what the resume shows today.
2. **A job you apply to now stays in the list** with its state ("Filling in", "Sent") until the next visit. Before, it left at the press and the next job opened, so nobody would have seen the circle. Someone applying to many jobs picks the next one themselves. A running job counts in the number at the top until it is sent.
3. **"Tailor and apply" is still two presses.** It opens Tailor, and the way back leads to this job, where the button says "Apply".
4. **"Pro fills in and sends it for you" is built but switched off.** It needs `window.ATS_APPLY_LAUNCHED = true`, one line for launch day.

## What the job server has to send
"About this job" reads the answer to `needs`, asked once for each job that is opened.
- **`posting`** is the field it uses. The server copy in this repo does not send it. It sends only `lines`, which holds the requirement lines and no start or duties. The page then shows those lines under their own heading.
- The dashboard already uses `posting` for Tailor, so the live server should have it. I could not check that, or whether it is the whole text.
- With neither field the page says so and links to the company's site.
- `core.mjs` says at its top that the employer's text is never sent to be shown. The new plan changes that rule, so someone should decide it knowingly.

## Tests
`node scripts/test-pool.mjs jobs` and `node scripts/test-pool.mjs apply` run each suite in pieces side by side. Add `--browser` or `--width`.

| | Chromium 390 | Chromium 1440 | WebKit 390 | WebKit 1440 |
|---|---|---|---|---|
| Jobs page | 506 of 506 | 500 of 500 | 506 of 506 | 500 of 500 |
| Applying | 223 of 223 | 223 of 223 | 223 of 223 | 223 of 223 |
| The one-time setup | 110 of 110 | 110 of 110 | 110 of 110 | 110 of 110 |

3,344 of 3,344. WebKit is WebKitGTK, not Safari on an iPhone.

- **apply-sheet-1230 on its own**, before anything was changed: every part passed in Chromium at both widths.
- **`test-old-safari` fails, and did so on apply-sheet-1230 already.** `assets/better-wording.js` uses a lookbehind, which Safari before 16.4 cannot read. There the page works, only without the wording suggestions. Not changed here, it belongs to that lane.
- `test-dashboard` (Chromium): 26 checks at 1440 and 25 at 390 fail, exactly the same ones as before this change.

## Open
- This branch starts from cloud/glide-jobs-1230 and has the newest glide-base-1230 and apply-sheet-1230 (6d63465b) in it, as the plan asks.
- Checked against the stand-ins in this repo only. Nothing was sent, no live server was asked. The test parts that need the real apply server were not run.
- Not yet tested together with the Applications board (applications-2).
- The badge left of the account picture belongs to applications-2 and is not here.

## Pictures
Each name at 1440 and 390, made by `node scripts/jobs_pictures.mjs FOLDER`: offer-helps, offer-helps-pack, offer-helps-no-plan, offer-fits, offer-gap, step-line, step-1 to step-4, step-question, step-code, step-sent, step-stopped, step-unknown, step-offline, step-tomorrow, about, about-all, about-bare, about-missing.
