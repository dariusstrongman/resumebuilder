# Workday: the form part

Branch `cloud/workday-1231`, from `apply-ready-1231`. December 31, 2026. Sample pages and invented people only. No Workday site was opened, no account made.

**In short: on our own sample pages the server runner fills in every step and stops at Review without sending. 120 applications by 20 invented people: 0 wrong answers. It is switched off, and never tried on a real page.**

The repo already had a Workday filler for the extension, with sample pages. (It is at `extension/src-apply/apply/sites/workday.js`, not `extension/content/`.) I built on it.

## What works

| What | Proof |
|---|---|
| All steps: My Information, My Experience, Application Questions, Voluntary Disclosures, Self Identify, Review | 6 sample forms x 20 people: 0 wrong, 0 kept fields lost (`whole.cjs`) |
| Lists, search boxes, date parts, several jobs and schools, a resume upload that fills fields in wrongly by itself | the same; what the page wrote is put right or listed for the person |
| An unknown required question, a signature, the terms: asked, with the words of the agreement only | `apply-runner/test/workday.test.mjs` |
| Voluntary questions: the person's choice, otherwise "I do not wish to answer". "Ask me each time" stays theirs | the same |
| Ends at Review. No Submit in any run. A refused "Next" is reported in the page's own words | the same |
| Sign-in, account, code, bot check: recognised, plain message, stop. No live view is opened for a password | the same |
| Off: with the real `switches.json` ("chrome") no page is opened | the same |

The scorer was checked with 4 mistakes put in on purpose. One got through at first (a job entered twice), so I made it stricter. It finds all 4 now. I corrected my own answer key twice: website links, and "notice period".

## What does not work, or is not known

- **Real pages.** Marks and behaviour come from the repo's earlier notes. The look, the refusals and an upload that fills My Experience by itself are guesses.
- **It could not run for real even if switched on:** our own guard holds back everything a page posts before Send, and Workday saves every step. The guard would have to tell a saved step from a Submit first.
- Left empty though known, and asked if required: American Indian or Alaska Native (the shared matcher also reads "Indian" as Asian; worth fixing for all systems), served but not a protected veteran, an MBA where the list says "Master's", work permit for somebody who needs a sponsor now.
- Street, postal code and kind of phone are asked every time unless saved.
- The extension's own Workday switch was already on for "you submit". I did not change it. What I added lives in `apply-runner/src/page-workday.js`, outside the extension.

## The account step: what it would need

Nothing of this is built. **The sources below were read as search results only, the pages could not be opened here. Read each one before relying on it.**

| Question | What we know | Source |
|---|---|---|
| One account per employer? | Yes, in general. One account can serve all career sites of the same employer | [Univ. of Wisconsin](https://kb.wisconsin.edu/workday/152462), [explainer](https://jobwizard.ai/blog/why-workday-creates-a-new-account-for-every-company) |
| Will that change? | **Workday announced a "Candidate Profile", one profile for many employers, expected early 2027.** Whether every employer gets it: unknown | [Workday blog](https://blog.workday.com/en-us/workday-candidate-profile.html) |
| How is an account made? | Email, password twice, "Create Account". Some employers offer sign-in with another service | [Univ. of Virginia](https://hr.virginia.edu/sites/default/files/PDFs/Workday/REC-Applicant%20Process%20External.pdf), [Workday](https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/career-sites/concept--social-sign-in-for-candidate-accounts.html) |
| Password rules | Unknown for candidate accounts | |
| Emailed code or link | The employer can switch on a verification email. A reset link was reported to last 2 hours. How often a code is asked: unknown | [Workday](https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/career-sites/gtv1538650489786.html), [NVIDIA forum](https://forums.developer.nvidia.com/t/trouble-logging-into-nvidia-careers-failed-to-initiate-password-reset-please-contact-administrator/353612) |
| Where a password would be kept | Nowhere today, and we say so to customers. The plan is a second locked store with its own key, one password per employer, always visible to the person | `apply-runner/ACCOUNTS.md` |
| Workday's public terms | Its website terms bar robots that extract data, going around robots.txt, and programs that work with its sites without written consent. **Whether they cover employers' application pages: unknown** | [Online Terms](https://www.workday.com/en-us/legal/site-terms.html) |
| Each employer's own terms; may a service make an account for somebody? | Unknown. A question for a lawyer | |

## For you to decide

1. **Accounts: I would wait.** Candidate Profile may remove most of the need in 2027. Until then the person signs in themselves, in Chrome with the extension.
2. **"I do not wish to answer" or empty?** You asked for the first. Our settings page tells customers that optional questions "stay empty unless you choose an answer". One of the two has to change before this goes on.

## Show it

`python3 extension/build.py --apply --tests && OUT=/tmp/workday sh apply-runner/test/no-way-out.sh node apply-runner/test/workday.test.mjs asks`

About two minutes, with a picture of every step in `/tmp/workday`. All of it: `sh apply-runner/test/run.sh 8`.

Also run after the changes, all passed: the older Workday scores (1,251 right, 0 wrong), pages and flow, the build check, and from the runner steps, crash (part), Ashby, ADP and the review modes. The extension's Autopilot test needs about 7 minutes per third here: one third ran to its end, the others were cut by my time limit and the cases still open were run one by one. Not run: the whole suite.
