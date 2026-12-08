-- ============================================================
-- Shared Enums
-- Used across people, events, and future tables
-- ============================================================

CREATE TYPE person_status AS ENUM (
  'inbox', 'prospect', 'active', 'dormant', 'alumni', 'revisit', 'blocked', 'archived'
);

CREATE TYPE coach_level AS ENUM (
  'head_coach', 'senior_coach', 'coach', 'instructor', 'trainee'
);

CREATE TYPE event_status AS ENUM (
  'inbox', 'rearrange', 'pending', 'payment_processing', 'cancelled', 'confirmed'
);

CREATE TYPE facility AS ENUM (
  'tbc', 'on_court', 'classroom', 'gym'
);

CREATE TYPE clinic_level AS ENUM (
  'u8', 'u14', 'u18', 'introduction', 'beginner', 'intermediate', 'advanced'
);

CREATE TYPE event_type AS ENUM (
  'private_lesson', 'clinic', 'match_with_coach', 'play_with_coach',
  'player_academy', 'coaches_academy', 'promo'
);

CREATE TYPE financial_route AS ENUM (
  'legacy', 'payment_v1'
);

CREATE TYPE paid_to AS ENUM (
  'tacit', 'club', 'na_cost_sale'
);

CREATE TYPE payment_channel AS ENUM (
  'club', 'wallet', 'courtside', 'bank_transfer', 'ayo', 'reclub', 'cost'
);

CREATE TYPE cancelled_by AS ENUM (
  'student', 'tacit', 'club'
);

CREATE TYPE player_academy_tier AS ENUM (
  'starter', 'basic', 'standard', 'premium', 'pro'
);

-- Product codes
CREATE TYPE product_code AS ENUM (
  'pl',   -- Private Lesson
  'ol',   -- Open Lesson
  'hl',   -- Hybrid Lesson
  'pa',   -- Player Academy
  'ca'    -- Coaches Academy
);

-- Group slots (90-minute intervals)
-- Clashing events within the same slot take a letter suffix (AM1A, AM1B, ...)
-- The suffix is stored separately as clash_suffix on the event
CREATE TYPE time_slot AS ENUM (
  'am1',  -- 0600–0730
  'am2',  -- 0730–0900
  'am3',  -- 0900–1030
  'am4',  -- 1030–1200
  'pm1',  -- 1600–1730
  'pm2',  -- 1730–1900
  'pm3',  -- 1900–2030
  'pm4'   -- 2030–2200
);

-- User roles (application-level authorization)
-- Hierarchy: customer < staff < supervisor < admin
CREATE TYPE user_role AS ENUM (
  'customer',     -- End user (players, parents) — can manage own data
  'staff',        -- Operations — can manage events, people, sales
  'supervisor',   -- Manager — can manage staff + view financials
  'admin'         -- Full access — can manage everything including roles
);
