# The job application extension, put together

> **Newest state, December 30, 2026, 8:25 AM Central.** This branch now holds the newest engine from `apply-engine-check-1230`: the block facts for jobs and schools, work permit asked and answered in three parts, 35 more checked wordings, choices that are whole sentences, "Line them up" (`HANDOVER-DASHBOARD.md`), a page to start from job links, and the fixes from walking the line-up on 18 systems (SuccessFactors, Taleo and iCIMS not yet). All 104 test files pass. The table below is corrected to this version. Where the text below differs from this note, the note is right.

Branch `cloud/apply-all-1230`, December 30, 2026. All invented people and companies. Nothing was sent, no real company's page was opened, nothing was deployed.

**In short: 21 of 22 systems are ready for "You submit" by the rule you set: zero wrong answers in their own tests, and Greenhouse and Lever also on both sealed sets. ADP MyJobs is only recognised. Autopilot is off for all of them. None of the 22 has ever filled in a real application, so "ready" means ready for your own first try, not for customers.**

## The table

Every answer key was scored again on the finished code, 103 of 103 test files passed. The numbers are fields, added up over all rebuilt forms and invented people. No report states a system's share of US jobs, so that column would be empty and is left out.

- **Right**: holds what the key says. **Empty**: we could have known it. **Asked**: left for the person, optional fields included. The two rows with unseen forms count differently, as in `UNSEEN.md`: there *empty* is any optional field left alone, *asked* a required one.
- **Account** and **bot check** come from the reports of the branches, not from this run.

| System | Right | Empty | Asked | WRONG | Account needed | Bot check | You submit | Missing for Autopilot, besides your yes |
|---|---|---|---|---|---|---|---|---|
| Greenhouse, own forms | 732 | 16 | 1,181 | **0** | No, sometimes a code by email | Hidden | Yes | A real receipt |
| Greenhouse, 53 forms of the first unseen set, now open, 40 saved answers | 3,374 | 1,412 | 1,832 | **0** (G21, the 1 that was wrong, is one of them) | | | | |
| Lever, own forms | 796 | 33 | 1,425 | **0** | Not stated | Not stated | Yes | A real receipt |
| Lever, 44 forms of the first unseen set, now open, 40 saved answers | 2,149 | 1,716 | 1,241 | **0** (L33 and L57, the 7 that were wrong, are among them) | | | | |
| Lever, 108 forms of the second unseen set, now open, 40 saved answers | 873 | 679 | 677, of those 298 with a known answer | **0** (3 on its first run, `UNSEEN2.md`) | | | | |
| Ashby | 316 | 11 | 661 | **0** | Not stated | Hidden score at Submit, may refuse | Yes | Whether Ashby takes it. Thank-you page never seen |
| SmartRecruiters, invented questions | 565 | 5 | 807 | **0** | Not stated | **Yes, on the first page** | Yes | The bot check is the person's |
| Workable, invented questions | 410 | 1 | 617 | **0** | Not stated | At Submit | Yes | The bot check is the person's |
| BambooHR | 369 | 20 | 571 | **0** | Not stated | **Yes, above Submit** | Yes | The bot check is the person's |
| CareerPlug | 433 | 3 | 659 | **0** | No | **Yes, every form** | Yes | The bot check is the person's |
| Paylocity | 858 | 40 | 3,014 | **0** | No | None seen | Yes | A last box only the person may tick |
| JazzHR | 289 | 8 | 447 | **0** | No | **Yes, every form** | Yes | The bot check is the person's |
| Hireology | 390 | 38 | 406 | **0** | No | None seen | Yes | A real receipt. **Best first candidate** |
| Phenom | 1,264 | 27 | 974 | **0** | No. A code at 1 of 11 | None seen, bursts are blocked | Yes | A real receipt. 28% of the jobs looked at go elsewhere |
| UKG Pro Recruiting | 1,271 | 9 | 823 | **0** | **Yes, per employer** | Some employers | Yes | The account is the person's |
| Apploi | 982 | 4 | 564 | **0** | Short form no, full form by email | On the email page | Yes | The email step |
| ADP Workforce Now | 157 | 0 | 328 | **0** | **Yes, with a code** | None noted | Yes | Words of the receipt unknown |
| Dayforce | 1,368 | 14 | 947 | **0** | No | Hidden | Yes | Words of the receipt unknown |
| Oracle | 341 | 26 | 719 | **0** | Email, then a code after sending | Some employers | Yes | Terms and signature on every form |
| Workday | 1,252 | 12 | 976 | **0** | **Yes, per employer** | Possible | Yes | The account. Terms not read |
| SuccessFactors | 247 | 0 | 232 | **0** | **Yes** | Possible | Yes | The account. Terms not read |
| Paycor | 221 | 0 | 410 | **0** | No | Possible | Yes | Terms not read, receipt words guessed |
| Taleo | 239 | 0 | 435 | **0** | **Yes, per employer** | Possible | Yes | The account and a signature page |
| iCIMS | 273 | 12 | 413 | **0** | **Yes, per employer** | **Yes, at the start** | Yes | The bot check is the person's |
| ADP MyJobs | none | none | none | none | Not stated | Not stated | **No** | Its first Apply can already send. Only recognised |

