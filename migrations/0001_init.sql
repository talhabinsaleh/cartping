-- CartPing schema. One store per account.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,                 -- Google account id
  email TEXT NOT NULL,
  name TEXT,
  picture TEXT,
  plan TEXT NOT NULL DEFAULT 'free',   -- free | active | disabled
  paid_until TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen TEXT
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY,                 -- public key used by the snippet and webhook URLs
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'My store',
  url TEXT,
  platform TEXT NOT NULL DEFAULT 'woocommerce',  -- woocommerce | shopify | other
  shopify_secret_enc TEXT,             -- webhook signing key (encrypted)
  default_lang TEXT NOT NULL DEFAULT 'en',
  default_country TEXT,
  delay_min INTEGER NOT NULL DEFAULT 45,
  second_nudge INTEGER NOT NULL DEFAULT 1,
  second_after_h INTEGER NOT NULL DEFAULT 24,
  discount_code TEXT,
  mode TEXT NOT NULL DEFAULT 'manual', -- manual (one-tap) | auto (WhatsApp Cloud API)
  wa_phone_id TEXT,
  wa_token_enc TEXT,
  wa_template TEXT,                    -- approved template name, params {{1}} name {{2}} link
  wa_template_lang TEXT DEFAULT 'en',
  last_event_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS carts (
  id TEXT PRIMARY KEY,
  store_id TEXT NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  ext_id TEXT NOT NULL,                -- checkout token / browser cart id
  name TEXT,
  phone TEXT,                          -- normalized, digits only
  email TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  country TEXT,
  items TEXT,                          -- short text summary
  total REAL NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  cart_url TEXT,
  status TEXT NOT NULL DEFAULT 'open', -- open | sent | sent2 | recovered | ordered | optout
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  reminded_at TEXT,
  reminded2_at TEXT,
  closed_at TEXT,
  order_total REAL,
  last_error TEXT,
  UNIQUE (store_id, ext_id)
);
CREATE INDEX IF NOT EXISTS idx_carts_store_status ON carts (store_id, status, updated_at);
CREATE INDEX IF NOT EXISTS idx_carts_phone ON carts (store_id, phone);
CREATE INDEX IF NOT EXISTS idx_carts_email ON carts (store_id, email);
