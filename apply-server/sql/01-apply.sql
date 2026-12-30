-- The server side of Autopilot. README.md explains it. Safe to run more than once: no switch, limit or row is changed by a second run.
-- After the first run everything is OFF. Nothing can be sent until somebody runs: select apply.turn('all', true); and turns a system on.
--
-- Everything lives in the schema `apply`, which the API does not show. The outside world has only the functions named public.apply_*.
-- Each one runs in one database step, one at a time per person (the row in apply.people is the queue).
-- There is no secret in this file and none is needed.
begin;

create schema if not exists apply;
revoke all on schema apply from public;

-- ---------------------------------------------------------------- tables
create table if not exists apply.config (
  only_one    boolean primary key default true check (only_one),
  is_on       boolean not null default false,        -- the switch for everything
  min_version text    not null default '0' check (min_version ~ '^\d{1,6}(\.\d{1,6}){0,3}$'),
  why         text    not null default ''
);
insert into apply.config default values on conflict do nothing;

-- One row per application system. link finds a job in its address and has exactly three groups: region, company, job number.
create table if not exists apply.systems (
  system     text primary key check (system ~ '^[a-z0-9]{2,30}$'),
  link       text not null,
  is_on      boolean not null default false,          -- the switch, by hand
  paused_at  timestamptz,                             -- the automatic pause. Only a person lifts it: apply.turn(system, true)
  why        text not null default '',
  watch_from timestamptz not null default '-infinity' -- failures before this moment no longer count
);
insert into apply.systems (system, link) values
  ('greenhouse', '^https://(?:job-boards|boards)(\.eu)?\.greenhouse\.io/([\w-]+)/jobs/0*(\d{1,20})'),
  ('lever',      '^https://jobs(\.eu)?\.lever\.co/([^/?#]+)/([0-9a-f]{8}-[0-9a-f-]{27})')
on conflict do nothing;

create table if not exists apply.blocked_companies (company text primary key);   -- as apply.flat() writes it

-- What a plan includes. A plan that is not here has no Autopilot.
create table if not exists apply.plans (plan text primary key, per_month int not null check (per_month >= 0));
insert into apply.plans values ('pro_monthly', 50), ('pro_yearly', 50) on conflict do nothing;

create table if not exists apply.people (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  daily_limit int not null default 10 check (daily_limit between 1 and 25)
);

-- One press on Start. The extension gets its key and nothing else: with it, it can ask for these jobs, report on them, and stop.
create table if not exists apply.runs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  key_hash   bytea not null unique,                   -- the key itself is never stored
  session_id uuid not null,                           -- the sign-in it was started from. Signing out ends it
  started_at timestamptz not null default clock_timestamp(),
  ends_at    timestamptz not null default clock_timestamp() + interval '12 hours',
  stopped_at timestamptz
);
create index if not exists runs_person on apply.runs (user_id, started_at);
create index if not exists runs_old on apply.runs (started_at);

-- One job the person approved in one run. Its state only moves forward:
--   waiting -> allowed (60 seconds) -> pressing -> sent | confirm with employer | not confirmed | needs you | failed
create table if not exists apply.jobs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  run_id         uuid references apply.runs (id) on delete set null,
  application_id uuid,                                 -- applications.id. No link in the database: a row the person deletes there must not open the job again
  system         text not null references apply.systems (system),
  job_key        text not null,
  tenant         text not null default '',             -- the company as the address has it
  company        text not null default '',             -- the company's name, flat
  answers_print  text,                                 -- fingerprints made with a key we never see. They say "the same" or "not the same", nothing else
  files_print    text,
  state          text not null default 'waiting' check (state in ('waiting', 'allowed', 'pressing', 'sent', 'confirm with employer', 'not confirmed', 'needs you', 'failed', 'by hand')),
  reason         text not null default '',
  permit_hash    bytea,
  approved_at    timestamptz not null default clock_timestamp(),
  allowed_at     timestamptz,
  pressed_at     timestamptz,                          -- empty again when the page proves nothing was pressed
  ended_at       timestamptz,
  proof          text check (length(proof) <= 600),
  forget_at      timestamptz,                          -- the person asked us to forget. Only the limits still see this row, until then
  unique (run_id, application_id)
);
-- never the same job twice, whatever the code above it does
create unique index if not exists jobs_once on apply.jobs (user_id, system, job_key)
  where state in ('allowed', 'pressing', 'sent', 'confirm with employer', 'not confirmed', 'by hand');
