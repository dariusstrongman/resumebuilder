# The apply extension on a second set of forms it had never seen

30 December 2026. 216 application forms from 216 employers, all on Lever, one invented person per form. Scored: `apply-proof-1230` at 9e57de8. 108 forms are open, 108 are sealed. Nothing was sent, and no real page was typed into.

## The short answer

- **No application would have gone out with something wrong in it.** But only 21 of 216 would have gone out at all, so this is thin proof: with 0 bad out of 21, the true share could still be as high as about 14%.
- **4 wrong answers on 4 applications** with 40 saved answers (1 with none). All four had other required questions open, so Autopilot would have stopped. In the panel, the person would see the wrong answer already filled in.
- **It mostly asks.** Of the 1,589 required questions left to the person with 40 saved answers, 779 (49%) had an answer in the person's papers, settings or saved answers.
- **Work permission is the weakest spot:** on the open forms 21 right, 2 wrong, 97 asked. For 86 of those 97 the right answer was known.

## Right, empty, asked, wrong

*Empty* is an optional field left alone. *Asked* is a required field left to the person, or one Lever's own resume reader wrote and the person has to check.

| | Open, none saved | Open, 40 saved | Sealed, none | Sealed, 40 | All, none | All, 40 |
|---|---|---|---|---|---|---|
| Applications | 108 | 108 | 108 | 108 | 216 | 216 |
| Right | 666 | 785 | 696 | 853 | 1,362 | 1,638 |
| Empty | 702 | 684 | 797 | 762 | 1,499 | 1,446 |
| Asked | 860 | 757 | 955 | 832 | 1,815 | 1,589 |
| Asked, though the answer was known | 477 | 378 | 523 | 401 | 1,000 | 779 |
| **WRONG** | 1 | 3 | 0 | 1 | 1 | 4 |
| Applications with something wrong | 1 | 3 | 0 | 1 | 1 | 4 |
| Would go out | 12 | 14 | 7 | 7 | 19 | 21 |
| **Would go out with something wrong** | **0** | **0** | **0** | **0** | **0** | **0** |
| Required questions left, average | 7.2 | 6.2 | 8.1 | 7.0 | 7.6 | 6.6 |

"Would go out" means no required question is open. Lever's own resume reader also writes into forms, and Autopilot stops when it does. With the made-up reader these tests use, 6 would go instead of 21 (5 instead of 19 with nothing saved). How often that happens on the real site was not measured.

## Every wrong answer on the open forms

| Form | Person | Question | Written | Should be | When |
|---|---|---|---|---|---|
| V015 | needs sponsorship now (H-1B) | Are you legally authorized to work in the United States? | No | Yes | 40 saved |
| V215 | needs sponsorship now (H-1B) | Are you legally authorized to work in the United States? | No | Yes | 40 saved |
| V166 | no college | University (optional) | Bay View High School | empty | none and 40 saved |

**V015 and V215, one cause.** The settings page asks "Are you allowed to work in the US right now, **for any employer**?" Someone on an H-1B truthfully says No, because the visa is tied to one employer. `fromFacts()` in `answers.js` then gives that No to the plain question, which doesn't say "any employer". The person is authorized, so the form gets a false No that can end the application.

This depends on how the person answers that setting. This person's 15 open forms were scored three ways:

| Setting | Wrong answers |
|---|---|
| No (the truth, used in the tables above) | 2 |
| Ask me every time | 0 |
| Yes (not true for this person) | 0 |

**V166.** The rule for school names in `fill.js` writes the latest school into any box called "University", also when the only school is a high school.

The one wrong answer on the sealed half was checked against the key and is a real mistake by the extension. Its details are not published.

## How many of 100 applications

With 40 saved answers and "Today's questions", counted as in the first set: cheapest application first, and a question answered once is free the next time. Time per question is a guess: yes or no 4 seconds, a choice 7, a short text 12, a long text 60.

| The person's time | Each person on their own 23 to 33 forms | Each person on all 216 forms |
|---|---|---|
| no question | 9 of 100 | 10 of 100 |
| one minute | 27 of 100 | 15 of 100 |
| five minutes | 39 of 100 | 25 of 100 |
| ten minutes | 45 of 100 | 30 of 100 |

The time is for the whole batch, not per application. The first column looks better because one minute is spread over fewer applications; for 100 a day, the truth lies between the two. In both, 49 of 100 never get there: they need something only the person can do on the page, such as an agreement, a signature, a file or a tick-all question.

## Where it asks (open forms, 40 saved answers)

