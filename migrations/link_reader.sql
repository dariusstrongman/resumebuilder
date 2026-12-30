-- Shared limits and the short cache for the link-reader edge function. OPTIONAL: without this file the function keeps both in memory.
-- Run it in the Supabase SQL editor, then set LINK_READER_SHARED=1 on the function.
-- What is kept: a public posting for at most 15 minutes, and a count under a one-way code that changes every day (never an address or a link).
-- Only the function's service role can reach any of it.

create table if not exists public.link_reader_hits (key text primary key, hits int not null, until timestamptz not null);
create table if not exists public.link_reader_cache (key text primary key, body jsonb not null, until timestamptz not null);
create index if not exists link_reader_hits_until on public.link_reader_hits (until);
create index if not exists link_reader_cache_until on public.link_reader_cache (until);
alter table public.link_reader_hits enable row level security;     -- no policies: nobody signed in or out can read or write
alter table public.link_reader_cache enable row level security;
revoke all on public.link_reader_hits, public.link_reader_cache from public, anon, authenticated;

-- true while this key is within its limit. Old rows go with every call.
create or replace function public.link_reader_take(p_key text, p_max int, p_seconds int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  delete from public.link_reader_hits where key in (select key from public.link_reader_hits where until < now() and key <> p_key limit 200 for update skip locked);
  insert into public.link_reader_hits as h (key, hits, until) values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when h.until < now() then 1 else h.hits + 1 end,
    until = case when h.until < now() then excluded.until else h.until end
  returning hits into n;
  return n <= p_max;
end $$;

create or replace function public.link_reader_get(p_key text) returns jsonb
language sql security definer set search_path = '' as $$
  select body from public.link_reader_cache where key = p_key and until > now()
$$;

create or replace function public.link_reader_put(p_key text, p_body jsonb, p_seconds int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.link_reader_cache where until < now();
  insert into public.link_reader_cache (key, body, until) values (p_key, p_body, now() + make_interval(secs => least(p_seconds, 900)))
  on conflict (key) do update set body = excluded.body, until = excluded.until;
end $$;

revoke all on function public.link_reader_take(text, int, int), public.link_reader_get(text), public.link_reader_put(text, jsonb, int) from public, anon, authenticated;
grant execute on function public.link_reader_take(text, int, int), public.link_reader_get(text), public.link_reader_put(text, jsonb, int) to service_role;
