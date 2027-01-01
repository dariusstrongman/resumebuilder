# What a new, impatient person runs into

Walked on demo/all at 2423dc5e, at 1440x900 and 390x844 (768 for the week-later pages). First with nothing read, skipping all text, only wanting a job. Then again as a picky designer. Everything below was seen on the screen. Worst first.

## Where I stopped, hesitated or pressed the wrong thing
1. Typed "warehouse" in the first box and pressed Enter. The word became a tag and nothing else happened. I waited.
2. Got jobs. Looked for Apply. Saw one gold button, "Tailor my resume for this job, $1", and pressed it, because it was the only thing to press. I landed on a checkout page. I wanted a job.
3. Went back, scrolled, found "Apply on their site" under the fold. Pressed it, came back: nothing in the app knew I had applied.
4. Added my resume, pressed the gold button on another job. It asked "Use the job you just picked?" I had just picked it. I pressed Enter and got the old job, and no resume.
5. Paid $1. "Ready to send." Nothing on that page lets me send it.
6. Went Pro. Chose Monthly, pressed Go Pro, and was asked Monthly or Yearly again.
7. From there on it was easy: Apply, four answers, Send, Sent.

## Fix first

### 1. The demo strip: "A week later" is dead after any other search
- **Seen:** new person, search "warehouse, dallas", press "A week later". The button does nothing, for good. The server log says `Cannot read properties of undefined (reading 'company')`. The person is left half changed: Pro badge, 3 free jobs, no resume. On a fresh start, without a search first, it works, so the tests do not see it.
- **Also:** later searches lose jobs. "electrician, dallas" after "warehouse, dallas" gives 99 jobs. It should give 397.
- **Why:** the first search also stocks one or two of every everyday title (Store Manager and Electrician are in that list) and marks those titles as done, so the real stock is never made.
- **Fix, tried and it works:** `scripts/demo_jobs.mjs`, `stocker`. Give `add` one more argument, `mix`, and put it in the key: `[title.toLowerCase(), remote || at.name + at.state, mix || ''].join('|')`. The EVERYDAY line then calls `add(t, at, ..., false, false, 'mix')`.
- **And:** if a switch fails, the strip must say so. Now it is silent. Add "search first, then A week later" to `scripts/test-demo-week.mjs`.

### 2. Tailor: "Use the job you just picked?" has the wrong answer ready
- **Seen:** press Tailor on job A, go back, add a resume, press Tailor on job B. The window does not name either job. The cursor is on "Keep what's here", so Enter keeps job A. The resume from the account is then not loaded either: the page says "Add your resume to continue" although it is saved. Somebody can pay $1 for the wrong job.
- **Fix:** `assets/tailor-workspace.js`. Do not ask at all when the person just pressed Tailor on a job and the posting on the page came from the dashboard too: use the new one. Ask only when they typed or changed the posting by hand. When it asks: name both jobs, and put the cursor on "Use this job". When they keep the old one, call `ownResume()` before the `return`, so the saved resume is there.

### 3. Jobs: no way to apply is on the screen
- **Seen:** without a resume, the one filled button is "Tailor my resume for this job, $1". "Apply on their site" starts at 938 px on a computer (856 are visible) and at 1009 px on a phone (697 are visible). After buying, Apply takes the top place, which is right.
- **Fix:** keep the gold button. Put "Apply on their site" next to it, as a plain outlined button: in the job's head on a computer, in the bar at the bottom on a phone. Then take it out of the lower row, so it is there once.

### 4. The search box at the top says "Nothing found" for a job title
- **Seen:** the box says "Search jobs or jump to a page". A new person types "warehouse": "Nothing found. Try a job title or a company." With 652 such jobs in Jobs. The same with "forklift" a week later.
- **Fix:** `assets/jump.js:39`. When nothing is found, show one row that can be pressed, "Find warehouse jobs". It opens Change search (or the first search) with that word filled in. The sentence "Nothing found" goes.

### 5. After paying: "Ready to send", and nowhere to send it
- **Seen:** `success.html`, both widths: five buttons about the file, none about the job.
- **Fix:** when the order came from a job in the dashboard, show "Apply on their site" next to Download resume PDF, with the job and the company named above: "For Warehouse Associate at Oak Ember Associates". For a Pro person: "Back to this job", where Apply is.

### 6. Phone: "0 of 3 free jobs left today" and "You still have 2 free jobs today" on one screen
- **Seen:** open a locked row, then open two free jobs, go back. The locked row is still open with the old number.
- **Fix:** `assets/job-feed.js:450` (`proPart`). Redraw the line, or close the open locked row, whenever the day's count changes.

### 7. Applications: "No applications yet." right after I applied
- **Seen:** a free person presses "Apply on their site" and comes back. Applications is empty and says nothing of it. The question "Did you apply?" exists (`assets/jobs-page.js`), but only where the list is open to the person. After one purchase the same page says something else: "Want one list for every job ... It is part of Pro."
- **Fix:** after they went to a company's page, never say "No applications yet." Show the Pro line from the start, the same one in both cases. Whether a free person gets "Did you apply?" is the owner's decision.

## Then

### 8. First search: Enter does not search
- **Seen:** city filled, job typed, Enter: the word becomes a tag, the page stays. In the city box Enter does search.
- **Fix:** `assets/job-search.js`. Enter in the job box: with the city filled, take the word and search. With the city empty, take the word and move the cursor to the city box. A comma still makes a tag.

