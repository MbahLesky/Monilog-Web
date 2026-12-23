import { GUEST_USER_ID } from "@/lib/guest-db";
import { supabase } from "@/lib/supabase-client";
import { useAuthStore } from "@/store/auth-store";

export async function getCurrentUserId(overrideId?: string | null): Promise<string | null> {
  if (overrideId) return overrideId;

  const { user, isGuest } = useAuthStore.getState();
  if (user?.id) return user.id;
  if (isGuest) return GUEST_USER_ID;

  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      return data.session?.user?.id ?? null;
    } catch {
      return null;
    }
  }

  return null;
}
