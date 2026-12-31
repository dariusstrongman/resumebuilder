-- job_feed_undo.sql (12-30): takes migrations/job_feed.sql back out. Drops only what is named job_feed_*. No older table was changed, so nothing else to undo.
-- People's saved searches in the tab go with it; their jobs, resumes and orders are not in these tables.
-- Softer, and usually enough: update public.job_feed_settings set enabled = false;   (the tab is gone on the next page load, everything is kept)
do $$ declare f regprocedure; t text; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'job\_feed\_%' loop execute format('drop function %s', f); end loop;
  foreach t in array array['scores','days','prefs','jobs','places','settings'] loop execute format('drop table if exists public.job_feed_%s', t); end loop;
end $$;
