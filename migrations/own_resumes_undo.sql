-- own_resumes_undo.sql (12-31): takes migrations/own_resumes.sql back out. EVERY resume people added themselves is deleted for good.
-- Usually not needed: with the old site nothing shows or reads the table. Run it last, after the site and the job server are back.
drop table if exists public.own_resumes;
notify pgrst, 'reload schema';
