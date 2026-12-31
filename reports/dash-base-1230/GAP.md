# From the joined dashboard to the master design

**Master:** `reports/glide-1230/look/dashboard.html` on origin/glide-base-1230 (81d38876, 12-31, 12:39 AM). Not approved yet: PLAN.md says "NOT locked. Build after his next go". Nothing of it is built here.
**Real page:** `account.html` and `assets/` on `cloud/dash-base-1230`. Line numbers are those of this branch after its last join.
The master was opened and clicked through at 1440 and 390, as Pro, Pro with 0 left, 10-pack and no plan, with Autopilot new, on and paused. It changed three times during this work; this is the state of 81d38876.

## Decide first
1. **Order of the job page.** Master: tailoring strip, facts, About this job, Save, You have. The real page has facts, About this job, tailoring, You have, Checked against, Save. That order was asked for in PLAN.md at 9:45 PM ("At 1440 x 900 its heading and first lines show without scrolling") and tests guard it. In the master the heading of About this job still shows at 1440 x 900.
2. **Install the search filters?** origin/search-filters-1230 (85a4ddec) has them, the live count and any distance from 1 to 250. Without it: no "More filters", no count, only 10, 25, 50 and 100 miles.
3. **Applications for people without Pro.** The master makes it everybody's own tracker. Today the switch `WHO_CAN_USE_JOBS` at the top of `assets/jobs.js` gives the list to Pro only. Opening it is a business decision, not a look.
4. **Autopilot tab for everybody.** The master shows it to 10-pack and no plan, with an offer. PLAN.md: the whole tab still waits for the server's `autopilot: true`.
5. **Things the master has no place for:** All / Near you / Remote, kinds of work, "Checked against", Select and delete resumes. Each needs a yes or a place.

Answered since the first version of this list: the tailoring sentence now says "can show", saved jobs and the search on the board have their place.

---

## 1. Frame, bar and phone layout
| Part | Where today | Change | Already there |
|---|---|---|---|
| Flat navy bar instead of the tall band | `assets/dash-bar.css:4-24`, `--band` also `:59-61`; `assets/glide.css` (colours, radius, shadow) | Band goes, page title dark on light, 26px Figtree. Every rule that makes titles light on the band goes with it (`:12-19`) | One title class for all tabs (`.page-h`, `.jf-head`) |
| Serif titles | `--f-disp` in `assets/ats-tokens.css` | Override inside `.dash` only. The website uses the same token | Figtree is loaded |
| Tabs with icons | `account.html:80-86`, script `:87-150` | Add 4 icons. Keep the script | Sliding pill, arrow keys, kept numbers |
| "10 sent, 1 interview" in the bar | `account.html:151`, `assets/jobs-page.js:226-230` | Master hides them, the jump box stands there | |
| Plan badge | `account.html:152`, `paintPlan` `:1158-1230` | Look only | Pro, pack, free, and "Pro is paused", which the master lacks |
| Account menu | `assets/account-menu.js:115-155` | Add name line with what is left, My answers, Job search | Who is signed in, Escape, focus back |
| Phone tab bar at the bottom | `assets/dash-bar.css:58-68`, `assets/job-feed.css:117-125` | Tabs move to the bottom, blue number on the icon | Hidden while a job is open: `data-job` is set by `single()` in `assets/job-feed.js:111` |
| Page change 180 ms | `account.html` `fade()` `:104-111` | Nothing | Same time already |

Watch on a phone: the bottom of the screen already holds the main button of a job (`--jf-dock`, `job-feed.js:639`), the line about running applications (`.ap-bar`, `assets/apply.js:333`) and the toast (`account.html:461`, `:1445-1460`). All three need the height of the new tab bar and `env(safe-area-inset-bottom)`. The keyboard on a phone must not push the bar over a field.

**Must not get lost:** numbers above 999 ("999+", full number for screen readers), the tab's aria-label ("Applications, 2 need you"), Autopilot tab missing without a jump, the page of one job and the editor (`#edit/`), which take the whole screen, first paint without a flash (`:34-72`), `resting` notice, "We could not load your plan", `is-stuck` after 12 seconds.

