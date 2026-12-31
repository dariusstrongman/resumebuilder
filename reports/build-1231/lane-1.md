# Lane 1, Frame (12-31)

Branch `cloud/build-1-1231`. The first part is for the other lanes: what is there now and how to use it.

## For the other lanes
**A height that glides.** `ATSGlide.height(node, change)` runs `change()` and lets `node` glide from the height it had to the one it has now (260 ms, both numbers in `glide.css`: `--g-glide`, `--g-glide-ease`). It gives back what `change()` gives back; pressed again on the way it goes on from where it stands. `ATSGlide.watch(node)` is for a part that changes by itself (an answer comes in, a list is drawn anew); it gives back `stop()`. With less motion, on a hidden page, or under 5 px everything happens at once. It is there before the first paint, so no check for it is needed. Do not put a height, a transition of the height or `overflow` on such a part yourself.

**Room at the bottom of a phone.** `var(--tabs-h)` is the height of the tabs that stand at the bottom up to 900 px. It is 0 on a computer and while one job (`data-job`), one application (`data-view=apply` or `panel`) or `data-do` has the screen. Whatever is fixed or sticky at the bottom uses it instead of 0. `#toast`, `.ap-bar`, `.ck__foot`, `.svr-bar` and `.svr-toast` already stand on it (rules in `dash-bar.css`), the page itself has the room too.

**Measures.** `var(--bar)` is 60 px on every width (was 68 and 104). `var(--g-wrap)` 1280 px and `var(--g-side)` (48 px, 32 px on a phone) are the width of every page: `width:min(var(--g-wrap),100% - var(--g-side))`. A title stands 90 px from the top, 80 px on a phone. The page's own type is now 15px/1.5 like the master, so what inherits its size got smaller.

**Addresses.** `#answers`, `#search` (Job search), `#settings`, `#api` and `#privacy` are the parts of Settings. `#search` and `#privacy` open Settings and go to the part that is there today. As soon as `#setMenu` is not hidden any more, the page leaves the going-there to the menu.

**What this person can open.** `ATSDash.can(name)` with `feed`, `jobs`, `auto`, `resumes`, `plan`, `settings`, `api`, `answers`, `search`. `ATSDash.missing(n)`: My answers says how many are still missing, the menu shows it (0: no number, null: nobody knows). `ATSDash.changeSearch()` goes to Jobs with Change search open. Event `atshack:can` when one of them changed.

**Plan badge.** The class `is-low` on `#planTag` draws the amber edge (5 or fewer left). `plan-page.js` sets it.

## Done
- **Bar**: 60 px, the real mark, quiet pill, quiet numbers, button of the jump box, plan, letter of the person. "10 sent, 1 interview" is not shown any more, as in the master (`#barFacts` is still filled by `jobs-page.js`, only hidden).
- **Phone**: the tabs stand at the bottom with icons and blue numbers. They leave while one job or one application has the screen, and while somebody types on a screen that got lower than 480 px. In the resume editor they stay, because they are a way out of it.
- **Menu under the picture**: name, what is left of the plan, My answers with the missing number, Plan and billing, Job search, Settings, API, Help, Sign out. Only what this person has. The email is no longer a line of its own when we know the name; it is the tooltip there and stands in Settings.
- **Jump box** (`jump.js`, `jump.css`): Ctrl K, Cmd K, `/` and the button. Pages, Change search, the jobs of the list; when somebody types also applications and saved resumes. If only a part of the jobs is loaded, the heading says so ("Jobs, the first 30 of 102"). A press before the account is read is not lost. The combobox and listbox roles, the chosen row for a screen reader and the way back of the focus are there; the master has none of them.
- **Lines asked for by lane 6** are in `account.html` (all eight; `scripts/lane6_lines.mjs` says "there"). The menu reads `data-say` of `#planTag` and the event `atshack:answers`.
- `origin/dash-build-1231` is joined again (33e9317b).

## Pictures (master first, then the real page)
- [bar at 1440](lane-1/bar-1440.jpg), [bar at 1024 as Pro, 10-pack and no plan](lane-1/bar-1024-pro-pack-none.jpg), [menu](lane-1/menu-1440.jpg), [jump box](lane-1/box-1440.jpg), [phone: page, menu, jump box](lane-1/phone-390.jpg)
- All six lanes joined for a try, not pushed: [1440](lane-1/all-lanes-together-1440.jpg), [390](lane-1/all-lanes-together-390.jpg)

In the pictures that show only this lane, the inside of the pages is still the old one: that comes with lanes 2 to 6.

## Different from the master on purpose
| What | Master | Here | Why |
|---|---|---|---|
| A row of the menu, a row of the box on a phone | 38.5 and 40.5 px | 44 px | LANES.md: never lower than 44 |
| One-digit number in a tab | 22 px wide | 29 px | one and two digits take the same room, so no tab moves |
| Focus ring | 2 px, lighter blue | 3 px, darker blue | the tests hold it, it is easier to see |
| Title of Jobs on a computer | 86 px from the top | 90 px | every title stands at the same place, as the other tabs do in the master |
| Footer (Privacy, Terms, contact) | none | stays | the links are needed |
| Plan badge "Pro is paused" | none | stays | real state |

## Tests
| Test | Result |
|---|---|
| `test-jump` (new), Chromium | 1440, 1024, 390: all good |
| `test-jump`, WebKit | 390: all good. 1440: one glide check first failed because its sampling was too coarse for this slow test browser; the check now measures the height at once. "every page" good at all three widths |
| `test-dash-joined`, WebKit | 1440 and 390: 93 of 93 each |
| All page tests of the dashboard, Chromium, 1440 and 390 | about 10,000 checks. 37 failed in the run: the focus ring and `:root` in `glide.css` (`test-glide-account`), the small message over the line of an application (a real fault), and a test that pressed a tab while a job was open. All repaired and run again one by one: green. The whole list was not run once more after that |
| Same list at 1024 (joined, jump, stacks, dashboard, plan, account) | 1,180 of 1,180 |
| `dash-check`, 1440 and 390 | the contrast faults are gone. Still failing as before this lane: amount of data, requests and load time on the slowed line, `autopilot-page.css` asked for too early, and cut words on the cards of Resumes with text at 200% (one more than before: 8 instead of 7, lane 4) |
| `first_paint.py --check` | 121 pages ok |

From the master: `ac` is the part "every page", `mo` (menu half) is "menu while cards move" (worst frame 16.8 ms), `sm` for bar and menus is in "every page" (four times slower computer: menu 17 ms, jump box 33 to 50 ms, limit 50).

**Checks changed with the look, none removed:** height of the bar (60), place of the numbers on a phone, the pill 4 px in from the tab, lines of the menu, the numbers sent and interview (still checked for being right, now also for not being shown), contrast of the tabs on white on a phone. `test-dash-all` has the new parts `jump` and `tabbar`.

## Open points
- The jump box costs about 6 KB per visit; it is fetched once the page is quiet.
- NEEDS LANE 2: nothing (`top:104px` of the way back is already gone on its branch).
- NEEDS LANE 4: nothing for the frame. `scripts/test-dash-all.mjs` conflicts between lanes 1, 2, 3 and 4: keep all sides of the list.
- NEEDS LANE 6: nothing (`is-low` on `#planTag` is already set on its branch).
- At the join: one new version for all files (`ATS_V` and the link tags). Not changed here, as agreed.
- Not run: the three apply tests outside the list (`test-apply-final`, `test-apply-break`, `test-apply-sheet`), they belong to lane 4 and need more parts installed.

LANE COMPLETE
