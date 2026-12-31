# Paylocity and Apploi

Branch `cloud/systems-a-1230`, from `apply-line-1230` (4e3834a). December 30, 2026. Nothing is merged or switched on.

**In short.** On our practice forms with 20 invented people there are 0 wrong answers on both systems. The work turned up something more important: since the change "fields nobody can see stay as they are" (c927a6f), **our filler left the resume out on every Paylocity form, and Apploi's full form could never be finished.** Both are fixed. **None of this has touched a real page:** this machine's network does not let either company's site through.

## What was broken

| System | What happened | Now |
|---|---|---|
| Paylocity | The resume was never attached: 87 of 87 in our own older test. That test printed it and still passed | Attached |
| Paylocity | The text message question, on every form, stayed open even with an answer saved | Answered from the saved setting. A wording that asks for consent still stops |
| Paylocity | "Currently working here", "Did you graduate?", reason for leaving and preferred name stayed open | Filled in when the person gave them. "Did you graduate?" only with Yes |
| Paylocity | A page that refuses "Next" was only noticed after 20 seconds, without its reason | Noticed at once, with the page's own words |
| Apploi | After attaching, the resume counted as missing, the state counted as empty, and a switched-off end date was still asked for. The form could not be sent | Can be finished and sent |
| Apploi | Its thank-you page has no job number in the address, so we never accepted it | Read, but see "Knowing the result" |
| All systems | A graduation year in the future, without the word "expected", counted as a finished degree | Counts as not finished |

**UKG has the resume problem too:** 45 of 45 missing in its own test, and it is why one existing test is red. One line fixes it, tried on a copy: `shownBy: (el) => el.type === 'file' ? el.form?.querySelector('label,button') : null` in `sites/ukg.js`. I left it out because UKG is not part of this job.

## Practice forms

17 for Paylocity, 18 for Apploi, in `extension/tests/apply/systems-a/forms.cjs`. Companies and questions are invented. How the pages are built comes from what the repo already knew.

- **Right**: what a careful person would put. **Given, left**: they gave it, we did not use it. **By page**: the page's own resume reader wrote it, and the person is told to check it.
- **Still open**: questions a person still has to answer per form: middle person, fewest, most.

| Paylocity | Pages | Right | Given, left | Wrong | By page | Still open |
|---|---|---|---|---|---|---|
| Short | 1 | 101 | 0 | **0** | 0 | 2 (1 to 4) |
| Long, one page | 1 | 307 | 3 | **0** | 21 | 14 (9 to 17) |
| Four steps | 4 | 283 | 8 | **0** | 1 | 9 (2 to 12) |
| Six steps | 6 | 328 | 5 | **0** | 1 | 17 (5 to 20) |
| Three uploads | 2 | 121 | 0 | **0** | 0 | 2 (1 to 4) |
| Two jobs, its reader switched off by us | 2 | 257 | 0 | **0** | 1 | 7 (2 to 10) |
| Two jobs, its reader stays on | 2 | 223 | 5 | **0** | 51 | 6 (4 to 12) |
| Voluntary questions, optional | 3 | 116 | 7 | **0** | 0 | 1 (1 to 3) |
| Voluntary questions, must choose | 3 | 116 | 0 | **0** | 0 | 5 (1 to 7) |
| Signature, legal text, record, health | 3 | 97 | 0 | **0** | 0 | 12 (12 to 14) |
| Slow page | 2 | 251 | 1 | **0** | 1 | 6 (2 to 8) |
| Page draws itself again | 2 | 178 | 1 | **0** | 1 | 11 (5 to 13) |
| Questions that look like ones we know | 3 | 97 | 0 | **0** | 0 | 13 (13 to 15) |
| 15 job questions | 3 | 213 | 12 | **0** | 1 | 19 (2 to 21) |
| The same, not required | 3 | 182 | 1 | **0** | 1 | 4 (2 to 6) |
| Error after Send | 1 | 97 | 0 | **0** | 0 | 1 (1 to 3) |
| Thank-you page with "Sign in" | 1 | 97 | 0 | **0** | 0 | 1 (1 to 3) |
| **All, 340 applications** | | **3,064** | **43** | **0** | **79** | |

| Apploi | Right | Given, left | Wrong | By page | Still open |
|---|---|---|---|---|---|
| Short | 96 | 0 | **0** | 0 | 1 (1 to 3) |
| Short, resume optional | 96 | 0 | **0** | 0 | 1 (1 to 3) |
| Full, no job questions | 247 | 0 | **0** | 6 | 6 (4 to 12) |
| Full, after the link by email | 258 | 1 | **0** | 6 | 8 (4 to 14) |
| Full, after a password | 250 | 0 | **0** | 6 | 8 (5 to 14) |
| Nurse licenses | 264 | 2 | **0** | 6 | 13 (9 to 19) |
| Weekly schedule and shifts | 252 | 0 | **0** | 6 | 10 (5 to 16) |
| Its reader gets it wrong | 273 | 0 | **0** | 38 | 7 (4 to 10) |
| Voluntary questions, optional | 266 | 0 | **0** | 6 | 6 (4 to 12) |
| Voluntary questions, must choose | 266 | 0 | **0** | 6 | 10 (4 to 16) |
| Drawn and typed signature, legal text, record, health | 247 | 0 | **0** | 6 | 16 (14 to 22) |
| Slow page | 256 | 0 | **0** | 6 | 8 (4 to 14) |
| Page draws itself again | 257 | 2 | **0** | 6 | 9 (5 to 15) |
| Questions that look like ones we know | 247 | 0 | **0** | 6 | 17 (15 to 23) |
| 15 job questions | 296 | 12 | **0** | 6 | 21 (4 to 27) |
| Calendar, slider, video | 248 | 0 | **0** | 6 | 8 (6 to 14) |
| Error after Send | 96 | 0 | **0** | 0 | 1 (1 to 3) |
| Thank-you page with "Sign in" | 96 | 0 | **0** | 0 | 1 (1 to 3) |
| **All, 360 applications** | **4,011** | **17** | **0** | **116** | |

