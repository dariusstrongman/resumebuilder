# Second row: SuccessFactors, Paycor, Taleo, iCIMS (and ADP MyJobs, recognised only)

**0 wrong answers on 32 rebuilt employers, 4 systems, 3 invented people. None of it has run on a real page. SuccessFactors and Taleo also need a small change in the shared engine first.**

- **Built:** one file per system in `src-apply/apply/sites/`, on the shared engine of December 30 (merged in while this was being built). No private engine patch is left.
- **Skipped:** Dayforce and ADP Workforce Now. `cloud/apply-hourly-1230` already has both.
- **ADP MyJobs:** only recognised. Its first Apply can already send, so nothing is filled in or pressed. The panel tells the person to apply there themselves.
- **Sending:** off. In `successfactors.js`, `paycor.js` and `taleo.js` it is `const SEND = false`. iCIMS and MyJobs have no send button in the code at all.

## What the owner decides

1. **Take over four small engine changes?** They are in `engine.cjs`, listed below. Without them Taleo and SuccessFactors stop working after the sign-in, because the address there no longer names the job.
2. **SuccessFactors links on the employer's own address.** Most of its job links look like `careers.company.com/job/...`. We may only ask Chrome for addresses fixed in the build, so those links are refused today; only links on SAP's own `career*.` hosts work. Opening the others needs a wider permission (`https://*/*` as an optional one) and a check that the page behind Apply is the same job. I did not build that.
3. **First real try:** the owner's own application, with the owner pressing every button. Paycor first, because it needs no account.

## Scores

Walked from the job link through sign-in, code or check, every step and upload, to the page that says it arrived. The test plays the person and presses all the buttons. Values are read from the page, not from our report.

| System | Employers | Right | Empty though known | **Wrong** | Left for the person | Page's own value, flagged | Stopped for the person | Arrival recognised |
|---|---|---|---|---|---|---|---|---|
| SuccessFactors | 8 | 247 | 0 | **0** | 232 | 27 | 24 | 24 of 24 |
| Paycor | 8 | 221 | 0 | **0** | 410 | 2 | 0 (no account) | 24 of 24 |
| Taleo | 8 | 239 | 0 | **0** | 435 | 4 | 33 | 24 of 24 |
| iCIMS | 8 | 279 | 6 | **0** | 413 | 4 | 72 | 24 of 24 |
| **All** | 32 | **986** | **6** | **0** | 1490 | 37 | 129 | 96 of 96 |

- "Left for the person" counts every field we should not answer, optional ones too.
- The 6 empty ones: the page wrote a job we don't know into the first entry. Then we fill no other entry, because the same job could end up there twice.

**The honest number.** 3 of the 8 forms per system were kept away until the adapters were done and committed (`bb83918b`), then run once: **343 right, 5 empty, 0 wrong**. That was before the move to the shared engine; the scores after it are the same as before it. One iCIMS walk of that run broke on a timing fault in my test and is not in the count. I fixed the causes afterwards, so the table above is no longer unseen.

**Pages by someone else.** atsfill's own test pages for Paycor, Taleo and SuccessFactors: 11 right, 2 empty, 0 wrong (`unseen.cjs`). I had read these pages before writing the adapters.

| Bad days, 8 employers per system, one person | Right | Empty | Wrong |
|---|---|---|---|
| Slow page | 399 | 0 | 0 |
| Controls drawn again after use | 399 | 0 | 0 |
| Page wipes each answer once | 392 | 7 | 0 |
| Page wipes answers late, after we are done | 399 | 0 | 0 |
| Same field name in the code, but the question is about someone else | 212 | 19 | 0 |
| The person typed first | 369 | 8 | 0 |

| Other checks | Result |
|---|---|
| `pages.test.cjs`: links, look-alike hosts, false receipts, checks, sign-in, what may be pressed, loading without a page | 169 passed |
| `flow.test.cjs`: the real extension with the four changes, in Chromium | Taleo 26, iCIMS 20, Paycor 20, SuccessFactors 13, MyJobs 3, all passed |
| 5 mistakes put in on purpose (`--fault=`) | all 5 noticed |
| Real speed instead of 5x, one Taleo and one iCIMS employer | 40 right, 0 wrong |
| Greenhouse and Lever with the four changes | 732 and 796 passed, look-alikes 78 passed |
| Existing extension test, engine as it is | 37 passed |
| Existing Autopilot tests, engine as it is | 62 passed |

