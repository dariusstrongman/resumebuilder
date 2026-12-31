# Saved resumes: the list and the window (12-30)

Files: `assets/saved-resumes.js`, `assets/saved-resumes.css`. Demo: serve the repo, open `/reports/dash-resumes-1230/demo.html` (states are linked on top).

`assets/saved-resumes.js` already existed: the account page and the editor use it. Everything they call is unchanged, `mount({ store, ... })` included.
The new list is `mount(host, { ... })`: when the first argument is an element, the new one answers.

## Mount it

Load `ats-tokens.css`, `paper.css`, `saved-resumes.css`, then `paper.js` and `saved-resumes.js`.

```js
var store = ATSSavedResumes.createStore(sb, user, resumesR);
var list = ATSSavedResumes.mount(host, {
  resumes: store.rows, total: store.total, jobs: applications, plan: isPro ? 'pro' : 'free',
  open: id => ...,              // Promise of the get_resume answer: resume_text, cover_letter_text, resume_pdf_base64, cover_pdf_base64
  download: (id, format) => ..., // 'pdf', 'docx', 'letter-pdf', 'letter-docx'; the page saves the file (ATSFileNames gives the name)
  rename: (id, name) => ...,     // reject, or answer { error }, when it was not saved
  remove: ids => store.remove(ids),
  restore: a => store.restore(a.backup, a.links),   // optional: gives Undo. Without it the person is asked first
  tailorAgain: id => ..., edit: id => ...
});
store.onChange(s => list.update({ resumes: s.rows, total: s.total }));
```

- `plan`: leave it out when it did not load. Then nothing is said about files.
- `open`: when only the file part fails, still answer with the text. The window then shows the text.
- The small picture and first lines need `tailored_resume_text` in the rows. Today's list query (`META`) does not ask for it; without it a plain sheet is shown.
- `posting_text` (or `job_posting`, `job_description`) on a resume or its job lets the company be read when none is stored.
- `renamed: true` on a row says for certain that the title is the person's own.
- `resumes: null` = still loading. `failed: true` with `retry()` = the list did not load.

## Whose company?

Linked job, then the stored company (only if the posting does not contradict it), then the posting itself when it is sure. Else title and date.

`node tests/saved-resumes-company.test.mjs`, 60 invented postings, 40 name a company and 20 do not:

| | right | left out | blank as it should be | wrong |
|---|---|---|---|---|
| first score, before any fix | 34 | 4 | 18 | 4 |
| now, after fixes made from those misses | 33 | 7 | 20 | 0 |

The second row is on postings the fixes were made from, so expect somewhat less on new ones.

## How long files stay

`account.html`, `privacy.html` and `pricing.html` agree: Pro keeps files; without Pro a file goes 30 days after it was saved; the resume stays and can still be downloaded.
The list says so only without Pro, in a file's last 7 days: "The stored file is deleted after Jan 3, 2027. The resume stays here, and you can still download it."

## Checks

`node scripts/test-saved-resumes.mjs`: 282 checks, Chromium and WebKit (WebKitGTK, not Safari itself), 390 and 1440 wide.
