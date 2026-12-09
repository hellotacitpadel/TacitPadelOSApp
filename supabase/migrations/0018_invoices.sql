-- ============================================================
-- Invoices Table
-- Migrated from Notion TP: Invoices
-- Customer invoices linked to sales — INV-TP-###
-- ============================================================

CREATE TYPE invoice_status AS ENUM ('draft', 'sent', 'paid');

CREATE TABLE invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  title text NOT NULL,                           -- "INV-TP-119_Yusdina Fibriyanti"
  invoice_ref text,                              -- "INV-TP-119" (Notion unique_id)
  status invoice_status,
  period text,                                   -- "January 2027"

  -- Dates (date-only in Notion)
  invoice_date date,
  due_date date,
  payment_date date,

  -- Financials (Notion formulas, materialized snapshots; IDR in thousands)
  tns_gross_idr numeric,
  tns_paid_to_club_idr numeric,
  tns_paid_to_tacit_idr numeric,
  club_credit_idr numeric,
  net_payable_idr numeric,

  notes text,

  -- Notion link
  notion_page_id text,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

CREATE UNIQUE INDEX idx_invoices_notion_page_id ON invoices(notion_page_id);
CREATE UNIQUE INDEX idx_invoices_invoice_ref ON invoices(invoice_ref);
CREATE INDEX idx_invoices_status ON invoices(status);
CREATE INDEX idx_invoices_invoice_date ON invoices(invoice_date);
CREATE INDEX idx_invoices_due_date ON invoices(due_date);

CREATE TRIGGER invoices_updated_at
  BEFORE UPDATE ON invoices
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Junctions
CREATE TABLE invoice_sales (
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  PRIMARY KEY (invoice_id, sale_id)
);
CREATE TABLE invoice_people (
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (invoice_id, person_id)
);
CREATE TABLE invoice_organisations (
  invoice_id uuid NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  PRIMARY KEY (invoice_id, organisation_id)
);

CREATE INDEX idx_invoice_sales_sale_id ON invoice_sales(sale_id);
CREATE INDEX idx_invoice_people_person_id ON invoice_people(person_id);
CREATE INDEX idx_invoice_organisations_org_id ON invoice_organisations(organisation_id);

-- RLS: financial data — staff read, supervisor+ write (matches sales/ledger)
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_organisations ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_read_invoices ON public.invoices FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_invoices ON public.invoices
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));

CREATE POLICY staff_read_invoice_sales ON public.invoice_sales FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_invoice_sales ON public.invoice_sales
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_invoice_people ON public.invoice_people FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_invoice_people ON public.invoice_people
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY staff_read_invoice_organisations ON public.invoice_organisations FOR SELECT USING (public.has_role('staff'));
CREATE POLICY supervisor_write_invoice_organisations ON public.invoice_organisations
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));

COMMENT ON TABLE invoices IS 'Migrated from Notion TP: Invoices. Customer invoices (INV-TP-###) linked to sales.';
