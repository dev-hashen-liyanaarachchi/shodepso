-- ============================================================================
-- SHODEPSO Enterprise Payments, 7-Day Escrow, Commission & Financial Ledger
-- 100% Live Supabase PostgreSQL Migration (Daraz / Amazon Standard)
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. EXTEND ORDERS FOR PAYMENT VERIFICATION, COD COLLECTION & BANK SLIP REJECTION
alter table public.orders
  drop constraint if exists orders_payment_status_check;

alter table public.orders
  add constraint orders_payment_status_check
  check (payment_status in ('pending', 'awaiting_verification', 'paid', 'rejected', 'refunded'));

alter table public.orders
  add column if not exists payment_verified_at timestamptz,
  add column if not exists payment_verified_by uuid references public.profiles(id) on delete set null,
  add column if not exists payment_reference text default '',
  add column if not exists payment_rejection_reason text default '',
  add column if not exists cod_collected_amount numeric(12,2);

-- Backfill payment_verified_at for already paid orders
update public.orders
set payment_verified_at = created_at
where payment_status = 'paid' and payment_verified_at is null;

-- 2. EXTEND ORDER_ITEMS FOR 7-DAY ESCROW & RETURN COMMISSION RETENTION
alter table public.order_items
  add column if not exists delivered_at timestamptz,
  add column if not exists escrow_status text not null default 'pending_payment',
  add column if not exists escrow_release_at timestamptz,
  add column if not exists return_commission_rate numeric(5,2) not null default 0,
  add column if not exists return_commission_amount numeric(12,2) not null default 0,
  add column if not exists refunded_amount numeric(12,2) not null default 0,
  add column if not exists refunded_at timestamptz;

alter table public.order_items
  drop constraint if exists order_items_escrow_status_check;

alter table public.order_items
  add constraint order_items_escrow_status_check
  check (escrow_status in ('pending_payment', 'in_escrow', 'released', 'refunded', 'cancelled'));

-- 3. EXTEND RETURN_REQUESTS FOR ADMIN-ONLY REFUND & 5% COMMISSION RETENTION
alter table public.return_requests
  add column if not exists refund_reference text default '',
  add column if not exists refunded_at timestamptz,
  add column if not exists refunded_by uuid references public.profiles(id) on delete set null,
  add column if not exists return_commission_rate numeric(5,2) not null default 0,
  add column if not exists return_commission_amount numeric(12,2) not null default 0;

-- 4. EXTEND PLATFORM_SETTINGS FOR CONFIGURABLE ESCROW DAYS & RETURN COMMISSION SHARE
alter table public.platform_settings
  add column if not exists escrow_hold_days integer not null default 7,
  add column if not exists return_commission_share numeric(5,2) not null default 50.00;

-- Backfill escrow_release_at and escrow_status for existing order_items
update public.order_items oi
set delivered_at = coalesce(oi.delivered_at, oi.updated_at),
    escrow_release_at = coalesce(oi.delivered_at, oi.updated_at) + interval '7 days',
    escrow_status = case
      when oi.status = 'cancelled' then 'cancelled'
      when exists (
        select 1 from public.return_requests rr
        where rr.order_item_id = oi.id and rr.request_type = 'return' and rr.status = 'refunded'
      ) then 'refunded'
      when o.payment_status = 'paid' and coalesce(oi.delivered_at, oi.updated_at) + interval '7 days' <= now() then 'released'
      when o.payment_status = 'paid' then 'in_escrow'
      else 'pending_payment'
    end
from public.orders o
where oi.order_id = o.id and oi.status = 'delivered';

-- Backfill return commission on already refunded return_requests (50% of normal commission)
update public.order_items oi
set escrow_status = 'refunded',
    return_commission_rate = round(oi.commission_rate * 0.5, 2),
    return_commission_amount = round((oi.unit_price * oi.quantity) * (oi.commission_rate * 0.5) / 100.0, 2),
    refunded_amount = oi.unit_price * oi.quantity,
    refunded_at = coalesce(oi.refunded_at, rr.created_at)
from public.return_requests rr
where rr.order_item_id = oi.id
  and rr.request_type = 'return'
  and rr.status = 'refunded'
  and oi.refunded_amount = 0;

update public.return_requests rr
set return_commission_rate = oi.return_commission_rate,
    return_commission_amount = oi.return_commission_amount,
    refunded_at = coalesce(rr.refunded_at, oi.refunded_at)
