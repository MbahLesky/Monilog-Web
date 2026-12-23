import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Copy, ExternalLink, LoaderCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
  const { t } = useTranslation();
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [linkCode, setLinkCode] = useState<LinkCode | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [isUnlinking, setIsUnlinking] = useState(false);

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
      toast.success(t("whatsappLinkedToast"));
    }
  }, [phoneNumber, linkCode, t]);

  const expired = linkCode ? linkCode.expiresAt <= now : false;

  async function handleGenerate() {
    if (!supabase || !userId) return;
    setBusy(true);
    try {
      const response = await supabase.rpc("create_phone_link_code");
      if (response.error) throw response.error;
      const result = response.data as { code: string; expires_at: string };
      setLinkCode({ code: result.code, expiresAt: new Date(result.expires_at).getTime() });
      setNow(Date.now());
    } catch {
      toast.error(t("saveFailed"));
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
      toast.success(t("whatsappUnlinkedToast"));
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  }

  const deepLink = linkCode ? buildWhatsAppLinkUrl(env.whatsappBotNumber, linkCode.code) : null;

  if (!userId) return <p className="text-sm text-muted-foreground">{t("whatsappNeedsAccount")}</p>;

  if (phoneNumber) {
    return (
      <>
        <p className="flex items-center gap-3 rounded-xl bg-primary/10 p-3.5 text-sm">
          <CheckCircle2 className="size-5 shrink-0 text-primary" />
          {t("whatsappConnectedTo", { phone: phoneNumber })}
        </p>
        <Button
          variant="outline"
          size="lg"
          className="text-danger"
          disabled={busy}
          onClick={() => setIsUnlinking(true)}
        >
          {t("whatsappUnlink")}
        </Button>
        <ConfirmDialog
          open={isUnlinking}
          title={t("whatsappUnlinkQuestion")}
          body={t("whatsappUnlinkBody")}
          confirmLabel={t("whatsappUnlink")}
          onConfirm={() => void handleUnlink()}
          onClose={() => setIsUnlinking(false)}
        />
      </>
    );
  }

  if (linkCode && !expired) {
    return (
      <>
        <div className="rounded-xl border border-border/70 bg-card p-5 text-center">
          <p className="text-sm text-muted-foreground">{t("whatsappSendThis")}</p>
          <p className="my-2 font-mono text-2xl font-semibold text-primary">LINK {linkCode.code}</p>
          <p className="text-xs text-muted-foreground">
            {t("whatsappExpiresIn", { time: formatRemaining(linkCode.expiresAt - now) })}
          </p>
        </div>
        {deepLink ? (
          <Button asChild size="lg">
            <a href={deepLink} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" />
              {t("whatsappOpen")}
            </a>
          </Button>
        ) : null}
        <Button
          variant="outline"
          size="lg"
          className="text-primary"
          onClick={() => void handleCopy(`LINK ${linkCode.code}`)}
        >
          <Copy className="size-4" />
          {t("whatsappCopy")}
        </Button>
        <p role="status" className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <LoaderCircle className="size-3 animate-spin" />
          {t("whatsappWaiting")}
        </p>
      </>
    );
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">{t(expired ? "whatsappExpired" : "whatsappIntro")}</p>
      <Button size="lg" isLoading={busy} disabled={!statusLoaded} onClick={() => void handleGenerate()}>
        {t("whatsappGetCode")}
      </Button>
    </>
  );
}
