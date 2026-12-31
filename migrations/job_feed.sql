-- job_feed.sql (12-30): PROPOSED, NOT RUN. The "Jobs for you" tab: the open jobs, what each person looks for, and the free daily limit.
-- Nobody but the two server functions can read or write any of this: row rules are on, no rule lets a visitor in, and every function below is
-- callable by service_role only. So the 3-a-day limit cannot be walked around from the page.
-- THE SWITCH: update public.job_feed_settings set enabled = true;   (off by default; off again hides the tab on the next page load)
-- Undo: drop everything named job_feed_*; no older table is changed.

create table if not exists public.job_feed_settings (
  only_row boolean primary key default true check (only_row),
  enabled boolean not null default false,
  free_per_day int not null default 3 check (free_per_day between 0 and 50),
  loaded_at timestamptz                     -- when the last complete daily load ended
);
insert into public.job_feed_settings default values on conflict do nothing;

-- US towns and ZIP codes with their middle point (US Census Gazetteer 2024, public domain). Filled from supabase/seed/us_places.csv.
create table if not exists public.job_feed_places (
  name text not null, state text not null, lat real not null, lon real not null, size real not null default 0
);
create index if not exists job_feed_places_name on public.job_feed_places (lower(name) text_pattern_ops);

-- One open job. "needs" is our own short list of what it asks for; the match counts that. "posting" is the employer's text, kept only so a
-- person's resume can be tailored to that job: it is handed over when they press Tailor and never shown in this tab, which links to the employer's page.
create table if not exists public.job_feed_jobs (
  id bigint primary key,                   -- 52 bits of the hash of the source's own id: the same job keeps its number from day to day
  mark int not null,                       -- hash of the row, so the daily load only sends what changed
  title text not null, company text not null, firm text not null default '',      -- firm: the company's name without Inc, LLC and spaces, to find it again
  city text not null default '', state text not null default '', lat real, lon real, remote boolean not null default false,
  pay_min real, pay_max real, pay_unit text check (pay_unit in ('hour', 'day', 'week', 'month', 'year')),
  family text,                             -- kind of work (supabase/functions/_shared/job-feed/family.mjs)
  system text not null default '',         -- the hiring system: greenhouse, workday, ...
  url text not null check (url ~ '^https://'),
  posted date,                             -- null: the employer gives no date
  needs text not null default '', posting text not null default '',
  kind text, shift text,                   -- 'Full time', 'Nights': only when the posting says so
  apply_url text,                          -- where the application really is, when the job page only points to it
  closed_at timestamptz, checked_at timestamptz      -- what we saw when a person opened it
);
alter table public.job_feed_jobs add column if not exists hard jsonb;       -- what the job will not bend on: years, degree, license (hard.mjs)
create index if not exists job_feed_jobs_words on public.job_feed_jobs using gin (to_tsvector('english', title));
create index if not exists job_feed_jobs_firm on public.job_feed_jobs (firm text_pattern_ops);
create index if not exists job_feed_jobs_spot on public.job_feed_jobs (state, family, posted desc);

create table if not exists public.job_feed_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  title text not null check (length(title) between 2 and 120), families text[] not null default '{}',
  place text not null default '', lat real, lon real, state text not null default '',
  miles int not null default 25 check (miles between 5 and 200),
  pay numeric check (pay > 0), pay_unit text not null default 'year' check (pay_unit in ('hour', 'year')),
  remote text not null default 'also' check (remote in ('no', 'also', 'only')),
  updated_at timestamptz not null default now()
);
alter table public.job_feed_prefs drop constraint if exists job_feed_prefs_title_check; alter table public.job_feed_prefs add constraint job_feed_prefs_title_check check (length(title) between 2 and 400);      -- up to six titles
alter table public.job_feed_prefs add column if not exists find jsonb;       -- what the typed title looks for, worked out by find.mjs: { words, must, near, near_families, level }
alter table public.job_feed_prefs drop constraint if exists job_feed_prefs_miles_check; alter table public.job_feed_prefs add constraint job_feed_prefs_miles_check check (miles between 1 and 250);
alter table public.job_feed_prefs add column if not exists filters jsonb;      -- hours, shift, level, days, never, keep_no_pay (filters.mjs). null: none

-- The free limit: which jobs a person was shown on one day (US Central).
create table if not exists public.job_feed_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null, job_ids bigint[] not null default '{}',
  primary key (user_id, day)
);

-- Remembered match counts. stamp changes when the resume, the posting or the way of counting does.
create table if not exists public.job_feed_scores (
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id bigint not null references public.job_feed_jobs(id) on delete cascade,
  resume_id uuid not null, stamp text not null,
  have int not null, total int not null,
  primary key (user_id, job_id, resume_id)
);
alter table public.job_feed_scores add column if not exists part real not null default 0, add column if not exists whole real not null default 0;      -- the weighed sums behind the number
create index if not exists job_feed_scores_job on public.job_feed_scores (job_id);

do $$ declare t text; begin
  foreach t in array array['settings','places','jobs','prefs','days','scores'] loop
    execute format('alter table public.job_feed_%s enable row level security', t);
    execute format('revoke all on public.job_feed_%s from anon, authenticated', t);
    execute format('grant all on public.job_feed_%s to service_role', t);
  end loop;
end $$;

-- "Dallas, TX", "Dallas" or "75201" -> one point. A name in several states without a state: the largest town.
create or replace function public.job_feed_place(q text) returns jsonb language sql stable set search_path = public as $$
  with a as (select trim(split_part(q, ',', 1)) as town, upper(trim(split_part(q, ',', 2))) as st)
  select to_jsonb(p) from (
    select name, state, lat, lon from job_feed_places, a
    where lower(name) = lower(a.town) and (a.st = '' or state = a.st) order by size desc limit 1) p
