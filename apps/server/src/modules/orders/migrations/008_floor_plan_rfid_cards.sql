-- Floor plan: where each table sits on its area's plan (percent of a 3:2 floor), its size and shape.
-- plan_x / plan_y NULL = not placed yet (the POS then lists it under the plan).
ALTER TABLE tables
  ADD COLUMN IF NOT EXISTS plan_x real,
  ADD COLUMN IF NOT EXISTS plan_y real,
  ADD COLUMN IF NOT EXISTS plan_w real NOT NULL DEFAULT 9,
  ADD COLUMN IF NOT EXISTS plan_h real NOT NULL DEFAULT 13,
  ADD COLUMN IF NOT EXISTS shape text NOT NULL DEFAULT 'rect' CHECK (shape IN ('rect', 'round'));

-- RFID tab cards: a card handed to a guest holds one open bill. Tap on the POS to add rounds, tap again to pay.
CREATE TABLE IF NOT EXISTS rfid_cards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL,
  uid text NOT NULL,
  label text NOT NULL,
  color text NOT NULL DEFAULT '#f97316',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS rfid_cards_uid_idx ON rfid_cards (merchant_id, uid);

ALTER TABLE bills ADD COLUMN IF NOT EXISTS card_id uuid REFERENCES rfid_cards(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS bills_one_open_per_card ON bills (card_id) WHERE status = 'open' AND NOT is_split AND card_id IS NOT NULL;
