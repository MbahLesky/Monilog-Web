import type { ReactNode } from "react";
import {
  ArrowUpDown,
  Bell,
  CircleDollarSign,
  Lightbulb,
  MessageSquareText,
  Palette,
  Repeat,
  Tag,
  Target,
  User,
  Wallet,
  type LucideIcon
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { BudgetManager } from "@/components/budget/budget-manager";
import { Row, RowList, SectionTitle } from "@/components/data-display/row-list";
import { PageShell } from "@/components/layout/page-shell";
import { RecurringManager } from "@/components/recurring/recurring-manager";
import { WhatsAppLinkCard } from "@/components/settings/whatsapp-link-card";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { AccountsSection } from "@/features/settings/accounts-section";
import {
  CurrencySection,
  DataSection,
  HelpSection,
  LookSection,
  ReminderSection
} from "@/features/settings/app-sections";
import { CategoriesSection } from "@/features/settings/categories-section";
import { ProfileSection } from "@/features/settings/profile-section";
import { SETTINGS_SECTIONS, settingsPath, type SettingsSection } from "@/features/settings/settings-sections";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useSettings } from "@/hooks/use-settings";
import { APP_BUILD, APP_VERSION } from "@/lib/constants";
import { useLiveQuery } from "@/lib/live-query";
import { ROUTES } from "@/routes/route-constants";
import { useAuthStore } from "@/store/auth-store";
import type { AppSettings } from "@/types";
import { getCurrencySymbol } from "@/utils/formatting";

const SECTIONS: Record<
  SettingsSection,
  { icon: LucideIcon; title: string; render: (settings: AppSettings) => ReactNode }
> = {
  profile: { icon: User, title: "profile", render: (settings) => <ProfileSection settings={settings} /> },
  accounts: { icon: Wallet, title: "accounts", render: (settings) => <AccountsSection settings={settings} /> },
  categories: { icon: Tag, title: "categories", render: (settings) => <CategoriesSection settings={settings} /> },
  currency: {
    icon: CircleDollarSign,
    title: "currency",
    render: (settings) => <CurrencySection settings={settings} />
  },
  budgets: { icon: Target, title: "budgets", render: () => <BudgetManager /> },
  repeating: { icon: Repeat, title: "repeating", render: () => <RecurringManager /> },
  reminder: { icon: Bell, title: "dailyReminder", render: () => <ReminderSection /> },
  whatsapp: { icon: MessageSquareText, title: "whatsapp", render: () => <WhatsAppLinkCard /> },
  look: { icon: Palette, title: "languageAndTheme", render: (settings) => <LookSection settings={settings} /> },
  data: { icon: ArrowUpDown, title: "importExportBackup", render: () => <DataSection /> },
  help: { icon: Lightbulb, title: "helpAndTour", render: () => <HelpSection /> }
};

export function SettingsPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const settings = useSettings();
  const profile = useAuthStore((state) => state.profile);
  const isSignedIn = useAuthStore((state) => Boolean(state.user));
  const accounts = useLiveQuery(() => accountsRepository.listActive(), [settings?.userId]);
  const reminder = useLiveQuery(() => settingsRepository.getNotificationPreferences(), []);

  const isDesktop = useIsDesktop();
  const openSection = SETTINGS_SECTIONS.find((item) => item === params.get("section"));
  // A computer has room for the list and a page side by side, so one is always open.
  const section = openSection ?? (isDesktop ? "profile" : undefined);

  if (!settings) return <PageShell title={t("settings")}>{null}</PageShell>;

  if (section && !isDesktop) {
    const { title, render } = SECTIONS[section];
    return (
      <PageShell title={t(title)} onBack={() => navigate(ROUTES.settings)}>
        {render(settings)}
      </PageShell>
    );
  }

  const row = (id: SettingsSection, extra: { title?: string; subtitle?: string; hint?: ReactNode } = {}) => (
    <Row
      icon={SECTIONS[id].icon}
      title={extra.title || t(SECTIONS[id].title)}
      subtitle={extra.subtitle}
      onClick={() => navigate(settingsPath(id))}
      value={extra.hint}
      valueClassName="text-xs font-normal text-muted-foreground"
      opens
      isActive={isDesktop && id === section}
    />
  );

  const version = t("version", { version: APP_VERSION, build: APP_BUILD });

  const list = (
    <>
      <RowList>
        {row("profile", {
          title: settings.displayName || (profile?.name ?? undefined),
          subtitle: isSignedIn ? (profile?.email ?? undefined) : t("guestProfileSubtitle")
        })}
      </RowList>

      <section data-tour="settings">
        <SectionTitle>{t("yourMoney")}</SectionTitle>
        <RowList>
          {row("accounts", { hint: accounts?.length })}
          {row("categories")}
          {row("currency", { hint: getCurrencySymbol(settings.currencyCode) })}
          {row("budgets")}
          {row("repeating")}
        </RowList>
      </section>

      <section>
        <SectionTitle>{t("appSection")}</SectionTitle>
        <RowList>
          {row("reminder", { hint: reminder?.enabled ? (reminder.reminderTime ?? undefined) : t("off") })}
          {isSignedIn ? row("whatsapp", { hint: t(profile?.phoneNumber ? "linked" : "link") }) : null}
          {row("look")}
        </RowList>
      </section>

      <section>
        <SectionTitle>{t("yourData")}</SectionTitle>
        <RowList>{row("data")}</RowList>
      </section>

      <RowList>{row("help")}</RowList>

      <button
        type="button"
        className="mx-auto rounded-md px-3 py-2 text-xs text-muted-foreground hover:text-foreground"
        onClick={() => {
          navigator.clipboard
            ?.writeText(`Moniilog Web ${APP_VERSION} (${APP_BUILD})`)
            .then(() => toast.success(t("versionCopied")))
            .catch(() => undefined);
        }}
      >
        {version}
      </button>
    </>
  );

  if (!section) return <PageShell title={t("settings")}>{list}</PageShell>;

  return (
    <PageShell title={t("settings")}>
      <div className="grid grid-cols-[20rem_minmax(0,1fr)] items-start gap-8">
        <div className="grid gap-4">{list}</div>
        <section key={section} aria-labelledby="settings-section" className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
          <h2 id="settings-section" className="text-lg font-semibold leading-8">
            {t(SECTIONS[section].title)}
          </h2>
          {SECTIONS[section].render(settings)}
        </section>
      </div>
    </PageShell>
  );
}
