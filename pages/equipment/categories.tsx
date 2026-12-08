import {
  deleteEquipmentCategory,
  saveEquipmentCategory,
  type EquipmentCategory
} from "@/api/functions/equipment.api";
import DeleteButton from "@/components/DeleteButton";
import AssetImage from "@/components/Form/AssetImage";
import ImageUploader from "@/components/Form/ImageUploader";
import LocalizedInput, { type Localized } from "@/components/Form/LocalizedInput";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { usePaged } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import { message } from "@/components/Transfers/transfers.lib";
import { useEquipmentCategories } from "@/components/equipment/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { lz } from "@/lib/functions/localized.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

/** Generators, light towers, scaffolding…: what customers browse equipment by. Edited in a dialog. */
export default function EquipmentCategoriesPage() {
  const { t } = useT();
  const queryClient = useQueryClient();
  const { can } = useCan();
  const canWrite = can("inventory:write");
  const { data, isLoading, isError, error, refetch } = useEquipmentCategories();
  const items = [...(data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const { rows, pager } = usePaged(items);
  const [editing, setEditing] = useState<{ category?: EquipmentCategory } | null>(null);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["equipment-categories"] });
  const columns = 4 + (canWrite ? 1 : 0);

  return (
    <AdminLayout title={t("nav.equipment.categories")} description={t("eq.cat.description")}>
      <div className="flex flex-col gap-4">
        {canWrite ? (
          <div className="flex justify-end">
            <Button size="sm" className="gap-2" onClick={() => setEditing({})}>
              <Plus className="size-4" />
              {t("eq.cat.add")}
            </Button>
          </div>
        ) : null}

        {isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("nav.equipment.items")}</TableHead>
                  <TableHead className="text-end">{t("vs.cat.order")}</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                  {canWrite ? <TableHead className="text-end">{t("common.actions")}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-muted-foreground">
                      {t("common.loading")}
                    </TableCell>
                  </TableRow>
                ) : !rows.length ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-sm text-muted-foreground">
                      {t("eq.cat.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((c) => (
                    <TableRow key={c.id} className={c.isActive ? "" : "opacity-60"}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <AssetImage
                            src={c.image}
                            className="size-9 shrink-0"
                            title={c.image ? undefined : t("inv.list.noImage")}
                          />
                          <span className="font-medium">{lz(c.name)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        <Link href={`/equipment?category=${c.id}`} className="underline-offset-2 hover:underline">
                          {t("eq.cat.count", { n: c.equipmentCount ?? 0 })}
                        </Link>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">{c.sortOrder}</TableCell>
                      <TableCell>
                        <Badge variant={c.isActive ? "secondary" : "outline"}>
                          {c.isActive ? t("vs.cat.active") : t("vs.cat.off")}
                        </Badge>
                      </TableCell>
                      {canWrite ? (
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              title={t("common.edit")}
                              aria-label={t("vs.cat.editTitle", { name: lz(c.name) })}
                              onClick={() => setEditing({ category: c })}
                            >
                              <Pencil className="size-4" />
                            </Button>
                            <DeleteButton
                              permission="inventory:delete"
                              what={t("vs.cat.deleteWhat", { name: lz(c.name) })}
                              consequence={t("eq.cat.deleteConsequence")}
                              onDelete={() => deleteEquipmentCategory(c.id)}
                              onDeleted={refresh}
                            />
                          </div>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager {...pager} />
      </div>

      {editing ? <CategoryDialog category={editing.category} onClose={() => setEditing(null)} /> : null}
    </AdminLayout>
  );
}

function CategoryDialog({ category, onClose }: { category?: EquipmentCategory; onClose: () => void }) {
  const { t } = useT();
  const [name, setName] = useState<Localized>(category?.name ?? {});
  const [image, setImage] = useState<string[]>(category?.image ? [category.image] : []);
  const [sortOrder, setSortOrder] = useState(String(category?.sortOrder ?? 0));
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  // The list reloads by itself (MutationCache).
  const { mutate: save, isPending } = useMutation({
    mutationFn: () =>
      saveEquipmentCategory(category?.id, {
        name,
        // "" takes the picture away.
        image: image[0] ?? "",
        sortOrder: Number(sortOrder) || 0,
        isActive
      }),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(category ? t("vs.saved") : t("vs.cat.added"));
      onClose();
    },
    onError: (e) => toast.error(message(e, t("inv.restaurant.saveFailed")))
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {category ? t("vs.cat.editTitle", { name: lz(category.name) }) : t("eq.cat.add")}
          </DialogTitle>
          <DialogDescription>{t("eq.cat.description")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <LocalizedInput
              label={t("common.name")}
              required
              value={name}
              onChange={setName}
              placeholder="Groupes électrogènes"
            />
          </div>
          <div className="sm:col-span-2">
            <ImageUploader label={t("eq.cat.image")} folder="equipment" single value={image} onChange={setImage} />
          </div>
          <div>
            <Label className="text-xs">{t("vs.cat.order")}</Label>
            <Input type="number" step={1} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </div>
          <label className="flex items-center gap-3 self-end pb-2 text-sm">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            {t("vs.cat.active")}
          </label>
        </div>
        <DialogFooter>
          <Button variant="ghost" disabled={isPending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={isPending || !name.fr?.trim()} onClick={() => save()}>
            {isPending ? t("inv.restaurant.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
