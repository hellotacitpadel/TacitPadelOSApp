-- ============================================================
-- Pricing Tables
-- Migrated from Notion TP: Pricing (~75 properties)
-- Versioned pricing frameworks + per-product rate items (IDR pp)
-- ============================================================

CREATE TYPE pricing_status AS ENUM ('proposed', 'active', 'previous', 'draft');

CREATE TABLE pricing (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  period text NOT NULL,                      -- "Period" title, e.g. "2027: Q1 & Q2"
  status pricing_status DEFAULT 'draft',
  effective_start date,
  effective_end date,

  -- Governance
  approved_at timestamptz,
  approved_by text[],                        -- Notion user names
  change_note text,
  framework_version text,                    -- e.g. "v12"

  -- Version chain (Parent item; Sub-item is the inverse, derived)
  parent_pricing_id uuid REFERENCES pricing(id),

  -- Notion link (for migration traceability)
  notion_page_id text,

  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

-- Per-product rates within a framework (IDR per person, in thousands as stored)
CREATE TABLE pricing_items (
  pricing_id uuid NOT NULL REFERENCES pricing(id) ON DELETE CASCADE,
  product text NOT NULL,                     -- coach_1_2, head_coach_1_1, match_sc, players_academy, ...
  price_idr numeric NOT NULL,
  PRIMARY KEY (pricing_id, product)
);

-- Indexes
CREATE INDEX idx_pricing_status ON pricing(status);
CREATE INDEX idx_pricing_effective ON pricing(effective_start);
CREATE UNIQUE INDEX idx_pricing_notion_page_id ON pricing(notion_page_id);
CREATE INDEX idx_pricing_items_product ON pricing_items(product);

-- Auto-update trigger
CREATE TRIGGER pricing_updated_at
  BEFORE UPDATE ON pricing
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- RLS
ALTER TABLE pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_items ENABLE ROW LEVEL SECURITY;

-- Staff+ read, supervisor+ write (pricing is financial config)
CREATE POLICY staff_read_pricing ON public.pricing
  FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_pricing ON public.pricing
  FOR INSERT WITH CHECK (public.has_role('supervisor'));
CREATE POLICY supervisor_update_pricing ON public.pricing
  FOR UPDATE USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY supervisor_delete_pricing ON public.pricing
  FOR DELETE USING (public.has_role('supervisor'));

CREATE POLICY staff_read_pricing_items ON public.pricing_items
  FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_pricing_items ON public.pricing_items
  FOR INSERT WITH CHECK (public.has_role('supervisor'));
CREATE POLICY supervisor_update_pricing_items ON public.pricing_items
  FOR UPDATE USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY supervisor_delete_pricing_items ON public.pricing_items
  FOR DELETE USING (public.has_role('supervisor'));

COMMENT ON TABLE pricing IS 'Migrated from Notion TP: Pricing. Versioned pricing frameworks, one row per period.';
COMMENT ON TABLE pricing_items IS 'Per-product rates (IDR per person) within a pricing framework.';