## 2. Jobs
| Part | Where today | Change | Already there |
|---|---|---|---|
| List and job scroll on their own from 901px | `assets/job-feed.css:114-116`, `job-feed.js:382` `choose`, `:369` `leave` | Fixed height, title and button sticky inside the card. `choose()` scrolls the window today and must scroll the card | Main button already stays in view |
| Rows | `job-feed.js:313` `rowOf`, `job-feed.css:14-33` | Three short lines, match and miles on the right, blue dot "New today" | Date and miles are sent |
| "1 to 7 of 21 jobs" under the list | `job-feed.js:329-359` | New. A press goes one screen down, at the end back to the top. A page is 30 jobs, so it has to load the next ones on the way: today "Show more (N left)" | `more()` `job-feed.js:212` |
| Sort as a dropdown | `job-feed.js:344-347`, `choice()` `:320` | Newest, Best match | Both |
| Sort by **Closest** | | **Server.** Only `best` and `new` exist (`core.mjs`, action `list`). A page is 30 jobs, so sorting in the page would be wrong | `miles` is sent |
| Press selects at once, arrow keys, J and K | `job-feed.js:313`, `:382` | New. Off while typing, in a dialog, in the select | |
| Chips under the title, press opens the search | `job-feed.js:293` `chips` | One sentence becomes chips | All values |
| Facts with icons | `job-feed.js:444` `facts` | Icons, "Not listed" in grey stays | |
| Tailoring strip | `job-feed.js:580` `offerFor`, `:590` `lift`, `:599` `actions`; `job-feed.css:49-76` | Two bars become one strip with blocks. The same size in every plan, on and off (PLAN.md, "Nothing moves") | Three cases, switch, study line, price by plan |
| 0 left this month | `job-feed.js:556` `wants`, `:574` `deal`; `account.html` `offer:` in the Jobs part | Tailoring off by itself, "$1 until Jan 19", button "Tailor for $1 and apply" | The price is known. That the switch starts off, and the date, are new |
| Circle on the button | `job-feed.js:515-552` | Colours only | Real steps |
| Undo in the small message | `account.html:1445` `say(text, actions)` | Use it for Save | Undo exists for other actions |

**Needs the server**
- Sort by distance. Nobody has written it yet.
- `about: { start, duties }` is written on search-filters-1230, not installed. Until then the page cuts it from `needs.posting`.
- **Years, licences and degree as facts.** The server on main counts them in its number and stopped sending them as lines. The page now reads the years from the posting's words (`yearsIn`, `job-feed.js:439`). "License" no longer shows at all. **Once `about` is installed, "Experience" goes too:** the page then no longer asks for the posting's words. The server should send `years` and `license` in the same answer.

**Not in the master, must stay**
- All / Near you / Remote with numbers; "Kind of work" buttons (new from main, up to 6); "No saved resume shows this work yet".
- Free: 3 a day, "That was your last free job today", "N more jobs fit", Go Pro.
- No resume yet; the list is being filled; nothing fits, with wider search and other titles; "Show more (N left)"; "Only 2 jobs fit".
- The job closed; could not check if it is open; not one of today's free jobs; "They only list what they ask for"; few details in this posting; Similar job; Below or Above the level.
- Server away, too often, busy, signed out, offline, "Still loading", "The list did not change".
- Checked against (another resume), "I have done this" with where and when, Change and Take back.
- A sent job stays in the list with its state; "3 applied" rows; coming back from Tailor to the right job.
- Circle: in line, kept for tomorrow, type the code, stopped, unknown, no answer from our server. The master shows only running, question and sent.
- Titles over 60 letters, no company name, no town. Match read aloud as "Strong match, 88%".

## 3. Change search
Today: a form in the page, `assets/job-feed.js:222-291`, styles `assets/job-feed.css:87-95`. Master: a dialog with a live count.

