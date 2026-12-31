# Employer accounts: a paper, nothing built

December 30, 2026. Some systems want an account at every single employer before a person can apply. Could we make it for them? This is only a plan. No page was opened for it; what is said about the systems comes from the notes in our own extension.

## Recommendation

**Not now.** First see if Review works on systems without an account. If accounts come at all, then in the small form: **the person makes the account themselves in the live view, with one tap to put in a password we made up.** That is about two weeks of work and keeps the riskiest step in their hands. Making accounts without them saves about 30 seconds more per employer and brings most of the risk.

## How it would work

1. **Written OK, once.** A page of its own, not a line in the terms: "ATSHack makes an account in my name at employers I apply to, with my name, my job mail address and a password it makes up. I can see and change every one of them. I can take this back at any time." With a tick and Send, date and wording are kept. Taking it back stops new accounts at once.
2. **Before each employer:** the card shows "Harbor Co wants an account. We make one." The employer's own terms are shown in full with the person's own tick, as with every agreement. No tick, no account.
3. **Password:** 20 random signs, new for every employer, made on our server at that moment, to the rules on the page. Never one the person uses elsewhere, and we never ask for one of theirs.
4. **Mail address:** the job address from our mailbox, so the confirmation reaches us and the person.
5. **Confirmation:** a code may be typed in, if a person has looked at that system's mail and allowed it. A **link** in a mail is never followed by us today; that rule would have to change for some systems, or the person taps it.
6. **Security questions, a bot check, a phone code:** the person, in the live view.

## How the passwords are kept

| | |
|---|---|
| Locked with | a key per person, as with everything else, but from a **second** master key in a key service, so the runner's own key does not open them |
| Opened | only for a sign-in at that employer's own address, and for the person's own page. Each time is written down |
| Shown to the person | always: employer, address, user name, "Show password", "Copy", "Delete here" |
| Never | in a log, a job, a mail, a picture of the live view, or in the browser's own storage |
| Kept | until the person deletes it. "Delete everything" shows the list first: afterwards nobody has these passwords any more, and the accounts at the employers stay |
| The browser | sees the password while it types it. It is thrown away after the job |

**This changes what we may promise.** Today: "We never keep a password." With this: "We keep the passwords we made for you, locked, and you see them." The first sentence has to come off the website the same day.

## Which systems

| System | Account per employer | What stands in the way | Work | My order |
|---|---|---|---|---|
| **Workday** | yes | password rules, a terms tick, a confirmation mail at some employers; long form of several steps, which has to be marked "can start over" first | 8 to 12 days | 1st, by far the most jobs |
| **SuccessFactors** | yes | country and terms at the start, questions "for your account" | 6 to 8 days | 2nd |
| **Taleo** | yes | security questions with answers the person has to remember | 6 to 8 days | 3rd |
| **UKG** | yes | its terms speak against robots | 4 to 6 days | only with a yes from UKG |
| **iCIMS** | yes | hCaptcha before the account | 4 to 6 days | the person does it, no gain from us |
| **Oracle** | no, a code by mail | employer's own terms | 2 to 3 days | no account needed, comes with the mailbox |
| **ADP** | no, a code by mail or phone | code to a phone is the person's | 2 to 3 days | as Oracle |
| **Apploi** | sometimes | Cloudflare check | | leave it with Chrome |

Before any of them: password store, page for the person, OK and taking it back, second key: **8 to 10 days**. A check by somebody from outside: 1 to 2 weeks and a bill. The days are a guess for one developer.

## Risks

1. **A leak hits people's real accounts.** Resumes, birth dates and sometimes more are behind them. Today a leak here gives no way into anything. This is the biggest reason against it.
2. **Terms.** Many systems allow only the person to make and use the account. A system can close it, and an application goes with it. Question for the lawyer: does the written OK help against the employer's terms?
3. **It looks like account farming.** Hundreds of new accounts from one address, all at `apply.atshack.com`: exactly what bot checks look for. We don't go around those, so whole systems can shut us out in one day, and people with an application in progress lose their way in.
4. **The person already has an account there.** A second one can break the first application. We ask first, and stop at "this address is already in use".
5. **The person loses our service** and with it the passwords and the mail address the accounts hang on. Needs a way to take everything along: a list to save, and changing the address at each employer.
6. **Our mailbox becomes a master key.** Whoever can read a person's job mail can reset all these passwords. A "reset your password" mail must never be answered by us and goes straight to the person.

## What has to be true before anybody builds it

- Review has sent real applications for at least a month without a wrong answer.
- The lawyer has answered risk 2 and seen the wording of the OK.
- Bounces and "delete everything" of the mailbox have worked for real people.
- Somebody from outside has looked at the password store.
