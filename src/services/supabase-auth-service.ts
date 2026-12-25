import type { AuthChangeEvent, User, Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase-client";

export interface SignUpParams {
  email: string;
  password?: string;
}

export interface SignInParams {
  email: string;
  password?: string;
}

export interface AuthSessionCallback {
  (user: User | null, session: Session | null, event?: AuthChangeEvent): void;
}

function assertSupabase() {
  if (!supabase) {
    throw new Error("Supabase is not configured. Provide VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.");
  }
  return supabase;
}

export const supabaseAuthService = {
  async getCurrentUser(): Promise<User | null> {
    if (!supabase) return null;
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user) {
      return sessionData.session.user;
    }
    if (!navigator.onLine) {
      return null;
    }
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  },

  /** Resolves to null when the account must first be confirmed by email. */
  async signUp({ email, password }: SignUpParams): Promise<User | null> {
    const client = assertSupabase();
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password: password ?? "",
      options: { emailRedirectTo: `${window.location.origin}/` }
    });

    if (error || !data.user) {
      throw error ?? new Error("Sign up failed.");
    }

    // With email confirmation on, Supabase hides that an address is taken and
    // answers with a user that has no identities.
    if (data.user.identities?.length === 0) {
      throw new Error("User already registered");
    }

    return data.session ? data.user : null;
  },

  async signIn({ email, password }: SignInParams): Promise<User> {
    const client = assertSupabase();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password: password ?? ""
    });

    if (error || !data.user) {
      throw error ?? new Error("Sign in failed.");
    }

    return data.user;
  },

  async signInWithGoogle(): Promise<void> {
    const client = assertSupabase();
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/`
      }
    });

    if (error) {
      throw error;
    }
  },

  async signInWithGoogleCredential(idToken: string): Promise<User> {
    const client = assertSupabase();
    const { data, error } = await client.auth.signInWithIdToken({
      provider: "google",
      token: idToken
    });

    if (error || !data.user) {
      throw error ?? new Error("Google credential sign-in failed.");
    }

    return data.user;
  },

  async sendPasswordReset(email: string): Promise<void> {
    const client = assertSupabase();
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`
    });

    if (error) {
      throw error;
    }
  },

  async setNewPassword(password: string): Promise<void> {
    const client = assertSupabase();
    const { error } = await client.auth.updateUser({ password });
    if (error) throw error;
  },

  async signOut(): Promise<void> {
    if (!supabase) return;
    await supabase.auth.signOut();
  },

  async updateDisplayName(name: string): Promise<void> {
    const client = assertSupabase();
    const { error } = await client.auth.updateUser({
      data: { full_name: name, name }
    });

    if (error) throw error;
  },

  onAuthStateChange(callback: AuthSessionCallback): () => void {
    if (!supabase) {
      callback(null, null);
      return () => {};
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        callback(session?.user ?? null, session, event);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }
};
