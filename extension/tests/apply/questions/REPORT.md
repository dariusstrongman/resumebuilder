# Answering application questions: what was built and how well it works

Branch `cloud/apply-questions-1230`, from `origin/apply-proof-1230`. Nothing here calls a server, and no real form was typed into or sent.

| File | What |
|---|---|
| `src-apply/apply/questions.js` | the matcher: one plain script, `applyQuestions` |
| `src-apply/apply/questions-data.js` | the saved answers, the per-company answers, license names, Spanish wordings |
| `tests/apply/questions/*.json` | 3,332 real wordings with links and labels, and 260 trick questions |
| `tests/apply/questions/LABELS.md` | the labelling rules and the three invented people |
| `score.cjs`, `rules.test.cjs`, `coverage.cjs` | the score, the promises, the coverage |

One line was added to `build.py`, because the build refuses any file it does not know.

## Short version

- **The first run on the untouched part had 8 wrong out of 440 filled in, and 3 of those were on sponsorship.** So the zero-wrong rule was missed on that run. After fixing the causes it is 537 right, 695 empty, 0 wrong, but that part is no longer unseen.
- Because of that, three more unseen batches were labelled and run. They had 3, 4 and 0 wrong. The first two again had a wrong sponsorship answer. Only the last one was clean, and it is small (51 answers filled in, of which 15 were on the five zero-wrong topics).
- **Read this as: very few wrong, not proven zero.** I would keep sponsorship and work permit on "show me before sending" until a larger unseen batch comes back clean.
- It leaves a lot. On the untouched part it now fills 44% of what the saved answers could settle. The rest goes to the person.

## 1. The question set

Collected from the Greenhouse public job API, which lists each posting's questions ([documentation](https://developers.greenhouse.io/job-board.html)), plus five public form templates, one state sample form and the test pages of `atsfill` (MIT). The links are in the data.

| Part | Different questions | Use |
|---|---:|---|
| `work.json` | 1,505 | rules were written on this |
| `held.json` | 1,004 | the 40%, first run after the matcher was committed (`2673ab2`) |
| `fresh.json` | 523 | unseen, run on `74f4fe9` |
| `last.json` | 153 | unseen, almost only the zero-wrong topics, run on `9e3bb05` |
| `third.json` | 147 | unseen, run on `2798e27` |
| `nasty.json` | 260 | written to trick it, 53 of them Spanish or mixed |

By job: office 1,571, warehouse and field 676, tech 477, nursing and care 375, retail 233, at about 260 employers. Company names in the questions are replaced by "Harbor Co"; the links still name the employer.

How it was kept fair: the split was made and committed before the first rule (`ceb0f1a`), and near-identical wordings always stay in the same part. Separate agents that never saw the matcher wrote the labels and the trick set. Questions I had already seen while collecting went into the working part.

Limits of the set:
- It is almost all Greenhouse. Workday, iCIMS and the big warehouse and retail chains have their own wordings, and those are not in here.
- Employers there rarely ask about crime (13 wordings) or drug tests (8). The trick set adds more, but both are thinly tested.
- The labels were written by AI agents and not checked by a person.

## 2. The saved answers

34 standing answers, in `SETTINGS`. Each can be "ask me every time", and that is also what an empty one means. "Prefer not to say" is there for the seven questions where forms offer it: gender, race, veteran, disability, orientation, transgender, pronouns. It only picks the form's own decline option; without one, the question is left.

5 more are asked per company, in `PER_COMPANY`: where you found this job, worked there before, applied before, relatives there, referred. A standing answer to those would be wrong at some company.

`crime: has` is never used to fill in anything. It means "I answer each of those myself".

| Answers | Filled in, by how often questions stand on forms | Could be, by the labels | Filled in, each wording once | Could be, each wording once |
|---|---:|---:|---:|---:|
| first 10 | 45% | 50% | 16% | 21% |
| first 20 | 52% | 61% | 23% | 34% |
| all 39 (34 + 5) | 53% | 68% | 28% | 53% |

