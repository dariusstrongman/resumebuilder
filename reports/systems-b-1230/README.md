# JazzHR, UKG and ADP: filling in, and knowing how it ended

December 30, 2026. Branch `cloud/systems-b-1230`, from `apply-line-1230` (4e3834a). Everything runs on our own practice forms with invented people. No real form was opened, filled in or sent, and no account was made.

**In short: 0 wrong answers on 32 practice forms with 20 invented people. None of this is proven on a real page.** On all three systems the person still has to do something themselves on every application (below), so none is ready for sending alone.

## Result

20 invented people on every form. "Open" is what the person still answers, on average per form.

| | Forms | Right | Could have | **Wrong** | Required questions open per form | All questions open per form |
|---|---|---|---|---|---|---|
| JazzHR | 14 | 2,955 | 39 | **0** | 3.3 of 10.0 | 6.1 |
| UKG | 9 | 2,131 | 48 | **0** | 5.9 of 15.3 | 12.6 |
| ADP | 9 | 2,173 | 29 | **0** | 6.4 of 17.2 | 13.3 |

Required questions open, form by form:

| | |
|---|---|
| JazzHR | short 0, short-optional-phone 0, work-history 0, voluntary 0.2, error-after-send 0.4, slow-redraw 1.2, own-lists 1.7, ticks 2.6, shop 3.7, signature 4.2, three-steps 4.8, turned-round 5, record-and-health 6.5, long 16 |
| UKG | short 0.9, editors 2.1, slow-redraw 3.8, yes-and-no 3.9, voluntary 4, availability 4.5, signature-and-legal 6, record-and-health 8.3, long 19.6 |
| ADP | short 3, work-history 3.1, voluntary 3.9, slow 4, yes-and-no 5, legal 5.1, dates-and-license 5.5, record-and-health 9.4, long 18.4 |

- **Right / could have:** the field holds what the person's record says / it is empty though we could have known it. Everything else was never told to us, or always stays with the person.
- Required questions that stay open are on the person's list every time (0 missing).
- A planted mistake is noticed on all three systems, so the 0 is not just a blind score.

## What was broken, and is fixed

The same forms with the code as it was, and now:

| | Right before | Right now | Wrong before | Wrong now | Empty and not told, before | Now |
|---|---|---|---|---|---|---|
| JazzHR | 2,706 | 2,955 | 13 | 0 | 0 | 0 |
| UKG | 1,951 | 2,131 | 9 | 0 | 180 | 0 |
| ADP | 2,139 | 2,173 | 8 | 0 | 0 | 0 |

| What | Where | Before |
|---|---|---|
| **The resume was not attached, and nobody was told** | UKG | On every form. The repo's own UKG score showed it but did not fail; its flow test did fail |
| **Yes-or-no lists stayed empty** | JazzHR | The page's "-- No answer --" counted as a third choice. Work permit and sponsorship were never answered |
| Yes and No as two tick boxes were two questions | JazzHR | Never answered |
| "Right away" typed into a box for MM/DD/YYYY | all systems | Wrong answer |
| "Start Date" of a **past job** got the date they can start the **new** job | all systems | Wrong answer |
| No shift ticked in the settings was read as "can't work nights or weekends" | all systems | Wrong answer |
| End year of a GED, where UKG asks to leave it out | UKG, and others with the same rule | Wrong answer |
| Criminal record answered from an earlier saved answer | these three | Now always the person's. Health too |
| UKG's receipt was not read | server runner | Its address no longer names the job, so it ended as "cut off" |
| The panel did not notice the person's own Send | JazzHR (a link), UKG (own element) | It never asked "Did you send it?", so the job stayed open |
| The "Human Check" was asked first | JazzHR | It runs out after about two minutes. Now it comes last, when the rest is done |
| Name and phone from the sign-up had to be confirmed again | ADP | Only when they differ from ours now |
| Saved choices for the voluntary lists | ADP | Lists could not be read, so they stayed empty |

Some of these fixes are in the shared engine, so **the other 19 systems change too**: fewer answers in those cases, and upload boxes and "High School/GED" are now recognised. The panel also notices more kinds of Send buttons there. Their own tests pass.

## Knowing the result

| After Send | JazzHR | UKG | ADP |
|---|---|---|---|
| A thank-you page, also with "Sign in" on it, also after 7 seconds | recognised | recognised | "not sure" |
| "Please correct ...": the page names an answer | back to the person | back to the person | back to the person |
| "Something went wrong", no reaction, empty page, sign-in page, "already applied", draft, job closed, "confirm your email" | "not sure" | "not sure" | "not sure" |

- **Even a recognised thank-you page is not called "Sent" today** on any of the three. It says "Not confirmed" until a person has seen the real page once. For JazzHR and UKG that is then one word in the system's file (`receipt: 'seen'`); for ADP the words have to be added first.
- **Never twice:** in the real server runner each job reached the company once at most. The same job again was refused before its page was opened, also after "not sure".

## Per system

