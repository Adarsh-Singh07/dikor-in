-- Server-only state. No browser role or Data API grants.
create schema if not exists dikor_private;
revoke all on schema dikor_private from public, anon, authenticated;
create table dikor_private.sessions (
  digest text primary key, user_id text not null, role text not null,
  expires_at timestamptz not null
);
create index session_owner on dikor_private.sessions (user_id);
create table dikor_private.limits (
  scope text primary key, hits integer not null, resets timestamptz not null
);
create table dikor_private.checkout (
  provider_order text primary key, order_id text not null, stage text not null check(stage in ('advance','balance')),
  paise bigint not null check(paise>0), created_at timestamptz not null default now(),
  payment_id text unique, captured_at timestamptz, receipt_sent_at timestamptz,
  refunded_paise bigint not null default 0, checked_at timestamptz,
  unique(order_id, stage, payment_id)
);
create unique index one_payment_per_stage on dikor_private.checkout(order_id,stage) where payment_id is not null;
create table dikor_private.webhook_events (
  event_id text primary key, payment_id text not null, kind text not null,
  processed_at timestamptz default now() not null
);
create table dikor_private.audit (
  id bigint generated always as identity primary key, action text not null, actor text not null,
  subject text not null, created_at timestamptz not null default now()
);
create table dikor_private.media (
  id uuid primary key, owner_id text not null, provider text not null, object_key text not null unique,
  mime text not null, bytes integer not null check(bytes between 1 and 78643200),
  created_at timestamptz not null default now()
);
revoke all on all tables in schema dikor_private from public, anon, authenticated;
alter table dikor_private.sessions enable row level security;
alter table dikor_private.limits enable row level security;
alter table dikor_private.checkout enable row level security;
alter table dikor_private.webhook_events enable row level security;
alter table dikor_private.audit enable row level security;
alter table dikor_private.media enable row level security;
