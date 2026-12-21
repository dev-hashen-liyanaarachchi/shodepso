-- ============================================================================
-- SHODEPSO 100% Live DB Inventory & Return Stock Inspection Migration
-- 1) Auto-deduct products.stock & increment sold_count on every order_items INSERT
-- 2) Restore stock & adjust sold_count on pre-delivery cancellations
-- 3) Good Stock vs Bad/Damaged Stock inspection RPC for Seller & Admin returns
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Track quarantined damaged_stock separately from live sellable stock
alter table public.products
  add column if not exists damaged_stock integer not null default 0;

-- 2. Track Good/Bad stock inspection on return_requests
alter table public.return_requests
  add column if not exists quantity integer not null default 1,
  add column if not exists stock_condition text not null default 'pending'
    check (stock_condition in ('pending', 'good', 'bad')),
  add column if not exists restocked boolean not null default false,
  add column if not exists inspected_at timestamptz,
  add column if not exists inspection_notes text default '';

-- Backfill quantity from order_items for existing return_requests
update public.return_requests rr
set quantity = oi.quantity
from public.order_items oi
where rr.order_item_id = oi.id
  and rr.quantity = 1
  and oi.quantity > 1;

-- 3. ATOMIC STOCK DEDUCTION TRIGGER ON ORDER PURCHASE
-- Whenever a customer places an order, deduct live stock & increment sold_count immediately
create or replace function public.deduct_stock_on_order_item_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stock integer;
  v_title text;
begin
  if new.product_id is null or new.status = 'cancelled' then
    return new;
  end if;

  select stock, title into v_stock, v_title
  from public.products
  where id = new.product_id
  for update;

  if not found then
    return new;
  end if;

  if v_stock < new.quantity then
    raise exception 'Insufficient stock for "%": only % left in stock.', coalesce(v_title, new.product_title), v_stock;
  end if;

  update public.products
  set stock = stock - new.quantity,
      sold_count = sold_count + new.quantity,
      updated_at = now()
  where id = new.product_id;

  return new;
end;
$$;

drop trigger if exists on_order_item_inserted_deduct_stock on public.order_items;
create trigger on_order_item_inserted_deduct_stock
  before insert on public.order_items
  for each row execute procedure public.deduct_stock_on_order_item_insert();

-- 4. Keep sold_count accurate when Customer or Seller/Admin cancels before delivery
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
    set stock = stock + v_item.quantity,
        sold_count = greatest(0, sold_count - v_item.quantity),
        updated_at = now()
    where id = v_item.product_id;
  end if;

  insert into public.return_requests (
    order_id, order_item_id, order_number, customer_id, vendor_id,
    product_title, product_image, amount, quantity, request_type, reason, status,
    actor_role, actor_name, stock_condition, restocked
  )
  values (
    v_order.id, v_item.id, v_order.order_number, coalesce(v_order.customer_id, auth.uid()), v_item.vendor_id,
    v_item.product_title, coalesce(v_item.product_image, ''),
    v_item.unit_price * v_item.quantity, v_item.quantity, 'cancellation',
    v_clean_reason, 'approved',
    'customer', v_actor_name, 'good', true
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
    'Customer cancelled "' || v_item.product_title || '" (Qty ' || v_item.quantity || ') before confirmation — stock restored',
    v_clean_reason,
    jsonb_build_object('previous_status', v_item.status, 'qty', v_item.quantity, 'amount', v_item.unit_price * v_item.quantity)
  );

  return true;
end;
$$;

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
    set stock = stock + v_item.quantity,
        sold_count = greatest(0, sold_count - v_item.quantity),
        updated_at = now()
    where id = v_item.product_id;
  end if;

  if v_order.customer_id is not null then
    insert into public.return_requests (
      order_id, order_item_id, order_number, customer_id, vendor_id,
      product_title, product_image, amount, quantity, request_type, reason, status,
      actor_role, actor_name, stock_condition, restocked
    )
    values (
      v_order.id, v_item.id, v_order.order_number, v_order.customer_id, v_item.vendor_id,
      v_item.product_title, coalesce(v_item.product_image, ''),
      v_item.unit_price * v_item.quantity, v_item.quantity, 'cancellation',
      v_clean_reason, 'approved',
      v_actor_role, v_actor_name, 'good', true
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
      then 'Admin force-cancelled "' || v_item.product_title || '" (was ' || upper(v_item.status) || ') — stock restored'
      else 'Seller (' || coalesce(v_vendor_name, 'Store') || ') cancelled "' || v_item.product_title || '" (was ' || upper(v_item.status) || ') — stock restored'
    end,
    v_clean_reason,
    jsonb_build_object('previous_status', v_item.status, 'qty', v_item.quantity, 'amount', v_item.unit_price * v_item.quantity)
  );

  return true;
