# Lane 4: Applications and Resumes (12-31)

Branch `cloud/build-4-1231`, from `dash-build-1231`, with the newest `dash-build-1231` and `cloud/build-1-1231` joined in. No switch, price or promise was changed. Nothing is on a live server.

## What you see
- **Board.** Grey columns, white cards with one thin line, letter tiles without colour, navy buttons that say what to do ("Answer now", "Enter the code"). The line under the title counts what is really there: "4 need an answer from you. 9 to follow up." Autopilot's own line stands behind it. Saved is a closed row, Past is under it. On a phone the columns stand under each other, as in the master.
- **Follow up.** Seven days after sending, a card says "Follow up", and the closed stack says how many of its cards do. We write the note, the person copies and sends it, and after a week we ask again. A day the person chose goes first: that card stands under Needs you, as before.
- **One side panel.** Same head, chip and boxes for every card, over Jobs too. Sent, interview, offer, Past and saved jobs now use `assets/app-panel.js` (no page loaded it until now). What our server has in hand still comes from `assets/apply.js`, in the same look. The older third panel in `jobs-page.js` is gone.
- **In the panel.** Did they answer, the day of the interview, a calendar file, what we sent (resume, answers, their page), what happened with the company's own words, Undo after every move.
- **Emailed code.** Company, running clock, where the email went, and Finish beside the box. Only what our server knows is shown.
- **Good news.** Fireworks from the card for an interview, over the page for an offer, none for a no. Undo stops them, and with less motion there are none.
- **Without Pro** (behind `WHO_CAN_USE_JOBS`, untouched): Did you apply?, Applied, Interview, Saved, Past, add by hand, one quiet line about Pro. Never "we sent", never codes. With the switch as it is today, these people see the page as before.
- **Resumes.** It already had the master's layout. Type, corners and quiet texts were set to it.

## Pictures (left the master, right the real page)
| Picture | What |
|---|---|
| ![](lane-4/board-1440.jpg) | Board, 1440 |
| ![](lane-4/board-1024.jpg) | Board, 1024 |
| ![](lane-4/board-390.jpg) | Board and panel, 390 |
| ![](lane-4/open-1440.jpg) | Saved open |
| ![](lane-4/panel.jpg) | Code: master, real. Sent: master, real. Interview in the master, an offer on the real page |
| ![](lane-4/states.jpg) | Real only: questions, ready to send, not confirmed, stopped, saved |
| ![](lane-4/own-1440.jpg) | Without Pro, Add a job, fireworks (switch turned in the test only) |
| ![](lane-4/own-390.jpg) | The same on a phone |
| ![](lane-4/resumes.jpg) | Resumes and its window |

## Different from the master on purpose
1. Buttons are at least 44 px high (LANES.md). The button on a card is drawn 35 px as in the master, and its edge takes the finger. The code box and Finish are 48, because a test holds it.
2. "They made an offer", "They asked a question" and "Nothing yet" stand as quiet links under "Interview" and "They said no". They exist today and must not get lost.
3. **No "Cover letter: Included".** Our server sends no letter, so it would be untrue. Without Pro the letter is shown as "Saved with it".
4. The code panel has no "From", "Subject" or "Sent 1 minute ago" unless our server knows it. "If the time runs out, nothing is lost" became "press Start again and they send a new code", and only when that is possible.
5. A saved job keeps its real button ("Apply", "Tailor my resume, $1") where the master says "Open job": the price must stand before the press. No "Closes in 3 days", because nobody sends it.
6. A question panel shows everything else we send, and "Your resume goes to ... when you press Send." That is apply-final's safety and stays word for word.
7. Kept from today: Stop all, the time left on a card, slim rows from the fourth on, not confirmed, kept for tomorrow, the search only from 10 jobs, notes, Open the full page.
8. Add a job keeps today's form (paste a posting or a link) in the master's panel, with "When did you apply?" new. It was kept small for link-reader-1231.
9. Resumes keep Select, the letter, Save it as a job and the note about files. Buttons have the dashboard's 9 px corner; the master draws 12 on this page only.

