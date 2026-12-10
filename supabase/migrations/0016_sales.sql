-- ============================================================
-- Sales Table
-- Migrated from Notion TP: Sales (~150 properties)
-- Per-student revenue records + financial waterfall + wallets
-- ============================================================

-- Sale types beyond the original event_type set
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'open_lesson';
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'tacit_socials';
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'mini_tournaments';
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'beat_the_coach';
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'padel_foundations';

CREATE TYPE sale_status AS ENUM ('confirmed', 'cancelled', 'late_cancellation', 'no_show');
CREATE TYPE sale_role AS ENUM ('wallet', 'cost', 'revenue');
CREATE TYPE revenue_scope AS ENUM ('academy_fees', 'combined');
CREATE TYPE payment_processing_status AS ENUM (
  'draft', 'ready_to_process', 'processing', 'processed', 'exception', 'failed', 'pending'
);
CREATE TYPE wallet_type AS ENUM (
  'epa_late_26', 'proklamasi_26', '1945_26', 'garuda_26', 'merdeka_26', 'abadi_26'
);
CREATE TYPE created_via AS ENUM ('automation', 'basil', 'manual', 'tacit_payment_v1');
CREATE TYPE shadow_validation_state AS ENUM ('ready', 'blocked', 'mismatch');

CREATE TABLE sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Core
  title text NOT NULL,                          -- "PL · Putra Jayusa · MVP · 11Dec26 10:00"
  sale_ref text,                                -- TP-1271 (Notion unique_id)
  status sale_status,
  sale_type event_type,
  sale_role sale_role,
  revenue_scope revenue_scope,
  clinic_level clinic_level,
  player_academy_tier player_academy_tier,

  -- Financial route + processing
  financial_route financial_route,
  paid_to paid_to,
  payment_channel payment_channel,
  payment_processing_status payment_processing_status,
  wallet_type wallet_type,
  created_via created_via,
  cancelled_by cancelled_by,
  discount_reasons text[],
  discount_explanation text,
  shadow_validation_state shadow_validation_state,

  -- Pricing snapshot inputs
  tacit_pct numeric,
  club_pct numeric,
  shared_discount_pct numeric,
  tacit_discount_pct numeric,
  vat_pct numeric,
  platform_commission_pct numeric,
  transaction_fee_pct numeric,
  court_hourly_rate_idr numeric,
  resolved_coaching_rate_idr numeric,
  historical_coaching_rate_override_idr numeric,
  shadow_expected_coach_fee_idr numeric,
  shadow_expected_coach_fee_2_idr numeric,
  rate_card jsonb,                              -- "Coach 1:2 (IDR PP)" etc. -> {"coach_1_2": 270, ...}
  usage_hours jsonb,                            -- "Standard (Off Court Hours)" -> {"standard": {"off": n}}

  -- Financial waterfall (Notion formulas, materialized snapshots)
  final_charged_price_idr numeric,
  price_per_student_idr numeric,
  total_income_idr numeric,
  tacit_list_price_idr numeric,
  court_rental_idr numeric,
  shared_discount_idr numeric,
  tacit_discount_idr numeric,
  academy_fees_idr numeric,
  vat_idr numeric,
  shared_net_sales_idr numeric,
  club_net_sales_idr numeric,
  tacit_net_sales_idr numeric,
  coaches_fee_idr numeric,
  court_contribution_idr numeric,
  opex_idr numeric,
  social_impact_idr numeric,
  dividends_idr numeric,
  tacit_gross_profit_idr numeric,
  total_hours numeric,
  on_court_hours numeric,
  effective_coaching_rate_idr numeric,

  -- Wallet ledger
  wallet_value_idr numeric,
  wallet_1_draw_idr numeric,
  wallet_2_draw_idr numeric,
  wallet_bonus_credit_idr numeric,
  wallet_opening_credit_idr numeric,
  wallet_credit_remaining_idr numeric,
  wallet_credit_used_idr numeric,
  wallet_credit_draw_idr numeric,
  wallet_1_used_idr numeric,
  wallet_2_used_idr numeric,

  -- Counts
  event_capacity numeric,
  paid_students integer,

  -- Payment
  payment_key text,                             -- pay-<event>-<n>
  payment_verification_note text,
  payment_v1_ledger_eligible boolean DEFAULT false,
  payment_processing_page_id text,

  -- Dates
  revenue_date timestamptz,
  payment_date timestamptz,
  confirmed_at timestamptz,
  payment_verified_at timestamptz,

  -- FKs
  price_list_id uuid REFERENCES pricing(id),
  group_sale_id uuid REFERENCES sales(id),      -- "Group" self-relation
  item_sale_id uuid REFERENCES sales(id),       -- "Item" self-relation
  wallet2_sale_id uuid REFERENCES sales(id),    -- "Wallet 2"
  wallet2_item_sale_id uuid REFERENCES sales(id), -- "Wallet 2 Item"

  -- Notion link
  notion_page_id text,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

CREATE UNIQUE INDEX idx_sales_notion_page_id ON sales(notion_page_id);
CREATE UNIQUE INDEX idx_sales_sale_ref ON sales(sale_ref);
CREATE INDEX idx_sales_status ON sales(status);
CREATE INDEX idx_sales_sale_type ON sales(sale_type);
CREATE INDEX idx_sales_revenue_date ON sales(revenue_date);
CREATE INDEX idx_sales_payment_processing_status ON sales(payment_processing_status);
CREATE INDEX idx_sales_group_sale_id ON sales(group_sale_id);

CREATE TRIGGER sales_updated_at
  BEFORE UPDATE ON sales
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Junctions
CREATE TABLE sales_events (
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, event_id)
);
CREATE TABLE sales_people (
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, person_id)
);
CREATE TABLE sales_students (
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, person_id)
);
CREATE TABLE sales_coaches (
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, person_id)
);
CREATE TABLE sales_organisations (
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, organisation_id)
);
CREATE TABLE sales_areas (
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, area_id)
);
CREATE TABLE sales_payment_verified_by (
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (sale_id, person_id)
);

CREATE INDEX idx_sales_events_event_id ON sales_events(event_id);
CREATE INDEX idx_sales_students_person_id ON sales_students(person_id);
CREATE INDEX idx_sales_people_person_id ON sales_people(person_id);
CREATE INDEX idx_sales_coaches_person_id ON sales_coaches(person_id);
CREATE INDEX idx_sales_organisations_org_id ON sales_organisations(organisation_id);

-- RLS: financial data — staff read, supervisor+ write (matches pricing)
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_coaches ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales_payment_verified_by ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_read_sales ON public.sales FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales ON public.sales
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));

CREATE POLICY staff_read_sales_events ON public.sales_events FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales_events ON public.sales_events
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_sales_people ON public.sales_people FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales_people ON public.sales_people
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_sales_students ON public.sales_students FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales_students ON public.sales_students
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_sales_coaches ON public.sales_coaches FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales_coaches ON public.sales_coaches
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_sales_organisations ON public.sales_organisations FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales_organisations ON public.sales_organisations
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_sales_areas ON public.sales_areas FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales_areas ON public.sales_areas
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_sales_pvb ON public.sales_payment_verified_by FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_sales_pvb ON public.sales_payment_verified_by
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));

COMMENT ON TABLE sales IS 'Migrated from Notion TP: Sales. Per-student revenue/cost/wallet records with materialized financial waterfall.';
