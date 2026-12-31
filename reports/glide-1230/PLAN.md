> **LOOK CHANGED 12-30, 7:35 PM: the owner now picks look 3, "Bold top"** (open look/look.html?l3; CSS rules start with `.l3`). Everything else in this plan stays: same pages, tabs, cards, words and behavior.
> What changes: a deep navy band behind the header and the page title, light tabs with a white sliding pill, light title text on the band, the few real numbers in the band on a wide screen, and the white cards overlapping its lower edge. Below the band all is as before.
> Who builds it: the `applications-2` agent (header, tabs, assets/dash-bar.css), as one shared layer in CSS that works on every tab, also on a phone. Other lanes: do NOT build your own band. Keep your page title and the text beside it on the shared classes and colour variables, and never assume a light background behind the title.
> Check: text on the band at least 4.5:1, no flash of the light version while loading, no jump when switching tabs or when a tab's title is longer, band height the same on all tabs. Numbers in the band only when they are real; leave them out when they are zero or unknown.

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

## Added 12-30, 7:30 PM (the picked mock look/look.html shows all of it)
**Apply button.** On press it shrinks into a green circle that fills by the REAL steps the server reports, with the step in words under it (Opening their form, Filling in your answers, Adding your resume, Sending it; before that 'Waiting its turn', and 'Kept for tomorrow' when the day's limit is reached). Never a percent, never a timer that pretends. It turns amber "Answer 1 question" when the person is needed, and a green check "Sent" only after the company's page confirmed it. Unknown result or a stop: plain words, no check. Leaving the job and coming back shows the true state. Screen readers get each step; reduced motion gets no morph.
**Job page.** "About this job": a short start of the posting's own words, its main duties, "Read all of it", and a link to the original on the company's site. Text comes only from the posting, cleaned for safe display; nothing invented.
**Fair tailoring offer.** Three cases from the real match check:
1. Tailoring helps: "Your resume now 5 of 8", "Tailored 7 of 8", the `tailored` fact from assets/sell-facts.js with its study link, the plan line, main button "Tailor and apply". The second number may count only things the person really has (saved answers, or the same skill in other words). If we cannot work it out truly, leave the bars out.
2. Resume already shows everything: "Your resume already fits this job", main button "Apply", quiet "Tailor it anyway".
3. Nothing to gain and things missing: say what is missing, no push to buy.
Never a promise of better odds for one job. The study number is about all applications, so it stays a separate line with its source.
**Applications.** Newest 3 per column (2 on a phone), the rest as a stack "N more" that opens inside the column. "Needs you" is never stacked. Past drawer at the bottom, closed: said no, or 30 days without an answer; a new mail or a change by the person moves it up again. Nothing is deleted.
**Where the real step comes from (for glide-jobs-2).** Merge origin/apply-sheet-1230 into your branch first (40706e7e or newer): assets/apply.js there gives `progress(id)` or `progress(0, feedNumber)` and fires the event `atshack:apply` on every change. It also holds the background run and the one-screen questions. Its own tests were still running at 7:35 PM: run them yourself first and report any failure instead of working around it. On a conflict keep the behaviour of both sides.
**Study line changed, 7:35 PM.** Take assets/sell-facts.js from this branch: the `tailored` fact now compares the same 2,121 people with and without tailoring (4.9% vs 3.6%). It is Huntr's result, never ours, and never a promise for this job. The same source found no more interviews from covering more of the posting's words, so "Tailored 7 of 8" only says what the resume shows; never link that count or the match percent to a chance of an interview.
**Step order.** Do not hard-code it: `progress()` on apply-sheet-1230 returns `order` for each job (with the tick box the resume goes in before the answers, without it after the person presses Send). The circle fills in that order.
**The plan is visible on every tab (7:36 PM).** A badge left of the account picture, opens the plan page: Pro "PRO 46 left", ten-pack "7 resumes left", no plan a yellow "Get 10 for $5". Builder: applications-2 (header). In the tailoring offer: Pro "Included in your plan. 46 left this month.", ten-pack "Uses 1 of your 7 resumes. 6 left after this.", no plan the price "$1" above the button and "Or 10 for $5" below it. Builder: jobs-2. All numbers and prices come from the existing balance and price source; while they load, keep the space empty, never show a wrong plan first.