$$;
create or replace function public.job_feed_places_like(q text) returns jsonb language sql stable set search_path = public as $$
  with a as (select replace(replace(replace(lower(trim(split_part(q, ',', 1))), '\', ''), '%', ''), '_', '') as town, upper(regexp_replace(split_part(q, ',', 2), '[^A-Za-z]', '', 'g')) as st)
  select coalesce(jsonb_agg(label), '[]') from (
    select name || ', ' || state as label from job_feed_places, a
    where length(a.town) >= 2 and lower(name) like a.town || '%' and state like a.st || '%' and name !~ '^\d'
    order by (lower(name) = a.town) desc, size desc limit 6) x
$$;

-- Every open job that fits what one person looks for: the words of the title they typed, or the same kind of work, near enough.
-- Pay never hides a job that does not list it. The count and the list come from this one place, so they cannot disagree.
-- Fewer than 20: it widens by itself, one step at a time, until there are 20. Pay and filters have no say in that: they only take jobs away, so asking for more never shows more, and what one of them hides is exactly what comes back without it. step 1: the title, within reach. 2: near titles, within reach (find.mjs names them).
-- 3 and 4: the same two farther away, 5 to 8: farther still. The page says so on each job. Pay, "no remote" and "only remote" are never widened.
-- p_not: the jobs this person applied to (job_feed_applied). They are out before anything is counted, so the widening, the counts, the pages and the free day all agree.
drop function if exists public.job_feed_fit(uuid); drop function if exists public.job_feed_fit(uuid, bigint[]); drop function if exists public.job_feed_fit_of(public.job_feed_prefs, bigint[], boolean);
-- rel: a relative of the typed job, not the job itself ("Accounting Specialist" for an accountant): it stands under all that hold the word itself (forms.mjs)
-- a company's name for "not this company" (filters.mjs, inside.mjs): small letters, no accents, " ; " where a part of the name begins
create or replace function public.job_feed_name(p text) returns text language sql immutable set search_path = public as $$
  select trim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(lower(normalize(translate(coalesce(p, ''), '™℠®', ''), NFKD)), '\.(com|net|org|io|ai)\M', ' \1', 'g'), '[\u0300-\u036f''’.]', '', 'g'), '[][()|/,:;–—]| - ', ' ; ', 'g'), '[^a-z0-9;]+', ' ', 'g'), '\mand\M', ' ', 'g'), ' +', ' ', 'g'))
$$;
-- How senior a title is: level.mjs, rule by rule, for the filter "level" (scripts/test-filters.mjs holds both against each other)
create or replace function public.job_feed_level(p text) returns int language plpgsql immutable parallel safe set search_path = public as $$
declare t text := ' ' || trim(regexp_replace(regexp_replace(regexp_replace(lower(coalesce(p, '')), '\ymanagers\y', 'manager', 'g'), '[.,/|()–—:]+', ' ', 'g'), '\s+', ' ', 'g')) || ' ';
w text[] := string_to_array(regexp_replace(t, '[^[:alnum:]_]+', ' ', 'g'), ' ');      -- the words: a cheap first look, the rule itself only where one of its words is there
begin return case
  when w && '{manager,management,leader,leadership}' and t ~ '\y(manager|management|leader(ship)?)[- ](in[- ]training|trainee|training program)\y' then 2
  when w && '{intern,interns,internship,externship,apprentice,apprenticeship,trainee,work,student,coop,co}' and t ~ '\y(intern|interns|internship|externship|apprentice(ship)?|trainee|work[- ]study)\y|\ystudent (worker|assistant|associate|nurse|aide|employee)\y|\yco-?op\y(?!.*\y(manager|supervisor|director)\y)' then 0
  when w && '{assistant}' and t ~ '\yassistant to\y|\y(executive|administrative|personal) assistant\y' then 1
  when w && '{entry,new,junior,jr}' and t ~ '\y(entry[- ]level|new grad(uate)?s?|junior|jr)\y' then 1
  when w && '{manager,mgr,leader}' and t ~ '\y(assistant|asst|associate|deputy|co|shift|department|dept|night|overnight)[- ]([\w&''-]+ ){0,3}(manager|mgr|leader)\y' then 2
  when w && '{manager}' and t ~ '\y(store|shop) manager\y' and not t ~ '\y(district|regional|area|multi)\y' then 3
  when w && '{vp,vice,chief,president}' and t ~ '\y(vp|vice president|chief|president)\y' then 5
  when w && '{director,store}' and t ~ '\y(assistant|asst|associate|deputy)\y.*\ydirector\y|\ystore (director|leader)\y' then 3
  when w && '{director,head,manager,mgr,leader,supervisor}' and t ~ '\y(district|regional|region|area|zone|multi[- ]?(unit|store|site)|division|divisional|market|national)\y.*\y(manager|mgr|director|leader|supervisor)\y|\ydirector\y|\yhead of\y' then 4
  when w && '{manager,mgr,superintendent}' and t ~ '\y(manager|mgr|superintendent)\y' and not t ~ '\y(project|program|product|account|case|care|relationship|community|category|social media|content|territory|contract|marketing|brand|sales account) (manager|mgr)\y' then 3
  when w && '{supervisor,lead,leader,keyholder,senior,sr,foreman,forewoman,principal}' or t like '%key holder%' and t ~ '\ykey holder\y' then 2
  when w && '{associate,associates,clerk,cashier,crew,attendant,helper,aide,rep,representative,stocker,barista,worker,handler,picker,packer,assistant,salesperson,staff}' or t like '%team member%' and t ~ '\yteam member\y' then 1
  end; end $$;