The real-extension run found what no page test could: one of my files crashed the extension's background script for every system. Fixed, and now tested for each file.

**How far to trust the zero.** The same author wrote the pages, the key and the adapters. The key was committed first (`57164165`) and has not changed since. The pages behave as our sources describe, not as we saw ourselves.

## Where the shapes come from

| System | Seen by others | Guessed |
|---|---|---|
| SuccessFactors | atsfill (16 employers), SAP's public test script, the EASA, Illinois and University of Cincinnati guides | which fields each employer shows, the Add button, the marks inside entries |
| Paycor | atsfill (40 postings) | which employer combines what, the wording, the thank-you words |
| Taleo | atsfill (4 zones walked, 17 sampled), guides or FAQs of VUMC, Stony Brook, Columbia College, Toronto and Atrius | names inside school entries, the thank-you words |
| iCIMS | iCIMS's candidate guide, and names another project recorded at Kemin, Enterprise Mobility, HireRight, Joby and HealthEdge | date boxes, page order per employer, the thank-you words |

So the 8 "employers" per system are 8 different shapes, not 8 exact copies. **I looked at no real application page.** `robots.txt` on the Paycor and SuccessFactors hosts asks robots to stay away, and the Taleo and iCIMS hosts could not be reached from here.

## How each one behaves

- **SuccessFactors:** the person makes the account and signs in. We open the closed parts, add files through "+", choose the country before the state, and press Add for a job that has no entry. Name and email from the account are never written over. In Quick Apply we skip the account fields. The step-by-step version is recognised and left alone.
- **Paycor:** contractor questions, Yes/No questions, form. The resume goes first, then we correct what the page read from it.
- **Taleo:** agreement, sign-in and security questions are the person's. Then page by page, phone in its own format, files with Attach. The signature page stays empty. Taleo Business Edition is another product and not covered.
- **iCIMS:** nothing happens before the person is through the email step, the hCaptcha and the account. The form is in a frame. A resume makes that frame load again, so if the person already typed there, we leave the resume to them.
- **All:** visa, disability, veteran, race, gender, criminal record and pay are filled in only with a saved answer to that very question, word for word. Consent and "I certify" boxes and the signature name stay empty even with one saved. The dashboard does not hand saved answers to the panel yet (`worker.js`).

## The four engine changes (`engine.cjs`, tested, not applied)

`node engine.cjs FOLDER` writes the changed files.

| File | Change | Without it |
|---|---|---|
| `worker.js` | a system may say with `inside(url)` that an address still belongs to the job. The tab loses the details as soon as it shows another job | Taleo and SuccessFactors get no help after the sign-in |
| `proof.js` | the same for the receipt, and it can read the page inside a frame (`page()`) | their receipts, and those of Paycor and iCIMS, are never proof. Only matters once sending is on |
| `fill.js` | `look()` finds a field again that the page drew anew while another was put right | a required state can end up empty without being on the list |
| `panel.js` | says "Fill in this page yourself" for `where() === 'byhand'` | MyJobs says "We could not find the form". The step-by-step SuccessFactors page shows "Filling in" and never ends |

## Only a real page can show

1. Whether these controls accept our events. Least sure: the SuccessFactors lists and the iCIMS lists.
2. The real words and address after sending. If they differ, we say "not confirmed", never "sent".
3. The Add button in SuccessFactors. If it is named differently, only the entries already there are filled in.
4. What the employers' terms say about automatic sending. I did not check it, one more reason sending is off.

## What stays empty on purpose

Street and postal code (we don't have them), dates that want a day, "Legal First Name", source, references, certificates, and three-word names. Pages not in English are not covered.

## Run it

```
cd extension/tests && npm ci && npx playwright install chromium
cd apply/second-row
node score.cjs taleo            (or paycor, icims, successfactors; --hostile=slow, --stock, --fault=order, --real)
node pages.test.cjs
node flow.test.cjs taleo        (or icims, paycor, successfactors, adpmyjobs)
ATSFILL=folder node unseen.cjs
```

SECOND ROW COMPLETE
