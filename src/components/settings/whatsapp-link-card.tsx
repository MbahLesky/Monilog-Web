import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Copy, ExternalLink, MessageSquare, RefreshCw, Unlink } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { env } from "@/lib/env";
import { buildWhatsAppLinkUrl, formatRemaining } from "@/lib/whatsapp-link";
import { supabase } from "@/lib/supabase-client";
import { useAuthStore } from "@/store/auth-store";

interface LinkCode {
  code: string;
  expiresAt: number;
}

const POLL_INTERVAL_MS = 4000;

function setStorePhoneNumber(phoneNumber: string | null) {
  useAuthStore.setState((state) =>
    state.profile && state.profile.phoneNumber !== phoneNumber
      ? { profile: { ...state.profile, phoneNumber } }
      : state
  );
}

export function WhatsAppLinkCard() {
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [linkCode, setLinkCode] = useState<LinkCode | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);

  const refreshStatus = useCallback(async () => {
    if (!supabase || !userId) return null;
    const { data, error } = await supabase
      .from("profiles")
      .select("phone_number")
      .eq("id", userId)
      .maybeSingle();
    setStatusLoaded(true);
    if (error) return null;
    const phone = (data?.phone_number as string | null | undefined) ?? null;
    setPhoneNumber(phone);
    setStorePhoneNumber(phone);
    return phone;
  }, [userId]);

  // Initial load + realtime updates when the bot redeems the code.
  useEffect(() => {
    if (!supabase || !userId) return;
    void refreshStatus();
    const client = supabase;
    const channel = client
      .channel(`whatsapp-link-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "profiles", filter: `id=eq.${userId}` },
        () => void refreshStatus()
      )
      .subscribe();
    return () => {
      void client.removeChannel(channel);
    };
  }, [userId, refreshStatus]);

  // While a code is showing: tick the countdown and poll as a fallback to realtime.
  useEffect(() => {
    if (!linkCode) return;
    const tick = window.setInterval(() => setNow(Date.now()), 1000);
    const poll = window.setInterval(() => void refreshStatus(), POLL_INTERVAL_MS);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, [linkCode, refreshStatus]);

  // Linked: clear the code and celebrate once.
  useEffect(() => {
    if (phoneNumber && linkCode) {
      setLinkCode(null);
      toast.success("WhatsApp linked! You can now chat with Moniilog.");
    }
  }, [phoneNumber, linkCode]);

  const expired = linkCode ? linkCode.expiresAt <= now : false;

  async function handleGenerate() {
    if (!supabase || !userId) {
      toast.error("Sign in to link WhatsApp.");
      return;
    }
    setBusy(true);
    try {
      const response = await supabase.rpc("create_phone_link_code");
      if (response.error) throw response.error;
      const result = response.data as { code: string; expires_at: string };
      setLinkCode({ code: result.code, expiresAt: new Date(result.expires_at).getTime() });
      setNow(Date.now());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate a link code.");
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlink() {
    if (!supabase) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc("unlink_phone_number");
      if (error) throw error;
      setPhoneNumber(null);
      setStorePhoneNumber(null);
      toast.success("WhatsApp disconnected.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not disconnect WhatsApp.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied to clipboard.");
    } catch {
      toast.error("Copy failed. Type the message manually.");
    }
  }

  const deepLink = linkCode ? buildWhatsAppLinkUrl(env.whatsappBotNumber, linkCode.code) : null;

  return (
    <Card className="border-primary/20 bg-gradient-to-br from-card to-primary/5">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MessageSquare className="size-5" />
          </div>
          <div>
            <CardTitle>WhatsApp Assistant</CardTitle>
            <CardDescription>
              Track expenses, income, and check balances on WhatsApp without opening an app.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        {!userId ? (
          <p className="text-sm text-muted-foreground">Sign in to link your WhatsApp number.</p>
        ) : phoneNumber ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400" />
              <div>
                <p className="font-semibold text-emerald-700 dark:text-emerald-300">WhatsApp Linked</p>
                <p className="text-sm text-muted-foreground">Connected to {phoneNumber}</p>
              </div>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" disabled={busy}>
                  <Unlink className="mr-2 size-4" />
                  Disconnect
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Disconnect WhatsApp?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Messages from {phoneNumber} will no longer be recorded in your ledger. Your existing
                    transactions stay. You can link again anytime.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => void handleUnlink()}>Disconnect</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        ) : linkCode && !expired ? (
          <div className="rounded-xl border border-primary/30 bg-primary/10 p-5 text-center">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Your 6-Digit Linking Code
            </p>
            <p className="my-2 font-mono text-3xl font-extrabold tracking-widest text-primary">{linkCode.code}</p>
            <p className="text-xs text-muted-foreground">
              Send <span className="font-mono font-semibold text-foreground">LINK {linkCode.code}</span> to the
              Moniilog WhatsApp bot. Expires in {formatRemaining(linkCode.expiresAt - now)}.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {deepLink && (
                <Button asChild>
                  <a href={deepLink} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="mr-2 size-4" />
                    Open WhatsApp
                  </a>
                </Button>
              )}
              <Button variant="outline" onClick={() => void handleCopy(`LINK ${linkCode.code}`)}>
                <Copy className="mr-2 size-4" />
                Copy message
              </Button>
            </div>
            <p className="mt-3 flex items-center justify-center gap-2 text-xs text-muted-foreground">
              <RefreshCw className="size-3 animate-spin" />
              Waiting for WhatsApp…
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            <p className="text-sm text-muted-foreground">
              {expired
                ? "That code expired. Generate a new one to continue."
                : "Generate a code, then send it to the Moniilog WhatsApp bot. This page updates as soon as you're linked."}
            </p>
            <Button
              variant="outline"
              className="w-fit"
              onClick={() => void handleGenerate()}
              disabled={busy || !statusLoaded}
            >
              {busy ? "Generating..." : expired ? "Generate new code" : "Generate WhatsApp Link Code"}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
