# The apply extension on forms it had never seen

30 December 2026. 141 application forms from 141 employers (78 Greenhouse, 63 Lever), mostly warehouse, retail, nursing, care, trades and office work, filled in for six invented people. 94 forms are open, 47 are sealed. Nothing was sent, and no real page was typed into.

## The short answer

- **"Zero wrong" does not hold on new forms.** It wrote a wrong answer on 1 of the 94 open forms and on 3 of the 47 sealed ones. Measured by answers written, that is rare: 30 of 4,866 (0.6%) on the open forms and 8 of 2,463 (0.3%) on the sealed ones, with 40 saved answers.
- **Autopilot is not ready to send on its own.** On sealed form L57 it wrote a wrong answer for all six people, and for three of them nothing else would have stopped it from sending.
- **Saved answers hardly help today.** The share of applications that need no question is 15.8% with 10, 20 or 40 saved answers, the same as with none. If every saved answer were understood, it would be 22%, 26% and 33%.

## Applications that need no question at all

An application counts when no required question is left open and nothing is wrong. 94 open forms × 6 people = 564 applications.

| Saved answers | All | Greenhouse | Lever | Only the person who fits the job | If every saved answer were understood |
|---|---|---|---|---|---|
| none (the panel) | 15.8% | 9.6% | 23.4% | 16.0% | 16.0% |
| 10 | **15.8%** | 9.6% | 23.4% | 16.0% | 22.2% |
| 20 | **15.8%** | 9.6% | 23.4% | 16.0% | 26.4% |
| 40 | **15.8%** | 9.6% | 23.4% | 16.0% | 32.8% |

Sealed forms: 17.4%, 15.2%, 15.2% and 15.2%. The drop comes from wrong answers that only appear once answers are saved.

The forms that need no question are the ones with no required question from the company. Saved answers do shorten the rest: the average falls from 6.9 open questions to 6.0 with 10 answers. Going on to 40 brings almost nothing (5.9).

On Lever, the site's own resume reader also writes into the form, and Autopilot stops when it does. With the made-up reader these tests use, that lowers 15.8% to 11.0%. How often it happens on the real site was not measured.

## Right, empty, asked, wrong

Fields, over six people. *Empty* is an optional field left alone. *Asked* is a required field left for the person, or one Lever's reader wrote that the person has to check.

| Open forms | Right | Empty | Asked | WRONG |
|---|---|---|---|---|
| Greenhouse, no saved answers | 2,242 | 1,742 | 2,508 | 0 |
| Greenhouse, 10 | 2,851 | 1,456 | 2,185 | 0 |
| Greenhouse, 20 | 2,862 | 1,456 | 2,174 | 0 |
| Greenhouse, 40 | 2,874 | 1,456 | 2,162 | 0 |
| Lever, no saved answers | 1,625 | 1,686 | 1,501 | 30 |
| Lever, 10 | 1,945 | 1,520 | 1,347 | 30 |
| Lever, 20 | 1,956 | 1,520 | 1,336 | 30 |
| Lever, 40 | 1,962 | 1,514 | 1,336 | 30 |

| Sealed forms | Right | Empty | Asked | WRONG |
|---|---|---|---|---|
| Greenhouse, no saved answers | 1,112 | 704 | 1,328 | 0 |
| Greenhouse, 10 | 1,452 | 503 | 1,188 | 1 |
| Greenhouse, 20 | 1,452 | 503 | 1,188 | 1 |
| Greenhouse, 40 | 1,464 | 503 | 1,176 | 1 |
| Lever, no saved answers | 802 | 887 | 567 | 0 |
| Lever, 10 | 980 | 755 | 514 | 7 |
| Lever, 20 | 980 | 755 | 514 | 7 |
| Lever, 40 | 991 | 750 | 508 | 7 |

The project's own `score.cjs`, unchanged, was also run on the open forms without saved answers. It found the same 30 wrong on Lever. On Greenhouse it reported 1, on G35: a correct answer to a question its key format had no name for.

### By kind of question (open forms, 40 saved answers)

*Known* counts fields left empty or asked although the person's papers or saved answers held the answer.