-- Which filters leave this job out, as a sum (job_feed_fit_of)
create or replace function public.job_feed_hid(kind text, shift text, lvl int, posted date, title text, firm text, company text, pay_unit text, pay real, hours text[], shifts text[], levels int[], since date, never text, never_name text, never_first text, must_pay boolean, floor_year numeric) returns int language sql stable as $$
  select case when hours is not null and kind in ('Full time', 'Part time') and kind <> all (hours) then 1 else 0 end
    + case when shifts is not null and shift is not null and shift <> all (shifts) then 2 else 0 end
    + case when levels is not null and (case when lvl is null then not (1 = any (levels)) else lvl <> all (levels) end) then 4 else 0 end      -- a title that names no level is no lead's, manager's or director's job: those say so
    + case when since is not null and (posted is null or posted < since) then 8 else 0 end      -- no date: nobody can say it is new
    + case when never is not null and (lower(title) ~ never or (never_first is not null and firm ~ never_first and job_feed_name(company) ~ never_name)) then 16 else 0 end
    + case when must_pay and (pay_unit is null or pay is null) then 32 else 0 end
    + case when floor_year is not null and pay_unit is not null and pay * case pay_unit when 'hour' then 2080 when 'day' then 260 when 'week' then 52 when 'month' then 12 else 1 end < floor_year then 64 else 0 end
$$;
-- The search itself. p: a saved search or one that is only being tried out. un: the posting does not say something a filter asks for; such a job stays, under those that do.
-- np: they asked for a lowest pay and this job does not say what it pays: it stands under those that do (job_feed_pool_of).
-- hid: 0, or which filters leave this job out (1 hours, 2 shift, 4 level, 8 posted, 16 never show, 32 no pay listed, 64 pay too low). Left out here, unless p_all asks for them too: for job_feed_count
create or replace function public.job_feed_fit_of(p job_feed_prefs, p_not bigint[] default '{}', p_all boolean default false) returns table (id bigint, posted date, step int, remote boolean, rel boolean, un boolean, hid int, np boolean)
language plpgsql stable set search_path = public set plan_cache_mode = force_custom_plan as $$
declare f jsonb := p.filters; hours text[]; shifts text[]; levels int[]; since date; never text; never_name text; never_first text; must_pay boolean := coalesce(not (p.filters->>'keep_no_pay')::boolean, false); want tsquery; near tsquery; want_wide tsquery; near_wide tsquery; all_ tsquery; near_all tsquery; own tsquery; must text; near_fams text[]; near_states text[]; floor_year numeric; dlat real; dlon real; got int := 0; doers boolean := coalesce((p.find->>'doers')::boolean, false);      -- who recruits drivers drives no truck (find.mjs)
  now_step int; reach real; before real := -1;
