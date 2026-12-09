-- ============================================================
-- Organisations Table
-- Migrated from Notion TP: Organisations (~92 properties)
-- Clubs, venues, and partner organisations
-- ============================================================

CREATE TABLE organisations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Core identity
  name text NOT NULL,                        -- "Organisation" title
  status person_status DEFAULT 'inbox',
  tacit_club boolean NOT NULL DEFAULT false, -- "Tacit Club" checkbox

  -- Contact
  email text,
  phone text,
  instagram text,                            -- "IG"
  website text,
  booking_platform_url text,                 -- "Booking Platform (URL)"

  -- Location
  address text,
  place jsonb,                               -- "Place": {lat, lon, name, address, google_place_id}
  neighbourhoods text[],                     -- "Neighbourhood (Jakarta only)"
  business_hours text,
  court_details text,

  -- Classification
  booking_platforms text[],                  -- Courtside, Ayo, Reclub, In-House, Playtomic

  -- Commercial terms per product code (MC, BC, OL, CA, MT, PL, HL, PA, TS, CL, LA, PC)
  -- {"mc": {"combined": true, "tacit": 30, "club": 10, "third_party": 5}, ...}
  revenue_share jsonb,
  court_rate_standard_idr numeric,           -- "Court Rate Standard (IDR)"

  -- Hierarchy (self-referencing; Sub Organisation is the inverse, derived)
  parent_organisation_id uuid REFERENCES organisations(id),

  -- Notion link (for migration traceability)
  notion_page_id text,

  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

-- Indexes
CREATE INDEX idx_organisations_name ON organisations(name);
CREATE INDEX idx_organisations_status ON organisations(status);
CREATE INDEX idx_organisations_parent ON organisations(parent_organisation_id);
CREATE UNIQUE INDEX idx_organisations_notion_page_id ON organisations(notion_page_id);

-- Auto-update trigger
CREATE TRIGGER organisations_updated_at
  BEFORE UPDATE ON organisations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- Organisations ↔ Areas
CREATE TABLE organisation_areas (
  organisation_id uuid NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  PRIMARY KEY (organisation_id, area_id)
);

-- Deferred FK from 0006: event_organisations.organisation_id
ALTER TABLE event_organisations
  ADD CONSTRAINT event_organisations_organisation_id_fkey
  FOREIGN KEY (organisation_id) REFERENCES organisations(id) ON DELETE CASCADE;

-- RLS
ALTER TABLE organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisation_areas ENABLE ROW LEVEL SECURITY;

-- Staff+ full access (same pattern as 0010_staff_rls.sql)
CREATE POLICY staff_all_organisations ON public.organisations
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));
CREATE POLICY staff_all_organisation_areas ON public.organisation_areas
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));

COMMENT ON TABLE organisations IS 'Migrated from Notion TP: Organisations (~92 properties). Clubs, venues, and partner organisations.';
