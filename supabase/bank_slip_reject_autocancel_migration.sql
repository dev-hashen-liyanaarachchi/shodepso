-- ============================================================================
-- SHODEPSO Bank Slip Rejection -> Auto-Cancel Order & Restore Live Product Stock
-- Atomic Supabase PostgreSQL RPC Update
-- Paste & Run this ENTIRE script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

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
  v_cancelled_count integer := 0;
  v_restored_units integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Only SHODEPSO Super Admin can approve bank slips, reject slips, or verify COD collections.';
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
  v_clean_reason := coalesce(nullif(trim(rejection_reason), ''), 'Invalid or unverified bank transfer slip. Order has been automatically cancelled.');

  if decision = 'approve' then
    -- Prevent approving a fully cancelled order
    if not exists (
      select 1 from public.order_items where order_id = target_order_id and status <> 'cancelled'
    ) then
      raise exception 'Cannot verify payment on a cancelled order.';
    end if;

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
          else 'Admin approved payment & verified bank slip'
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
    -- ========================================================================
    -- REJECT BANK SLIP -> AUTO-CANCEL ALL ITEMS & RESTORE LIVE PRODUCT STOCK
    -- ========================================================================
    if v_order.payment_status = 'paid' then
      raise exception 'Cannot reject payment on an order that is already marked PAID.';
    end if;

    update public.orders
    set payment_status = 'rejected',
        payment_verified_at = now(),
        payment_verified_by = auth.uid(),
        payment_rejection_reason = v_clean_reason
    where id = target_order_id;

    for v_item in
      select * from public.order_items
      where order_id = target_order_id
        and status <> 'cancelled'
      for update
    loop
      v_cancelled_count := v_cancelled_count + 1;
      v_restored_units := v_restored_units + v_item.quantity;

      select store_name into v_vendor_name from public.vendors where id = v_item.vendor_id;

      -- 1. Cancel the order item & cancel escrow
      update public.order_items
      set status = 'cancelled',
          escrow_status = 'cancelled',
          cancelled_by_role = 'admin',
          cancelled_by_name = coalesce(v_actor_name, 'Super Admin') || ' (Bank Slip Rejected)',
          updated_at = now()
      where id = v_item.id;

      -- 2. Atomically restore live product stock & adjust sold_count
      if v_item.product_id is not null then
        update public.products
        set stock = stock + v_item.quantity,
            sold_count = greatest(0, sold_count - v_item.quantity),
            updated_at = now()
        where id = v_item.product_id;
      end if;

      -- 3. Log cancellation in return_requests history (if customer_id exists)
      if v_order.customer_id is not null then
        insert into public.return_requests (
          order_id, order_item_id, order_number, customer_id, vendor_id,
          product_title, product_image, amount, quantity, request_type, reason, status,
          actor_role, actor_name, stock_condition, restocked
        ) values (
          v_order.id, v_item.id, v_order.order_number, v_order.customer_id, v_item.vendor_id,
          v_item.product_title, coalesce(v_item.product_image, ''),
          v_item.unit_price * v_item.quantity, v_item.quantity, 'cancellation',
          'Bank Slip Rejected: ' || v_clean_reason, 'approved',
          'admin', coalesce(v_actor_name, 'Super Admin'), 'good', true
        )
        on conflict (order_item_id, request_type) do nothing;
      end if;

      -- 4. Record financial ledger entry per item
      insert into public.financial_ledger (
        entry_type, order_id, order_item_id, order_number,
        vendor_id, vendor_name, product_id, product_title,
        payment_method, gross_amount, commission_amount, seller_net_amount,
        reference_no, notes, actor_id, actor_name
      ) values (
        'bank_slip_rejected', v_order.id, v_item.id, v_order.order_number,
        v_item.vendor_id, coalesce(v_vendor_name, 'Store'), v_item.product_id, v_item.product_title,
        v_order.payment_method, 0, 0, 0,
        v_clean_ref,
        'Bank slip rejected & order auto-cancelled (Restored +' || v_item.quantity || ' stock): ' || v_clean_reason,
        auth.uid(), coalesce(v_actor_name, 'Super Admin')
      );
    end loop;

    -- 5. Permanent Audit Log entry
    insert into public.audit_logs (
      action, actor_id, actor_name, actor_email, actor_role,
      entity_type, entity_id, order_number, summary, reason
    ) values (
      'bank_slip_rejected_order_cancelled',
      auth.uid(), coalesce(v_actor_name, 'Super Admin'), coalesce(v_actor_email, ''), 'admin',
      'order', v_order.id::text, v_order.order_number,
      'Admin rejected bank slip for ' || v_order.order_number || ' — auto-cancelled ' || v_cancelled_count || ' item(s) & restored +' || v_restored_units || ' unit(s) to live stock',
      v_clean_reason
    );

    return jsonb_build_object(
      'ok', true,
      'payment_status', 'rejected',
      'cancelled_items', v_cancelled_count,
      'restored_units', v_restored_units
    );
  end if;
end;
$$;

grant execute on function public.admin_verify_order_payment(uuid, text, text, text, numeric) to authenticated;
