\set ON_ERROR_STOP on
-- refit_apply.sql (12-30): what refit.mjs --aside found goes live in one step. The old values stay in job_feed_hard_before (refit_back.sql).
begin; set local lock_timeout = '5s'; set local role feed_load;
do $$ begin if obj_description('job_feed_hard_next'::regclass, 'pg_class') is distinct from 'list ' || 'job_feed_jobs'::regclass::oid then raise exception 'made for another list, nothing changed'; end if; end $$;
drop table if exists job_feed_hard_before;
create table job_feed_hard_before as select j.id, j.hard from job_feed_jobs j join job_feed_hard_next n on n.id = j.id; alter table job_feed_hard_before add primary key (id);
do $$ begin execute 'comment on table job_feed_hard_before is ' || quote_literal('list ' || 'job_feed_jobs'::regclass::oid); end $$;
update job_feed_jobs j set hard = n.hard from job_feed_hard_next n where n.id = j.id;
drop table job_feed_hard_next;
commit;
select count(*) as changed from job_feed_hard_before;
