-- ============================================================
-- Auto-stamp updated_by on UPDATE
-- App writes go through the user session, so auth.uid() is set.
-- Service-role/script writes (auth.uid() null) keep the supplied value.
-- ============================================================

CREATE OR REPLACE FUNCTION set_updated_by()
RETURNS trigger AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.updated_by := auth.uid();
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'people', 'events', 'organisations', 'pricing', 'sales', 'ledger',
    'invoices', 'employee_profiles', 'employee_payments', 'conversations', 'tasks'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS %I_updated_by ON %I;
       CREATE TRIGGER %I_updated_by BEFORE UPDATE ON %I
         FOR EACH ROW EXECUTE FUNCTION set_updated_by();',
      t, t, t, t
    );
  END LOOP;
END $$;