Measured on `work` and `held`, by the best order for each. Best order: `gender`, `race`, `veteran`, `sponsor`, `heard`, `workUS`, `worked`, `pay`, `disability`, `age`, `orientation`, `site`, `pronouns`, `trans`, `relatives`, `noncompete`, `start`, `sms`, `clearance`, `relocate`, then the rest.

That order favors office and tech jobs. For warehouse, shop and nursing jobs, ask these in the first ten: criminal record, background check, drug test, driver's license, transport, lifting, shifts, hours, licenses.

## 3. How the matcher decides

A question is answered only if all of this holds:
1. a rule knows its core, such as "require ... sponsorship";
2. **every other word is one that rule expects.** "Except", "in Canada", "as a client" or any new word means: leave it;
3. only one topic fits, and it is one question, not two;
4. the answer fits exactly one of the form's options. "Yes, but ..." or two kinds of yes means: leave it;
5. for permit, sponsorship, citizenship, age, crime, licenses and driving, the sentence must also start in a known way, and every word in every option must be known.

Direction: "Will you need sponsorship" and "Can you work without sponsorship" are two different rules with opposite answers. Conditions: a job outside the US, a named state, a number of years, "now" against "later" and "for any employer" are each read, or the question is left. About 0.1 ms per question.

### Second reader (designed, not built, never called)

For questions the rules leave, one request per application through our own server. It gets only the question texts and options, never the saved answers, resume or name.

```json
{"questions":[{"n":1,"ask":"...","options":["Yes","No"]}]}
-> {"1":{"topic":"sponsor","same":true},"2":{"topic":"unknown"}}
```

- `topic` must be one from our list or `unknown`; `same` says if Yes means what our setting's Yes means. Any other reply is dropped.
- It never fills in a field. The panel then shows "Your saved answer may fit: No. Use it?" and the person clicks.
- Never offered for signature, consent, crime, or a job outside the US.

Cost: **about $0.0002 per application**. That is my estimate of 6 questions left over (measured on 2,810 forms), roughly 1,300 tokens in and 120 out, at Claude Haiku 5.5's $0.10 and $0.50 per million tokens ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing), read December 30, 2026).

## 4. Proof

Each question is asked for three invented people, so 1,004 questions are 3,012 answers. WRONG also counts an answer where the label says "leave it".

### Every first run on questions it had never seen

| Batch | Right | Left empty, answer was known | Rightly left | WRONG | Wrong on the five topics |
|---|---:|---:|---:|---:|---:|
| `held` (the 40%) | 432 | 799 | 1,773 | **8** | 3 (sponsorship) |
| `fresh` | 305 | 403 | 858 | **3** | 1 (sponsorship) |
| `last` | 82 | 131 | 242 | **4** | 4 (sponsorship 3, permit 1) |
| `third` | 51 | 135 | 255 | **0** | 0 |
| `nasty` | 97 | 428 | 253 | **2** | 0 |

### The untouched part, per topic