from public.order_items oi
where rr.order_item_id = oi.id
  and rr.request_type = 'return'
  and rr.status = 'refunded'
  and rr.return_commission_amount = 0;

-- 5. IMMUTABLE FINANCIAL LEDGER TABLE (100% Live DB Accounting Trail)
create table if not exists public.financial_ledger (
  id uuid primary key default uuid_generate_v4(),
  entry_type text not null check (entry_type in (
    'payment_verified',
    'cod_collected',
    'bank_slip_rejected',
    'return_refund',
    'payout_requested',
    'payout_paid'
  )),
  order_id uuid references public.orders(id) on delete set null,
  order_item_id uuid references public.order_items(id) on delete set null,
  order_number text,
  vendor_id uuid references public.vendors(id) on delete set null,
  vendor_name text,
  product_id uuid references public.products(id) on delete set null,
  product_title text,
  payment_method text,
  gross_amount numeric(12,2) not null default 0,
  commission_amount numeric(12,2) not null default 0,
  return_commission_amount numeric(12,2) not null default 0,
  seller_net_amount numeric(12,2) not null default 0,
  reference_no text default '',
  notes text default '',
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text default 'System',
  created_at timestamptz not null default now()
);

create index if not exists idx_financial_ledger_created_at on public.financial_ledger(created_at desc);
create index if not exists idx_financial_ledger_vendor_id on public.financial_ledger(vendor_id);
create index if not exists idx_financial_ledger_entry_type on public.financial_ledger(entry_type);

alter table public.financial_ledger enable row level security;

drop policy if exists "Admin or vendor owner reads financial ledger" on public.financial_ledger;
create policy "Admin or vendor owner reads financial ledger" on public.financial_ledger
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.vendors v
      where v.id = financial_ledger.vendor_id and v.owner_id = auth.uid()
    )
  );

drop policy if exists "Admin inserts financial ledger" on public.financial_ledger;
create policy "Admin inserts financial ledger" on public.financial_ledger
  for insert with check (public.is_admin());

-- 6. AUTO-SET 7-DAY ESCROW RELEASE DATE WHEN AN ORDER ITEM IS MARKED DELIVERED
create or replace function public.sync_escrow_on_item_delivery()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hold_days integer := 7;
  v_pay_status text;
begin
  select coalesce(escrow_hold_days, 7) into v_hold_days
  from public.platform_settings where id = 1;

  if new.status = 'delivered' and (old.status is distinct from 'delivered' or new.escrow_release_at is null) then
    new.delivered_at := coalesce(new.delivered_at, now());
    new.escrow_release_at := new.delivered_at + make_interval(days => v_hold_days);

    select payment_status into v_pay_status from public.orders where id = new.order_id;
    if v_pay_status = 'paid' and new.escrow_status <> 'refunded' then
      new.escrow_status := 'in_escrow';
    elsif new.escrow_status <> 'refunded' then
      new.escrow_status := 'pending_payment';
    end if;
  elsif new.status = 'cancelled' then
    new.escrow_status := 'cancelled';
  end if;

  return new;
end;
$$;

drop trigger if exists on_order_item_delivery_sync_escrow on public.order_items;
create trigger on_order_item_delivery_sync_escrow
  before update on public.order_items
  for each row execute procedure public.sync_escrow_on_item_delivery();

