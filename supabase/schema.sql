-- DIKOR Production PostgreSQL Schema (Supabase)
-- Safe idempotent setup for users, products, orders, payments, invoices, otps

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT,
  city TEXT DEFAULT '',
  pincode TEXT DEFAULT '',
  address TEXT DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS city TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS pincode TEXT DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT DEFAULT '';
ALTER TABLE users ALTER COLUMN phone DROP NOT NULL;
ALTER TABLE users ALTER COLUMN phone SET DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  tagline TEXT DEFAULT '',
  description TEXT DEFAULT '',
  image TEXT DEFAULT '/images/hero-dog.webp',
  price INTEGER NOT NULL DEFAULT 2500,
  advance_pct INTEGER NOT NULL DEFAULT 100,
  sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_hint TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS advance_pct INTEGER NOT NULL DEFAULT 100;

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT DEFAULT '',
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_keys JSONB NOT NULL DEFAULT '[]'::jsonb,
  size TEXT NOT NULL,
  material TEXT DEFAULT 'PLA 3D Print + Hand-Painted Finish',
  city TEXT DEFAULT 'Pan India',
  pincode TEXT DEFAULT '',
  address TEXT DEFAULT '',
  phone TEXT,
  source TEXT NOT NULL DEFAULT 'web',
  status TEXT NOT NULL DEFAULT 'photos_received',
  price INTEGER NOT NULL DEFAULT 2500,
  advance_pct INTEGER NOT NULL DEFAULT 100,
  timeline_days INTEGER NOT NULL DEFAULT 14,
  demo_video TEXT,
  proof_video_path TEXT,
  proof_video_provider TEXT,
  delivered_at TIMESTAMPTZ,
  proof_video_deleted_at TIMESTAMPTZ,
  photos_purged_at TIMESTAMPTZ,
  demo_note TEXT DEFAULT '',
  revision_count INTEGER NOT NULL DEFAULT 0,
  production_stage TEXT DEFAULT '',
  advance_paid BOOLEAN NOT NULL DEFAULT FALSE,
  balance_paid BOOLEAN NOT NULL DEFAULT FALSE,
  courier TEXT DEFAULT 'BlueDart Express',
  tracking_id TEXT,
  invoice_no TEXT,
  events JSONB NOT NULL DEFAULT '[]'::jsonb,
  tracking_token TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  subject_name TEXT DEFAULT '',
  tag_text TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE orders ADD COLUMN IF NOT EXISTS photo_keys JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS proof_video_path TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS proof_video_provider TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS proof_video_deleted_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS photos_purged_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_tracking_token ON orders (tracking_token);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);

CREATE TABLE IF NOT EXISTS otps (
  email TEXT PRIMARY KEY,
  code_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  last_sent_at BIGINT NOT NULL DEFAULT 0,
  attempts INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_otps_email ON otps (LOWER(email));

CREATE TABLE IF NOT EXISTS payments (
  txnid TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  part TEXT NOT NULL CHECK (part IN ('advance', 'balance', 'full')),
  amount TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  mode TEXT DEFAULT 'razorpay',
  easepayid TEXT,
  raw JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON payments (order_id);

CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  advance_paid INTEGER NOT NULL DEFAULT 0,
  balance_paid INTEGER NOT NULL DEFAULT 0,
  customer_name TEXT NOT NULL,
  customer_email TEXT,
  customer_phone TEXT,
  html_content TEXT DEFAULT '',
  sent_to_email TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_order_id ON invoices (order_id);

-- Archive the retired product without deleting past orders or changing their terms.
ALTER TABLE public.products ALTER COLUMN advance_pct SET DEFAULT 100;
ALTER TABLE public.orders ALTER COLUMN advance_pct SET DEFAULT 100;
UPDATE public.products SET advance_pct = 100 WHERE advance_pct IS DISTINCT FROM 100;
UPDATE public.products SET active = false WHERE id = 'prod_base' OR slug = 'display-base';
