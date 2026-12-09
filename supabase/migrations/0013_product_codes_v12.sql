-- ============================================================
-- Extend product_code enum to the full v12 identifier set
-- (Pricing & Compensation Framework v12 product identifiers)
-- ============================================================

ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'ts';  -- Tacit Socials
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'mt';  -- Mini Tournaments
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'pc';  -- Play with Coach
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'bc';  -- Beat the Coach
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'pf';  -- Padel Foundations (provisional code)
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'la';  -- Life Academy
