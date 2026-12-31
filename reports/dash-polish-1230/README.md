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

@@REST@@
