## cloud/systems-a-1230 (Paylocity, Apploi): FIX, 8

**Run by me:** all 10 practice scores pass, 0 wrong answers, both planted mistakes noticed. Through the server runner: Paylocity 35 of 35, Apploi 33 of 33. SUITEA

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Can still say "Yes, graduated" for somebody who has not.** A bare year counts as finished as soon as it is this year. "2023 - 2027" becomes a degree on January 1, 2027, months before the exam. The branch fixed next year, not this one | `extension/src-apply/apply/person.js`, `me.schools`, `open:` | `applyPerson.read()` with "2022 - 2026" on a day in 2026: `open: false`. "2023 - 2028": `open: true` | With no month (`end.month` is 0) and `end.year === today.getFullYear()`: neither yes nor no, leave "Did you graduate?" open |
| 2 | The criminal-record promise of its report is true for the settings, not for a saved answer to a question in other words. Same hole as in systems-b, see there | `fill.js`, `NEVER` | see systems-b | see systems-b |

Good: a sign-in form beside "thank you" only counts with the address and the words of that system. Apploi stays "Not confirmed". The old test that broke was right and the code was changed, not the test. The report names what is not proven on a real page.
