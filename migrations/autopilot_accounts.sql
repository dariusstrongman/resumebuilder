-- Autopilot (apply-runner/src/autopilot-accounts.mjs): may these people's applications still go out while they are away?
-- One question, three yes-or-no answers per person, at most 50 people at once. Whoever has the secret learns only that; it opens no table and no row.
-- The secret itself never comes near the database's logs: it is made on the apply server (32 random bytes as hex), and only its sha256 is stored, once:
--   insert into public.autopilot_key (id, hash) values (true, '<sha256 of the secret, as hex>') on conflict (id) do update set hash = excluded.hash;
create table if not exists public.autopilot_key (id boolean primary key default true check (id), hash text not null check (length(hash) = 64));
alter table public.autopilot_key enable row level security;
revoke all on public.autopilot_key from anon, authenticated;

create or replace function public.autopilot_accounts(p_secret text, p_ids uuid[])
returns table (id uuid, plan boolean, locked boolean, mark boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_secret is null or length(p_secret) < 32 or p_ids is null or cardinality(p_ids) > 50
     or not exists (select 1 from public.autopilot_key k where k.hash = encode(extensions.digest(p_secret, 'sha256'), 'hex')) then
    raise exception 'no' using errcode = '42501';
  end if;
  return query select u.id,
    -- the newest row decides, as everywhere else (job_feed.sql)
    coalesce((select s.plan in ('pro_monthly', 'pro_yearly') and s.status = 'active' from public.subscriptions s where s.user_id = u.id order by s.created_at desc limit 1), false),
    u.deleted_at is not null or coalesce(u.banned_until > now(), false),
    coalesce(u.raw_app_meta_data -> 'apply' = 'true'::jsonb, false)
  from auth.users u where u.id = any (p_ids);
end $$;
revoke all on function public.autopilot_accounts(text, uuid[]) from public, authenticated;
grant execute on function public.autopilot_accounts(text, uuid[]) to anon;      -- the server asks with the public key; the secret decides
-- Undo, nothing else uses it:
--   drop function if exists public.autopilot_accounts(text, uuid[]); drop table if exists public.autopilot_key;
