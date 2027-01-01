-- own_resumes.sql (12-31): the one resume a member brought along (assets/own-resume.js). Free on every plan. NOT applied yet.
-- Its words, its name and the day; never the file. A table of its own: the table resumes is what we made (files, pictures, page choice, links to
-- jobs, "the last resume"), and every place that reads it would have to learn to leave this one out.
--
-- LAUNCH, in this order. Every step works without the next one.
--   1 scripts/account-delete/account_delete.py   it knows the table already, and stops on a table it does not know
--   2 this file                                  nothing reads it yet
--   3 server/job-feed/person.mjs on the job server, its usual way. Without the table it goes on as before (404 = no resume of their own)
--   4 privacy.html, the words below
--   5 the site. A page whose read of this table fails shows nothing of it
-- UNDO, the other way round: the site back; the job server back; then, only if the resumes may go for good, migrations/own_resumes_undo.sql
--
-- PRIVACY, a proposal and not published. Under "If you create an account or subscribe to Pro":
--   "Your own resume, if you add it: its text, the file name and the day you added it. We keep the text, not the file. We use it to show how well jobs fit you and to fill in the Tailor page."
-- and under "How long we keep things":
--   "Your own resume: until you delete or replace it, or close your account."

create table if not exists public.own_resumes (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,      -- one for each person; it goes with the account
  id uuid not null unique default gen_random_uuid(),                                            -- what the match numbers of the job server are kept under
  name text not null check (char_length(name) between 1 and 120),
  body text not null check (char_length(btrim(body)) >= 50 and char_length(body) <= 50000),
  added_at timestamptz not null default now()
);
comment on table public.own_resumes is 'The one resume a member added themselves: text only. Row rules: own row only.';

alter table public.own_resumes enable row level security;
revoke all on public.own_resumes from public, anon, authenticated;
grant select, delete on public.own_resumes to authenticated;
grant insert (user_id, name, body, added_at), update (name, body, added_at) on public.own_resumes to authenticated;      -- neither the id nor the owner can be changed

drop policy if exists own_resumes_read on public.own_resumes;
create policy own_resumes_read on public.own_resumes for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists own_resumes_add on public.own_resumes;
create policy own_resumes_add on public.own_resumes for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists own_resumes_change on public.own_resumes;
create policy own_resumes_change on public.own_resumes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists own_resumes_delete on public.own_resumes;
create policy own_resumes_delete on public.own_resumes for delete to authenticated using ((select auth.uid()) = user_id);

notify pgrst, 'reload schema';
