## cloud/break-apply-1230: FIX (one gap), 8

It is `apply-line-1230` plus `apply-bg-1230` and main, so the difference to its start is 863 files. I reviewed the 14 files changed after that merge.

**Run by me:** new server tests 41 of 41, new page tests 118 of 118 with the real server, the runner's parts 1 to 4 all green.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **The setup screen still only knows the US.** The fix put "I live outside the US" on the apply page only. The setup, which comes first at the first Apply, reads nothing for a resume from Manila: phone empty although "+63 917 123 4567" is on it, state only from a list of US states, no "outside the US". It says "Every company asks for it". You can save it empty with a second press and are asked later, but whoever picks a state to get on is handed over with `country: 'US'`. Its tests don't see this, because each starts with a person who is through the setup | `assets/apply-setup.js:15` (`MUST`), `:155` (state list); `assets/apply.js:206` (country from the state) | I ran it: new person, resume top "Manila, Philippines, +63 917 123 4567", press Apply | The same "I live outside the US" there, the whole number read as on the apply page; with it, state and ZIP are no must. A test with a person who has not done the setup |
| 2 | A number from abroad written with 00 is not seen as one | `assets/apply.js:55`, `far` | Resume top "Munich, DE", "0049 89 5550136": city Munich, state DE (Delaware) | `/(?:\+|\b00)(?!1)\d.../` |
| 3 | Known and left open by its author, and right to be named: a form that sends by itself to an unknown address reaches the company before Send; after "Delete everything" the same job can go twice | its report, `open:` tests | `break.test.mjs "open: ..."` | Needs one look at a real Greenhouse form by a person, and the owner's word on the second. Do the first before launch |

Good: nothing is posted to the job's own address before Send. A lost answer no longer says "Nothing was sent". Another person's sign-in in a second tab stops the page. No old test was changed.
