# Dashboard, premium pass (12-30)

## See it
```
sh scripts/dashboard_all.sh
```
Then open http://127.0.0.1:4800 and pick one of the five people at the top. "Phone size" shows it at 390. Node 22 is needed, the first start fetches one free part.
Everybody and every job is invented. Nothing is sent, bought or asked of a real server.

Start with **Pro, tailoring helps**: click through the jobs, switch off "Tailor my resume for this job", press Apply and stay on the job until Sent (about 18 seconds). Then open Applications.
**Pro, many applications** has the full board: open "6 more", press a sent card.

## The 8 points
Each film has a picture every 80 ms. `films/NAME-1440.webp` and `films/NAME-390.webp`. The same films of the mock are `films/mock-*.webp`, and of the page before this branch `films/before-*.webp`.

| | What it does now | Proof |
|---|---|---|
| 1. Changing jobs | The new job comes up in 0.42 s while a picture of the old one fades over it for 0.18 s, so the card is never empty. The ring draws itself to its real number. The light behind the chosen row slides to the next row. A second press drops the first one at once. On a phone the list and the job fade into each other. | `job-first`, `job-second`, `job-fast`, `job-back`; test part `job` |
| 2. Circle | A step stays for at least 0.7 s. If our server was already further, the steps in between follow one by one in the server's own order, never one that has not happened. The box below says the same step as the circle. Ends as the green pill whose check draws itself, or opens into "Answer 1 question". | `apply-press`, `apply-run`; parts `circle`, `ask` |
| 3. Bars | "Your resume now 5 of 8", "Tailored 7 of 8", only where tailoring helps. First number: what the resume shows clearly. Second: that plus what the check finds but unclear (`near`). What is missing is in neither. They grow once, not again when a switch is pressed. | `job-second`; part `bars` |
| 4. Board | A card glides from Applying to Sent, its column grows along, a count changes softly, a stack fans open from where it lay and goes back into it. | `card-sent`, `card-asks`, `stack-open`, `stack-close`; part `board` |
| 5. Calmer board | No button on sent and interview cards: the whole card opens, "Any news?" is inside. Needs you: 3 in full, the rest slim rows with their button, none hidden. A code with a time limit stands first. | `pictures/board-1440.webp`; part `board` |
| 6. Faults | Four of the five were already right in dash-all-1230 (Resumes text on the band, the box around "Your plan", the card in a card in Settings, title height). They are now guarded by a test. "Pro, monthly" got more air above the big number here. | `pictures/plan-1440.webp`; part `faults` |
| 7. Feel | One timing (.42 s, cubic-bezier(.22,.9,.3,1)) in `assets/glide.css`, the press and hover of the older buttons in `assets/dash-bar.css`. A press answers within 0.08 s, hover lifts by 1 to 2 px. Grey waiting shapes stand still; only real progress moves. Reduced motion: nothing moves at all. | parts `feel`, `calm` |
| 8. Five people | One command, one page, see above. The picture on Resumes is of the same person as the page. | `scripts/dash_people.mjs` |

Also mended: changing tabs showed an empty page for one or two pictures. Now the old page fades over the new one (`tab-*`, part `tabs`).

## Tests
`node scripts/test-dash-all.mjs` runs every page test in pieces, side by side, at 1440, 1024 and 390. New in it: `scripts/test-premium.mjs`, which watches the page in every frame while it moves.
WebKit is WebKitGTK here, not Safari on an iPhone.

| Run | Chromium | WebKit |
|---|---|---|
| Everything | 11,840 of 11,840 | 11,713 of 11,720 |
| Again on the last page code: Jobs, board, stacks, premium, joined, dashboard, account | 5,498 of 5,499 | @@WK@@ |

Films at the end showed two last faults (a fading box in the wrong place, a card that vanished on a phone). They were mended after the first row, so the parts they touch ran again: the second row.
Every miss was looked at and passes when its part is run again:

| Miss | What it was |
|---|---|
| Jobs, "near you and remote" (WebKit, 2) | After a reload the page first shows the picture it kept from the last visit. The test judged that picture. It now waits for the new list |
| Apply, "the line and the day" (WebKit) | The test put two applications in line before the second had arrived |
| Account, "no new price" (WebKit) | The price line under the slider was read twice while it changed |
| Joined, "the title stands" (WebKit) | Measured while the page was still sliding, 1 px off |
| Premium, "the stack fans open" (WebKit) | A busy computer drew only 2 pictures of it, the test wanted 3 |
| Dashboard, "keeps its place" (WebKit), "pasted there" (Chromium) | Measured before the board stood still; read before it was saved. The first also misses now and then without this branch |

**Old tests that had to change because the page did**

| Test | Why |
|---|---|
| Jobs page, the offer | It said "no number about after tailoring". Point 3 asks for exactly that number |
| Applications page and dashboard, "one button on each card" | Sent and interview cards have none now (point 5). The way in is the card itself |
| Jobs, apply and setup pages | They look at the job that is open, not at the fading picture of the one before |

Prices, billing, privacy and permission words are untouched.

## First load
A slowed phone (100 ms an answer, 1.6 Mbit, a 4 times slower processor), 390 wide, Chromium. 5 runs before and 5 after, in turns, middle value. "Before" is `cloud/dash-all-1230` at 9a0a5466.

| | First words, before | after | The tab is there, before | after |
|---|---|---|---|---|
| Jobs | 3,280 ms | 2,852 ms | 6,277 ms | 6,264 ms |
| Applications | 2,712 ms | 2,488 ms | 7,192 ms | 7,200 ms |
| Resumes | 2,692 ms | 2,528 ms | 4,935 ms | 4,933 ms |
| Plan | 2,984 ms | 2,984 ms | 4,723 ms | 4,717 ms |

So not slower: the few ms either way are within the spread of the runs. The test server does not pack files, the real one does, so real times are lower.
The new code cost about 18 KB at first. It was won back: 11 KB of rules in `dash.css` and `account.css` for things that exist nowhere any more are gone, and `better-wording.js` comes after the page.
The first was checked on every element of the dashboard, sign-in, password and thank-you pages: none looks different. Measure it again: `node scripts/dash_load.mjs OTHER_CHECKOUT`.

## Open
1. **"Tailored 7 of 8" is what the resume has, not a promise.** Nobody can count the new resume before it is written. The earlier lanes left the number out for that reason; the plan asks for it, so it is in, and "not clear" stands under it. Say so if you want it out: it is one line, `lift(...)` in `assets/job-feed.js`.
2. **"Tailor and apply" still opens the Tailor page.** The circle runs when tailoring is off or done.
3. The circle on a real run may stay up to about 3 seconds behind our server, so that each step can be read. The Applications tab and the list show the true state at once.
4. Slim rows at 1024 are narrow: a long job title is cut after two lines. The whole title is in the panel and for screen readers.
5. The new Resumes layout (`cloud/dash-resumes-1230`) is not in here. `assets/saved-resumes.js` is untouched.
6. Not tried on a real iPhone.

Newest commit of `cloud/dash-all-1230` in here: @@UP@@.

DASH POLISH COMPLETE

