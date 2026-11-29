"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when the server was built with Supabase settings. Same value on server and client. */
export const accountsConfigured = Boolean(url && key);

/** Browser Supabase client, or null when accounts aren't configured (guest-only mode). */
export const supabase: SupabaseClient | null =
  accountsConfigured && typeof window !== "undefined"
    ? createClient(url!, key!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } })
    : null;
