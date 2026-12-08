import { getPostingQueueCounts, listPostings } from "@/api/functions/jobs.api";
import { OptionSelect } from "@/components/Form/OptionSelect";
import {
  POSTING_QUEUES,
  PostingStatusBadge,
  refId,
  refName,
  useJobLists,
  useUrlFilters,
  word
} from "@/components/jobs/shared";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { PAGE_SIZE, usePage } from "@/components/Pager";
import QueryError from "@/components/QueryError";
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
import { formatDate } from "@/lib/functions/format.lib";
import { lz } from "@/lib/functions/localized.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import Link from "next/link";

/** The queue and the filters, kept in the address (the statistics link here). */
const FILTERS = ["queue", "q", "company", "category"] as const;

/** Job postings, one queue at a time: the E-Visa list's pattern. "To approve" first. */
export default function PostingsPage() {
  const { t } = useT();
  const { can } = useCan();
  const filters = useUrlFilters(FILTERS);
  const { q = "", company = "", category = "" } = filters.value;
  // What is asked of the server: the settled filters, the queue "to approve" by default.
  const asked = JSON.parse(filters.key) as typeof filters.value;
  const queue = asked.queue || "to-approve";
  const term = asked.q?.trim() ?? "";
  const set = (k: (typeof FILTERS)[number], v: string) => filters.set({ ...filters.value, [k]: v });
  const [page, setPage] = usePage(filters.key);
  const { categories, partners } = useJobLists();

  const { data, isPending, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ["job-postings", filters.key, page],
    enabled: filters.ready,
    // The counts travel with the rows, so a tab never shows a stale number.
    queryFn: async () => {
      const [rows, counts] = await Promise.all([
        listPostings(
          { queue, q: term, company: asked.company, category: asked.category },
          { page, limit: PAGE_SIZE }
        ),
        getPostingQueueCounts().catch(() => undefined)
      ]);
      return { ...rows, counts };
    },
    refetchOnMount: "always",
    placeholderData: keepPreviousData
  });
  const counts = data?.counts;
  const columns = 9;

  return (
    <AdminLayout title={t("nav.jobs.postings")} description={t("jobs.list.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-1 border-b pb-2">
          {POSTING_QUEUES.map(({ key, label }) => (
            <Link
              key={key}
              // The other filters stay as they are.
              href={{ pathname: "/recruitment/postings", query: { ...filters.value, queue: key } }}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                (filters.value.queue || "to-approve") === key
                  ? "bg-foreground font-medium text-background"
                  : "text-muted-foreground hover:bg-muted"
              )}
            >
              {t(label)}
              {counts ? <span className="ms-1.5 tabular-nums opacity-70">{counts[key] ?? 0}</span> : null}
            </Link>
          ))}
          {can("jobs:write") ? (
            <Link href="/recruitment/postings/new" className="ms-auto">
              <Button size="sm" className="gap-2">
                <Plus className="size-4" />
                {t("jobs.new")}
              </Button>
            </Link>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => set("q", e.target.value)}
              placeholder={t("jobs.list.search")}
              className="ps-9"
            />
          </div>
          <OptionSelect
            className="w-56"
            aria-label={t("jobs.f.company")}
            value={company}
            onChange={(v) => set("company", v)}
            options={[
              { value: "", label: t("jobs.list.allCompanies") },
              ...partners
                .filter((p) => p.recruits || p.id === company)
                .map((p) => ({ value: p.id, label: p.name }))
            ]}
          />
          <OptionSelect
            className="w-56"
            aria-label={t("jobs.f.category")}
            value={category}
            onChange={(v) => set("category", v)}
            options={[
              { value: "", label: t("jobs.filter.allCategories") },
              ...categories.map((c) => ({ value: c.id, label: lz(c.name) }))
            ]}
          />
        </div>

        <div
          aria-busy={isPlaceholderData || undefined}
          className={cn("overflow-x-auto rounded-lg border bg-background", isPlaceholderData && "opacity-60")}
        >
          <Table>
            <TableHeader className="sticky top-0 bg-background">
              <TableRow>
                <TableHead>{t("jobs.reference")}</TableHead>
                <TableHead>{t("jobs.f.title")}</TableHead>
                <TableHead>{t("jobs.f.company")}</TableHead>
                <TableHead>{t("jobs.f.category")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead className="text-end">{t("jobs.f.positions")}</TableHead>
                <TableHead className="text-end">{t("jobs.list.counts")}</TableHead>
                <TableHead>{t("jobs.createdBy")}</TableHead>
                <TableHead>{t("jobs.f.closesAt")}</TableHead>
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
                    {term || asked.company || asked.category ? t("ops.bookings.noMatch") : t("jobs.list.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      <Link
                        href={`/recruitment/postings/${p.id}`}
                        className="font-mono text-sm font-medium hover:underline"
                      >
                        {p.reference}
                      </Link>
                    </TableCell>
                    <TableCell className="max-w-64 whitespace-normal font-medium">{p.title}</TableCell>
                    <TableCell className="text-sm">
                      {p.companyName ||
                        refName(p.company) ||
                        partners.find((x) => x.id === refId(p.company))?.name ||
                        "—"}
                    </TableCell>
                    <TableCell className="text-sm">
                      {refName(p.category) ||
                        lz(categories.find((c) => c.id === refId(p.category))?.name) ||
                        "—"}
                    </TableCell>
                    <TableCell>
                      <PostingStatusBadge status={p.status} />
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{p.positions}</TableCell>
                    <TableCell className="text-end text-sm tabular-nums" title={t("jobs.list.countsHint")}>
                      {p.counts?.applications ?? 0} / {p.counts?.inEvaluation ?? 0} / {p.counts?.hired ?? 0}
                    </TableCell>
                    <TableCell className="text-sm">
                      {word(t, "createdByKind", p.createdBy?.kind)}
                      {p.createdBy?.name ? (
                        <div className="text-xs text-muted-foreground">{p.createdBy.name}</div>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{formatDate(p.closesAt)}</TableCell>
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
          noun={t("jobs.noun.one")}
          plural={t("jobs.noun.other")}
        />
      </div>
    </AdminLayout>
  );
}
