import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Row, RowList } from "@/components/data-display/row-list";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { categoriesRepository } from "@/db/repositories/categories-repository";
import { getCategoryIcon } from "@/lib/category-icons";
import { useLiveQuery } from "@/lib/live-query";
import type { AppSettings, Category, TransactionType } from "@/types";

export function CategoriesSection({ settings }: { settings: AppSettings }) {
  const { t } = useTranslation();
  const all = useLiveQuery(() => categoriesRepository.listActive(), [settings.userId]);
  const [type, setType] = useState<TransactionType>("expense");
  const [newName, setNewName] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [deleting, setDeleting] = useState<Category | null>(null);

  if (!all) return null;
  const categories = all.filter((category) => category.type === type);

  async function add() {
    const name = newName.trim();
    if (!name) return void toast.error(t("enterCategoryName"));
    if (categories.some((category) => category.name.trim().toLowerCase() === name.toLowerCase())) {
      return void toast.error(t("categoryExists"));
    }
    setIsAdding(true);
    try {
      await categoriesRepository.createCategory({ name, type });
      setNewName("");
    } catch {
      toast.error(t("saveFailed"));
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <>
      <Segmented<TransactionType>
        label={t("type")}
        value={type}
        options={[
          { value: "expense", label: t("expense") },
          { value: "income", label: t("income") }
        ]}
        onChange={setType}
      />
      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <Input
          aria-label={t("categoryName")}
          placeholder={t("newCategory")}
          maxLength={40}
          value={newName}
          onChange={(event) => setNewName(event.target.value)}
        />
        <Button type="submit" className="h-11 shrink-0" isLoading={isAdding}>
          <Plus className="size-4" />
          {t("navAdd")}
        </Button>
      </form>
      <RowList>
        {categories.map((category) => (
          <Row key={category.id} icon={getCategoryIcon(category.iconKey, category.type)} title={category.name}>
            {category.isDefault ? null : (
              <Button
                variant="ghost"
                size="icon"
                aria-label={`${t("delete")}: ${category.name}`}
                onClick={() => setDeleting(category)}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </Row>
        ))}
      </RowList>
      <ConfirmDialog
        open={Boolean(deleting)}
        title={t("deleteNamed", { name: deleting?.name })}
        body={t("deleteCategoryBody")}
        confirmLabel={t("delete")}
        onConfirm={() => {
          if (deleting) categoriesRepository.softDelete(deleting.id).catch(() => toast.error(t("saveFailed")));
        }}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