**The server part is written but not installed:** origin/search-filters-1230 (85a4ddec). It is not in this join, because the live server does not have it. Measured there on 1.17 million jobs; PLAN.md ("SEARCH FILTERS", "ANY NUMBER", "ONE RESULT FOR EVERYTHING", "EMPTY CITY") says what to show.

| Part | Exists today | With search-filters-1230 | Still missing |
|---|---|---|---|
| Jobs as tags | Yes, from main: up to 6, Enter, comma, pasted list, 60 letters | | The look. The master stops suggesting at 5; the limit is 6 |
| "Your resume also fits" | Sent only when nothing fits (`offer`) | same | **Server:** send the titles from the resume always |
| Place, near / remote / both | Yes, with towns suggested while typing | | Keep the suggestions, the master has none |
| Distance, typed, 1 to 250, minus and plus, slider | 10, 25, 50, 100 | Any whole number from 1 to 250 | Autopilot still takes only 10, 25, 50, 100 (`autopilot-rules.mjs`, not in this repo) |
| Lowest pay, typed, up to 400 an hour or 900,000 a year; hour and year convert | A number field and a choice | | Only the look and the converting |
| Empty city | "Type your city and state" | | In the master it is allowed: then only remote jobs count. The server says no (`place`) unless the search is only remote |
| Keep jobs without pay | Always kept | `keep_no_pay` | |
| Hours, level | | `hours` (full, part), `level` (entry, lead, manager, director) | |
| Posted | | `days` 7 or 3 | Do not show "Today" |
| Shift | | exists | Do not show: only 12% of jobs say it. The master no longer has it |
| Never show | | `never`, up to 30 | Say that it checks company and job title only |
| Live count, per job | | `action: "count"`, 300 ms after the last move | |
| "Posted date hides 5 jobs", Change | | `hides`, `back` | Never for distance |
| Best right now, 3 jobs | | | **Server:** `count` sends numbers only. PLAN.md wants the same result behind the count and these three, so the call has to send them |
| "Not listed" on a card | | `unlisted` for each job | Its place in the row is not in the master |
| Start over | "Clear my search" with Undo | | Keep Undo |

While the live server does not know the filters, the button "More filters" must not be there. The page has to learn that from the server's answer, not from a date.

**Must not get lost:** first visit without any search (no Cancel, other words), filled from the profile, all field errors with `aria-invalid`, place not found, not saved, signed out meanwhile, a slow list that may not close the form.
**Fault in the master:** opened, the focus stands on the close button; it belongs on the first field or the title.

## 4. Applications
| Part | Where today | Change | Already there / missing |
|---|---|---|---|
| Board, 4 columns, stacks, Past | `assets/apps-board.js:37-98`, `assets/apps-board.css`, `assets/jobs-page.js:178-235` | Grey columns, flat cards | All data |
| "2 need an answer from you. 5 to follow up." | `account.html:200` `#appsSay` | Real counts, other words for 0 and 1 | Counts exist |
| Needs you: "Answer now", "Enter the code" | `assets/jobs-page.js:176-188` | Look | Exists |
| "Follow up" after 7 days, also on the closed stack | `assets/jobs-page.js:84`, `apps-board.js:46-59` | New rule | Today a follow-up day comes from the person ("Not yet" sets it in a week). Both must live side by side |
| Search over all columns | `account.html:221` | Moves into the title | Exists |
| Saved, a closed row | `apps-board.js` (row under the board) | Look | Exists |
| One side panel for every card | `assets/jobs-page.js:238-300`, questions in `assets/apply.js:402-470` | Did they answer, What we sent, What happened | `assets/app-panel.js` has nearly all of it and is tested, but **no page loads it**. Use it instead of writing a third panel |
| What we sent: resume, letter, answers | `apply-calls.js` `copy`, `resume` | | Exists for jobs we sent. A letter: the call has no file for it |
| What happened, with times | `assets/app-panel.js` | | No time for "They emailed you a code", "You stopped it", an offer or a no (`reports/glide-panel-1230`, Open 5) |
| "Add to my calendar" | | New: a file made in the page | Interview day and time exist |
| The note for a follow-up | | "We write the note" | A fixed text, or a **server** call. Nothing exists |
| Emailed code: who, where, how long | `assets/apply.js:542-580` | Look, running clock | All six fields are sent (`codeSentTo`, `codeFrom`, `codeTill`, `codeKind`, `codeTries`, `codeSays`) |
| Without Pro: "Did you apply?" | | New column and new note: which company page was opened, and when | Nothing keeps that today; "Apply on their site" is only a link (`job-feed.js:557`). Also needs the switch in `assets/jobs.js` |
| Phone: columns under each other | `account.html:220` `#boardTabs`, `apps-board.css:60-86` | Today a phone shows one column at a time. The master shows all | |

