-- Takes back applications_free.sql. No row is changed.
DROP TRIGGER IF EXISTS trg_applications_reminder_is_pro ON public.applications;
DROP FUNCTION IF EXISTS public.applications_reminder_is_pro();
GRANT ALL ON public.applications TO anon, authenticated;
