# Demo: new suggested answers (branch demo/new-answers, from demo/all e0368948)

Made-up person and companies only. No AI and no key: scripts/demo_suggest.mjs holds the answers, in the same shape as the real writer (branch suggest-answers-0101, server/suggest/suggest_answer.mjs, frozen at 3f22af65).

## Done (written, syntax checked, NOT yet run in a browser)
- scripts/demo_suggest.mjs: all answers below and their taps. Only for the demo person's own resume (MINE).
- assets/apply.js, suggestion part only: a Skip button beside "Write my own" in the tap box; a second tap works through the same box; taps are kept for the next company except the reason and a skip; lasting(), saidBefore(), keepSaid().
- assets/apply.css: .ap-tap__end (the two buttons under the taps).
- scripts/demo_all.mjs lines 62-72: demoWhy has two written questions, new sets demoPeople and demoSkill, new order.

## Left
1. keepSaid(x, what) is NOT called yet. Call it in answered(x, what, key) in assets/apply.js, where every answer passes. saidBefore() then puts the answer first at the next company.
2. Test it: remembered at the next company for customer service, strength, difficult person, "experience with X"; never for why, never a text that names the company.
3. scripts/test-demo-link.mjs: part "suggest" expects the old why text at once; now one tap comes first. Parts "tap" and "taps" must still hold (Python: "I've used Python on my own project, a resume website."). Add parts: customer service with 2 taps, skip, strength, difficult person, remembered at the next company. Also run scripts/test-demo-week.mjs, scripts/test-demo-truth.mjs, tests/better-wording.test.mjs (they may count on the old order of question sets).
4. Pictures at 1440 and 390 of each tap, the answer, another answer, and the remembered one. Look at them at 100%. Check that five choices fit at 390.
5. account.html holds file versions ('apply.js': '0101yes' and so on, line 47). Raise those of apply.js and apply.css when this is merged, else a browser keeps the old files. That file was not ours to change.
6. Read all answers below once more with fresh eyes; the third ones are the weakest.

## Question order (agreed)
ASKING = demoFirst, plain, demoWhy, demoPeople, plain, demoCode, demoSkill. The first job has no written question, the second goes by itself, no job has more than 2 written ones.
- demoWhy: why do you want to work with us + customer service
- demoPeople: a difficult person + greatest strength
- demoSkill: experience with training new people
- innWords (pasted link 1003): scheduling + why, as before. The real form (KINDS.evio) is untouched.
Stay out of the Autopilot tab, the free buttons and tracking: somebody else works there.

## Tap rules
- At most 2 quick taps, a few optional words, Skip where an honest answer is possible without it. A difficult person has no Skip: without a story nothing is written.
- Customer service: first what comes up a lot, never the plain service. Second, what they do about it, only when neither the resume nor their words say so. Explaining and regulars need no second tap.
- Strength: the tap is their own claim; the fact beside it comes from the resume and never claims to prove it.
- Why: the reason is the tap. Never invented, never kept for the next company.
- Two short sentences. No dash. Never "I already ..., so I want", "I'm someone who", "little ones", "most", "always", their own gap ("that would be new for me"), or a feeling they did not tap.
- "Show me another" gives a really different fact or reason.

## How to check
- node --check scripts/demo_suggest.mjs
- node scripts/demo_all.mjs 4901 (a free port, never 4800), then node scripts/test-demo-link.mjs PICTURES --only suggest,tap,taps [--width 390]. It needs Playwright (env PLAYWRIGHT = path of the package).
- The writer's own code check can read the demo texts too: faults() of suggest_answer.mjs on branch suggest-answers-0101.

## Traps
- What the demo writes stands with a curly apostrophe; compare with that.
- D.taps is newest first, kept taps come after it, at most 4 go along.
- Kept taps make the question skip its tap in a test that did not start with a new person.
- The form's own "Skip, they do not need it" is another button than the tap's "Skip, just suggest one".
- The set of questions follows the order of applications, not the company.
- MINE needs every line of the demo resume it names; a changed resume gives no suggestions.

## The texts, word for word

### Why do you want to work with us? (Front Desk Helper, Harbor Sample Inn)
- Tap: What is your main reason for this job? (I want to learn more / Closer to home / Better hours / A step up / I like this kind of work) + Skip
- I want to learn more
  - I run a store with a team of 12 right now. I’d like to learn front desk work at Harbor Sample Inn.
  - I’ve worked in stores since 2020. I want to learn something new.
  - I train 4 new people a year at my store. I’m ready to learn something new myself.
