# apply: status (12-31)
Branch demo/apply. Nothing live. Everything against the stand-ins, made-up companies only.

## How it goes now, as a new Pro person
1. Open a job, press the yellow button once. It says **Apply**, or **Tailor and apply** when tailoring helps and is included. Without a resume it asks for the file and goes on by itself.
2. They stay on Jobs and press the next one. The button becomes a circle that says where it stands; the list and Applications say the same.
3. Everything that waits stands under **Needs you** in Applications. One screen has all open questions of a company. After Send the next waiting one comes up in its place, with a line that says so.
4. A lasting answer (work permit, sponsor) is given once: other companies waiting with the same question get it too, later ones are not asked. Questions about one company, health or the past are never shared.
5. **Sent** shows at once what was sent: the resume and every answer. It stays in Applications.
6. Free: **Apply for me** (Pro) beside "Apply on their site" opens one calm window: what we do in three lines, $15 a month or $99 a year, See Pro or Not now.

## What changed
- Their own uploaded resume can be sent. Before, a Pro person with only their own resume had no Apply at all. In the demo the very file they uploaded goes along.
- "Tailor and apply" no longer leaves for the Tailor page. It runs in the page, never opens a checkout, and the number left goes down by itself. If it fails: Try again, or Use my resume as it is.
- The long list of questions no longer comes before the first application. Autopilot still opens it, and My answers still has all of it.
- A reload while it tailors goes on and makes one resume, not two.
- The demo strip's companies ask: 1st job permit, sponsor, start date; 3rd also a "why"; 5th emails a code (its "Find it in Gmail" page shows the made-up code; any 8 characters work).
- Repaired: the shared test server stopped every test that uses a page address (w.page). One line in scripts/dashboard_world.mjs.

## Decided here
- "Practice" means the demo's stand-in: it looks like the real thing, and the demo strip says nothing is sent. The separate test mark of the apply server ("Test, not sent") is untouched.
- Nothing is sent without pressing Send. The "without asking me again" box stays off in the demo.

## For going live, later
- The order server must answer get_resume for a person's own resume too, with the original file (see original-file.md). Until then a live person's own resume cannot be sent.
- window.ATS_APPLY_LAUNCHED turns on the free "Apply for me" button. It is set in the demo only.

## Still weak
- While it tailors (about a minute live, 5 seconds here) the page must stay open. It says so. Our server could do it instead.
- Reloading in the very instant of the press can leave it on "Tailoring your resume" for up to 3 minutes before it offers Try again.
- For a free person both Apply buttons stand under the text about the job, below the fold on a small screen.

## Checked
- scripts/test-apply-quick.mjs (new, the whole story at 1440 and 390): 30 of 30. Apply page 258, final 168, break 112, setup 238, My answers 306, money 63: all pass, in Chromium. (One page check failed in the full run because a version tag had the word apply in it; the tag is gone and that part passes again. The full run was before the last merge; after it the quick, money and whole-way parts were run again.) Safari's engine is not installed here, so it was not run.
- Fails on demo/all without this branch too, not touched: two parts of test-own-resume.mjs (sign out, deleted in the dashboard), and "and never under Applications" in test-applications-page.mjs.
- test-job-feed-page.mjs cannot start: it needs facts.mjs, which is not in this repository. test-apply-sheet.mjs needs the real server and was not run.

LANE COMPLETE
