-- 0031: per-person audit log — same pattern as 0030_event_audit.

CREATE TABLE IF NOT EXISTS public.person_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id uuid NOT NULL REFERENCES public.people(id) ON DELETE CASCADE,
  actor uuid,                              -- auth.uid() of the writer
  action text NOT NULL,                    -- 'insert' | 'update'
  changes jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_person_audit_person
  ON public.person_audit(person_id, created_at DESC);

ALTER TABLE public.person_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS person_audit_select ON public.person_audit;
CREATE POLICY person_audit_select ON public.person_audit
  FOR SELECT USING (public.has_role('staff'));
-- Writes only via the SECURITY DEFINER trigger; no user INSERT/UPDATE/DELETE.

CREATE OR REPLACE FUNCTION public.log_person_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  diff jsonb;
  skip text[] := ARRAY['updated_at','updated_by','created_at','created_by'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.person_audit(person_id, actor, action)
    VALUES (NEW.id, auth.uid(), 'insert');
    RETURN NEW;
  END IF;

  SELECT jsonb_object_agg(n.key, jsonb_build_object('old', o.value, 'new', n.value))
    INTO diff
    FROM jsonb_each(to_jsonb(OLD)) o
    JOIN jsonb_each(to_jsonb(NEW)) n ON n.key = o.key
   WHERE n.value IS DISTINCT FROM o.value
     AND NOT (n.key = ANY(skip));

  IF diff IS NOT NULL AND diff <> '{}'::jsonb THEN
    INSERT INTO public.person_audit(person_id, actor, action, changes)
    VALUES (NEW.id, auth.uid(), 'update', diff);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS people_audit ON public.people;
CREATE TRIGGER people_audit
  AFTER INSERT OR UPDATE ON public.people
  FOR EACH ROW EXECUTE FUNCTION public.log_person_audit();
