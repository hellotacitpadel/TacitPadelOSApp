-- ============================================================
-- Employee Tables
-- Migrated from Notion TP: Human Resources
-- Split into: employee_profiles (per-person staff records) +
--             employee_payments (periodic payroll / dividend rows)
-- PII + compensation data — supervisor-only access.
-- ============================================================

CREATE TYPE employee_role AS ENUM ('coach', 'operations');
CREATE TYPE employee_payment_kind AS ENUM ('payroll', 'dividend_split');

CREATE TABLE employee_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  name text NOT NULL,                            -- "Teuku Abdul Aziz"
  employee_role employee_role,                   -- Coach / Operations
  person_id uuid REFERENCES people(id),          -- "People" relation

  -- Employment
  position_title text,                           -- "Position Title"
  join_date date,
  title_role text,                               -- "Title/Role" rollup snapshot
  coach_level_label text,                        -- "Coach Level" rollup snapshot

  -- Compensation structure (fractions: 0.5 = 50%)
  coaching_band_pct numeric,                     -- "Coaching Band %" select (30 → 30%)
  pl_pct numeric,                                -- "PL %"
  pa_pct numeric,                                -- "PA %"
  ca_pct numeric,                                -- "CA %"
  dividend_split_pct numeric,                    -- "Dividend Split %"

  -- Personal / admin
  marital_status text,                           -- select name kept verbatim (bilingual)
  number_of_dependants integer,
  bank text,                                     -- BCA, Bank Mandiri, ...
  bank_account_number text,

  -- Document file refs from Notion (name + url per doc; URLs may expire —
  -- durable storage is a later Supabase Storage migration)
  documents jsonb,                               -- {ktp: [...], npwp: [...], passport: [...], kartu_keluarga: [...], bpjs_kesehatan: [...], bpjs_ketenagakerjaan: [...]}

  -- Notion link
  notion_page_id text,
  icon_name text,
  icon_color text,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

CREATE UNIQUE INDEX idx_employee_profiles_notion_page_id ON employee_profiles(notion_page_id);
CREATE UNIQUE INDEX idx_employee_profiles_person_id ON employee_profiles(person_id);
CREATE INDEX idx_employee_profiles_role ON employee_profiles(employee_role);

CREATE TRIGGER employee_profiles_updated_at
  BEFORE UPDATE ON employee_profiles
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TABLE employee_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  name text NOT NULL,                            -- "Payroll: Nov 2026 - Teuku Abdul Aziz"
  kind employee_payment_kind NOT NULL,
  pay_period date,                               -- "Pay Period"
  amount_idr numeric,                            -- "Amount (IDR)" — thousands convention
  dividend_split_pct numeric,                    -- "Dividend Split %" (fraction)
  title_role text,                               -- "Title/Role" rollup snapshot

  -- FKs
  employee_profile_id uuid REFERENCES employee_profiles(id),  -- "Profile" relation
  person_id uuid REFERENCES people(id),          -- resolved via profile (denormalized, like ledger.person_id)
  ledger_id uuid REFERENCES ledger(id),          -- "Balance Sheet" relation

  -- Notion link
  notion_page_id text,
  icon_name text,
  icon_color text,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

CREATE UNIQUE INDEX idx_employee_payments_notion_page_id ON employee_payments(notion_page_id);
CREATE INDEX idx_employee_payments_profile_id ON employee_payments(employee_profile_id);
CREATE INDEX idx_employee_payments_person_id ON employee_payments(person_id);
CREATE INDEX idx_employee_payments_ledger_id ON employee_payments(ledger_id);
CREATE INDEX idx_employee_payments_kind ON employee_payments(kind);
CREATE INDEX idx_employee_payments_pay_period ON employee_payments(pay_period);

CREATE TRIGGER employee_payments_updated_at
  BEFORE UPDATE ON employee_payments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- RLS: PII + compensation — supervisor-only (tighter than financial tables)
ALTER TABLE employee_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE employee_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY supervisor_all_employee_profiles ON public.employee_profiles
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));
CREATE POLICY supervisor_all_employee_payments ON public.employee_payments
  FOR ALL USING (public.has_role('supervisor')) WITH CHECK (public.has_role('supervisor'));

COMMENT ON TABLE employee_profiles IS 'Migrated from Notion TP: Human Resources (Coach/Operations rows). One profile per staff member — employment + personal admin data.';
COMMENT ON TABLE employee_payments IS 'Migrated from Notion TP: Human Resources (Payroll/Dividend Split rows). Periodic payments linked to employee_profiles and ledger.';
