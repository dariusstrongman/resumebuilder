# Trying to break Autopilot (12-30)

Branch `cloud/break-autopilot-1230`, from `autopilot-core-1230` (ecae417). Practice companies and invented people only. Nothing was sent to a real company, no live server was called, and Autopilot is still switched off everywhere: no switch file was touched.

## In short

- **16 faults found and fixed** on this branch, each with a test that failed before. **5 more are described and left open**: they need a decision or facts the job search does not give us.
- **The worst one that could happen on an ordinary day:** a person changes the place or takes a job title out of the list, and the application already on its way still goes out.
- **The one that needs your decision first:** when nobody can reach the database, Autopilot goes on for up to 24 hours, also for somebody whose plan has ended or who was locked. Your rule says nothing may go out then. An existing test says the opposite, so I did not change it (open fault A).
- **Never broken, before or after:** Pause and taking the permission back, at every moment up to the click. The real line sent no posting twice, not with restarts at every step and not with two servers at once.

| | Original code | This branch |
|---|---|---|
| Random lives on the real line (300, same seeds) | 687 applications, **108 broke a rule** | 607 applications, **0** |
| Aimed checks, stand-in line (`autopilot-break`) | 320: 196 held, **124 failed** | 320 held |
| Aimed checks, real line (`autopilot-break-line`, without the random part) | 290: 238 held, **52 failed** | 290 held |
| Trick forms in a real browser (`autopilot-break-forms`) | 21: 17 held, **4 failed** | 21 held |

Many failed checks are one fault in several modes and moments, so count faults, not checks.

## Fixed, worst first

"Real life" says if it could happen with today's settings, once Autopilot is on.

### 1. Sent without a valid permission

**1. The last look before the click did not ask about the plan, the account or our switch.** Bad, but a very short moment.
- Repeat: the gate says yes; before the click the plan ends, the account is locked, the person deletes everything, or we switch Autopilot off. It is sent. Only Pause, Withdraw and the stop file were looked at there.
- Fix: `store.cancel` asks Autopilot once more. Test: `no`, moment `claimed`.

**2. With the dashboard on "auto", an Autopilot job could go out without Autopilot's yes.** Very bad, but not possible today: `modes.json` has that mode locked.
- Repeat: Autopilot puts a job in the line; take the system out of `lane.json`; the dashboard mode of the person is "auto". The line then no longer asks Autopilot and sends by the dashboard's mode.
- Fix: what Autopilot brought goes out only by Autopilot's yes or the person's own Send. Test: `no`, `the way switched off`.

**3. Autopilot's own file breaks.** Bad, rare. In the moment between the yes and the click (shut, emptied, unreadable) the job was sent. A moment earlier nothing went out, but it ended in an error instead of a clear no. Fix: no answer is a no. Test: `silent`.

### 2. A job that breaks a rule, or the same job twice

**4. A changed place did not stop a job on its way.** Very bad, real life, all three modes, also for a job already tapped.
- Repeat: place Plano, a job 6 miles away is in the line; change the place to Denver. It is sent: "6 miles" was measured from Plano and still counted.
- Fix: miles count only from the place they were measured from. What is near the new place is found again. Test: `changed`.

**5. A title taken out of the list did not stop its job.** Very bad, real life, all modes. A changed level for the title was ignored too.
- Repeat: "data center technician" is in the line; change the list to "nurse". It is sent.
- Fix: one comparison in `check()`. Test: `changed`.

**6. Rules from an older version or with a field missing.** Very bad when it happens, only after an update or a broken save.
- Repeat: saved rules without `pay`: every pay passes. Without `remote`: remote passes. Without `most`: the day has no ceiling at the last check.
- Fix: rules must be exactly what we would save today, else it pauses and says so. They stay on the disk until new ones are saved. Test: `old`.

**7. A company to skip, in another spelling.** Very bad, real life: 75 of the 108 in the random lives.
- Repeat: skip "Walmart": "Wal-Mart Stores" is sent. Also "7-Eleven" / "7Eleven", "Hilton" / "Homewood Suites by Hilton", and a posting named "Confidential" on the board of the skipped company.
- Fix: spaces and hyphens do not count, the name counts anywhere as whole words, and the board's address is looked at. This leaves out rather one too many: "Star" also skips "Lone Star Steakhouse". Test: `same`.

**8. Applied before by hand, under another address.** Bad, real life.
- Repeat: the tracker has only the link `job-boards.greenhouse.io/...`, the search brings `boards.greenhouse.io/...`. It is sent again. The same with http, capitals, and Lever's `/apply`.
- Fix: one job has one mark, whatever its address. Test: `same`.

**9. The same title at one company, spelled two ways.** Medium, real life. "Wal-Mart" and "Walmart" each got one. Fixed with 7. Test: `same`.

**10. "Leave this one out" and "No" held only for the number in the search.** Bad, real life.
- Repeat: the same posting stands there under two numbers; leave out one. The other is sent.
- Fix: the address is remembered too. Test: `same`.

**11. A job that changed while its question waited.** Bad, real life: a question waits for up to a week.
- Repeat: the job now pays 15, is nights, or moved 80 miles away; tap. It is sent on the old facts.
- Fix: the posting is looked at again before it goes. Test: `changed`.

**12. A tap counted for a rule made after it.** Medium. Tap a job that names no pay, then ask for at least 22 and "leave out what does not say it": it was sent. Fixed, test: `changed`.

