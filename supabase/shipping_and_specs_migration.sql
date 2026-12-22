-- ============================================================================
-- SHODEPSO Hybrid Delivery System (25 Sri Lanka Districts + Weight + Seller Modes)
-- & Product Condition / Rich Overview / Dynamic Technical Specifications
-- 100% Live Supabase PostgreSQL Migration
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. ALL 25 SRI LANKA DISTRICTS LIVE SHIPPING ZONES TABLE
create table if not exists public.shipping_zones (
  id uuid primary key default uuid_generate_v4(),
  district text not null unique,
  zone_group text not null default 'Outstation',
  base_fee numeric(10,2) not null default 450,
  extra_per_kg numeric(10,2) not null default 150,
  eta text not null default '2–3 Days',
  active boolean not null default true,
  sort_order integer not null default 50,
  updated_at timestamptz not null default now()
);

alter table public.shipping_zones enable row level security;

drop policy if exists "Public read shipping zones" on public.shipping_zones;
create policy "Public read shipping zones" on public.shipping_zones
  for select using (true);

drop policy if exists "Admin manage shipping zones" on public.shipping_zones;
create policy "Admin manage shipping zones" on public.shipping_zones
  for all using (public.is_admin());

-- Seed all 25 Sri Lanka Districts (Safe to re-run)
insert into public.shipping_zones (district, zone_group, base_fee, extra_per_kg, eta, sort_order) values
  ('Colombo',       'Western Metro',   350, 120, 'Same Day / 24h', 1),
  ('Gampaha',       'Western Metro',   400, 120, '1–2 Days',       2),
  ('Kalutara',      'Western Metro',   420, 140, '1–2 Days',       3),
  ('Kandy',         'Central',         480, 150, '2–3 Days',       4),
  ('Galle',         'Southern',        480, 150, '2–3 Days',       5),
  ('Matara',        'Southern',        520, 150, '2–3 Days',       6),
  ('Hambantota',    'Southern',        550, 150, '2–4 Days',       7),
  ('Kurunegala',    'North Western',   480, 150, '2–3 Days',       8),
  ('Puttalam',      'North Western',   500, 150, '2–3 Days',       9),
  ('Kegalle',       'Sabaragamuwa',    460, 150, '1–3 Days',       10),
  ('Ratnapura',     'Sabaragamuwa',    520, 150, '2–3 Days',       11),
  ('Matale',        'Central',         500, 150, '2–3 Days',       12),
  ('Nuwara Eliya',  'Central',         550, 160, '2–4 Days',       13),
  ('Badulla',       'Uva',             580, 160, '3–4 Days',       14),
  ('Monaragala',    'Uva',             580, 160, '3–4 Days',       15),
  ('Anuradhapura',  'North Central',   550, 160, '2–4 Days',       16),
  ('Polonnaruwa',   'North Central',   560, 160, '2–4 Days',       17),
  ('Ampara',        'Eastern',         620, 180, '3–5 Days',       18),
  ('Batticaloa',    'Eastern',         620, 180, '3–5 Days',       19),
  ('Trincomalee',   'Eastern',         620, 180, '3–5 Days',       20),
  ('Jaffna',        'Northern',        650, 180, '3–5 Days',       21),
  ('Vavuniya',      'Northern',        600, 180, '3–4 Days',       22),
  ('Mannar',        'Northern',        650, 180, '3–5 Days',       23),
  ('Kilinochchi',   'Northern',        650, 180, '3–5 Days',       24),
  ('Mullaitivu',    'Northern',        650, 180, '3–5 Days',       25)
on conflict (district) do nothing;

-- 2. EXTEND PRODUCTS FOR DARAZ-STYLE HYBRID SHIPPING & ITEM CONDITION
alter table public.products
  add column if not exists shipping_type text not null default 'standard',
  add column if not exists weight_kg numeric(6,2) not null default 0.50,
  add column if not exists custom_shipping_fee numeric(10,2) not null default 0,
  add column if not exists condition text not null default 'Brand New';

alter table public.products
  drop constraint if exists products_shipping_type_check;

alter table public.products
  add constraint products_shipping_type_check
  check (shipping_type in ('standard', 'free', 'flat', 'digital'));

-- Backfill existing products cleanly: keep standard courier shipping by default
update public.products
set shipping_type = 'standard'
where shipping_type is null;

-- 3. EXTEND PLATFORM_SETTINGS FOR FREE SHIPPING THRESHOLD TOGGLE & EXTRA KG RATE
alter table public.platform_settings
  add column if not exists free_shipping_enabled boolean not null default false,
  add column if not exists extra_kg_fee numeric(10,2) not null default 150;