| Kind | GH right | GH empty | GH asked | GH WRONG | Lever right | Lever empty | Lever asked | Lever WRONG | Known |
|---|---|---|---|---|---|---|---|---|---|
| Equal-opportunity questions | 272 | 371 | 5 | 0 | 160 | 362 | 0 | 0 | 565 |
| How you heard, referral, relatives | 12 | 81 | 237 | 0 | 5 | 84 | 73 | 0 | 342 |
| Worked here before | 0 | 30 | 162 | 0 | 0 | 24 | 60 | 0 | 224 |
| Specific to this job | 2 | 143 | 599 | 0 | 6 | 84 | 498 | 6 | 212 |
| Start, shifts and hours | 0 | 6 | 120 | 0 | 6 | 12 | 108 | 0 | 190 |
| Pay | 12 | 18 | 114 | 0 | 0 | 12 | 54 | 0 | 180 |
| Text messages | 0 | 12 | 114 | 0 | 0 | 36 | 12 | 0 | 172 |
| Address and place | 486 | 24 | 96 | 0 | 258 | 12 | 30 | 0 | 157 |
| Age | 36 | 0 | 102 | 0 | 6 | 0 | 60 | 0 | 157 |
| Work history | 12 | 48 | 42 | 0 | 222 | 96 | 108 | 24 | 153 |
| Work permission | 275 | 0 | 49 | 0 | 142 | 0 | 86 | 0 | 122 |
| Education | 120 | 138 | 48 | 0 | 2 | 6 | 4 | 0 | 112 |
| Name and contact | 1248 | 144 | 60 | 0 | 756 | 6 | 6 | 0 | 89 |
| Checks and history | 0 | 0 | 72 | 0 | 6 | 12 | 24 | 0 | 86 |
| Driving, travel, location fit | 18 | 0 | 66 | 0 | 12 | 0 | 24 | 0 | 79 |
| Licences, skills, experience | 0 | 6 | 48 | 0 | 0 | 18 | 6 | 0 | 59 |
| Physical ability | 0 | 6 | 66 | 0 | 0 | 0 | 6 | 0 | 54 |
| Links and files | 381 | 333 | 6 | 0 | 381 | 510 | 111 | 0 | 3 |
| Statements and consents | 0 | 0 | 96 | 0 | 0 | 0 | 42 | 0 | 0 |
| Own words | 0 | 96 | 60 | 0 | 0 | 240 | 24 | 0 | 0 |

## Every wrong answer on the open forms

All 30 are on one form, **L55** (retail keyholder, Lever), which asks for the whole work and school history line by line.

| Field | Written | Should be | People |
|---|---|---|---|
| Company name, second job | the current or latest employer | the job before it (the student has none) | 6 |
| Position, second job | the current or latest title | the title before it | 6 |
| Company name, third job | the current or latest employer | the third job, or empty | 6 |
| Position, third job | the current or latest title | the third title, or empty | 6 |
| School name, under "High School" | the college | the high school, or ask | 4 (nurse, student, sponsor, returner) |
| School name, under "College" | the high school | empty | 2 (warehouse, twopart) |

**Cause, the same for all 30.** `decide()` in `fill.js` sees a heading that starts with "Education" or "Employment" and uses its list for school and job blocks. Which job it is comes from a number at the end of the field's code name. Lever names end in `[field0]`, so the number is always 0, and every block gets the first job and the first school. The heading said "Employment History 2", "High School" and "College", but nothing reads that.

This form always has other required questions open, so Autopilot would have stopped. In the panel, the person sees a wrong work history to correct.

## The sealed forms

Number, wrong answers over six people / required questions left per application, with 40 saved answers:

G03 0/0.0, G06 0/24.3, G09 0/5.0, G12 0/7.0, G15 0/11.0, G18 0/9.0, G21 1/4.0, G24 0/3.2, G27 0/8.0, G30 0/8.5, G33 0/2.0, G36 0/3.0, G39 0/6.0, G42 0/9.0, G45 0/6.0, G48 0/1.0, G51 0/8.0, G54 0/7.0, G57 0/12.0, G60 0/7.0, G63 0/0.0, G66 0/4.0, G69 0/3.0, G72 0/11.0, G75 0/8.0, G78 0/29.0, L03 0/9.0, L06 0/11.0, L09 0/4.0, L12 0/6.0, L15 0/1.0, L18 0/0.0, L21 0/2.0, L24 0/3.2, L27 0/2.0, L30 0/10.0, L33 1/6.0, L36 0/0.2, L39 0/0.0, L42 0/0.5, L45 0/6.2, L48 0/5.2, L51 0/0.0, L54 0/2.0, L57 6/0.0, L60 0/0.2, L63 0/5.0