**How far to trust a zero.** For most systems one author wrote the forms, the key and the adapter. Several were rebuilt from other people's notes. Only Greenhouse and Lever were also tested on forms from outside, and that is where the wrong answers showed up. The others have not passed that test, they have not taken it.

**About Greenhouse and Lever.** On the first unseen set there were 30 wrong answers on open forms and 8 on sealed ones (G21, L33, L57). The three sealed forms are opened now, and all 38 are explained and gone. The second unseen set, only Lever, had 3 wrong on its open half, also gone, and 1 on its sealed half. That one came from an older engine (`9e57de85`); on `5edd738e` and `ed41c134` both sealed halves have 0 wrong. **The code that uses saved answers is shared by all systems, so such a mistake could be in any of them.**

## What a person can really use today

- **Customers: nothing.** The extension is not in the store and this branch is not released.
- **You, on your own computer:** load `extension-build/unpacked-apply` in Chrome (`py extension/build.py --apply` makes it). For a job on one of the 21 systems it opens the form, fills in name, contact, jobs, schools, links and files, repeats the answers you saved, and lists the rest. You check it and press Submit. To start without the dashboard: right-click our icon, Options, "Fill in jobs from links".
- **Hands-free: nothing.** The switch can't be turned on in this build.
- On the first unseen set, 89 of 564 applications (16%) need no question, with saved answers or without. With 40 saved answers a person still answers 5.2 required questions on average, instead of 6.8. It saves typing, it does not replace the person.

## The ten most important open points, in order

