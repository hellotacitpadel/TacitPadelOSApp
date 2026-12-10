-- ============================================================
-- Ledger Table
-- Migrated from Notion TP: Balance Sheet
-- Financial ledger: income/expense transactions + FX + audit
-- ============================================================

CREATE TYPE ledger_record_type AS ENUM ('transaction', 'forecast', 'container');
CREATE TYPE ledger_direction AS ENUM ('incoming', 'outgoing');
CREATE TYPE ledger_payment_status AS ENUM ('unpaid', 'deferred', 'paid', 'reconciled');
CREATE TYPE ledger_reimbursement_status AS ENUM ('unclaimed', 'claimed', 'direct', 'reimbursed');
CREATE TYPE ledger_recurring AS ENUM ('annually', 'monthly', 'na');
CREATE TYPE ledger_recurring_status AS ENUM ('active', 'paused', 'cancelled', 'not_applicable');
CREATE TYPE ledger_audit_status AS ENUM ('not_started', 'blocked', 'in_progress', 'checked');

CREATE TABLE ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Core
  item text NOT NULL,                            -- "TP-001271 · PL · Putra Jayusa · MVP · 11Dec26 10:00"
  sale_ref text,                                 -- linked sale's TP-#### (from ID rollup)
  record_type ledger_record_type,
  direction ledger_direction,                    -- In/Out
  budget_categories text[],
  audit_batch text,
  audit_status ledger_audit_status,

  -- Workflow
  payment_status ledger_payment_status,
  reimbursement_status ledger_reimbursement_status,
  reimbursement_date timestamptz,
  recurring ledger_recurring,
  recurring_status ledger_recurring_status,
  review boolean DEFAULT false,

  -- Amounts (IDR canonical, in thousands — same convention as sales/pricing)
  price_idr numeric,
  prices jsonb,                                  -- {usd: 12.86, gbp: 9.88, eur: 11.84, ...}

  -- FX
  fx_currency_used text,
  fx_source_currency text,
  fx_source_amount numeric,                      -- minor units of source currency
  fx_rate_used numeric,
  fx_timestamp timestamptz,

  -- Materialized Notion formulas (snapshots)
  signed_amount_idr numeric,                     -- "+ / - (IDR)" — signed by direction
  revenue_idr numeric,
  cost_idr numeric,
  tacit_net_sales_idr numeric,
  outstanding_owed_idr numeric,
  sub_item_total_idr numeric,
  owed_to text,
  owed_type text,
  owed_date timestamptz,
  event_status text,
  sale_status_context text,

  -- References
  invoice_number text,
  bank_reference text,
  note text,
  audit_note text,

  -- Dates
  transaction_date timestamptz,
  billing_period_start timestamptz,
  billing_period_end timestamptz,

  -- FKs
  parent_ledger_id uuid REFERENCES ledger(id),   -- "Parent item" self-relation
  person_id uuid REFERENCES people(id),          -- "Person" (owed-to/counterparty)

  -- Notion link
  notion_page_id text,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

CREATE UNIQUE INDEX idx_ledger_notion_page_id ON ledger(notion_page_id);
CREATE INDEX idx_ledger_sale_ref ON ledger(sale_ref);
CREATE INDEX idx_ledger_record_type ON ledger(record_type);
CREATE INDEX idx_ledger_direction ON ledger(direction);
CREATE INDEX idx_ledger_payment_status ON ledger(payment_status);
CREATE INDEX idx_ledger_transaction_date ON ledger(transaction_date);
CREATE INDEX idx_ledger_parent_ledger_id ON ledger(parent_ledger_id);
CREATE INDEX idx_ledger_person_id ON ledger(person_id);

CREATE TRIGGER ledger_updated_at
  BEFORE UPDATE ON ledger
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Junctions
CREATE TABLE ledger_sales (
  ledger_id uuid NOT NULL REFERENCES ledger(id) ON DELETE CASCADE,
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  PRIMARY KEY (ledger_id, sale_id)
);
CREATE TABLE ledger_people (
  ledger_id uuid NOT NULL REFERENCES ledger(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (ledger_id, person_id)
);
CREATE TABLE ledger_organisations (
  ledger_id uuid NOT NULL REFERENCES ledger(id) ON DELETE CASCADE,
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  PRIMARY KEY (ledger_id, organisation_id)
);
CREATE TABLE ledger_areas (
  ledger_id uuid NOT NULL REFERENCES ledger(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  PRIMARY KEY (ledger_id, area_id)
);

CREATE INDEX idx_ledger_sales_sale_id ON ledger_sales(sale_id);
CREATE INDEX idx_ledger_people_person_id ON ledger_people(person_id);
CREATE INDEX idx_ledger_organisations_org_id ON ledger_organisations(organisation_id);

-- RLS: financial data — staff read, supervisor+ write (matches sales)
ALTER TABLE ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ledger_areas ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_read_ledger ON public.ledger FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_ledger ON public.ledger
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));

CREATE POLICY staff_read_ledger_sales ON public.ledger_sales FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_ledger_sales ON public.ledger_sales
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_ledger_people ON public.ledger_people FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_ledger_people ON public.ledger_people
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_ledger_organisations ON public.ledger_organisations FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_ledger_organisations ON public.ledger_organisations
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_ledger_areas ON public.ledger_areas FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_ledger_areas ON public.ledger_areas
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));

COMMENT ON TABLE ledger IS 'Migrated from Notion TP: Balance Sheet. Financial ledger — income/expense transactions with FX pricing and audit workflow.';
