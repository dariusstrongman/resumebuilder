# apply-line-2-1230

The server that fills in and sends applications in the background. Start: origin/apply-line-1230, commit 7838f1a8, with its HANDOVER.md. Branch: cloud/apply-line-2-1230. Not installed, no live server called, no real form opened.

- Both findings on 4e3834a6 were only partly fixed. They are fixed now, with tests that fail on 4e3834a6.
- No test sent one application twice, and none sent one without a yes.
- apply-ask-1230 96e0e1f7 is in (merge 9326ad31).
- **apply-ask-2-1230 is NOT in.** Its README did not come within 40 minutes (fetched every 3 minutes, 02:05 to 02:45 UTC, looked again before this README). See "Open", 1.

## What changed (lines on this branch, in apply-runner/src)

**1a. No yes, nothing of the person on the page.** Before, the resume stayed back, but name, email, phone and answers were still typed into the page.
- One question, `permit` (store.mjs:296). It is asked before the page is opened (runner.mjs:100 and :176), before anything is handed to it (:543), every second while it is open (:357) and in `claim` right before Submit (store.mjs:273). `cancel` asks Autopilot once more between the record and the press (store.mjs:314).
- Only a clear yes from Autopilot counts. No answer, an error or a promise is a no (`pilotNo`, store.mjs:293).
- `early` (store.mjs:305): a job that goes out without a look is not opened when the day is full, the company had two already, or the yes is older than a day.
- Stop and "ask me first" close the page at once, not within a second (dashboard.mjs:53).

**1b. Emptied stays empty** (standing.mjs:11 to 45). A private answer came back in more ways than the older setting. All of these are closed:
- an answer saved by its question ("Gender: Female")
- a "decline" nobody picked
- a page that was open before
- a job already in the line, and "Start again" after a code (`unfilled`, store.mjs:312)
- an answer emptied on the card (store.mjs:425)

**3. Found while trying to break it, all fixed**
- "Apply without asking" was switched off while another page of the same person was saving something. The old copy switched it on again, so later jobs would have gone out without a yes. The settings are now read after the request is complete (dashboard.mjs:109, 119, 135). Same for a job taken in at that very moment (:157).
- Stopped, and then the server died: the job stood in the line for ever. It now ends as stopped (store.mjs:245, 365).
- A job kept for the next day could be refused as "more than a day old" when it began (store.mjs:110, 189).
- Send for tomorrow with the page still open: it ended with "limit reached". Now it waits for the day (dashboard.mjs:202).
- A busy disk during the one-second look could take the whole server down (runner.mjs:336).

## For the page builder: one thing looks different
After "ask me first", or after the setting is switched off, a job on its way becomes `needs you`, code `stopped`, with `why` and `canAgain: true`. `POST jobs/:id/again` fills it in for a look, and it waits at `check`. Before, it went to `check` by itself, but for that it filled in the page without a yes. Today's page shows it as "You stopped this one" with "Start again" (read in its code, not tried in the page); the sentence "We ask you before we send it" should say that one press is needed. Two existing checks in first-try.test.mjs were changed to match, one was added, and "Autopilot is asked exactly twice" became "at least three times". DASHBOARD-CALLS.md is up to date.

## Tests
All on this branch's final code, on Linux, against the fake company in the repo only.

| Set | Good | Bad |
|---|---|---|
| New: permission.test.mjs (taken back 13, Autopilot 9, emptied 18) | 40 | 0 |
| New: break-it.test.mjs | 55 | 0 |
| first-try.test.mjs, all 23 cases, "a code after Send" included | 164 | 0 |
| test/run.sh, all four parts | 323 | 0 |
| replies, track | 56 | 0 |
| **Apply server together** | **638** | **0** |
| Extension, all.cjs, test files | 105 | 1 ("hourly flow", see Open 2) |

The new permission checks on 4e3834a6: 30 of 40 fail, every one marked (old) among them. "Stopped and killed" fails there too, 3 of 4.

New: `test/permission.test.mjs` (the two findings), `test/break-it.test.mjs` (the hard cases), `test/dash-kit.mjs`.

| Hard case | What was done |
|---|---|
| Same job twice | six addresses at once, two cards, "Start again" three times beside a new application, a code three times |
| Last moment | Stop, "ask me first" and Autopilot off, 48 times, 700 ms later each time, and between the record and the press |
| Restart | killed just before and just after every write: plain, with a code, Autopilot. Then every button pressed and the job applied for anew |
| Two people | eight jobs each at the same moment; one takes the consent back or deletes everything |
| Low memory | browsers and pages killed at random; no room; nobody measures |
| Midnight | a real run over the person's midnight, days of 23 and 25 hours, seven zones, three at the gate with one place left |

On this machine the browser is Chromium build 1243, not the one Playwright 1.66.1 brings (1260); a small file outside the repo points to it.

## Open
1. **Merge apply-ask-2-1230 when it is finished.** A trial with its newest commit b582e9bf merged without a conflict. On it: consent 22, boxes 4, check 33, near misses and the matcher good, the extension tests with the same single failure as here. The trial is not on any branch.
2. **Extension test "hourly flow" fails**, 13 good and 1 bad: "signed in, it goes on right away", the file is not on the UKG page. It fails the same way on 4e3834a6, so it is older than this work. Not looked into.
3. **Changing the time zone can start a new day early.** The zone comes from the person's browser. Moving it east past midnight gives a second day's limit. It is their own limit; the 25 a day at most still holds.
4. After a private answer is emptied, a new one counts only when it is set in the setup, or remembered on a card as that setting. Remembered only by its question it is asked again each time. That is on purpose.
5. Autopilot (autopilot-core-1230) still has the older line. When it merges this one: `mayGo` is now asked about once a second while a page is open, and must answer exactly `''` for yes. Its practice case 33 (plain truth box) was not looked at here.
6. `test/walls.sh` and `deploy/tests.sh` were not run: they need the Docker images of the server.
7. The reviewer's recheck of the two findings has not happened.