1. **The sealed halves are scored, 0 wrong** (by the owner's coordinator on `5edd738e` and again on `ed41c134`, totals only). Second set, 108 Lever forms with 40 saved answers: 860 right, 762 empty, 826 asked (395 with a known answer), 0 wrong, 9 would go, none with a mistake. With nothing saved: 696 right, 955 asked, 0 wrong. First set, 44 forms: 0 wrong on both systems, no question needed on 8% of Greenhouse and 18% of Lever. The engine has changed since: on the open half we now ask 298 known answers instead of 349, still 0 wrong.
2. **The first real applications**, your own, with you pressing every button. Hireology or Paycor first: no account. Only that shows if real pages keep what we write.
3. **A test on unseen forms for the 19 others**, with keys by someone who has not seen the code.
4. **Where private answers are kept** (record, disability, orientation). Until you decide, the settings page does not ask them. The plain ones stay on the person's computer.
5. **The matcher still made new mistakes.** On its first run on the unseen forms it gave 5 wrong answers in 5,296. Both causes are fixed, but there will be more.
6. **Receipts.** Nobody has seen the page after a send on most systems. Until then a job there can't be marked as sent by itself.
7. **The dashboard must send the new fields** (`country`, `answers`, `about`, `saved`, see `HANDOVER-DASHBOARD.md`). Without `country`, many work permit questions stay with the person.
8. **Links that don't work yet:** SuccessFactors and Phenom on a company's own address, CareerPlug jobs that move to another address, and Apploi's email link, which opens a new tab.
9. **What the terms say about automatic sending** was not read for Workday, Oracle, SuccessFactors, Paycor, Taleo, iCIMS and Paylocity. Needed before any Autopilot.
10. **License, done.** The questions read from `autoapplycv` (noncommercial) are out of the SmartRecruiters and Workable test forms, replaced by invented ones. They are still in older commits of this public repository. If they have to go from there too, that is your decision.

## What was merged

| Branch | Report there? | What I did |
|---|---|---|
| questions, breaker, small-business, workday, hourly | yes | Already inside `apply-engine-check-1230`, which also holds the newest `apply-proof-1230`. `ADAPTERS.md` says to start there and not to merge the breaker again |
| modern | yes | Merged, all tests run: 55 of 63 files |
| oracle | yes | Merged, all tests run: 58 of 64 |
| second-row | yes | Merged, all tests run: 74 of 78 |
| unseen | yes | Merged, test files only |

No branch was missing or late. The failures after each merge were wishes for the engine that were not built yet, tests that still wanted a deleted patch file, and one time limit missed by 5 ms while the computer was overloaded. All pass now. Not merged, because not asked for: `apply-server-1230` and `link-reader-1230`.

## What is new here

- **One engine.** No patch files are left. The wishes that became part of it: pages that no longer name the job (Taleo, SuccessFactors), receipts in a frame, questions that got lost when a page redraws, forms with an address of their own (SmartRecruiters could not start before), companies that take applications elsewhere, saved address and licenses, and a panel that moves off the page's own button.
- **One question matcher** (`answers.js`) for the panel, Autopilot and every system. First the person's own words for this job. Then work permit and sponsorship, only from the checked list. Then the rules. 3,592 labelled questions for three people go through it: 1,761 right, 0 wrong. These questions were used to build the rules, so that zero is not an honest unseen one.
- **A mistake it uncovered:** someone who needs a sponsor later got "No" to "Are you authorized to work without sponsorship?". Now it is asked.
- **One switch per system**, `src-apply/switches.json`. Off means: not in the build, and Chrome never asks for its sites.
- **Permissions** with their reasons in `extension/PERMISSIONS.md`. No job site is allowed at install. Chrome asks for one address when the person starts the first job there.
- **Size and speed:** about 75 files, 905 KB, 410 KB zipped. At most 278 KB go into an application page and start in about 2 ms. One question takes about 0.1 ms.
- **Notices** complete in `extension/THIRD-PARTY.md`, and inside the build. One license is not written down there: `job_app_filler`, which was only read.

## Good to know

- On Workday, a consent box is ticked when the person saved a yes to exactly that text. Everywhere else consent is always asked. Signatures are always asked.
- Workday has 8 fewer right answers than its own report (1,252 instead of 1,260). They are empty now, not wrong. That was already so in the engine I started from.
- **Not run:** Oracle's own page code (its test downloads from a real careers site) and atsfill's test pages (another repository). Oracle's numbers here are from the rebuilt pages. Its own report has 0 wrong on Oracle's code, with an older engine.
- Mistakes planted on purpose (14 kinds) are all noticed by the scorers. They are part of the full test.
- Later work by others on this same branch (the line-up, starting from links, work permit in three parts, the second unseen set) is merged in and in these numbers. After the 103 of 103 run only the Lever switch and this text changed, and the tests of the build were run again.
- "Line them up" fills in one job after the other. The person still presses Submit each time.

## Run it

```
sh extension/tests/run.sh                         everything, about 23 minutes
node extension/tests/apply/all.cjs taleo          only what has that word in its name
python3 extension/build.py --apply --permissions  the build, and PERMISSIONS.md
```
