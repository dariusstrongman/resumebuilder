# The Resumes page in the Glide look (12-30)

See it: `node scripts/resumes_preview.mjs`, then open http://127.0.0.1:4700 (11 states, one invented person, nothing is bought or sent).

## What changed

- **Cards** with a readable first page, name, "For" the job or company, date and where it stands (Applied, Interview). One main button, "Use for another job". Download PDF, Word, Edit and Rename on one line under it, Delete behind the three dots.
- **The newest resume** stands apart on top, with a larger page and the amber button. Its price line and "Open the job" / "Save it as a job" / "Open it" are the ones the page already had.
- **Cover letters** stand in the card of their resume: a small page, Open, PDF, Word. They were hidden in the menu.
- **Pictures** come from the code that was there. The words are drawn as a page at once. For the newest resume the real first page of its PDF then takes the same place. No words yet: grey lines. Can't be drawn: "There is no preview for this one."
- **Rename** happens where the name stands; the card keeps its height. **Delete** works as before: one goes at once with 10 seconds to undo, several ask first.
- **Select** ticks whole cards. On a phone the cards become short rows meanwhile.
- **No resume yet**: one button, "Upload my resume", to `/tailor/`.
- The words about how long files are kept are unchanged, word for word. A test checks it.

Files: `assets/glide-resumes.css` (new), `assets/saved-resumes.js`, `assets/saved-resumes.css` (the old list styles moved out), 6 changed lines in `account.html`, the version number in `dashboard/edit/index.html`, and the older demo page loads the new styles.

## Tests

| | before | now |
|---|---|---|
| `test-glide-resumes.mjs` (new), Chromium and WebKit, 1440, 1024, 390 | | 760 of 760 |
| `test-saved-resumes.mjs`, both browsers | 298 of 298 | 298 of 298 |
| `test-dash-plan.mjs` | 535 of 547 | 538 of 547 |
| `test-dashboard.mjs`, both browsers, 1440 and 390 | 1393 of 1494 | 1393 of 1494, the same 101 |
| `test-applications-page.mjs`, Chromium | 204 of 206 | 204 of 206 |
| `test-job-feed-page.mjs`, Chromium | 440 of 444 | 440 of 444 |

**The older failures were on `glide-base-1230` before this work.** They look for the old tab name "My jobs" and for blocks that moved off the first tab. Compared by name, nothing new fails. The 3 fewer in `test-dash-plan` are the Resumes page jumping while it loads, which is fixed.
WebKit here is WebKitGTK, not Safari on a real iPhone.

## Open

1. **Score**: no saved resume carries a score today, so nobody sees one. The card shows a ring as soon as a row has `score` (0 to 100). See `score-1440-chromium.webp`. Nothing is made up in its place.
2. **One more request to our order server** each time the Resumes tab is first opened in a visit: the file of the newest resume, for its real page. Download is then instant. To drop it, remove `page: getFiles` in `account.html`; the words stay as the picture. The other cards show the words, so a resume with its own Builder design looks plainer there than its file.
3. "Newest" is the date it was saved. When an older resume was last used is not stored.
4. The picked look also had "Tailor a resume" at the top of this page. Left out, so there is one amber button.
5. `account.html` now loads `assets/glide.css`. If another lane adds the same line, keep one.

## Pictures

`STATE-WIDTH-BROWSER.webp`. Start with `three-pro`, `sixty`, `long`, `select`, `none`. Every download in the test world gives the same sample PDF, so in `letter-window` the letter tab shows a resume page.
