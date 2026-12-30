-- Tidy up once an hour. Needs pg_cron: Supabase, Database, Extensions, pg_cron, on. Safe to run more than once.
select cron.schedule('apply-sweep', '7 * * * *', 'select apply.sweep()');