| Topic | Right | Left empty, answer was known | Rightly left | WRONG | Now: right / empty / wrong |
|---|---:|---:|---:|---:|---|
| licence | 27 | 101 | 31 | 0 | 33 / 95 / 0 |
| commute | 30 | 66 | 95 | 1 | 42 / 54 / 0 |
| worked | 31 | 52 | 73 | 0 | 37 / 46 / 0 |
| shift | 13 | 56 | 24 | 0 | 19 / 50 / 0 |
| place | 9 | 53 | 28 | 0 | 9 / 53 / 0 |
| sponsor | 35 | 20 | 65 | 3 | 41 / 14 / 0 |
| language | 15 | 38 | 1 | 0 | 15 / 38 / 0 |
| relocate | 4 | 45 | 35 | 0 | 4 / 45 / 0 |
| race | 31 | 12 | 14 | 0 | 39 / 4 / 0 |
| education | 9 | 30 | 78 | 0 | 9 / 30 / 0 |
| orientation | 27 | 12 | 0 | 0 | 30 / 9 / 0 |
| pay | 19 | 19 | 121 | 0 | 26 / 12 / 0 |
| permit | 26 | 12 | 76 | 0 | 26 / 12 / 0 |
| disability | 18 | 19 | 2 | 0 | 30 / 7 / 0 |
| gender | 27 | 9 | 0 | 0 | 33 / 3 / 0 |
| referral | 6 | 26 | 16 | 0 | 6 / 26 / 0 |
| drive | 9 | 22 | 17 | 0 | 15 / 16 / 0 |
| age | 22 | 6 | 2 | 0 | 25 / 3 / 0 |
| start | 10 | 16 | 13 | 0 | 16 / 10 / 0 |
| hours | 0 | 26 | 19 | 0 | 0 / 26 / 0 |
| citizen | 6 | 16 | 35 | 0 | 6 / 16 / 0 |
| noncompete | 3 | 19 | 10 | 1 | 9 / 14 / 0 |
| hear | 10 | 12 | 13 | 1 | 13 / 9 / 0 |
| pronouns | 11 | 10 | 9 | 0 | 15 / 6 / 0 |
| background | 6 | 12 | 9 | 0 | 6 / 12 / 0 |
| sms | 6 | 11 | 10 | 0 | 6 / 11 / 0 |
| travel | 0 | 16 | 11 | 0 | 0 / 16 / 0 |
| relatives | 8 | 5 | 20 | 0 | 10 / 3 / 0 |
| transport | 0 | 10 | 8 | 0 | 0 / 10 / 0 |
| drugtest | 0 | 10 | 2 | 0 | 3 / 7 / 0 |
| veteran | 5 | 4 | 0 | 0 | 5 / 4 / 0 |
| trans | 3 | 6 | 0 | 0 | 3 / 6 / 0 |
| years | 0 | 8 | 289 | 0 | 0 / 8 / 0 |
| crime | 0 | 8 | 4 | 0 | 0 / 8 / 0 |
| clearance | 3 | 4 | 5 | 0 | 3 / 4 / 0 |
| lift | 0 | 5 | 16 | 0 | 0 / 5 / 0 |
| employed | 2 | 1 | 6 | 0 | 2 / 1 / 0 |
| other | 0 | 2 | 82 | 0 | 0 / 2 / 0 |
| applied | 1 | 0 | 5 | 0 | 1 / 0 / 0 |
| open | 0 | 0 | 105 | 0 | 0 / 0 / 0 |
| contact | 0 | 0 | 150 | 0 | 0 / 0 / 0 |
| consent | 0 | 0 | 124 | 2 | 0 / 0 / 0 |
| skill | 0 | 0 | 78 | 0 | 0 / 0 / 0 |
| detail | 0 | 0 | 60 | 0 | 0 / 0 / 0 |
| signature | 0 | 0 | 12 | 0 | 0 / 0 / 0 |
| **all** | **432** | **799** | **1773** | **8** | **537 / 695 / 0** |

### Every wrong answer, its cause and its rule

| Question | Cause | Rule now |
|---|---|---|
| "How did you first learn about Harbor Co **as an employer**?" (1) | not about this job | left |
| "...require sponsorship?" with options about "any employer in the **offer location**" (3) | the country was only in the options, and could be abroad | options are checked for a country or location too |
| "Do you **acknowledge that** this is a hybrid role...?" (2) | read as "can you do it" | acknowledgements are left |
| "Are you able to work onsite **5 days a week**?" for a part-time person (1) | five days sounds like full-time | left unless the person wants full-time |
| "Restrictive covenants (non-compete, non-solicitation)?" (1) | the label: Ana's card said less than our setting asks | label corrected, marked `fixed` in `held.json` |
| "Will you require sponsorship **to begin** working?" (1) | "will" was read as "some day" | answered for "later" only if the question says when |
| "I have a **physical** disability" (1) | one kind of disability | left when the person has one |
| "This is a **full-time**, on-site position..." for a part-time person (1) | answered No to a question about the place | left |
| "Require sponsorship for a visa status?" with a list of visas (2) | "No Visa **Need**" read as needing one | every word in the options must be known |
| "...sponsorship to extend your **current** work authorization?" (1) | the person has none to extend | left |
| "Do you **require** work authorization?" (1) | read as "do you have" | "do you need X" never counts as "do you have X" |
| "Do you want to **opt out of** text messages?" (2) | the opposite question | left |

