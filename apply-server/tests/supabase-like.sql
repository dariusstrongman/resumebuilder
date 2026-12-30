-- The parts of a Supabase project our file touches, for a local test only. The installer is not a superuser, as on Supabase.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role installer login createrole; create role door login noinherit; grant anon, authenticated, service_role to door;
create schema auth; grant usage on schema auth to anon, authenticated, service_role, installer;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, banned_until timestamptz, deleted_at timestamptz);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
grant select, references on auth.users, auth.sessions to installer;
grant usage, create on schema public to installer; grant usage on schema public to anon, authenticated, service_role;
do $$ begin execute 'grant create on database ' || current_database() || ' to installer'; end $$;
-- Supabase's own habit: everything new in public is open to these roles until somebody closes it
alter default privileges for role installer in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role installer in schema public grant all on functions to anon, authenticated, service_role;
set role installer;
create table public.resumes (id uuid primary key default gen_random_uuid(), user_id uuid);
