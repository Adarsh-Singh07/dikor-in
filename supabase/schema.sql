-- DIKOR Production PostgreSQL Schema (Supabase)
-- Safe idempotent setup for users, products, orders, payments, and invoices

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE,
  phone TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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
  price INTEGER NOT NULL DEFAULT 2600,
  sizes JSONB NOT NULL DEFAULT '[]'::jsonb,
  photo_hint TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT DEFAULT '',
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  size TEXT NOT NULL,
  material TEXT DEFAULT 'Precision SLA Resin + Hand-Paint',
  city TEXT DEFAULT 'Pan India',
  pincode TEXT DEFAULT '',
  address TEXT DEFAULT '',
  phone TEXT,
  source TEXT NOT NULL DEFAULT 'web',
  status TEXT NOT NULL DEFAULT 'photos_received',
  price INTEGER NOT NULL DEFAULT 2600,
  advance_pct INTEGER NOT NULL DEFAULT 75,
  timeline_days INTEGER NOT NULL DEFAULT 10,
  demo_video TEXT,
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

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders (user_id);
CREATE INDEX IF NOT EXISTS idx_orders_tracking_token ON orders (tracking_token);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);

CREATE TABLE IF NOT EXISTS payments (
  txnid TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  part TEXT NOT NULL CHECK (part IN ('advance', 'balance', 'full')),
  amount TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  mode TEXT DEFAULT 'razorpay',
  easepayid TEXT,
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
