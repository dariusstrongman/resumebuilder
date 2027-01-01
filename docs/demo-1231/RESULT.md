# The new-person demo: where it stands

Start it: `node scripts/demo_all.mjs 4800`, then open http://127.0.0.1:4800/
(Once per computer first: `npm i --prefix .job-feed @electric-sql/pglite`.)
Everything in it is made up. Nothing is live, bought or sent.

## Look at this first
1. **Jobs, as a new person.** Type a job and a city, slips and all ("nurce", "Dalas, TX"). The first job opens by itself and counts as 1 of 3.
2. **Open any job.** Every job is open on a free account now, with the $1 Tailor button ready.
3. **Resumes: add a PDF or Word file, then View.** It shows the person's own layout. Jobs then shows a match %, and Tailor is filled in.
4. **"See it as Pro" in the strip, then Apply** on a few jobs in a row. What needs an answer waits under Needs you in Applications.
5. **"A week later" in the strip:** applications moving, an interview, a question, a no, a closed job.
6. **"Their emails" in the strip.** The order, 10-pack and password emails are the live ones.

## One problem on the live site, found here
**A person who owns a 10-pack can be charged $1 by mistake.** Jobs says "Uses 1 of your 10", but Tailor only opens the box for the code and does not fill it in. Whoever just presses the yellow button goes to a $1 checkout. The demo uses the pack by itself. The fix is in `app.js` on this branch; it is worth releasing on its own.

## What changed
- **Jobs:** one free job opens, the rest are locked and say so calmly. Slips, slang and misspelled towns are read. Nothing found: the closest jobs, and one sentence that says what was widened. No other job sites.
- **Your resume:** a file only, never a text box. Every bad file gets one plain sentence and Choose another file.
- **Apply:** one press, then it runs while they look at other jobs. A lasting answer is given once. What was sent can be read afterward. Nothing goes out without Send.
- **Money:** the same words and prices everywhere, never two offers on one screen. Plan has its own Cancel Pro.
- **Pay estimates:** a job that lists no pay shows ours, in its own color, with the word estimate and where it comes from. A listed pay always wins, and no filter, match or application uses the estimate (`status-pay.md`).
- **Phone and tablet:** a layout of their own. Slow and offline moments say what is going on.
- **Fixed while joining:**
  - The match has one color in the list and in the job.
  - "Add your resume" inside a job can be pressed.
  - The Resumes page no longer jumps while it loads.
  - A resume from a PDF no longer has an empty line after every line on Tailor.
  - Tailor does not tell a member that no account is needed.
  - Change search says "Any" instead of "$Any an hour", and + starts at $15, not $1.
  - Signing out of the demo really signs out.

## After the critic
A critic who had built nothing used the demo as an impatient person (`CRITIC.md`). All 13 points are done, and the critic confirmed it in a second look:
- **Apply on their site** stands beside the yellow button, on the first screen of a computer and a phone. Before, it was under the fold, and the only button in sight cost $1.
- **Tailor on a second job uses that job.** Before, Enter kept the old one, and somebody could pay for the wrong job. It asks only when a posting was typed by hand, and then names both.
- **After paying, there is a way on:** the page names the job and has Apply on their site, or Back to this job with Pro.
- **Enter searches.** A job title in the box at the top becomes "Find forklift jobs".
- **Going Pro:** monthly or yearly is asked once, with the refund terms on the page. The best matches come first. The green bar goes away.
- **Applications without Pro** never says "No applications yet" to somebody who just applied elsewhere.
- **The demo:** "A week later" works after any search, and a switch that fails says so. The made-up tailored resume carries the name and number of the resume that was added.
- **An application could get lost, found at the end.** Somebody new pressed Apply, added a resume and went straight to the next job: the first one was only saved, not sent, and nobody was told. Fixed, and also for a refresh right after the press: kept at 0, 0.1, 0.3 and 0.6 seconds.

## What is still weak
- Tailoring for an application runs in the page: it has to stay open for about a minute. Our server could do it instead.
- "Part time" and "evening" in a search are read but not used to choose jobs, and the page does not say so.
- For somebody with Pro and no resume, "Add your resume" stands on the Jobs page twice.
- Safari was not looked at: its engine is not installed here.
- `test-job-feed-page.mjs` cannot start, and `test-job-search.mjs` fails, on main as well: both need server files that are on another branch. `test-app-panel.mjs`, `test-saved-resumes.mjs`, 9 of 273 checks of `test-jump.mjs` and one check of `test-dashboard.mjs` (a fixed icon) fail on main too.

## For the owner to decide
1. **Release the 10-pack fix by itself?** Recommended: yes.
2. **Keep the original file of a resume?** Recommended: not yet, only its words (`original-file.md`).
3. **The offer "10 resumes for $5" in the top bar** is now quiet, and hidden on Jobs and Plan. Calmer, and it may sell less.
4. **Applications without Pro:** decided and built. Everybody with an account has the list and keeps it by hand; Pro applies, updates it and reminds. Before it goes live: run `migrations/applications_free.sql` (reminders stay Pro).
5. **The first job opens by itself and uses 1 of 3.** Decided, but the critic felt it was taken from them. "Opened for you" could help.
6. **Show pay estimates?** In its own test 79 of 100 fell in or near the real pay. That also means about 1 in 5 did not. Recommended: show them, as they are marked now.

## Before any of it goes live
- The job server needs the new search files, and the changed `job_feed_fit` in `migrations/job_feed.sql`. `own_resumes.sql` is not applied either.
- The list of towns had San Francisco 32 miles out at sea. Fixed in `supabase/seed/us_places.csv`; the live list may have the same mistake.
- The order server must answer for a person's own resume before Apply can send it.
- A shared file changed for the public pages too: `assets/file-reader.js` (no empty line after every line of a PDF).
- The pages under /builder/ allow one script line by its fingerprint. A new version of `from-dash.js` needs a new fingerprint there.
- GitHub shows these commits as "Unverified": they carry the identity the plan asked for, without a signature.

WALK DONE
