# upload

## Done
- "Your resume" takes files only, chosen or dropped anywhere on the page. No text box and no paste, also not after a failed file.
- Every bad file gets one plain sentence and Choose another file: picture, scan, password, over 5 MB, wrong kind, old Word, empty, broken, too long. Our own failure says it is on our side and offers Try again.
- View, in the demo only, shows the person's own layout: a PDF as it is, Word drawn page by page. Without the file it shows the words, as the site would.
- docs/demo-1231/original-file.md: what keeping the file for real would take. Keeping it at all is the owner's decision.

## Fixed on the way
- Another tab saved a resume while this one was still reading a file: the file was dropped without a word. Now it asks which one to keep.
- After Delete, the words stayed hidden in the Tailor page and in the tab's memory. Now they go.
- Our own failures were counted with a database function that does not exist. They now go to the analytics the site already has: only the kind of failure.

## Checked
- `node scripts/test-own-resume.mjs 1440 OUT` and `390 OUT`: all pass, after merging demo/all. scripts/test-own-resume-rules.mjs: all pass. tests/*.test.mjs: 42 pass.
- scripts/test-dash-joined.mjs: 17 checks fail, the same 17 as on the commit this lane started from. scripts/test-new-person.mjs: 19 fail, also the same as before (compared before the last merge).
- Not run: server/job-feed/test.mjs. It needs the package `pg`, which is not installed here.

## Weak
- Word is drawn by a free library, so a complicated layout can differ a little from Word itself. Tried with one made-up two-column resume.
- On a phone a whole page is small; people have to zoom with two fingers.

The SQL and server files are unchanged. Nothing is applied.

LANE COMPLETE
