import { useMemo, useState } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { RowList } from "@/components/data-display/row-list";
import { DateFields } from "@/components/forms/date-fields";
import { FieldShell } from "@/components/forms/field-shell";
import { PageShell } from "@/components/layout/page-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { accountsRepository } from "@/db/repositories/accounts-repository";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { defaultHistoryFilters, filterHistory, historyRepository } from "@/db/repositories/history-repository";
import { EntryRow } from "@/features/transactions/entry-row";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { useSettings } from "@/hooks/use-settings";
import { useLiveQuery } from "@/lib/live-query";
import { cn } from "@/lib/utils";
import type { Account, Category, HistoryFilters, LedgerHistoryItem } from "@/types";
import { formatDay } from "@/utils/formatting";

const PAGE_SIZE = 100;

function groupByDay(items: LedgerHistoryItem[]) {
  const days = new Map<string, LedgerHistoryItem[]>();
  for (const item of items) {
    const day = days.get(item.day);
    if (day) day.push(item);
    else days.set(item.day, [item]);
  }
  return [...days];
}

export function TransactionsPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const [params, setParams] = useSearchParams();
  const isDesktop = useIsDesktop();
  const [isFiltering, setIsFiltering] = useState(false);
  const [shownCount, setShownCount] = useState(PAGE_SIZE);

  // Kept in the address, so coming back from an entry finds the same list.
  const filters = useMemo((): HistoryFilters => {
    const read = <K extends keyof HistoryFilters>(name: string, key: K) =>
      (params.get(name) ?? defaultHistoryFilters[key]) as HistoryFilters[K];
    return {
      query: read("q", "query"),
      type: read("type", "type"),
      categoryId: read("category", "categoryId"),
      accountId: read("account", "accountId"),
      range: read("range", "range"),
      startDate: read("from", "startDate"),
      endDate: read("to", "endDate")
    };
  }, [params]);

  function applyFilters(next: HistoryFilters) {
    const values = {
      q: next.query,
      type: next.type,
      category: next.categoryId,
      account: next.accountId,
      range: next.range,
      from: next.range === "custom" ? next.startDate : "",
      to: next.range === "custom" ? next.endDate : ""
    };
    setParams(Object.fromEntries(Object.entries(values).filter(([, value]) => value && value !== "all")), {
      replace: true
    });
    setShownCount(PAGE_SIZE);
  }

  const data = useLiveQuery(async () => {
    const [items, accounts, categories] = await Promise.all([
      historyRepository.listAll(),
      accountsRepository.listActive(),
      categoriesRepository.listActive()
    ]);
    return { items, accounts, categories };
  }, [settings?.userId]);

  const matches = useMemo(() => (data ? filterHistory(data.items, filters) : []), [data, filters]);
  const options = { accounts: data?.accounts ?? [], categories: data?.categories ?? [] };
  const activeFilters = [filters.type, filters.categoryId, filters.accountId, filters.range].filter(
    (value) => value !== "all"
  ).length;

  return (
    <PageShell title={t("history")}>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <div className="flex gap-2" data-tour="history">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label={t("search")}
                placeholder={t("search")}
                className="pl-10"
                value={filters.query}
                onChange={(event) => applyFilters({ ...filters, query: event.target.value })}
              />
            </div>
            {isDesktop ? null : (
              <Button
                variant="outline"
                className={cn("h-11 w-11 shrink-0 px-0", activeFilters > 0 && "w-auto border-primary bg-primary/10 px-3 text-primary")}
                aria-label={activeFilters > 0 ? `${t("filter")} (${activeFilters})` : t("filter")}
                title={t("filter")}
                onClick={() => setIsFiltering(true)}
              >
                <SlidersHorizontal className="size-5" />
                {activeFilters > 0 ? activeFilters : null}
              </Button>
            )}
          </div>

          {!data ? (
            <div role="status" aria-label={t("loading")} className="h-64 animate-pulse rounded-xl bg-muted" />
          ) : data.items.length === 0 ? (
            <Empty title={t("noHistoryYet")} body={t("recentEmpty")} />
          ) : matches.length === 0 ? (
            <Empty title={t("noMatchingRecords")} body={t("noMatchingRecordsMessage")}>
              <Button variant="outline" className="mt-3 text-primary" onClick={() => applyFilters(defaultHistoryFilters)}>
                {t("resetFilters")}
              </Button>
            </Empty>
          ) : (
            <>
              {groupByDay(matches.slice(0, shownCount)).map(([day, items]) => (
                <section key={day}>
                  <h2 className="mb-1.5 text-xs font-medium tracking-normal text-muted-foreground first-letter:uppercase">
                    {formatDay(day, { long: true })}
                  </h2>
                  <RowList>
                    {items.map((item) => (
                      <EntryRow key={item.id} item={item} />
                    ))}
                  </RowList>
                </section>
              ))}
              {matches.length > shownCount ? (
                <Button variant="outline" className="text-primary" onClick={() => setShownCount(shownCount + PAGE_SIZE)}>
                  {t("showMore")}
                </Button>
              ) : null}
            </>
          )}
        </div>
        {isDesktop ? <FilterPanel {...options} filters={filters} onApply={applyFilters} /> : null}
      </div>

      <FilterDialog
        key={String(isFiltering)}
        open={isFiltering && !isDesktop}
        filters={filters}
        {...options}
        onApply={(next) => {
          applyFilters(next);
          setIsFiltering(false);
        }}
        onClose={() => setIsFiltering(false)}
      />
    </PageShell>
  );
}