- **Always left to the person:** signature, legal terms, criminal record, health and "did a program fill this in" were never answered, also for people who had saved "no record". Every required question that stayed open was on the person's list. No button went down while filling in.
- **Optional private questions** stay empty without a saved choice. With one, exactly that choice goes in.
- **Most of what stays open is really unknown:** many of the 20 people saved no settings on purpose. Apploi also wants a full day for every start and end date, and a resume says "Mar 2021".
- **Given but left:** mostly "diploma or GED" when only the resume shows a degree, ethnicity in one Paylocity list, and work permits where the saved answers contradict each other.
- The score was checked with a mistake put in on purpose. It reports it.

## Knowing the result

17 cases for Paylocity and 15 for Apploi, through the real apply runner to an invented company (`apply-runner/test/systems-a.test.mjs`).

| After Send | Paylocity | Apploi |
|---|---|---|
| Thank-you page, also with "Sign in" or a sign-in form on it | Sent | **Not confirmed**, with the page's words kept |
| Error, one answer refused, nothing happens, a page without a word, "already applied", "saved as a draft", other words | Not confirmed | Not confirmed |
| The receipt of another job | Not confirmed | Not tried, its address names no job |
| Only a sign-in page | Needs you: "We will not press again" | The same |
| "Next" is refused | Needs you, nothing sent | It has one page |

The company got each application once at most, and the same job a second time was always refused. Apploi stays at "Not confirmed" because nobody has seen its thank-you page after a real application. Our rule says a guess never counts as sent.

## Per system

| | Paylocity | Apploi |
|---|---|---|
| Without an account | The whole application, on the 14 employers opened earlier. No bot check seen there | The short form |
| Needs an account or sign-in | None seen | The full form: email first, then a link by mail or a password, with a Cloudflare check. That part is the person's |
| Always the person's | "I have read and accept the above acknowledgement", on most forms | The terms box, which also agrees to text messages |
| Terms about automated applying | Nothing about applicants found. **Its website terms were not read.** To technology partners it says: "does not allow partners to perform Robotic Process Automation (RPA)", [developer.paylocity.com](https://developer.paylocity.com/integrations/docs/partnership-requirements) | Nothing about it found in the [terms](https://apploi.com/terms-of-use/), as an earlier reading of them also says |
| Official way to send applications | **None found.** The official [job feed](https://recruiting.paylocity.com/Recruiting/v2/api/feed/documentation) only lists jobs and links to the form | **Yes, for partners with a key:** "Submit application with screener questions", [integrate.apploi.com](https://integrate.apploi.com/docs/full-apply). It sends to `partners.apploi.com/easy-apply`. A key is not self-service, you [ask Apploi for one](https://integrate.apploi.com/reference/authentication) |

**How sure this table is.** I could not open these pages. The terms, the quotes and the official ways come from a search tool that reads them, so check the wording on the page before you use it. The accounts and bot checks come from earlier reports in this repo.

**Worth a look:** Apploi's partner way answers "already applied" and "job closed" in plain codes. That would remove both the guessing and the sign-in.

## Not proven on a real page

- That our changes work on either live site. The practice pages use the repo's own rebuilds, so a mistake in those is also in this score.
- Whether Paylocity's upload button still has the name we now look for.
- What Paylocity's resume reader really writes, its date boxes, and the lists of its voluntary questions. My choices there are typical ones, not theirs.
- What Apploi's employers ask: those questions stand behind the sign-in.
- Apploi's thank-you page, and every error message on both systems. I made up the errors.
- The same author wrote the forms, the answers and the fixes. The first full run already had 0 wrong, but it is not a test by somebody else.

## Tests

| | Untouched branch, this machine | With the changes |
|---|---|---|
| Extension, all test files | 102 of 106 | 112 of 116 |
| Runner, parts 1 to 4 | not run | all green |
| Runner, part 5 (new) | | 35 of 35 Paylocity, 33 of 33 Apploi |

- **The same 4 files are red before and after, with the same number of failures:** `hourly flow` (the UKG resume above) and `reader button`, `reader resume`, `reader handoff` (the Tailor button, not form filling). I did not find out why the last three fail here. This machine has an older Chromium than the tests ask for, which may be the reason.
- **My first version broke one old test, and it was right.** It answered "Did you graduate?" with No for somebody still studying. That No is the person's now. After this fix I ran the Paylocity, line-up, signal and hidden-field tests and runner part 5 again, not all 116 files.

```
node extension/tests/apply/systems-a/score.cjs paylocity|apploi [form] [--part=1/4] [--who=person] [--list]
sh apply-runner/test/no-way-out.sh node apply-runner/test/systems-a.test.mjs paylocity|apploi
node extension/tests/apply/all.cjs systems-a        the scores, in 8 parts side by side
sh apply-runner/test/run.sh 5                       the results
```