-- 7. ADMIN-ONLY PAYMENT VERIFICATION & COD COLLECTION RPC
-- Strictly blocks Sellers/Customers from approving bank slips or marking COD collected!
create or replace function public.admin_verify_order_payment(
  target_order_id uuid,
  decision text, -- 'approve' | 'reject'
  payment_ref text default '',
  rejection_reason text default '',
  collected_amount numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
  v_item record;
  v_vendor_name text;
  v_actor_name text;
  v_actor_email text;
  v_hold_days integer := 7;
  v_clean_ref text;
  v_clean_reason text;
  v_entry_type text;
begin
  if not public.is_admin() then
    raise exception 'Only SHODEPSO Super Admin can approve bank slips or verify COD collections.';
  end if;

  if decision not in ('approve', 'reject') then
    raise exception 'Invalid payment decision: must be approve or reject.';
  end if;

  select * into v_order from public.orders where id = target_order_id for update;
  if not found then
    raise exception 'Order not found.';
  end if;

  select coalesce(escrow_hold_days, 7) into v_hold_days from public.platform_settings where id = 1;
  select coalesce(full_name, 'Super Admin'), coalesce(email, '')
    into v_actor_name, v_actor_email
  from public.profiles where id = auth.uid();

  v_clean_ref := coalesce(nullif(trim(payment_ref), ''), '');
  v_clean_reason := coalesce(nullif(trim(rejection_reason), ''), 'Bank slip could not be verified. Please upload a clear valid transfer receipt.');

  if decision = 'approve' then
    update public.orders
    set payment_status = 'paid',
        payment_verified_at = now(),
        payment_verified_by = auth.uid(),
        payment_reference = case when v_clean_ref <> '' then v_clean_ref else payment_reference end,
        payment_rejection_reason = '',
        cod_collected_amount = case
          when payment_method = 'cod' then coalesce(collected_amount, v_order.total)
          else cod_collected_amount
        end
    where id = target_order_id;

    -- Activate escrow status on non-cancelled items
    update public.order_items
    set escrow_status = case
          when status = 'cancelled' then 'cancelled'
          when escrow_status = 'refunded' then 'refunded'
          when status = 'delivered' and coalesce(escrow_release_at, coalesce(delivered_at, updated_at) + make_interval(days => v_hold_days)) <= now() then 'released'
          else 'in_escrow'
        end,
        escrow_release_at = case
          when status = 'delivered' then coalesce(escrow_release_at, coalesce(delivered_at, updated_at) + make_interval(days => v_hold_days))
          else escrow_release_at
        end
    where order_id = target_order_id and status <> 'cancelled';

    v_entry_type := case when v_order.payment_method = 'cod' then 'cod_collected' else 'payment_verified' end;

    for v_item in
      select * from public.order_items where order_id = target_order_id and status <> 'cancelled'
    loop
      select store_name into v_vendor_name from public.vendors where id = v_item.vendor_id;
      insert into public.financial_ledger (
        entry_type, order_id, order_item_id, order_number,
        vendor_id, vendor_name, product_id, product_title,
        payment_method, gross_amount, commission_amount, return_commission_amount, seller_net_amount,
        reference_no, notes, actor_id, actor_name
      ) values (
        v_entry_type, v_order.id, v_item.id, v_order.order_number,
        v_item.vendor_id, coalesce(v_vendor_name, 'Store'), v_item.product_id, v_item.product_title,
        v_order.payment_method,
        v_item.unit_price * v_item.quantity,
        v_item.commission_amount,
        0,
        v_item.vendor_earning,
        v_clean_ref,
        case when v_order.payment_method = 'cod'
          then 'Admin confirmed Cash on Delivery collection'
          else 'Admin approved payment & verified receipt'
        end,
        auth.uid(),
        coalesce(v_actor_name, 'Super Admin')
      );
    end loop;

    insert into public.audit_logs (
      action, actor_id, actor_name, actor_email, actor_role,
      entity_type, entity_id, order_number, summary, reason
    ) values (
      case when v_order.payment_method = 'cod' then 'cod_payment_collected' else 'payment_verified' end,
      auth.uid(), coalesce(v_actor_name, 'Super Admin'), coalesce(v_actor_email, ''), 'admin',
      'order', v_order.id::text, v_order.order_number,
      case when v_order.payment_method = 'cod'
        then 'Admin marked COD cash collected for ' || v_order.order_number || ' (LKR ' || coalesce(collected_amount, v_order.total) || ')'
        else 'Admin approved ' || upper(replace(v_order.payment_method, '_', ' ')) || ' payment for ' || v_order.order_number
      end,
      v_clean_ref
    );

    return jsonb_build_object('ok', true, 'payment_status', 'paid');
  else
    -- Reject bank slip
    update public.orders
    set payment_status = 'rejected',
        payment_verified_at = now(),
        payment_verified_by = auth.uid(),
        payment_rejection_reason = v_clean_reason
    where id = target_order_id;

    insert into public.financial_ledger (
      entry_type, order_id, order_number, payment_method,
      gross_amount, commission_amount, seller_net_amount,
      reference_no, notes, actor_id, actor_name
    ) values (
      'bank_slip_rejected', v_order.id, v_order.order_number, v_order.payment_method,
      0, 0, 0, v_clean_ref, v_clean_reason, auth.uid(), coalesce(v_actor_name, 'Super Admin')
    );

    insert into public.audit_logs (
      action, actor_id, actor_name, actor_email, actor_role,
      entity_type, entity_id, order_number, summary, reason
    ) values (
      'payment_rejected',
      auth.uid(), coalesce(v_actor_name, 'Super Admin'), coalesce(v_actor_email, ''), 'admin',
      'order', v_order.id::text, v_order.order_number,
      'Admin rejected bank transfer slip for ' || v_order.order_number,
      v_clean_reason
    );

    return jsonb_build_object('ok', true, 'payment_status', 'rejected');
  end if;
end;
$$;

grant execute on function public.admin_verify_order_payment(uuid, text, text, text, numeric) to authenticated;

-- 8. CUSTOMER BANK SLIP RE-UPLOAD RPC (When Admin rejects a blurry/wrong bank slip)
create or replace function public.customer_reupload_bank_slip(
  target_order_id uuid,
  new_slip_r2_key text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order record;
begin
  select * into v_order from public.orders where id = target_order_id for update;
  if not found then
    raise exception 'Order not found.';
  end if;

  if v_order.customer_id is distinct from auth.uid()
     and lower(v_order.customer_email) <> lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'Not authorized to update this order.';
  end if;

  if v_order.payment_method <> 'bank_transfer' then
    raise exception 'Only bank transfer orders accept bank slips.';
  end if;

  if v_order.payment_status = 'paid' then
    raise exception 'Payment is already verified and paid.';
  end if;

  update public.orders
  set bank_slip_r2_key = trim(new_slip_r2_key),
      payment_status = 'awaiting_verification',
      payment_rejection_reason = ''
  where id = target_order_id;

  return true;
end;
$$;

grant execute on function public.customer_reupload_bank_slip(uuid, text) to authenticated;

-- 9. ADMIN-ONLY RETURN REFUND + 50% COMMISSION RETENTION RPC (Daraz/Amazon Standard)
-- Customer receives 100% Full Refund; SHODEPSO retains 50% of normal commission (e.g., 10% -> 5%) from Seller balance
create or replace function public.admin_process_return_refund(
  target_return_id uuid,
  refund_ref text default '',
  custom_retain_rate numeric default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_ret record;
  v_item record;
  v_order record;
  v_vendor_name text;
  v_actor_name text;
  v_actor_email text;
  v_share numeric := 50.00;
  v_retain_rate numeric;
  v_gross numeric;
  v_retain_amt numeric;
  v_clean_ref text;
begin
  if not public.is_admin() then
    raise exception 'Only SHODEPSO Super Admin can process customer refunds.';
  end if;

  select * into v_ret from public.return_requests where id = target_return_id for update;
  if not found then
    raise exception 'Return request not found.';
  end if;

  if v_ret.request_type <> 'return' then
    raise exception 'Only return requests can be refunded through this workflow.';
  end if;

  if v_ret.status = 'refunded' then
    raise exception 'This return has already been refunded.';
  end if;

  if v_ret.status = 'rejected' then
    raise exception 'Cannot refund a rejected return request.';
  end if;

  select * into v_item from public.order_items where id = v_ret.order_item_id for update;
  if not found then
    raise exception 'Order item not found.';
  end if;

  select * into v_order from public.orders where id = v_ret.order_id;
  select store_name into v_vendor_name from public.vendors where id = v_ret.vendor_id;
  select coalesce(return_commission_share, 50.00) into v_share from public.platform_settings where id = 1;
  select coalesce(full_name, 'Super Admin'), coalesce(email, '')
    into v_actor_name, v_actor_email
  from public.profiles where id = auth.uid();

  -- Default: Half of the item's normal commission rate (e.g. 10% -> 5%, 8% -> 4%)
  v_retain_rate := greatest(0, least(100, coalesce(custom_retain_rate, round(v_item.commission_rate * (v_share / 100.0), 2))));
  v_gross := round(v_item.unit_price * v_item.quantity, 2);
  v_retain_amt := round(v_gross * v_retain_rate / 100.0, 2);
  v_clean_ref := coalesce(nullif(trim(refund_ref), ''), 'REF-' || upper(left(v_ret.id::text, 8)));

  update public.return_requests
  set status = 'refunded',
      refund_reference = v_clean_ref,
      refunded_at = now(),
      refunded_by = auth.uid(),
      return_commission_rate = v_retain_rate,
      return_commission_amount = v_retain_amt
  where id = target_return_id;

  update public.order_items
  set escrow_status = 'refunded',
      return_commission_rate = v_retain_rate,
      return_commission_amount = v_retain_amt,
      refunded_amount = v_gross,
      refunded_at = now(),
      updated_at = now()
  where id = v_item.id;

  insert into public.financial_ledger (
    entry_type, order_id, order_item_id, order_number,
    vendor_id, vendor_name, product_id, product_title,
    payment_method, gross_amount, commission_amount, return_commission_amount, seller_net_amount,
    reference_no, notes, actor_id, actor_name
  ) values (
    'return_refund', v_order.id, v_item.id, v_order.order_number,
    v_item.vendor_id, coalesce(v_vendor_name, 'Store'), v_item.product_id, v_item.product_title,
    v_order.payment_method,
    -v_gross,
    -v_item.commission_amount,
    v_retain_amt,
    -v_retain_amt,
    v_clean_ref,
    'Admin issued 100% customer refund (LKR ' || v_gross || '). SHODEPSO retained ' || v_retain_rate || '% return commission (LKR ' || v_retain_amt || ') from seller ledger.',
    auth.uid(),
    coalesce(v_actor_name, 'Super Admin')
  );

  insert into public.audit_logs (
    action, actor_id, actor_name, actor_email, actor_role,
    entity_type, entity_id, order_number, vendor_id, vendor_name, summary, reason
  ) values (
    'return_refunded_by_admin',
    auth.uid(), coalesce(v_actor_name, 'Super Admin'), coalesce(v_actor_email, ''), 'admin',
    'return_request', v_ret.id::text, v_order.order_number, v_item.vendor_id, coalesce(v_vendor_name, 'Store'),
    'Admin refunded "' || v_item.product_title || '" (100% LKR ' || v_gross || ' to buyer; ' || v_retain_rate || '% = LKR ' || v_retain_amt || ' SHODEPSO return commission retained)',
    'Ref: ' || v_clean_ref
  );

  return jsonb_build_object(
    'ok', true,
    'refunded_amount', v_gross,
    'return_commission_rate', v_retain_rate,
    'return_commission_amount', v_retain_amt,
    'refund_reference', v_clean_ref
  );
end;
$$;

grant execute on function public.admin_process_return_refund(uuid, text, numeric) to authenticated;

-- 10. 7-DAY ESCROW-GUARDED SELLER PAYOUT REQUEST RPC
-- Prevents withdrawing funds still inside 7-day escrow hold or uncollected COD!
create or replace function public.request_vendor_payout(
  target_vendor_id uuid,
  req_amount numeric,
  p_bank_name text,
  p_account_number text,
  p_account_holder text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_vendor record;
  v_hold_days integer := 7;
  v_released_earnings numeric := 0;
  v_return_fees numeric := 0;
  v_claimed_payouts numeric := 0;
  v_available numeric := 0;
  v_new_payout_id uuid;
begin
  if req_amount is null or req_amount < 500 then
    raise exception 'Minimum payout withdrawal is Rs. 500.';
  end if;

  select * into v_vendor from public.vendors where id = target_vendor_id;
  if not found then
    raise exception 'Store not found.';
  end if;

  if v_vendor.owner_id is distinct from auth.uid() and not public.is_admin() then
    raise exception 'You are not authorized to request payouts for this store.';
  end if;

  select coalesce(escrow_hold_days, 7) into v_hold_days from public.platform_settings where id = 1;

  -- Sum seller earnings from PAID + DELIVERED orders past 7-day escrow hold with NO active/refunded return
  select coalesce(sum(oi.vendor_earning), 0) into v_released_earnings
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  where oi.vendor_id = target_vendor_id
    and o.payment_status = 'paid'
    and oi.status = 'delivered'
    and oi.escrow_status <> 'refunded'
    and coalesce(oi.escrow_release_at, coalesce(oi.delivered_at, oi.updated_at, o.created_at) + make_interval(days => v_hold_days)) <= now()
    and not exists (
      select 1 from public.return_requests rr
      where rr.order_item_id = oi.id
        and rr.request_type = 'return'
        and rr.status in ('pending', 'approved', 'refunded')
    );

  -- Deduct SHODEPSO retained return handling fees (5%) on refunded returns
  select coalesce(sum(oi.return_commission_amount), 0) into v_return_fees
  from public.order_items oi
  where oi.vendor_id = target_vendor_id
    and oi.escrow_status = 'refunded';

  -- Deduct already requested / processing / paid payouts
  select coalesce(sum(p.amount), 0) into v_claimed_payouts
  from public.payouts p
  where p.vendor_id = target_vendor_id
    and p.status in ('pending', 'processing', 'paid');

  v_available := greatest(0, round(v_released_earnings - v_return_fees - v_claimed_payouts, 2));

  if req_amount > v_available then
    raise exception 'Insufficient withdrawable balance. Available after 7-day escrow hold: Rs. %', v_available;
  end if;

  insert into public.payouts (
    vendor_id, vendor_name, amount, bank_name, account_number, account_holder, status
  ) values (
    target_vendor_id, v_vendor.store_name, round(req_amount, 2),
    trim(p_bank_name), trim(p_account_number), trim(p_account_holder), 'pending'
  ) returning id into v_new_payout_id;

  insert into public.financial_ledger (
    entry_type, vendor_id, vendor_name,
    gross_amount, commission_amount, seller_net_amount,
    notes, actor_id, actor_name
  ) values (
    'payout_requested', target_vendor_id, v_vendor.store_name,
    0, 0, -round(req_amount, 2),
    'Seller requested bank payout to ' || trim(p_bank_name) || ' (' || trim(p_account_number) || ')',
    auth.uid(), v_vendor.store_name
  );

  return jsonb_build_object(
    'ok', true,
    'payout_id', v_new_payout_id,
    'available_remaining', greatest(0, round(v_available - req_amount, 2))
  );
end;
$$;

grant execute on function public.request_vendor_payout(uuid, numeric, text, text, text) to authenticated;

-- 11. ADMIN PAYOUT SETTLEMENT RPC (Processing / Paid with Bank Reference #)
create or replace function public.admin_update_payout(
  target_payout_id uuid,
  new_status text,
  transfer_ref text default ''
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pay record;
  v_actor_name text;
  v_actor_email text;
  v_clean_ref text;
begin
  if not public.is_admin() then
    raise exception 'Only SHODEPSO Super Admin can settle vendor payouts.';
  end if;

  if new_status not in ('pending', 'processing', 'paid') then
    raise exception 'Invalid payout status.';
  end if;

  select * into v_pay from public.payouts where id = target_payout_id for update;
  if not found then
    raise exception 'Payout record not found.';
  end if;

  select coalesce(full_name, 'Super Admin'), coalesce(email, '')
    into v_actor_name, v_actor_email
  from public.profiles where id = auth.uid();

  v_clean_ref := coalesce(nullif(trim(transfer_ref), ''), v_pay.reference_no, '');

  update public.payouts
  set status = new_status,
      reference_no = case when v_clean_ref <> '' then v_clean_ref else reference_no end,
      paid_at = case when new_status = 'paid' then now() else paid_at end
  where id = target_payout_id;

  if new_status = 'paid' then
    insert into public.financial_ledger (
      entry_type, vendor_id, vendor_name,
      gross_amount, commission_amount, seller_net_amount,
      reference_no, notes, actor_id, actor_name
    ) values (
      'payout_paid', v_pay.vendor_id, v_pay.vendor_name,
      0, 0, -v_pay.amount,
      v_clean_ref,
      'Admin settled payout of LKR ' || v_pay.amount || ' to ' || v_pay.bank_name || ' (' || v_pay.account_number || ')',
      auth.uid(), coalesce(v_actor_name, 'Super Admin')
    );

    insert into public.audit_logs (
      action, actor_id, actor_name, actor_email, actor_role,
      entity_type, entity_id, vendor_id, vendor_name, summary, reason
    ) values (
      'payout_paid',
      auth.uid(), coalesce(v_actor_name, 'Super Admin'), coalesce(v_actor_email, ''), 'admin',
      'payout', v_pay.id::text, v_pay.vendor_id, v_pay.vendor_name,
      'Admin settled vendor payout of LKR ' || v_pay.amount || ' to ' || v_pay.vendor_name,
      case when v_clean_ref <> '' then 'Bank Ref: ' || v_clean_ref else 'Settled' end
    );
  end if;

  return true;
end;
$$;

grant execute on function public.admin_update_payout(uuid, text, text) to authenticated;

-- 12. PREVENT VENDORS FROM MARKING RETURNS AS 'refunded' DIRECTLY (Admin-Only Refund Enforcement)
drop policy if exists "Vendor or admin updates return requests" on public.return_requests;
create policy "Vendor or admin updates return requests" on public.return_requests
  for update using (
    public.is_admin()
    or exists (
      select 1 from public.vendors v
      where v.id = return_requests.vendor_id and v.owner_id = auth.uid()
    )
  )
  with check (
    public.is_admin()
    or (
      status in ('pending', 'approved', 'rejected')
      and exists (
        select 1 from public.vendors v
        where v.id = return_requests.vendor_id and v.owner_id = auth.uid()
      )
    )
  );
