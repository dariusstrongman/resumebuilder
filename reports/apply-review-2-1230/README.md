# Second review of the auto apply code, 12-30

Independent review. No product code was changed on this branch. Everything ran on this machine against the invented people, forms and servers in the repo. No company's form was opened and no live server was called.

| Branch | Commit reviewed | Verdict |
|---|---|---|
| cloud/apply-ask-2-1230 | 252a16b5 (same product code as b582e9bf) | **SHIP** (0 findings) |
| cloud/apply-line-2-1230 | b8128a11 (same product code as 1a2bf5fc) | **FIX**: 2 findings |
| cloud/apply-join-1230 | 6a4c97f5 (same product code as a782106a) | **FIX**: 5 findings |
| cloud/apply-join-sheet-1230 | 855183ac (same product code as 54fb5110) | **FIX**: 3 of its own, and the 5 of apply-join |

All four READMEs came within the 90 minutes (02:41 to 04:11 UTC). apply-ask-2 was the last. The review was done on the earlier commits, and I compared the final ones with them: only tests, reports and pictures were added, no product code.

Every finding below was reproduced here. Every fix was tried in a scratch copy, and the fault was gone. The fixes are in this folder as patches: `fix-line.patch`, `fix-join.patch`, and `fix-sheet.patch` (which holds the join fixes too). They are proposals, applied nowhere. The scripts that show the faults are `line-repro.mjs`, `join-repro.mjs` and `sheet-repro.mjs`; the first line of each says how to run it.

---

## 1. cloud/apply-ask-2-1230 at 252a16b5: SHIP

Reviewed: the lines changed since 96e0e1f7 in `answers.js` and `questions.js`.

**No wrong answer found.**

- I put 25,416 question, person and option combinations through both the old commit and this one, and compared them. 171 that used to fill in are now left to the person. 189 fill in anew or differently. I read all 189: they come from the two repaired reading faults ("with AWS" and "with Access" lost their first letter, and choices given in months), and all are right.
- About 450 trick cases of my own: other skills with a similar name, employers, "with" against "as", ranges, months, "Yes, but". No wrong answer that this change brings in.
- Tests run here in Chromium: all 105 test files of `all.cjs` pass, among them the hidden-trap forms, the unseen forms and the planted mistakes. The matcher passes 1,748 of 1,748, again on 252a16b5. WebKit was not run here.

Not a fault of this branch, but it has to happen: cloud/apply-line-2-1230 still holds 96e0e1f7 of the matcher. The SHIP here counts only once 252a16b5 is merged there and the matcher tests are run again.

---

## 2. cloud/apply-line-2-1230 at b8128a11: FIX

**The first old finding is closed.** Consent taken back in the line, while the browser starts, while the page loads, while it fills in and between two rounds: nothing more of the person reaches the page. The same with Autopilot off after a restart. **The second one is closed only in part**, see 2.2.

No second send was found, and no data of one person reached another: "Start again" three times and Send three times at once gave one application; a server killed right after Send gave one; another person's calls on the job got 404.

### 2.1 Sent without permission: "for all my jobs" counts from an old page after it was switched off
- **Reproduce:** `line-repro.mjs`, line 1. `PUT consent` on, `DELETE consent` off (`GET jobs` says `all: null`), then `POST jobs` with `consent: { kind: "all", version, words }`, as a dashboard tab does that was open before. The application is **sent with nobody pressing Send**. Line 2: the same for a person who never switched it on. The page side is `join-repro.mjs` R4: a tab left open sends `kind: "all"` after the switch went off elsewhere. From a saved job in My jobs, no words about it stand on the screen.
- **Line:** `apply-runner/src/dashboard.mjs:153`. `kind: "all"` is taken from the page and never compared with the setting.
- **Fix:** after line 153 add
  `if (application.consent?.kind === 'all' && !kept_(person)) delete application.consent;`
  It is then filled in for a look. The page must go along with it: when both boxes are ticked it saves the setting and hands over the job at the same moment, so that first job has to say `kind: "job"`. That line is in `fix-join.patch` (`assets/apply.js:187`). Ship both together.

