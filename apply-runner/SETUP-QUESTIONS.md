# The one-time setup questions

One list for the engine and the site: `extension/src-apply/apply/questions-data.js`. It is a plain script without imports. A page loads it with `<script src>` and reads `applyQuestionData`:

- `SETUP`: what to ask, in this order: `{ id, asked, prefill, after }`
- `SETTINGS`: the words and choices for each `id`
- `PER_COMPANY`: asked for each company, never once for all

**The names (`id`) and the choices' keys are settled.** New ones may be added at the end.

## Answers

One object, `facts`, handed over with every job (`POST /api/jobs`, field `facts`): `{ "workUS": "yes", "shifts": ["days", "weekends"], ... }`. A missing key or `"ask"` means: ask me every time. `"decline"` works where the question allows it.

- One choice: the key as text; `start`, `travel` and `lift` as a number (`14`). Several (`many`): a list of keys.
- `pay`: `{ "amount": 22, "unit": "hour" }` or `"unit": "year"`
- `skills`: `[{ "name": "Excel", "years": 4 }]`
- `certs`: `[{ "id": "rn", "state": "TX" }]`, one entry for each state, ids in `CERTS`. **All of them or none:** we answer No for the ones left out.
- `languages`: `[{ "name": "english", "level": "native" }]`, names in `LANGUAGES`
- `leaving`: `[{ "company", "title", "reason" }]`
- `neverApply`: `["Harbor Co"]`
- Overtime and weekends are choices of `shifts`, not questions of their own.

The engine keeps no answers. The site stores them; only the member may read, change and delete them. The runner holds a locked copy with the job and drops it when the job is over.

## The table

**Asked:** required questions about it, per 100 of 255 real US applications (223 employers). Sorted by word patterns, so plus or minus a few.
**Resume:** may the resume suggest the answer? The person confirms it in any case.
**After this one:** applications where every required question is answered / questions still open on average, with everything above it answered too. Measured with the engine as it is, for one invented person without licenses or a skills list, who also said how they found the job and that they never worked there. For a nurse or driver `certs` and `driver` count for more. Before the first question: 0% / 9.2.

