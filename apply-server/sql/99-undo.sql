-- Takes everything out again. First try the soft way, which keeps the memory of what was sent:   select apply.turn('all', false);
-- THIS FILE DELETES that memory. After it, a new install could send a job that was already sent.
-- No table of the site is touched. If 02-hourly.sql was run, first run:   select cron.unschedule('apply-sweep');
begin;
drop function if exists public.apply_start(jsonb, text), public.apply_stop(), public.apply_set_limit(int), public.apply_mine(), public.apply_tell(uuid, boolean), public.apply_by_hand(text, text), public.apply_forget(),
  public.apply_claim(text, uuid, text, text, text, text, int), public.apply_use(text, uuid, text), public.apply_result(text, uuid, text, text, text, boolean), public.apply_halt(text), public.apply_numbers(int);
drop schema if exists apply cascade;
commit;
notify pgrst, 'reload schema';