begin
  if p.title is null then return; end if;
  if f is not null then
    hours := array(select case x when 'full' then 'Full time' else 'Part time' end from jsonb_array_elements_text(coalesce(f->'hours', '[]')) x); shifts := array(select case x when 'day' then 'Days' when 'evening' then 'Evenings' when 'night' then 'Nights' else 'Weekends' end from jsonb_array_elements_text(coalesce(f->'shift', '[]')) x);
    levels := array(select l from jsonb_array_elements_text(coalesce(f->'level', '[]')) x, unnest(case x when 'entry' then array[0, 1] when 'lead' then array[2] when 'manager' then array[3] else array[4, 5] end) l);
    hours := nullif(hours, '{}'); shifts := nullif(shifts, '{}'); levels := nullif(levels, '{}'); since := (now() at time zone 'America/Chicago')::date - (f->>'days')::int; never := f->'q'->>'title'; never_name := f->'q'->>'name'; never_first := f->'q'->>'first';
  end if;
  want := websearch_to_tsquery('english', coalesce(p.find->>'words', regexp_replace(replace(p.title, '"', ' '), '\s*[,;/]\s*', ' or ', 'g'))); must := p.find->>'must';
  near := websearch_to_tsquery('english', coalesce(p.find->>'near', '')); near_fams := array(select jsonb_array_elements_text(coalesce(p.find->'near_families', '[]')));
  want_wide := websearch_to_tsquery('english', regexp_replace(coalesce(p.find->>'words', regexp_replace(replace(p.title, '"', ' '), '\s*[,;/]\s*', ' or ', 'g')), ' -\S+', '', 'g')); near_wide := websearch_to_tsquery('english', regexp_replace(coalesce(p.find->>'near', ''), ' -\S+', '', 'g'));
  -- the index knows only the stem of a word (accountant = account); these say which words are meant. A search saved by older code has none
  all_ := to_tsquery('simple', nullif(p.find->>'exact', '')); own := to_tsquery('simple', nullif(p.find->>'own', '')); near_all := to_tsquery('simple', nullif(p.find->>'near_exact', ''));
  floor_year := case when p.pay_unit = 'hour' then p.pay * 2080 else p.pay end;
  for now_step in 1..8 loop
    if now_step % 2 = 1 then
      exit when now_step > 1 and (p.remote = 'only' or p.lat is null);
      if now_step > 1 then before := reach; end if;
      reach := case now_step when 1 then p.miles when 3 then greatest(p.miles * 2, 60) when 5 then least(greatest(p.miles * 4, 200), 600) else 600 end;
      dlat := reach / 69.0; dlon := reach / (69.0 * greatest(0.2, cos(radians(coalesce(p.lat, 0)))));
      select coalesce(array_agg(distinct s.state), '{}') into near_states from job_feed_places s where s.lat between p.lat - dlat and p.lat + dlat and s.lon between p.lon - dlon and p.lon + dlon;
    end if;
    continue when now_step % 2 = 0 and numnode(near) = 0 and near_fams = '{}';
    for id, posted, step, remote, rel, un, hid, np in with c as materialized (select j.id, j.posted, j.remote, now_step % 2 = 1 and own is not null and numnode(want) > 0 and not (to_tsvector('simple', j.title) @@ own) and not coalesce(j.family = any (p.families), false) as rel, j.kind, j.shift, j.title, j.firm, j.company, j.pay_unit, coalesce(j.pay_max, j.pay_min) as pay, case when levels is not null then job_feed_level(j.title) end as lvl from job_feed_jobs j
      where j.closed_at is null and not (j.id = any (p_not))
        and case when now_step % 2 = 1 then (((to_tsvector('english', j.title) @@ want and (all_ is null or to_tsvector('simple', j.title) @@ all_)) or (must is not null and numnode(want) = 0)) and (must is null or j.title ~ must)) or j.family = any (p.families)
          else ((to_tsvector('english', j.title) @@ near and (near_all is null or to_tsvector('simple', j.title) @@ near_all)) or j.family = any (near_fams))
            and not ((((to_tsvector('english', j.title) @@ want and (all_ is null or to_tsvector('simple', j.title) @@ all_)) or (must is not null and numnode(want) = 0)) and (must is null or j.title ~ must)) or coalesce(j.family = any (p.families), false)) end
        and (to_tsvector('english', j.title) @@ case when now_step % 2 = 1 then want_wide else near_wide end or j.family = any (case when now_step % 2 = 1 then p.families else near_fams end) or must is not null)      -- the same again, plainly and without the "not this word": this line is what the index can use, and a "not" makes it three times slower
        and ((now_step < 3 and p.remote <> 'no' and j.remote)
          or (p.remote <> 'only' and (p.remote = 'also' or not j.remote) and (now_step < 3 or not j.remote) and j.state = any (near_states)
            and j.lat between p.lat - dlat and p.lat + dlat and j.lon between p.lon - dlon and p.lon + dlon
            and 3959 * acos(least(1, sin(radians(p.lat)) * sin(radians(j.lat)) + cos(radians(p.lat)) * cos(radians(j.lat)) * cos(radians(j.lon - p.lon)))) <= reach
            and (now_step < 3 or 3959 * acos(least(1, sin(radians(p.lat)) * sin(radians(j.lat)) + cos(radians(p.lat)) * cos(radians(j.lat)) * cos(radians(j.lon - p.lon)))) > before)))
        )
      select c.id, c.posted, now_step, c.remote, c.rel, f is not null and ((hours is not null and (c.kind is null or c.kind not in ('Full time', 'Part time'))) or (shifts is not null and c.shift is null) or (levels is not null and c.lvl is null)), h.hid, floor_year is not null and (c.pay_unit is null or c.pay is null)
      from c cross join lateral (select case when f is null and floor_year is null then 0 else job_feed_hid(c.kind, c.shift, c.lvl, c.posted, c.title, c.firm, c.company, c.pay_unit, c.pay, hours, shifts, levels, since, never, never_name, never_first, must_pay, floor_year) end as hid) h
      where not (doers and c.title ~* '\m(recruiters?|recruiting (partner|specialist|coordinator|manager|assistant|agent|associate|consultant|lead|director)s?)\M') loop if p_all or hid = 0 then return next; end if; got := got + 1; end loop;
    exit when got >= 20;
  end loop;
  -- a word this site has no forms for, and hardly any job: then the titles that share its beginning may come too, as similar ones
  if got < 5 and (p.find->>'loose')::boolean and all_ is not null then
    dlat := p.miles / 69.0; dlon := p.miles / (69.0 * greatest(0.2, cos(radians(coalesce(p.lat, 0)))));
    for id, posted, step, remote, rel, un, hid, np in with c as materialized (select j.id, j.posted, j.remote, true as rel, j.kind, j.shift, j.title, j.firm, j.company, j.pay_unit, coalesce(j.pay_max, j.pay_min) as pay, case when levels is not null then job_feed_level(j.title) end as lvl from job_feed_jobs j
      where j.closed_at is null and not (j.id = any (p_not)) and to_tsvector('english', j.title) @@ want and not (to_tsvector('simple', j.title) @@ all_) and (must is null or j.title ~ must)
        and not coalesce(j.family = any (p.families), false) and not coalesce(j.family = any (near_fams), false) and not (numnode(near) > 0 and to_tsvector('english', j.title) @@ near)
        and ((p.remote <> 'no' and j.remote) or (p.remote <> 'only' and (p.remote = 'also' or not j.remote) and j.lat between p.lat - dlat and p.lat + dlat and j.lon between p.lon - dlon and p.lon + dlon
          and 3959 * acos(least(1, sin(radians(p.lat)) * sin(radians(j.lat)) + cos(radians(p.lat)) * cos(radians(j.lat)) * cos(radians(j.lon - p.lon)))) <= p.miles))
        )
      select c.id, c.posted, 2, c.remote, c.rel, f is not null and ((hours is not null and (c.kind is null or c.kind not in ('Full time', 'Part time'))) or (shifts is not null and c.shift is null) or (levels is not null and c.lvl is null)), h.hid, floor_year is not null and (c.pay_unit is null or c.pay is null)
      from c cross join lateral (select case when f is null and floor_year is null then 0 else job_feed_hid(c.kind, c.shift, c.lvl, c.posted, c.title, c.firm, c.company, c.pay_unit, c.pay, hours, shifts, levels, since, never, never_name, never_first, must_pay, floor_year) end as hid) h
      where not (doers and c.title ~* '\m(recruiters?|recruiting (partner|specialist|coordinator|manager|assistant|agent|associate|consultant|lead|director)s?)\M') loop if p_all or hid = 0 then return next; end if; got := got + 1; end loop;
  end if;
end $$;
create or replace function public.job_feed_fit(p_user uuid, p_not bigint[] default '{}') returns table (id bigint, posted date, step int, remote boolean, rel boolean, un boolean, np boolean) language sql stable set search_path = public as $$
  select f.id, f.posted, f.step, f.remote, f.rel, f.un, f.np from job_feed_prefs p, job_feed_fit_of(p, p_not) f where p.user_id = p_user
