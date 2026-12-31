# SmartRecruiters, Workable, Ashby and Dayforce

December 30, 2026. Branch `cloud/systems-c-1230`, from `apply-line-1230`. Invented people and companies only. Nothing was typed into, sent to or opened on a real application page.

**In short: 20 invented people went through 14 practice forms on each system, 1,120 applications from the first page to the thank-you. 0 wrong answers. Every one arrived once, none twice. None of this is proven on a real page: the network of this machine lets no job site through.**

## The result

| | Right | Empty, though known | **Wrong** | Rightly left | Questions left per form | Nothing left to answer |
|---|---|---|---|---|---|---|
| SmartRecruiters | 3,263 | 32 | **0** | 2,872 | 4.4 | 52 of 280 |
| Workable | 2,209 | 32 | **0** | 1,594 | 4.4 | 52 of 280 |
| Ashby | 2,078 | 32 | **0** | 1,636 | 4.4 | 52 of 280 |
| Dayforce | 3,543 | 32 | **0** | 3,397 | 7.3 | 0 of 280 |

- The practice forms are harder than usual on purpose: whole pages of signatures, records and trick questions. So "questions left" says how these forms went, not how a normal job goes.
- **Dayforce always leaves something:** a "Candidate Acknowledgement" stands on every form, and the way to be contacted, the zip code (nobody here had saved one) and the first day of each job are asked too.
- The 32 empty ones are asked instead of answered. 27 are work permit questions: two joined in one ("without a sponsor, now and later?"), or a person whose saved answers don't fit together ("may work now" and "needs a sponsor now"). That is the engine's old, careful rule, and I left it.

### Questions left, per practice form

The first number is SmartRecruiters, Workable and Ashby, the second Dayforce.

| Form | Left | What is in it | How it ends |
|---|---|---|---|
| short | 0 / 1.0 | name, mail, resume | thank-you |
| short-questions | 2.5 / 5.5 | five questions, a date | thank-you, and the page says "Sign in" |
| long-history | 11.0 / 15.2 | jobs, schools, 17 questions, letter | thank-you |
| lists | 3.8 / 6.8 | own drop-downs, several choices, look-alike states | nothing happens |
| voluntary | 0.6 / 3.5 | gender, race, veteran, disability, orientation | thank-you, "Sign in to your candidate account to see ..." |
| signature | 7.0 / 11.1 | terms, arbitration, initials, signature, date | thank-you |
| legal | 4.5 / 7.5 | the same without initials | thank-you |
| private | 8.4 / 11.4 | criminal record, charges, health, medication | "Something went wrong" |
| look-alikes | 9.2 / 12.2 | emergency contact, reference, second phone, questions turned round | thank-you |
| error-after-send | 1.5 / 4.5 | current job, weekends | the page wants a correction |
| slow | 0.8 / 4.9 | everything late, history | thank-you, "Sign in" |
| all-optional | 1.0 / 2.0 | nearly nothing is required, extra files | a bot check after Send |
| dates | 5.7 / 8.7 | start, birth, license, pay, texts | "Session expired, sign in again" |
| asked-twice | 5.2 / 8.2, SmartRecruiters 6.2 | the page's own reader writes a wrong name or job over ours | "saved as a draft" |

SmartRecruiters has two pages and Dayforce up to five. **Workable and Ashby have one page in reality, so their forms have parts, not steps.** Dayforce has no file question, so "extra files" is missing there.

## What always stays with the person

Checked on every form, also for people who saved an answer: signature, initials, "I certify", terms, arbitration, criminal record, health, medication, vaccination, accommodation, birth date, Social Security number, reasons in own words. Gender, race, veteran and disability are filled only with a saved choice. Nobody here had saved an orientation, so it stayed empty.

One thing for you to decide: **"Are you able to lift 50 pounds?" is answered from the person's saved setting.** I read that as ability, not health. If you see it as health, it has to come off the settings.

## Do we know if it was sent?

| The page after Send | We say |
|---|---|
| A clear thank-you, also beside "Sign in" | SmartRecruiters, Workable, Ashby: recognised. **The job still says "Not confirmed, it looks sent"**, because nobody has seen their real page. Dayforce: "Not confirmed" |
| Nothing, a draft, an expired session | "Not confirmed" (Dayforce asks the person when a password box shows) |
| An error or a bot check | "Needs you" |

- Never twice: the same job a second time was refused in every case that had been sent. Checked with the real server runner, its card and one Send by the person.
- A job says "Sent" on these four only after you look at one real thank-you page each and set `receipt: 'seen'` in the system's file. For Dayforce its words have to be written down first. Its guide says the applicant is shown a reference number.

## What I found and fixed

1. **Dayforce: saved Yes/No answers from the settings never went in.** Its file compared with an empty text. Work permit and sponsor were asked every time.
2. **Dayforce: an error after Send was not noticed**, the job only said "Not confirmed". Now the page's own error is read.
3. **Ashby: the state stayed empty** where the list has a search box: we typed "GA", and "Georgia" does not contain it. The same is safer now on SmartRecruiters.
4. **A thank-you beside "Sign in to your account to see all applications" was not recognised** (all systems). "Sign in to your account to finish" still counts as not sent.
5. **A "Next" that already sends said "Sent" even where nobody has seen the real thank-you** (all systems). Now "Not confirmed", and never opened again.
6. **"Are you bound by a non-compete agreement?" was taken for an agreement**, and "Preferred Contact Method" for a consent (all systems). Both are plain questions now. "I agree to ..." still stops.
7. "Which city do you live in?" and the choice "High School or GED" are understood.

4 to 7 touch files all systems share: `fill.js`, `proof.js`, `rules.js`.

## Per system

