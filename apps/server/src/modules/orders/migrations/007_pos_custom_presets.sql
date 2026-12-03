-- POS "Custom item": one-tap names (and an optional price) shown above the name box. Set in Restaurant portal → Settings → POS.
ALTER TABLE settings ADD COLUMN IF NOT EXISTS custom_presets jsonb NOT NULL DEFAULT '[{"name": "Open food"}, {"name": "Extra rice"}, {"name": "Extra egg"}, {"name": "Takeaway box"}, {"name": "Drink"}]';
