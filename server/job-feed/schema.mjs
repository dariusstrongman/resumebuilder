// schema.mjs (12-30): the SQL for the list on our own server, made from migrations/job_feed.sql so both homes match jobs with the very same functions.
// Different here: people, resumes and plans stay in Supabase (person.mjs reads them with the visitor's own sign-in), a refresh swaps the whole jobs
// table so nothing may point at it, and two database users replace Supabase's roles: feed_load owns the tables, feed_app can only use them.
//   node server/job-feed/schema.mjs > feed.sql       every change below must hit exactly once, or this stops
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const at = (p) => fileURLToPath(new URL('../../' + p, import.meta.url));

export function schema(sql = readFileSync(at('migrations/job_feed.sql'), 'utf8').replace(/\r\n/g, '\n')) {
  const swap = (what, from, to, times = 1) => { const n = sql.split(from).length - 1; if (n !== times) throw new Error(`schema: "${what}" was found ${n} times, not ${times}. migrations/job_feed.sql changed: look at it, then at this file`); sql = sql.split(from).join(to); };
  const cut = (what, from, to) => { const a = sql.indexOf(from), b = sql.indexOf(to, a + 1); if (a < 0 || b < 0 || sql.indexOf(from, a + 1) >= 0) throw new Error(`schema: "${what}" is not where it was`); sql = sql.slice(0, a) + sql.slice(b + to.length); };
  swap('people are in Supabase', ' references auth.users(id) on delete cascade', '', 3);
  swap('the jobs table is swapped whole', ' references public.job_feed_jobs(id) on delete cascade', '');
  cut('row rules for Supabase roles', "do $$ declare t text; begin\n  foreach t in array array['settings'", 'end $$;');
  cut('rights for Supabase roles', "do $$ declare f regprocedure; begin\n  for f in select p.oid::regprocedure", 'end $$;');
  cut('who is asking', '-- Who is asking:', '$$;');
  cut('one resume', 'create or replace function public.job_feed_resume(', '$$;');
  cut('own applications', "-- The person's own applications.", '$$;');
  for (const f of ['job_feed_marks(p_after', 'job_feed_put(p jsonb', 'job_feed_drop(p_ids', 'job_feed_loaded(']) cut(f, 'create or replace function public.' + f, '$$;');   // the row by row load: load.mjs builds a whole table
  // load.mjs gives every new table its own indexes: only the very first, empty table needs these
  const own = ['words', 'firm', 'spot'].map((x) => { const l = new RegExp(`^create index if not exists job_feed_jobs_${x} on .*;$`, 'm').exec(sql); if (!l) throw new Error('schema: the index ' + x + ' is not where it was'); sql = sql.replace(l[0], ''); return l[0]; });
  const code = sql.replace(/--.*$/gm, ''); if (/auth\.users|service_role|\bsubscriptions\b|\bresumes\b|\bprofiles\b|\bapplications\b/.test(code)) throw new Error('schema: something still points at Supabase tables');
  return `-- made by server/job-feed/schema.mjs from migrations/job_feed.sql: do not edit\nbegin;\nset local lock_timeout = '5s';      -- never queue in front of the searches\n${sql}
alter table if exists public.job_feed_jobs_old add column if not exists hard jsonb; alter table if exists public.job_feed_jobs_next add column if not exists hard jsonb;      -- the list from before must still fit when it is put back
do $do$ begin if (select count(*) from pg_indexes where schemaname = 'public' and tablename = 'job_feed_jobs') < 2 then
${own.join('\n')}
end if; end $do$;
create table if not exists public.job_feed_seen_people (user_id uuid primary key, day date not null default current_date);   -- for the 90 day clean-up, nothing else
-- what the answer needs of the database about one person; the plan and the resumes come from Supabase
create or replace function public.job_feed_who(p_user uuid) returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object('on', enabled, 'free_per_day', free_per_day, 'loaded_at', loaded_at, 'prefs', (select to_jsonb(p) - 'user_id' - 'families' from job_feed_prefs p where user_id = p_user)) from job_feed_settings
$$;
-- inside.mjs: a company's name for the rule "not this company": small letters, no accents, " ; " where a part of the name begins
create or replace function public.job_feed_name(p text) returns text language sql immutable set search_path = public as $$
  select trim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(lower(normalize(translate(coalesce(p, ''), '™℠®', ''), NFKD)), '\\.(com|net|org|io|ai)\\M', ' \\1', 'g'), '[\\u0300-\\u036f''’.]', '', 'g'), '[][()|/,:;–—]| - ', ' ; ', 'g'), '[^a-z0-9;]+', ' ', 'g'), '\\mand\\M', ' ', 'g'), ' +', ' ', 'g'))
$$;
-- The search with the rules a person gave Autopilot. Every doubt leaves a job out: a rule that asks for something the posting does not say (its date, its pay), an address or a company and title that were applied to before, in any place.
create or replace function public.job_feed_fit_ruled(p_user uuid, p jsonb, p_not bigint[] default '{}') returns table (id bigint, posted date, step int, remote boolean) language sql stable set search_path = public as $$
  with l as materialized (select distinct job_feed_link(lower(x)) as link from jsonb_array_elements_text(p->'links') x),
    -- what stands after the "?" counts only when both addresses have it: "?ref=linkedin" is no other job
    u as materialized (select link from l where link is not null union select split_part(split_part(link, '#', 1), '?', 1) from l where link is not null),
    d as materialized (select distinct x->>'firm' as firm, nullif(x->>'name', '') as name, job_feed_plain(x->>'title') as title from jsonb_array_elements(p->'pairs') x)
  select f.id, f.posted, f.step, f.remote from job_feed_fit(p_user, p_not) f join job_feed_jobs j on j.id = f.id where (not (p->>'exact')::boolean or f.step = 1)
    and (jsonb_typeof(p->'systems') <> 'array' or p->'systems' ? j.system) and (p->>'days' is null or j.posted >= current_date - (p->>'days')::int)
    and (not (p->>'pay')::boolean or (coalesce(j.pay_max, j.pay_min) is not null and j.pay_unit is not null)) and (p->>'names' is null or job_feed_name(j.company) !~ (p->>'names'))
    and not exists (select 1 from (values (job_feed_link(lower(j.url))), (job_feed_link(lower(j.apply_url)))) a(link) where a.link in (select link from u) or split_part(split_part(a.link, '#', 1), '?', 1) in (select link from l))
    and not exists (select 1 from d, lateral (select replace(job_feed_name(j.company), '; ', '') as name) n where d.title = job_feed_plain(j.title) and (d.firm = j.firm or n.name = d.name or n.name like d.name || ' %' or (n.name <> '' and d.name like n.name || ' %')))
$$;
create or replace function public.job_feed_titles_ruled(p_user uuid, p jsonb, p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_array(f.id, f.step, f.remote, f.posted, j.title) order by f.step, f.posted desc nulls last, f.id), '[]') from job_feed_fit_ruled(p_user, p, p_not) f join job_feed_jobs j on j.id = f.id
$$;
create or replace function public.job_feed_pool_ruled(p_user uuid, p_max int, p jsonb, p_skip int default 0, p_where text default 'all', p_mix boolean default false, p_not bigint[] default '{}') returns jsonb language sql stable set search_path = public as $$
  with a as materialized (select * from job_feed_fit_ruled(p_user, p, p_not)),
    f as materialized (select a.*, case when p_mix then row_number() over (partition by a.step, a.remote order by a.posted desc nulls last, a.id) else 0 end as turn from a where p_where = 'all' or a.remote = (p_where = 'remote'))
  select jsonb_build_object('total', (select count(*) from f), 'near', (select count(*) from f where step = 2), 'far', (select count(*) from f where step > 2),
    'counts', (select jsonb_build_object('all', count(*), 'near', count(*) filter (where not a.remote), 'remote', count(*) filter (where a.remote)) from a),
    'jobs', coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object('step', f.step) order by f.step, f.turn, f.posted desc nulls last, f.id)
      from (select * from f order by step, turn, posted desc nulls last, id limit p_max offset p_skip) f join job_feed_jobs j on j.id = f.id cross join lateral (select j.id, j.mark, j.title, j.company, j.firm, j.city, j.state, j.lat, j.lon, j.remote, j.pay_min, j.pay_max, j.pay_unit, j.family, j.system, j.url, j.posted, j.needs, j.hard, j.kind, j.shift, j.apply_url, j.closed_at, j.checked_at) x), '[]'))
$$;
create or replace function public.job_feed_was_here(p_user uuid) returns void language sql set search_path = public as $$
  insert into job_feed_seen_people values (p_user) on conflict (user_id) do update set day = excluded.day where job_feed_seen_people.day < excluded.day
$$;
-- "Forget me": the search and the scores go now. Today's few job numbers stay (gone within 8 days), or forgetting would hand out a new free limit.
create or replace function public.job_feed_forget(p_user uuid) returns void language sql set search_path = public as $$
  delete from job_feed_prefs where user_id = p_user; delete from job_feed_scores where user_id = p_user; delete from job_feed_seen_people where user_id = p_user;
$$;
revoke all on schema public from public; grant usage on schema public to feed_app;
revoke all on all tables in schema public from public, feed_app; revoke all on all functions in schema public from public, feed_app;
grant execute on all functions in schema public to feed_app;
grant select on job_feed_settings, job_feed_places, job_feed_jobs to feed_app; grant update (closed_at, checked_at, apply_url) on job_feed_jobs to feed_app;
do $do$ declare t text; begin foreach t in array array['job_feed_jobs_next', 'job_feed_jobs_old'] loop if to_regclass('public.' || t) is not null then execute format('grant select on %1$I to feed_app; grant update (closed_at, checked_at, apply_url) on %1$I to feed_app', t); end if; end loop; end $do$;      -- the list that waits for its swap and the one from before keep their rights, or going back would show nobody anything
grant select, insert, update, delete on job_feed_prefs, job_feed_days, job_feed_scores, job_feed_seen_people to feed_app;
commit;
`;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.stdout.write(schema());
