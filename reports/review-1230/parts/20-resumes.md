## cloud/glide-resumes-1230: FIX (two short lines), 8

**Run by me:** its own test, all pass (760 checks, both browsers, 1440, 1024 and 390). The text about how long files stay is the same, word for word. Prices come from the same place as before.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | `glide.css` is linked without a version. Browsers may keep the old file, and next to the account branch it loads a second time and overrides that branch | `account.html:29` | Join with account, open Plan: the plan name and the "$1" overlap at 1440 and 390 | Delete `<link rel="stylesheet" href="/assets/glide.css">`; keep account's link with a version, before all page styles |
| 2 | The page title is still the old one: 34px, weight 600 on a computer and 30px on a phone. Plan and Settings have 44px / 33px, weight 560. The titles jump when you change tabs | `account.html`, `#resumesView .page-h` | Joined build: open Resumes, then Plan, at 1440. Title top 96px, then 106px | Add `g-head` to that header, as the account branch does |
| 3 | Small. "Your last resume" stands over the newest saved one, not the last used (its report says so too) | `assets/saved-resumes.js`, `nameLines` | Use an older resume again: the words stay on the newest | "Your newest resume" |
| 4 | Links too small to hit on a phone: "Edit" 26px wide, "PDF" 27px, "Word" 36px, 44 is the rule (found by the speed branch, measured again by me) | `assets/saved-resumes.css:27`, `.svr .svr-link` | Resumes at 390 | `min-width:44px` |

**One thing to know:** opening the tab now fetches the newest resume's file from the order server without a press. No cost to the person, but more load.

**Look:** real first pages instead of grey lines is better than the picked look. The first card is one wide card and not three equal ones, which is fine. The look's "Tailor a resume" button at the top right is missing; the page has its amber button in the first card instead.
