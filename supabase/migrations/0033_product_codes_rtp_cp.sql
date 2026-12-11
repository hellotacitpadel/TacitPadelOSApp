-- 0033: product_code enum values matching the title-code convention
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'rtp'; -- Racquet Transition Programmes
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'cp';  -- Children's Programme
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'pwc'; -- Play with Coach (supersedes legacy 'pc')
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'mwc'; -- Match with Coach
ALTER TYPE product_code ADD VALUE IF NOT EXISTS 'btc'; -- Beat the Coach (supersedes legacy 'bc')
