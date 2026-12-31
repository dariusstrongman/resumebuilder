## Joining the five glide branches

Order: account, resumes, jobs, panel, autopilot, on a throwaway branch on this machine (never pushed). **Git finds no conflict at all.** Two real clashes are not seen by git:

| # | Clash | What you see | Solve it |
|---|---|---|---|
| 1 | `glide.css` is linked in four places: by account (with a version), by resumes (without), and twice by autopilot (the early script and the loader). The last one wins over `glide-account.css` | On Plan the plan name lies on the big number, at 1440 and 390: "Pay as you go" on "$1", "Pro, monthly" on "31". Measured: the gap is 14px in the account branch and 0 after joining | Keep one link, account's, in the head before all page styles. In the joined `account.html` remove it from line 30, line 113 (early script) and line 1434 (loader). Proven: with lines 30 and 1434 out, the gap is 14px again and the account, resumes and autopilot tests I ran on it are green (300, 300, 129, 125). Line 113 only runs for people who have Autopilot, so do not forget it |
| 2 | Three lists of tile colours | The same company has another colour on Jobs, Autopilot and in the panel | See "One product?" |

**Dashboard tests on the joined tree, Chromium, beside the untouched base:**

| Test | Base | Joined |
|---|---|---|
| `test-dashboard` | 52 different checks fail | the same 52 |
| `test-dash-plan` | 535 of 547 | 538 of 547, nothing new |
| `test-applications-page` | 204 of 206 | 204 of 206, the same two |
| `test-saved-resumes`, both browsers | (not counted: my two runs shared one WebKit window) | 294 of 294 |
| `test-job-feed-page` | 440 of 444 | 652 of 652 |
| `test-apply-page` | 381 of 383 | 381 of 383, the same two |
| `test-apply-setup` | 220 of 220 | 220 of 220 |
| `test-glide-account`, both browsers | (new) | fails, clash 1, green after the fix |
| `test-glide-resumes` | (new) | all pass |
JOINREST

**Only one test notices clash 1, and by accident:** `test-glide-account` fails 3 of its 3 widths on a jump of 2px in Settings ("no connection moves nothing"). None looks at the overlap on Plan. Add to it: the gap between `.have__plan` and `.have__big` is at least 10px.

**With glide-speed on top:** two conflicts in `account.html`, both in the loaders. Keep speed's code (`await when([...])`, the check for an existing link) with jobs' versions (`20261230glide`), keep jobs' `offer:` line and autopilot's `ATSAutopilotEarly.off()`. Then change the versions in speed's early part by hand; git does not mark that place (speed, fault 1).

**With break-apply on top:** conflicts in `account.html`, `assets/apply-calls.js` and `assets/apply.js` (11 places in all). In `apply-calls.js` keep both: the `/stop` 404 of glide and `gone: true` of break-apply. In `account.html` keep `who: user.id` and `ATSAutopilotEarly.off()`. **Do not lose `who`: it is what keeps one person's resume out of another's account.**

**The systems branches with each other:** a and b conflict in `fill.js` (keep both conditions on the two lines), `more.js` (b's `endYearNotHigh`, a's `graduated`), `rules.js` (see systems-b, fault 2), and in `run.sh`: all three call their new part "5"; name them 5, 6 and 7. a and c conflict only in `run.sh`. break-apply joins cleanly with a, b, c and break-autopilot.

## One product?

I opened the picked look (choice 1) and every page at 1440 and 390.

- **PLAN.md now says something else:** its first lines (7:35 PM) say the owner picked look 3, "Bold top", built by applications-2. This review measures against look 1, as asked. Under the band the pages are the same in both. Autopilot's title inside its own dark card will need care on a dark band.
- **Titles:** Plan and Settings 44px / 33px, Resumes 34px / 30px, and they start 10px apart in height. Autopilot's is inside the card. Give all of them `g-head`.
- **Tile colours:** "Harbor & Pine" is teal on Jobs and in the panel, blue on Autopilot. "Copper Lane" is purple on Jobs, orange on Autopilot. "Sundry Lane" is pink and dark red. Six colours and another sum there, eight on the others. One function in one shared file.
- **Tabs:** still the old bar with Plan and Settings as tabs, and "Jobs for you". With Autopilot there are six on a phone, in small letters. That is the bar lane's work; the look is not reached before it lands.
- **Buttons:** Jobs, Plan, Settings, Resumes and the panel share one shape. Autopilot still uses older buttons (`submit-btn`, `jf-second`) with a dark outline.