create index if not exists jobs_person on apply.jobs (user_id, approved_at);
create index if not exists jobs_ended on apply.jobs (system, ended_at) where ended_at is not null;
-- for the hourly clean-up: each holds only the rows that still wait for it, so it stays quick however much is kept
create index if not exists jobs_open on apply.jobs (state) where state in ('allowed', 'pressing');
create index if not exists jobs_unsent on apply.jobs (approved_at) where state in ('waiting', 'needs you', 'failed');
create index if not exists jobs_names on apply.jobs (approved_at) where company <> '';
create index if not exists jobs_proof on apply.jobs (approved_at) where proof is not null;
create index if not exists jobs_forget on apply.jobs (forget_at) where forget_at is not null;

-- Our numbers. No person, no company, no job.
create table if not exists apply.counts (
  day date not null, system text not null, what text not null, reason text not null default '', n bigint not null,
  primary key (day, system, what, reason)
);

-- nobody reaches the tables directly
do $$ declare t text; begin
  foreach t in array array['config', 'systems', 'blocked_companies', 'plans', 'people', 'runs', 'jobs', 'counts'] loop
    execute format('alter table apply.%I enable row level security', t);
    execute format('revoke all on apply.%I from public, anon, authenticated, service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- small helpers
create or replace function apply.flat(p text) returns text language sql immutable set search_path = '' as $$
  select left(coalesce(
    nullif(regexp_replace(regexp_replace(lower(coalesce(p, '')), '\y(the|incorporated|inc|llc|ltd|limited|corporation|corp|company|co|gmbh|plc)\y\.?', '', 'g'), '[^[:alnum:]]+', '', 'g'), ''),
    regexp_replace(lower(coalesce(p, '')), '[^[:alnum:]]+', '', 'g')), 100) $$;

-- Which job is this address? The server works it out itself and believes no number the browser sends
create or replace function apply.job_of(p_url text, out system text, out tenant text, out job_key text) language sql stable set search_path = '' as $$
  select s.system, lower(m[2]), lower(coalesce(m[1], '') || m[3])
  from apply.systems s, lateral regexp_match(left(p_url, 2000), s.link, 'i') m where m is not null order by s.system limit 1 $$;

create or replace function apply.older(p text, lowest text) returns boolean language sql immutable set search_path = '' as $$
  select case when p ~ '^\d{1,6}(\.\d{1,6}){0,3}$' then string_to_array(p, '.')::int[] < string_to_array(lowest, '.')::int[] else true end $$;

create or replace function apply.signed_in(p_user uuid, p_session uuid) returns boolean language sql volatile set search_path = '' as $$
  select exists (select 1 from auth.sessions s join auth.users u on u.id = s.user_id
    where s.id = p_session and s.user_id = p_user and (s.not_after is null or s.not_after > clock_timestamp())
      and (u.banned_until is null or u.banned_until <= clock_timestamp()) and u.deleted_at is null) $$;

-- What the plan gives and since when this month counts: the day of the month the plan began, also for a yearly plan.
-- Three days of patience after the end, because the news of a renewal can come late.
create or replace function apply.plan_of(p_user uuid, out per_month int, out since timestamptz) language sql volatile set search_path = '' as $$
  select p.per_month, (b.start + make_interval(months => b.n - (b.start + make_interval(months => b.n) > b.today)::int)) at time zone 'UTC'
  from public.subscriptions s join apply.plans p on p.plan = s.plan,
    lateral (select coalesce(s.current_period_start, s.created_at) at time zone 'UTC' as start, clock_timestamp() at time zone 'UTC' as today) a,
    lateral (select a.start, a.today, greatest(0, ((extract(year from a.today) - extract(year from a.start)) * 12 + extract(month from a.today) - extract(month from a.start))::int) as n) b
  where s.user_id = p_user and s.status = 'active' and (s.current_period_end is null or s.current_period_end > clock_timestamp() - interval '3 days')
  order by p.per_month desc, s.current_period_end desc nulls first limit 1 $$;

-- a reason we know keeps its name in our numbers. Anything else is "other", so no text of a page or a person can end up there
create or replace function apply.known(p text) returns text language sql immutable set search_path = '' as $$
  select case when coalesce(p, '') = '' or p in ('off', 'system-off', 'company-off', 'stopped', 'daily', 'company-limit', 'duplicate', 'approval', 'version', 'no-server', 'signed-out', 'plan', 'plan-limit', 'used', 'expired',
    'takeover', 'slow', 'stuck', 'restarted', 'closed', 'lost', 'held', 'cut', 'noproof', 'no-result', 'late', 'employer', 'said-yes', 'said-no', 'question', 'page-answer', 'page-error', 'no-form', 'no-button', 'resume',
    'refused', 'changed', 'closed-job', 'signin', 'code', 'captcha') then coalesce(p, '') else 'other' end $$;

-- Always the last write of a call and always sorted, so two calls can never wait for each other
create or replace function apply.count(p_system text, p_what text, p_reason text default '', p_n int default 1) returns void language sql volatile set search_path = '' as $$
  insert into apply.counts as c values ((clock_timestamp() at time zone 'UTC')::date, p_system, p_what, apply.known(p_reason), p_n)
  on conflict (day, system, what, reason) do update set n = c.n + excluded.n $$;

-- the queue: one call at a time for each person
create or replace function apply.wait_turn(p_user uuid) returns void language plpgsql volatile set search_path = '' as $$
begin
  insert into apply.people (user_id) values (p_user) on conflict do nothing;
  perform 1 from apply.people where user_id = p_user for update;
  -- a permission nobody used in time was never pressed: the job is free again
  update apply.jobs set state = 'needs you', reason = 'expired', permit_hash = null, ended_at = clock_timestamp()
    where user_id = p_user and state = 'allowed' and allowed_at <= clock_timestamp() - interval '60 seconds';
end $$;

-- The one list of rules. Empty means: nothing speaks against it. Call it only after wait_turn
create or replace function apply.why_not(p_user uuid, p_system text, p_tenant text, p_job_key text, p_company text, p_version text, p_limit int default null) returns text language plpgsql volatile set search_path = '' as $$
declare
  t timestamptz := clock_timestamp(); c apply.config; s apply.systems; most int; plan record;
begin
  select * into c from apply.config;
  if c.is_on is not true then return 'off'; end if;
  select * into s from apply.systems where system = p_system;
  if s.is_on is not true or s.paused_at is not null then return 'system-off'; end if;
  if apply.older(p_version, c.min_version) then return 'version'; end if;
  if exists (select 1 from apply.blocked_companies where company in (p_company, apply.flat(p_tenant))) then return 'company-off'; end if;
  select * into plan from apply.plan_of(p_user);
  if plan.per_month is null then return 'plan'; end if;
  if exists (select 1 from apply.jobs where user_id = p_user and system = p_system and job_key = p_job_key
    and state in ('allowed', 'pressing', 'sent', 'confirm with employer', 'not confirmed', 'by hand')) then return 'duplicate'; end if;
  if (select count(*) from (select 1 from apply.jobs where user_id = p_user and state in ('allowed', 'pressing', 'sent', 'confirm with employer', 'not confirmed', 'by hand')
    and coalesce(pressed_at, allowed_at) > t - interval '30 days' and ((system = p_system and tenant = p_tenant and tenant <> '') or (company = p_company and company <> '')) limit 2) x) >= 2 then return 'company-limit'; end if;
  -- the last 24 hours, not the calendar day: no clock and no time zone of a browser can give a second day
  select least(daily_limit, p_limit, 25) into most from apply.people where user_id = p_user;
  if (select count(*) from apply.jobs where user_id = p_user and state <> 'by hand' and (state = 'allowed' or pressed_at > t - interval '24 hours')) >= most then return 'daily'; end if;
  if (select count(*) from apply.jobs where user_id = p_user and allowed_at > t - interval '24 hours') >= 75 then return 'daily'; end if;   -- permissions given back over and over
  -- only Sent uses the plan. The ones on their way right now are held free, so the last one can't be given out twice
  if (select count(*) from apply.jobs where user_id = p_user and ((state = 'sent' and pressed_at >= plan.since) or state in ('allowed', 'pressing'))) >= plan.per_month then return 'plan-limit'; end if;
  return '';
end $$;

-- Is a system suddenly failing? Looks at its last 30 endings of the last 24 hours, three per person at most, so one person can't switch it off for all
create or replace function apply.is_bad(p_state text, p_reason text) returns boolean language sql immutable set search_path = '' as $$
  select (p_state = 'failed' and p_reason <> 'closed-job') or (p_state = 'not confirmed' and p_reason not in ('no-result', 'cut'))
    or (p_state = 'needs you' and p_reason in ('slow', 'stuck', 'restarted', 'lost', 'no-form', 'no-button', 'page-error', 'resume', 'refused', 'captcha')) $$;
create or replace function apply.watch(p_system text) returns void language plpgsql volatile set search_path = '' as $$
declare bad int; everyone int; people int; before numeric;
begin
  select count(*) filter (where is_bad), count(*), count(distinct user_id) filter (where is_bad) into bad, everyone, people from (
    select user_id, is_bad, ended_at from (
      select j.user_id, j.ended_at, apply.is_bad(j.state, j.reason) as is_bad, row_number() over (partition by j.user_id order by j.ended_at desc) as nth
      from (select * from apply.jobs where system = p_system and ended_at > greatest(clock_timestamp() - interval '24 hours', (select watch_from from apply.systems where system = p_system)) order by ended_at desc limit 300) j
      where j.state in ('sent', 'confirm with employer') or apply.is_bad(j.state, j.reason)) x
    where nth <= 3 order by ended_at desc limit 30) y;
  if bad < 5 or people < 3 then return; end if;
  select coalesce(sum(n) filter (where apply.is_bad(what, reason)) / nullif(sum(n), 0), 0) into before from apply.counts
    where system = p_system and day between (clock_timestamp() at time zone 'UTC')::date - 7 and (clock_timestamp() at time zone 'UTC')::date - 1
      and (what in ('sent', 'confirm with employer') or apply.is_bad(what, reason));
  if bad::numeric / everyone >= least(0.9, greatest(0.3, 3 * before)) then
    update apply.systems set paused_at = clock_timestamp(), why = format('automatic: %s of the last %s failed, %s people, usual share %s', bad, everyone, people, round(before, 2))
      where system = p_system and paused_at is null;
  end if;
end $$;

-- ---------------------------------------------------------------- for the person, signed in on our site
create or replace function apply.me() returns uuid language plpgsql volatile set search_path = '' as $$
declare j jsonb := auth.jwt(); u uuid; s uuid;
begin
  u := nullif(j ->> 'sub', '')::uuid; s := nullif(j ->> 'session_id', '')::uuid;
  if u is null or s is null or coalesce((j ->> 'is_anonymous')::boolean, false) or not apply.signed_in(u, s) then return null; end if;
  return u;
exception when invalid_text_representation then return null;
end $$;

-- The person pressed Start on exactly these jobs, answers and files. p_jobs: [{ id, url, company, answers, files }]
create or replace function public.apply_start(p_jobs jsonb, p_version text) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare
  u uuid := apply.me(); one jsonb; ref record; no text; key text; run apply.runs; yes jsonb := '[]'; refused jsonb := '[]'; tally jsonb := '{}'; each record;
begin
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  if jsonb_typeof(p_jobs) is distinct from 'array' or jsonb_array_length(p_jobs) not between 1 and 25 then return '{"ok": false, "reason": "fields"}'; end if;
  for one in select * from jsonb_array_elements(p_jobs) loop
    if coalesce(one ->> 'id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' and length(btrim(one ->> 'company')) between 1 and 200 and length(one ->> 'url') <= 2000
      and one ->> 'answers' ~ '^[0-9a-f]{64}$' and one ->> 'files' ~ '^[0-9a-f]{64}$', false) is false then return jsonb_build_object('ok', false, 'reason', 'fields', 'id', one -> 'id'); end if;
  end loop;
  if (select count(distinct lower(x ->> 'id')) from jsonb_array_elements(p_jobs) x) < jsonb_array_length(p_jobs) then return '{"ok": false, "reason": "fields"}'; end if;
  perform apply.wait_turn(u);
  if (select count(*) from apply.runs where user_id = u and started_at > clock_timestamp() - interval '24 hours') >= 60 then return '{"ok": false, "reason": "daily"}'; end if;
  key := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');   -- 244 random bits
  insert into apply.runs (user_id, key_hash, session_id) values (u, sha256(convert_to(key, 'UTF8')), (auth.jwt() ->> 'session_id')::uuid) returning * into run;
  for one in select * from jsonb_array_elements(p_jobs) loop
    select * into ref from apply.job_of(one ->> 'url');
    if ref.system is null then no := 'link';
    elsif not exists (select 1 from public.applications a where a.id = (one ->> 'id')::uuid and a.user_id = u) then no := 'fields';   -- somebody else's job, or none
    else no := apply.why_not(u, ref.system, ref.tenant, ref.job_key, apply.flat(one ->> 'company'), p_version); end if;
    if no <> '' then refused := refused || jsonb_build_object('id', one ->> 'id', 'reason', no); continue; end if;
    insert into apply.jobs (user_id, run_id, application_id, system, job_key, tenant, company, answers_print, files_print)
      values (u, run.id, (one ->> 'id')::uuid, ref.system, ref.job_key, ref.tenant, apply.flat(one ->> 'company'), one ->> 'answers', one ->> 'files');
    yes := yes || to_jsonb(one ->> 'id');
    tally := tally || jsonb_build_object(ref.system, coalesce((tally ->> ref.system)::int, 0) + 1);
  end loop;
  if yes = '[]' then
    delete from apply.runs where id = run.id;
    return jsonb_build_object('ok', false, 'reason', refused -> 0 -> 'reason', 'refused', refused);
  end if;
  for each in select * from jsonb_each_text(tally) t order by t.key loop perform apply.count(each.key, 'start', '', each.value::int); end loop;
  return jsonb_build_object('ok', true, 'key', key, 'validMs', 43200000, 'jobs', yes, 'refused', refused);
end $$;

create or replace function public.apply_stop() returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare u uuid := apply.me();
begin
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  perform apply.wait_turn(u);
  update apply.runs set stopped_at = clock_timestamp() where user_id = u and stopped_at is null;
  return jsonb_build_object('ok', true, 'finishing', exists (select 1 from apply.jobs where user_id = u and state = 'pressing'));
end $$;

create or replace function public.apply_set_limit(p_limit int) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare u uuid := apply.me();
begin
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  if p_limit is null or p_limit not between 1 and 25 then return '{"ok": false, "reason": "fields"}'; end if;
  perform apply.wait_turn(u);
  update apply.people set daily_limit = p_limit where user_id = u;
  return jsonb_build_object('ok', true, 'limit', p_limit);
end $$;

-- everything we hold about this person's applications, for the page and for "what do you know about me"
create or replace function public.apply_mine() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare u uuid := apply.me(); plan record; t timestamptz := clock_timestamp();
begin
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  select * into plan from apply.plan_of(u);
  return jsonb_build_object('ok', true, 'on', (select is_on from apply.config),
    'limit', coalesce((select daily_limit from apply.people where user_id = u), 10),
    'today', (select count(*) from apply.jobs where user_id = u and state <> 'by hand' and ((state = 'allowed' and allowed_at > t - interval '60 seconds') or pressed_at > t - interval '24 hours')),
    'plan', case when plan.per_month is null then null else jsonb_build_object('perMonth', plan.per_month, 'since', plan.since,
      'used', (select count(*) from apply.jobs where user_id = u and state = 'sent' and pressed_at >= plan.since)) end,
    'jobs', coalesce((select jsonb_agg(jsonb_build_object('ref', id, 'id', application_id, 'system', system, 'number', job_key, 'company', company, 'state', state, 'reason', reason,
        'approved', approved_at, 'pressed', pressed_at, 'ended', ended_at, 'proof', proof, 'forgottenOn', forget_at) order by approved_at desc)
      from (select * from apply.jobs where user_id = u order by approved_at desc limit 500) x), '[]'));
end $$;

-- "It went through" and "It did not", for a job that was not confirmed or waits for the employer. "It did not" never makes Autopilot send it again
create or replace function public.apply_tell(p_ref uuid, p_went boolean) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare u uuid := apply.me(); j apply.jobs;
begin
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  if p_went is null then return '{"ok": false, "reason": "fields"}'; end if;
  perform apply.wait_turn(u);
  select * into j from apply.jobs where id = p_ref and user_id = u;
  if j.id is null then return '{"ok": false, "reason": "fields"}'; end if;
  if j.state in ('not confirmed', 'confirm with employer') then
    update apply.jobs set state = case when p_went then 'sent' else 'not confirmed' end, reason = case when p_went then 'said-yes' else 'said-no' end where id = j.id returning * into j;
    perform apply.count(j.system, case when p_went then 'told sent' else 'told not sent' end);
  end if;
  return jsonb_build_object('ok', true, 'state', j.state);
end $$;

-- a job the person sent without Autopilot. Autopilot must never send it again
create or replace function public.apply_by_hand(p_url text, p_company text) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare u uuid := apply.me(); ref record;
begin
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  select * into ref from apply.job_of(p_url);
  if ref.system is null then return '{"ok": false, "reason": "link"}'; end if;
  perform apply.wait_turn(u);
  if (select count(*) from apply.jobs where user_id = u and state = 'by hand') >= 5000 then return '{"ok": false, "reason": "daily"}'; end if;
  insert into apply.jobs (user_id, system, job_key, tenant, company, state, pressed_at) values (u, ref.system, ref.job_key, ref.tenant, apply.flat(p_company), 'by hand', clock_timestamp()) on conflict do nothing;
  return '{"ok": true}';
end $$;

-- "Delete what you know." At once: runs, proof, fingerprints, links to the job list. The bare fact that a job was sent stays 31 more days, because
-- without it the monthly plan, the daily limit and "never twice" could be reset with one click. Then apply.sweep() deletes that too.
create or replace function public.apply_forget() returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare u uuid := apply.me(); t timestamptz := clock_timestamp();
begin
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  perform apply.wait_turn(u);
  delete from apply.runs where user_id = u;
  delete from apply.jobs where user_id = u and allowed_at is null and state <> 'by hand';
  update apply.jobs set proof = null, answers_print = null, files_print = null, application_id = null, permit_hash = null, forget_at = coalesce(forget_at, t + interval '31 days') where user_id = u;
  return jsonb_build_object('ok', true, 'allGoneBy', (select max(forget_at) from apply.jobs where user_id = u));
end $$;

-- ---------------------------------------------------------------- for the extension, with the key of one run
-- Right before the click. Yes only when everything speaks for it
create or replace function public.apply_claim(p_key text, p_job uuid, p_url text, p_answers text, p_files text, p_version text, p_limit int default null) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare r apply.runs; j apply.jobs; ref record; no text; permit text;
begin
  select * into r from apply.runs where key_hash = sha256(convert_to(p_key, 'UTF8'));
  if r.id is null then return '{"ok": false, "reason": "signed-out"}'; end if;   -- a stranger. Nothing is written, not even a number
  perform apply.wait_turn(r.user_id);
  select * into r from apply.runs where id = r.id;                               -- again: Stop may have come while we waited
  select * into j from apply.jobs where run_id = r.id and application_id = p_job;
  if j.id is null then return '{"ok": false, "reason": "approval"}'; end if;
  select * into ref from apply.job_of(p_url);
  no := case
    when j.state <> 'waiting' then 'used'                                        -- one permission for one approval, never a second
    when r.stopped_at is not null then 'stopped'
    when not apply.signed_in(r.user_id, r.session_id) then 'signed-out'
    when r.ends_at <= clock_timestamp() then 'approval'
    when (ref.system, ref.job_key) is distinct from (j.system, j.job_key) or p_answers is distinct from j.answers_print or p_files is distinct from j.files_print then 'approval'
    else apply.why_not(r.user_id, j.system, j.tenant, j.job_key, j.company, p_version, p_limit) end;
  if no <> '' then
    perform apply.count(j.system, 'refused', no);
    return jsonb_build_object('ok', false, 'reason', no);
  end if;
  permit := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  update apply.jobs set state = 'allowed', allowed_at = clock_timestamp(), permit_hash = sha256(convert_to(permit, 'UTF8')) where id = j.id;
  perform apply.count(j.system, 'allowed');
  return jsonb_build_object('ok', true, 'permit', permit, 'validMs', 60000);     -- a length of time, never a time of day: clocks differ
end $$;

-- The click itself. Uses the permission up, once, by our clock. No yes: no click
create or replace function public.apply_use(p_key text, p_job uuid, p_permit text) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare r apply.runs; j apply.jobs; c boolean; s boolean; no text;
begin
  select * into r from apply.runs where key_hash = sha256(convert_to(p_key, 'UTF8'));
  if r.id is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  perform apply.wait_turn(r.user_id);
  select * into r from apply.runs where id = r.id;
  select * into j from apply.jobs where run_id = r.id and application_id = p_job;
  select is_on into c from apply.config;
  select is_on and paused_at is null into s from apply.systems where system = j.system;
  no := case
    when j.id is null then 'approval'
    when j.state = 'needs you' and j.reason = 'expired' then 'expired'
    when j.state <> 'allowed' or j.permit_hash is distinct from sha256(convert_to(p_permit, 'UTF8')) then 'used'
    when r.stopped_at is not null then 'stopped'
    when not apply.signed_in(r.user_id, r.session_id) then 'signed-out'
    when c is not true then 'off'
    when s is not true then 'system-off'
    when exists (select 1 from apply.blocked_companies where company in (j.company, apply.flat(j.tenant))) then 'company-off'
    else '' end;
  if no <> '' then return jsonb_build_object('ok', false, 'reason', no); end if;
  update apply.jobs set state = 'pressing', pressed_at = clock_timestamp(), permit_hash = null where id = j.id;
  perform apply.count(j.system, 'pressed');
  return '{"ok": true}';
end $$;

-- How it ended. Saying it twice changes nothing, a later proof can only make it better, and Sent never goes back.
-- Works for 30 days, also after Stop and after signing out: the truth about something that was sent is always welcome.
create or replace function public.apply_result(p_key text, p_job uuid, p_state text, p_reason text default '', p_proof text default null, p_pressed boolean default null) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare r apply.runs; j apply.jobs; clicked boolean; said text;
begin
  select * into r from apply.runs where key_hash = sha256(convert_to(p_key, 'UTF8'));
  if r.id is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  if p_state is null or p_state not in ('sent', 'confirm with employer', 'not confirmed', 'needs you', 'failed') or coalesce(p_reason, '') !~ '^[a-z0-9-]{0,40}$'
    or (p_state in ('sent', 'confirm with employer') and coalesce(btrim(p_proof), '') = '') or (p_state in ('needs you', 'failed') and p_pressed is null) then return '{"ok": false, "reason": "fields"}'; end if;
  perform apply.wait_turn(r.user_id);
  select * into j from apply.jobs where run_id = r.id and application_id = p_job;
  if j.id is null then return '{"ok": false, "reason": "approval"}'; end if;
  clicked := j.state = 'pressing' or (j.state = 'not confirmed' and j.reason = 'no-result');
  if not (case
    when clicked then true
    when j.state in ('waiting', 'allowed') or (j.state = 'needs you' and j.reason = 'expired') then p_state in ('needs you', 'failed') and not p_pressed
    when j.state = 'not confirmed' then p_state in ('sent', 'confirm with employer')
    when j.state = 'confirm with employer' then p_state = 'sent'
    else false end) then
    if j.state in ('waiting', 'allowed') or j.reason = 'expired' then return '{"ok": false, "reason": "not-used"}'; end if;   -- "sent" without a permission that was used
    return jsonb_build_object('ok', true, 'state', j.state);
  end if;
  -- the page's own words, without addresses and phone numbers
  said := case when p_state in ('sent', 'confirm with employer', 'not confirmed') and p_proof is not null and j.forget_at is null then
    left(regexp_replace(regexp_replace(left(p_proof, 2000), '[^\s@<>]+@[^\s@<>]+', '[email]', 'g'), '\+?\d[\d ().-]{8,}\d', '[number]', 'g'), 600) end;
  update apply.jobs set state = p_state, reason = coalesce(p_reason, ''), proof = coalesce(said, proof), permit_hash = null, ended_at = clock_timestamp(),
    pressed_at = case when p_state in ('needs you', 'failed') and not p_pressed then null else pressed_at end where id = j.id;
  perform apply.count(j.system, p_state, p_reason);
  if apply.is_bad(p_state, coalesce(p_reason, '')) then perform apply.watch(j.system); end if;
  return jsonb_build_object('ok', true, 'state', p_state);
end $$;

-- Stop, from the extension. Stops everything of this person on every device
create or replace function public.apply_halt(p_key text) returns jsonb language plpgsql volatile security definer set search_path = '' set lock_timeout = '3s' as $$
declare u uuid;
begin
  select user_id into u from apply.runs where key_hash = sha256(convert_to(p_key, 'UTF8'));
  if u is null then return '{"ok": false, "reason": "signed-out"}'; end if;
  perform apply.wait_turn(u);
  update apply.runs set stopped_at = clock_timestamp() where user_id = u and stopped_at is null;
  return jsonb_build_object('ok', true, 'finishing', exists (select 1 from apply.jobs where user_id = u and state = 'pressing'));
end $$;

-- ---------------------------------------------------------------- for us
-- select apply.turn('all', true);  select apply.turn('greenhouse', false, 'their form changed');
create or replace function apply.turn(p_what text, p_on boolean, p_why text default '') returns text language plpgsql volatile set search_path = '' as $$
begin
  if p_on is null then raise exception 'say true or false'; end if;
  if p_what = 'all' then update apply.config set is_on = p_on, why = p_why;
  else
    update apply.systems set is_on = p_on, why = p_why, paused_at = null, watch_from = case when p_on then clock_timestamp() else watch_from end where system = p_what;
    if not found then raise exception 'no system called %', p_what; end if;
  end if;
  return p_what || case when p_on then ' is on' else ' is off' end;
end $$;
create or replace function apply.block_company(p_name text, p_block boolean default true) returns text language plpgsql volatile set search_path = '' as $$
begin
  if apply.flat(p_name) = '' then raise exception 'no name'; end if;
  if p_block then insert into apply.blocked_companies values (apply.flat(p_name)) on conflict do nothing; else delete from apply.blocked_companies where company = apply.flat(p_name); end if;
  return apply.flat(p_name) || case when p_block then ' is blocked' else ' is free' end;
end $$;

create or replace function public.apply_numbers(p_days int default 7) returns jsonb language sql volatile security definer set search_path = '' as $$
  select jsonb_build_object('on', (select is_on from apply.config),
    'systems', (select jsonb_agg(jsonb_build_object('system', system, 'on', is_on, 'pausedAt', paused_at, 'why', why) order by system) from apply.systems),
    'counts', coalesce((select jsonb_agg(jsonb_build_object('day', day, 'system', system, 'what', what, 'reason', reason, 'n', n) order by day, system, what, reason)
      from apply.counts where day > (clock_timestamp() at time zone 'UTC')::date - least(greatest(p_days, 1), 400)), '[]')) $$;

-- Once an hour (02-hourly.sql). The rules above hold without it. It only tidies up and deletes
create or replace function apply.sweep() returns void language plpgsql volatile set search_path = '' as $$
declare t timestamptz := clock_timestamp();
begin
  update apply.jobs set state = 'needs you', reason = 'expired', permit_hash = null, ended_at = t
    where id in (select id from apply.jobs where state = 'allowed' and allowed_at <= t - interval '60 seconds' for update skip locked);
  -- pressed, and never heard of again: it may be in. It stays blocked, and a late result can still correct it
  update apply.jobs set state = 'not confirmed', reason = 'no-result', ended_at = t
    where id in (select id from apply.jobs where state = 'pressing' and pressed_at <= t - interval '1 hour' for update skip locked);
  -- at most 20000 rows a time, so a clean-up that was missed for weeks catches up over some hours
  delete from apply.jobs where id in (select id from apply.jobs where forget_at <= t limit 20000 for update skip locked);
  delete from apply.jobs where id in (select id from apply.jobs where approved_at <= t - interval '31 days' and state in ('waiting', 'needs you', 'failed') limit 20000 for update skip locked);
  delete from apply.runs where id in (select id from apply.runs where started_at <= t - interval '30 days' limit 20000 for update skip locked);
  update apply.jobs set answers_print = null, files_print = null, tenant = '', company = '' where id in (select id from apply.jobs where approved_at <= t - interval '32 days' and company <> '' limit 20000 for update skip locked);
  update apply.jobs set proof = null where id in (select id from apply.jobs where approved_at <= t - interval '180 days' and proof is not null limit 20000 for update skip locked);
  delete from apply.counts where day < (t at time zone 'UTC')::date - 400;
end $$;

-- ---------------------------------------------------------------- who may call what
-- Supabase gives new functions in public to everybody, so everything is taken away first and given back one by one
revoke all on all functions in schema apply from public, anon, authenticated, service_role;
do $$ declare f text; begin
  for f in select oid::regprocedure::text from pg_proc where pronamespace = 'public'::regnamespace and proname in
    ('apply_start', 'apply_stop', 'apply_set_limit', 'apply_mine', 'apply_tell', 'apply_by_hand', 'apply_forget', 'apply_claim', 'apply_use', 'apply_result', 'apply_halt', 'apply_numbers') loop
    execute 'revoke all on function ' || f || ' from public, anon, authenticated, service_role';
  end loop;
end $$;
grant execute on function public.apply_start(jsonb, text), public.apply_stop(), public.apply_set_limit(int), public.apply_mine(), public.apply_tell(uuid, boolean), public.apply_by_hand(text, text), public.apply_forget() to authenticated;
grant execute on function public.apply_claim(text, uuid, text, text, text, text, int), public.apply_use(text, uuid, text), public.apply_result(text, uuid, text, text, text, boolean), public.apply_halt(text) to anon, authenticated;
grant execute on function public.apply_numbers(int) to service_role;

commit;
notify pgrst, 'reload schema';