$$;
-- For the open panel: how many jobs a search that is not saved would show, its titles when there are several kinds of work, and for each filter how many jobs it leaves out (hides) and how many would
-- come back without it (back: those that no other filter leaves out too; a job without a listed pay is never also too low, so pay and keep_no_pay add up). nopay: how many of the total do not say what they pay, when a lowest pay is asked. Writes nothing.
create or replace function public.job_feed_count(p jsonb, p_not bigint[] default '{}', p_titles boolean default false) returns jsonb language plpgsql stable set search_path = public as $$
declare q job_feed_prefs := jsonb_populate_record(null::job_feed_prefs, p); r jsonb; more boolean := q.filters is not null or q.pay is not null;
begin
  with a as materialized (select * from job_feed_fit_of(q, p_not, more)) select jsonb_build_object('total', count(*) filter (where hid = 0), 'near', count(*) filter (where hid = 0 and step = 2), 'far', count(*) filter (where hid = 0 and step > 2), 'unlisted', count(*) filter (where hid = 0 and un), 'nopay', count(*) filter (where hid = 0 and np),
      'titles', case when p_titles then (select coalesce(jsonb_agg(jsonb_build_array(t, n)), '[]') from (select j.title t, count(*) n from a join job_feed_jobs j on j.id = a.id where a.hid = 0 group by 1) x) end)
    || case when more then (select jsonb_build_object('hides', jsonb_object_agg(k, n), 'back', jsonb_object_agg(k, b)) from (select k, count(*) filter (where a.hid & bit > 0) n, count(*) filter (where a.hid = bit) b
      from (values ('hours', 1), ('shift', 2), ('level', 4), ('days', 8), ('never', 16), ('keep_no_pay', 32), ('pay', 64)) v(k, bit) left join a on a.hid > 0 where case k when 'pay' then q.pay is not null else coalesce(q.filters ? k, false) end group by k) x) else '{}' end into r from a;
  return r;
end $$;
create or replace function public.job_feed_miles(q job_feed_prefs, p_id bigint) returns double precision language sql stable set search_path = public as $$
  select 3959 * acos(least(1, sin(radians(q.lat)) * sin(radians(j.lat)) + cos(radians(q.lat)) * cos(radians(j.lat)) * cos(radians(j.lon - q.lon)))) from job_feed_jobs j where j.id = p_id
$$;
drop function if exists public.job_feed_pool(uuid, int, int); drop function if exists public.job_feed_pool(uuid, int, int, text, boolean);
-- p_where: all, near (not remote) or remote. counts: how many each of the three has in the whole search. p_mix: near and remote take turns, newest first on both sides, so neither fills the first p_max alone
-- The order: inside the chosen distance before farther away; there, when a lowest pay is asked, jobs that list it before those that do not; then the typed title before similar ones, what says all the filters ask before what leaves something out.
-- p_near: the closest first, whatever else, and remote jobs after them. mi: how far, for that order only
create or replace function public.job_feed_pool_of(q job_feed_prefs, p_max int, p_skip int default 0, p_where text default 'all', p_mix boolean default false, p_not bigint[] default '{}', p_near boolean default false) returns jsonb language sql stable set search_path = public as $$
  with a as materialized (select x.*, (x.step + 1) / 2 as area from job_feed_fit_of(q, p_not) x), f as materialized (select a.*, case when p_mix then row_number() over (partition by a.step, a.np, a.un, a.rel, a.remote order by a.posted desc nulls last, a.id) else 0 end as turn, case when p_near and not a.remote then job_feed_miles(q, a.id) end as mi from a where p_where = 'all' or a.remote = (p_where = 'remote'))
  select jsonb_build_object('total', (select count(*) from f), 'near', (select count(*) from f where step = 2), 'far', (select count(*) from f where step > 2),
    'counts', (select jsonb_build_object('all', count(*), 'near', count(*) filter (where not a.remote), 'remote', count(*) filter (where a.remote)) from a),
    'jobs', coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object('step', f.step, 'rel', f.rel, 'un', f.un, 'np', f.np) order by f.mi nulls last, f.area, f.np, f.step, f.un, f.rel, f.turn, f.posted desc nulls last, f.id)      -- named one by one: the long posting is never even read from the disk
      from (select * from f order by mi nulls last, area, np, step, un, rel, turn, posted desc nulls last, id limit p_max offset p_skip) f join job_feed_jobs j on j.id = f.id cross join lateral (select j.id, j.mark, j.title, j.company, j.firm, j.city, j.state, j.lat, j.lon, j.remote, j.pay_min, j.pay_max, j.pay_unit, j.family, j.system, j.url, j.posted, j.needs, j.hard, j.kind, j.shift, j.apply_url, j.closed_at, j.checked_at) x), '[]'))
