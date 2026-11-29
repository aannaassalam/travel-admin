import {
  deleteJobConfig,
  listJobConfig,
  saveJobConfig,
  type JobCategory,
  type JobListKind
} from "@/api/functions/jobs.api";
import DeleteButton from "@/components/DeleteButton";
import LocalizedInput, { type Localized } from "@/components/Form/LocalizedInput";
import { jobError } from "@/components/jobs/shared";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { usePaged } from "@/components/Pager";
import QueryError from "@/components/QueryError";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { lz } from "@/lib/functions/localized.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react";
import { useRouter } from "next/router";
import { useState } from "react";
import { toast } from "sonner";

/** Job categories (trades) and company types: a tab each, edited in a dialog. */

const KINDS: JobListKind[] = ["categories", "company-types"];
type Entry = Pick<JobCategory, "id" | "name" | "description" | "sortOrder" | "isActive">;

export default function JobCataloguePage() {
  const router = useRouter();
  const { t } = useT();
  const asked = router.query.tab as JobListKind;
  const tab = KINDS.includes(asked) ? asked : "categories";
  return (
    <AdminLayout title={t("nav.jobs.catalogue")} description={t("jobs.cat.description")}>
      <Tabs value={tab} onValueChange={(next) => router.replace({ query: { tab: next } }, undefined, { shallow: true })}>
        <TabsList>
          <TabsTrigger value="categories">{t("jobs.cat.tab.categories")}</TabsTrigger>
          <TabsTrigger value="company-types">{t("jobs.cat.tab.companyTypes")}</TabsTrigger>
        </TabsList>
        {KINDS.map((k) => (
          <TabsContent key={k} value={k} className="mt-3">
            <ListTab kind={k} />
          </TabsContent>
        ))}
      </Tabs>
    </AdminLayout>
  );
}

function ListTab({ kind }: { kind: JobListKind }) {
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("jobs:write");
  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["jobs-config", kind],
    queryFn: () => listJobConfig(kind) as Promise<Entry[]>,
    refetchOnMount: "always"
  });
  const { rows, pager } = usePaged(data);
  const [editing, setEditing] = useState<{ entry?: Entry } | null>(null);
  const isCat = kind === "categories";
  const columns = canWrite ? 4 : 3;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm text-muted-foreground">{isCat ? t("jobs.cat.intro.categories") : t("jobs.cat.intro.companyTypes")}</p>
        {canWrite ? (
          <Button size="sm" className="ms-auto gap-2" onClick={() => setEditing({})}>
            <Plus className="size-4" />
            {isCat ? t("jobs.cat.add.categories") : t("jobs.cat.add.companyTypes")}
          </Button>
        ) : null}
      </div>
      {isError ? (
        <QueryError error={error} onRetry={() => refetch()} />
      ) : (
        <div className="overflow-x-auto rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.name")}</TableHead>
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
                    {t("jobs.cat.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((e) => (
                  <TableRow key={e.id} className={e.isActive ? "" : "opacity-60"}>
                    <TableCell className="whitespace-normal">
                      <p className="font-medium">{lz(e.name)}</p>
                      {isCat && lz(e.description) ? (
                        <p className="max-w-xl text-xs text-muted-foreground">{lz(e.description)}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{e.sortOrder}</TableCell>
                    <TableCell>
                      <Badge variant={e.isActive ? "secondary" : "outline"}>
                        {e.isActive ? t("vs.cat.active") : t("vs.cat.off")}
                      </Badge>
                    </TableCell>
                    {canWrite ? (
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" title={t("common.edit")} onClick={() => setEditing({ entry: e })}>
                            <Pencil className="size-4" />
                          </Button>
                          <DeleteButton
                            permission="jobs:delete"
                            what={t("vs.cat.deleteWhat", { name: lz(e.name) })}
                            consequence={t("jobs.cat.deleteConsequence")}
                            onDelete={() => deleteJobConfig(kind, e.id)}
                            onDeleted={() => refetch()}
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
      {editing ? <EntryDialog kind={kind} entry={editing.entry} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

function EntryDialog({ kind, entry, onClose }: { kind: JobListKind; entry?: Entry; onClose: () => void }) {
  const { t } = useT();
  const isCat = kind === "categories";
  const [name, setName] = useState<Localized>(entry?.name ?? {});
  const [description, setDescription] = useState<Localized>(entry?.description ?? {});
  const [sortOrder, setSortOrder] = useState(String(entry?.sortOrder ?? 0));
  const [isActive, setIsActive] = useState(entry?.isActive ?? true);

  const { mutate: save, isPending } = useMutation({
    mutationFn: () =>
      saveJobConfig(kind, entry?.id, {
        name,
        ...(isCat ? { description } : {}),
        sortOrder: Number(sortOrder) || 0,
        isActive
      }),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("jobs.saved"));
      onClose();
    },
    onError: (e) => toast.error(jobError(e, t, t("inv.restaurant.saveFailed")))
  });

  const addLabel = isCat ? t("jobs.cat.add.categories") : t("jobs.cat.add.companyTypes");
  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{entry ? t("vs.cat.editTitle", { name: lz(entry.name) }) : addLabel}</DialogTitle>
          <DialogDescription>{isCat ? t("jobs.cat.intro.categories") : t("jobs.cat.intro.companyTypes")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <LocalizedInput label={t("common.name")} required maxLength={120} value={name} onChange={setName} />
          </div>
          {isCat ? (
            <div className="sm:col-span-2">
              <LocalizedInput
                label={t("jobs.f.description")}
                multiline
                maxLength={1000}
                value={description}
                onChange={setDescription}
              />
            </div>
          ) : null}
          <div>
            <Label className="text-xs">{t("vs.cat.order")}</Label>
            <Input type="number" step={1} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </div>
          <label className="flex items-center gap-3 self-end text-sm">
            <Switch checked={isActive} onCheckedChange={setIsActive} />
            {t("jobs.cat.activeSwitch")}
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