### 9. First search: the red line stays while I fix it
- **Seen:** press Show my jobs with nothing typed, then type. "Type the job title you want" stays red under a box that has a job title in it, until Enter.
- **Fix:** take the red line away at the first letter typed.

### 10. Go Pro asks the same question twice
- **Seen:** Plan: Monthly or Yearly, then Go Pro. A window asks Monthly or Yearly again.
- **Fix:** from the Plan page go straight to checkout with what is chosen there. The window has two things the page lacks: "Past months are not refunded" and "10-day money-back guarantee". Move them under the price on the page. Keep the window for other places that offer Pro.

### 11. The green "You have Pro" bar never leaves
- **Seen:** it stays on every page (Applications, Resumes, Plan, Settings) and after every refresh in that tab. On a phone it is the first 100 px of each page. There is no way to close it.
- **Fix:** `account.html:784`. Show it once, on the page they land on. Gone at the next page, and give it a close button.

### 12. The order of the list changes when they pay
- **Seen:** free: "Best for you". After paying: "Newest". The 95% jobs they saw locked, and paid for, are not on top.
- **Fix:** `assets/job-feed.js:112`. Start with "Best for you" when there is a match number, Newest when there is none. What the person chose wins.

### 13. Small things
- **The uploaded file is called "Pasted text" on Tailor**, on a phone. It was resume.pdf. Show the file's name.
- **The posting on Tailor starts with its title twice:** "Warehouse Associate at Oak Ember Associates, Dallas, TX", then "Warehouse Associate at Oak Ember Associates".
- **Demo only:** the finished resume for Oak Ember Associates lists "What you get" as a skill. `needsOf` in `scripts/demo_all.mjs` takes the next heading for a requirement. `scripts/demo_week.mjs:46` already leaves it out the same way: `/years|what you get|insurance|paid time/i`.
- **Demo only:** the phone number in "What was sent" (214-555-0142) is not the one in the uploaded resume. It looks as if we sent a wrong number. Take it from the resume, or say "made up" there.
- **Phone:** the three small search buttons (Warehouse, 25 miles, Any pay) are 31 px high. Make them 40.
- **"Waiting its turn"** shows for the first and only application. Say "Starting".
- **Success page:** "Edit this resume" and "Open in the builder" look like the same thing twice. Keep one.

## What is good, leave it
- The first screen: two boxes, one button, nothing to read.
- A picture instead of a resume: one sentence, one button, right there.
- A locked job: what it is, the price, what is still free.
- Apply as a Pro person: four short answers, Send says which one is missing, then what was sent, word for word.
- A week later, at 1440, 768 and 390: I knew at once what needed me.
- No sideways scrolling and no cut words on any dashboard page I opened at 1440 and 390. No weak text color found there.

## Ideas, not asked for
- The first job opens by itself and uses 1 of 3 before I press anything. That is decided, so this is only a note: I noticed, and it felt taken. Words could help: "Opened for you".
- "652 jobs for you" with 3 to open. "652 jobs found" promises less.

## Second look
Same walk again on fresh demos, 1440 and 390, after walk went through the list (walked on 2c821896 and 07c3ece6, a short look at cc837250).

**All 13 points are fixed.** What I saw now:
- Enter goes from the job to the city and then searches. Two boxes, Enter twice, 652 jobs.
- "Apply on their site" stands next to the gold button, on the screen at both widths.
- Typing "warehouse" in the top box gives "Find warehouse jobs".
- Tailor takes the job I pressed without asking. Only after I changed the posting by hand does it ask; it names both jobs, and Enter takes the new one. My resume comes along, with its file name.
- After paying: "For Order Picker at Lantern Hill Associates", and "Apply on their site" right there.
- "A week later" works after any search, in about 1 second.
- Go Pro goes straight to checkout. The green bar is gone at the next page. Best for you stays on top.

**Two things came up in between, and walk had them already:**
- Skipping the second Go Pro window also dropped "Pro renews until you cancel". That was a hole in my own fix. Now the Plan page says "Renews each month until then", and each year for yearly.
- Press Apply, add a resume there, and go on to the next job at once: the application was lost and the job sat under Saved, though the screen said "Applying". This was older than today's fixes. Now it is kept, 4 of 4 tries.

### Still open
1. **Apply, then a refresh within about a third of a second, still loses the application.** 3 of 3 tries at 0 to 0.3 seconds; at 0.5 seconds it is kept. The button already says "Applying", and afterward nothing says that it did not start. Fix: `assets/apply.js`, write the note for this tab (`noteGoing`) at the press, before the row of the job is made, and let `wakeUp` make the row if it is missing. Or ask before leaving the page for that moment.
2. **`scripts/test-jump.mjs` still fails: 13 of 243.** The three "box, pro" ones are new: they wait for the old sentence "Nothing found. Try a job title or a company.", and everything after them in that part is not checked. The test needs the new "Find ... jobs" row. The others failed before this list too.
3. **`scripts/test-job-search.mjs` fails, before and after these fixes alike.** In the part I compared (390, shard 0/4) the same five checks fail on both, so it is not from this list. Somebody should find out whether the page or the test is wrong.
4. **Small, phone:** the note under an estimated pay runs over five short lines in a narrow column. Give the pay the whole width there. The estimate itself is clear: its own color, and the word "estimate" each time.

Passed on 07c3ece6, before the pay estimates were joined: test-dash-plan (636), test-apply-quick (15 at each width), test-demo-week (46), test-demo-phone (125), test-demo-mail. Not run again after that.