$$;
create or replace function public.job_feed_pool(p_user uuid, p_max int, p_skip int default 0, p_where text default 'all', p_mix boolean default false, p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select job_feed_pool_of(coalesce((select p from job_feed_prefs p where p.user_id = p_user), null::job_feed_prefs), p_max, p_skip, p_where, p_mix, p_not)
$$;
-- The same, the closest first.
create or replace function public.job_feed_pool_near(p_user uuid, p_max int, p_skip int default 0, p_where text default 'all', p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select job_feed_pool_of(coalesce((select p from job_feed_prefs p where p.user_id = p_user), null::job_feed_prefs), p_max, p_skip, p_where, false, p_not, true)
$$;
-- The same for a search that is only being tried out in the open panel: its best jobs are the first ones of the list it would show. Writes nothing.
create or replace function public.job_feed_pool_try(p jsonb, p_max int, p_mix boolean default false, p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select job_feed_pool_of(jsonb_populate_record(null::job_feed_prefs, p), p_max, 0, 'all', p_mix, p_not)
$$;
-- Which of these jobs would a search that is being tried out show? For a free member: only today's free jobs are ever named to them.
create or replace function public.job_feed_among(p jsonb, p_ids bigint[], p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(f.id, f.step, f.rel, f.un, f.np)), '[]') from job_feed_fit_of(jsonb_populate_record(null::job_feed_prefs, p), p_not) f where f.id = any (p_ids)
$$;
drop function if exists public.job_feed_jobs_by_id(uuid, bigint[]);
create or replace function public.job_feed_jobs_by_id(p_user uuid, p_ids bigint[], p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  with f as materialized (select id, step from job_feed_fit(p_user, p_not))
  select coalesce(jsonb_agg(to_jsonb(x) || jsonb_build_object('fits', exists (select 1 from f where f.id = j.id), 'step', coalesce((select f.step from f where f.id = j.id), 1)) order by j.posted desc nulls last, j.id), '[]')
  from job_feed_jobs j cross join lateral (select j.id, j.mark, j.title, j.company, j.firm, j.city, j.state, j.lat, j.lon, j.remote, j.pay_min, j.pay_max, j.pay_unit, j.family, j.system, j.url, j.posted, j.needs, j.hard, j.kind, j.shift, j.apply_url, j.closed_at, j.checked_at) x where j.id = any (p_ids)
$$;
-- Several kinds of work in one search (core.mjs): which job belongs to which is said there, by its title. So first the bare titles of the whole search, then the rows of the few that are shown.
create or replace function public.job_feed_titles_of(q job_feed_prefs, p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(f.id, f.step, f.remote, f.posted, j.title, f.rel, f.un, f.np, case when not f.remote then round((3959 * acos(least(1, sin(radians(q.lat)) * sin(radians(j.lat)) + cos(radians(q.lat)) * cos(radians(j.lat)) * cos(radians(j.lon - q.lon)))))::numeric, 4) end) order by f.step, f.posted desc nulls last, f.id), '[]') from job_feed_fit_of(q, p_not) f join job_feed_jobs j on j.id = f.id
$$;
create or replace function public.job_feed_titles(p_user uuid, p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select job_feed_titles_of(coalesce((select p from job_feed_prefs p where p.user_id = p_user), null::job_feed_prefs), p_not)
$$;
create or replace function public.job_feed_titles_try(p jsonb, p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select job_feed_titles_of(jsonb_populate_record(null::job_feed_prefs, p), p_not)
$$;
-- The same few facts of many jobs without the long list of what they ask: to choose which ones are worth counting.
create or replace function public.job_feed_brief(p_ids bigint[]) returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'title', j.title, 'remote', j.remote, 'posted', j.posted, 'hard', j.hard, 'family', j.family, 'url', j.url, 'apply_url', j.apply_url, 'system', j.system, 'few', j.needs is null or j.needs = '')), '[]') from job_feed_jobs j where j.id = any (p_ids)
$$;
create or replace function public.job_feed_rows(p_ids bigint[]) returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(x) order by array_position(p_ids, j.id)), '[]')
  from job_feed_jobs j cross join lateral (select j.id, j.mark, j.title, j.company, j.firm, j.city, j.state, j.lat, j.lon, j.remote, j.pay_min, j.pay_max, j.pay_unit, j.family, j.system, j.url, j.posted, j.needs, j.hard, j.kind, j.shift, j.apply_url, j.closed_at, j.checked_at) x where j.id = any (p_ids)
$$;
create or replace function public.job_feed_job(p_id bigint) returns jsonb language sql stable set search_path = public as $$
  select to_jsonb(j) from job_feed_jobs j where j.id = p_id
$$;

-- Who is asking: the switch, the plan, the search, and the newest resumes with their text.
create or replace function public.job_feed_person(p_user uuid, p_resumes int) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'on', (select enabled from job_feed_settings), 'free_per_day', (select free_per_day from job_feed_settings), 'loaded_at', (select loaded_at from job_feed_settings),
    'pro', coalesce((select plan in ('pro_monthly', 'pro_yearly') and status = 'active' from subscriptions where user_id = p_user order by created_at desc limit 1), false),
    'prefs', (select to_jsonb(p) - 'user_id' - 'families' from job_feed_prefs p where user_id = p_user),
    'start', (select jsonb_build_object('title', target_role, 'place', target_location, 'pay', target_salary_min) from profiles where id = p_user),
    'resumes', case when p_resumes = 0 then '[]'::jsonb else coalesce((select jsonb_agg(to_jsonb(r)) from (
      select id, left(tailored_resume_text, 50000) as text, md5(tailored_resume_text) as stamp from resumes
      where user_id = p_user and length(trim(coalesce(tailored_resume_text, ''))) >= 50 order by created_at desc limit p_resumes) r), '[]') end)
$$;
create or replace function public.job_feed_resume(p_user uuid, p_id uuid) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('id', id, 'text', left(tailored_resume_text, 50000), 'stamp', md5(tailored_resume_text)) from resumes
  where user_id = p_user and id = p_id and length(trim(coalesce(tailored_resume_text, ''))) >= 50
$$;
-- The person's own applications. Which of them count is said once, in core.mjs (wentOut).
create or replace function public.job_feed_applications(p_user uuid) returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(a)), '[]') from (select left(company, 300) as company, left(role, 300) as role, left(source_url, 1500) as source_url, status, (status = 'applied' and notes like '%[Job details kept by ATSHack]%' || chr(10) || 'Stage: Saved%') as saved from applications where user_id = p_user order by created_at desc limit 1000) a
$$;
create or replace function public.job_feed_save_prefs(p_user uuid, p jsonb) returns void language sql set search_path = public as $$
  insert into job_feed_prefs (user_id, title, families, place, lat, lon, state, miles, pay, pay_unit, remote, find, filters)
  values (p_user, p->>'title', array(select jsonb_array_elements_text(p->'families')), p->>'place', (p->>'lat')::real, (p->>'lon')::real, p->>'state', (p->>'miles')::int, (p->>'pay')::numeric, p->>'pay_unit', p->>'remote', p->'find', nullif(p->'filters', 'null'))
  on conflict (user_id) do update set title = excluded.title, families = excluded.families, place = excluded.place, lat = excluded.lat, lon = excluded.lon, state = excluded.state,
    miles = excluded.miles, pay = excluded.pay, pay_unit = excluded.pay_unit, remote = excluded.remote, find = excluded.find, filters = excluded.filters, updated_at = now()
$$;

-- A saved search read again by a newer find.mjs. Only while it is still the same search: a person may be saving another one right now.
create or replace function public.job_feed_find_again(p_user uuid, p_title text, p jsonb) returns void language sql set search_path = public as $$
  update job_feed_prefs set find = p->'find', families = array(select jsonb_array_elements_text(p->'families')) where user_id = p_user and title = p_title
