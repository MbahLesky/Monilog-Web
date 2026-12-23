import type { SupabaseClient } from "@supabase/supabase-js";
import { GUEST_USER_ID, guestDb } from "@/lib/guest-db";
import { supabase } from "@/lib/supabase-client";

/** Where this person's records live: this browser for guests, Supabase otherwise. */
export function dbFor(userId: string | null): SupabaseClient | null {
  if (!userId) return null;
  return userId === GUEST_USER_ID ? guestDb : supabase;
}
