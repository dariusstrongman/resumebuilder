# The new-person dashboard demo: what is left (12-31 evening)
Read scripts/demo_all.mjs first: `node scripts/demo_all.mjs 4800` serves the dashboard of a brand-new, made-up person, with stand-ins for orders, sign-in and checkout. Branch demo/all holds the joined truth. This repository is PUBLIC: only made-up people, no keys, no real names, no notes about customers or about how the company works inside.
Nothing here goes live. Never push main, never open a pull request, never force push, no database or server change, no connector tools, no paid services, no questions. Git identity: selfoperate-dev / selfoperate-dev@users.noreply.github.com. Chromium: /opt/pw-browsers/chromium, `pip install playwright`, never `playwright install`; for node use a playwright package that fits it.

## Decided
- A new person lands on Jobs with the search in the middle. 3 free jobs a day; the first opens by itself and counts; the rest are locked and say so calmly.
- "Your resume": UPLOAD ONLY (PDF or Word, choose or drop). No text box or paste anywhere in the dashboard, not even after a failed file. A failed file gets one plain sentence saying what is wrong and what to do, with Choose another file right there: a picture or scan, locked, too big, wrong kind; our own failure says it is on our side and offers Try again. The public Tailor and grader pages keep their paste boxes, untouched.
- Free for every plan. View, Replace, Delete. After adding, match % shows on the jobs and Tailor is filled in.
- Empty search: never send people to other job sites; widen and show the closest jobs, say plainly what was widened; never suggest an odd title for a normal one (purchaser must not give a warehouse merchandiser).
- Plain words, few words, American English, no em dashes, 12-hour times, one filled button per area. Simple does not mean emptied out.
- Nobody reads instructions: every screen must work for someone who skips all text.

## Jobs
| Agent | Does |
|---|---|
| upload | Branch demo/upload. Finish "Your resume" as decided. In the demo only, also keep the original file in memory so View shows the person's own layout (PDF as it is; Word as well as it can be shown), and write docs/demo-1231/original-file.md: what real private storage would take (place, size limit, access rule, deletion with the resume and the account). Keep the wip SQL and server files as they are unless they are wrong; nothing is applied. |
| search | Branch demo/search. The empty search as decided, then 40 searches people really type (misspelled, slang, tiny towns, zip codes, remote), each must give believable jobs or an honest closest match. |
| walk | Joins demo/upload and demo/search into demo/all every 20 minutes and keeps it running. Walks everything as the new person, 1440 and 390: Jobs, open, locked job, Applications, Apply (practice), Resumes, Tailor, search box, account menu, Settings, Plan, sign out and in, refresh, back. Fixes what is broken, unclear or dead. Looks at every picture at 100 percent. At the end: docs/demo-1231/RESULT.md, plain words: what to look at first, what changed, what is still weak, what needs the owner's decision. Last line WALK DONE. |
