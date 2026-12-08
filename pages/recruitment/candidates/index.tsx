import { searchCandidates, type CandidateSearch } from "@/api/functions/jobs.api";
import {
  CandidateFilters,
  personName,
  refName,
  useJobLists,
  useUrlFilters,
  word
} from "@/components/jobs/shared";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { PAGE_SIZE, usePage } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { cn } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { formatPhoneNumberIntl } from "react-phone-number-input";

/** Every filter the search takes, kept in the address (the statistics link here). */
const FILTERS = [
  "q",
  "category",
  "education",
  "minYears",
  "language",
  "minSpeaking",
  "city",
  "country",
  "availability",
  "employment",
  "active",
  "stage",
  "blacklisted"
] as const satisfies readonly (keyof CandidateSearch)[];

/** The candidate search: every filter the API takes, then the profiles. */
export default function CandidatesPage() {
  const { t } = useT();
  const { can } = useCan();
  const { categories } = useJobLists();
  const filters = useUrlFilters(FILTERS);
  const search = filters.value as CandidateSearch;
  const key = filters.key;
  const [page, setPage] = usePage(key);

  const { data, isPending, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ["job-candidates", key, page],
    queryFn: () => searchCandidates(JSON.parse(key) as CandidateSearch, { page, limit: PAGE_SIZE }),
    enabled: filters.ready,
    refetchOnMount: "always",
    placeholderData: keepPreviousData
  });
  const catName = (c: unknown) =>
    refName(c) || lz(categories.find((x) => x.id === c)?.name) || "";
  const columns = 10;

  return (
    <AdminLayout title={t("nav.jobs.candidates")} description={t("jobs.cand.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start gap-3">
          <div className="min-w-0 flex-1">
            <CandidateFilters value={search} onChange={filters.set} categories={categories} />
          </div>
          {can("jobs:write") ? (
            <Link href="/recruitment/candidates/new">
              <Button size="sm" className="gap-2">
                <Plus className="size-4" />
                {t("jobs.cand.new")}
              </Button>
            </Link>
          ) : null}
        </div>

        <div
          aria-busy={isPlaceholderData || undefined}
          className={cn("overflow-x-auto rounded-lg border bg-background", isPlaceholderData && "opacity-60")}
        >
          <Table>
            <TableHeader className="sticky top-0 bg-background">
              <TableRow>
                <TableHead>{t("common.name")}</TableHead>
                <TableHead>{t("common.phone")}</TableHead>
                <TableHead>{t("jobs.f.title")}</TableHead>
                <TableHead>{t("jobs.f.categories")}</TableHead>
                <TableHead>{t("jobs.f.education")}</TableHead>
                <TableHead className="text-end">{t("jobs.years")}</TableHead>
                <TableHead>{t("common.city")}</TableHead>
                <TableHead>{t("jobs.f.availability")}</TableHead>
                <TableHead>{t("jobs.f.employment")}</TableHead>
                <TableHead>{t("jobs.cand.flags")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody inert={isPlaceholderData || undefined}>
              {isPending ? (
                <TableRow>
                  <TableCell colSpan={columns} className="py-10 text-center text-muted-foreground">
                    {t("common.loading")}
                  </TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={columns} className="p-0">
                    <QueryError onRetry={() => refetch()} />
                  </TableCell>
                </TableRow>
              ) : !data?.items.length ? (
                <TableRow>
                  <TableCell colSpan={columns} className="py-10 text-center text-sm text-muted-foreground">
                    {t("jobs.cand.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((c) => (
                  <TableRow key={c.id} className={c.isActive === false ? "opacity-60" : ""}>
                    <TableCell>
                      <Link href={`/recruitment/candidates/${c.id}`} className="font-medium hover:underline">
                        {personName(c)}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm tabular-nums" dir="ltr">
                      {c.phone ? formatPhoneNumberIntl(c.phone) || c.phone : "—"}
                    </TableCell>
                    <TableCell className="max-w-48 whitespace-normal text-sm">{c.title || "—"}</TableCell>
                    <TableCell className="max-w-56 whitespace-normal text-xs text-muted-foreground">
                      {(c.categories ?? []).map(catName).filter(Boolean).join(", ") || "—"}
                    </TableCell>
                    <TableCell className="text-sm">{word(t, "education", c.educationLevel)}</TableCell>
                    <TableCell className="text-end tabular-nums">{c.yearsOfExperience ?? "—"}</TableCell>
                    <TableCell className="text-sm">{c.city || "—"}</TableCell>
                    <TableCell className="text-sm">
                      {[
                        c.availability?.permanent ? word(t, "contract", "PERMANENT") : "",
                        c.availability?.temporary ? word(t, "contract", "TEMPORARY") : ""
                      ]
                        .filter(Boolean)
                        .join(", ") || "—"}
                    </TableCell>
                    <TableCell className="text-sm">{word(t, "employment", c.employmentStatus)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {c.blacklisted || c.blacklist?.length ? (
                          <Badge variant="destructive">{t("jobs.blacklisted")}</Badge>
                        ) : null}
                        {c.isActive === false ? <Badge variant="outline">{t("jobs.cand.inactive")}</Badge> : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <Pager
          page={page}
          total={data?.total ?? 0}
          onPage={setPage}
          noun={t("jobs.cand.noun.one")}
          plural={t("jobs.cand.noun.other")}
        />
      </div>
    </AdminLayout>
  );
}