**Two panels in the master:** "Needs you" opens an older, plain one (no company, other close button), every other card the new one. PLAN.md wants one.

**Not in the master, must stay** (PLAN.md agrees): the page of one job (`#job/`), Getting started, Find jobs like this, "3 days late", offer first; emailed code with its time limit; "See what happened", not confirmed, stopped, kept for tomorrow, how many wait before it; Stop all; the first 3 of Needs you in full; no applications yet; the list did not load; not saved, two tabs changed the same job; 300 applications; very long titles.

## 5. Autopilot
| Part | Where today | Change / data |
|---|---|---|
| Live job with 4 steps | `assets/autopilot-page.js:345` shows "Going out now" as a line | `autopilot/log` sends `going` with title, company and state only. **Server:** the step and the match number, or the page reads the same job from `GET jobs`. The full call list (`AUTOPILOT-CALLS.md`) is not in this repo, check it there |
| Today's sends, daily limit | `:316-332` `band` | Exists |
| On / Paused switch | `:318` | Exists as a button. Paused also has to say "one is already on its way" |
| Waiting for your OK, one card at a time, Send all | `:338-414` | Exists as a list. Undo for "No": **server**, there is no call to take a "no" back. Send only after the message is gone, or leave Undo out |
| When to ask me, 3 modes | `:149-157`, words from the server | Exists, a freer mode asks for consent again |
| Rules on one card: up to 5 jobs, distance, pay, most a day; the rest under More rules | `:180-248`, a setup in steps | Exists: jobs with a level, place, distance, remote, pay, hours, shifts, match, `unsaid`, most a day, skip. A saved shift must not get lost: the master has none |
| What goes on every application, missing answers with Yes and No | `assets/apply.js:601-640`, `apply-setup.js:94` `items` | Data exists. New place. Saving is one call for all answers |
| Without Pro: "9 of your 21 jobs could be sent for you" | | **Server:** no such count. PLAN.md: leave the number out until it comes |
| "21 jobs fit. Autopilot can send 8." | `:131-148` `recount` | Exists |
| Activity with filters | `:347-357` | Exists, in separate lists. Newest 5, older ones in their own box. The counts for the filters need all of them: the log comes in pages |
| First time | `:220-300`, one screen a step | One page with four steps |

**Must not get lost:** the consent text comes from the server word for word. The text in the master is not the live one. The list "What we never do". What to do when a job does not say it (ask, skip, apply). "You could finish these" with 7 kinds (`:337-470`): signature, code, person check, account and so on. "Not sure it arrived". Permission changed. Plan ended. Take back the permission. Offline: "This is how it stood at 7:37 PM". No number for today. 60 rows. Limit reached. Keyboard: the permission scrolls into view before the box.
**Master colours:** "Start Autopilot" is yellow; PLAN.md keeps yellow for tailoring, applying and paying.

## 6. Resumes
Nearly the same page. `assets/saved-resumes.js:657-1115`, `assets/glide-resumes.css`, `account.html:242-246`, `:1301-1331`.
- Change: title, cards, buttons, the stack to the flat look. "Newest" as a green tag.
- Exists: shelf of 7, stack by month, search, window beside the page, "Tailor a new one".
- No server work.

**Not in the master, must stay:** Select and delete several, Undo and the question before it, Rename in place, cover letter, Save it as a job, Open the job, Applied / Interview, 0 and 1 resume, pictures still loading, no picture, files already deleted, paused plan, price on the tile, the note about how long files stay (word for word), the score ring when a resume has one, twins with the same name.

