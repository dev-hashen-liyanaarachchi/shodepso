-- ============================================================================
-- SHODEPSO Multi-Vendor E-Commerce Marketplace — Production Supabase Schema
-- Run this script inside Supabase Dashboard -> SQL Editor
-- ============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES (extends Supabase auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  avatar_url text,
  city text default 'Colombo',
  role text not null default 'customer' check (role in ('customer', 'vendor', 'admin')),
  created_at timestamptz not null default now()
);

-- 2. VENDORS (Multi-Vendor Shops)
create table if not exists public.vendors (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid references public.profiles(id) on delete set null,
  store_name text not null,
  slug text not null unique,
  tagline text,
  description text,
  email text not null,
  phone text,
  city text not null default 'Colombo',
  logo_url text,
  banner_url text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'suspended')),
  verified boolean not null default false,
  commission_rate numeric(5,2) not null default 8.00,
  rating numeric(3,2) not null default 0,
  review_count integer not null default 0,
  followers integer not null default 0,
  response_rate integer not null default 100,
  ship_on_time integer not null default 100,
  created_at timestamptz not null default now()
);

-- 3. CATEGORIES
create table if not exists public.categories (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text not null unique,
  icon text not null default 'Package',
  description text,
  commission_rate numeric(5,2) not null default 8.00,
  featured boolean not null default true,
  sort_order integer not null default 0
);

-- 4. PRODUCTS
create table if not exists public.products (
  id uuid primary key default uuid_generate_v4(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  category_slug text not null references public.categories(slug) on update cascade,
  title text not null,
  slug text not null unique,
  short_description text,
  description text,
  price numeric(12,2) not null check (price >= 0),
  compare_at_price numeric(12,2),
  stock integer not null default 0 check (stock >= 0),
  sold_count integer not null default 0,
  rating numeric(3,2) not null default 0,
  review_count integer not null default 0,
  images text[] not null default '{}',
  badge text,
  is_flash_deal boolean not null default false,
  free_shipping boolean not null default false,
  warranty text,
  sku text unique,
  status text not null default 'pending' check (status in ('active', 'pending', 'rejected')),
  variants jsonb not null default '[]'::jsonb,
  specs jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. ORDERS (Parent customer checkout order)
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
  bank_slip_url text,
  subtotal numeric(12,2) not null,
  shipping_fee numeric(12,2) not null default 0,
  total numeric(12,2) not null,
  created_at timestamptz not null default now()
);

-- 6. ORDER ITEMS (Split per vendor for independent fulfillment & commission tracking)
create table if not exists public.order_items (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references public.orders(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete restrict,
  product_id uuid references public.products(id) on delete set null,
  product_title text not null,
  product_image text,
  variant_label text,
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
  verified_purchase boolean not null default false,
  created_at timestamptz not null default now()
);

-- 9. PLATFORM SETTINGS (CMS)
create table if not exists public.platform_settings (
  id integer primary key default 1 check (id = 1),
  announcement_text text not null default 'Free Shipping for Orders Over Rs. 5,000',
  free_shipping_threshold numeric(12,2) not null default 5000,
  default_commission_rate numeric(5,2) not null default 8.00,
  hero_title_line_1 text not null default 'Shop Smarter',
  hero_title_line_2 text not null default 'Live Better',
  hero_subtitle text not null default 'Discover the best products at unbeatable prices!',
  support_phone text not null default '+94 77 123 4567',
  support_email text not null default 'support@shodepso.com',
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id) values (1) on conflict (id) do nothing;

-- ============================================================================
-- AUTO-CREATE PROFILE ON SUPABASE AUTH SIGNUP
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'customer')
  );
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

-- Helper function to check admin role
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

-- Profiles policies
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id or public.is_admin());

-- Categories & Settings (Public read, Admin write)
create policy "Public read categories" on public.categories for select using (true);
create policy "Admin manage categories" on public.categories for all using (public.is_admin());
create policy "Public read settings" on public.platform_settings for select using (true);
create policy "Admin manage settings" on public.platform_settings for all using (public.is_admin());

-- Vendors policies
create policy "Public read approved vendors" on public.vendors
  for select using (status = 'approved' or owner_id = auth.uid() or public.is_admin());
create policy "Authenticated users can apply as vendor" on public.vendors
  for insert with check (auth.uid() = owner_id);
create policy "Vendor owner or admin can update vendor" on public.vendors
  for update using (owner_id = auth.uid() or public.is_admin());

-- Products policies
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

-- Orders & Order Items policies
create policy "Customers view own orders" on public.orders
  for select using (customer_id = auth.uid() or public.is_admin());
create policy "Customers create orders" on public.orders
  for insert with check (customer_id = auth.uid() or customer_id is null);
create policy "Admin updates orders" on public.orders
  for update using (public.is_admin());

create policy "View order items by owner, vendor or admin" on public.order_items
  for select using (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
    or exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );
create policy "Vendor updates fulfillment status" on public.order_items
  for update using (
    exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );

-- Payouts policies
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

-- Reviews policies
create policy "Public read reviews" on public.reviews for select using (true);
create policy "Authenticated users write reviews" on public.reviews
  for insert with check (auth.uid() = customer_id);

-- ============================================================================
-- STORAGE BUCKETS (Create in Supabase Storage UI or SQL)
-- ============================================================================
-- insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict do nothing;
-- insert into storage.buckets (id, name, public) values ('bank-slips', 'bank-slips', false) on conflict do nothing;
