-- ============================================================================
-- SHODEPSO Multi-Vendor E-Commerce Marketplace — 100% Live Supabase + R2 Schema
-- Paste & Run this entire script inside: Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

create extension if not exists "uuid-ossp";

-- 1. PROFILES (extends auth.users with customer / vendor / admin role)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text default '',
  avatar_r2_key text,
  city text default 'Colombo',
  role text not null default 'customer' check (role in ('customer', 'vendor', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. VENDORS (Multi-Vendor Shops — Logo stored in R2 at: vendors/{id}/logo.{ext})
create table if not exists public.vendors (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references public.profiles(id) on delete set null,
  store_name text not null,
  slug text not null unique,
  owner_name text not null default '',
  tagline text default '',
  description text default '',
  email text not null,
  phone text default '',
  city text not null default 'Colombo',
  logo_r2_key text,
  accent_initials text not null default 'SH',
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  verified boolean not null default false,
  commission_rate numeric(5,2) not null default 8.00,
  rating numeric(3,2) not null default 5.00,
  review_count integer not null default 0,
  followers integer not null default 0,
  response_rate integer not null default 100,
  ship_on_time integer not null default 100,
  total_sales numeric(14,2) not null default 0,
  created_at timestamptz not null default now()
);

-- 3. CATEGORIES
create table if not exists public.categories (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text not null unique,
  icon text not null default 'Package',
  description text default '',
  commission_rate numeric(5,2) not null default 8.00,
  featured boolean not null default true,
  sort_order integer not null default 0
);

-- 4. PRODUCTS (Images stored in Cloudflare R2 at: products/{id}/{file})
create table if not exists public.products (
  id uuid primary key default uuid_generate_v4(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  category_slug text not null references public.categories(slug) on update cascade,
  title text not null,
  slug text not null unique,
  short_description text default '',
  description text default '',
  price numeric(12,2) not null check (price >= 0),
  compare_at_price numeric(12,2),
  stock integer not null default 0 check (stock >= 0),
  sold_count integer not null default 0,
  rating numeric(3,2) not null default 5.00,
  review_count integer not null default 0,
  -- Stores R2 object keys (e.g. 'products/<id>/1.webp') or full CDN URLs
  images text[] not null default '{}',
  badge text,
  is_flash_deal boolean not null default false,
  flash_claimed_percent integer default 0,
  free_shipping boolean not null default false,
  warranty text default '1 Year Seller Warranty',
  sku text unique,
  status text not null default 'pending' check (status in ('active', 'pending', 'rejected')),
  variants jsonb not null default '[]'::jsonb,
  specs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. ORDERS (Bank slip stored in Cloudflare R2 at: bank-slips/{order_id}/{file})
create table if not exists public.orders (
  id uuid primary key default uuid_generate_v4(),
  order_number text not null unique,
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  shipping_address jsonb not null,
  payment_method text not null check (payment_method in ('cod', 'bank_transfer', 'card')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'awaiting_verification')),
  bank_slip_r2_key text,
  subtotal numeric(12,2) not null,
  shipping_fee numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  created_at timestamptz not null default now()
);

-- 6. ORDER ITEMS (Multi-vendor split fulfillment + commission tracking)
create table if not exists public.order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references public.orders(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  product_image text default '',
  variant_label text default 'Standard',
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null,
  commission_rate numeric(5,2) not null,
  commission_amount numeric(12,2) not null,
  vendor_earning numeric(12,2) not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
  updated_at timestamptz not null default now()
);

-- 7. VENDOR PAYOUTS
create table if not exists public.payouts (
  id uuid primary key default uuid_generate_v4(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  vendor_name text not null,
  amount numeric(12,2) not null check (amount > 0),
  bank_name text not null,
  account_number text not null,
  account_holder text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'paid')),
  reference_no text,
  requested_at timestamptz not null default now(),
  paid_at timestamptz
);

-- 8. PRODUCT REVIEWS
create table if not exists public.reviews (
  id uuid primary key default uuid_generate_v4(),
  product_id uuid not null references public.products(id) on delete cascade,
  customer_id uuid references public.profiles(id) on delete set null,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  verified_purchase boolean not null default true,
  created_at timestamptz not null default now()
);

-- 9. PLATFORM SETTINGS (Live Storefront CMS)
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  announcement_text text not null default 'Free Shipping for Orders Over Rs. 5,000 • Islandwide Express Delivery',
  free_shipping_threshold numeric(12,2) not null default 5000,
  default_commission_rate numeric(5,2) not null default 8.00,
  hero_title_line_1 text not null default 'Shop Smarter',
  hero_title_line_2 text not null default 'Live Better',
  hero_subtitle text not null default 'Discover verified multi-vendor tech, lifestyle & home essentials at unbeatable islandwide prices.',
  support_phone text not null default '+94 77 123 4567',
  support_email text not null default 'support@shodepso.com',
  updated_at timestamptz not null default now()
);

-- Seed Default Settings & 9 Core Categories (Safe to re-run)
insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

insert into public.categories (name, slug, icon, description, commission_rate, featured, sort_order) values
  ('Mobiles & Tablets', 'mobiles-tablets', 'Smartphone', 'Flagship smartphones, tablets & 5G devices', 6, true, 1),
  ('Laptops & Computers', 'laptops-computers', 'Laptop', 'Ultrabooks, workstations & monitors', 6, true, 2),
  ('Audio & Headphones', 'audio-headphones', 'Headphones', 'ANC earbuds, studio headphones & speakers', 8, true, 3),
  ('Smart Watches', 'smart-watches', 'Watch', 'Fitness trackers & AMOLED smartwatches', 8, true, 4),
  ('Home Appliances', 'home-appliances', 'Home', 'Smart air fryers, cleaners & kitchen tech', 7, true, 5),
  ('Fashion & Lifestyle', 'fashion-lifestyle', 'Shirt', 'Minimalist apparel, backpacks & eyewear', 10, true, 6),
  ('Beauty & Personal Care', 'beauty-care', 'Sparkles', 'Skincare devices, grooming & wellness', 10, true, 7),
  ('Gaming & Accessories', 'gaming-accessories', 'Gamepad2', 'Consoles, DualSense controllers & RGB gear', 7, true, 8),
  ('Accessories', 'accessories', 'Cable', 'GaN chargers, MagSafe docks & cables', 9, true, 9)
on conflict (slug) do nothing;

-- ============================================================================
-- AUTO-CREATE PROFILE ON SUPABASE AUTH SIGNUP
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'role', 'customer')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.vendors enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payouts enable row level security;
alter table public.reviews enable row level security;
alter table public.platform_settings enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
security definer stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Drop old policies if re-running
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Public read categories" on public.categories;
drop policy if exists "Admin manage categories" on public.categories;
drop policy if exists "Public read settings" on public.platform_settings;
drop policy if exists "Admin manage settings" on public.platform_settings;
drop policy if exists "Public read approved vendors" on public.vendors;
drop policy if exists "Authenticated users can apply as vendor" on public.vendors;
drop policy if exists "Vendor owner or admin can update vendor" on public.vendors;
drop policy if exists "Public read active products" on public.products;
drop policy if exists "Approved vendors can insert products" on public.products;
drop policy if exists "Vendor owner or admin can update products" on public.products;
drop policy if exists "Vendor owner or admin can delete products" on public.products;
drop policy if exists "Customers view own orders" on public.orders;
drop policy if exists "Customers create orders" on public.orders;
drop policy if exists "Admin updates orders" on public.orders;
drop policy if exists "View order items by owner, vendor or admin" on public.order_items;
drop policy if exists "Insert order items" on public.order_items;
drop policy if exists "Vendor updates fulfillment status" on public.order_items;
drop policy if exists "Vendors view own payouts" on public.payouts;
drop policy if exists "Vendors request payouts" on public.payouts;
drop policy if exists "Admin manages payouts" on public.payouts;
drop policy if exists "Public read reviews" on public.reviews;
drop policy if exists "Authenticated users write reviews" on public.reviews;

