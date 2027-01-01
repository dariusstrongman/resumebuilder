-- did_this_undo.sql (01-01): takes migrations/did_this.sql back out. EVERYTHING people told us they have done is deleted for good. Run it last, after the site and the job server are back.
drop table if exists public.did_this;
notify pgrst, 'reload schema';
