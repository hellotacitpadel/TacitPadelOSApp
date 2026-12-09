-- ============================================================
-- Courts (per-court rows within a club venue)
-- clubs = venue (WEP → wePADL), courts = individual courts
-- clubs link to organisations (revenue share, contacts)
-- ============================================================

-- Link clubs to their organisation record
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS organisation_id uuid REFERENCES organisations(id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_clubs_organisation_id ON clubs(organisation_id);

CREATE TABLE courts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name text NOT NULL,                  -- "VOLVO Court 6 (Center)", "A1"
  notion_label text,                   -- Original Notion select value "WEP · VOLVO Court 6 (Center)"
  created_at timestamptz DEFAULT now(),
  UNIQUE (club_id, name)
);

CREATE INDEX idx_courts_club_id ON courts(club_id);

-- Events link to a specific court (replaces free-text court_name over time)
ALTER TABLE events ADD COLUMN IF NOT EXISTS court_id uuid REFERENCES courts(id);
CREATE INDEX idx_events_court_id ON events(court_id);

-- RLS
ALTER TABLE courts ENABLE ROW LEVEL SECURITY;

CREATE POLICY staff_all_courts ON public.courts
  FOR ALL USING (public.has_role('staff')) WITH CHECK (public.has_role('staff'));

COMMENT ON TABLE courts IS 'Individual courts within a club venue. Parsed from Notion "Court Name" select.';
