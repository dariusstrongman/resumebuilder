# Outside review, 12-30

| Branch | Verdict | Score | Worst fault |
|---|---|---|---|
| glide-account | SHIP | 9 | None of its own. Its Plan card breaks when joined with resumes and autopilot (see "Joining") |
| others | running | | |

## cloud/glide-account-1230: SHIP, 9

**Run by me:** its own test, 1,789 of 1,789 (Chromium and WebKitGTK, 1440, 1024 and 390).
**Money and promises:** I compared every changed line with the base. Prices, offers, billing calls, the delete-account text and the "how long files stay" text are unchanged.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | Small. The styles only work when `glide.css` loads before `glide-account.css`: `.g-big{margin:0}` and `.have__big{margin-top:14px}` have equal weight, so the later file wins. Fine alone, broken after joining | `assets/glide-account.css` (`.have__big`), `account.html:28` | Load `/assets/glide.css` once more after the page is up: "Pay as you go" touches the big "$1" | Write `.have .have__big{margin-top:14px}` |
| 2 | Small. The Pro list says "50 a month" as fixed text, while the card above takes the number from the plan | `account.html`, `#inclCard` | Change the plan's number: the card follows, the list does not | Fill it from the same value |

**Look, 1440 and 390:** the navy card, big number, bar and single amber button match the picked look. It says more than the look (a next step, what Pro includes); that is useful and still calm.
