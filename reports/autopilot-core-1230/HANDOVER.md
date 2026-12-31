# Autopilot core: handover, 12-30, 7:35 PM Central

UNFINISHED. Everything is switched off. Practice and invented people only. Autopilot counts as passed only after one full run on the final joined version.
Joined so far: `apply-line-1230` at 4e3834a6. The calls for the page are in `apply-runner/AUTOPILOT-CALLS.md`.

## Results on 4e3834a6, standard Greenhouse form
| Set | Result |
|---|---|
| `autopilot.test.mjs` | 295 good, 0 bad (with the new codes below) |
| `autopilot-web.test.mjs` | 16 good, 0 bad |
| practice `three people` (3 people, 30 jobs) | 13 good, 0 bad |
| practice `real line`, `refused`, `plan` | 10, 2, 4 good, 0 bad |
| practice `standard form` | 13 good, 1 bad (open point 1) |
| older `apply-sends`, `check`, `modes` | 51, 32, 35 good, 0 bad |
| older `first-try` | no result on the joined version |

## Open
1. The plain truth box (form 33) ends "yours sign". It should be ticked and sent. Cause found: the card's text is "I certify that the information in this application is true and complete.*\nSubmit application". The words of the button next to it are read as part of the box, so `standard()` says no. Fix where the text of a box is read (its own label first, never a button's words), not by loosening `standard()`. Partly the test's own layout: `box()` in `autopilot-world.mjs` puts the label right before the button. Keep that case, and add one with the box in a part of its own.
2. "Left empty" and "saved choice is filled in": the repeated run (7:31 PM), which now really reads the copies, has both good. Repeat them on the final version.
3. `first-try` has to be run. Before the join it had 2 bad ("browser closed" in 'live', perhaps too little memory).
4. The account-delete test fails against this branch (reported by the coordinator, not looked at here). First guess, not checked: a table, column or file it does not know. Unknown ones must stay a failure until each is either deleted with the person or named with a reason.
5. The line gets new commits after 4e3834a6: `mayGo` is asked before the page is opened and again before Submit; new codes `rules-off` and `rules-day` (`endOf` in `src/autopilot.mjs` knows both, only tested with the stand-in); a short list of names allowed above the truth box. Join its final hash, then the last form-filling commit (`apply-ask-1230`), then repeat EVERY set.
6. After that: a review of the final hash (no `mayGo` = refused; the mark of a sent job stops a second one, also from the second file; stop while filling, before the claim and at the emailed code), and the page together with core and queue against `autopilot-world.mjs`.

## Rules decided
- Voluntary question without a choice: empty. Never "decline" for them; a saved "decline" counts only with `picked: true`. Required without a choice, or not clearly optional: waits for the person.
- A truth box only with the sentence in the permission (version 2026-12-30.2). Anything more stops: typed name, background check, at-will, arbitration, legal terms, mixed box, a link in it.
- Stopped by a restart: back in line once if the record proves that Submit was not pressed, then "We stopped before sending." Unclear: "Not sure it arrived.", never sent again by itself.
- An empty people list means nobody. It is asked right before every send.

## How to run
Linux, Node with `node:sqlite`, from a checkout with LF line ends:
```
export PLAYWRIGHT_BROWSERS_PATH=$HOME/pw; chmod -R a+rX .; chmod a+x $HOME
(cd apply-runner && npm ci); (cd extension/tests && npm ci)
cd apply-runner
npm i --no-save playwright@1.66.1 && npx playwright install --with-deps chromium
python3 ../extension/build.py --apply --tests
N="sudo env HOME=$HOME PLAYWRIGHT_BROWSERS_PATH=$HOME/pw sh test/no-way-out.sh"
node --no-warnings test/autopilot.test.mjs                      # no browser, about 20 s
$N node --no-warnings test/autopilot-web.test.mjs
$N node --no-warnings test/autopilot-practice.test.mjs "three people"   # also "standard form", "real line", "refused", "plan"
$N node --no-warnings test/first-try.test.mjs                   # also apply-sends, check, modes
```
`no-way-out.sh` closes every way to the outside. One machine per set: with too little memory browsers die.
The page: `node test/autopilot-world.mjs PORT` stays open; the sign-in is the invented person's number as the token.