function Empty({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/50 px-4 py-8 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{body}</p>
      {children}
    </div>
  );
}

interface FilterOptions {
  accounts: Account[];
  categories: Category[];
}

interface FilterFieldsProps extends FilterOptions {
  value: HistoryFilters;
  onChange: (updates: Partial<HistoryFilters>) => void;
}

function FilterFields({ value, accounts, categories, onChange: change }: FilterFieldsProps) {
  const { t } = useTranslation();
  const shownCategories = categories.filter((category) => value.type === "all" || category.type === value.type);

  return (
    <>
      <FieldShell label={t("type")} htmlFor="filterType">
        <NativeSelect
          id="filterType"
          value={value.type}
          onChange={(event) => change({ type: event.target.value as HistoryFilters["type"], categoryId: "all" })}
        >
          <option value="all">{t("all")}</option>
          <option value="expense">{t("expenses")}</option>
          <option value="income">{t("income")}</option>
          <option value="transfer">{t("transfers")}</option>
        </NativeSelect>
      </FieldShell>
      {value.type === "transfer" ? null : (
        <FieldShell label={t("category")} htmlFor="filterCategory">
          <NativeSelect
            id="filterCategory"
            value={value.categoryId}
            onChange={(event) => change({ categoryId: event.target.value })}
          >
            <option value="all">{t("allCategories")}</option>
            {shownCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </NativeSelect>
        </FieldShell>
      )}
      <FieldShell label={t("account")} htmlFor="filterAccount">
        <NativeSelect
          id="filterAccount"
          value={value.accountId}
          onChange={(event) => change({ accountId: event.target.value })}
        >
          <option value="all">{t("allAccounts")}</option>
          {accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.name}
            </option>
          ))}
        </NativeSelect>
      </FieldShell>
      <FieldShell label={t("dates")} htmlFor="filterRange">
        <NativeSelect
          id="filterRange"
          value={value.range}
          onChange={(event) => change({ range: event.target.value as HistoryFilters["range"] })}
        >
          <option value="all">{t("dateAllTime")}</option>
          <option value="today">{t("dateToday")}</option>
          <option value="7d">{t("dateLast7Days")}</option>
          <option value="30d">{t("dateLast30Days")}</option>
          <option value="custom">{t("chooseDates")}</option>
        </NativeSelect>
      </FieldShell>
      {value.range === "custom" ? (
        <DateFields
          start={value.startDate}
          end={value.endDate}
          onChange={({ start, end }) =>
            change({ ...(start !== undefined && { startDate: start }), ...(end !== undefined && { endDate: end }) })
          }
        />
      ) : null}
    </>
  );
}

interface FilterProps extends FilterOptions {
  filters: HistoryFilters;
  onApply: (filters: HistoryFilters) => void;
}

/** On a computer the filters stay beside the list and work as soon as they change. */
function FilterPanel({ filters, onApply, ...options }: FilterProps) {
  const { t } = useTranslation();
  return (
    <aside
      aria-label={t("filter")}
      className="sticky top-8 grid gap-4 rounded-xl border border-border/70 bg-card p-4"
    >
      <h2 className="text-sm font-medium tracking-normal">{t("filter")}</h2>
      <FilterFields {...options} value={filters} onChange={(updates) => onApply({ ...filters, ...updates })} />
      <Button
        variant="ghost"
        className="text-primary"
        onClick={() => onApply({ ...defaultHistoryFilters, query: filters.query })}
      >
        {t("resetFilters")}
      </Button>
    </aside>
  );
}

function FilterDialog({ open, filters, onApply, onClose, ...options }: FilterProps & { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(filters);

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("filter")}</DialogTitle>
          <DialogDescription className="sr-only">{t("apply")}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            onApply(draft);
          }}
        >
          <FilterFields
            {...options}
            value={draft}
            onChange={(updates) => setDraft((current) => ({ ...current, ...updates }))}
          />
          <Button type="submit" size="lg">
            {t("apply")}
          </Button>
          <Button type="button" variant="ghost" className="text-primary" onClick={() => onApply({ ...defaultHistoryFilters, query: filters.query })}>
            {t("resetFilters")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