- Closer to home
  - I manage a store in Dallas now. I want to work at Harbor Sample Inn because it’s closer to home.
  - This job is closer to home for me. I have 6 years in retail, and I lead a team of 12.
  - I’m looking for work closer to home. Right now I plan the week for 12 people at Sample Street Group.
- Better hours
  - I’ve been a store manager since April 2022. The hours at Harbor Sample Inn would suit me better.
  - These hours work well for me. I have 6 years in retail, and I lead a team of 12.
  - I make the weekly schedule for 12 people now. The one you have here would fit me better.
- A step up
  - I started as an assistant store manager in 2020 and became store manager in 2022. I’m ready for the next step at Harbor Sample Inn.
  - I lead a team of 12 and train 4 new people a year. I want to take on more.
  - I’ve run a store since April 2022. This job looks like a good next step for me.
- I like this kind of work
  - I like working with people. I’ve done that in stores since 2020, and I’d like to do it at a front desk.
  - I like training new people. I teach 4 a year how to handle cash and take care of customers.
  - I like keeping things organized. I make the weekly schedule and count the stock every month.
- Skip
  - I’ve worked with customers in stores since 2020. I’d like to do that at your front desk.
  - I cut repeat errors at my store by 18% with a short daily checklist. I’d like to bring that to your team.
  - I train 4 new people a year on cash handling and customer service. I can help your new people get started too.

### Why do you want to work with us? (Store Manager, Sample Shop)
- Tap: What is your main reason for this job? (I want to learn more / Closer to home / Better hours / A step up / I like this kind of work) + Skip
- I want to learn more
  - I run a store with a team of 12 right now. I’d like to learn how another company runs its stores at Sample Shop.
  - I’ve worked in stores since 2020. I want to learn something new.
  - I train 4 new people a year at my store. I’m ready to learn something new myself.
- Closer to home
  - I manage a store in Dallas now. I want to work at Sample Shop because it’s closer to home.
  - This job is closer to home for me. I have 6 years in retail, and I lead a team of 12.
  - I’m looking for work closer to home. Right now I plan the week for 12 people at Sample Street Group.
- Better hours
  - I’ve been a store manager since April 2022. The hours at Sample Shop would suit me better.
  - These hours work well for me. I have 6 years in retail, and I lead a team of 12.
  - I make the weekly schedule for 12 people now. The one you have here would fit me better.
- A step up
  - I started as an assistant store manager in 2020 and became store manager in 2022. I’m ready for the next step at Sample Shop.
  - I lead a team of 12 and train 4 new people a year. I want to take on more.
  - I’ve run a store since April 2022. This job looks like a good next step for me.
- I like this kind of work
  - I like running a store. I lead a team of 12 and count the stock every month.
  - I like training new people. I teach 4 a year how to handle cash and take care of customers.
  - I like keeping things organized. I make the weekly schedule and count the stock every month.
- Skip
  - I run a store with a team of 12 in Dallas. I’d like to do that kind of work at Sample Shop.
  - I cut repeat errors at my store by 18% with a short daily checklist. I’d like to bring that to your team.
  - I train 4 new people a year on cash handling and customer service. I can help your new people get started too.

### Describe your customer service experience. (Front Desk Helper, Harbor Sample Inn)
- Tap: What do you handle a lot? (People not sure what to buy / Someone upset about a return / Explaining the return policy / Regulars I know by name / A weekend rush) + Skip
- People not sure what to buy > I walk them through it
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come in not sure what to buy, so I walk them through it.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone can’t decide what to buy, I walk them through it.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who aren’t sure what they want, and I walk them through it.
- People not sure what to buy > I stay calm and listen
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come in not sure what to buy, so I stay calm and listen.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone can’t decide what to buy, I stay calm and listen.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who aren’t sure what they want, and I stay calm and listen.
- People not sure what to buy > I step in for my team
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come in not sure what to buy, so I step in for my team.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone can’t decide what to buy, I step in for my team.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who aren’t sure what they want, and I step in for my team.
- People not sure what to buy > I find a fix
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come in not sure what to buy, so I find a fix.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone can’t decide what to buy, I find a fix.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who aren’t sure what they want, and I find a fix.
- People not sure what to buy > Skip
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come in not sure what to buy.
  - I’m the store manager at Sample Street Group, with a team of 12. I often get people who aren’t sure what they want.
