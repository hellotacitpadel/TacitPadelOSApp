-- ============================================================
-- People Table
-- Migrated from Notion TP: People (65 properties)
-- Stores players, coaches, staff, and AI personas
-- ============================================================

CREATE TABLE people (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Core identity
  first_name text NOT NULL,
  last_name text,
  aka text,                              -- "AKA (also known as)"
  status person_status DEFAULT 'inbox',

  -- Multi-select arrays (replaced lookup tables + junctions for simplicity)
  interests text[],                       -- Private Lessons, Clinic & Play, Player Academy, Coaches Academy, Community Academy
  languages text[],                        -- Arabic, English, French, German, Indonesian, etc.
  person_types text[],                     -- Person, AI: Systems, AI: Strategy, etc.

  -- Contact
  email text,
  phone text,
  instagram text,

  -- Personal
  dob date,
  gender text,
  medical text,
  tshirt_size text,                        -- XS, S, M, L, XL, XXL, XXXL
  tribe_number integer,
  joined_tacit_tribe date,
  additional_information text,
  title_role text,                        -- "Title/Role"

  -- Coaching
  coach_level coach_level,
  preferred_communication text,            -- WhatsApp, Instagram, Email, All/Any

  -- AI metadata (free text — structured later if needed)
  ai_role_on_panel text,
  ai_expertise text,
  ai_known_for text,
  ai_panel_use_case text,
  ai_personality_lens text,

  -- Notion link (for migration traceability)
  notion_user_id text,                    -- Linked Notion user
  notion_page_id text,                    -- Original Notion page UUID

  -- Timestamps
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id),
  updated_by uuid REFERENCES auth.users(id)
);

-- Indexes
CREATE INDEX idx_people_email ON people(email);
CREATE INDEX idx_people_coach_level ON people(coach_level);
CREATE INDEX idx_people_status ON people(status);
CREATE INDEX idx_people_notion_page_id ON people(notion_page_id);

-- Auto-update trigger
CREATE TRIGGER people_updated_at
  BEFORE UPDATE ON people
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- RLS
ALTER TABLE people ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE people IS 'Migrated from Notion TP: People (65 properties). Stores players, coaches, staff, and AI personas.';
