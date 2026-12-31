## cloud/glide-autopilot-1230: SHIP after fault 1, 9

**Run by me:** new look test 250 of 250 in Chromium and 250 of 250 in WebKitGTK. The older page test: 294 of 294 in Chromium. The permission text still comes from the server and nothing else; "What we never do" is unchanged. Pause throws away an older answer: good. Every number is the server's.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **It adds `glide.css` to the page once more, at the end**, whenever Autopilot is on. That overrides the styles of the other pages | `account.html`, two places: the loader (`part('link', '/assets/glide.css?v=1230a')`) and the early script in the body (`document.write('<link ... glide.css?v=1230a">`) | Account branch plus this one, Autopilot on, open Plan: 14px gap becomes 0, "Pay as you go" lies on the "$1" | Remove it in both; the page has it in its head after joining |
| 2 | An older fault it keeps: signed in as somebody else in a second tab, this page still acts, on the other person's Autopilot (Pause, Turn on, rules). Read in the code, not run | `account.html`, `ATSApplyCalls.make` without `who` | Tab 1 Ann, tab 2 sign in as Ben, tab 1 press "Turn on" | Comes with `break-apply` (`who: user.id`). Do not switch Autopilot on without it |
| 3 | Small. `#autopilot` typed by hand opens the setup and not the first screen | `assets/autopilot-page.js`, `route()` | New person, type the address | Decide, then change the old test with it |

**Look:** very good at 1440 and 390, and honest when offline or paused. It differs from the picked look in one thing: there the title and Pause stand above the dark card, here they are inside. Next to Resumes, Jobs and Plan, where the title is above, it looks like another page. On a computer two amber buttons stand under each other ("Send all 2", "Do them all").
