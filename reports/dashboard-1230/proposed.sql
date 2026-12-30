-- PROPOSED, NOT RUN. The dashboard works without it. Paste into the Supabase SQL Editor only if you want these columns.
--
-- What it is for
--   Today `applications.status` allows six words, none of them "saved" or "closed", and there is no column for a posting's text or for
--   "this date is an interview". The page keeps those few facts in a short, readable block at the end of the row's own notes
--   (see the top of assets/jobs.js). These columns would let them live in their own place.
--
-- After running it, assets/jobs.js needs a small change to write the new columns and to move the old blocks over. Until then the page keeps
-- working exactly as it does now: it already reads the statuses 'saved' and 'closed' if it meets them.
--
-- Who can use Jobs is decided on the page (WHO_CAN_USE_JOBS in assets/jobs.js). The row rule below only says whose rows they are. That is how
-- it is today: any signed-in person can already write their own rows through the API, Pro or not.
--
-- Safe to run more than once. No row is changed or removed.

BEGIN;

ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_status_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_status_check
    CHECK (status IN ('saved', 'applied', 'interview', 'offer', 'closed', 'rejected', 'ghosted', 'withdrawn'));

ALTER TABLE public.applications
    ADD COLUMN IF NOT EXISTS posting_text text,
    ADD COLUMN IF NOT EXISTS closed_reason text,
    ADD COLUMN IF NOT EXISTS next_date_is text NOT NULL DEFAULT 'follow_up';

ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_posting_text_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_posting_text_check CHECK (posting_text IS NULL OR length(posting_text) <= 20000);
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_closed_reason_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_closed_reason_check
    CHECK (closed_reason IS NULL OR closed_reason IN ('accepted', 'rejected', 'ghosted', 'withdrawn'));
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_next_date_is_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_next_date_is_check CHECK (next_date_is IN ('follow_up', 'interview'));

-- Row-level security: a person reads and writes only their own jobs, and can only link a resume that is their own.
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users CRUD own applications" ON public.applications;
CREATE POLICY "users CRUD own applications" ON public.applications
    FOR ALL TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (
        auth.uid() = user_id
        AND (resume_id IS NULL OR EXISTS (SELECT 1 FROM public.resumes r WHERE r.id = resume_id AND r.user_id = auth.uid()))
    );

COMMIT;
