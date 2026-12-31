\set ON_ERROR_STOP on
-- refit_back.sql (12-30): takes back what refit_apply.sql changed. Only for the list it was run on: a refresh makes a new list, and this then stops without a change.
begin; set local lock_timeout = '5s'; set local role feed_load;
do $$ begin if obj_description('job_feed_hard_before'::regclass, 'pg_class') is distinct from 'list ' || 'job_feed_jobs'::regclass::oid then raise exception 'made for another list, nothing changed'; end if; end $$;
update job_feed_jobs j set hard = b.hard from job_feed_hard_before b where b.id = j.id;
drop table job_feed_hard_before;
commit;
