# The side panel for one application (12-30)
`assets/app-panel.js` and `assets/app-panel.css`. No other file of the site was changed, and no page loads the panel yet, so nothing is different for visitors.

See it: `node scripts/app_panel_demo.mjs`, then open the address it prints. 26 cards, one for each way it can stand, all invented. The demo uses the real `assets/apply-calls.js` against the stand-in server `scripts/job_feed/apply_stub.mjs`. No company's form is opened or sent.

## How the board calls it
Load `glide.css`, `app-panel.css`, `apply-calls.js` and `app-panel.js`. The page needs the class `dash` on its body.

```js
var calls = Object.assign({}, ATSApplyCalls.make({ base, token }), {
  save: function (id, changes) { return jobStore.save(id, changes); },   // "Any news?" and "It went through"
  restart: function (application, more) { ... },                         // hand it over once more; more.tomorrow when they keep it
  paper: function (node, x) { return ATSPaper.pages(node, x); },         // shows the resume inside the panel
  question: function (slot, application, tools) { ... }                  // the question screen, see below
});
ATSAppPanel.open(Object.assign({}, card, { job: jobStore.get(card.id) }), calls);
ATSAppPanel.close();
ATSAppPanel.update(newerCard);      // optional, while it is open. Then the panel asks the server less often itself
document.addEventListener('atspanel:change', function (e) { e.detail; });      // { id, what, application }
```

- `application` is the card from `GET jobs`, unchanged, plus `job` (the row of My jobs). A job without a card on our server works too: give `id`, `title`, `company` and `job`.
- When our server did not take a job, add `refused` (its reason, like `daily`) and `next`. When the posting is gone, add `closed: true`.
- `what` is one of: moved, answer, code, send, stop, start, out, news. The panel does not touch the board, so draw the card again on this event.
- Put `data-app="<id>"` on each card. The focus finds its way back with it, also after the board drew its cards again.
- `save`, `restart`, `paper` and `question` may each be left out. Then their buttons are not there (without `paper`, the resume opens as a file).

**The question slot.** `question(slot, application, { answered(card), say(words) })` may return `{ update(application), close() }`. The panel never draws over it while questions are open: it calls `update` instead. Call `answered(card)` with the card our server gave back. Without `question` a simple version asks one question at a time. It does not remember answers for other companies.

## What "Any news?" saves
| Tap | Saved in My jobs |
|---|---|
| Not yet | a reminder in a week, as My jobs does it now. A later reminder that is already there stays |
| Interview | stage Interview at once. Day and time after that, or Skip |
| They asked a question | a line in the notes with the day, because there is no stage for it |
| Offer | stage Offer |
| They said no | Closed, not selected |

Each has Undo, for the last tap, until the panel is closed. After that "Change it" or the other buttons do the same.

## Rules it keeps
- "Nothing was sent" only when the server's card says `fileOut: 0`. If the card says nothing about it, the panel says that our server has not said.
- An application that is not confirmed has no button to send it again.
- An answer that got lost is looked up before anything is said about the application.
- Taking an application out asks once more first, because it can't be brought back.
- One press at a time for each application.

## Tests
`node scripts/test-app-panel.mjs` (`--browser`, `--width`, `--only`, `--shots folder`). About a minute, the four pairs side by side.

| | Checks | Failed |
|---|---|---|
| The words, no browser | 5 | 0 |
| Chromium 1440 | 188 | 0 |
| Chromium 390 | 187 | 0 |
| WebKit 1440 | 188 | 0 |
| WebKit 390 | 187 | 0 |
| **Total** | **755** | **0** |

Also run: opening and closing fast, 45 times in a row, in both browsers. That found a real fault, now fixed and in the test: opened again right after closing, the panel could shut by itself.

**WebKit here is WebKitGTK, not Playwright's own WebKit.** Playwright's was not on this machine and its installer was not to be run, so the tests use the driver in `scripts/dashboard_world.mjs`, as the other dashboard tests do. Not tried on a real iPhone.

Pictures: `shots/`, named browser, width, state. The older tests of the site were not run again, because none of their files changed.

## Open
1. The board has to load and call it, and give `restart`. `apply.js` has that code inside (`again`), not yet open to others.
2. The real question screen goes into the slot.
3. The panel was tested on its demo page, not inside `account.html`.
4. Typed text is kept while the page is open. It is gone after a reload.
5. The timeline shows a time only where our data has one. For "You stopped it", "They emailed you a code", an offer and a no there is none today.
6. The resume in the demo is another invented person's test file.