$$;
-- The free limit, in one locked step: two tabs at once still get the same few jobs. Answers today's jobs that are still open.
-- p_not: applied to. Their place is given to the next job, for at most 3 of them a day: the person writes the applications table themselves, so without a limit it would be a way around the free limit.
drop function if exists public.job_feed_take(uuid, bigint[], int);
create or replace function public.job_feed_take(p_user uuid, p_best bigint[], p_cap int, p_not bigint[] default '{}') returns bigint[] language plpgsql set search_path = public as $$
declare d date := (now() at time zone 'America/Chicago')::date; mine bigint[]; live bigint[]; more bigint[]; free int;
begin
  insert into job_feed_days (user_id, day) values (p_user, d) on conflict do nothing;
  select job_ids into mine from job_feed_days where user_id = p_user and day = d for update;
  -- a job that closed since is not held against the person
  select coalesce(array_agg(m order by array_position(mine, m)), '{}') into live from unnest(mine) m
    where not (m = any (p_not)) and exists (select 1 from job_feed_jobs j where j.id = m and j.closed_at is null);
  free := p_cap - cardinality(live) - greatest(0, (select count(*) from unnest(mine) m where m = any (p_not))::int - 3);
  if free > 0 then
    select coalesce(array_agg(b order by array_position(p_best, b)), '{}') into more from (
      select b from unnest(p_best) b where not b = any (mine) and not b = any (p_not) order by array_position(p_best, b) limit free) x;
    live := live || more;
    update job_feed_days set job_ids = mine || more where user_id = p_user and day = d;
  end if;
  return live[1:p_cap];      -- an application taken back brings its job back; still no more than the day's number
end $$;
create or replace function public.job_feed_today(p_user uuid) returns bigint[] language sql stable set search_path = public as $$
  select coalesce((select job_ids from job_feed_days where user_id = p_user and day = (now() at time zone 'America/Chicago')::date), '{}')
$$;
-- The jobs this person was given in the last days (job_feed_days is kept for about 8).
create or replace function public.job_feed_lately(p_user uuid) returns bigint[] language sql stable set search_path = public as $$
  select coalesce(array_agg(distinct i), '{}') from job_feed_days d, unnest(d.job_ids) i where d.user_id = p_user
$$;
create or replace function public.job_feed_scores_get(p_user uuid, p_ids bigint[]) returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('job', job_id, 'resume', resume_id, 'stamp', stamp, 'have', have, 'total', total, 'part', part, 'whole', whole)), '[]') from job_feed_scores where user_id = p_user and job_id = any (p_ids)
$$;
create or replace function public.job_feed_scores_put(p_user uuid, p jsonb) returns void language sql set search_path = public as $$
  insert into job_feed_scores (user_id, job_id, resume_id, stamp, have, total, part, whole)
  select p_user, (x->>'job')::bigint, (x->>'resume')::uuid, x->>'stamp', (x->>'have')::int, (x->>'total')::int, coalesce((x->>'part')::real, 0), coalesce((x->>'whole')::real, 0) from jsonb_array_elements(p) x
  on conflict (user_id, job_id, resume_id) do update set stamp = excluded.stamp, have = excluded.have, total = excluded.total, part = excluded.part, whole = excluded.whole
$$;
-- The employer's page was asked: remembered, so the next person does not ask again for 6 hours.
create or replace function public.job_feed_seen(p_id bigint, p_open boolean, p_apply text default null) returns void language sql set search_path = public as $$
  update job_feed_jobs set checked_at = case when p_open is null then checked_at else now() end, closed_at = case when p_open is null then closed_at when p_open then null else now() end, apply_url = coalesce(left(p_apply, 1500), apply_url) where id = p_id
$$;

create or replace function public.job_feed_plain(p text) returns text language sql immutable as $$ select translate(lower(coalesce(p, '')), ' -,.:;/|()[]&*!"''–—’' || chr(9) || chr(160), '') $$;
-- One web address of a posting, written one way: no www, no last slash or /apply, no campaign words. Everything else stays as it is, capitals too: at one company in seven all jobs have
-- the same address up to the "?" (ukg, adp, paycor), others name the job after a "#" or tell two jobs apart by a capital letter.
create or replace function public.job_feed_link(p text) returns text language sql immutable set search_path = public as $$
  select case when p ~* '^https?://[^/?#]+' then u.base || coalesce((select '?' || string_agg(q, '&' order by q) from unnest(string_to_array(split_part(split_part(p, '#', 1), '?', 2), '&')) q
      where q <> '' and q !~* '^(utm_[a-z]+|gclid|fbclid)(=|$)' and not (split_part(q, '=', 2) ~ '^[0-9]{5,}$' and split_part(q, '=', 2) = any (string_to_array(u.base, '/')))), '')      -- a number that is a whole part of the path already is said twice
      || case when split_part(p, '#', 2) ~ '[/=0-9]' then '#' || split_part(p, '#', 2) else '' end end
  from (select lower(split_part(x, '/', 1)) || substr(x, length(split_part(x, '/', 1)) + 1) as base
    from (select regexp_replace(regexp_replace(split_part(split_part(trim(p), '#', 1), '?', 1), '^https?://(www\.)?', '', 'i'), '(/(apply|application))?/*$', '') as x) y) u
