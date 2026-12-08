-- ============================================================
-- Events Junction Tables
-- Many-to-many relations for events
-- ============================================================

-- Events ↔ People (general — "People" relation)
CREATE TABLE event_people (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, person_id)
);

-- Events ↔ Coaches (subset of people with coach_level)
CREATE TABLE event_coaches (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, person_id)
);

-- Events ↔ Students (subset of people)
CREATE TABLE event_students (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, person_id)
);

-- Events ↔ People (informed)
CREATE TABLE event_informed (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, person_id)
);

-- Events ↔ People (responsible)
CREATE TABLE event_responsible (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, person_id)
);

-- Events ↔ People (payment verified by)
CREATE TABLE event_payment_verified_by (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  person_id uuid NOT NULL REFERENCES people(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, person_id)
);

-- Events ↔ Areas
CREATE TABLE event_areas (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  area_id uuid NOT NULL REFERENCES areas(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, area_id)
);

-- Events ↔ Locations
CREATE TABLE event_locations (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  location_id uuid NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, location_id)
);

-- Events ↔ Organisations (FK constraint added in organisations migration)
CREATE TABLE event_organisations (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  organisation_id uuid NOT NULL,  -- FK: ALTER TABLE event_organisations ADD CONSTRAINT ... REFERENCES organisations(id) ON DELETE CASCADE
  PRIMARY KEY (event_id, organisation_id)
);

-- Events ↔ Clubs (partner club hosting the event)
CREATE TABLE event_clubs (
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  club_id uuid NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  PRIMARY KEY (event_id, club_id)
);

-- Indexes
CREATE INDEX idx_event_coaches_person_id ON event_coaches(person_id);
CREATE INDEX idx_event_students_person_id ON event_students(person_id);
CREATE INDEX idx_event_people_person_id ON event_people(person_id);

-- RLS
ALTER TABLE event_people ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_coaches ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_informed ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_responsible ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_payment_verified_by ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_clubs ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE event_coaches IS 'Coaches assigned to an event. Subset of event_people for coaches (people with coach_level).';
COMMENT ON TABLE event_students IS 'Students attending an event. Subset of event_people for students.';
