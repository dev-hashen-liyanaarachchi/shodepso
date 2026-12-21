-- ============================================================================
-- SHODEPSO Direct Admin <-> Seller Chat Migration
-- Paste & Run this script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Allow 'admin_vendor_chat' in conversations.conversation_type
alter table public.conversations
  drop constraint if exists conversations_conversation_type_check;

alter table public.conversations
  add constraint conversations_conversation_type_check
  check (conversation_type in ('vendor_chat', 'admin_complaint', 'admin_vendor_chat'));

-- 2. Allow Sellers and Admins to create direct 'admin_vendor_chat' conversations
drop policy if exists "Customers create conversations" on public.conversations;
create policy "Customers create conversations" on public.conversations
  for insert with check (
    customer_id = auth.uid()
    or public.is_admin()
    or (
      conversation_type = 'admin_vendor_chat'
      and vendor_id is not null
      and exists (
        select 1 from public.vendors v
        where v.id = vendor_id and v.owner_id = auth.uid()
      )
    )
  );

-- 3. Strict visibility: 'admin_vendor_chat' is PRIVATE between Admin and that Seller Store
drop policy if exists "Access own conversations" on public.conversations;
create policy "Access own conversations" on public.conversations
  for select using (
    public.is_admin()
    or (
      conversation_type <> 'admin_vendor_chat'
      and customer_id = auth.uid()
    )
    or (
      vendor_id is not null
      and exists (
        select 1 from public.vendors v
        where v.id = vendor_id and v.owner_id = auth.uid()
      )
    )
  );

-- 4. Keep can_access_conversation aligned with private admin_vendor_chat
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
        public.is_admin()
        or (
          c.conversation_type <> 'admin_vendor_chat'
          and c.customer_id = auth.uid()
        )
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
