import { getCurrentUserId } from "@/lib/current-user";
import { GUEST_USER_ID, resetGuestRecords } from "@/lib/guest-db";
import { notifyDatabaseChange } from "@/lib/live-query";
import { supabase } from "@/lib/supabase-client";

/** The two things nobody can undo. For accounts the server does both, all or nothing. */
export const eraseRepository = {
  /** Erases what this person recorded. Their login and settings stay. */
  async resetMyData() {
    const userId = await getCurrentUserId();
    if (userId === GUEST_USER_ID) {
      resetGuestRecords();
    } else {
      if (!userId || !supabase) throw new Error("Not signed in");
      const { error } = await supabase.rpc("reset_my_data");
      if (error) throw error;
    }
    notifyDatabaseChange();
  },

  /** Erases the login and everything that belongs to it. */
  async deleteMyAccount() {
    if (!supabase) throw new Error("Not signed in");
    const { error } = await supabase.rpc("delete_my_account");
    if (error) throw error;
  }
};
