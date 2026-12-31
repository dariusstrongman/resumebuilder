## cloud/break-apply-1230: FIX (one gap), 8

It is `apply-line-1230` plus `apply-bg-1230` and main, so the difference to its start is 860 files. I reviewed the 14 files changed after that merge.

**Run by me:** BREAKTEST

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Somebody from abroad is still made an American in the setup screen.** The fix put "I live outside the US" on the apply page only. The setup, which comes first at the first Apply, still needs a US state and a 5-digit ZIP to finish. Whoever picks one to get through is then handed over with `country: 'US'`. Its tests don't see it, because they all start with a person who is through the setup | `assets/apply-setup.js:15` (`MUST`), `:155` (state list); `assets/apply.js:206` (country from state) | Read in the code: new person, resume from Manila, press Apply: state and ZIP stay "missing". Only "Skip for now" gets round it | The same "I live outside the US" there; with it, state and ZIP are no must and no country is sent. A test with `approved: 0` |
| 2 | A number from abroad written with 00 is not seen as one | `assets/apply.js:55`, `far` | Resume top "Munich, DE", "0049 89 5550136": city Munich, state DE (Delaware) | `/(?:\+|\b00)(?!1)\d.../` |
| 3 | Known and left open by its author, and right to be named: a form that sends by itself to an unknown address reaches the company before Send; after "Delete everything" the same job can go twice | its report, `open:` tests | `break.test.mjs "open: ..."` | Needs one look at a real Greenhouse form by a person, and the owner's word on the second. Do the first before launch |

Good: nothing is posted to the job's own address before Send. A lost answer no longer says "Nothing was sent". Another person's sign-in in a second tab stops the page. No old test was changed.
