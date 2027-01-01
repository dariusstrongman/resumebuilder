# The new-person demo: where it stands

Start it: `node scripts/demo_all.mjs 4800`, then open http://127.0.0.1:4800/
(Once per computer first: `npm i --prefix .job-feed @electric-sql/pglite`.)
Everything in it is made up. Nothing is live, bought or sent.

## Look at this first
1. **Jobs, as a new person.** Type a job and a city, slips and all ("nurce", "Dalas, TX"). The first job opens by itself and counts as 1 of 3.
2. **Press a locked job.** The price and when new free jobs come stand right there.
3. **Resumes: add a PDF or Word file, then View.** It shows the person's own layout. Jobs then shows a match %, and Tailor is filled in.
4. **"See it as Pro" in the strip, then Apply** on a few jobs in a row. What needs an answer waits under Needs you in Applications.
5. **"A week later" in the strip:** applications moving, an interview, a question, a no, a closed job.
6. **"Their emails" in the strip.**

## One problem on the live site, found here
**A person who owns a 10-pack can be charged $1 by mistake.** Jobs says "Uses 1 of your 10", but Tailor only opens the box for the code and does not fill it in. Whoever just presses the yellow button goes to a $1 checkout. The demo uses the pack by itself. The fix is in `app.js` on this branch; it is worth releasing on its own.

## What changed
- **Jobs:** one free job opens, the rest are locked and say so calmly. Slips, slang and misspelled towns are read. Nothing found: the closest jobs, and one sentence that says what was widened. No other job sites.
- **Your resume:** a file only, never a text box. Every bad file gets one plain sentence and Choose another file.
- **Apply:** one press, then it runs while they look at other jobs. A lasting answer is given once. What was sent can be read afterward. Nothing goes out without Send.
- **Money:** the same words and prices everywhere, never two offers on one screen. Plan has its own Cancel Pro.
- **Phone and tablet:** a layout of their own. Slow and offline moments say what is going on.
- **Fixed while joining:**
  - The match has one color in the list and in the job.
  - "Add your resume" inside a job can be pressed.
  - The Resumes page no longer jumps while it loads.
  - A resume from a PDF no longer has an empty line after every line on Tailor.
  - Tailor does not tell a member that no account is needed.
  - Change search says "Any" instead of "$Any an hour", and + starts at $15, not $1.
  - Signing out of the demo really signs out.
