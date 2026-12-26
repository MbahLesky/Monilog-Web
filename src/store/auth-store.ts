import type { User } from "@supabase/supabase-js";
import { create } from "zustand";
import { ANALYTICS_EVENTS } from "@/lib/analytics-events";
import { isSupabaseConfigured } from "@/lib/env";
import { identifyUser, trackEvent } from "@/services/telemetry-service";
import { supabaseAuthService } from "@/services/supabase-auth-service";
import { notifyDatabaseChange } from "@/lib/live-query";
import { getDeviceLanguage } from "@/i18n/device-language";
import type { Profile } from "@/types";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { eraseRepository } from "@/db/repositories/erase-repository";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { workspaceRepository } from "@/db/repositories/workspace-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { clearGuestData, isGuestModeSaved, saveGuestMode } from "@/lib/guest-db";
import { hasGuestRecords, uploadGuestData } from "@/services/guest-upload-service";
import { nowIso } from "@/utils/date-utils";

type AuthStatus = "checking" | "signed_out" | "signed_in";

let hydrating: { userId: string; done: Promise<void> } | null = null;

interface AuthState {
  status: AuthStatus;
  isGuest: boolean;
  /** Set when the person arrives from a "reset your password" email. */
  isRecoveringPassword: boolean;
  /** Records made without an account, waiting for a yes or no to join this one. */
  hasGuestRecordsToAdd: boolean;
  authAvailable: boolean;
  user: User | null;
  profile: Profile | null;
  bootstrap: () => Promise<void>;
  hydrateFromUser: (user: User | null) => Promise<void>;
  startPasswordRecovery: () => void;
  setNewPassword: (password: string) => Promise<void>;
  settleGuestRecords: (add: boolean) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  /** Back to the first screen, while a guest is still answering setup. */
  leaveGuestMode: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  /** Resolves to false when the address must first be confirmed by email. */
  signUp: (email: string, password: string) => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
  signInWithGoogleCredential: (idToken: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  saveName: (name: string) => Promise<void>;
}

function profileFromUser(user: User): Profile {
  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const name =
    (typeof metadata.full_name === "string" && metadata.full_name) ||
    (typeof metadata.name === "string" && metadata.name) ||
    "";
  const avatarUrl =
    typeof metadata.avatar_url === "string" ? metadata.avatar_url : null;

  return {
    id: user.id,
    name,
    email: user.email ?? null,
    phoneNumber: user.phone ?? null,
    avatarUrl,
    createdAt: user.created_at || nowIso(),
    updatedAt: nowIso()
  };
}

const NEW_ACCOUNT_MS = 10 * 60 * 1000;

/**
 * Whether this account was just created and still needs its setup questions.
 * The server marks every new profile as set up, so its flag alone can't tell.
 */
async function isBrandNewAccount(user: User) {
  const age = Date.now() - new Date(user.created_at).getTime();
  if (age > NEW_ACCOUNT_MS || wasSeenHere(user.id)) return false;

  const [accounts, transactions] = await Promise.all([
    accountsRepository.listActive(user.id),
    transactionsRepository.listActive(user.id)
  ]);
  return (
    transactions.length === 0 &&
    accounts.every((account) => account.id.startsWith("default-") && account.openingBalance === 0)
  );
}

const SEEN_KEY = "moniilog_seen_account";

function wasSeenHere(userId: string) {
  try {
    return localStorage.getItem(SEEN_KEY) === userId;
  } catch {
    return false;
  }
}

function rememberSeen(userId: string) {
  try {
    localStorage.setItem(SEEN_KEY, userId);
  } catch {
    // Storage is blocked: a very recent account may see setup once more.
  }
}

/** Decides between setup and dashboard, and brings along what a guest recorded. */
async function prepareWorkspace(user: User) {
  if (await isBrandNewAccount(user)) {
    if (isGuestModeSaved()) {
      // The guest already answered the setup questions.
      await uploadGuestData(user.id, { withSettings: true });
      clearGuestData();
    } else {
      await settingsRepository.updateSettings({
        userId: user.id,
        onboardingComplete: false,
        language: getDeviceLanguage()
      });
    }
    rememberSeen(user.id);
    return false;
  }

  rememberSeen(user.id);
  const settings = await settingsRepository.getSettings(user.id);
  if (!settings.onboardingComplete) {
    // Setup was left half-way, or the person already uses the mobile app.
    const transactions = await transactionsRepository.listActive(user.id);
    if (transactions.length > 0) {
      await settingsRepository.updateSettings({ userId: user.id, onboardingComplete: true });
    }
  }

  if (!hasGuestRecords()) {
    clearGuestData();
    return false;
  }
  return true;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: "checking",
  isGuest: isGuestModeSaved(),
  isRecoveringPassword: false,
  hasGuestRecordsToAdd: false,
  authAvailable: isSupabaseConfigured,
  user: null,
  profile: null,

  continueAsGuest: async () => {
    saveGuestMode(true);
    set({ status: "signed_out", isGuest: true });
    const settings = await settingsRepository.getSettings();
    if (!settings.onboardingComplete) {
      await settingsRepository.updateSettings({
        onboardingComplete: false,
        language: getDeviceLanguage()
      });
    }
    notifyDatabaseChange();
  },

  leaveGuestMode: () => {
    saveGuestMode(false);
    set({ isGuest: false });
    notifyDatabaseChange();
  },

  bootstrap: async () => {
    // Initial session is restored and managed by supabase.auth.onAuthStateChange
    if (isSupabaseConfigured) {
      const hasOAuthCallback =
        typeof window !== "undefined" &&
        (window.location.hash.includes("access_token=") ||
          window.location.search.includes("code="));

      const user = await supabaseAuthService.getCurrentUser().catch(() => null);
      if (user) {
        await get().hydrateFromUser(user);
      } else if (!hasOAuthCallback) {
        set({ status: "signed_out" });
      }
    } else {
      set({ status: "signed_out" });
    }
  },

  hydrateFromUser: async (user) => {
    if (!user) {
      hydrating = null;
      set({ status: "signed_out", user: null, profile: null, hasGuestRecordsToAdd: false });
      notifyDatabaseChange();
      return;
    }

    if (get().status === "signed_in" && get().user?.id === user.id) {
      return;
    }

    // Supabase announces a sign-in while our own call is still finishing: both
    // wait for the same preparation.
    if (hydrating?.userId === user.id) {
      return hydrating.done;
    }

    const done = (async () => {
      let hasGuestRecordsToAdd = false;
      try {
        hasGuestRecordsToAdd = await prepareWorkspace(user);
      } catch (error) {
        console.error("[Auth] Could not prepare the account:", error);
        // Never drop records silently: offer to add them again.
        hasGuestRecordsToAdd = hasGuestRecords();
      }

      if (hydrating?.userId !== user.id) return;
      hydrating = null;
      identifyUser(user.id);
      if (!hasGuestRecordsToAdd) saveGuestMode(false);
      set({
        status: "signed_in",
        isGuest: false,
        user,
        profile: profileFromUser(user),
        hasGuestRecordsToAdd
      });
      notifyDatabaseChange();
    })();
    hydrating = { userId: user.id, done };
    return done;
  },

  startPasswordRecovery: () => set({ isRecoveringPassword: true }),

  setNewPassword: async (password) => {
    await supabaseAuthService.setNewPassword(password);
    set({ isRecoveringPassword: false });
  },

  settleGuestRecords: async (add) => {
    const { user } = get();
    if (!user) return;
    if (add) {
      await uploadGuestData(user.id, { withSettings: false });
    }
    clearGuestData();
    saveGuestMode(false);
    set({ hasGuestRecordsToAdd: false });
    notifyDatabaseChange();
  },

  signIn: async (email, password) => {
    trackEvent(ANALYTICS_EVENTS.signInStarted, { method: "email_password" });
    const user = await supabaseAuthService.signIn({ email, password });
    trackEvent(ANALYTICS_EVENTS.signInCompleted, { method: "email_password" });
    await get().hydrateFromUser(user);
  },

  signUp: async (email, password) => {
    trackEvent(ANALYTICS_EVENTS.signUpStarted, { method: "email_password" });
    const user = await supabaseAuthService.signUp({ email, password });
    trackEvent(ANALYTICS_EVENTS.signUpCompleted, { method: "email_password" });
    if (!user) return false;
    await get().hydrateFromUser(user);
    return true;
  },

  signInWithGoogle: async () => {
    trackEvent(ANALYTICS_EVENTS.googleSignIn, { method: "oauth" });
    await supabaseAuthService.signInWithGoogle();
  },

  signInWithGoogleCredential: async (idToken: string) => {
    trackEvent(ANALYTICS_EVENTS.googleSignIn, { method: "one_tap" });
    const user = await supabaseAuthService.signInWithGoogleCredential(idToken);
    await get().hydrateFromUser(user);
  },

  resetPassword: async (email) => {
    await supabaseAuthService.sendPasswordReset(email);
    trackEvent(ANALYTICS_EVENTS.passwordResetRequested);
  },

  deleteAccount: async () => {
    await eraseRepository.deleteMyAccount();
    // The login is gone, so this only clears what this browser still remembers.
    await get().signOut();
  },

  signOut: async () => {
    if (isSupabaseConfigured) {
      await supabaseAuthService.signOut();
    }

    trackEvent(ANALYTICS_EVENTS.signOut);
    identifyUser(null);

    // Multi-tenant protection: Purge local database tables on sign-out
    await workspaceRepository.resetAppData();

    set({ status: "signed_out", isGuest: false, user: null, profile: null, hasGuestRecordsToAdd: false });
    notifyDatabaseChange();
  },

  saveName: async (name) => {
    const cleanName = name.trim();
    await settingsRepository.updateSettings({ displayName: cleanName });

    const { user, profile } = get();
    if (user) {
      await supabaseAuthService.updateDisplayName(cleanName);
      set({ profile: { ...profileFromUser(user), ...profile, name: cleanName, updatedAt: nowIso() } });
    }
  }
}));