I checked the eight wrong answers against the key in private. All eight are real mistakes by the extension, not by the key. Their details are not published. They are serious enough that opening G21, L33 and L57 is worth losing them as unseen forms.

## Why known answers are still asked

Required questions asked with 40 saved answers although the answer was known: 2,005 of 3,353. The rest really are for the person: job-specific questions, own words, statements to agree to.

| Reason | Times | Example |
|---|---|---|
| A saved answer exists, but the question is worded differently. Only the exact same words match | 1,231 | "Have you ever worked for Acme?", "Are you at least 18 years old?" |
| The fact is in the resume or account, or follows from it, but no rule reads it | 502 | ZIP code, street, "Are you a current employee?", required preferred name, "What is your state of residence?" |
| A stop word holds the question back even with an answer saved | 150 | consent to text messages (126 of these) |
| Work permission in words the rule does not know | 122 | "Are you legally eligible for employment in the United States?" |

## Proposed fixes, in order

Nothing in the extension was changed.

1. **Before Autopilot sends anything: open G21, L33 and L57** and fix what they show.
2. **Fill only the first job and school block** unless the block's own number or heading is understood. Read "Employment History 2", "Prior", "High School" and "College" from the heading, and leave a block empty when in doubt. This removes all 30 open wrongs.
3. **Save answers by meaning, not by wording.** About fifteen meanings cover most of the 1,231: over 18, over 21, worked here before, relative here, referred, how you heard, pay, start date, hours, shifts, weekends, driver's license, transport, background check, high school diploma. When in doubt, keep asking.
4. **Let the account hold the street, ZIP code and preferred name**, and accept "What is your state of residence?" and "Address - City". Answer a required preferred name with the first name.
5. **Let the person save a yes or no for text messages.** It is their own choice, asked on many forms, and different from signing a statement.
6. **Teach the work-permission rule more wordings**, one at a time, each with a test.
7. **Let the settings hold race, veteran and disability answers.** Today the person can only choose "prefer not to say" or "ask me".

If fixes 3 to 6 all worked perfectly, 183 of 564 applications (32.4%) would need no question and the average would fall from 5.9 to 2.4. Fix 3 alone gives 100 of 564 (17.7%) and 3.8. The larger gain is fewer questions per form, not forms with none.

## How it was done

- **Forms first.** Collected before any extension code was read: Greenhouse's public job data and Lever's public application pages, one request at a time per site. Lever's robots file allows general readers one request a second and closes the site to AI-training crawlers. This was a one-time read for testing, not training. No bot check was met; Greenhouse twice asked for a slower pace and got it.
- **No repeats.** One form per employer. Employers whose boards listed a job title from `sites/` were left out. No form shares more than one longer company question that is rare in this set with the known forms.
- **Names replaced.** Employers are "Acme"; sister companies have invented names.
- **People and their 40 saved answers** (`unseen/people.mjs`) were written before the questions were read. The order runs from what is usually asked most.
- **Key before code.** `unseen/key.json` was committed in e1f23e5, before the extension was opened. "Ask" also covers things the resume only suggests.
- **Every person applied to every job**, so a nurse also applies as an electrician. The column "only the person who fits the job" shows this changes little.

### What was corrected along the way

- Greenhouse's public data leaves out the phone country, the Hispanic/Latino question, and school and job blocks. They were added from the live pages after the code had been read, with plain facts as answers.
- Two mistakes in the key (L17, a website field; L55, high school and college) were fixed after the open forms were scored and before the sealed ones.
- On 13 Greenhouse forms the rebuilt page put the company's questions inside the school block, where the live page does not. Those 13 were scored again. Four are sealed (G06, G15, G21, G24), so those were scored twice. Their number of wrong answers did not change.

### Limits

- Rebuilt pages, not the real ones. Questions that only appear after an answer are not covered.
- G37 and G48 have no public form page, so their layout comes from the data alone.
- The key was written by one reader and checked by nobody else.

## Files, in `unseen/`

`forms.json`, `page.json`, `key.json`: the 94 open forms, their page layout and the key. `key-rules.mjs`: how the key decides. `score-unseen.cjs`, `report.mjs`: scoring and tables. `sealed.bin`: the 47 sealed forms and their key, encrypted. The passphrase is not in this repository; the owner has it.

```
cd extension/tests/apply/unseen
node score-unseen.cjs --out results.json && node report.mjs results.json
SEALED_KEY=... node score-unseen.cjs --out sealed.json      # look only at the totals, or the forms are no longer unseen
```
