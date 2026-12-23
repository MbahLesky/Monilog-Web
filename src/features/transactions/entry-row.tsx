import { ArrowRightLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { Row } from "@/components/data-display/row-list";
import { getCategoryIcon } from "@/lib/category-icons";
import { ROUTES } from "@/routes/route-constants";
import type { LedgerHistoryItem } from "@/types";
import { formatAmount, formatDay } from "@/utils/formatting";

const SIGNS = { income: "+", expense: "-", transfer: "" };

/** One line of the ledger. Pressing it opens the entry to change or delete it. */
export function EntryRow({ item, showDay = false }: { item: LedgerHistoryItem; showDay?: boolean }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const isTransfer = item.type === "transfer";
  const details = [
    showDay ? formatDay(item.day) : null,
    isTransfer ? null : item.accountName,
    item.description
  ].filter(Boolean);

  return (
    <Row
      icon={isTransfer ? ArrowRightLeft : getCategoryIcon(item.categoryIconKey, item.type as "income" | "expense")}
      title={
        isTransfer
          ? t("transferFromTo", { from: item.accountName, to: item.toAccountName })
          : (item.categoryName ?? t("noCategory"))
      }
      subtitle={details.join(", ") || (isTransfer ? t("transfer") : undefined)}
      value={`${SIGNS[item.type]}${formatAmount(item.amount)}`}
      valueClassName={item.type === "income" ? "text-primary" : item.type === "expense" ? "text-danger" : undefined}
      onClick={() => navigate(editPath(item))}
    />
  );
}

function editPath(item: LedgerHistoryItem) {
  const params = new URLSearchParams({ edit: item.id });
  if (item.type === "transfer") params.set("type", "transfer");
  return `${ROUTES.addTransaction}?${params.toString()}`;
}
