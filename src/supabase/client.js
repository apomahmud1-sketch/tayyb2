// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Supabase client (REAL backend).
//
// Tayyb 2 shares the Livo Supabase project as its backend; every Tayyb 2
// Tayyb 2 tables are prefixed tayyb2_* (see supabase/tayyb2-phase1.sql)
// never share rows. The anon key below is PUBLISHABLE — it is safe to
// ship in the app (it is the same key in every Livo APK). All data
// access is guarded by Row Level Security on the server, and all
// money moves through the tayyb2_send_gift RPC, never from the client.
// Env vars override the built-in defaults when present.
// ─────────────────────────────────────────────────────────────────
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  'https://wpqtynqtbmcwsoscnyih.supabase.co';
export const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndwcXR5bnF0Ym1jd3Nvc2NueWloIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ5MjEwNDAsImV4cCI6MjExMDQ5NzA0MH0.vSyqlzP-YHpsHBATJy9onbdAEMW-clKzNyLXW28DG9E';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