### Now, after the fixes (no longer unseen)

| Set | Right | Left empty | WRONG |
|---|---:|---:|---:|
| `work` | 1,234 | 775 | 0 |
| `held` | 537 | 695 | 0 |
| `fresh` | 294 | 415 | 0 |
| `last` | 82 | 132 | 0 |
| `third` | 51 | 135 | 0 |
| `nasty` | 100 | 427 | 0 |

`node rules.test.cjs`: 57 passed. It also checks that "ask me every time" and an empty setting never fill in anything, on every question, and that one unknown word added to a question is enough to leave it.

## 5. Open questions ("Why do you want to work here?")

**What a draft may use:** the person's resume and this posting. Not their saved answers, not the web, not guesses about feelings or plans. `applyQuestions.invented(draft, resume, posting)` lists names and numbers in a draft that are in neither; one hit and the draft is not shown. It catches names and numbers only, not a made-up claim in ordinary words, so the person's own reading stays the real check.

**How the person sees it:** in the panel, under the question, marked "Draft, check it". It goes into the field only after they press "Put this draft in", and they can change it there. A draft is approved for that one application and never reused.

**When hands-free mode must stop** (`applyQuestions.stops(...)`, empty list means go on):
- a required question is still unanswered, open questions included;
- a signature, certification, privacy notice or terms stand on the form, required or not;
- a required open question has only an unapproved draft.

An optional open question stays empty and does not stop it.

## What stays with the person

- Open questions, signatures, consent and terms, "if yes, explain", and boxes to tick.
- Work permit and sponsorship for a job outside the US, or for "this country" when the engine does not know the country.
- Anything about a criminal record if they have one.
- Licenses we do not know by name, licenses in another state, and "ever suspended or revoked".
- On-site work or moving to a named place, unless their answer is a plain No.
- "Is $17 an hour fine?", and pay per month or in another currency.
- Years with a skill, unless it is on their list under that same name. This hardly ever matched on real forms.
- Several questions in one, double negatives, and most trick wordings.

## Calls the engine needs

1. `worker.js`: put `apply/questions-data.js` and `apply/questions.js` after `apply/person.js` in `executeScript`. Accept `answers` (standing) and `here` (this company) with the application, check them against `SETTINGS` and `PER_COMPANY`, and return both from `apply.claim`. Also pass the posting's `country`; **without it, a plain sponsorship question on a job abroad would get the US answer.**
2. `fill.js`, for each item `decide()` gives no key, **including the ones its `NEVER` list stops today**:
   ```js
   const got = applyQuestions.answer(
     { ask: item.ask, options, many, kind },   // kind: 'text', 'long', 'number', 'date' or ''
     job.answers,
     { company: job.company, country: job.country, state: me.state, city: me.city, here: job.here });
   ```
   `got.do === 'fill'` gives `got.pick` (option numbers, counted from 0) or `got.text`. Otherwise keep it in `report.left` with `got.why`.
3. `fill.js`: a reader for an item's options (list, drop-down, radio, checkbox) and a way to choose option number n. Radios and checkboxes can't be filled in today. Read the choice back, as the engine does now.
4. `panel.js`: show answered questions apart from resume fields, with the question and the answer, so sponsorship and self-identification can be checked at a glance.
5. Autopilot: `applyQuestions.stops(list)` before `next` or `submit`.
6. Dashboard: a settings page from `SETTINGS`, and the `PER_COMPANY` questions when an application starts. `apply.claim` already uses `here` for "is this the right page", so give this one another name on the wire.

These answers include race, disability and a criminal record. Where they are stored and for how long has to be decided before the settings page is built.

QUESTIONS COMPLETE
