import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { settingsRepository } from "@/db/repositories/settings-repository";
import { transactionsRepository } from "@/db/repositories/transactions-repository";
import { ROUTES } from "@/routes/route-constants";
import { notificationService } from "@/services/notification-service";
import { toDateInputValue } from "@/utils/date-utils";

const LAST_REMINDER_KEY = "moniilog_last_reminder";
const CHECK_EVERY_MS = 60_000;

/** Browsers can't wake a closed page, so this reminds only while Moniilog is open. */
export function useDailyReminder() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  useEffect(() => {
    let isActive = true;

    async function check() {
      const { enabled, reminderTime } = await settingsRepository.getNotificationPreferences();
      const now = new Date();
      const today = toDateInputValue(now);
      const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      if (!enabled || time < (reminderTime || "20:00") || localStorage.getItem(LAST_REMINDER_KEY) === today) return;

      const transactions = await transactionsRepository.listActive();
      if (!isActive) return;
      localStorage.setItem(LAST_REMINDER_KEY, today);
      if (transactions.some((transaction) => transaction.transactionDate === today)) return;

      const message = t("notificationTitleTwo");
      notificationService.show(message);
      toast(message, {
        duration: 15_000,
        action: { label: t("navAdd"), onClick: () => navigate(ROUTES.addTransaction) }
      });
    }

    const run = () => void check().catch(() => undefined);
    run();
    const timer = window.setInterval(run, CHECK_EVERY_MS);
    return () => {
      isActive = false;
      window.clearInterval(timer);
    };
  }, [navigate, t]);
}
