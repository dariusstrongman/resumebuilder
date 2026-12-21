-- Documents the live first-touch columns and retention behavior.
ALTER TABLE public.grader_leads
    ADD COLUMN IF NOT EXISTS first_touch jsonb;

ALTER TABLE public.resumego_sessions
    ADD COLUMN IF NOT EXISTS first_touch jsonb;

CREATE OR REPLACE FUNCTION public.keep_first_touch()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.first_touch := COALESCE(OLD.first_touch, NEW.first_touch);
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS keep_first_touch ON public.grader_leads;
CREATE TRIGGER keep_first_touch
    BEFORE UPDATE ON public.grader_leads
    FOR EACH ROW EXECUTE FUNCTION public.keep_first_touch();

DROP TRIGGER IF EXISTS keep_first_touch ON public.resumego_sessions;
CREATE TRIGGER keep_first_touch
    BEFORE UPDATE ON public.resumego_sessions
    FOR EACH ROW EXECUTE FUNCTION public.keep_first_touch();
