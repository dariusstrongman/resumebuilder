# Outside review, 12-30

Each branch against where it started, by running it. Invented people and practice companies only. Nothing was sent to a real company and no live server was called.

| Branch | Verdict | Score | Worst fault |
|---|---|---|---|
| glide-account | SHIP | 9 | None of its own; its Plan card breaks when joined (see "Joining") |
| glide-autopilot | SHIP after one line | 9 | Loads `glide.css` again and so breaks the Plan page when joined |
| glide-panel | SHIP | 8 | Says "Opening the job" while the job only waits its turn |
| glide-resumes | FIX | 8 | Loads `glide.css` a second time without a version; the page title is still the old one |
| glide-jobs | FIX | 7 | "Tailor and apply" does not apply, it only opens Tailor |
| glide-speed | FIX | 7 | After joining, Jobs and Autopilot files are fetched twice, old and new |
| systems-a | FIX | 8 | Can still say "Yes, graduated" for somebody who finishes later this year |
| systems-b | FIX | 7 | Criminal and health questions in other words are answered from a saved answer, though it says never |
| systems-c | SHIP | 8 | One runner test is not steady; nothing wrong in the answers |
| break-apply | FIX | 8 | The setup screen still only knows US states and phone numbers |
| break-autopilot | FIX | 8 | "Do you understand and agree to our terms?" still goes out with a saved "Yes" |

**Not found in any branch:** a job sent twice, changed prices, changed permission text, keys, real people, or an older test made weaker.

**Before launch, by the owner:** (1) Autopilot goes on for up to 24 hours when the database does not answer, also after a plan ended. (2) One look at a real Greenhouse form, see break-apply fault 3. (3) `break-apply` has to go in before Autopilot is switched on: without it, a second person signing in on the same computer gets the first one's actions.
