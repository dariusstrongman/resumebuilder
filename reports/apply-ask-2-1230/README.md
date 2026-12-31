# apply-ask-2-1230

Branch `cloud/apply-ask-2-1230`, on top of 2b992fd (the handover commit of `apply-ask-1230`; HANDOVER.md was there). Not reviewed yet. No pull request, nothing merged. The matcher code is final at b582e9b; later commits only touch test tools and this file.

Result: 0 wrong answers in all matcher and page tests, Chromium and WebKit. Price: 2 of about 4,750 right answers in the labelled questions are now asked, plus more questions about words that can mean two things.

## What changed

Lines are of `extension/src-apply/apply/questions.js` unless another file is named.

1. **A saved word with two meanings** (`meant`, 247; lists 232-246)
   - The rule is turned round. Before, a word was safe unless it stood in a list by hand. Now a single word is safe only if it is known to have one meaning (`ONE_WAY`, 242). A word nobody thought of counts as unclear.
   - Job words answer for "as a server", "been a server", "in a server role". "Cook experience" answers only for jobs in `ROLE_ONLY` (235).
   - Program names answer only by their capital letter, as before, and not after "as".
   - Two kinds of work under one name (`TWO_WORKS`, 239: security, coding, bar, press, assembly and more) are always asked. A capital letter does not help there.
2. **A describing word that belongs to the skill** (`skillKey`, 220): Sales answered "field sales", Room "operating room", Systems "operating systems", Social "social work", Python "paid Python experience". All asked now.
3. **Years that are not years of the skill** (`yearsIn`, 267): "How many years have you been with Oracle?", "How many years have you had a forklift?"
4. **A skill without a number, or saved twice with two numbers** (778): it wrote "undefined" or said No, or took the first one. Asked now.
5. **Options that say more than the person said**
   - Yes/No, for every topic (`adds` and `pickYesNo`, 114): "Yes, with help", "Yes, up to 25%", "Yes, on a visa", "Yes, 5 years" were taken for a plain Yes. What follows the yes may now only repeat the question.
   - Years (`bucket`, 197, and 786): 4 years picked "4-6 months", "Not 4 years", "4 years in a hospital". Months are now counted as months.
   - Also left for the person: "Bachelor's degree in nursing" (194), "Interim Secret" (196), "$25 plus tips" (197), "No, but I had one" (136).
6. **Yes/No buttons** (`answers.js`, `WHOLE` 398, `MORE_THAN_YES` 399, `shape` 411): "Do you have / need / hold ...?" in a box to type in gets the buttons only for things where yes is the whole answer (license, experience, transportation and so on). No buttons for a referral or promo code, recruiter, ID, visa, offers, time off, accommodations, relatives, "were you referred", "is there ...".

## Tests

New tests are in `extension/tests/apply/one-matcher.test.cjs` (240-280 and the button lists below them). 102 words are tried (69 both ways, 33 that must always be asked), plus 34 one-meaning skills that must go on filling in. The same file on the old code (2b992fd): 461 failed. Every group above has tests among those.

| Test | Result |
|---|---|
| one-matcher | 1748 passed, 0 failed |
| near-misses | 274 passed, 0 failed (981,468 checks) |
| questions rules / score | 57 passed, 0 failed / 1229 right, 0 wrong (unchanged) |
| Both builds (`--apply`, `--apply --tests`) | built |
| All test files in Chromium | 105 of 105 |
| Page tests in WebKit | 76 of 76 |
| Server check, local copy only | 33 good, 0 bad |

No live server was called.

**How to read the page totals**
- Chromium: 104 passed in one run. `line up tabs` could not start there because I had moved a Playwright file away; run alone with that file in reach it passed (10 of 10).
- WebKit: 64 of 76 passed in the first run. The other 12 failed through faults in the new test tool, not in the extension; after fixing the tool they passed. The tool changed after the first run, so most of the 64 were not run again with its last version. The extension code was the same throughout.
- "WebKit" is WebKitGTK 2.52 from Ubuntu, driven by the new `extension/tests/apply/webkit.cjs`, not Playwright's own WebKit and not Safari. The test files themselves are unchanged. Run: `node apply/all.cjs --webkit --jobs=3`, after `apt install webkit2gtk-driver`.
- The other 29 files are not in the WebKit run: most load the extension itself, which only Chromium can do, and the rest need no page.
- Playwright 1.63 with the Chromium on this machine was used, not the pinned 1.66.1.

## Open

1. Review of everything since 96e0e1f7, including the handover commit.
2. More questions are asked: skills such as Security, Kitchen, Coding or Design always, and unknown words written small. To let a word fill in again, add it to `ONE_WAY` only if it has one meaning.
3. "Professional Python experience" still takes the years saved for Python. The setup does not ask whether those years were paid.
4. "As a server" fills in for a saved "Server" although the person may have meant machines. Kept, because the question itself is clear.
5. Known from before: the exact same question again, only with another capital letter ("with Access", "with access"), reuses the pop-up answer.
6. The hidden forms were not opened.
