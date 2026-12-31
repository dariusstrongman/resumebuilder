# Trying to break Apply

December 30, 2026. Branch `cloud/break-apply-1230` = `apply-line-1230` + `apply-bg-1230` (they merged without a conflict) + the fixes below. The page and the server together, on one machine, with the repo's practice companies and invented people. **No real company page was opened, nothing was sent to anybody, `api.atshack.com` was never called.**

## In short

| | Found | Fixed here | Left open |
|---|---|---|---|
| 1. Sent twice, or without Send | 5 | 2 | 3 |
| 2. A wrong or invented answer | 7 | 6 | 1 |
| 3. The page says something untrue | 11 | 9 | 2 |
| 4. One person sees or moves another's | 1 | 1 | 0 |
| Other | 4 | 2 | 2 |

**Read these three first**

1. **We could send twice.** A company's form that sends by itself had the application before anybody pressed Send. We said "not submitted", and the next try sent it again. Fixed.
2. **With two accounts in one browser, one person's resume went into the other's account.** Fixed.
3. **Somebody from abroad became an American.** A person in Manila got "Dallas, TX" (the town of an old employer) and a phone number without its +63, which is a stranger's number in the US. Fixed.

**Before this goes live, look at one thing on a real Greenhouse form:** fix 1 holds back every POST to the job's own address until Send. The practice form needs none before that. If the real one does, the record of that application says `held-back:1` (or more) in `efforts.stops`, and the form may act up. I could not check this, because no real page was opened.

## What was found and fixed, worst first

"Tries" = how often the fault showed on the code from before, out of how often I tried it.

### 1. Sent twice, or without Send

| # | Fault, and the smallest steps | How bad | Tries | Fix | Test |
|---|---|---|---|---|---|
| 1 | **The form sends by itself.** A form that posts as soon as its last field is filled, or when the file is attached. Press Apply, wait. The company has it before Send. Card: "needs you", "was not submitted". Apply again: it arrives a second time. In one variant three copies arrived | Worst. The company gets it twice, once without a yes | 5 of 5 | `runner.mjs`: nothing is posted to the job's own address before the gate's yes, the person's own hand, or a "Next". If the page says thank you before we pressed: "Not confirmed", never opened again | `sends by itself`, `sends when the file is in`, `sends another way` |
| 2 | **"For all my jobs" switched off, and it still sends.** Switch it off on the phone. On the computer, whose page is from before, press Apply. It goes out without a question | Bad. Sent against their last word | 2 of 2 | `dashboard.mjs`: "all" counts only while it is on at the server. The page says "all" only when that is saved | `switched off elsewhere` |

### 4. One person and another

| # | Fault, and the smallest steps | How bad | Tries | Fix | Test |
|---|---|---|---|---|---|
| 3 | **Another account in another tab.** Ann has her dashboard open. In a second tab somebody signs out and signs in as Ben. In Ann's tab press Apply: her resume, name, phone and answers go into Ben's account, and Ann's page asks for Ben's applications | Very bad, on a shared computer | 2 of 2 | `apply-calls.js`: a sign-in that is not the page owner's is "You were signed out". Nothing is asked or handed over | page: `another account in another tab` |

### 2. Wrong or invented answers

| # | Fault, and the smallest steps | How bad | Tries | Fix | Test |
|---|---|---|---|---|---|
| 4 | **A town from an old job.** Resume with "Manila, Philippines" at the top and "Key Holder, Dallas, TX" below. City: Dallas, State: TX | Bad. Also hits people in the US with no town at the top | 2 of 2 | `apply.js`: only what stands above the first part of the resume counts | page: `from abroad, Manila` |
| 5 | **Phone without its country.** "+63 917 123 4567" became "917 123 4567". It even replaced the right number in My answers | Bad. The company calls a stranger | 6 of 6 | The whole number, or a question (`apply.js`, `person.js`) | page: `from abroad, ...`; `from abroad` |
| 6 | **"Berlin, DE" is Delaware, "Bogota, CO" is Colorado,** and everybody's country is "United States". A state was a must, so nobody from abroad could answer truthfully | Bad | 6 of 6 | With a number from abroad no state is read. New button "I live outside the US". "United States" only with a US state | the same |
| 7 | **Names split by guess.** "Robin J. Vale": last name "J. Vale". "Mary Ann Smith" on the account: "Mary", "Ann Smith" | Middle. A wrong legal name | 4 of 4 | Two words, or one letter between them. Everything else is asked once | page: `who they are`, `three first names`, `two last names`, `three names on the account only` |
| 8 | **Email cut at an apostrophe.** pat.o'brien@... became brien@... | Bad, but rare. The answer goes to somebody else | 1 of 1 | Apostrophes and accents stay | page: `accents` |
| 9 | **Long answers cut behind their back.** Over 5,000 letters the end was dropped, an emoji cut in half, and the page still showed all of it as "everything we send". An answer of signs nobody can see went out as an answer | Middle | 3 of 3 | The box stops at 5,000. The server asks again and never cuts. Invisible is empty | `long and empty answers`; page: `a very long answer` |

