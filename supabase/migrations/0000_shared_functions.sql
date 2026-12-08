-- ============================================================
-- Shared Triggers
-- ============================================================

-- Auto-update updated_at function (used by all tables)
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
