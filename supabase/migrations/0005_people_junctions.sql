-- ============================================================
-- People Junction Tables
-- Many-to-many relations for people (shared lookups only)
-- ============================================================

-- People ↔ Areas
CREATE TABLE people_areas (
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  PRIMARY KEY (person_id, area_id)
);

-- People ↔ Locations
CREATE TABLE people_locations (
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  PRIMARY KEY (person_id, location_id)
);

-- People ↔ Global Tags
CREATE TABLE people_global_tags (
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  global_tag_id uuid NOT NULL REFERENCES global_tags(id) ON DELETE CASCADE,
  PRIMARY KEY (person_id, global_tag_id)
);

-- RLS
ALTER TABLE people_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE people_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE people_global_tags ENABLE ROW LEVEL SECURITY;
