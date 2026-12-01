-- Integration fixture for the schema owned by the infrastructure PR.
CREATE TABLE IF NOT EXISTS deal_access (
  deal_id text NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('buyer','seller')),
  token_hash text NOT NULL UNIQUE,
  first_seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (deal_id, role)
);
