# Autopilot: replies and the daily number (demo/autopilot-mail, 01-01)
Demo only. No email is sent or received, nothing is live, Autopilot stays off for everyone.

## What to look at
New person, search, add a resume, See it as Pro. In Autopilot answer two questions, tick the box under "Where companies reply", press Use this address, type the code (the demo strip shows it), choose a number, tick, Start. The first company writes back after about 15 seconds. Applications has "Replies" on top; cards move to Interview, or to Past for a no. "Their emails" in the strip shows what is passed on.

## What is real in the branches today, and what the demo makes up
| Part | Today |
|---|---|
| The card "Where should companies reply?", both ways, the code, the Gmail steps, all words | Real page code from the mail branch, used as it is. It was never in front of a member |
| The mailbox (address, code, sorting, passing on, off after 180 days) | Written and tested against stand-ins. Never run on the real server or with the real mail service |
| A reply moves the card (interview, offer, no), with Undo. A no never takes back an interview. "We got it" moves nothing | Real page code |
| Applying yourself with that address | Written in the mail branch. Here in a shorter form: two of its questions are missing (show the address once before the first send; some systems refuse a plus address) |
| **Autopilot sending with that address** | **Not there. Today Autopilot uses the normal email, so its replies are not tracked.** The demo shows how it should be |
| **The first lines of an email on Applications** | **Not handed over by the mailbox today**, only who wrote, the subject and the kind. New field `first` |
| "Replies" on Applications, the same choice inside Autopilot's setup | New here |
| Replies in seconds | Demo only. Live the page looks every 30 seconds, and companies take days |
| The daily number up to 10, the month line, the wait at 50 | New here; the server's stand-in says `maxDay`, `month.left`, `month.again`. The real server says 3 and has no month count |

## Missing before it can go live
1. Autopilot tailors a resume for each job, and that copy carries the chosen address (form and resume must say the same).
2. Autopilot counts the 50 of the month, keeps one for each job that waits for an answer, and waits at 0.
3. The mailbox hands over the first lines, and somebody decides how long they are kept.
4. The name `apply.atshack.com` at the mail service and in DNS, a first run for one person, then the real checks with real mail.
5. The saved-resume service can make a copy with another email at the top.
6. Privacy page and Terms name the mail service and how long it keeps mail. Needed before anybody but the owner.

## What the free mail plan carries (Resend: 100 emails a day, 3,000 a month, received and sent counted together)
A reply costs 2: one in, one passed on. Nobody has measured how many replies an application gets; this takes 1.5 (most send "we got it", some write again).

| A member who sends | Emails a day | Members on the free plan |
|---|---|---|
| 5 a day | about 15 | about 4: our side stops passing on at 60 a day, to keep room for receiving |
| 10 a day | about 30 | 2 |
| all 50 of a month, spread out | about 5 (150 a month) | about 12 by the day limit, 16 by the month (we slow down from 2,400) |

Junk to made-up names at that address counts too, and mail over the limit cannot be read. So the plan written earlier stands: free for the owner alone, the paid plan ($20 a month, 50,000 emails, about 330 members who use all 50) before a second member gets an address.

## Bug fixed
"PRO 50 left" stayed when Autopilot tailored resumes. Each one that goes out now reads the number, the jobs and the resumes again: in the bar, on Plan and under Resumes.
