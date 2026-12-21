-- ============================================================================
-- SHODEPSO Reverse Marketplace ("Buyer Requests") Migration
-- Customers post what they want + budget; Verified Sellers send competing offers!
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Buyer Requests Table
create table if not exists public.buyer_requests (
  id uuid primary key default uuid_generate_v4(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  title text not null,
  description text not null,
  category_slug text not null default 'electronics',
  budget_max numeric(12,2) not null check (budget_max > 0),
  district text not null default 'Colombo',
  reference_image_r2_key text,
  status text not null default 'open' check (status in ('open', 'fulfilled', 'closed')),
  accepted_offer_id uuid,
  offers_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Seller Offers on Buyer Requests
create table if not exists public.buyer_request_offers (
  id uuid primary key default uuid_generate_v4(),
  request_id uuid not null references public.buyer_requests(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  vendor_name text not null,
  vendor_slug text not null,
  vendor_verified boolean not null default false,
  offer_price numeric(12,2) not null check (offer_price > 0),
  delivery_eta text not null default '1–3 Days',
  product_id uuid references public.products(id) on delete set null,
  message text not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, vendor_id)
);

create index if not exists idx_buyer_requests_status_created on public.buyer_requests (status, created_at desc);
create index if not exists idx_buyer_request_offers_req on public.buyer_request_offers (request_id, offer_price asc);

-- 3. Auto-sync offers_count on buyer_requests
create or replace function public.sync_buyer_request_offers_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_req uuid;
begin
  target_req := coalesce(new.request_id, old.request_id);
  update public.buyer_requests
  set offers_count = (
    select count(*) from public.buyer_request_offers where request_id = target_req
  ),
  updated_at = now()
  where id = target_req;
  return coalesce(new, old);
end;
$$;

drop trigger if exists on_buyer_request_offers_change on public.buyer_request_offers;
create trigger on_buyer_request_offers_change
  after insert or delete on public.buyer_request_offers
  for each row execute procedure public.sync_buyer_request_offers_count();

-- 4. Atomic Accept Offer RPC (Customer accepts winning seller offer)
create or replace function public.accept_buyer_request_offer(target_offer_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer record;
  v_req record;
begin
  select * into v_offer from public.buyer_request_offers where id = target_offer_id;
  if not found then
    raise exception 'Offer not found';
  end if;

  select * into v_req from public.buyer_requests where id = v_offer.request_id;
  if v_req.customer_id is distinct from auth.uid() and not public.is_admin() then
    raise exception 'Only the request owner can accept an offer';
  end if;

  update public.buyer_request_offers
  set status = case when id = target_offer_id then 'accepted' else 'declined' end,
      updated_at = now()
  where request_id = v_req.id;

  update public.buyer_requests
  set status = 'fulfilled',
      accepted_offer_id = target_offer_id,
      updated_at = now()
  where id = v_req.id;

  return true;
end;
$$;

-- 5. Row Level Security (RLS)
alter table public.buyer_requests enable row level security;
alter table public.buyer_request_offers enable row level security;

drop policy if exists "Anyone can view buyer requests" on public.buyer_requests;
create policy "Anyone can view buyer requests" on public.buyer_requests
  for select using (true);

drop policy if exists "Signed-in users create buyer requests" on public.buyer_requests;
create policy "Signed-in users create buyer requests" on public.buyer_requests
  for insert with check (auth.uid() = customer_id);

drop policy if exists "Owners or admins update buyer requests" on public.buyer_requests;
create policy "Owners or admins update buyer requests" on public.buyer_requests
  for update using (auth.uid() = customer_id or public.is_admin());

drop policy if exists "Owners or admins delete buyer requests" on public.buyer_requests;
create policy "Owners or admins delete buyer requests" on public.buyer_requests
  for delete using (auth.uid() = customer_id or public.is_admin());

drop policy if exists "Anyone can view seller offers" on public.buyer_request_offers;
create policy "Anyone can view seller offers" on public.buyer_request_offers
  for select using (true);

drop policy if exists "Approved vendors submit offers" on public.buyer_request_offers;
create policy "Approved vendors submit offers" on public.buyer_request_offers
  for insert with check (
    exists (
      select 1 from public.vendors v
      where v.id = vendor_id
        and v.owner_id = auth.uid()
        and v.status = 'approved'
    )
  );

drop policy if exists "Vendors update own offers" on public.buyer_request_offers;
create policy "Vendors update own offers" on public.buyer_request_offers
  for update using (
    exists (
      select 1 from public.vendors v
      where v.id = vendor_id and v.owner_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists "Vendors or admins delete offers" on public.buyer_request_offers;
create policy "Vendors or admins delete offers" on public.buyer_request_offers
  for delete using (
    exists (
      select 1 from public.vendors v
      where v.id = vendor_id and v.owner_id = auth.uid()
    )
    or public.is_admin()
  );

-- Enable Realtime on buyer_requests & buyer_request_offers
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'buyer_requests'
  ) then
    alter publication supabase_realtime add table public.buyer_requests;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'buyer_request_offers'
  ) then
    alter publication supabase_realtime add table public.buyer_request_offers;
  end if;
end $$;
