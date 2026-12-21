-- ============================================================================
-- SHODEPSO 100% Live DB Account Features Migration
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Add Default Delivery Address column to profiles
alter table public.profiles
  add column if not exists default_address jsonb default '{}'::jsonb;

-- 2. LIVE CART ITEMS (Replaces localStorage cart 100%!)
create table if not exists public.cart_items (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  variant_label text not null default 'Standard',
  quantity integer not null default 1 check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_id, variant_label)
);

-- 3. LIVE WISHLISTS (Replaces localStorage wishlist 100%!)
create table if not exists public.wishlists (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

-- 4. LIVE FOLLOWED STORES (Replaces localStorage follows 100%!)
create table if not exists public.followed_stores (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, vendor_id)
);

-- Auto-sync vendors.followers count whenever a user follows/unfollows
create or replace function public.sync_vendor_followers_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_vendor uuid;
begin
  target_vendor := coalesce(new.vendor_id, old.vendor_id);
  update public.vendors
  set followers = (
    select count(*) from public.followed_stores where vendor_id = target_vendor
  )
  where id = target_vendor;
  return coalesce(new, old);
end;
$$;

drop trigger if exists on_followed_stores_change on public.followed_stores;
create trigger on_followed_stores_change
  after insert or delete on public.followed_stores
  for each row execute procedure public.sync_vendor_followers_count();

-- 5. RETURNS & CANCELLATIONS
create table if not exists public.return_requests (
  id uuid primary key default uuid_generate_v4(),
  order_id uuid not null references public.orders(id) on delete cascade,
  order_item_id uuid not null references public.order_items(id) on delete cascade,
  order_number text not null,
  customer_id uuid not null references auth.users(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  product_title text not null,
  product_image text default '',
  amount numeric(12,2) not null default 0,
  request_type text not null check (request_type in ('return', 'cancellation')),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'refunded', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_item_id, request_type)
);

-- 6. VERIFIED-PURCHASE-ONLY REVIEWS (DB-Level Enforcement + Auto Rating Sync)
create unique index if not exists reviews_unique_customer_product_idx
  on public.reviews (product_id, customer_id)
  where customer_id is not null;

create or replace function public.has_purchased_product(target_product_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where oi.product_id = target_product_id
      and oi.status <> 'cancelled'
      and (
        o.customer_id = auth.uid()
        or lower(o.customer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
  );
$$;

create or replace function public.recalc_product_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_product uuid;
  avg_rating numeric(3,2);
  cnt integer;
begin
  target_product := coalesce(new.product_id, old.product_id);
  select coalesce(round(avg(rating)::numeric, 2), 5.00), count(*)
  into avg_rating, cnt
  from public.reviews
  where product_id = target_product;

  update public.products
  set rating = avg_rating,
      review_count = cnt
  where id = target_product;

  return coalesce(new, old);
end;
$$;

drop trigger if exists on_reviews_change on public.reviews;
create trigger on_reviews_change
  after insert or update or delete on public.reviews
  for each row execute procedure public.recalc_product_rating();

-- 7. SAFE CUSTOMER CANCELLATION RPC (Cancels pending/confirmed item + logs cancellation)
create or replace function public.cancel_customer_order_item(
  target_item_id uuid,
  cancel_reason text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
  v_order record;
begin
  select * into v_item from public.order_items where id = target_item_id;
  if not found then
    raise exception 'Order item not found';
  end if;

  select * into v_order from public.orders where id = v_item.order_id;
  if v_order.customer_id is distinct from auth.uid()
     and lower(v_order.customer_email) <> lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'Not authorized to cancel this order item';
  end if;

  if v_item.status not in ('pending', 'confirmed') then
    raise exception 'Only pending or confirmed items can be cancelled';
  end if;

  update public.order_items
  set status = 'cancelled', updated_at = now()
  where id = target_item_id;

  -- Restore stock
  if v_item.product_id is not null then
    update public.products
    set stock = stock + v_item.quantity
    where id = v_item.product_id;
  end if;

  insert into public.return_requests (
    order_id, order_item_id, order_number, customer_id, vendor_id,
    product_title, product_image, amount, request_type, reason, status
  )
  values (
    v_order.id, v_item.id, v_order.order_number, auth.uid(), v_item.vendor_id,
    v_item.product_title, coalesce(v_item.product_image, ''),
    v_item.unit_price * v_item.quantity, 'cancellation',
    coalesce(nullif(trim(cancel_reason), ''), 'Cancelled by customer'), 'approved'
  )
  on conflict (order_item_id, request_type) do nothing;

  return true;
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES FOR NEW & UPDATED TABLES
-- ============================================================================
alter table public.cart_items enable row level security;
alter table public.wishlists enable row level security;
alter table public.followed_stores enable row level security;
alter table public.return_requests enable row level security;

-- Cart Items (Signed-in user manages only own cart)
drop policy if exists "Users manage own cart" on public.cart_items;
create policy "Users manage own cart" on public.cart_items
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Wishlists (Signed-in user manages only own wishlist)
drop policy if exists "Users manage own wishlist" on public.wishlists;
create policy "Users manage own wishlist" on public.wishlists
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Followed Stores (Signed-in user manages only own follows)
drop policy if exists "Users manage own followed stores" on public.followed_stores;
create policy "Users manage own followed stores" on public.followed_stores
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Return Requests
drop policy if exists "View own, vendor, or admin return requests" on public.return_requests;
create policy "View own, vendor, or admin return requests" on public.return_requests
  for select using (
    auth.uid() = customer_id
    or exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    or public.is_admin()
  );

drop policy if exists "Customers create return requests" on public.return_requests;
create policy "Customers create return requests" on public.return_requests
  for insert with check (auth.uid() = customer_id);

drop policy if exists "Admin or vendor updates return requests" on public.return_requests;
create policy "Admin or vendor updates return requests" on public.return_requests
  for update using (
    public.is_admin()
    or exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
  );

-- Enforce strict Sign-In required on Orders creation
drop policy if exists "Customers create orders" on public.orders;
create policy "Customers create orders" on public.orders
  for insert with check (auth.uid() = customer_id);

-- Enforce strict Verified-Purchase-Only on Reviews creation + own delete
drop policy if exists "Authenticated users write reviews" on public.reviews;
create policy "Verified buyers write reviews" on public.reviews
  for insert with check (
    auth.uid() = customer_id
    and public.has_purchased_product(product_id)
  );

drop policy if exists "Users delete own reviews or admin" on public.reviews;
create policy "Users delete own reviews or admin" on public.reviews
  for delete using (auth.uid() = customer_id or public.is_admin());