## Checks that changed
None was removed. These follow the master: "Any news?" is "Did they answer?", "They want to talk" is "Interview", "Type the code" on a card is "Enter the code", "Answer 2 questions" is "Answer now", the title "X emailed you a code" is "Type the code X emailed you", "Finish my application" is "Finish", "About 20 minutes left" in the panel is a running clock, Back is a cross. "One column at a time on a phone" became "every column, one under the other, what needs them first". "One side panel, no second one" expected `app-panel.js` not to load; now it counts the panels. "One company, one colour" became "one company, one letter", because the board's tile is white in the master.

New: `scripts/test-applications-master.mjs`, the master's `aq`, `fa`, `pa` and the panel half of `mo` on the real page. It is in `test-dash-all.mjs` as `master`.

## Tests
Chromium at 1440, 1024 and 390 (the apply tests, the job page and the dashboard at 1440 and 390), on the state with lane 1 and dash-build-1231 joined in: 303 parts, 8,206 checks. 8,202 passed in that run. The four others: three were one check at three widths that expected `app-panel.js` never to be loaded (now it checks that there is one panel and no second dialog), and one demo page of Saved resumes was cut off while loading. Both passed when run again.

| Test | Checks |
|---|---|
| test-apply-page | 502 |
| test-apply-final, with our real server | 156 |
| test-apply-sheet, with our real server | 152 |
| test-apply-break, with our real server | 58 |
| test-private-words | 153 |
| test-applications-page | 1,140 |
| test-applications-stacks (with `band`) | 273 |
| test-applications-master (new) | 256 |
| test-premium: ask, board, faults, feel, tabs, refresh, calm, circle | 150 |
| test-app-panel | 385 |
| test-job-page, test-job-emails | 558, 2,482 |
| test-glide-resumes, test-saved-resumes | 648, 154 |
| test-dashboard, test-dash-joined | 842, 297 |

Also run, because it uses `apply.js`: `test-autopilot-page` at 1440 and 390, no failure.

Not run here: `test-autopilot-look`, `test-job-feed-page`, `test-dash-plan`, `test-glide-account` and `test-apply-setup`. They belong to other lanes.

## NEEDS LANE 1
- `account.html`, `ATS_V`: `'app-panel.js': '1231dash', 'app-panel.css': '1231dash', 'job-page.css': '1231dash',`. Without it `job-page.css` keeps its old address, and people who visited before get the old file.
- `assets/account-menu.js`, sign-out, beside the other keys: `localStorage.removeItem('atshack:went'); localStorage.removeItem('atshack:cheered');`. The page does it too, but only when Applications was drawn.
- `account.html`, `#jobsFind`: `placeholder="Search applications"`. The script sets it now, a moment after the first paint.
- `#boardTabs` is empty now and can go.

## NEEDS LANE 2
- When someone presses "Apply on their site": `document.dispatchEvent(new CustomEvent('atshack:went', { detail: { id: job.id, title: job.title, company: job.company, url: job.url } }));`. This fills "Did you apply?". It does nothing for Pro or while the switch is off.
- The tiles in the job list are still in colour. The master has them white: `background:linear-gradient(#fff,#F3F5F8);color:#3A4661`.

## NEEDS LANE 5
- The view of one Autopilot job (`#autopilot/do/`) still has "Back" and a yellow Done. For the head of the panel: `.pn__bar > .pn-head` and `.pn__close.view__back`, and `pn pn--in` on its host, as `headOf()` in `apply.js` does it.

## Open
1. **Fireworks after a company's email.** The page waits for `news: { kind: 'interview' | 'offer', at: ms }` on the card from `GET jobs`. That name is mine: check it against MAIL-CALLS.md, which is not on origin. Until the server sends it, nothing plays by itself.
2. "Did you apply?" is kept in this browser only, for 14 days. On another computer the question is not there.
3. In the code panel Finish looks off until the code is complete, but pressing it earlier still sends what is typed, as today. PLAN.md wants it to work only at full length; that is a change of behaviour, so I left it.
4. WebKit was not run: its driver could not be installed here. Only Chromium.

LANE COMPLETE
