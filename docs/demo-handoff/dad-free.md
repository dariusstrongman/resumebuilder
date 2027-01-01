# Lane dad-walk-free: the demo on the free plan, walked like somebody who has never seen it (01-01-2027)
Branch cloud/dad-free-0101, from demo/dad-base-0101. Walked at 1440 and 390 with a made-up resume, really pressing: find a job, tailor for $1 to the finished resume, files, their site, "Did you apply?", tracking by link and by typing, all four kinds of news with Undo, 10-pack, Pro, cancel, keep, back to free, account menu, settings, search box, Resumes, Tailor page. Back, refresh and a double press in the middle of these.

## Found and fixed, worst first
1. **We forgot to ask.** Their site opened from a saved job: the question stood only inside the panel of that one job, the board said "Did you apply? 0", and a second job wiped the first question. Now every opened job stands under "Did you apply?" until it is answered, after a refresh too; the same question is in the panel and on the job.
2. **A double press undid itself.** "Turned down" pressed twice put the job back under Applied, because the second press hit what came up in its place. Rule: the second press of a double press only counts on the button that was pressed.
3. **The resume they paid for was out of reach when they needed it.** While we ask "Did you apply?", their site is open and wants the file: the panel now keeps Open, Edit, PDF and Word.
4. **Word was missing** in the panel of a job, only PDF was there. Both now, for the letter too.
5. **Two numbers for one job**: 95% on Jobs, 96% in its panel after a refresh. One number now (in the demo; see Left).
6. **The agreement could be turned off but not on again**, and after "A week later" it was not there at all although Autopilot had worked for a week. Settings, My answers now always shows it, with "Turn it off" or "Turn it on".
7. **The search box**: "cancel" or "price" with Enter replaced their job search with "cancel jobs". It finds Plan and billing now; the job search stays as the second choice.
8. **From Pro back to free, sent applications fell back to Saved.** They stay under Applied.
9. **"Write the letter, $1.50"** for a resume already paid sold a letter but wrote both again. It says so now: "Write both again, $1.50" and "The letter comes with a newly written resume, $1.50 for both."
10. **The Autopilot note on the free Jobs page** talked about jobs marked "We can apply", which free does not show, and did not say it costs. Now: "Apply by yourself here, or let Pro do it: ... $15 a month."
11. **A bare "$1, or 10 for $5"** under "You can send it as it is" now says "Tailoring is $1, or 10 for $5", with a pack "Tailoring uses 1 of your 9".
12. **The Tailor page** (demo data): it listed "Pay: $18.00 - $22.00 an hour" as a skill, lost the company, and its report called words missing that stand in the resume.
13. "I already applied" stood twice in one panel. A job typed in by hand leads with "I already applied", not with tailoring without a posting. "You have Pro" says what is new: we can apply for you. The demo billing page names the day Pro ends.
14. Without a resume, the panel of a saved job offered only "Add my resume". Their site and "I already applied" stand there too now.

## Looked at and fine
One press from a job to the checkout, the price on the button and once more on the checkout page only. Going back without paying, a double press on the price, a refresh while the resume is written: one order, one resume. Posting and resume stay on the Tailor page after refresh and Back. The same link twice opens the job that is there. A typed job survives a refresh. Rename, open, delete with Undo in Resumes. Cancel and Keep Pro. Nothing stuck out sideways at either width.

## Left
- Live: the job server must take `job.url` in `match_posting` and answer with the number of the card (item 5). The demo does it in scripts/demo_all.mjs; the page sends the address only with ATS_ONE_YES.
- Going back from the checkout lands in the panel of the job under Applications, not on the Jobs list. It has the same buttons and price, so it was left.
- "Turned down", "They said no" and "said no" mean the same on three places.
- On the Tailor page with a pack the letter is "included" but not ticked; "Tailor my first resume" after buying a pack is also said to somebody who has one. Both are live pages outside the switches, left alone.

## Behind a switch
Every change in the shared page files (assets/, account.html) stands behind ATS_ONE_YES, so the live page stays as it is. One harmless CSS line in assets/apply-plan.css has no effect without it. The rest is in scripts/demo_all.mjs.

## Proven
test-demo-free-apps 142 of 142 (both widths), test-one-yes 63 of 63 at each width, test-demo-link freeflow and manual 74 of 74 at 1440, freeflow, free and theirs 81 of 81 at 390, test-demo-truth 36 of 36. One old expectation in test-one-yes was changed: it wanted the agreement card gone after "Turn it off"; it now stays with "Turn it on", and that is checked too. After the last edit (14) only test-demo-free-apps and test-demo-link free and manual were run again.
Not run: test-demo-phone, test-my-answers, test-autopilot-first, test-autopilot-mail and the older test-demo-link parts.