### 2.2 An emptied private answer still comes back, when the question uses other words
- **Reproduce:** `line-repro.mjs`, line 2b. Save answers for "Gender", "Are you male or female?", "How do you identify?" and "Are you Black or African American?", then `PUT me` with `picked: true` and nothing private chosen. Only "Gender" is gone. The other three stay saved, and the matcher fills them in on the next form. The dashboard offers "Remember my answer", already ticked, for all three.
- **Line:** `apply-runner/src/standing.mjs:19`, the list `ABOUT`. Also not known to it: person of color, queer, trans, nonbinary, Latine, sexuality, sexual identity, sexual preference, impairment, chronic condition, form CC-305, served in the Army, National Guard.
- **Fix:** add those words to `ABOUT`, as in `fix-line.patch`. With it, all of them are gone after emptying.

**Tests run here:** permission 39 of 39 checks (again on b8128a11), break-it 32, first-try 76 (consent, boxes, the line, the day, killed, two tabs, the codes, one job, limits), apply-sends 51, check 33, modes 35, steps 26, data 19, crash 17, track 21, replies 35, phone 21. No failure. They miss 2.1 and 2.2 because none posts `kind: "all"` with the setting off, and none empties an answer whose question has other words.

---

## 3. cloud/apply-join-1230 at 6a4c97f5: FIX

### 3.1 A wrong answer at the next company: "which days can you NOT work" is kept as when they can
- **Reproduce:** `join-repro.mjs` R3. The form asks "Which days are you unavailable to work?" in a box to type in. Type "Sundays" and press Next; "Remember these words for the next company" is ticked already. The server now holds `facts.avail = "Sundays"`. The filler of apply-line-2 then writes "Sundays" under "What days are you available?" at the next company, and with the consent box ticked nobody sees it. It also replaces a right availability from the setup. The same for "What days can you not work?", "What shift do you work now?" and "Which days do you need off?". In the other direction, a saved "Monday to Friday" stands ready in the box under "Which days are you unavailable to work?".
- **Line:** `assets/apply.js:337`, `ownWords`.
- **Fix:** keep it only for a question about the whole availability, and never for one that is turned around:
  `/\b(your availability|days and (hours|times|shifts))\b/i.test(q.ask) && !/\b(unavailab\w*|not|cannot|off|limit\w*|restrict\w*|interview|call|notice)\b|n['\u2019]t\b/i.test(q.ask)`

### 3.2 Untrue: "We ask you before we send it", and then the job just stands still
- **Reproduce:** `join-repro.mjs` R7 and R8, with the real server of apply-line-2. Tick the box, press Apply, then "Ask me before you send it". The page says "We ask you before we send it." The server has stopped the job, and 15 seconds later it still stands there as "Stopped". Nobody is ever asked. The same with "Turn it off" in My answers, which says "We ask you before each Send, also for jobs still in the line."
- **Why the builder's test is green:** the stand-in server lets the job run on to Check. The real one stops it and waits for `POST jobs/:id/again` (apply-line-2, `DASHBOARD-CALLS.md`).
- **Line:** `assets/apply.js:152` (`askFirst`) and `:538` ("Turn it off").
- **Fix:** after a good answer, look again and call `again(id)` for each card with code `stopped` and `canAgain`. This is `lookFirst` in the patch. With it both jobs end at "Ready to send". Make `apply_stub.mjs` stop the job too. The README of apply-line-2 names this change for the page builder; the join was tested against the older server (7838f1a8), where it does not show.

### 3.3 A lost application: "Start again" or "fill it in again" can take the old one away and start nothing
- **Reproduce:** `join-repro.mjs` R6. Press "Start again" while the server takes 2.5 seconds to close the old one, and the page asks for the list in that time, which it does every 3 seconds while another job runs, or when the person comes back to the tab. The old application is deleted, none is handed over (1 `POST jobs` in all, 0 on the server), and the page goes on showing the old one. From "Ready to send", the answers they gave go with it.
- **Line:** `assets/apply.js:101`, `delete mines[x.id]` also removes the note of a job whose old try is just being deleted at line 193; line 195 then stops without a word.
- **Fix:** set `p.clearing = true` before `o.calls.remove(id)` and false after it, and at line 101 skip a job that is `clearing`.