**13. What a posting says about itself.** Medium.
- "45,000 per hour" passed every pay rule. Now it counts as "does not say".
- Marked remote, but "(On-site)" or "(Hybrid)" in the title or place: passed as remote. Now the miles count. Test: `posting`.

**14. One more than the day's ceiling.** Small. One a day; it is sent and the person takes its card out before we looked: a second one went out. Fixed, test: `numbers`.

### 3. Questions only the person may answer

**15. Four holes in the questions.** Very bad for the first two.
- Criminal record in other words was not seen as one: "charged with an offense", "pleaded guilty", jail, DUI, driving record. With a saved "No" it was **answered and sent**.
- "Do you accept our terms?" in a text field took a saved "Yes" from another form.
- Marijuana, impairment, handicap, HIV were not seen as health questions.
- A job that says "filled" only on the finished page, not in its first text, was still sent.
- Fix: more words, an agreement in a text field waits, the finished page is read too. Tests: `questions`, `autopilot-break-forms`.

### 4. and 5. Wrong answers, and numbers that are not true

No invented answer came out of any form. The numbers were wrong in these ways:

**16. "N would go today" was too high**, and three smaller ones:
- One job three times in the search counted three times; tapped jobs that go first were not taken off. Fixed, test: `numbers`.
- More than 1,000 earlier applications: the whole save was refused, rules included. Now 10,000. Test: `many`.
- "One press goes on" after we ran out of time always ended as "stopped". Now the form comes back to the person to check and send. Test: `again`.
- A search that drips for ever stopped Autopilot for everybody. Now it is given up. Test: `account`.

## Open, worst first

Each has a test that fails today. They run only when named: `node test/autopilot-break.test.mjs open`

**A. The database does not answer: it goes on for up to 24 hours.** Your decision. Very bad for a locked or deleted person, or an ended plan.
- Repeat: start, let the database be silent for 23 hours: the next job is sent. Also when all works, the answer can be 10 minutes old.
- `autopilot.test.mjs` asks for exactly this ("for 20 hours: it goes on").
- I would let an answer count for 30 minutes and wait, not pause, when it is older. One line in `barred()`, and that test has to change with it.

**B. A new resume, and the old one still goes out.** Medium. The one application already on its way keeps the old file. Fix: stop it as for a changed rule and put it in again.

**C. Another currency.** Medium. 32 Canadian dollars pass "at least 29". Nothing Autopilot gets names a currency, so the search has to say it.

**D. "Remote", but only for people in another state.** Medium. The search does not say it as a fact of its own. Guessing it from text would be wrong too often.

**E. Pay by the year and part time.** Small. "At least 45,000 a year" takes part time at 22 an hour, counted as full time. The search does not say how many hours.

Two rules held as they are written, so please check that you want them:
- A range counts when its **top** reaches the wish. "15 to 100" and "up to 30" pass "at least 22".
- A health question is answered when the person has saved an answer to **exactly** that question (decided 12-30). A similar one waits.

Not part of this: two checks in the existing `autopilot-practice` ("standard form") fail on the original code and on this branch alike. One looks for the job's number in the wrong kind and never finds the copy. The other expects a truth box to be ticked; the words of the Submit button are read with it, so it waits for the person, which is the safe side.

## What I tried that held

| Tried | How often | Result |
|---|---|---|
| Pause, Withdraw, stop file, higher pay, at 4 moments up to the last look, 3 modes, dashboard locked and open | 96 | nothing went out |
| The server dies at 5 steps, 3 modes, with and without Pause after it | 30 | once at most, nothing after Pause |
| Two servers on the same files | 4 runs of 8 rounds, and in the random lives | ceiling held, none twice, Pause on one stops both |
| One posting, three addresses, three company names, real line | 1 run of 8 rounds | sent once |
| Midnight: 9 time zones at new year and both clock changes, two days each | 27 (7,776 rounds) | never three where two were allowed |
| Permission of an older version, other words, none, at rest and while filling | 6 | nothing went out |
| The database answers wrongly: empty, null, text instead of yes, somebody else, silent | 13 | no yes. Two rows that disagree gave one; now the stricter counts |
| Pay: up to, DOE, no unit, text, upside down, by day and month | 9 | held |
| Broken rows, script links, quotes in numbers | 9 | passed over |
| Text for an AI in title, company, place and form | 3 jobs, 1 form | changed nothing. No AI reads a posting here |
| 5,000 in our own record | 1 | quick, each stands there once |
| Forms: arbitration, initials, signature day, "by clicking you agree", opposite question, other pay unit, other kind of work, other company | 9 | each waited for the person |
| Random lives after the fixes | 1,000 other lives, 80,000 rounds, 1,993 applications, 344 times "No" | none broke a rule |

## Run it

From `apply-runner/`, after `npm ci` here and in `extension/tests` and `python3 ../extension/build.py --apply --tests`:

- `node test/autopilot-break.test.mjs` (20 seconds) and `node test/autopilot-break-line.test.mjs` (1 minute). Both are in `test/run.sh`, part 3.
- `sh test/no-way-out.sh node test/autopilot-break-forms.test.mjs` (4 minutes, a real browser on a network with no way out). By hand, like `autopilot-practice`.
- `FUZZ=1000 SEED=5 node test/autopilot-break-line.test.mjs fuzz` for more random lives. A fault names its seed.

`test/run.sh` was all green on this branch, and no existing test was changed.

BREAK AUTOPILOT COMPLETE
