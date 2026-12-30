-- Look only: is this database ready for 01-apply.sql? Changes nothing. Every line must say ok = true.
-- Run it as the same user that will run 01-apply.sql (in the Supabase SQL Editor that is "postgres").
with need(what, ok) as (values
  ('Postgres 15 or newer', current_setting('server_version_num')::int >= 150000),
  ('sign-ins can be read (auth.sessions)', coalesce(has_table_privilege(to_regclass('auth.sessions'), 'select'), false)),
  ('accounts can be read (auth.users)', coalesce(has_table_privilege(to_regclass('auth.users'), 'select'), false)),
  ('accounts can be pointed at (auth.users)', coalesce(has_table_privilege(to_regclass('auth.users'), 'references'), false)),
  ('auth.sessions has id, user_id, not_after', (select count(*) = 3 from information_schema.columns where table_schema = 'auth' and table_name = 'sessions' and column_name in ('id', 'user_id', 'not_after'))),
  ('auth.users has banned_until, deleted_at', (select count(*) = 2 from information_schema.columns where table_schema = 'auth' and table_name = 'users' and column_name in ('banned_until', 'deleted_at'))),
  ('auth.jwt() is there', to_regprocedure('auth.jwt()') is not null),
  ('public.subscriptions is there', coalesce(has_table_privilege(to_regclass('public.subscriptions'), 'select'), false)),
  ('public.applications is there', coalesce(has_table_privilege(to_regclass('public.applications'), 'select'), false)),
  ('people cannot write their own subscription', not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'subscriptions' and cmd in ('ALL', 'INSERT', 'UPDATE') and roles && array['public', 'anon', 'authenticated']::name[])
    and coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.subscriptions')), false)),
  ('the roles anon, authenticated, service_role are there', (select count(*) = 3 from pg_roles where rolname in ('anon', 'authenticated', 'service_role'))),
  ('no other schema called apply', to_regnamespace('apply') is null or to_regclass('apply.jobs') is not null)
) select ok, what from need order by ok, what;
