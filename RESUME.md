# Prefill everything (paused 01-01)
Site: this worktree, branch prefill-live-0101. Server: ../prefill-server-0101, branch prefill-server-0101 (from 9d2ce3f0). Both WIP, local only, not pushed, not merged, not deployed.
Brief: scratchpad brief-prefill.md, plus two later messages from the coordinator (city and two databases; private questions).

## Checked so far
- Only `node --test tests/apply-known.test.mjs` (7 pass) and `node --check` on the four changed flow files. Nothing was run in a browser or on E2B, and no server test was run. No before/after question counts yet.

## Written, not tested
Site (assets/flow, used by account-flow.html only):
- apply-known.js: what a question is about, prefill with its source, "worked here before" from all resumes, learn an answer, the private-question box.
- apply.js: all open questions on one screen with everything else we send and one Send; legal facts first and empty; "worked here" shown with a Yes/No to change it; private step once before the first application; private answers in one quiet line.
- answers-page.js (copy of assets/answers-page.js for the new flow) and apply-setup.js: one list per private question. apply.css, account-flow.html (loads the new file).
Server:
- fill.js: place lists are tried again with "City, State" written out. answers.js, questions-data.js: new `about.workedAt` for "If yes, which company and year".
- Practice form: its place list knows every town (render.jsx, world.cjs, dash-main.mjs).
- store.sameAnswers: when practice starts, saved answers are copied from the real file into practice. Jobs, resumes and every yes to sending stay out.

## Causes found by reading the code (still to be proven by a run)
1. Location asked though the resume has the town: the practice form's place list (extension/tests/apply/lists.json) holds 12 places, all named Tacoma, West Tacoma, Takoma Park, Springfield, West Springfield or Austin. Any other town finds no row, so it is asked, and the old screen showed it empty.
2. Answers asked again in practice: deploy/dash.sh deletes practice.db at each switch to real, and a new practice.db starts empty. While both files exist, answers are written to both.

## Next
1. New test scripts/test-prefill.mjs on scripts/real_flow/stand.mjs (real page + real server; APPLY_SERVER = the server worktree built for tests). The stand knows one job (Evio) and needs a second company, company.anyTown, and a stand-in form made from the public Hearst question list. Made-up person from a town outside the 12. Count questions on live code and on this branch, first and second application, 1440 and 390, on E2B.
2. apply-runner/test/launcher-flags.test.mjs: the flags Runner.launch really passes against ARG in deploy/launcher.py (read by regex, launcher.py needs Linux). Add it to test/run.sh.
3. Private questions: saved "prefer not to say", a real choice, no decline option (optional and required), changed mind. Also sameAnswers and workedAt.
4. test-real-flow.mjs helpers (answer, look) expect one question at a time, the key "over" and "Ready to send": update them for the one screen and the private step.
5. Look at the screens at 100%, bump the ?v= in account-flow.html, RELEASE note (files, server steps, undo, the two databases), done_gate, "PREFILL READY".

## Open questions
- Town: I kept today's order, what they saved in My answers first, then this resume, then another one. The brief lists the profile last.
- "Worked here before = No" is filled in by the server and shown, not asked. The lookup cannot know sister companies.
- The Hearst posting text shows no pay, so pay is empty there the first time.
- A "Yes" to "do you know anyone here" has no place for the name: optional follow-ups are not asked by the server.
- board-look-0101 also has uncommitted edits in account-flow.html: join by hand.
