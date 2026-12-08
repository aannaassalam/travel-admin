import { listJobCompanies, type JobCompany } from "@/api/functions/jobs.api";
import AssetImage from "@/components/Form/AssetImage";
import CompanyDialog from "@/components/jobs/CompanyDialog";
import { refId, refName, useJobLists } from "@/components/jobs/shared";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { usePaged } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { useQuery } from "@tanstack/react-query";
import { Check, Pencil, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/**
 * The companies postings are for (round 12), under the recruitment
 * permissions: the same Partner records as Website content → Partners, but
 * with what recruitment needs, and no logo unless shown on the homepage.
 */
export default function CompaniesPage() {
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("jobs:write");
  const { companyTypes } = useJobLists();
  const [search, setSearch] = useState("");
  // The company in the dialog; {} for a new one.
  const [editing, setEditing] = useState<{ company?: JobCompany } | null>(null);

  // The same list as the pickers', read fresh here.
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["jobs-config", "companies"],
    queryFn: listJobCompanies,
    refetchOnMount: "always"
  });
  const needle = search.trim().toLowerCase();
  const matching = (data?.items ?? []).filter((c) => !needle || c.name.toLowerCase().includes(needle));
  const { rows, pager } = usePaged(matching, needle);
  // Sent as an id or filled in: its name either way.
  const typeName = (c: JobCompany) =>
    lz(companyTypes.find((x) => x.id === refId(c.companyType))?.name) ||
    (typeof c.companyType === "object" ? refName(c.companyType) : "");
  const yes = (on?: boolean) => (on ? <Check className="size-4 text-emerald-600" aria-label={t("jobs.co.yes")} /> : "—");
  const columns = canWrite ? 7 : 6;

  return (
    <AdminLayout title={t("nav.jobs.companies")} description={t("jobs.co.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="ps-8"
              placeholder={t("tr.partners.search")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {canWrite ? (
            <Button size="sm" className="ms-auto gap-2" onClick={() => setEditing({})}>
              <Plus className="size-4" />
              {t("jobs.co.new")}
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
                  <TableHead>{t("tr.partners.name")}</TableHead>
                  <TableHead>{t("jobs.partner.companyType")}</TableHead>
                  <TableHead className="text-center">{t("jobs.partner.recruitsBadge")}</TableHead>
                  <TableHead className="text-center">{t("jobs.co.onHomepage")}</TableHead>
                  <TableHead className="text-end">{t("jobs.co.postings")}</TableHead>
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
                      {needle ? t("common.noResults") : t("jobs.co.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  rows.map((c) => (
                    <TableRow key={c.id} className={c.isActive ? "" : "opacity-60"}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <AssetImage src={c.logo || undefined} title={c.name} className="h-9 w-16 shrink-0 object-contain p-0.5" />
                          <div className="min-w-0">
                            <p className="font-medium">{c.name}</p>
                            {c.phone || c.email ? (
                              <p className="truncate text-xs text-muted-foreground" dir="ltr">
                                {[c.phone, c.email].filter(Boolean).join(" · ")}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">{typeName(c) || "—"}</TableCell>
                      <TableCell>
                        <div className="flex justify-center">{yes(c.recruits)}</div>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-center">{yes(c.showOnHomepage)}</div>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">
                        <Link
                          href={`/recruitment/postings?queue=all&company=${c.id}`}
                          className="underline-offset-2 hover:underline"
                        >
                          {c.postings ?? 0}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <Badge variant={c.isActive ? "secondary" : "outline"}>
                          {c.isActive ? t("vs.cat.active") : t("vs.cat.off")}
                        </Badge>
                      </TableCell>
                      {canWrite ? (
                        <TableCell className="text-end">
                          <Button
                            variant="ghost"
                            size="icon"
                            title={t("common.edit")}
                            aria-label={t("vs.cat.editTitle", { name: c.name })}
                            onClick={() => setEditing({ company: c })}
                          >
                            <Pencil className="size-4" />
                          </Button>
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
      {editing ? <CompanyDialog company={editing.company} onClose={() => setEditing(null)} /> : null}
    </AdminLayout>
  );
}
