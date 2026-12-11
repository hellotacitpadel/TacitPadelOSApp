-- 0035: per-ledger-entry audit log — same pattern as 0034_sale_audit.
-- Field diffs on ledger + add/remove on relation junctions, with actor.

CREATE TABLE IF NOT EXISTS public.ledger_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ledger_id uuid NOT NULL REFERENCES public.ledger(id) ON DELETE CASCADE,
  actor uuid,                              -- auth.uid() of the writer
  action text NOT NULL,                    -- 'insert' | 'update' | 'relation'
  changes jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ledger_audit_ledger
  ON public.ledger_audit(ledger_id, created_at DESC);

ALTER TABLE public.ledger_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ledger_audit_select ON public.ledger_audit;
CREATE POLICY ledger_audit_select ON public.ledger_audit
  FOR SELECT USING (public.has_role('staff'));
-- Writes only via SECURITY DEFINER triggers; no user INSERT/UPDATE/DELETE.

-- ---- ledger: insert + column diffs ----
CREATE OR REPLACE FUNCTION public.log_ledger_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  diff jsonb;
  skip text[] := ARRAY['updated_at','updated_by','created_at','created_by'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.ledger_audit(ledger_id, actor, action)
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
    INSERT INTO public.ledger_audit(ledger_id, actor, action, changes)
    VALUES (NEW.id, auth.uid(), 'update', diff);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS ledger_audit ON public.ledger;
CREATE TRIGGER ledger_audit
  AFTER INSERT OR UPDATE ON public.ledger
  FOR EACH ROW EXECUTE FUNCTION public.log_ledger_audit();

-- ---- junction tables: relation add/remove ----
-- args: relation label, fk column. Resolves a display name for the target row.
CREATE OR REPLACE FUNCTION public.log_ledger_link_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ledger uuid;
  v_target uuid;
  v_name text;
  v_relation text := TG_ARGV[0];
  v_fk text := TG_ARGV[1];
  r record;
BEGIN
  r := CASE WHEN TG_OP = 'INSERT' THEN NEW ELSE OLD END;
  v_ledger := r.ledger_id;
  EXECUTE format('SELECT ($1).%I', v_fk) USING r INTO v_target;

  IF v_relation = 'person' THEN
    SELECT nullif(trim(concat_ws(' ', first_name, last_name)), '')
      INTO v_name FROM public.people WHERE id = v_target;
  ELSIF v_relation = 'sale' THEN
    SELECT coalesce(sale_ref, title) INTO v_name FROM public.sales WHERE id = v_target;
  ELSIF v_relation = 'organisation' THEN
    SELECT name INTO v_name FROM public.organisations WHERE id = v_target;
  ELSIF v_relation = 'area' THEN
    SELECT name INTO v_name FROM public.areas WHERE id = v_target;
  END IF;

  INSERT INTO public.ledger_audit(ledger_id, actor, action, changes)
  VALUES (
    v_ledger, auth.uid(), 'relation',
    jsonb_build_object(
      'relation', v_relation,
      'op', CASE WHEN TG_OP = 'INSERT' THEN 'added' ELSE 'removed' END,
      'name', v_name,
      'target_id', v_target
    )
  );
  RETURN COALESCE(NEW, OLD);
END $$;

DO $$
DECLARE
  t text[];
  junctions text[][] := ARRAY[
    ARRAY['ledger_sales','sale','sale_id'],
    ARRAY['ledger_people','person','person_id'],
    ARRAY['ledger_organisations','organisation','organisation_id'],
    ARRAY['ledger_areas','area','area_id']
  ];
BEGIN
  FOREACH t SLICE 1 IN ARRAY junctions LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_audit ON public.%I', t[1], t[1]);
    EXECUTE format(
      'CREATE TRIGGER %I_audit AFTER INSERT OR DELETE ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public.log_ledger_link_audit(%L, %L)',
      t[1], t[1], t[2], t[3]
    );
  END LOOP;
END $$;
