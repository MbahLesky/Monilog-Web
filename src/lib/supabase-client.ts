import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { sharedFetch } from "@/lib/shared-fetch";
import { env, isSupabaseConfigured } from "@/lib/env";

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(env.supabase.url, env.supabase.anonKey, {
      global: { fetch: sharedFetch },
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    })
  : null;
