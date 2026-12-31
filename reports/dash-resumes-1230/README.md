# Resumes page, tab numbers and the order of the Jobs page (12-30)

**See it:** `sh scripts/new_layout.sh`, then open http://127.0.0.1:4820. A menu at the top shows 0, 1, 2, 7, 8, 50 and 200 resumes, a ten-pack, the Jobs page, and postings of every shape. Buttons switch to 1024 and phone width. Invented people, only on this computer, nothing is sent or bought.

Branch `cloud/dash-resumes-1230`, with `cloud/dash-all-1230` up to 71f0ba57. It was merged twice: once before the full test run, and again because new commits came during it. One conflict, the number on the Jobs tab: the version asked for here was kept.

## What changed

**A. Resumes page**
- A shelf of equal cards, each the whole first page of the real PDF. 4 in a row at 1440, 3 at 1024, 2 on a phone. The last tile is "Tailor a new one".
- Pictures are fetched only near the screen, two at a time. Until one is there the resume's own words stand in its place. A page of another shape (A4) is shown whole too.
- Under each page: name, "For" the company, date, "Newest" on the first, where it stands (Applied, Interview), "Use for another job", and three dots with everything else.
- Pressing the page opens it large, with the buttons beside it. On a phone it comes up from below. Escape, Back, the cross and a press beside it close it, and the cursor goes back to the card.
- The newest 7 (5 at 1024 and on a phone) are cards. Older ones lie in a stack. Opened, they are lines by month in their own scroll. From 8 resumes on, a search in the title finds all of them.

**B. Numbers in the tabs**
- Both stand inside their tab, right after the word, same shape, on every width (checked down to 360 wide). Above 999 it says "999+"; a screen reader gets the full number.
- The numbers of the last visit are kept in this browser, only for the same person, and removed at sign-out. So they are there at once and the tabs do not move.

**C. Jobs page**
- Order: title and button, facts, **About this job**, tailoring, what you have and what they ask for, "Checked against", Save.
- "About this job": 2 to 4 sentences, up to 4 duties, "Show more" for duties 5 and 6, and a link to the full posting. At 1440 x 900 it starts without scrolling.
- The new server field `about` is used when it is there. Until then the page cuts the same short text from `needs.posting`. The whole posting is never shown.
- Employers' text goes in as plain text, never as HTML. 21 kinds of postings are tested, also long, short, only requirements, all capitals, one block and empty.

## Where things went

| Before | Now |
|---|---|
| "Open the job" / "Save it as a job", newest resume only | in the dots and the window of every resume |
| Letter line in the card | "Cover letter" in the dots, and a tab in the window |
| Price line beside the newest resume | on the "Tailor a new one" tile and in the window, same words |
| "Read all of it" in a job | gone, as the plan asks: "Show more" and the link |

The words about how long files stay, prices and billing are unchanged. A test checks the words about files.

## Tests

Every page test, on commit a56183f5 (after it only this report changed): **25,127 of 25,134 checks pass.** Chromium 12,602 of 12,606. WebKit 12,525 of 12,528.

| Set | Chromium | WebKit |
|---|---|---|
| Resumes page (`test-glide-resumes`) | 648 of 648 | 646 of 646 |
| The list by itself (`test-saved-resumes`) | 154 of 154 | 152 of 152 |
| Postings of every shape (`test-about`, new) | 114 of 114 | 114 of 114 |
| Jobs page (`test-job-feed-page`) | 2,048 of 2,051 | 2,050 of 2,051 |
| Tabs and the joined dashboard (`test-dash-joined`) | 279 of 279 | 261 of 261 |
| Dashboard (`test-dashboard`) | 1,260 of 1,261 | 1,250 of 1,250 |
| Applying (`test-apply-page`) | 675 of 675 | 669 of 671 |
| All others | all pass | all pass |

Widths are 1440, 1024 and 390, except four sets that have no 1024 version (the list, the panel, one job's page, emails) and the postings, which do not depend on the width.

**The 7 that failed** came while many tests ran at once:
- 3 times "near you and remote". Under load it fails on `cloud/dash-all-1230` too: the check sometimes looks while the page is still reloading. Alone it passes on both branches.
- 2 times "the line and the day", once "circle, two quick presses", once "edit details, remove". Repeated alone they pass (the first one was repeated at 1440).

**Faults of this work that the tests found, fixed:** on a first phone visit the message "We could not load your resumes" stayed hidden; requirements were listed as duties in a posting written as one block; the tabs moved when a late zero came.

WebKit here is WebKitGTK, not Safari on a real iPhone.

**Old tests that had to change, and why**
- Resumes checks looked for the big first card (`#lastPart`), 10 rows with "Show all", or buttons that now sit in the dots. They check the same actions in their new place.
- "Read all of it" checks now check "Show more", and that the whole posting never appears.
- Save moved to the end of a job, so the list of buttons is read from there too.
- The test server gave every resume the same sample PDF of another person. It now makes the PDF from that resume's own words.
- WebKit test runs number 7 could not start: Node refuses ports 5060 and 5061. The ports start at 5100 now.

## Open

1. **More work for the order server.** Opening Resumes used to ask for 1 file, now up to 7 (only those near the screen, two at a time, once per visit). If that is too much, small saved pictures on the server would be the next step. To go back at once, remove `page: getFiles` in `account.html`; the words then stay as the picture.
2. The server field `about` does not exist yet.
3. A posting written all in capitals is shown in capitals. Changing it would turn "TX" and names into wrong words.
4. On the very first phone visit the grey outline appears a moment later, when it is known whether the search needs a row. Otherwise the page would jump.
5. Movement on the Jobs page is the work of `cloud/dash-polish-1230`. Both branches change `job-feed.js`, `job-feed.css`, `dash-bar.css` and `account.html`, so expect to check those when joining.

Pictures: `resumes-STATE-WIDTH.webp` and `job-KIND-WIDTH.webp`. The report and pictures of the page before this are in `before/`. `demo.html` and `demo.js` are still used by `scripts/test-saved-resumes.mjs`.
