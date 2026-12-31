-- autopilot_accounts.sql on an empty throwaway database: psql -v ON_ERROR_STOP=1 -f this file, from the folder migrations. Never on the real one.
create role anon; create role authenticated; create schema extensions; create extension pgcrypto schema extensions; create schema auth;
create table auth.users (id uuid primary key, raw_app_meta_data jsonb, banned_until timestamptz, deleted_at timestamptz);
create table public.subscriptions (user_id uuid, plan text, status text, created_at timestamptz);
\i autopilot_accounts.sql
\i autopilot_accounts.sql
insert into public.autopilot_key values (true, encode(extensions.digest(repeat('s', 40), 'sha256'), 'hex'));
insert into auth.users select ('00000000-0000-4000-8000-00000000000' || n)::uuid, case when n = 4 then '{}' when n = 5 then '{"apply": "true"}' else '{"apply": true}' end::jsonb, case n when 2 then now() + interval '1 day' when 6 then now() - interval '1 day' end, case n when 3 then now() end from generate_series(1, 8) n;
insert into public.subscriptions select ('00000000-0000-4000-8000-00000000000' || n)::uuid, 'pro_monthly', 'active', now() - interval '9 days' from generate_series(1, 7) n;
insert into public.subscriptions values ('00000000-0000-4000-8000-000000000007', 'pro_monthly', 'canceled', now());
set role anon;
do $$ declare got text; begin
  select string_agg(right(id::text, 1) || (plan::int)::text || (locked::int)::text || (mark::int)::text, ' ' order by id) into got from public.autopilot_accounts(repeat('s', 40), (select array_agg(('00000000-0000-4000-8000-00000000000' || n)::uuid) from generate_series(1, 9) n));
  if got <> '1101 2111 3111 4100 5100 6101 7001 8001' then raise exception 'wrong: %', got; end if;
  begin perform * from public.autopilot_accounts(repeat('x', 40), array[]::uuid[]); raise exception 'a wrong secret got in'; exception when insufficient_privilege then null; end;
  begin perform * from public.autopilot_accounts(null, array[]::uuid[]); raise exception 'no secret got in'; exception when insufficient_privilege then null; end;
  begin perform * from public.autopilot_key; raise exception 'the key can be read'; exception when insufficient_privilege then null; end;
end $$;
reset role; set role authenticated;
do $$ begin begin perform * from public.autopilot_accounts(repeat('s', 40), array[]::uuid[]); raise exception 'members may ask'; exception when insufficient_privilege then null; end; end $$;
\echo autopilot_accounts: good
