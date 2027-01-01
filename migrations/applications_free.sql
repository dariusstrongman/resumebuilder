-- The list Applications is for everybody with an account (the owner, 12-31). Free is kept by hand, Pro is automatic.
-- NOT APPLIED. Run it in the Supabase SQL Editor together with the release. Safe to run twice. Undo: applications_free_undo.sql
--
-- What the live table allows already (read 12-31): one row rule, "users CRUD own applications", auth.uid() = user_id for reading and for writing.
-- It never asked for Pro; only the page did. So a free account may read and write its own rows, and nobody else's, without any change.
-- What is missing is the other half of the decision: a day to follow up (follow_up_at) is a reminder, and reminders are Pro.
--
-- The rule: without Pro no new day is set. It is left out quietly, the rest of the row is saved. A day from a time with Pro stays where it is,
-- moves along with every other change, and can be taken away. Our own server (no signed-in person) is not stopped.

CREATE OR REPLACE FUNCTION public.applications_reminder_is_pro()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
    me uuid := auth.uid();
    paid boolean;
BEGIN
    IF me IS NULL OR NEW.follow_up_at IS NULL THEN RETURN NEW; END IF;
    IF TG_OP = 'UPDATE' THEN
        IF NEW.follow_up_at IS NOT DISTINCT FROM OLD.follow_up_at THEN RETURN NEW; END IF;
    END IF;
    -- the same question the page, the job server and the apply server ask: their newest plan, is it Pro and active
    SELECT s.plan IN ('pro_monthly', 'pro_yearly') AND s.status = 'active' INTO paid
        FROM public.subscriptions s WHERE s.user_id = me ORDER BY s.created_at DESC LIMIT 1;
    IF paid IS NOT TRUE THEN
        IF TG_OP = 'UPDATE' THEN NEW.follow_up_at := OLD.follow_up_at; ELSE NEW.follow_up_at := NULL; END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_applications_reminder_is_pro ON public.applications;
CREATE TRIGGER trg_applications_reminder_is_pro
    BEFORE INSERT OR UPDATE ON public.applications
    FOR EACH ROW EXECUTE FUNCTION public.applications_reminder_is_pro();

-- Nobody without a sign-in has anything to do here. The row rule stops them already; this takes the permission away as well.
REVOKE ALL ON public.applications FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.applications FROM authenticated;