$$;
-- The jobs of the list this person applied to. p: [{ url, firm, title }], from their own applications. A job nobody applied to must never go, so every doubt keeps it in the list:
-- the address decides; one address for several jobs (a careers page) counts only for the one with the same title, and in one place. Company and title decide only when the row has no address
-- of that company's site, and only if the company has one such job open. The same company, title and place under another address is the same job, so it goes too.
create or replace function public.job_feed_applied(p_user uuid, p jsonb) returns bigint[] language sql stable set search_path = public as $$
  with a as materialized (select row_number() over () as n, job_feed_link(x->>'url') as link, split_part(split_part(job_feed_link(x->>'url'), '#', 1), '?', 1) as base, coalesce(x->>'firm', '') as firm, job_feed_plain(x->>'title') as title from jsonb_array_elements(p) x),
  -- a chain has up to 20,000 jobs: first the few that can be it, by plain comparing, then the exact look at those
  way as materialized (select distinct 'http' || s || '://' || w || a.base || e as u from a, unnest(array['', 's']) s, unnest(array['', 'www.']) w, unnest(array['', '/', '/apply', '/apply/', '/application', '/application/']) e where a.base <> ''),
  f as materialized (select j.id, j.title, split_part(split_part(trim(j.url), '#', 1), '?', 1) as u1, split_part(split_part(trim(j.apply_url), '#', 1), '?', 1) as u2 from job_feed_jobs j where j.firm = any (array(select distinct firm from a where length(firm) >= 2))),
  few as materialized (select id, bool_or(met) as met from (select f.id, true as met from f join way on way.u = f.u1 union all select f.id, true from f join way on way.u = f.u2 where f.u2 is not null union all select f.id, false from f join (select distinct title from a where title <> '') t on t.title = job_feed_plain(f.title)) x group by id),
  c as materialized (select j.id, j.firm, j.remote, j.closed_at, j.title as raw, job_feed_plain(j.title) as title, coalesce(j.city, '') || '|' || coalesce(j.state, '') || '|' || j.remote as place, case when few.met then job_feed_link(j.url) end as l1, case when few.met then job_feed_link(j.apply_url) end as l2, replace(lower(split_part(j.url, '/', 3)), 'www.', '') as h1, replace(lower(split_part(coalesce(j.apply_url, ''), '/', 3)), 'www.', '') as h2 from few join job_feed_jobs j on j.id = few.id),
  met as materialized (select distinct a.n, a.title as said, a.link = c.l1 as own, c.id, c.firm, c.raw, c.title, c.place from a join c on a.link <> '' and (a.link = c.l1 or a.link = c.l2)),
  near as materialized (select m.* from met m where m.own is true or not exists (select 1 from met x where x.n = m.n and x.own is true)),      -- the posting's own address before a shared page to apply on
  same as materialized (select m.* from near m where m.title = m.said or (m.own is true and not exists (select 1 from near x where x.n = m.n and x.title <> m.title))),      -- a shared page always needs the same title
  hit as materialized (select m.* from same m where not exists (select 1 from same x where x.n = m.n and x.place <> m.place)),
  one as materialized (select c.id from a join c on c.firm = a.firm and c.title = a.title and c.title <> '' and c.closed_at is null where not exists (select 1 from met where met.n = a.n)
    and (a.base is null or split_part(a.base, '/', 1) not in (c.h1, c.h2))
    and (select count(*) from c d where d.firm = a.firm and d.title = a.title and d.closed_at is null) = 1)
  select coalesce(array_agg(distinct x.id), '{}') from (select id from one union select id from hit
    union select j.id from (select distinct firm, lower(raw) as low, place from hit) h join (select id, lower(title) as low from f) g on g.low = h.low join job_feed_jobs j on j.id = g.id and j.firm = h.firm and coalesce(j.city, '') || '|' || coalesce(j.state, '') || '|' || j.remote = h.place) x
$$;

-- The same job on the company's own site (supabase/functions/_shared/job-feed/same.mjs): that company's open jobs in that state, the likeliest titles first.
create or replace function public.job_feed_firm(p_firms text[], p_state text, p_title text) returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(j)), '[]') from (
    select * from job_feed_jobs j where j.closed_at is null and length(p_firms[1]) >= 2
      and (j.firm = any (p_firms) or (length(p_firms[1]) >= 6 and j.firm like replace(replace(p_firms[1], '\', ''), '%', '') || '%')) and (j.state = p_state or j.remote or p_state = '')
    order by ts_rank(to_tsvector('english', j.title), to_tsquery('english', coalesce(nullif(regexp_replace(trim(regexp_replace(lower(p_title), '[^a-z0-9]+', ' ', 'g')), ' +', ' | ', 'g'), ''), 'x'))) desc, j.posted desc nulls last limit 60) j
$$;

-- ---------------------------------------------------------------- the daily load (scripts/job_feed, through the job-feed-load function)
create or replace function public.job_feed_marks(p_after bigint, p_max int) returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(id, mark) order by id), '[]') from (select id, mark from job_feed_jobs where id > p_after order by id limit p_max) x
$$;
create or replace function public.job_feed_put(p jsonb) returns int language sql set search_path = public as $$
  with x as (
    insert into job_feed_jobs (id, mark, title, company, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family, system, url, posted, needs, posting, kind, shift, firm, hard)
    select id, mark, title, company, city, state, lat, lon, remote, pay_min, pay_max, pay_unit, family, system, url, posted, coalesce(needs, ''), coalesce(posting, ''), kind, shift, coalesce(firm, ''), hard
    from jsonb_to_recordset(p) as r(id bigint, mark int, title text, company text, city text, state text, lat real, lon real, remote boolean, pay_min real, pay_max real, pay_unit text, family text, system text, url text, posted date, needs text, posting text, kind text, shift text, firm text, hard jsonb)
    on conflict (id) do update set mark = excluded.mark, title = excluded.title, company = excluded.company, city = excluded.city, state = excluded.state, lat = excluded.lat, lon = excluded.lon, remote = excluded.remote,
      pay_min = excluded.pay_min, pay_max = excluded.pay_max, pay_unit = excluded.pay_unit, family = excluded.family, system = excluded.system, url = excluded.url, apply_url = case when job_feed_jobs.url = excluded.url then job_feed_jobs.apply_url end, posted = excluded.posted, needs = excluded.needs, posting = excluded.posting, kind = excluded.kind, shift = excluded.shift, firm = excluded.firm, hard = excluded.hard
    returning 1) select count(*)::int from x
$$;
create or replace function public.job_feed_drop(p_ids bigint[]) returns int language sql set search_path = public as $$
  with x as (delete from job_feed_jobs where id = any (p_ids) returning 1) select count(*)::int from x
$$;
create or replace function public.job_feed_loaded() returns void language sql set search_path = public as $$
  update job_feed_settings set loaded_at = now();
  delete from job_feed_days where day < current_date - 7;
$$;

do $$ declare f regprocedure; begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'job\_feed\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