## 7. Plan and billing
`account.html:249-308`, `:1085-1230`, checkout window `:364-404`, codes `:1128-1156`, styles `assets/glide-account.css:1-34`, `assets/dash-plan.css`.

| Part | Exists | Missing |
|---|---|---|
| 46 of 50 left, new ones on | Yes | |
| So far: sent, tailored, interview | Sent and interview from the board, tailored this period (`usedR`) | "Sent" counts all time, "tailored" one period. Say which, or count both over the same days |
| Included in your plan, 4 lines | 4 lines, other words | "We apply for you" and "Every job that fits" only for accounts where apply and Jobs are on (`applyOn`, `data-feed`) |
| Next payment | Date and price | |
| **Visa ending 4242, expires** | | **Server:** Stripe knows it, we do not store it. Leave it out until then |
| Monthly / Yearly in the card | In a window before checkout | "Save $81" is right: 12 x 15 - 99 |
| Slider with three price bars | Slider and one sentence | Same sums. A tie (15 resumes: Pro or two packs) and "you have enough" need their words |
| I have a code | Yes | Show my code and copy it: missing in the master |
| 5 or fewer left, 0 left | Both have their words (`account.html:1172-1178`) | The amber edge of the badge |

**Must not get lost:** payment failed ("Fix my payment", open bill), canceled but still running, period over ("Start Pro again"), two packs, Pro with pack credits left, the plan did not load, paid but not active yet with "Retry now" and the session id (`:178-192`), "You have Pro. Nothing was charged.", refund terms, 10-day money-back guarantee, prices rest for a while (`rests()` `:970`).

## 8. My answers
Today a page of its own: `assets/apply.js:601-640` (`#answers`), first setup in `assets/apply-setup.js`. Master: first part of Settings, one row for each answer, changed in place.

- Exists: contact, all setup questions with their words (`extension/src-apply/apply/questions-data.js`), what is missing (`items()` `apply-setup.js:94`), where an answer came from at the first setup (`note`, `two`), kept answers, private questions, delete one or everything.
- **Server:** where an answer came from is not kept after saving. "Asked by Northgate Home" is not sent with a kept answer (only question and answer). Without it the small line stays away.
- **Server or page:** saving is one press for all (`PUT me` replaces everything). Row by row needs one save after the other and a clear "Not saved" on that row.
- The master shows "Work history", "Languages, English and Spanish". The page can read them from the resumes, but languages count only with a level.
- "22/24" must count what forms really ask, as `items()` does, not every row.

**Must not get lost:** two resumes that disagree, a half phone number or address, the standard boxes with their text, Sending without asking you (turn off), private questions are never chosen for the person, skills with years, licences with state, why they left a job, no answer from the server, answers of another signed-in person never shown (`who: user.id`, `account.html:1494`).
The master opens it for people without Pro ("That is part of Pro"). Today only accounts with apply see it.

## 9. Settings
`account.html:312-357`, saving `:874-938`, password `:1600-1620`, picture `:772-870`, styles `assets/glide-account.css:35-56`, `dash-bar.css:20-22`.
- Change: side menu with five parts, on a phone a row on top. Each part needs an address, so Back works and old links keep working (`#settings`, `#api`, `#answers`).
- Job search part: the same values as Change search. "Job you want" (`:324`) is not in the master. It starts the search of a new person: keep it or fold it in.
- No server work.

**Must not get lost:** "Not saved" with Try again and the reason, new password rules, photo upload and its errors, delete account with what goes and what stays, unused credits and running Pro named there, "deleted from" address.
On a phone the fifth part wraps to a second line in the master.

## 10. API
`assets/account-api.js:80-294`, `account.html:351-357`, `:536-556`. Exists: key, balance, credits, packs, recent calls.
- New: "20 resumes that covers" (credits by the price of one, `account.credit_cost.tailor`), an example call, always open instead of folded.
- No server work.
- **Must not get lost:** no key yet, code by email (wrong, too old, too often), a new key shown once, key stopped, buying not open yet, credits held by running calls, out of calls, payment waiting, no calls yet. `data-never-kept`: the key may not get into the remembered first frame.