- Someone upset about a return > I walk them through it
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come to me upset about a return, so I walk them through it.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone is upset about a return, I walk them through it.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who are upset about a return, and I walk them through it.
- Someone upset about a return > I stay calm and listen
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come to me upset about a return, so I stay calm and listen.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone is upset about a return, I stay calm and listen.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who are upset about a return, and I stay calm and listen.
- Someone upset about a return > I step in for my team
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come to me upset about a return, so I step in for my team.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone is upset about a return, I step in for my team.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who are upset about a return, and I step in for my team.
- Someone upset about a return > I find a fix
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come to me upset about a return, so I find a fix.
  - I’m the store manager at Sample Street Group, with a team of 12. When someone is upset about a return, I find a fix.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I often get people who are upset about a return, and I find a fix.
- Someone upset about a return > Skip
  - I’ve managed a store at Sample Street Group since April 2022. A lot of people come to me upset about a return.
  - I’m the store manager at Sample Street Group, with a team of 12. I often get people who are upset about a return.
- Explaining the return policy
  - I’ve managed a store at Sample Street Group since April 2022. I explain the return policy to customers a lot.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. When a customer asks about a return, I go over the policy with them.
  - I handled returns at Made-Up Partners, and now I run a store. I still go over the return policy with customers a lot.
- Regulars I know by name
  - I’ve managed a store at Sample Street Group since April 2022. We get a lot of regulars, and I know them by name.
  - I’m the store manager at Sample Street Group, with a team of 12. I know our regulars by name, and I train the new people on customer service.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. A lot of the people who come in are regulars I know by name.
- A weekend rush > I keep the line moving
  - I’ve managed a store at Sample Street Group since April 2022. We get a lot of weekend rushes, so I keep the line moving.
  - I’m the store manager at Sample Street Group, with a team of 12. When the store fills up on a weekend, I keep the line moving.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I handle a lot of weekend rushes, and I keep the line moving.
- A weekend rush > I stay calm
  - I’ve managed a store at Sample Street Group since April 2022. We get a lot of weekend rushes, so I stay calm.
  - I’m the store manager at Sample Street Group, with a team of 12. When the store fills up on a weekend, I stay calm.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I handle a lot of weekend rushes, and I stay calm.
- A weekend rush > I jump in and help
  - I’ve managed a store at Sample Street Group since April 2022. We get a lot of weekend rushes, so I jump in and help.
  - I’m the store manager at Sample Street Group, with a team of 12. When the store fills up on a weekend, I jump in and help.
  - I’ve worked in stores since 2020, now as the manager at Sample Street Group. I handle a lot of weekend rushes, and I jump in and help.
- A weekend rush > Skip
  - I’ve managed a store at Sample Street Group since April 2022. We get a lot of weekend rushes.
  - I’m the store manager at Sample Street Group, with a team of 12. I handle a lot of weekend rushes.
- Skip
  - I’ve worked with customers in stores since 2020. Now I run a team of 12 and train the new people on customer service.
  - I train 4 new people a year on customer service at Sample Street Group.
  - I helped customers and handled returns as an assistant manager at Made-Up Partners. Now I manage a store.

### Tell us about a time you dealt with a difficult person. (Front Desk Helper, Harbor Sample Inn)
- Tap: At your store, what went wrong? (A customer upset about a return / A customer upset about a wait / A coworker who was not helping / Nothing like that)
- A customer upset about a return > Listened and explained
  - At Sample Street Group a customer was upset about a return. I listened first, and then I explained it to them.
  - I had a customer at my store who was upset about a return. I heard them out and explained how it works.
  - Someone came to me at Sample Street Group, upset about a return. I let them talk, then I explained it.
- A customer upset about a return > Found a fix
  - At Sample Street Group a customer was upset about a return. I found a fix.
  - I had a customer at my store who was upset about a return. I looked for a fix and found one.
  - Someone came to me at Sample Street Group, upset about a return. I got it fixed.
- A customer upset about a return > Stayed calm and talked it through
  - At Sample Street Group a customer was upset about a return. I stayed calm, and we talked about it.
  - I had a customer at my store who was upset about a return. I kept calm, and we talked it through.
  - Someone came to me at Sample Street Group, upset about a return. I stayed calm and talked it through with them.
- A customer upset about a wait > Listened and explained
  - At Sample Street Group a customer was upset about a wait. I listened first, and then I explained it to them.
  - I had a customer at my store who was upset about a wait. I heard them out and explained how it works.
  - Someone came to me at Sample Street Group, upset about a wait. I let them talk, then I explained it.