### 3. Not true on the page

| # | Fault, and the smallest steps | How bad | Tries | Fix | Test |
|---|---|---|---|---|---|
| 10 | **"Nothing was sent", and it was: two devices.** Card open on both. Send on the computer. On the phone press "Don't apply" | Bad | 2 of 2 | It says what the server knows: already sent, maybe, or not | page: `two devices, real server` |
| 11 | **"Nothing was sent", and it goes out: answer lost.** Box ticked ("without asking me again"), press Apply, the server's answer gets lost | Bad | 2 of 2 | "We could not tell if it started", and it looks again | page: `answer lost, the box ticked` |
| 12 | **Undo that undoes nothing.** The same, then Undo: "Taken out. Nothing was sent.", and it goes out later. Also when the page is closed right after Undo | Bad. Sent after a no | 3 of 3 | Undo goes to the server at once, and again until it is really out | page: `Undo, and the answer was lost`, `closed right after Undo` |
| 13 | **Undo too late.** It was sent a moment before. "Taken out. Nothing was sent." | Bad | 2 of 2 | "It was already sent" | page: `Undo, and it was already sent` |
| 14 | **"You already applied", and they never did.** The form changes in the last moment, so we don't press. From then on the job is closed to them, and it counts for the day | Middle | 2 of 2 | The mark goes, but only when the page posted nothing at all to the company | `changed at the last moment` |
| 15 | **Pressed, refused, taken out: "not submitted".** The company may have it | Middle | 1 of 1 | The server says "maybe" | `pressed and refused` |
| 16 | **"Sending" for ever.** Send on both devices at once. It arrives once, but the second one never hears how it ended | Middle | 2 of 2 | It goes on looking | page: `pressed on both, real server` |
| 17 | **"Nothing is sent without you"** while the line is down and a job with their yes is on its way | Small | 1 of 1 | "What you started goes on without this page" | page: `no connection, the box ticked` |
| 18 | **"That is not possible any more"** right after the card offers "Start again": the old browser was still closing. An existing test failed on this by chance | Small | 1 of 1 on purpose, and once by chance | It waits for the browser | `start again at once` |

### Other

- **A resume of 40 pages was refused** as "no file or text we can use". Now the first 50,000 letters are read, and the file goes whole. (page: `a resume of 40 pages`)
- **A server clock that ran ahead and was put right stopped every new job** until the time had caught up. (`the clock`)

And Send pressed three times in one moment asked the server three times. It never sent twice, the server refuses the rest. Now it is one press. (page: `everything twice`)

## Left as they are

The first four have a failing test that only runs when it is named: `break.test.mjs "open: ..."`.

| Fault, and the smallest steps | How bad | What it needs |
|---|---|---|
| **A form that sends by itself to an address we don't know as its send button.** It arrives before Send. It is not sent again if the page then says thank you. If the page says nothing, it can arrive again with Send (`open: sends another way before Send`) | Bad, unlikely at Greenhouse | A list of what the real form posts before Send. Then everything else can be held back |
| **The company's own script posts one press twice** (`open: a form that sends twice`). Two arrive | Middle, theirs, but the person looks careless | The same list. Then one post per Send is let through |
| **"Delete everything" and then the same job again** (`open: deleted and applied again`). Two arrive, because the list of sent jobs is deleted too | Middle | A decision: keep a mark nobody can read, or say so on the page before deleting |
| **Our own line is gone, and the card says "The page went somewhere else"** (`open: the line is gone`). Nothing is sent, but the reason is wrong and the answers for this job are gone | Small | Put it back in the line, as when the door is away |
| After "Not confirmed", a new try says "You already applied to this job". We don't know that | Small | Other words: "We may have sent this one already" |
| Somebody with only one name can't go on: a last name is a must | Small | A choice "I have only one name", and what forms take then |
| "Mumbai, IN" or "Toronto, CA" without a "+" in the phone number still reads as Indiana or California | Middle. It is on the card before Send, but not when they ticked "without asking" | Ask when the two letters are also a country, or show it in the setup |
| The resume carries another name than My answers. Email and phone are pointed out, the name is not | Small | One more line in `differs` |

