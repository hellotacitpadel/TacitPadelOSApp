-- Merge position_title into title_role (same concept, position_title was
-- barely used). title_role (Notion rollup) wins where both exist.
UPDATE public.employee_profiles
SET title_role = COALESCE(title_role, position_title)
WHERE title_role IS NULL AND position_title IS NOT NULL;

ALTER TABLE public.employee_profiles DROP COLUMN position_title;
