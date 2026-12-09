-- ============================================================
-- Events import prep
-- 1. court_name — Notion "Court Name" select (e.g. "MVP · Center Court")
-- 2. Unique notion_page_id — enables idempotent re-imports (upsert)
-- ============================================================

ALTER TABLE events ADD COLUMN IF NOT EXISTS court_name text;

DROP INDEX IF EXISTS idx_events_notion_page_id;
CREATE UNIQUE INDEX idx_events_notion_page_id ON events(notion_page_id);

-- Event types present in Notion beyond the original set
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'hybrid_lesson';
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'overseas_club';
