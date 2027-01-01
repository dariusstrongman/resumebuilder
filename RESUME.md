# Applications board: paused 01-01 (Darius). Branch board-look-0101, WIP, not merged, not deployed

## Done (first pass, seen working on E2B with invented people)
- Live steps on the card (apps-board.js `trail`, jobs-page.js `trailOf`). Real sources only: event `atshack:step` (apply-plan.js decide, account-flow.html tailorQuietly), then the server's step. Bar starts at the press and never went back.
- Colour by state: amber, blue, green, purple, always with words. Lowest text contrast measured 5.65.
- Tracked / Not tracked: label on sent and interview cards, Start on the card, Start and Stop in the panel. Stored as `Tracking: Off` in the block at the end of `applications.notes` (flow/jobs.js). No database change.
- Which resume (apply-plan.js `choices`, `picker`): Tailored + top 3 with %, in Add a job and in the panel. Stored as `Resume: tailored` or a resume id in the same notes block; `plan.decide` reads it. Apply did not move while numbers loaded in the Add box.
- Fact found: assets/reply-mail.js is not in this repo, so the page watches no replies today. "Tracked" promises only the reminder on this page.

## Next step
1. Fix what the pictures showed: "Interview tue, Jan 5" must be "Tue" (`low()` in cardOf); the sub line under "Tailored to this job" is cut off, shorten it; a card in line says "Starting", check it against the server's line; the chosen row covers the list's edge.
2. Run again: `own` (save a chosen resume, reload, panel, apply) and the end of `track` (due card, quiet job). Both stopped on mistakes in the test script, now corrected but not rerun. So "the choice survives and is what goes out" is NOT proven yet.
3. Only 4 of 46 pictures were looked at. Look at the rest at 1440 and 390, then take the final ones.

Preview: `node scripts/board_preview.mjs 4700`. Checks: scripts/board_walk/ (copy both files to a scratch folder, then `bash go.sh states track live own one`; runs on E2B).

## Open questions
- None waiting for Darius. To know: saved and still-running cards have no tracking label, because nothing is reminded before a job is sent. Without Pro there is no list on this page (flow/jobs.js says 'pro').
