-- ============================================================================
-- SHODEPSO Upgrade Migration:
-- 1) 7-Day Post-Delivery Return Window (DB + RLS enforced)
-- 2) Pending-Only Customer Cancel + Seller Emergency Cancel RPC
-- 3) Live Customer <-> Seller Chat & Customer <-> Admin Complaints System
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Track exact delivery timestamp on order_items
alter table public.order_items
  add column if not exists delivered_at timestamptz;

-- Backfill existing delivered items
update public.order_items
set delivered_at = coalesce(delivered_at, updated_at, now())
where status = 'delivered' and delivered_at is null;

-- Automatically stamp delivered_at whenever status changes to 'delivered'
create or replace function public.stamp_order_item_delivered_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'delivered' and (old.status is distinct from 'delivered' or new.delivered_at is null) then
    new.delivered_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists on_order_item_delivered on public.order_items;
create trigger on_order_item_delivered
  before update on public.order_items
  for each row execute procedure public.stamp_order_item_delivered_at();

-- 2. Strict 7-Day Return Window Enforcement Function (Used in RLS!)
create or replace function public.can_request_return(target_order_item_id uuid)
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
    where oi.id = target_order_item_id
      and oi.status = 'delivered'
      and coalesce(oi.delivered_at, oi.updated_at) >= now() - interval '7 days'
      and (
        o.customer_id = auth.uid()
        or lower(o.customer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      )
  );
$$;

drop policy if exists "Customers create return requests" on public.return_requests;
create policy "Customers create return requests" on public.return_requests
  for insert with check (
    auth.uid() = customer_id
    and request_type = 'return'
    and public.can_request_return(order_item_id)
  );

-- 3. Customer Cancellation RPC — STRICTLY BEFORE SELLER CONFIRMS (status = 'pending' ONLY!)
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

  if v_item.status <> 'pending' then
    raise exception 'Order has already been confirmed by the seller. Please message the store to request an emergency cancellation.';
  end if;

  update public.order_items
  set status = 'cancelled', updated_at = now()
  where id = target_item_id;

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
    v_order.id, v_item.id, v_order.order_number, coalesce(v_order.customer_id, auth.uid()), v_item.vendor_id,
    v_item.product_title, coalesce(v_item.product_image, ''),
    v_item.unit_price * v_item.quantity, 'cancellation',
    coalesce(nullif(trim(cancel_reason), ''), 'Cancelled by customer before confirmation'), 'approved'
  )
  on conflict (order_item_id, request_type) do nothing;

  return true;
end;
$$;

-- 4. Seller / Admin Emergency Cancellation RPC (After confirmation upon customer request)
create or replace function public.seller_cancel_order_item(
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
  v_is_vendor boolean;
begin
  select * into v_item from public.order_items where id = target_item_id;
  if not found then
    raise exception 'Order item not found';
  end if;

  select exists (
    select 1 from public.vendors v
    where v.id = v_item.vendor_id and v.owner_id = auth.uid()
  ) into v_is_vendor;

  if not v_is_vendor and not public.is_admin() then
    raise exception 'Not authorized to cancel this order item';
  end if;

  if v_item.status in ('delivered', 'cancelled') then
    raise exception 'Delivered or already cancelled items cannot be cancelled';
  end if;

  select * into v_order from public.orders where id = v_item.order_id;

  update public.order_items
  set status = 'cancelled', updated_at = now()
  where id = target_item_id;

  if v_item.product_id is not null then
    update public.products
    set stock = stock + v_item.quantity
    where id = v_item.product_id;
  end if;

  if v_order.customer_id is not null then
    insert into public.return_requests (
      order_id, order_item_id, order_number, customer_id, vendor_id,
      product_title, product_image, amount, request_type, reason, status
    )
    values (
      v_order.id, v_item.id, v_order.order_number, v_order.customer_id, v_item.vendor_id,
      v_item.product_title, coalesce(v_item.product_image, ''),
      v_item.unit_price * v_item.quantity, 'cancellation',
      coalesce(nullif(trim(cancel_reason), ''), 'Cancelled by seller upon customer request'), 'approved'
    )
    on conflict (order_item_id, request_type) do nothing;
  end if;

  return true;
end;
$$;

-- ============================================================================
-- 5. LIVE CHAT & ADMIN COMPLAINTS SYSTEM
-- ============================================================================
create table if not exists public.conversations (
  id uuid primary key default uuid_generate_v4(),
  conversation_type text not null check (conversation_type in ('vendor_chat', 'admin_complaint')),
  customer_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  customer_email text not null,
  vendor_id uuid references public.vendors(id) on delete cascade,
  vendor_name text,
  subject text not null default 'General Inquiry',
  order_number text,
  status text not null default 'open' check (status in ('open', 'resolved', 'closed')),
  last_message text default '',
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default uuid_generate_v4(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'vendor', 'admin')),
  sender_name text not null,
  body text not null,
  created_at timestamptz not null default now()
);

-- Keep conversation.last_message & last_message_at synced automatically
create or replace function public.sync_conversation_last_message()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.conversations
  set last_message = left(new.body, 160),
      last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists on_message_inserted on public.messages;
create trigger on_message_inserted
  after insert on public.messages
  for each row execute procedure public.sync_conversation_last_message();

-- Non-recursive RLS helper for conversations
create or replace function public.can_access_conversation(target_conv_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.conversations c
    where c.id = target_conv_id
      and (
        c.customer_id = auth.uid()
        or public.is_admin()
        or (
          c.vendor_id is not null
          and exists (
            select 1 from public.vendors v
            where v.id = c.vendor_id and v.owner_id = auth.uid()
          )
        )
      )
  );
$$;

alter table public.conversations enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Access own conversations" on public.conversations;
create policy "Access own conversations" on public.conversations
  for select using (
    customer_id = auth.uid()
    or public.is_admin()
    or (
      vendor_id is not null
      and exists (select 1 from public.vendors v where v.id = vendor_id and v.owner_id = auth.uid())
    )
  );

drop policy if exists "Customers create conversations" on public.conversations;
create policy "Customers create conversations" on public.conversations
  for insert with check (customer_id = auth.uid() or public.is_admin());

drop policy if exists "Update conversation status" on public.conversations;
create policy "Update conversation status" on public.conversations
  for update using (public.can_access_conversation(id));

drop policy if exists "Read conversation messages" on public.messages;
create policy "Read conversation messages" on public.messages
  for select using (public.can_access_conversation(conversation_id));

drop policy if exists "Send conversation messages" on public.messages;
create policy "Send conversation messages" on public.messages
  for insert with check (
    sender_id = auth.uid()
    and public.can_access_conversation(conversation_id)
  );

-- Enable Realtime streaming for instant live chat messages!
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'conversations'
  ) then
    alter publication supabase_realtime add table public.conversations;
  end if;
end $$;