end;
$$;

-- 5. RETURN STOCK INSPECTION RPC (Good Stock -> Restock Live | Bad Stock -> Damaged Quarantine)
create or replace function public.inspect_returned_stock(
  target_return_id uuid,
  condition text,
  notes text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ret record;
  v_item record;
  v_is_vendor boolean;
  v_is_admin boolean;
  v_vendor_name text;
  v_actor_name text;
  v_actor_email text;
  v_actor_role text;
  v_qty integer;
  v_new_stock integer;
  v_new_damaged integer;
begin
  if condition not in ('good', 'bad') then
    raise exception 'Stock condition must be good or bad';
  end if;

  select * into v_ret from public.return_requests where id = target_return_id for update;
  if not found then
    raise exception 'Return request not found';
  end if;

  if v_ret.request_type <> 'return' then
    raise exception 'Only delivered return requests require Good/Bad stock inspection';
  end if;

  if v_ret.status not in ('approved', 'refunded') then
    raise exception 'Approve or refund the return before inspecting stock condition';
  end if;

  if coalesce(v_ret.stock_condition, 'pending') <> 'pending' then
    raise exception 'This return has already been inspected as % stock', upper(v_ret.stock_condition);
  end if;

  v_is_admin := public.is_admin();
  select exists (
    select 1 from public.vendors v
    where v.id = v_ret.vendor_id and v.owner_id = auth.uid()
  ) into v_is_vendor;

  if not v_is_vendor and not v_is_admin then
    raise exception 'Not authorized to inspect stock for this store';
  end if;

  select * into v_item from public.order_items where id = v_ret.order_item_id;
  v_qty := coalesce(v_item.quantity, v_ret.quantity, 1);

  select store_name into v_vendor_name from public.vendors where id = v_ret.vendor_id;
  select coalesce(full_name, 'User'), coalesce(email, '')
    into v_actor_name, v_actor_email
  from public.profiles where id = auth.uid();

  v_actor_role := case when v_is_admin then 'admin' else 'vendor' end;
  v_actor_name := case when v_is_admin then coalesce(v_actor_name, 'Super Admin') else coalesce(v_vendor_name, v_actor_name, 'Seller Store') end;

  if v_item.product_id is not null then
    if condition = 'good' then
      -- GOOD STOCK: Add back to live sellable stock!
      update public.products
      set stock = stock + v_qty,
          sold_count = greatest(0, sold_count - v_qty),
          updated_at = now()
      where id = v_item.product_id
      returning stock, damaged_stock into v_new_stock, v_new_damaged;
    else
      -- BAD / DAMAGED STOCK: NEVER add back to live stock! Record in damaged_stock quarantine!
      update public.products
      set damaged_stock = damaged_stock + v_qty,
          sold_count = greatest(0, sold_count - v_qty),
          updated_at = now()
      where id = v_item.product_id
      returning stock, damaged_stock into v_new_stock, v_new_damaged;
    end if;
  end if;

  update public.return_requests
  set stock_condition = condition,
      restocked = (condition = 'good'),
      inspected_at = now(),
      inspection_notes = coalesce(nullif(trim(notes), ''), case when condition = 'good' then 'Passed quality check — restocked to live inventory' else 'Failed quality check — quarantined as bad/damaged stock' end),
      updated_at = now()
  where id = target_return_id;

  insert into public.audit_logs (
    action, actor_id, actor_name, actor_email, actor_role,
    entity_type, entity_id, order_number, vendor_id, vendor_name,
    summary, reason, metadata
  )
  values (
    case when condition = 'good' then 'return_restocked_good' else 'return_quarantined_bad' end,
    auth.uid(),
    v_actor_name,
    coalesce(v_actor_email, ''),
    v_actor_role,
    'return_request',
    target_return_id::text,
    v_ret.order_number,
    v_ret.vendor_id,
    coalesce(v_vendor_name, 'Store'),
    case when condition = 'good'
      then 'Inspected return "' || v_ret.product_title || '" (+' || v_qty || ') as GOOD STOCK — added back to live inventory'
      else 'Inspected return "' || v_ret.product_title || '" (' || v_qty || ' unit) as BAD/DAMAGED STOCK — NOT restocked'
    end,
    coalesce(trim(notes), ''),
    jsonb_build_object('product_id', v_item.product_id, 'qty', v_qty, 'condition', condition, 'new_live_stock', v_new_stock, 'new_damaged_stock', v_new_damaged)
  );

  return jsonb_build_object(
    'ok', true,
    'product_id', v_item.product_id,
    'quantity', v_qty,
    'condition', condition,
    'new_stock', v_new_stock,
    'new_damaged_stock', v_new_damaged
  );
end;
$$;
