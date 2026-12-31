# Lane 5, Autopilot (12-31)

Branch `cloud/build-5-1231`. The Autopilot tab is the page of the approved master now: one page instead of a chain of screens, with the real data. Nothing is switched on. The tab still shows only when the server says `autopilot: true`; without it no file of it is fetched (tests `off`, `not open any more`).

**Files:** `assets/autopilot-page.js`, `assets/autopilot-page.css`, `assets/autopilot-early.js`. For tests and pictures: `scripts/job_feed/autopilot_stub.mjs` (the stand-in for our server, with the master's day in it), `scripts/autopilot_side.mjs` (pictures of every state), `scripts/autopilot_parts.sh` (the parts of a test side by side). One line in `scripts/dashboard_world.mjs`: the local test server passes on what stands after `?`, or the record could never be read page by page.

## What is there
- **Where it stands:** the tall card only while a job goes out, with the real step from `GET jobs`; else one short row (sent today, nothing yet, paused, done for today, no number from the server).
- **What goes on every application:** resume, email, work permit, start and pay as saved, each a way to change it; what is missing comes from `ATSApplySetupScreen.items`, with Yes and No right there. One answer is saved through `saveMe`, everything else goes back untouched. Undo.
- **Waiting for your OK:** one card at a time, Send all.
- **When to ask me:** a freer mode opens the server's permission word for word, right there, with the box. Nothing changes before the tick and the press. Stricter counts at once. The same place asks when the words of the permission changed or a freer rule was saved.
- **Rules:** 1 to 5 typed jobs, distance 1 to 250, pay by hour or year, 1 to 3 a day, all with `ATSJobSearch.dial` (lane 3). While it is on, a change saves itself and says so.
- **Activity:** newest 5, older ones in their own box, the filters count everything (all pages of the record are read).
- **First time:** four steps on one page. **Without Pro:** the offer.
- Kept from before: the screens for a job the person finishes (`#autopilot/do/..`), "Do them all" (under "Needs you"), "Not interested" with Undo, "Not confirmed", offline and server away with the time, plan ended, take back the permission, what we never do.

## Pictures
In `lane-5/`, master on the left, real page on the right: `1440-`, `1024-` and `390-` with `on`, `pause`, `new`, `pack`, `free`. Only the real page: `*-real-live-and-freer.jpg`, `*-real-rules-and-first-jobs.jpg`. In the pictures without Pro the badge in the bar still says Pro: the test person is a member, only the page was told otherwise.

## Different from the master on purpose
1. **First jobs come after the tick.** The master shows them before. To find them our server needs the resume and the answers, and today those leave only with the permission. Before the tick there is an empty shape and one line.
2. **The steps while applying: resume before answers.** That is the real order with a permission on file (`progress()` in `apply.js`).
3. **No match percent on the job that goes out,** the server does not send it.
4. **Paused says "Nothing new is sent while it is paused."** The master keeps "It works for you", which is not true then. "Send it" is off while paused: the server refuses it.
5. **At the day's limit** the waiting card says that a tap goes out on the next day.
6. **No Undo after Send it or No:** no call takes it back.
7. **"Today: about N without asking"** under each mode, in the first setup and when a freer mode is picked. It was there before.
8. **"What it can not do" and "What we never do"** stand under the first setup; **"Take back my permission"** under the modes. The master has no place for them.
9. **More rules** also has city, jobs from home and from which match it sends by itself, and shows a shift saved earlier.
10. **"Where should companies reply?"** is missing until the mailbox is live (lane 6 decides, the page asks `ATSReplyAddress.short`).
11. A "Needs you" row also says the one thing, the time and "Not interested". The questions are the ones we really ask (24 or 25, not the master's two examples).
12. Buttons 44 px instead of 40, no gradients, plus and minus grey at the end: shared look (lanes 1 and 3). On a phone two lines of text have a fixed height, so Pause moves nothing.

## Tests
Chromium, invented people, local servers. After the last join with `dash-build-1231`, `cloud/build-1-1231` and `cloud/build-3-1231`; only `test-premium` and `test-applications-page` ran one join earlier.

| Test | 1440 | 1024 | 390 |
|---|---|---|---|
| `test-autopilot-page` | 195 | 195 | 195 |
| `test-autopilot-look` | 149 | 149 | 149 |
| `test-dash-joined` | 99 | 99 | 99 |
| `test-premium` | 60 of 60 | | 50 of 51 |
| `test-applications-page` | 376 | | |
| `test-apply-page` | 251 | | |

- From the master: `au` is in the parts `numbers`, `jobs`, `changing`, `one tap`, `without Pro`; `lo` in `sixty` and `pages`; `sm` in `frames` (no frame over 34 ms) and `calm`; the menu half of `mo` in `live`.
- Both tests were rewritten for one page. Every check was carried over; where the place is gone (step 1 of 3, a Back button) the same thing is checked where it stands now. On and paused are read from the switch. Counts read "can send" as in the master, before "can try about".
- **The one failure is not from here:** `test-premium`, part `calm`, 390: it taps a tab while a job is open, and the tabs are hidden then. It fails the same on `cloud/build-1-1231`.
- **Not run: WebKit.** It is not installed on this machine.

## For other lanes
All of these are optional in the page: without them it works, the part is left out.

NEEDS LANE 1: in `account.html`, in `ATSAutopilotPage.mount({ ...`, after `me: user.id, say: say,` add exactly:
```
plan: function() { return planFailed ? null : { kind: isPro ? 'pro' : totalCredits > 0 ? 'pack' : 'free', left: totalCredits, price: '$15' }; }, reread: applying.reread,
texts: async function() { await readTexts(store.rows.map(function(r) { return r.id; })); return store.rows.map(function(r) { return { name: resumeName(r).main, at: r.created_at, text: words[r.id] || '' }; }); },
jobs: function() { var all = jobFeed && jobFeed.jobs ? jobFeed.jobs() : []; return { all: 0, send: all.filter(function(j) { return j.url && applying.takes(j.url); }) }; },
```
`$15` is the price that stands at `.buy__price`; better read it from there. `texts` gives "Your resume also fits". `all: 0` leaves out "of your N jobs", because `jobs()` knows only the loaded ones.

NEEDS LANE 1: people without Pro never get this far today (`applyOn` needs `canUse`), so the offer cannot show yet, whatever the server says. Opening it is a decision of the owner.

NEEDS LANE 2: `jobs()` of the feed also gives `url`, or nobody can tell which of the jobs can be sent.

NEEDS LANE 4: `apply.js` returns `reread: readMe`. Until then Autopilot calls `kit()` after a saved answer, so that `apply.js` does not write an older copy back later.

## Open points
1. The row "Autopilot is on" over the list in Jobs is not in the master. It stays, flat; its place is made in `account.html`. Remove it?
2. The permission in the master is not the live text. The page shows the server's.
3. The server sends neither the step nor the match in `autopilot/log`. The step comes from `GET jobs`; if the running job is not in there, the card shows without steps.
4. The page was only tried against the stand-in, never a real server.

LANE COMPLETE
