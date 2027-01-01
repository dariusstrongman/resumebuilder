-- did_this.sql (01-01): what a member told us once that they have done ("I have done this" on a job, assets/did-this.js). Free on every plan. NOT applied yet.
-- One short name for each, like "Cable management". Never a license, a certificate, a degree or years: the page does not offer the button there and the matcher does not count them.
--
-- LAUNCH, in this order. Every step works without the next one.
--   1 scripts/account-delete/account_delete.py   it knows the table already, and stops on a table it does not know
--   2 this file                                  nothing reads it yet
--   3 server/job-feed (person.mjs and the shared core.mjs) on the job server, its usual way. Without the table it goes on as before (404 = nothing said)
--   4 the order engine, so a confirmed skill may also stand under the job it fits. Without it the skill is shown among the skills only
--   5 privacy.html, the words below
--   6 the site. A page whose read of this table fails shows no button
-- UNDO, the other way round; last, only if the answers may go for good, migrations/did_this_undo.sql
--
-- PRIVACY, a proposal and not published. Under "If you create an account or subscribe to Pro":
--   "Things you tell us you have done, if you press that button on a job. We use them to show how well jobs fit you and to tailor your resume."
-- and under "How long we keep things":
--   "Things you told us you have done: until you remove them or close your account."

create table if not exists public.did_this (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,      -- it goes with the account
  thing text not null check (char_length(btrim(thing)) between 1 and 120 and thing !~ '[\n\r]'),
  created_at timestamptz not null default now()
);
create unique index if not exists did_this_once on public.did_this (user_id, lower(thing));
comment on table public.did_this is 'Skills a member confirmed themselves with one tap. Row rules: own rows only.';

alter table public.did_this enable row level security;
revoke all on public.did_this from public, anon, authenticated;
grant select, delete on public.did_this to authenticated;
grant insert (user_id, thing) on public.did_this to authenticated;      -- nothing in a row is ever changed

drop policy if exists did_this_read on public.did_this;
create policy did_this_read on public.did_this for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists did_this_add on public.did_this;
create policy did_this_add on public.did_this for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists did_this_delete on public.did_this;
create policy did_this_delete on public.did_this for delete to authenticated using ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
