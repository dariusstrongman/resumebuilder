# A tailored resume and its job: the five missing links, exactly

For a605f9a4c9c6850d3 (checkout and Tailor). Nothing here is done. Read from the workflow copies of 12-15 in `_tools/n8n_v2/local-builds/checkout-fix-1215`; check each spot against today's live version first.

Good news in those copies: ATSHack - Payments already saves a paid order in `resumes` with **the order's own id** (`id: sess.id`) when the order row has a `user_id`. So one number can tie the job, the order and the resume together.

**Database, additive, one time**

```sql
alter table public.resumego_sessions add column if not exists job_id uuid;
-- undo: alter table public.resumego_sessions drop column if exists job_id;
```
No foreign key: a job deleted before the order is ready must never stop a delivery.

| # | Missing | Exact change |
|---|---|---|
| 1 | The order does not carry the job | `assets/tailor-flow.js`, `buildTailorBody`: `if (jobId) body.job_id = jobId;`. The id comes with the browser handover: `startTailor` in `account.html` adds `jobId: x.job.id` to `ATSHandoff.putTailor`, `assets/tailor-workspace.js` keeps it next to the carried posting and drops it when the person replaces the posting. Tailor workflow, node Process Request: accept `job_id` only when it matches a uuid **and** the request has a checked sign-in (`_tlUid`); write it in the `resumego_sessions` row it creates. Stripe metadata needs nothing: the order row is found by `metadata[session_id]`. |
| 2 | The server does not tie resume and job | After the `resumes` row is saved (Tailor: the POST that answers `pSaveResp`; Payments: the POST with `id: sess.id`): `PATCH applications?id=eq.{job_id}&user_id=eq.{user_id}` with `{ resume_id: <saved id>, updated_at: now }` (the dashboard tells versions apart by `updated_at`; the table has no trigger). Both filters are needed: that is what stops one person's order from touching another's job. A failure is logged and never stops the delivery. Add `resume_id` to the answer the page gets. |
| 3 | $1 orders of signed-in people are not in `resumes` | The save in Payments depends on `sess.user_id`. `buildTailorBody` sends `user_id` only when `window.RESUMEGO_USER_ID` is set when the button is pressed. Check that the Tailor workflow writes the **checked** user id (from the sign-in token, never the bare `user_id` in the body) in the `resumego_sessions` row before it opens the checkout. Test: a signed-in $1 test order shows up under Resumes. |
| 4 | The note lives in one browser for 14 days | Goes away with 1 and 2: the link is made on the server. Then `readOrders` / `bringResumesHome` in `account.html` stay only for orders from before the change and can go after 14 days. |
| 5 | A posting pasted on the Tailor page is not kept with a job | With a sign-in and no `job_id`: nothing by itself. The success page shows "Keep this in My jobs" and, on a press, adds one `applications` row (title and company from the order, `resume_id` = the order's id). Never without the press. |

Order: SQL, then the workflow (it ignores a missing `job_id`), then the page. Undo in reverse. An old page with the new workflow, and the new page with the old workflow, both keep working.