| | JazzHR | UKG Pro Recruiting | ADP Workforce Now |
|---|---|---|---|
| **Without an account** | The whole form (seen earlier on 15 of 15 employers) | Only where the employer switched on Quick Apply. **We don't know that form and can't fill it in** | Nothing without a code by email or phone; no password |
| **Needs an account or a code** | Nothing | Everything else: one account per employer | The start of every application |
| **Always the person's** | The "Human Check" above Submit | The sign-in; "Add" and "Save" of each job and school | The code; the typed signature on the last page |
| **Official way to send applications** | Yes, for partners: Apply API | Yes, with a key from the employer or UKG | Documented for another ADP product, not found for this one |

ADP MyJobs is a different product. It stays as it was: only recognised, because its first Apply can already send.

### What the public texts say about automated applying

**The network here blocked jazzhr.com, ukg.com and adp.com, so I could not open the pages. This is what the search engine showed of them, not a full reading.** No legal conclusion.

**JazzHR**
- [Terms of Service](https://www.jazzhr.com/terms-of-service): written for employers. Nothing about applicants or automatic sending came up.
- [Apply API](https://apidoc.jazzhrapis.com/custom-apply/): "The Apply API allows partners to send applications to JazzHR through a RESTful interface." It gives the questions of a job and takes the answers. "JazzHR will provide each partner with a userName and password."
- [Help page on the older API](https://help.jazzhr.com/s/article/Integrate-JazzHR-with-Your-Career-Page-Website-Advanced-Methods): JazzHR does not recommend it for sending in applications. Its key belongs to the employer.

**UKG**
- [Terms of Use](https://www.ukg.com/terms-of-use): speak against robots and other automated access to the site and to UKG accounts. I have no exact words. The [Community terms](https://community.ukg.com/s/terms-of-use) say it like this: "by any robot, spider, scraper, automated means, or otherwise".
- [Contract with employers, July 2026](https://www.ukg.com/sites/default/files/2026-07/MSA-2026-07-01-US.EN_.pdf): automated access, also by AI, only with UKG's written permission.
- [Quick Apply](https://www.ukg.com/learn/article-library/hr-leaders/peak-season-solutions): "candidates can apply for the job without the need to create an applicant account".
- [Create Application](https://developer.ukg.com/hcm/reference/createapplication): sends in an application for a candidate. Needs a token with a recruiting right; one of those is called `recruiting.easy-apply`. Who can get it, I did not find.

**ADP**
- I found no terms for the career center itself. The [general site terms](https://netsecure.adp.com/public/legal/TermsCondition.html) speak against an "Unauthorized Third Party", among others "any third party or business that seeks to access or accesses the Site", and name collecting data by automatic means. Whether they cover applicants, they don't say in what I saw.
- [Job Applications guide](https://marketplace-cdn.adp.com/dev-portal/pdf/protected/Job_Applications_V2_API_Guide_for_ADP_Recruiting_Management_chapter_3): has a call to submit an application (`job-application.submit`), but for **ADP Recruiting Management**. For Workforce Now I found only calls that read.

## Not proven on a real page

1. **Everything here.** Same author for forms, key and fixes. The key comes from the people's records, not from our code, but it is not an outside test.
2. **JazzHR:** ordinary fields copy real markup (from earlier work in this repo). Steps, home-made lists, job blocks, the error text and the thank-you page are my own.
3. **UKG and ADP:** nobody of us has seen the signed-in form. Whether UKG's boxes accept text that is not typed with real keys is still open. ADP's job blocks are invented.
4. **The person's settings:** the 20 people have between 0 and about 20 answers saved. With fewer saved, more stays open.

## Decisions for you

1. **Ask JazzHR for partner access to the Apply API?** It would replace form filling and the "Human Check" there. I recommend asking: it is the only official way of the three that is plainly meant for this.
2. **See one real thank-you page per system.** Send one application of your own on JazzHR and keep the page after it.
3. **UKG:** keep it off the servers. That is how it is set today, and its texts are the clearest against it.

## Tests

| | Result |
|---|---|
| Full test of the extension (`all.cjs`), 132 test files, 26 of them new | 129 pass, among them **every apply test**. 3 fail: `reader button`, `reader resume`, `reader handoff`. They test the popup of the ordinary extension and fail the same way on `apply-line-1230` without my changes |
| `hourly flow` (UKG) | Failed on this machine before my changes, passes now |
| Server runner (`run.sh`, now 5 parts) | All green |
| `first-try`, `track`, `replies` (not part of `run.sh`) | `track` and `replies` all good. `first-try`: 149 good, 2 bad beside other tests. One was my own time limit; the other waits 40 seconds for an answer. Both passed when run again alone |

The browser here is Chromium 159, one step older than the one the tests are pinned to.

```
sh apply-runner/test/no-way-out.sh node extension/tests/apply/practice/score.cjs jazzhr --part=1/4   filling (jazzhr, ukg, adp)
sh apply-runner/test/no-way-out.sh node extension/tests/apply/practice/ends.cjs jazzhr               after Send
sh apply-runner/test/run.sh 5                                                                        through the server runner
node extension/tests/apply/all.cjs practice                                                          all practice tests
```

- Forms: `extension/tests/apply/practice/forms-*.cjs`, people: `people20.cjs`, answers that are right: `asks.cjs`.
- A drug test or background check is answered when the person saved a yes or no to it. I counted that as willingness, not as health or a record.
