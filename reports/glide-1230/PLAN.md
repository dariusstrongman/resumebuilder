# Dashboard, one look (12-30)
The picked look: open `reports/glide-1230/look/look.html` (serve the folder), choice "1. Glide". Shared names: `assets/glide.css`.
Top tabs: Jobs, Applications, Autopilot (only once it is switched on), Resumes. Plan and Settings sit under the account picture. Old addresses (#feed, #jobs, #plan ...) keep working.

| Lane | Branch | Owns | Never touches |
|---|---|---|---|
| bar | (not in the cloud) | header, tabs, account menu, tab script, assets/dash-bar.css, the Applications board | |
| jobs | cloud/glide-jobs-1230 | assets/job-feed.js, assets/job-feed.css | bar, other pages |
| panel | cloud/glide-panel-1230 | assets/app-panel.js, assets/app-panel.css (new) | the board itself |
| autopilot | cloud/glide-autopilot-1230 | the Autopilot page files | consent wording |
| resumes | cloud/glide-resumes-1230 | the Resumes part, own css file | |
| account | cloud/glide-account-1230 | Plan and Settings parts, own css file, assets/glide.css | prices, billing calls |

Rules for all: everything stays switched off for visitors as it is today; invented people and jobs only; no real company form is ever filled in or sent; no keys; no new outside service; no price or promise changes; copy is plain short words, sentence case, no dashes as pauses, no invented numbers or odds. 1440, 1024 and 390 wide, Chromium and WebKit, keyboard, screen reader, reduced motion, no layout jump. In account.html touch only your own part, as few lines as possible. Keep existing tests green. Commit small and often, push after every commit.
