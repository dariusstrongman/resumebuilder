## cloud/systems-c-1230 (SmartRecruiters, Workable, Ashby, Dayforce): SHIP, 8

**Run by me:** through the server runner: Dayforce 39 of 39, Workable 39 of 39, SmartRecruiters 38 of 38. Ashby had 3 failures while my machine was busy ("arrived 0 times", with the thank-you page there) and 39 of 39 alone, twice. SUITEC

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | The Ashby runner test is not steady: under load the thank-you page can come before the practice company has counted the arrival, and the test then says 0 | `apply-runner/test/systems-c.test.mjs`, the count is read right after the end | Run `run.sh 5` beside another suite | Wait up to 5 seconds for the count before judging |
| 2 | A debug file is in the branch | `extension/tests/apply/systems-c/debug.cjs` | | Remove it |
| 3 | "Can you lift 50 pounds?" is answered from the settings. The report asks for a decision | `answers.js` (older) | | Decide once for all systems |

Good: I tried to trick the two new rules. "Are you bound by a non-compete agreement?" is a plain question now, and "... and do you agree to our terms?" behind it still stops. "Sign in to your account to view and complete your application" still does not count as sent. A "Next" that sent by itself now says "Not confirmed", which is the honest one.
