# Small business systems: CareerPlug, Paylocity, JazzHR, Hireology (and Paycom, not built)

Branch `cloud/apply-small-business-1230`, from `apply-proof-1230` at 903a8e2. Read on December 30, 2026.

**In short.** Four adapters fill in forms rebuilt from 74 real job pages with zero wrong answers. None of the four asks for an account before Submit. But two of them can't be hands-free: **CareerPlug and JazzHR put Google's reCAPTCHA on every form we opened.** Hireology is the best first candidate, Paylocity second. Nothing was sent, and on three of the four systems nobody has yet seen the page that comes after a send.

| | Account before Submit | Bot check | Hands-free candidate? |
|---|---|---|---|
| CareerPlug | No, 18 of 18 employers | **Yes, 18 of 18.** reCAPTCHA sits on the Submit button. It may let a person through without showing anything | No |
| Paylocity | No, 14 of 14 employers (25 jobs) | None in the pages or their code | Later. Every form asks at least one thing only the person can say: may we text you |
| JazzHR | No, 15 of 15 employers | **Yes, 15 of 15.** A "Human Check" box above Submit | No |
| Hireology | No, 16 of 16 employers | None seen | **First.** On 9 of 16 forms we could answer everything required. See the text message box below |
| Paycom | Seems to be yes | Not looked at | Not built |

## Scores

Three invented people fill in every form. Each cell counts answers over all three.

- **by page**: the page had put that value there itself, and the person is told to look at it.
- **not told**: a required question is still open and is missing from the person's list.
- **stopped**: the form was never found.

With the shared engine as it is now:

| | Forms | Right | Empty | **Wrong** | By page | Not told | Stopped | Sent |
|---|---|---|---|---|---|---|---|---|
| CareerPlug, built against | 9 | 216 | 2 | **0** | 0 | 0 | 0 | 0 |
| CareerPlug, held back | 9 | 217 | 1 | **0** | 0 | 0 | 0 | 0 |
| Paylocity, built against | 45 pages | 377 | 46 | **0** | 27 | **108** | 0 | 0 |
| Paylocity, held back | 50 pages | 417 | 58 | **0** | 33 | **192** | 0 | 0 |
| JazzHR, built against | 8 | 156 | 8 | **0** | 3 | 0 | 0 | 0 |
| JazzHR, held back | 7 | 133 | 0 | **0** | 0 | 0 | 0 | 0 |
| Hireology, built against | 8 | 177 | 35 | **0** | 50 | 0 | 0 | 0 |
| Hireology, held back | 8 | 192 | 22 | **0** | 48 | 0 | 0 | 0 |

With the engine changes proposed below: Paylocity 405 and 453 right, 18 and 22 empty, **0 not told**. Hireology 198 and 192 right, 16 and 22 empty. Still 0 wrong. CareerPlug and JazzHR stay the same.

The held-back numbers are from the first run on that half, before any fix. After it, two adapters changed for reasons that did not come from that half. The numbers are the same after the changes.

**On saved copies of the real pages, offline.** This is stronger evidence than our own rebuilds. Nothing could reach an employer.

| | Real pages x people | Right | Empty | **Wrong** |
|---|---|---|---|---|
| CareerPlug, their HTML without scripts | 18 x 3 | 433 | 3 | **0** |
| JazzHR, their HTML without scripts | 15 x 3 | 289 | 8 | **0** |
| Paylocity, first page, **with its own page code running** | 25 x 3 | 659 | 68 | **0** |

The copies are not in this public repository. Hireology was not tested this way.

**Bad days** (`--hostile`): slow page, form built again with and without its values, a box emptied at once or later, 16 trick questions per form, a resume reader that writes another job. The trick questions include an emergency contact's phone, "Have you never been convicted", "any reason you could NOT work legally" and "type your full name as your signature". Nothing wrong was ever typed in. Two things go badly with today's engine, and the proposed changes fix both:

