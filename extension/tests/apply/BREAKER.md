# Breaking Autopilot, December 30, 2026

Branch `cloud/apply-breaker-1230`, from `apply-proof-1230` at `0513b79`. Local copies only, invented people, an invented company that counts what it receives.

**Before the fixes, Autopilot could send one job twice in five ways, send to the wrong job, send with a consent box or signature open, and give wrong answers about sponsorship. Every break listed below is fixed and has a test. Four weaknesses are still open, see "Not fixed".**

The first run of the page attacks: 91 of 103 checks failed. Of those, 3 were safe already and only ended under another name than I expected, and 1 was a real receipt that was missed.

## What broke

How bad: **A** = something wrong reached a company, or could go out twice. **B** = the person is told something untrue, or data goes where it should not. **C** = annoying, nothing wrong goes out.

| What I did | What happened | Bad | Fix |
|---|---|---|---|
| Same job again under another company name | **Sent twice** | A | `a431a1d` |
| Sent by hand in our panel or after taking over, then Autopilot | **Would be sent twice** | A | `61037e7` |
| Submit pressed in our panel, "Did you send it?" not answered yet | **Would be sent twice** | A | `aaafadb` |
| A "Next" button that already sends | **Sent twice**, and the first time the person read "form not found" | A | `734399c` |
| A setting saved in the same moment as a send | The note "this job was sent" was wiped, so it could go out again | A | `23b341b` |
| The page turns into another job, or the next page belongs to one | **The other job got the application** | A | `ba76e95` |
| Required shown as "(required)", a star in front or beside, or drawn by the style sheet; home-made boxes and lists; a place to sign; fields outside the form or in a web component; a question that comes up at the last moment | Sent with it open | A | `cc567b8` |
| "I certify", "I agree to the terms" or a signature line without a star | Sent with it open | A | `cc567b8` |
| The page drops the resume after we attached it | Sent without a resume | A | `cc567b8` |
| "No" beside "No (not now, but later)"; an answer about (Java) for (Python) | The wrong one was chosen | A | `f668f52` |
| Sponsor and work permit questions turned round, or about a spouse | Wrong answer, for example "No" to "Are you free of any need for sponsorship?" | A | `c10e262` |
| The person's new answer for this job against an older resume | The old one was sent | A | `2fffa6e` |
| One answer, the same question about two references | Written into both | A | `2fffa6e` |
| Emergency contact, husband, landlord, doctor, dependent, under a bold line or in a frame in a frame | Got the person's own details | A | `f31efb4` |
| The page copies our answer into another field, or changes the question under it | Sent | A | `e11ec16` |
| A list for several choices that the page filled in itself | Sent unseen | A | `0eb4b18` |
| "Save as draft" or "Apply with LinkedIn" stands before Submit | The wrong button was pressed | A | `6fdf533` |
| The computer sleeps for days in the middle of a run | The rest went out with an old approval | A | `d93db4d` |
| The dashboard asks for 25 a day, the person set 1 | 25 won, and replaced the person's setting | A | `3685314` |
| Switched off by the switch message alone | The running job was still sent | A | `394b848` |
| Pages after sending: one more step, link in your email, applied before, maintenance, failed, withdrawn, "once your application has been submitted" and more | **"Sent" without proof** | B | `f5f8df7` |
| Success words nobody can see (9 ways); a warning inside a web component | **"Sent" without proof** | B | `d3b051e` |
| The "enter your code" page of another job | "Confirm with employer" for the wrong job | B | `639797b` |
| The page shows an error before we send | Sent, then "The page did not take it" | B | `65d175b` |
| A value the browser itself refuses | Nothing went out, but we said it may have | B | `65d175b` |
| A second start of a job nobody confirmed | "You already applied to this job" | B | `f71e2dc` |
| Boxes off the page, see-through or one dot in size | Got the person's data | B | `9b90aae` |
| Stop, or the person takes over, while it fills in | It went on writing data into the form, and held up the person's own Submit | B | `7a1b224`, `394b848` |
| Stop, or a run that is refused | The resume stayed in memory | B | `7a1b224`, `e998af8` |
| An "I am not a robot" box nobody ticked | Submit was pressed anyway | B | `a16ae9b` |
| Chrome closed, daily limit or taking over | The other jobs said "waiting" for ever, without a reason, and Start answered "busy" | B | `a1b5082` |
| A page that freezes | The next job failed too. This old test already failed here before my changes | C | `5edc9f0` |

## What held

Worker killed right after the click, or ten times in a row. Chrome killed, page crashed or loaded again after the click. Two starts at once. Two windows on one form. Sleep while filling in and right after the click. The extension updated in the middle. Slow computer, slow receipt. A code by email after Submit. A receipt for another job or company. Posting text that gives instructions (nothing here reads it as an order).

## Not fixed

1. **A late "sent" can be wrong on Greenhouse.** After "not confirmed" we look again at open pages of that job. If its thank-you address is opened by hand, that page may count as proof although nothing was sent. The old test "the proof comes late" does exactly this and expects "sent". I left it, because it is your decision.
2. **The right address with another job's text on it** is not noticed. Only the number in the address is compared.
3. **What we can't look into:** a question or signature inside a frame or a closed web component, or a required field that nothing marks as required.
4. **At most two jobs at one company** still goes by the typed company name, so another spelling gets round that limit.

One choice for you: an unstarred box that only offers something, such as job news or keeping the data for longer, stays open and does not stop the send. `lever-02` has one and is expected to go out.

## Not tested

- Any real company's page, any real bot check. The bot checks here are only frames with the right address.
- The real server behind the gate. Everything about "twice" runs against the local stand-in in `gate.js`. **The server needs the same rules:** system plus job number without the company name, sends by hand, approval age.
- Real sleep: Chrome's processes were stopped for 70 to 80 seconds. The days of sleep were made by turning back the approval time.
- Windows and Mac, and Chrome's own version. The browser was the preinstalled Chromium build 1243, not the one your fixed Playwright version downloads. So I ran each command of `run.sh` by itself, not `run.sh`.
- Forms in other languages. A Submit button in another language now stops the job ("needs you").
- The new systems on the other branches with these engine changes.
- Two people who share one Chrome: the saved answers belong to Chrome, not to the account.

## If you take the fixes one by one

- Skip `a5d1c04` and `d920e62`. The first held three fixes at once by mistake, the second takes it back. They follow as `7a1b224`, `ba76e95` and `a16ae9b`.
- Many fixes touch the same files, so take them in order. `aaafadb`, `734399c`, `f71e2dc` and `d93db4d` need `a431a1d` and `61037e7` first.
- Autopilot now stops more often and asks the person. That is intended.

For the dashboard: a job can be `waiting` with reason `paused` and a `why`, and may then be started again. New reasons are `old`, `gone`, `waited`, `early` and `page-error`. `limit` can only lower the person's own limit. For `duplicate`, show `why`: it now says what is really known.

## Test results

All on the last code, none failed.

| Tests | Passed |
|---|---|
| Old: Autopilot's whole loop (`auto.test.cjs`) | 61 |
| Old: look-alike pages (`proof.test.cjs`) | 78 |
| Old: filling in, by hand (`flow.test.cjs`) | 37 |
| Old: scores, Greenhouse and Lever | 732 and 796 right, 0 wrong, the same as before |
| Old: the normal extension (trim, boards, button, handoff, resume) | 64, 243, 58, 47, 39 |
| New: page side (`breaker.test.cjs`, about 1 minute) | 106 |
| New: worker side (`breaker-worker.test.cjs`, about 7 minutes, or 3 with `PART=1/3`) | 52 |

`run.sh` runs the new ones too.
