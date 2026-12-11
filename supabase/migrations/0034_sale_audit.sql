-- 0034: per-sale audit log — same pattern as 0030_event_audit / 0032_task_audit.
-- Field diffs on sales + add/remove on relation junctions, with actor.

CREATE TABLE IF NOT EXISTS public.sale_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  actor uuid,                              -- auth.uid() of the writer
  action text NOT NULL,                    -- 'insert' | 'update' | 'relation'
  changes jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sale_audit_sale
  ON public.sale_audit(sale_id, created_at DESC);

ALTER TABLE public.sale_audit ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sale_audit_select ON public.sale_audit;
CREATE POLICY sale_audit_select ON public.sale_audit
  FOR SELECT USING (public.has_role('staff'));
-- Writes only via SECURITY DEFINER triggers; no user INSERT/UPDATE/DELETE.

-- ---- sales: insert + column diffs ----
CREATE OR REPLACE FUNCTION public.log_sale_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  diff jsonb;
  skip text[] := ARRAY['updated_at','updated_by','created_at','created_by'];
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.sale_audit(sale_id, actor, action)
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
    INSERT INTO public.sale_audit(sale_id, actor, action, changes)
    VALUES (NEW.id, auth.uid(), 'update', diff);
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS sales_audit ON public.sales;
CREATE TRIGGER sales_audit
  AFTER INSERT OR UPDATE ON public.sales
  FOR EACH ROW EXECUTE FUNCTION public.log_sale_audit();

-- ---- junction tables: relation add/remove ----
-- args: relation label, fk column. Resolves a display name for the target row.
CREATE OR REPLACE FUNCTION public.log_sale_link_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_sale uuid;
  v_target uuid;
  v_name text;
  v_relation text := TG_ARGV[0];
  v_fk text := TG_ARGV[1];
  r record;
BEGIN
  r := CASE WHEN TG_OP = 'INSERT' THEN NEW ELSE OLD END;
  v_sale := r.sale_id;
  EXECUTE format('SELECT ($1).%I', v_fk) USING r INTO v_target;

  IF v_relation IN ('student','coach','person','payment_verified_by') THEN
    SELECT nullif(trim(concat_ws(' ', first_name, last_name)), '')
      INTO v_name FROM public.people WHERE id = v_target;
  ELSIF v_relation = 'event' THEN
    SELECT title INTO v_name FROM public.events WHERE id = v_target;
  ELSIF v_relation = 'organisation' THEN
    SELECT name INTO v_name FROM public.organisations WHERE id = v_target;
  ELSIF v_relation = 'area' THEN
    SELECT name INTO v_name FROM public.areas WHERE id = v_target;
  ELSIF v_relation = 'invoice' THEN
    SELECT coalesce(invoice_ref, title) INTO v_name FROM public.invoices WHERE id = v_target;
  ELSIF v_relation = 'ledger' THEN
    SELECT item INTO v_name FROM public.ledger WHERE id = v_target;
  END IF;

  INSERT INTO public.sale_audit(sale_id, actor, action, changes)
  VALUES (
    v_sale, auth.uid(), 'relation',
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
    ARRAY['sales_students','student','person_id'],
    ARRAY['sales_coaches','coach','person_id'],
    ARRAY['sales_people','person','person_id'],
    ARRAY['sales_payment_verified_by','payment_verified_by','person_id'],
    ARRAY['sales_organisations','organisation','organisation_id'],
    ARRAY['sales_areas','area','area_id'],
    ARRAY['sales_events','event','event_id'],
    ARRAY['invoice_sales','invoice','invoice_id'],
    ARRAY['ledger_sales','ledger','ledger_id']
  ];
BEGIN
  FOREACH t SLICE 1 IN ARRAY junctions LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I_audit ON public.%I', t[1], t[1]);
    EXECUTE format(
      'CREATE TRIGGER %I_audit AFTER INSERT OR DELETE ON public.%I
         FOR EACH ROW EXECUTE FUNCTION public.log_sale_link_audit(%L, %L)',
      t[1], t[1], t[2], t[3]
    );
  END LOOP;
END $$;
