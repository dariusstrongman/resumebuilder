# Lane dad-walk-pro: what was found and fixed (01-01-2027)
Branch cloud/dad-pro-0101, from demo/dad-base-0101. Walked in scripts/demo_all.mjs as a new person with Pro and as "A week later", at 1440 and 390. All of it stands behind ATS_ONE_YES, or is in the demo's own files, so the live page does not change.

## The list
1. Blank page on Back: fixed. The demo strip left about:blank in the history on every switch. It no longer does, and if the frame ever ends up blank it opens the dashboard.
2. "dal" + Enter takes Dallas. The same on leaving the field and on pressing the button. Wherever a town is asked.
3. The list opens at its top after the first search. It was the same on the phone.
4. An added resume fills in the last job title and the town, in Jobs and in Autopilot. Only where nothing was typed.
5. Before there is a list the line is only "Your resume is saved."
6. Autopilot takes the search as it is now at every visit. It kept the empty one from before the search. The heading says where it comes from: the search, the resume, or a question.
7. Jobs and Autopilot count the same jobs, also after some were sent. Where Autopilot takes fewer, it says why ("the 68 that match 40% or more").
8. Pro: "Tailor my resume" is on by default on every job, also for a pasted link, with "Uses 1 of your 50". The button says "Apply". Autopilot says the same.
9. "Best for you" goes by the match, from high to low. This is in the demo's server only: live, newness and other things still count in the order.
10. Autopilot setup: one line says what it is set to, with "Change" for the rules and when it asks. Then two taps (work permit, sponsor), the reply address if you like, Start.

## Also found and fixed
- Standard box ("my information is true"): one tick for this and all applications, instead of two ticks.
- "Authorized to work without sponsorship" is not asked again when both halves are known.
- The demo's Autopilot went on sending in "Always ask" and "Ask only when unsure". Now the jobs wait under "Waiting for your OK" (three at a time), go out after "Send it", and that is seen at once. Only the demo's stand-in was wrong here; the live server was not looked at.
- "It goes out when you press Next" stood over a button called "Use this". And "You press Send" was not true after the first application.
- "They asked a question" had only the button "I answered". Now "Read it", and the question is in the panel, once.
- Autopilot's list of today named no company: four times "Store Manager".
- "It applies to jobs or from home" is not shown before there is a job and a place.
- See proof says what the company's page said, and names the resume once.
- "Add a resume to see" under What they ask for, although there is one.
- "A week later" took 4 seconds without a sign, and a press in that time was lost. Now it says "One moment".

## Old expectations that changed
- test-demo-link, part pick: a resume that fits well went out as it is. Item 8 says tailored, so the test now says that too. If the owner wants good ones sent as they are, take out handled() in job-feed.js and the ATS_ONE_YES part where s.own is set in apply-plan.js.
- test-autopilot-first opens "Change" before it looks at the rules. test-demo-link has --port, so parts can run side by side.

## Left
- The follow-up email has a blank "one thing you have done that fits this job". It could be filled from the resume.
- The reply address needs its own tick, as it lets us read those replies. The one agreement does not cover that.
- The tick for the standard box says yes for all applications at once. Before this goes live, someone should check those words.
