// Public client-safe Supabase configuration (Protected by PostgreSQL Row Level Security)
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://ojlxusmatenizmdnfjhq.supabase.co";

export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9qbHh1c21hdGVuaXptZG5mamhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc3NTk5MzgsImV4cCI6MjExMzMzNTkzOH0.b2ag1qIxWH6QrWFal_obkDRwb_Um753Mu66QPLs7bGw";

export const R2_PUBLIC_URL =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL || "";

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
