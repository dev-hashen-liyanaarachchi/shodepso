-- ============================================================================
-- SHODEPSO Interactive Live Stage Modes & Admin Spotlight Migration
-- 100% Live DB: Admin-Curated Spotlight + Default Stage Mode in CMS
-- Paste & Run this script inside: Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Add Admin-curated / Sponsored Spotlight flag on products
alter table public.products
  add column if not exists is_stage_spotlight boolean not null default false;

-- 2. Add Default Live Stage Mode setting to platform_settings
alter table public.platform_settings
  add column if not exists stage_default_mode text not null default 'spotlight'
  check (stage_default_mode in ('spotlight', 'flash', 'bestsellers', 'newest'));
