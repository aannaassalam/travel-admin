import { ISSUE_STATUSES, listIssues, type EquipmentIssue, type IssueStatus } from "@/api/functions/equipment.api";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { PAGE_SIZE, usePage } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import IssueDialog, { customerOf, orderOf } from "@/components/equipment/IssueDialog";
import { nameOf } from "@/components/equipment/shared";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useDebounce } from "@/hooks/utils/useDebounce";
import { formatDateTime } from "@/lib/functions/format.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Camera, Search } from "lucide-react";
import { useRouter } from "next/router";
import { useState } from "react";

/** The customers' reports on equipment they rented, by status; a row opens it. */
export default function EquipmentIssuesPage() {
  const router = useRouter();
  const { t } = useT();
  const asked = router.query.status as IssueStatus;
  const status = ISSUE_STATUSES.includes(asked) ? asked : "OPEN";
  const [q, setQ] = useState("");
  const term = useDebounce(q.trim(), 300);
  const [page, setPage] = usePage(`${status}|${term}`);
  const params = { status, q: term, page, limit: PAGE_SIZE };
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["equipment-issues", params],
    queryFn: () => listIssues(params),
    refetchOnMount: "always",
    placeholderData: keepPreviousData
  });
  const [opened, setOpened] = useState<EquipmentIssue | null>(null);
  const columns = 5;

  return (
    <AdminLayout title={t("nav.equipment.issues")} description={t("eq.issues.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            value={status}
            onValueChange={(next) => router.replace({ query: { status: next } }, undefined, { shallow: true })}
          >
            <TabsList>
              {ISSUE_STATUSES.map((s) => (
                <TabsTrigger key={s} value={s}>
                  {t(`eq.issue.status.${s}` as TranslationKey)}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="relative min-w-48 max-w-sm flex-1">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("eq.issues.search")}
              aria-label={t("eq.issues.search")}
              className="ps-9"
            />
          </div>
        </div>

        {isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : (
          <div
            aria-busy={isPlaceholderData || undefined}
            className={cn("overflow-x-auto rounded-lg border bg-background", isPlaceholderData && "opacity-60")}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("eq.issues.reported")}</TableHead>
                  <TableHead>{t("nav.equipment.items")}</TableHead>
                  <TableHead>{t("eq.issues.booking")}</TableHead>
                  <TableHead>{t("book.customer")}</TableHead>
                  <TableHead>{t("eq.issues.problem")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody inert={isPlaceholderData || undefined}>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-muted-foreground">
                      {t("common.loading")}
                    </TableCell>
                  </TableRow>
                ) : !data?.items.length ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-sm text-muted-foreground">
                      {term ? t("common.noResults") : t("eq.issues.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  data.items.map((i) => (
                    <TableRow key={i.id} className="cursor-pointer" onClick={() => setOpened(i)}>
                      <TableCell className="whitespace-nowrap text-sm">{formatDateTime(i.createdAt)}</TableCell>
                      <TableCell className="font-medium">
                        {/* A real button, so the row opens from the keyboard too. */}
                        <button type="button" className="text-start hover:underline" onClick={() => setOpened(i)}>
                          {nameOf(i.equipment) || "—"}
                        </button>
                      </TableCell>
                      <TableCell className="font-mono text-xs" dir="ltr">
                        {orderOf(i).reference ?? "—"}
                      </TableCell>
                      <TableCell className="text-sm">{customerOf(i)?.name || "—"}</TableCell>
                      <TableCell className="max-w-md">
                        <p className="line-clamp-2 text-sm">{i.description}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          {i.replacementRequested ? (
                            <Badge
                              variant="secondary"
                              className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                            >
                              {t("eq.issue.replacementRequested")}
                            </Badge>
                          ) : null}
                          {i.photos?.length ? (
                            <span className="inline-flex items-center gap-1">
                              <Camera className="size-3.5" />
                              {i.photos.length}
                            </span>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager
          page={page}
          total={data?.total ?? 0}
          onPage={setPage}
          noun={t("eq.issue.one")}
          plural={t("eq.issue.other")}
        />
      </div>
      {opened ? <IssueDialog issue={opened} onClose={() => setOpened(null)} /> : null}
    </AdminLayout>
  );
}
