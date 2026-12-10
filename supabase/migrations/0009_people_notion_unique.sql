-- ============================================================
-- Unique notion_page_id on people
-- Enables idempotent Notion re-imports (upsert on notion_page_id)
-- ============================================================

DROP INDEX IF EXISTS idx_people_notion_page_id;
CREATE UNIQUE INDEX idx_people_notion_page_id ON public.people (notion_page_id);
