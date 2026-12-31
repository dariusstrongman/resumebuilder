# Runner and mailbox: where it stands

December 30, 2026. Branch `cloud/runner-mailbox-1230`. Everything ran on one test machine, against invented companies and with made-up mail. **No real company page was opened, no real mail was sent, every real system is off, and the lock to the fake companies is still in.**

## Merged since then

Branch `apply-runner-merged-1230`: this work plus the phone page from `apply-phone-1230`. There is one card, one gate and one way to press Send.

- **Kept from here:** the never-twice rules, the check of Send inside the database step, agreements word for word, the locks on Hybrid and Auto.
- **Taken over from the phone page:** "tick all that apply", a value the page put in by itself is asked and not taken as theirs, answers from before (marked, never for shifts, pay or places), place on the card, jobs handed over by the dashboard, reading the lists of more systems. Its own second screen is gone.
- **New:** the same job under a second id is not opened while the first one still waits with its page open. A "Next" on that page could have sent it, and no gate stands there.
- **Walk through rebuilt forms of 13 systems with an invented person** (`test/sample.mjs`): through to the end with the card alone were Lever 5 of 5, Hireology 4 of 5, Paycor 3 of 5, Greenhouse 1 of 5, Oracle 1 of 7. All others stop and ask the person to finish on the page itself; none was sent without Send. Reading more of their fields is the next step for the filler, not for the runner.
- **Memory limit on the server:** 4 GB in place of 8, because the job list runs beside it.

## Read this first

1. **We could send twice, and now we don't.** On forms with several pages, a "Next" can already send the application. When the runner died right after it, the job was opened again and the company got it twice. I made this happen with the old code. Now such a job ends as "Not confirmed" and is never opened again.
2. **The address of the server is in this public repo.** It stood in a comment in `deploy/send.sh`, with the user name. I took it out here, but it is still in the older commits and on `apply-runner-oracle-1230`. I did not rewrite history. Treat the address as known: sign-in by key only, and no port open that does not have to be.
3. **The crash test is passed.** The launcher was killed again and again during 200 jobs: none went back to the customers (112 before), none was sent twice.

## What works

### Runner

| Test | Result |
|---|---|
| 200 jobs in containers, launcher killed 8 times, once away for 45 seconds | 191 sent once, 9 "Not confirmed", **0 handed back, 0 twice** |
| 200 jobs, launcher killed 5 times and the runner 6 times | the same: 191, 9, 0, 0 |
| 200 jobs without trouble, four kinds of form, 12 at a time, without containers | 200 sent once, in 115 seconds |
| 24 jobs where every answer takes 8 seconds | 24 sent once |
| Runner taken down at each single write to the disk, just before or just after it | never twice, always an honest end |
| Disk full while a receipt comes in | the receipt is kept and written when there is room; no job handed back |
| All runner, mailbox and phone tests, once without and once inside the containers | all green (one small check on switches was added after the container run) |
| Two launchers | the second one does nothing. Before, it threw away the first one's browsers |
| Two runners, one job, 300 times at the same moment, repeated 12 times | always exactly one gets it |
| Browser container | no network, no key, no database, no Docker, no rights, 700 MB, 256 processes: 10 of 10 |

- **The 9 "Not confirmed"** are all jobs that were cut off between "Next" and the next page. The company had none of them. We can't know that at that moment, so the person looks. That is the price for never sending twice.
- **Limits:** 2 cores held (measured, it was slowed down at them), 2.3 GB at most of the 8 GB, 2.2 GB of images plus up to 4 GB of build cache of the 8 GB disk. The disk limit is only watched (`server.sh disk`), not enforced.
- **Speed at 2 cores:** 200 jobs in about 6 minutes, with the crashes.

### The check that failed once

It was the test, not the runner. Two runners from the step before were still alive and sometimes took the job between two lines of the test; the check then counted "nobody got it". I caught it several times and printed who held the job. It never counted two. The test now ends those runners first and uses two real processes instead of one.

Looking for it, I found these real mistakes, all fixed:

| Mistake | What could happen |
|---|---|
| A "Next" that sends, then a crash | **sent twice** |
| Two runners with the same name, such as after a restart | one deletes the other's folder, and an old one that wakes up could write into the new one's job |
| A new browser taken for the old one, by a number that starts again | the job hangs and is handed back |
| The job's 4 minutes ran on while our launcher was away | handed back for our own fault |
| Launcher, disk or browser broken | the whole line handed back |

**The extension has the first one too:** it also opens a job again after a "Next". I did not change it. Autopilot is off there, so nobody is affected; it has to be fixed before it goes on.

### Mailbox

