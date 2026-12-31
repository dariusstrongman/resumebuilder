-- PROPOSED, NOT RUN. The dashboard works fully without it. One file for everything the new dashboard has no column for yet
-- (it replaces reports/dashboard-1230/proposed.sql). Paste into the Supabase SQL Editor if you want the columns.
--
-- What it is for
--   Today `applications.status` allows six words, none of them "saved" or "closed", and there is no column for a posting's text, an interview's
--   day and time, or whether a thank-you note was sent. The page keeps those facts in a short, readable block at the end of the row's own notes
--   (see the top of assets/jobs.js). With these columns they live in their own place.
--   The link from a job to its resume needs no new column: applications.resume_id is already there. Part 2 makes sure it is the person's own resume.
--
-- After running it nothing has to be changed or published: assets/jobs.js looks at the row it reads. When the columns are there it uses them, and a job's old
-- block moves over with the next edit of that job. Nothing is lost if some rows still have the block.
--
-- Who can use the job tracker is decided on the page (WHO_CAN_USE_JOBS in assets/jobs.js). The row rule below only says whose rows they are. That is
-- how it is today: any signed-in person can already write their own rows through the API, Pro or not.
--
-- Safe to run more than once. No row is changed or removed. All of it happens, or none of it.

BEGIN;

-- 1. the columns
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_status_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_status_check
    CHECK (status IN ('saved', 'applied', 'interview', 'offer', 'closed', 'rejected', 'ghosted', 'withdrawn'));

ALTER TABLE public.applications
    ADD COLUMN IF NOT EXISTS posting_text text,
    ADD COLUMN IF NOT EXISTS interview_at timestamptz,
    ADD COLUMN IF NOT EXISTS closed_reason text,
    ADD COLUMN IF NOT EXISTS thanked_on date;

ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_posting_text_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_posting_text_check CHECK (posting_text IS NULL OR length(posting_text) <= 20000);
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_closed_reason_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_closed_reason_check
    CHECK (closed_reason IS NULL OR closed_reason IN ('accepted', 'rejected', 'ghosted', 'withdrawn'));

CREATE INDEX IF NOT EXISTS applications_resume_id_idx ON public.applications (resume_id) WHERE resume_id IS NOT NULL;

-- 2. row-level security: a person reads and writes only their own jobs, and can only link a resume that is their own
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

-- the API learns about the new columns at once
NOTIFY pgrst, 'reload schema';
