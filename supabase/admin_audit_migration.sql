-- ============================================================================
-- SHODEPSO Governance & Audit Migration:
-- 1) Permanent Audit Logs Table (Who Cancelled / Who Approved / Admin Actions)
-- 2) Cancelled-By Attribution on order_items & return_requests
-- 3) Admin Force-Cancel Support (even after seller confirms/packs/ships)
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Track who cancelled on order_items & return_requests
alter table public.order_items
  add column if not exists cancelled_by_role text,
  add column if not exists cancelled_by_name text;

alter table public.return_requests
  add column if not exists actor_role text,
  add column if not exists actor_name text;

-- 2. Permanent Audit Logs Table
create table if not exists public.audit_logs (
  id uuid primary key default uuid_generate_v4(),
  action text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  actor_email text not null default '',
  actor_role text not null check (actor_role in ('customer', 'vendor', 'admin', 'system')),
  entity_type text not null,
  entity_id text not null,
  order_number text,
  vendor_id uuid references public.vendors(id) on delete set null,
  vendor_name text,
  summary text not null,
  reason text default '',
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_order_number on public.audit_logs (order_number);

alter table public.audit_logs enable row level security;

-- Only Super Admins can view full platform audit logs
drop policy if exists "Admins read all audit logs" on public.audit_logs;
create policy "Admins read all audit logs" on public.audit_logs
  for select using (public.is_admin());

-- Signed-in actors can insert their own audit records (or via SECURITY DEFINER RPCs)
drop policy if exists "Authenticated insert own audit logs" on public.audit_logs;
create policy "Authenticated insert own audit logs" on public.audit_logs
  for insert with check (auth.uid() = actor_id or public.is_admin());

-- 3. Upgrade Customer Cancel RPC — Pending Only + Auto Audit Log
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
  v_vendor_name text;
  v_actor_name text;
  v_actor_email text;
  v_clean_reason text;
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

  select store_name into v_vendor_name from public.vendors where id = v_item.vendor_id;
  select coalesce(full_name, v_order.customer_name, 'Customer'),
         coalesce(email, v_order.customer_email, '')
    into v_actor_name, v_actor_email
  from public.profiles where id = auth.uid();

  v_actor_name := coalesce(v_actor_name, v_order.customer_name, 'Customer');
  v_actor_email := coalesce(v_actor_email, v_order.customer_email, '');
  v_clean_reason := coalesce(nullif(trim(cancel_reason), ''), 'Cancelled by customer before confirmation');

  update public.order_items
  set status = 'cancelled',
      cancelled_by_role = 'customer',
      cancelled_by_name = v_actor_name,
      updated_at = now()
  where id = target_item_id;

  if v_item.product_id is not null then
    update public.products
    set stock = stock + v_item.quantity
    where id = v_item.product_id;
  end if;

  insert into public.return_requests (
    order_id, order_item_id, order_number, customer_id, vendor_id,
    product_title, product_image, amount, request_type, reason, status,
    actor_role, actor_name
  )
  values (
    v_order.id, v_item.id, v_order.order_number, coalesce(v_order.customer_id, auth.uid()), v_item.vendor_id,
    v_item.product_title, coalesce(v_item.product_image, ''),
    v_item.unit_price * v_item.quantity, 'cancellation',
    v_clean_reason, 'approved',
    'customer', v_actor_name
  )
  on conflict (order_item_id, request_type) do nothing;

  insert into public.audit_logs (
    action, actor_id, actor_name, actor_email, actor_role,
    entity_type, entity_id, order_number, vendor_id, vendor_name,
    summary, reason, metadata
  )
  values (
    'order_cancelled_by_customer',
    auth.uid(),
    v_actor_name,
    v_actor_email,
    'customer',
    'order_item',
    v_item.id::text,
    v_order.order_number,
    v_item.vendor_id,
    coalesce(v_vendor_name, 'Store'),
    'Customer cancelled "' || v_item.product_title || '" (Qty ' || v_item.quantity || ') before confirmation',
    v_clean_reason,
    jsonb_build_object('previous_status', v_item.status, 'amount', v_item.unit_price * v_item.quantity)
  );

  return true;
end;
$$;

-- 4. Upgrade Seller / Admin Cancel RPC — Distinguishes Admin Override vs Seller + Auto Audit Log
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
  v_is_admin boolean;
  v_vendor_name text;
  v_actor_name text;
  v_actor_email text;
  v_actor_role text;
  v_action text;
  v_clean_reason text;
begin
  select * into v_item from public.order_items where id = target_item_id;
  if not found then
    raise exception 'Order item not found';
  end if;

  v_is_admin := public.is_admin();

  select exists (
    select 1 from public.vendors v
    where v.id = v_item.vendor_id and v.owner_id = auth.uid()
  ) into v_is_vendor;

  if not v_is_vendor and not v_is_admin then
    raise exception 'Not authorized to cancel this order item';
  end if;

  if v_item.status in ('delivered', 'cancelled') then
    raise exception 'Delivered or already cancelled items cannot be cancelled';
  end if;

  select * into v_order from public.orders where id = v_item.order_id;
  select store_name into v_vendor_name from public.vendors where id = v_item.vendor_id;

  select coalesce(full_name, 'User'), coalesce(email, '')
    into v_actor_name, v_actor_email
  from public.profiles where id = auth.uid();

  if v_is_admin then
    v_actor_role := 'admin';
    v_action := 'order_cancelled_by_admin';
    v_actor_name := coalesce(v_actor_name, 'Super Admin');
    v_clean_reason := coalesce(nullif(trim(cancel_reason), ''), 'Force-cancelled by SHODEPSO Admin');
  else
    v_actor_role := 'vendor';
    v_action := 'order_cancelled_by_seller';
    v_actor_name := coalesce(v_vendor_name, v_actor_name, 'Seller Store');
    v_clean_reason := coalesce(nullif(trim(cancel_reason), ''), 'Cancelled by seller upon customer request');
  end if;

  update public.order_items
  set status = 'cancelled',
      cancelled_by_role = v_actor_role,
      cancelled_by_name = v_actor_name,
      updated_at = now()
  where id = target_item_id;

  if v_item.product_id is not null then
    update public.products
    set stock = stock + v_item.quantity
    where id = v_item.product_id;
  end if;

  if v_order.customer_id is not null then
    insert into public.return_requests (
      order_id, order_item_id, order_number, customer_id, vendor_id,
      product_title, product_image, amount, request_type, reason, status,
      actor_role, actor_name
    )
    values (
      v_order.id, v_item.id, v_order.order_number, v_order.customer_id, v_item.vendor_id,
      v_item.product_title, coalesce(v_item.product_image, ''),
      v_item.unit_price * v_item.quantity, 'cancellation',
      v_clean_reason, 'approved',
      v_actor_role, v_actor_name
    )
    on conflict (order_item_id, request_type) do nothing;
  end if;

  insert into public.audit_logs (
    action, actor_id, actor_name, actor_email, actor_role,
    entity_type, entity_id, order_number, vendor_id, vendor_name,
    summary, reason, metadata
  )
  values (
    v_action,
    auth.uid(),
    v_actor_name,
    coalesce(v_actor_email, ''),
    v_actor_role,
    'order_item',
    v_item.id::text,
    v_order.order_number,
    v_item.vendor_id,
    coalesce(v_vendor_name, 'Store'),
    case when v_is_admin
      then 'Admin force-cancelled "' || v_item.product_title || '" (was ' || upper(v_item.status) || ') from ' || coalesce(v_vendor_name, 'Store')
      else 'Seller (' || coalesce(v_vendor_name, 'Store') || ') cancelled "' || v_item.product_title || '" (was ' || upper(v_item.status) || ')'
    end,
    v_clean_reason,
    jsonb_build_object('previous_status', v_item.status, 'amount', v_item.unit_price * v_item.quantity, 'customer_name', v_order.customer_name)
  );

  return true;
end;
$$;
