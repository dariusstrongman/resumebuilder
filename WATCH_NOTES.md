# Watch the resume change

## What the browser receives

- **Workspace, codes and Pro.** `assets/tailor-workspace.js` and the carried-form handler in `assets/tailor-flow.js` submit `mode: "tailor"` with `resume`, `job_posting` (empty for clean-up), `user_email`, `include_cover_letter`, and the order options. `app.js` uses the same request helper for the standalone form. The browser has the submitted inputs while the request is in flight. The response is a checkout URL, an error, or a completed result with `resume_text`.
- **Late cover-letter pickup.** A request with a cover letter carries a one-time `result_ticket`. If the direct request times out or fails at the gateway at or after 40 seconds, the browser emits `atshack:tailor-late` and checks the same webhook every six seconds, with a 200-second give-up threshold measured from submission. The poll sends `{ "mode": "tailor_result", "result_ticket": "…" }` and accepts an object or the first object in an array. The client treats truthy `pending` as still waiting. The completed response has the same `resume_text` field as the direct result. A terminal poll can return `error`, and a direct answer triggers a best-effort `discard: true` request to clear its late copy.
- **Stripe return.** `goToCheckout` stores `{ resume, job, email, at }` in this tab under `atshack:workspace:<Stripe session ID>`. `success.html` makes one `{ "mode": "fulfill", "session_id": "…" }` request. Its completion handler uses `data.resume_text` for the preview and builder handoff and exposes it as `window._resumeText`. The paid modal uses that text and the same-session original, which expires after two hours. A return without the checkout preview uses the existing success page.
- **Optional completion data.** Existing consumers use `email`, `resume_pdf_base64`, `resume_docx_base64`, `cover_letter_text`, `cover_pdf_base64`, `cover_docx_base64`, and `check_before_send` (an array of strings on the workspace). The success page also reads `ats_report` when present. It expects a numeric `score`, and can display `summary`, `skills_matched`, `skills_missing`, `skills_underused`, and `recommendations`. The success page continues to render the ATS report separately.
- **Session restoration.** `assets/tailor-session.js` wraps `sessionStorage`. The workspace draft stores the original and form values. `atshack:tailor:result:<pathname>` stores `{ body: { resume, job_posting, user_email }, result }` and restores the finished modal in the same tab. The standalone results page also uses `resumegoPromoResult` with `{ result, tool }`.

These contracts come from the checked-in frontend callers. The order has no intermediate resume text, line edits, keyword stream, or server step field consumed by this frontend. The required completion field already exists. Its shape is a top-level, nonempty, newline-delimited string, for example `{ "pending": false, "resume_text": "Candidate Name\nSUMMARY\n…", "email": "candidate@example.com" }`. A pending response leaves the original preview in place. A terminal response without resume text follows the existing error path. The frontend uses that existing contract.

## What the preview shows

Reading, posting matches, and clean-up section highlights are local to the original. The waiting UI does not predict what the order will change. The replay starts after the final text arrives. It aligns source lines in document order and reveals the finished lines in place. Long resumes batch edits to keep the replay brief.

The summary compares line occurrences after normalizing whitespace and stripping display markup and bullet markers. It counts final lines that have no matching occurrence in the original. The keyword count uses distinct whole terms found in the posting and final resume that were absent from the original. The modal uses case-insensitive matching, filters common words, and includes common short technical terms such as SQL and R. The email status follows the existing successful-order email field or submitted delivery address.

Reduced motion keeps the original visible during the wait and renders the finished document immediately on completion. Returning to a saved workspace result also shows the finished document immediately.

## Local preview

Serve the repo root with `python -m http.server 8000` and open `/_demo/watch.html`. The unlinked demo uses two versions based on `samples/junior-data-analyst.docx` and a sample posting. It can replay tailoring or clean-up or hold the waiting preview. Both scenarios run locally in the browser.