- Hireology builds its form again and loses everything: the state it picks by itself (the job's) stays, and the person isn't told. 6 times.
- A phone number the page empties two seconds later is still listed as filled in. 6 times on CareerPlug, 6 on JazzHR, 4 on Paylocity.

**Signals** (`signals.test.cjs`): 51 of 51. Job links, form found, submit and next told apart, thank-you page, sign-in, bot check, closed job, "please fix".

**Existing tests**: Greenhouse 525 of 525, Lever 535 of 535, apply flow 37 of 37, trim 64, resume 39, handoff 47, boards 245, button 58. No failures. The first three also pass with the proposed engine changes.

### How far to trust this

- I wrote the answer key by hand from the questions and committed it before any adapter existed (abec206). I also wrote the adapters, so it isn't the outsider ADAPTERS.md asks for.
- One key entry was corrected after the first run: "College - Master of Business Administration" had been counted wrong for the person with an MBA. It is right.
- Some of the bad-day cases use held-back forms (one or two per system), and I ran them before the held-back run. One small change came after them: waiting for Hireology's list of years, a gap the build-against half had already shown.
- The Paylocity rebuilds cover every page of the form. The run on its real code covers only the first page.

## What each system does

**CareerPlug.** One page of plain HTML at `/jobs/<id>/apps/new`. Fields, state list, resume and cover letter upload, recent job title and employer, then the employer's own questions as lists, text boxes and day or shift ticks. No repeated work history. After sending, some employers ask for [one more form](https://support.careerplug.com/for-applicants-application-forms), so `received()` does not count that as finished. The company also runs other addresses (apscareerportal.com, careinhomesjobs.com, r365hire.com, otrecruit.com). They are not covered.

**Paylocity.** One to six pages: details with work and school history, questions, references, private questions, sign-off. Things worth knowing:

- Next and Submit have the same id, `btn-submit`. Only `data-automation-id` tells them apart.
- Its resume reader is on from the start. In its real code, a job without dates gets **this month** as its start and end. The adapter takes the tick out before the file goes up.
- The email address goes to Paylocity's own check as soon as the box is left, and the resume goes up as soon as it is attached. Both happen before Submit. Next also sends the page to be checked.
- Work and school entries beyond the required first one need a press on "Add Work History". Our code may not press buttons, so those stay with the person. If entries are there, they are filled in, and one that already holds another job is left alone.

**JazzHR.** One page of plain HTML under the job text. The box with the attached file starts out hidden, so the adapter shows it. Submit is a link, not a button. One employer's page starts with "0" picked for "In how many different schools have you been employed?"; the person is told to check it.

**Hireology.** One React page under the job text. **The box "I would like to communicate with the hiring team via text message" is ticked before anyone touches it**, on every form. We leave it and put it on the person's list. Hands-free sending needs their saved answer to that question first. The page also picks the job's state as the person's state; the adapter corrects it.

**Never answered, on all four:** day and shift choices, availability, text message consent, work permit, disability, veteran, race, gender, criminal record, pay, signature, "I certify". The engine has no way yet to take in the person's own saved answers.

## Accounts, with sources

- Every form came back complete with its Submit button to a plain request without a sign-in. The addresses are in the last table.
- CareerPlug itself advises employers: ["You shouldn't make applicants create an account"](https://careerplug.com/?p=8767) (quoted from a search result).
- [atsfill](https://github.com/shbernal/atsfill) (MIT, commit ef176ce) found the same for Paylocity, JazzHR and Hireology in October and November 2026. We used its notes, not its code.
- What a system asks for after Submit is unknown, because we never pressed it.

## What the terms say about automated applying

| | |
|---|---|
| CareerPlug | Nothing about it in the [User Terms](https://www.careerplug.com/user-terms-of-service/). |
| Paylocity | No terms for applicants found. The [terms page](https://www.paylocity.com/terms-of-use/) needs JavaScript and gave us no text, so this one is **open**. |
| JazzHR | The [terms](https://www.jazzhr.com/terms-of-service) are for employers and don't mention it. |
| Hireology | Nothing about it in the [terms](https://www.hireology.com/terms). |
| Paycom | The [terms](https://www.paycom.com/terms-of-use/) prohibit "any automated system or software to extract or scrape data" without written permission. |

Silence is not permission. All four adapters have `autopilot: false`, and nothing in them can send. `submit()` only points at the button.

## Paycom

Not built. Its terms prohibit automated reading, its robots.txt closes everything except the job lists, and its sitemap answered with an outage page. We opened one job page as plain HTML and stopped. That page's code mentions a login and password, and in search results employers' own Paycom pages tell applicants to create an account. So it looks like a poor first candidate, but that is not proven.

## What only a real application can show

1. The page after Submit on CareerPlug, JazzHR and Hireology. `received()` there is a **guess**: form gone and clear thank-you words. Paylocity's is seen: `/Jobs/Success/<id>`, "Your application has been received! Thank you for applying." That page opens for anyone who types its address, so it only counts in the tab where the person just sent the form.
2. Whether CareerPlug's reCAPTCHA shows a puzzle, and how often.
3. Paylocity's real resume reader. We wrote its reply ourselves, following the page's code. Also its street address suggestions.
4. Hireology's list of years was empty on several pages when we looked. We don't know when it fills up.
5. Whether a check appears for a person who applies to many jobs in a row.

## Changes needed in the shared engine

Nothing shared was changed here. Items 1 to 6 are ready in `engine-proposed.patch`. Try them with `--engine=proposed`.

1. **Lists without an input** (`site.controls`). Paylocity's lists are plain boxes, so the engine doesn't see them. The panel can now say "Every required question has an answer" while the text message, work permit and "worked here before" questions are open: 300 times in this test. **Don't switch Paylocity on without this one.**
2. **The heading above the fields** (`site.heading`). Hireology's says "Apply for Studio Manager", and "manager" makes the engine leave out the whole form. The same goes for "Medical Assistant" and "Bank Teller".
3. **MM/YYYY dates** for work history (`jobStart`, `jobEnd`). Also tested on Paylocity's real code.
4. **Questions that appear after an answer**, such as Hireology's school fields.
5. **A form that is built again**: find our boxes again, fill them once, and give a lost file back to the person.
6. **One more check before the page is left** (`report.again()`). The panel or Autopilot has to call it.
7. `panel.js`: use `site.submit(form)` to notice a send. Now it looks for `#btn-submit`, which is also Paylocity's Next, so it would ask "Did you send it?" on every page. JazzHR's Submit is a link, and it misses that.
8. `worker.js`: some CareerPlug job links move to the employer's own address. The worker compares the full host and then gives the page nothing.
9. A gated way to press "Add Work History", and a `beforeAttach` moment. Paylocity's reader is now switched off while the engine asks for the upload's question, which works but is not the place for it.
10. The person's saved answers, matched to the exact question, for availability, shifts and text messages.
11. JazzHR gives each tick of one question its own name, so the panel lists the question once per tick. A `site.group(el)` would fix that.

## Run it

Needs `playwright`, `esbuild`, `react@18` and `react-dom@18`; `NODE_PATH` may point at them.

```
node extension/tests/apply/small-business/score.cjs paylocity first          # or careerplug, jazzhr, hireology; second; one form's name
node extension/tests/apply/small-business/score.cjs paylocity --hostile --engine=proposed
node extension/tests/apply/small-business/signals.test.cjs
```

`../score.cjs` also runs CareerPlug and JazzHR. For the other two it lacks the key kinds for repeated jobs and schools (`people.cjs` here).

`--hostile` on Hireology fails on purpose with today's engine: those are the 6 cases above.

## Where each shape comes from

Questions, options, required marks and field ids are from the public pages below. Company names in the questions became "Harbor Co", and the addresses in `shapes.json` are invented. Guessed in the rebuilds:

- **CareerPlug, JazzHR:** how the page behaves (folding, redraws). The markup follows theirs.
- **Paylocity:** the choices in some lists we never pick from. For pages after the first, we made questions optional on an offline copy to get there, and took the required marks from the page's own settings. The four `paylocity-two-*` shapes repeat the first work and school entry; the real page builds the same block after "Add Work History".
- **Hireology:** when the school fields appear. The fields themselves are from its public form definition.

| Shapes | Public page |
|---|---|
| careerplug-01 | app.careerplug.com/jobs/1639495/apps/new |
| careerplug-02 | app.careerplug.com/jobs/2533825/apps/new |
| careerplug-03 | servpro-careers.careerplug.com/jobs/3378135/apps/new |
| careerplug-04 | lcs-heating-and-cooling-llc.careerplug.com/jobs/1888506/apps/new |
| careerplug-05 | window-hero-careers.careerplug.com/jobs/2765990/apps/new |
| careerplug-06 | rainbow-international-restoration-of-dickinson.careerplug.com/jobs/966138/apps/new |
| careerplug-07 | b-b-tire-pros-auto-care.careerplug.com/jobs/2460060/apps/new |
| careerplug-08 | proliftcareers.careerplug.com/jobs/1959865/apps/new |
| careerplug-09 | barry-s-one-hour-cleaners-inc.careerplug.com/jobs/3734294/apps/new |
| careerplug-10 | firehouse-subs-virginia-beach-hampton.careerplug.com/jobs/2483151/apps/new |
| careerplug-11 | gentle-home-care-of-central-florida.careerplug.com/jobs/2675487/apps/new |
| careerplug-12 | lees-apppliance.careerplug.com/jobs/1654140/apps/new |
| careerplug-13 | p-terry-s-burger-stand.careerplug.com/jobs/3732484/apps/new |
| careerplug-14 | pf-austin-dfw-tulsa-nwa.careerplug.com/jobs/889776/apps/new |
| careerplug-15 | right-at-home-spokane.careerplug.com/jobs/3725123/apps/new |
| careerplug-16 | seattle-bellevue.careerplug.com/jobs/3705397/apps/new |
| careerplug-17 | touching-hearts-upstate-ny.careerplug.com/jobs/3570679/apps/new |
| careerplug-18 | hardy-industries-1.careerplug.com/jobs/3023452/apps/new |
| jazzhr-01 | synergypreserve.applytojob.com/apply/iIREAsCpwk/Lighting-Sign-Service-Technician |
| jazzhr-02 | capitalcityclub.applytojob.com/apply/XlCq21RBka/Shuttle-Driver |
| jazzhr-03 | petbutler.applytojob.com/apply/f035Hwq5MO/Pet-Waste-Technician |
| jazzhr-04 | mccabeweisbergconwayllc.applytojob.com/apply/4ASV6TNZZ1/Legal-Assistant |
| jazzhr-05 | tennysoncenterforchildrenatcoloradochristianhome.applytojob.com/apply/11mx8uzyf4/Substitute-Teacher |
| jazzhr-06 | optimustechnologies.applytojob.com/apply/jgGFP0V5ZW/Field-Service-Technician |
| jazzhr-07 | enkoeducation.applytojob.com/apply/4ohF4fowEz/Bilingual-Teachers-Mathematics-And-Physics-Chemistry |
| jazzhr-08 | scstrategiesinc.applytojob.com/apply/bUyv6KEWhp/FedEx-Delivery-Driver |
| jazzhr-09 | xtrahandy.applytojob.com/apply/7E5bheOaTN/Maintenance-Technician |
| jazzhr-10 | leap.applytojob.com/apply/JZbZeAvUpa/PT-Sales-Associate-EVERY-OTHER-THURSDAY |
| jazzhr-11 | neolytix.applytojob.com/apply/ffrO48RROY/HRAdmin-Associate |
| jazzhr-12 | allfamilycarepc.applytojob.com/apply/tKmPpc1niN/Nurse-Practitioner |
| jazzhr-13 | trubluehomeserviceally.applytojob.com/apply/CqeI80WH7L/Lead-Home-Service-Technician-Handyman |
| jazzhr-14 | environmentcontrolofbeachwoodinc.applytojob.com/apply/t3jypmicTS/Evening-Cleaning |
| jazzhr-15 | valnetconcept.applytojob.com/apply/ead7CDXhZc/Portfolio-Associate |
| paylocity-01 | recruiting.paylocity.com/Recruiting/Jobs/Apply/2417130 |
| paylocity-02 | recruiting.paylocity.com/Recruiting/Jobs/Apply/3166111 |
| paylocity-03 | recruiting.paylocity.com/Recruiting/Jobs/Apply/3849172 |
| paylocity-04 | recruiting.paylocity.com/Recruiting/Jobs/Apply/3864412 |
| paylocity-05 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4078890 |
| paylocity-06 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4151852 |
| paylocity-07 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4199720 |
| paylocity-08 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4236073 |
| paylocity-09 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4533427 |
| paylocity-10 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4545211 |
| paylocity-11 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4571267 |
| paylocity-12 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4593044 |
| paylocity-13 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4598925 |
| paylocity-14 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4598931 |
| paylocity-15 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4629057 |
| paylocity-16 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4636189 |
| paylocity-17 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4636989 |
| paylocity-18 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4648741 |
| paylocity-19 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4705537 |
| paylocity-20 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4706292 |
| paylocity-21 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4707701 |
| paylocity-22 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4711641 |
| paylocity-23 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4714601 |
| paylocity-24 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4723354 |
| paylocity-25 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4752869 |
| paylocity-two-1 | recruiting.paylocity.com/Recruiting/Jobs/Apply/2417130 (second entry added on an offline copy) |
| paylocity-two-2 | recruiting.paylocity.com/Recruiting/Jobs/Apply/3166111 (second entry added on an offline copy) |
| paylocity-two-3 | recruiting.paylocity.com/Recruiting/Jobs/Apply/3864412 (second entry added on an offline copy) |
| paylocity-two-4 | recruiting.paylocity.com/Recruiting/Jobs/Apply/4151852 (second entry added on an offline copy) |
| hireology-01 | careers.hireology.com/americashomehealth-pittsburgh/2878475/description |
| hireology-02 | careers.hireology.com/artisseniorlivingofbrick/2889058/description |
| hireology-03 | careers.hireology.com/baymontinnsuitesfremont/2866360/description |
| hireology-04 | careers.hireology.com/beem-northrichardson/2802921/description |
| hireology-05 | careers.hireology.com/brandthamptoninn&suitesprovidence%2Fsmithfield/2936100/description |
| hireology-06 | careers.hireology.com/buickgmcofbrandywine/2937766/description |
| hireology-07 | careers.hireology.com/edmorsedelraytoyota/2949425/description |
| hireology-08 | careers.hireology.com/headlinermusicacademy-rocklin/2848153/description |
| hireology-09 | careers.hireology.com/jenkinsford,llc/2896868/description |
| hireology-10 | careers.hireology.com/jenkinssubaruofocala/2779296/description |
| hireology-11 | careers.hireology.com/klineford/2949123/description |
| hireology-12 | careers.hireology.com/northshoremazda/2849964/description |
| hireology-13 | careers.hireology.com/pilatesaddiction-dallaswhiterock/2956411/description |
| hireology-14 | careers.hireology.com/preferredcareathomeofdesmoines,ankeny,andurbandale/2921248/description |
| hireology-15 | careers.hireology.com/seminoleford/2683539/description |
| hireology-16 | careers.hireology.com/thetennesseanhotel/2932516/description |
