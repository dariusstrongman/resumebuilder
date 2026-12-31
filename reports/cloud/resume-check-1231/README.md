# Resume check in the editor (lane resume-check, 12-31)
The one command that shows it: `node scripts/test-resume-check.mjs --shots shots-check` (sample person, both widths, pictures of every state)

## What works, and its proof
- The check stands in the editor in place of the ATS score box, as approved. `design-beside-page-1440.png` and `-390.png`: design left, page right, same sample person. On a phone "Ready to send" is above the page, the rest below.
- "Ready to send" only when all six hold. Otherwise the block names one thing with one button, at the same height. Rules: `node --test tests/resume-check.test.mjs` (27 pass).
- Fixes made with one press: years changed to what the job dates show, dates made to match, symbols taken out, 2 pages. The others lead to the line. Each is an ordinary edit, and Undo takes back an edit (not the page choice).
- Take it out, Put it back, Add, Undo: the state is read from the words on the page, so the counts are right after an edit, undo, redo and a reload. 2.5, 10-12 and "many" are refused and left as typed. Browser test: 135 checks at 1440 and 390, 0 bad.
- The field `check`: no column, refused, dropped, odd, another version, slow. The resume always opens and the two parts stay away.
- PDF and Word: the text the button sends carries both numbers and no mark. Files drawn from it on this computer (`scripts/resume_check_export.mjs`) have both numbers, no green, no shading.
- The "Ready to send" line in the Tailor window, on success.html and on order.html (`handover.png`). Same six checks, with the page count of the real PDF. No line when something fails, when "Check before you send" has a point, or without a PDF. `scripts/test-ready-line.mjs`: 34 checks, 0 bad.
- Run again: order page 347 checks, dashboard tests named "editor" 80, editor page check, tests/ 60. All pass.

## Changed on purpose
- order.html said "Cleaned up and ready to send." for every clean up, without a check. It now says "Your resume is cleaned up." and the line comes only when it is true. The one old test line about that sentence was changed with it.
- Page fit, "Cleaned for you" and "How this works" stay, in a card under the check.
- The editor no longer asks the grader anything.

## Not done, not proven
- The live PDF and Word server was not used. The files were drawn with the resume builder's look code, not the live one.
- `app.js` (the older form) has the line too, but no test opened it.
- Chromium only, no Safari run.
- Until the column `check` exists, each opening of a resume makes one refused request. Nobody sees it.

## Found
- Chinese and Arabic letters came out as question marks in the locally drawn file. The check says "Some letters may not print". Check the live files too.
- Older: on a phone, a very full page is cut at its left and right edge in the preview (fixed crop in `sizeFrame`). Not touched.

## For the owner to decide
- A job with years only ("2019 - 2021") beside jobs with months is not "ready": it says "One job shows no months". True to "Dates all look the same", but older jobs often have no months. Simpler rule if you prefer: let years only pass.
- "7 years" passes from 6 years 7 months on, "7+ years" and "over 7 years" only from 7 full years.
- The column: `alter table resumes add column "check" jsonb`, readable by the person who owns the row. Not written as a migration here.
