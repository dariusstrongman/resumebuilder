# Workday: what was built, what it scored, what is still open

**0 wrong answers on 16 rebuilt employers. It has never run on a real Workday page.** Those need an account, and we may not open one. It also needs a small change in the shared engine (`engine.patch`), which is not applied on this branch.

- Adapter: `extension/src-apply/apply/sites/workday.js`, one file. No shared file was changed.
- Tests: this folder. All people and employers in the pages are invented.

## Scores

48 walks: 16 employers x 3 people, each from the account page to the notice after sending. The test plays the person: signs in, answers what is left, presses the buttons.

| Step | Right | Empty though known | **Wrong** | Left for the person | Written by the page, flagged |
|---|---|---|---|---|---|
| Autofill with Resume / Quick Apply | 12 | 0 | **0** | 0 | 0 |
| My Information | 391 | 3 | **0** | 323 | 6 |
| My Experience | 770 | 0 | **0** | 258 | 27 |
| Application Questions | 21 | 0 | **0** | 192 | 0 |
| Voluntary Disclosures / Personal Information | 42 | 1 | **0** | 134 | 0 |
| Self Identify | 24 | 0 | **0** | 66 | 0 |
| Take Assessment | 0 | 0 | **0** | 3 | 0 |
| **All** | **1260** | **4** | **0** | **976** | **33** |

- "Right" includes boxes that rightly stay unticked and the form's own language on Self Identify. "Left for the person" includes optional fields.
- Most Application Questions stay with the person on purpose: they are private or can't be known. Only 21 were answered.
- 3 of the 4 empty ones are a city that the page wipes every time (we give up after three tries). 1 is a consent on the page without any Workday marks.

| Other run | Result |
|---|---|
| Every employer made hostile (slow, redraws, values wiped, deaf first click, long lists drawn in parts, dates that only take arrow keys) | 1263 right, 1 empty, 0 wrong |
| Two employers at real speed instead of 6x | 175 right, 0 wrong |
| `pages.test.cjs`: links, sign-in, code, CAPTCHA, already applied, closed, sent or not, person's edits, reversed questions, sending off | 68 passed |
| `flow.test.cjs`: the real extension with the patch, in Chromium, from the dashboard's message to "Did you send it?" | 24 passed |
| 7 faults put in on purpose (`--break=`) | all 7 noticed |
| Existing tests, engine as it is | Greenhouse 525, Lever 535, flow 37, 0 failed |
| Existing scores with `engine.patch` | Greenhouse 525, Lever 535, 0 failed |

**Unseen page.** atsfill's own Workday page (MIT, not copied here) was tried after the adapter was built. First run: 0 wrong, but it missed the phone code, so also the phone number, and the resume file. Both are fixed. It also showed that a tick of ours was taken for the person's; fixed too. That is the only page not made by us, and it was read before the adapter was written.

**How far to trust the zero.** The same author wrote the pages, the key and the adapter. The key was committed first (4e332d5) and has not changed since. The pages and the scorer did change afterwards: harder lists, more checks, and a rule for school entries whose school is not on the page's list.

## Where the shapes come from

| # | Source | Seen | Guessed |
|---|---|---|---|
| 01 Target, 02 NVIDIA, 03 Salesforce, 04 Adobe, 05 Capital One, 06 Wells Fargo | public form definition | step list, parts of My Experience, questions with types, options, follow-ups | My Information, disclosures |
| 07 CVS Health, 08 Johnson & Johnson | public form definition | step list, parts of My Experience | the questions too |
| 09 Oregon, 10 Nebraska, 11 McGill | the employer's applicant guide with pictures | step names, fields, notices | field codes, some questions |
| 12 Penn State, 13 Howard County schools, 14 Univ. of Virginia, 15 SOCCCD | the employer's applicant guide | step names, main fields | field codes, most questions |
| 16 Bryn Mawr | short guide | step names only | all markup: no Workday marks at all, to test the fallback |

Field codes and control behavior: atsfill (seen by its author on live postings to November 2026) and job_app_filler. Every shape has its own `from` and `guess` line in `shapes.cjs`.

**Reading stopped early.** Definitions were read one at a time, signed out. Workday then answered "too many requests" for several employers. My script had gone on to other employers after the first of those answers; I then stopped it for good. No form was opened, nothing was typed or sent.

## What it does

- Job link to `/apply/applyManually`. If the three ways show, it points at Apply Manually. If the person took Autofill with Resume, it attaches the resume there and corrects what Workday read wrong.
- Account page, code, CAPTCHA, signed out: it waits, types nothing, and goes on by itself after.
- Entries the page wrote are matched to a job only when two details agree. Others are never overwritten or deleted, only flagged.
- A saved answer is used only for the very same question, word for word. For a consent, the notice above it counts as part of the question.
- Name, date and employee ID on Self Identify are never filled in.
- Values are compared after filling, after the page is still, and before the step is left.
- "Sent" needs the notice's heading and its words, the form gone, and Review of this same job seen before.
- Sending is `send()`, off by `SEND = false`. `submit()` gives nothing while it is off, and `next()` gives nothing on Review.

## Changes needed in the shared engine (`engine.patch`, tested)

| File | Change |
|---|---|
| `fill.js` | `run` hands over to `site.run` when a system has one. New `tools.touch`: opens a list, presses Add, takes a chosen item away, gives one key to a search box or date. It refuses Save, Submit and links. Also `tools.write`, `decide`, `valueOf` |
| `build.py` | lets exactly two marked lines in `fill.js` use a key press. **This loosens a safety check, so the owner should look at it** |
| `person.js` | also reads a job's place and bullets, skills, and a school's start year |
| `worker.js` | takes `answers: [{ ask, answer }]` and `languages` from the dashboard. The dashboard has to send them |
| `panel.js` | fills each step, goes on after a new sign-in, says "already applied" or "closed", and asks "Did you send it?" only after the Submit on Review, not after every Save |

Without the patch, today's engine fills only simple text boxes. That was tested on 3 employers: nothing wrong, nothing pressed. Its "Did you send it?" may then come up after a Save.

Not in the patch: pressing Save and Continue (Autopilot, the owner's part; `now()` says what to press), and the panel's words "then submit", which should be "then save" on a middle step.

## Only a real page can show

1. If dates, search boxes and lists react to our events as they do here. Dates are the least sure.
2. If the field codes from atsfill hold for older or unusual employers.
3. The address after sign-in, and if our script is still there after the email link.
4. The marks of the three ways to apply, session timeout and "already applied": from memory and guides, not seen in code.
5. The notice after sending: the words are from pictures in two guides, the markup is a guess.

First real try: the owner's own application, one employer, with the person pressing every button.

## What still breaks or stays empty

- Pages not in English: only fields with a known code, and no next button.
- Required but unknown: a start month missing in the resume, "Phone Device Type", street and postal code, unless saved.
- Names of three words, a degree not finished, a school or skill the page's list spells another way.
- Certifications, GPA, county, and transcripts.
- An old resume already on the page stays beside the new one and is flagged.
- What the employers' terms say about automatic sending was not checked, so `autopilot` is `false`.

## Run it

```
npm i playwright esbuild react@18 react-dom@18 react-select@5
node extension/tests/apply/workday/score.cjs --part=1/2      (and 2/2; --hostile --dates=arrow, --real, --break=pill)
node extension/tests/apply/workday/pages.test.cjs
xvfb-run -a -s "-screen 0 1280x900x24" node extension/tests/apply/workday/flow.test.cjs      (needs python-xlib)
```

WORKDAY COMPLETE