| Kind | Right | Wrong | Asked | Of those, known |
|---|---|---|---|---|
| Name, contact and other standard boxes | 658 | 0 | 96 | 15 |
| Work permission and sponsorship | 21 | 2 | 97 | 86 |
| Pay | 20 | 0 | 30 | 13 |
| Specific to the job, skills, own words | 18 | 1 | 244 | 91 |
| Place, travel, transport | 17 | 0 | 73 | 54 |
| Worked here before | 17 | 0 | 43 | 33 |
| Start and hours | 11 | 0 | 42 | 20 |
| How you heard, referral, relatives | 10 | 0 | 58 | 27 |
| Age | 9 | 0 | 3 | 3 |
| Licenses and certificates | 4 | 0 | 37 | 21 |
| Agreements and signatures | 0 | 0 | 21 | 4 |
| Criminal record | 0 | 0 | 13 | 11 |

The kinds were sorted by key words, so a few questions sit in the wrong row. Criminal record, agreements and signatures are asked on purpose.

## Proposed fixes, in order

Nothing in the extension was changed.

1. **Don't use the "for any employer" No for the plain question.** When that setting is No and the person needs a sponsor now, ask, or add a setting for "allowed to work, but only for my present employer".
2. **Never write a high school into a box called University or College.**
3. **Read more work-permission wordings and options.** 86 known answers were still asked here on the open forms alone. Many of these questions offer more than Yes and No.
4. **Then look at place, "worked here before" and referral questions**, the next largest groups with known answers.

## How it was done

- **Forms.** Read before the extension's code, `UNSEEN.md` or the first set's questions. Lever only, one request at a time with two seconds between them. No refusal and no bot check. Lever's robots file is open to ordinary readers and closed to named AI-training crawlers; this was a one-time read for testing, not training.
- **Greenhouse is missing.** It answered "too many requests" after 174 quick look-ups of board names, made too fast. As instructed, it was left alone for good after that. No Greenhouse form was collected, so **this set says nothing about Greenhouse**.
- **No repeats.** 307 forms were read. 44 were dropped by script as likely already in the repo's tests, by address, name or shared rare questions; the old forms were not printed. 47 more were left out as unsuitable, mostly abroad, senior or technical jobs, or without questions.
- **Mix.** 58 trades, 56 office, 30 care, 25 clinical, 24 warehouse and driving, 23 retail. Some office and retail jobs are sales or manager jobs. 8 jobs are in Canada.
- **Work permission.** 164 forms ask about it, with 274 questions in 215 different wordings. 34 forms offer more than Yes and No.
- **People.** Eight, in `unseen2/people.json`: sponsorship now, sponsorship later, green card, citizen, nurse licensed in another state, former employee (a refugee), no degree (with an old misdemeanor), two jobs at once. The people and their 40 saved answers were written after seeing one form and some search results, before the rest were read.
- **Key before code.** Committed in bddc1f7, before the extension was opened. All 2,152 company questions were labelled by hand.
- **Second reader.** 473 questions on work permission, sponsorship, age, criminal record and licenses were labelled again by readers that never saw the first key. 465 fit the key. Of the 8 that did not, 5 now accept both readings and 3 stay. The key allows more than one answer on unclear questions, so "fit" is looser than "identical". Both readers are AI models, not people.
- **By eye.** About 30 free-text answers per half could not be matched word for word, such as "$68,000 per year". Each was read and all are right.
- **Repeated.** The full scoring was run twice with the same result.

### Limits

- Rebuilt pages, not the real ones. Questions that only appear after an answer are not covered.
- Each form was filled in by one person, so one wrong answer here counts once. The first set used six people per form; the two totals can't be compared directly.
- The person often doesn't fit the job or live near it.
- Replacing names damaged the wording of a few questions slightly, such as "employed Foxglovemont Works" without "by". Those can only have been asked more often, not answered wrongly.

## Files, in `unseen2/`

`forms.json`, `key.json`, `key-standard-boxes.json`: the open half. `KEY.md`: how to read the key. `people.json`, `saved.json`: the people and their saved answers. `score-unseen2.cjs`, `sum2.cjs`: scoring and totals. `sealed.bin`: the other half with its key, encrypted. The passphrase is not in this repository; the owner has it.

```
cd extension/tests/apply/unseen2
node score-unseen2.cjs --out results.json && node sum2.cjs results.json
SEALED_KEY=... node score-unseen2.cjs --out sealed.json && QUIET=1 node sum2.cjs sealed.json     # totals only, or the forms are no longer unseen
node score-unseen2.cjs --survey --out s.json && node ../unseen/minutes.cjs count s.json
```
