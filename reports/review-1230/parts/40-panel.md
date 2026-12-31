## cloud/glide-panel-1230: SHIP, 8

Two new files that no page loads yet, so nothing changes for visitors.

**Run by me:** its own test, 755 of 755 in both browsers. I also opened states of my own. Never found: a second send, a "Sent" without proof or the person's own word, "Nothing was sent" without the server saying so.

| # | Fault | Where | Repeat | Fix |
|---|---|---|---|---|
| 1 | **Says "Opening the job" while it only waits.** The plan wants "Waiting its turn" | `assets/app-panel.js`, `VIEW.run` (`x.state === 'queued' ? 'open'`) | Open a card with `state: 'queued', line: 0` | A step or a line "Waiting its turn" for `queued` |
| 2 | Order of the steps is fixed: details, then resume. Without the tick box the resume goes after Send, with it before the answers. The plan says the order comes from the run | `assets/app-panel.js`, `STEPS` | Card `working`, `step: 'fill'`, `fileOut` set: "Attaching your resume" stands as still to come | Take `order` from `progress()` (apply-sheet) |
| 3 | A question asks for the answer again for every company: `remember: false` | `assets/app-panel.js`, `simple()` | Answer one, open the same question elsewhere | Put the real question screen in the slot before launch |
| 4 | Colours of the letter tiles are a third set, see "One product?" | `TINTS` | | One shared list |

**Look:** fits: same cards, tiles and buttons. "It went through" is the amber button although nobody knows yet; make "See the company's page" or "Open the job" the main one, so that nobody confirms by habit.