| # | Key | Question | Answers | Asked | Resume | After this one |
|---:|---|---|---|---:|---|---|
| 1 | `workUS` | Are you allowed to work in the US now? | `yes` Yes, `no` No | 54 | never | 0% / 8.9 |
| 2 | `sponsor` | Will you need a company to sponsor you, now or later? | `never` No, not now and not later, `later` Not now, but later, `now` Yes, now | 58 | never | 2% / 8.5 |
| 3 | `anyEmployer` | For any employer, or only for your present one? | `any` For any employer, `one` Only for my present employer | 3 | never | 2% / 8.5 |
| 4 | `age` | How old are you? | `under18` Under 18, `18to20` 18 to 20, `21plus` 21 or older | 38 | never | 2% / 8.0 |
| 5 | `pay` | What pay do you want? | an amount, per hour or year | 43 | never | 3% / 7.8 |
| 6 | `shifts` | When can you work? | several of: `days` Days, `evenings` Evenings, `nights` Nights, `weekends` Weekends, `holidays` Holidays, `overtime` Overtime | 25 | never | 4% / 7.7 |
| 7 | `hours` | Full-time or part-time? | `full` Full-time, `part` Part-time, `either` Either | 9 | never | 4% / 7.6 |
| 8 | `start` | How soon can you start? | `0` Right away, `7` In 1 week, `14` In 2 weeks, `30` In 30 days, `60` In 60 days | 14 | never | 4% / 7.5 |
| 9 | `sms` | May a company text you about your application? | `yes` Yes, `no` No | 20 | never | 5% / 7.5 |
| 10 | `transport` | Do you have a reliable way to get to work? | `no` No, `other` Yes, `car` Yes, my own insured car | 9 | never | 5% / 7.4 |
| 11 | `driver` | Do you have a valid driver's license? | `no` No, `yes` Yes, `clean` Yes, with no tickets, accidents or suspensions in the last 5 years | 9 | never | 5% / 7.4 |
| 12 | `relocate` | Would you move for a job, anywhere in the US? | `yes` Yes, `no` No | 9 | never | 5% / 7.4 |
| 13 | `site` | Where will you work? | several of: `onsite` At the workplace, `hybrid` Part at home, part at the workplace, `remote` At home | 15 | never | 5% / 7.3 |
| 14 | `certs` | All your valid work licenses and certificates | a list with states | 19 | may suggest | 5% / 7.3 |
| 15 | `skills` | Your skills, with years for each | a list with years | 26 | may suggest | 5% / 7.3 |
| 16 | `lift` | How much can you lift, in pounds? | `0` I should not lift, `25` 25, `50` 50, `75` 75, `100` 100 | 8 | never | 5% / 7.3 |
| 17 | `stand` | Can you stand and walk for a whole shift? | `yes` Yes, `no` No | 19 | never | 5% / 7.3 |
| 18 | `education` | The highest school or degree you finished | `none` No diploma yet, `highschool` High school or GED, `associate` Associate degree, `bachelor` Bachelor's degree, `master` Master's degree, `doctorate` Doctorate | 11 | may suggest | 5% / 7.3 |
| 19 | `employed` | Do you have a job now? | `yes` Yes, `no` No | 4 | may suggest | 5% / 7.1 |
| 20 | `contactBoss` | May they contact the company you work for now? | `yes` Yes, `no` No | 1 | never | 5% / 7.1 |
| 21 | `leaving` | Why did you leave each job? | one line for each job | 2 | never | 5% / 7.1 |
| 22 | `noncompete` | Are you bound by a non-compete or similar agreement? | `none` No, `has` Yes | 6 | never | 5% / 7.1 |
| 23 | `background` | Is a background check fine with you? | `yes` Yes, `no` No | 19 | never | 5% / 7.1 |
| 24 | `drugtest` | Is a drug test fine with you? | `yes` Yes, `no` No | 11 | never | 5% / 7.1 |
| 25 | `travel` | How much of your time can you travel for work? | `0` None, `10` Up to 10%, `25` Up to 25%, `50` Up to 50%, `75` Up to 75%, `100` All of it | 9 | never | 5% / 7.1 |
| 26 | `languages` | All languages you speak | a list with a level each | 9 | may suggest | 5% / 7.1 |
| 27 | `crime` | Were you ever convicted of a crime, or is a case open against you? | `none` No, never, `has` Yes. I answer each question about it myself | 13 | never | 5% / 7.1 |
| 28 | `status` | Your status in the US | `citizen` US citizen, `resident` Green card holder, `refugee` Refugee or asylee, `other` None of these | 8 | never | 6% / 7.1 |
| 29 | `clearance` | Your active US security clearance | `none` None, and I never had one, `confidential` Confidential, `secret` Secret, `topsecret` Top Secret | 2 | never | 6% / 7.1 |
| 30 | `neverApply` | Companies we never apply to | a list of names | 0 | never | 6% / 7.1 |

`neverApply` is no question on forms. It stops a job before its page is opened. `POST /api/jobs` then lists the job under `refused` with the reason `never-apply`. Part of a name is enough: "Harbor" also stops "Harbor Foods LLC".

`leaving` answers "Reason for leaving" inside the entry of exactly that job, never for the job they still have.

## What "ready" may honestly say

**With every answer given, about 6 of 100 applications have nothing left to ask.** The other 94 have questions about that one company or job, a box only the person may tick, or words we do not know yet. So do not show "ready" as a share of jobs. True and useful: "These answers fill in about 2 of the 9 extra questions on a typical application. You answer the rest on your phone." Name, contact, address, jobs, schools and the resume come on top and are not counted here.

Not to ask once: `heard`, `worked`, `applied`, `relatives`, `referral` (asked in 30, 42, 3, 26 and 26 of 100).

Voluntary questions about gender, race, veteran and disability are on most forms in a part of their own. They have settings too (`gender`, `race`, `veteran`, `disability`, each with "Prefer not to say"), but are left out of `SETUP`: they decide little, and the person may skip them
