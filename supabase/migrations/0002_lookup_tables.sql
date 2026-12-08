-- ============================================================
-- Shared Lookup Tables
-- Used by people, events, and future tables
-- ============================================================

-- Areas (functional areas linked to events/people/orgs)
CREATE TABLE areas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE  -- Private Lessons, Clinics, Match with Coach, etc.
);

-- Locations
CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  international boolean DEFAULT false
);

-- Global Tags
CREATE TABLE global_tags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE  -- Tacit Director, etc.
);

-- Clubs (partner clubs — dynamic, not an enum)
-- Acronyms used in event naming conventions
CREATE TABLE clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  acronym text NOT NULL UNIQUE,  -- WEP, ELP-P, ELP-F, etc.
  name text NOT NULL,            -- wePADL, Elite Padel Puri, etc.
  ca_split_units boolean DEFAULT false  -- CA note: 60-min interval clubs split into separate Unit events
);

-- RLS
ALTER TABLE areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE global_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;
