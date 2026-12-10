-- ============================================================
-- Courts sync — fill in courts missing vs Notion "Court Name" select
-- Source: TP: Events DS select options (33 options; 1 garbage skipped:
-- "MVP · Center Court · Mandiri Court · Court 3" — accidental paste)
-- ============================================================

INSERT INTO courts (club_id, name, notion_label)
SELECT c.id, v.name, v.notion_label
FROM clubs c
JOIN (VALUES
  ('ELP-P', '4', 'ELP-P · 4'),
  ('ELP-P', '5', 'ELP-P · 5'),
  ('ELP-A', '1', 'ELP-A · 1'),
  ('ELP-A', '3', 'ELP-A · 3'),
  ('ELP-A', '4', 'ELP-A · 4'),
  ('ELP-A', '5', 'ELP-A · 5'),
  ('ELP-A', '6', 'ELP-A · 6'),
  ('ELP-F', 'A4', 'ELP-F · A4'),
  ('ELP-F', 'C1', 'ELP-F · C1'),
  ('ELP-F', 'C2', 'ELP-F · C2'),
  ('ELP-F', 'S1', 'ELP-F · S1'),
  ('ELP-F', 'S2', 'ELP-F · S2'),
  ('ELP-F', 'S3', 'ELP-F · S3'),
  ('ELP-F', 'S4', 'ELP-F · S4'),
  ('MVP',   'Court 3', 'MVP · Court 3')
) AS v(acronym, name, notion_label) ON v.acronym = c.acronym
ON CONFLICT (club_id, name) DO NOTHING;