-- Profiles
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id or public.is_admin());

-- Categories & Platform Settings
create policy "Public read categories" on public.categories for select using (true);
create policy "Admin manage categories" on public.categories for all using (public.is_admin());
create policy "Public read settings" on public.platform_settings for select using (true);
create policy "Admin manage settings" on public.platform_settings for all using (public.is_admin());

-- Vendors
create policy "Public read approved vendors" on public.vendors
  for select using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy "Authenticated users can apply as vendor" on public.vendors
  for insert with check (auth.uid() = owner_id or public.is_admin());
create policy "Vendor owner or admin can update vendor" on public.vendors
  for update using (owner_id = auth.uid() or public.is_admin());

-- Products
create policy "Public read active products" on public.products
  for select using (
    status = 'active'
    or exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "Approved vendors can insert products" on public.products
  for insert with check (
    exists (
      select 1 from public.vendors v
      where v.id = vendor_id and v.owner_id = auth.uid() and v.status = 'approved'
    ) or public.is_admin()
  );
create policy "Vendor owner or admin can update products" on public.products
  for update using (
    exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "Vendor owner or admin can delete products" on public.products
  for delete using (
    exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );

-- Non-recursive SECURITY DEFINER helpers for Orders <-> Order Items RLS
create or replace function public.is_vendor_of_order(target_order_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.order_items oi
    join public.vendors v on v.id = oi.vendor_id
    where oi.order_id = target_order_id
      and v.owner_id = auth.uid()
  );
$$;

create or replace function public.is_customer_of_order(target_order_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.orders o
    where o.id = target_order_id
      and (
        o.customer_id = auth.uid()
        or lower(o.customer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
  );
$$;

-- Orders & Order Items
create policy "Customers view own orders" on public.orders
  for select using (
    customer_id = auth.uid()
    or lower(customer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    or public.is_vendor_of_order(id)
    or public.is_admin()
  );
create policy "Customers create orders" on public.orders
  for insert with check (customer_id = auth.uid() or customer_id is null);
create policy "Admin updates orders" on public.orders
  for update using (public.is_admin());

create policy "View order items by owner, vendor or admin" on public.order_items
  for select using (
    public.is_customer_of_order(order_id)
    or exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "Insert order items" on public.order_items
  for insert with check (true);
create policy "Vendor updates fulfillment status" on public.order_items
  for update using (
    exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );

-- Payouts
create policy "Vendors view own payouts" on public.payouts
  for select using (
    exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "Vendors request payouts" on public.payouts
  for insert with check (
    exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
  );
create policy "Admin manages payouts" on public.payouts
  for update using (public.is_admin());

-- Reviews
create policy "Public read reviews" on public.reviews for select using (true);
create policy "Authenticated users write reviews" on public.reviews
  for insert with check (auth.uid() = customer_id or customer_id is null);

-- ============================================================================
-- AFTER SIGNING UP YOUR ADMIN ACCOUNT ON https://shodepso.com/auth, RUN THIS:
-- update public.profiles set role = 'admin' where email = 'your-email@gmail.com';
-- ============================================================================