Two test files, 51 of 51 and 52 of 52 good. Proven with made-up mail: forged senders and names that look alike, two customers at the same company at the same moment, codes that come late, twice or for the wrong job, 9 MB mails and mails built to hurt, attachments, circles, floods, a refused forward, a mail that comes back later, stop and delete.

New since the last run:

- A forward that bounces later is noticed, and the customer sees on their page who wrote and when.
- When the provider refuses an attachment, the words still go.
- One flooded customer can't use up the day for all others.
- When somebody else sends in a company's name, the customer reads who.
- A wrong password at our own mail service no longer counts as "the customer's address is dead".
- A code to reset a password is never typed by us.
- A code nobody waits for goes on after 30 seconds, not after 2 minutes. **Everything else goes at once.**

DNS lines, port, mail service, SPF, DKIM, DMARC, what is kept: `deploy/MAIL.md`. Everything there is under `apply.atshack.com`; no line of `atshack.com` itself is touched.

### Who presses Send

| Mode | | State |
|---|---|---|
| Review | the person taps Send on every application | default, open |
| Hybrid | a match of 85 or more with nothing open goes by itself | built, tested, **locked** |
| Auto | everything with nothing open goes by itself | built, tested, **locked** |

- In all three, questions, agreements, signatures, bot checks and sign-ins go to the person.
- **Send covers exactly what was on the screen.** If the form asks one thing more afterwards, or an agreement changes by a word, it comes back and is not sent.
- **Agreements** stand there in full, with links to what they refer to, and their own tick. Text that is folded away, or a promise like "I filled this in myself", is not passed on: they do that on the page.
- **The phone page:** 1 tap for a job with nothing open, 2 with one question. The next card is there in under 0.1 seconds. Ten jobs took 15 taps. **Under 10 seconds a job is likely but not measured: no real person has used it.** Agreements take as long as reading takes.

Employer accounts, only on paper: `ACCOUNTS.md`. My advice there: not now.

## What is not proven

- **Any real page and any real mail.** How real sites treat a server is the biggest open question.
- **The real server.** It has another processor type and systemd; the service files changed a little and ran only without systemd here. Run `server.sh test` there first.
- **No "Next" on a real system is marked as safe.** Until somebody has looked at one, a cut-off job with several pages goes to the person, and its open questions have to be answered in Chrome.
- **In Review the form is filled in before Send.** Some real sites upload the resume the moment it is attached. Then the company may have the file before the person taps Send. Look at this on the first real form, and tell the person.
- The live view still shows no opened dropdown lists.
- Messages to the phone are still only a hook, and the link stands in for the site's sign-in.
- Mail is handed over at least once: if we die in the second after a forward, the customer can get it twice.

## What one real application still needs

1. **A yes:** the lawyer's answers in `DECISION.md`, and best a word from Greenhouse.
2. **A test employer** who knows about it and looks at what arrives.
3. **One system on:** in `switches.json`, one system, one employer's address. Everything else stays off.
4. **A way out for the browser,** as a reviewed change of its own: a small gate that lets a container reach the public internet and nothing of ours (no private addresses, not the server itself, not the cloud's key address). Today the container has no network at all, and `walls.sh` has to pass again with the gate.
5. **The lock to the fake companies out,** and real certificates checked again (today they are not, because the fake server has its own).
6. **The key** from a key service or a file only the runner may read, never next to the data.
7. **The site's sign-in** in front of the phone page, over HTTPS.
8. **A message** to the person: "one application is ready for you".
9. The mailbox is **not** needed for this first one, if the system sends no code.

## Go live

1. On the server: `server.sh install`, then `test`. All green, or stop here.
2. `server.sh halt`: the stop button, set before anything else. It survives a restart of the server.
3. Put the changes 3 to 8 from above in, one by one.
4. `server.sh go`, one application, Review, one of us. Look at it at the employer's side.
5. 5 to 10 volunteers, 3 a day each, Review only, two weeks.
6. Mailbox after that, in the order in `deploy/MAIL.md`, the MX line last.
7. Hybrid, and later Auto, only after 100 real applications without a wrong answer: `modes.json`.

## Undo

| | |
|---|---|
| At once, loses nothing | `server.sh halt`. No job is taken, nothing is sent, mail senders come back later. What was already sent stays sent |
| One system | `switches.json`: `"server": "off"`, restart. To switch it on again, change it in the queue's `switches` table as well: the file alone can only switch off |
| Only Review again | `modes.json`: `"open": false`, restart. Everybody is back in Review at once |
| All of it | `server.sh stop`, then `remove`. The mailbox first needs the MX line gone and 60 days of forwarding, see `deploy/MAIL.md` |

## Run the tests again

```
(cd extension/tests && npm ci); (cd apply-runner && npm ci)
sh apply-runner/test/run.sh          without containers, about 4 minutes
sh apply-runner/deploy/server.sh test       the same on the server, in containers
```