- A customer upset about a wait > Found a fix
  - At Sample Street Group a customer was upset about a wait. I found a fix.
  - I had a customer at my store who was upset about a wait. I looked for a fix and found one.
  - Someone came to me at Sample Street Group, upset about a wait. I got it fixed.
- A customer upset about a wait > Stayed calm and talked it through
  - At Sample Street Group a customer was upset about a wait. I stayed calm, and we talked about it.
  - I had a customer at my store who was upset about a wait. I kept calm, and we talked it through.
  - Someone came to me at Sample Street Group, upset about a wait. I stayed calm and talked it through with them.
- A coworker who was not helping > Listened and explained
  - At Sample Street Group one of my coworkers wasn’t helping. I listened to them first. Then I explained my side.
  - I had a coworker at my store who wasn’t helping. I heard them out and explained my side.
  - Someone I worked with at Sample Street Group wasn’t helping the rest of us. I listened, then I explained.
- A coworker who was not helping > Found a fix
  - At Sample Street Group one of my coworkers wasn’t helping. I found a fix.
  - I had a coworker at my store who wasn’t helping. I looked for a fix and found one.
  - Someone I worked with at Sample Street Group wasn’t helping the rest of us. I got it fixed.
- A coworker who was not helping > Stayed calm and talked it through
  - At Sample Street Group one of my coworkers wasn’t helping. I stayed calm, and we talked about it.
  - I had a coworker at my store who wasn’t helping. I kept calm, and we talked it through.
  - Someone I worked with at Sample Street Group wasn’t helping the rest of us. I stayed calm and talked it through with them.
- Nothing like that -> nothing, they write their own (no-story)

### What is your greatest strength? (Front Desk Helper, Harbor Sample Inn)
- Tap: What would you say you are good at? (I stay calm / I'm organized / I'm patient / I notice small things) + Skip
- I stay calm
  - I stay calm when the store is busy. I lead a team of 12 at Sample Street Group.
  - I’m calm with customers. I handled returns at Made-Up Partners.
  - I stay calm when I’m in charge. I opened and closed the store at Made-Up Partners, and now I manage one.
- I'm organized
  - I’m organized at work. I plan the weekly schedule for a team of 12 at Sample Street Group.
  - I keep a store organized. I count the stock every month and order what runs low.
  - I’m an organized manager. I cut repeat errors by 18% with a short daily checklist.
- I'm patient
  - I’m patient with new people. I train 4 a year on cash handling and customer service.
  - I’m patient with customers. I handled returns at Made-Up Partners.
  - I’m patient with my team. I lead 12 people at Sample Street Group.
- I notice small things
  - I notice small things in a store. I count the stock every month and order what runs low.
  - I notice small mistakes. At Sample Street Group I cut repeat errors by 18% with a short daily checklist.
  - I’m good at spotting small things. I built the displays for each season at Made-Up Partners.
- Skip
  - I’m good at cutting down mistakes. At Sample Street Group I brought repeat errors down by 18% with a short daily checklist.
  - I’m good at training people. I teach 4 new ones a year how to handle cash and take care of customers.
  - Planning is my strong point. I make the weekly schedule for a team of 12.

### Please describe your experience with scheduling. (Front Desk Helper, Harbor Sample Inn)
- no tap
  - I plan the weekly schedule for a team of 12 at Sample Street Group. I’ve been the manager there since April 2022.
  - I schedule 12 people every week, and I train the new ones too.
  - I make the schedule at my store every week. My team is 12 people.

### Describe your experience with training new people. (Front Desk Helper, Harbor Sample Inn)
- no tap
  - I train 4 new people a year at Sample Street Group. I teach them cash handling and customer service.
  - New people at my store learn cash handling and customer service from me. I train 4 a year.
  - I lead a team of 12, and I train the new ones myself. I do that with 4 people a year.

### Describe your experience with inventory. (Front Desk Helper, Harbor Sample Inn)
- no tap
  - I count the stock every month at Sample Street Group and order what runs low.
  - I run the stock room at my store. I count it once a month and order what we need.

### Please briefly describe your experience using Python. (Front Desk Helper, Harbor Sample Inn)
- Tap: Have you used Python? (Yes, at work / Yes, in class or on my own / No)
- Yes, at work
  - I’ve used Python at work.
  - Python isn’t new to me. I’ve used it at work.
- Yes, in class or on my own
  - I’ve used Python in class or on my own.
  - Python isn’t new to me. I’ve used it in class or on my own.
- No -> nothing, they write their own (not-done)