## 11. Jump box
New: Ctrl K, `/`, a button in the bar, on a phone an icon. New file, nothing like it exists.
- Pages, Change search: no data needed. Leave out what this person cannot open (Autopilot, Jobs, My answers).
- Jobs: only those loaded in the page (30 at a time). For all of them a search call is needed. Until then say "in your list".
- Better than the master: applications and resumes too, both are loaded.
- `role=listbox` needs `aria-activedescendant` and `combobox` on the field; the master has neither. Focus goes back to where it was. `/` must stay typeable in fields and with keyboards that need Shift for it.

---

## How to cut the work: 6 lanes
**Rules for every lane, from PLAN.md:** never `startViewTransition` (the real page has none); a menu or panel that is open stays still while cards move; parts glide when their height changes, not with reduced motion. The checks in `look/tests/` have to pass on the real page too: `sm`, `mo`, `st`, `lf`, `lo`, `ci`. They are written for the master's own names (`#det`, `#c0`), so each lane has to carry over the ones of its part.

**Before them, one short job (half a lane, alone):** in one commit
1. Move the search form out of `job-feed.js:222-291` into `assets/job-search.js` and its styles into `assets/job-search.css`.
2. Move the plan code (`account.html:1038-1230`) into `assets/plan-page.js` and the settings code (`:712-938`, `:1600-1620`) into `assets/settings-page.js`.
3. Put colours, radius, type and button sizes of the master into `assets/glide.css`. Titles dark, band off.
4. Empty places in `account.html` and entries in the version list (`:36-41`) for `job-search`, `plan-page`, `settings-page`, `answers-page`, `jump`.

All tests must stay green after it. From then on **only lane 1 touches `account.html`, `glide.css` and `dash-bar.css`**; the others ask for a line there.

| Lane | Files | Tests | Parts | Waits for |
|---|---|---|---|---|
| **1 Frame** | `account.html`, `glide.css`, `dash-bar.css`, `account-menu.js`, `jump.js`, `jump.css` | dash-joined, dash-all, dash-check, first paint | 1, 11 | nothing |
| **2 Jobs** | `job-feed.js`, `job-feed.css`, `tile.js` | job-feed-page, premium (job, bars, circle), about | 2 | order decided |
| **3 Search and server** | `job-search.js`, `job-search.css`, `supabase/functions/_shared/job-feed/*`, `migrations/`, `server/job-feed/*` | job-feed, match-number, job-types, new job-search | 3, sort by distance, `about`, facts | search-filters-1230. It has its own `scripts/test-about.mjs`: the same name as ours, another test. Rename one |
| **4 Applications and Resumes** | `apps-board.*`, `jobs-page.js`, `app-panel.*`, `apply.css`, `job-page.*`, `saved-resumes.*`, `glide-resumes.css` | applications-page, stacks, app-panel, job-page, glide-resumes, saved-resumes | 4, 6 | nothing |
| **5 Autopilot** | `autopilot-page.*`, `autopilot-early.js` | autopilot-page, autopilot-look | 5 | the step of a running job |
| **6 Account** | `plan-page.js`, `settings-page.js`, `answers-page.js`, `account-api.js`, `glide-account.css`, `dash-plan.css`, `apply-setup.*` | glide-account, dash-plan, apply-setup | 7, 8, 9, 10 | the short job |

For 5 lanes, give lane 5 to lane 4: both are mostly colours and share the flat list style.
`assets/apply.js` belongs to nobody alone: lane 4 needs its sheets (`:402-470`), lane 6 its answers (`:601-640`). The first job should move the answers into `answers-page.js` too.

Join order: 1, 6, 4, 5, 2, 3. Each lane keeps its own test files. Tests that name colours or the band (`premium`: faults, `applications-stacks`: band, `glide-account`: contrast) change with the lane that changes the look, never the ones that check words, prices, states or calls.