### 3.4 Lost answers: the server did not take one, and the page says nothing is lost
- **Reproduce:** `join-repro.mjs` R5. The server answers 500 to an answer. The page goes on to the next question without a word, above "Nothing is lost if you leave. We keep this open for you." After a reload the question is open again. The silent catch was there before this branch; the promise under it is untrue all the same.
- **Line:** `assets/apply.js:360`, the `catch` speaks only when there is no connection.
- **Fix:** an `else` that says it: "Our server did not take this answer yet. It is only on this page. Stay here, and it goes along when you press Send."

### 3.5 Untrue: "It did not start. Nothing was sent." about one that went out
- **Reproduce:** `join-repro.mjs` R1. The page still shows a job as failed, the server has it as sent (`sent: "yes"`), and the answer to the delete gets lost. After three looks the page says "It did not start. Nothing was sent." and offers "Try again". Rare, because two things have to go wrong together. The server's own mark still refuses a second send of the same job.
- **Line:** `assets/apply.js:101`, the countdown of `unsure`, and `:193`.
- **Fix:** with the `clearing` mark of 3.3, say instead: "We could not see how the last try ended, so we did not start again. Check your email, then press Try again."

**Tests run here:** apply page 213 of 213 (1440) and 214 of 214 (390) in Chromium, on the commits before a782106a; setup 440 of 440. With `fix-join.patch`: 215 of 216, and the one that failed ("undo, still closing", an empty message) passed 3 of 3 alone.

---

## 4. cloud/apply-join-sheet-1230 at 855183ac: FIX

It holds all five findings of part 3, at the same lines (3.2 at `:152` and `:611`). **3.1 is worse here:** `sheet-repro.mjs` S3. With "Monday to Friday, any shift" saved, the screen fills it in under "Which days are you unavailable to work?", counts it as answered, and Send sends it although they never touched it.

### 4.1 Untrue: "Remember my answers" taken off, and the answer is still remembered
- **Reproduce:** `sheet-repro.mjs` S1. Tap Yes at "Are you authorized to work in the United States?", then take the tick off "Remember my answers for the next company". The server still holds `workUS: "yes"` and uses it for every later company. No message. A tap is saved at once and the box stands below the questions, so this is the usual order.
- **Line:** `assets/apply.js:439`. It calls `forget` for the question's words, but this answer was kept as a setting (`known`), which `forget` does not touch.
- **Fix:** put the setting back to what it was before this screen, and save it with `saveMe`. In the patch.

### 4.2 An emptied answer is sent after all
- **Reproduce:** `sheet-repro.mjs` S2. Type an answer and leave the box, then empty it. The screen says "1 answer to go". Reload: the page says "Ready to send", with the emptied text in the list.
- **Line:** `assets/apply.js:402`, `save` leaves without telling the server when the box is empty.
- **Fix:** when an answer was sent before and is empty now, call `answer` with `answer: ""`. The server of apply-line-2 opens the question again. Checked with a stand-in that does the same, not with the real server.

### 4.3 Their form offers other choices now, and the page goes on showing the old ones
- **Reproduce:** `sheet-repro.mjs` S4. Choose "South" of North and South; then the company's form offers East and West under the same question. The screen still shows North and South with South chosen, counts it as answered and offers Send. The new choices never appear.
- **Line:** `assets/apply.js:389` (`sheetFor` keeps the first version of a question) and `:449` (the screen is not drawn again when only the choices differ).
- **Fix:** take over the question when its kind or choices differ, drop an answer that is not among them, and put the choices into the key of the screen. In the patch.

**Tests run here:** apply page 495 of 495; better wording 497 of 497. `test-apply-sheet.mjs` against the server of apply-line-2, not the older one the builder used: "in My jobs as applied, with what was sent" failed in both full runs, because the test does not wait for the copy; with a wait it passes on both widths. In the second run, with other tests beside it, "stop" (1440) and "two tabs" (390) failed too; each passed alone. With `fix-sheet.patch`: apply page 247 of 247, after a first run with one "undo" failure that did not come back in 12 tries.

---

## Notes

- `scripts/test-job-feed-page.mjs` passes 984 of 1,008 checks here on apply-join. The failures are in "kinds of work", "pro" and "tailor", the parts its README names: the job server in this branch is older than the page.
- `one-flow` hung once here and was stopped by its time limit. Run again by itself it passes 16 of 16, on b582e9bf and on 96e0e1f7.

APPLY REVIEW 2 COMPLETE