**Where the quotes come from:** the documents could not be opened here. Every quote below is the wording a web search showed on December 30, not the page itself. Please open the address before you rely on one. No legal conclusions, and nobody was contacted.

### SmartRecruiters

- **Without an account:** the whole application, by our notes. A bot check (DataDome) stands in front of the form, that is the person's.
- **Needs an account:** nothing we know of.
- **Automated applying:** the [candidate terms](https://www.smartrecruiters.com/legal/terms-of-use/) were found to forbid automatic access to other users' data. Nothing on filling in your own application.
- **Official way:** [Application API](https://developers.smartrecruiters.com/docs/application-api), for those who want to "integrate the SmartRecruiters application process into their own career site or job board".
  - Who: partners. The [key](https://developers.smartrecruiters.com/docs/partner-api-key) comes "by signing up in the Partner Portal"; their team reviews what you ask for.
  - From the company: I found no key it has to give. Whether it must switch a partner on is not clear.
  - It wants the company's privacy text shown and required questions answered.
  - Cost: no fee published for the API. [Marketplace entries](https://marketplace.smartrecruiters.com/t/integration-costs/no-extra-cost) say "No Extra Cost".

### Workable

- **Without an account:** the whole application. A Cloudflare check can come at Send.
- **Needs an account:** nothing.
- **Automated applying:** they have a page on it, [Managing AI-assisted and automated job applications](https://help.workable.com/hc/en-us/articles/35293126257815-Managing-AI-assisted-and-automated-job-applications): "Workable detects AI-assisted applications by analyzing application metadata". Employers can filter them out. Bot spam is blocked separately. In the job seeker terms I found no rule on it.
- **Official way:** [Create a candidate](https://workable.readme.io/reference/job-candidates-create), at one job.
  - Who: whoever holds the employer's token with the right `w_candidates`.
  - From the company: that token. Only its Super Admin can make one, unless they give the right to others.
  - Cost: none published. A [help page on the API](https://help.workable.com/hc/en-us/articles/115012771647-Using-the-Workable-API-to-create-a-careers-page) is marked for all plans.

### Ashby

- **Without an account:** the whole application. A hidden check scores it at Send and can refuse it.
- **Needs an account:** nothing.
- **Automated applying:** [Spam protection](https://docs.ashbyhq.com/job-board-application-spam-protection) tries to tell a person from a bot; employers choose how strict. The [terms](https://www.ashbyhq.com/resources/terms) are for employers; I found nothing in them on applicants.
- **Official way:** [applicationForm.submit](https://developers.ashbyhq.com/reference/applicationformsubmit). Ashby itself points job boards there.
  - Who: whoever holds the employer's key; it "requires the candidatesWrite permission".
  - From the company: that key.
  - The answer says if a send was blocked, so here one would know the result.
  - Cost: none found.

### Dayforce

- **Without an account:** the whole application, if the employer leaves the setting on. The [guide](https://help.dayforce.com/r/documents/Recruiting-Guide/Configure-Enable-Application-without-an-Account): "This client property is enabled by default."
  - Even then the applicant has to agree to the privacy statement (if there is one), choose on text messages, agree to the acknowledgement, and pass "a CAPTCHA when applicable".
- **Needs an account:** saved profile, drafts, following the application, and all of it where the employer turned the setting off.
- **Automated applying:** nothing found on applying. The [website terms](https://www.dayforce.com/terms) speak against "manual or automatic devices" that fetch site material around the normal way.
- **Official way:** [POST Candidate Sourcing](https://help.dayforce.com/r/documents/Dayforce-RESTful-Web-Services-Developer-Guide/RESTful-POST-Candidate-Sourcing), for outside job boards.
  - Who: a job board the employer lets in.
  - From the company: a user with password for that board, a role with the right to it, and a setting switched on. The screening questions can be read and answered.
  - Cost: none found.

**What it means for us:** three of the four need something from every single employer. Only SmartRecruiters seems to have one door for a partner. That is the one worth a question from you.

## Not proven

- **No real page.** This machine may not open job sites, so I opened none, not even to look. The controls come from the earlier work: Ashby from 40 live pages, SmartRecruiters and Workable from saved markup, **Dayforce from notes alone.**
- The small forms for jobs and schools on SmartRecruiters and Workable, and Dayforce's own thank-you and error look, are guesses.
- The keys and the forms are by the same author as the fixes. I corrected my own key twice after the first run: "What date can you start?" (a saved "in 2 weeks" is no date, so it is the person's), and two turned-round questions the engine was right to answer.
- On SmartRecruiters the page's own resume reader writes jobs by itself. We leave those and tell the person to check. On real forms that can happen every time, which is one more question than in the table.
- On Dayforce the person has to press "Add" for each job and school. We fill in the row, except its first day.
- Bot checks: whether a real send gets through is unknown. In `switches.json` of the server all four stay on "Chrome only".

## Tests

| | Before my changes | After |
|---|---|---|
| Extension | 105 of 106 test files | 115 of 116, ten of them new |
| Server runner | not run | all green, 155 new checks for these four systems |

**The one that fails is `hourly flow`, before and after, in the same place:** on UKG's practice page the resume does not show as attached after the sign-in. I did not find out why. UKG is none of these four systems, so I left it.

This machine has an older Chromium (159) than the tests ask for (161), because the download is blocked here.


```
node extension/tests/apply/systems-c/score.cjs dayforce            20 people, 14 forms, 2 to 7 minutes
node extension/tests/apply/systems-c/score.cjs ashby short --break has to fail: names in the wrong boxes
node extension/tests/apply/systems-c/signs.test.cjs                what counts as a thank-you
sh apply-runner/test/run.sh 5                                      through the server runner
```