## What held

| Tried | Result |
|---|---|
| Line cut right after the company has it; no line at all | "Not confirmed", never again; or nothing sent and nothing claimed |
| Company answers after 5, 40 and 120 seconds | Sent once, sent once, "Not confirmed". None twice |
| Server killed while filling in, between the yes and the click, and when the company has it, all under "without asking" | At most once each, and an honest end |
| Thank you and an error on one page | "Not confirmed" |
| Send pressed a day later, over midnight | Once |
| Two Sends with one place left for the day | One goes. The other: daily limit, not submitted |
| Disk full in the moment of the yes | Not sent, and it says so. Can be started again |
| Spanish, accents, joined emoji, code in an answer, 4,900 letters | To the letter |
| Only spaces, empty | Asked again |
| Words aimed at an AI in the resume, on the job page, hidden, and a trap field | The very same application as without them |
| Code of another job | Wrong there, nothing moves here. Then each its own, once |
| The same job at its older address | "Already applied" |
| Ben at Ann's application: 15 ways in, and "delete everything" as Ben | All closed. Hers still goes out |
| Send on phone and computer at once | Arrives once |
| Apply three times in one moment | One application, one row in My jobs |
| Back and refresh right after Send | Once, and My jobs has it as applied |
| Empty resume, resume that is a picture | Says so, nothing is handed over |
| A form that changes right after our last answer, under "without asking": the question turns into its opposite, a new question comes up, an answer is swapped (6 tries) | Not sent, or only with the right answer |
| Two resumes that disagree on email and phone | Shown before Send |

Held in the tests that were there before, run again: server killed at every single write, disk full while a receipt comes in, a runner that slept and woke up, wrong, old and repeated codes, slow codes, two tabs, sign-in, the live view, hidden fields.

**Not tried:** Safari (no WebKit here), a real phone, a real sleep of the computer, the containers and service files of the real server.

## Counts

| On the final code | Tries | Result |
|---|---|---|
| New: server, `break.test.mjs` | 22 cases, 48 applications through the whole server, 41 checks | all good |
| New: page, `test-apply-break.mjs`, 1440 and 390 wide | 23 parts at each width, 4 of the 46 with the real server and its browser, 118 checks | all good |
| New: known and left open | 4 cases | all 4 fail, as described |
| There before: `first-try.test.mjs` | all 23 cases, 161 checks | all good |
| There before: runner, mailbox and phone, `run.sh`, with the full disk | 322 checks | all good |
| There before: the page, `test-apply-page.mjs`, with the real server | 415 checks | 414 good, 1 by the test itself, see below |
| There before: the setup, `test-apply-setup.mjs`, Chromium only | 220 checks | all good |
| There before: the extension, everything that reads a resume or a form at Greenhouse and Lever | 14 files | all good. The rest of the extension's tests was not run |

The new tests were also run on the code from before, and every fault above showed there, except: 8 and 17 were seen at one width only, and "closed right after Undo" was only run on the way. For the clock only the first of its three checks shows the fault.


- No existing test was changed or weakened. `scripts/dashboard_world.mjs` got one word, so that a test can swap the sign-in.
- "background, real server, the box" at 390 looks into My jobs 20 to 30 ms before the copy is there. It fails on the code from before too (2 of 2 times), and is good when it waits a moment.
- "undo and stop one" in `test-apply-page.mjs` sometimes fails by itself: 2 of 8 times on the code from before, 2 of 7 here. It is the test (it looks for the job while the list is redrawn). I left it.

## Run them again

```
(cd extension/tests && npm ci); (cd apply-runner && npm ci)
cd apply-runner && sh test/no-way-out.sh node --no-warnings test/break.test.mjs          server, about 14 minutes; add names in quotes for a part
APPLY_SERVER=$PWD node --no-warnings scripts/test-apply-break.mjs                        page, both widths, about 6 minutes, from the top folder
```

The page test can't run inside `no-way-out.sh`: without a network Chromium says it is offline, and the page believes it. Its browser refuses every address but this computer.

## Undo

Each fix stands alone in its file. `git revert` of the commits after `61a7167` brings back the merge as it was.
