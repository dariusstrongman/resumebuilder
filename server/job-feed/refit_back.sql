-- refit_back.sql (12-30): takes back what refit_apply.sql changed. Only for the list it was run on: a refresh makes a new list and this is then of no use.
begin; set local lock_timeout = '5s'; set local role feed_load;
update job_feed_jobs j set hard = b.hard from job_feed_hard_before b where b.id = j.id;
drop table job_feed_hard_before;
commit;
