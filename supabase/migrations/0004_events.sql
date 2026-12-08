-- ============================================================
-- Events Table
-- Migrated from Notion TP: Events (62 properties)
-- Stores scheduled sessions — lessons, clinics, academies, promos
-- ============================================================

CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Core
  title text NOT NULL,
  status event_status DEFAULT 'inbox',

  -- Scheduling
  scheduled_start timestamptz,
  scheduled_end timestamptz,

  -- Classification
  event_type event_type,                 -- Derived from Areas in Notion; stored directly here
  product_code product_code,             -- PL, OL, HL, PA, CA
  facility facility DEFAULT 'tbc',
  clinic_level clinic_level,
  clinic_format text,                     -- Free text (Notion had empty options)

  -- Scheduling slot
  time_slot time_slot,                    -- AM1–AM4, PM1–PM4 (90-min intervals)
  clash_suffix char(1),                   -- Letter suffix for clashing events in same slot (A, B, ...)

  -- Capacity
  capacity integer DEFAULT 0,

  -- Financial
  financial_route financial_route,
  paid_to paid_to,
  payment_channel payment_channel,
  payment_verified_at date,
  payment_processing_exception boolean DEFAULT false,
  published_price_per_student_idr numeric,

  -- Cancellation
  cancelled_by cancelled_by,
  cancellation_notes text,

  -- Player Academy
  player_academy_tier player_academy_tier,  -- Starter, Basic, Standard, Premium, Pro

  -- Self-referential (parent/sub events)
  parent_event_id uuid REFERENCES events(id),

  -- FK to price_lists (added in later migration)
  published_price_list_id uuid,

  -- Notion link
  notion_page_id text,

  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

-- Indexes
CREATE INDEX idx_events_status ON events(status);
CREATE INDEX idx_events_event_type ON events(event_type);
CREATE INDEX idx_events_product_code ON events(product_code);
CREATE INDEX idx_events_time_slot ON events(time_slot);
CREATE INDEX idx_events_scheduled_start ON events(scheduled_start);
CREATE INDEX idx_events_parent_event_id ON events(parent_event_id);
CREATE INDEX idx_events_player_academy_tier ON events(player_academy_tier);
CREATE INDEX idx_events_notion_page_id ON events(notion_page_id);

-- Auto-update trigger
CREATE TRIGGER events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- RLS
ALTER TABLE events ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE events IS 'Migrated from Notion TP: Events (62 properties). Stores scheduled sessions — lessons, clinics, academies, promos.';
