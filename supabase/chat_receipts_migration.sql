-- ============================================================================
-- SHODEPSO Chat Upgrade: WhatsApp-Style Delivered/Seen Ticks & Unread Counts
-- Paste & Run this script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Add delivered_at & read_at columns to public.messages
alter table public.messages
  add column if not exists delivered_at timestamptz not null default now(),
  add column if not exists read_at timestamptz;

-- Backfill delivered_at from created_at for existing messages
update public.messages
set delivered_at = created_at
where delivered_at is null;

-- 2. Allow conversation participants to mark incoming messages as read (Seen)
drop policy if exists "Mark incoming messages as read" on public.messages;
create policy "Mark incoming messages as read" on public.messages
  for update using (
    sender_id <> auth.uid()
    and public.can_access_conversation(conversation_id)
  )
  with check (
    sender_id <> auth.uid()
    and public.can_access_conversation(conversation_id)
  );

-- 3. Fast atomic RPC to mark all unread incoming messages in a thread as Seen
create or replace function public.mark_conversation_read(target_conv_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  if not public.can_access_conversation(target_conv_id) then
    return 0;
  end if;

  update public.messages
  set read_at = now()
  where conversation_id = target_conv_id
    and sender_id <> auth.uid()
    and read_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- 4. Enable FULL replica identity on messages so Realtime UPDATE broadcasts read_at cleanly
alter table public.messages replica identity full;
