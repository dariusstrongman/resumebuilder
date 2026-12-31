# Lane 1, Frame (12-31)

Branch `cloud/build-1-1231`. The first part is for the other lanes: what is there now and how to use it.

## For the other lanes
**A height that glides.** `ATSGlide.height(node, change)` runs `change()` and lets `node` glide from the height it had to the one it has now (260 ms, both numbers in `glide.css`: `--g-glide`, `--g-glide-ease`). It gives back what `change()` gives back; pressed again on the way it goes on from where it stands. `ATSGlide.watch(node)` is for a part that changes by itself (an answer comes in, a list is drawn anew); it gives back `stop()`. With less motion, on a hidden page, or under 5 px everything happens at once. It is there before the first paint, so no check for it is needed. Do not put a height, a transition of the height or `overflow` on such a part yourself.

**Room at the bottom of a phone.** `var(--tabs-h)` is the height of the tabs that stand at the bottom up to 900 px. It is 0 on a computer and while one job (`data-job`), one application (`data-view=apply` or `panel`) or `data-do` has the screen. Whatever is fixed or sticky at the bottom uses it instead of 0. `#toast`, `.ap-bar`, `.ck__foot`, `.svr-bar` and `.svr-toast` already stand on it (rules in `dash-bar.css`), the page itself has the room too.

**Measures.** `var(--bar)` is 60 px on every width (was 68 and 104). `var(--g-wrap)` 1280 px and `var(--g-side)` (48 px, 32 px on a phone) are the width of every page: `width:min(var(--g-wrap),100% - var(--g-side))`. A title stands 90 px from the top, 80 px on a phone. The page's own type is now 15px/1.5 like the master, so what inherits its size got smaller.

**Addresses.** `#answers`, `#search` (Job search), `#settings`, `#api` and `#privacy` are the parts of Settings. `#search` and `#privacy` open Settings and go to the part that is there today. As soon as `#setMenu` is not hidden any more, the page leaves the going-there to the menu.

**What this person can open.** `ATSDash.can(name)` with `feed`, `jobs`, `auto`, `resumes`, `plan`, `settings`, `api`, `answers`, `search`. `ATSDash.missing(n)`: My answers says how many are still missing, the menu shows it (0: no number, null: nobody knows). `ATSDash.changeSearch()` goes to Jobs with Change search open. Event `atshack:can` when one of them changed.

**Plan badge.** The class `is-low` on `#planTag` draws the amber edge (5 or fewer left). `plan-page.js` sets it.
