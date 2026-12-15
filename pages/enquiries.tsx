import {
  deleteEnquiry,
  getEnquirySummary,
  listEnquiries,
  setEnquiryStage,
  type Enquiry,
  type EnquiryPage
} from "@/api/functions/admin.api";
import EnquiryDialog, {
  type StageMove,
  useEnquiryWords
} from "@/components/Enquiries/EnquiryDialog";
import {
  NEXT_STAGE,
  STAGES,
  STAGE_STYLES,
  byUrgency,
  quoteText,
  telHref,
  waHref
} from "@/components/Enquiries/enquiry.lib";
import DateRangeFilter from "@/components/DateRangeFilter";
import DeleteButton from "@/components/DeleteButton";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { PAGE_SIZE, usePage } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import SortHead, { type Sort } from "@/components/SortHead";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { useIsMobile } from "@/hooks/use-mobile";
import { useOptimisticMutation } from "@/hooks/useOptimisticMutation";
import { useDebounce } from "@/hooks/utils/useDebounce";
import { formatDate, formatMoney } from "@/lib/functions/format.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
  type InfiniteData
} from "@tanstack/react-query";
import {
  ArrowRight,
  LayoutGrid,
  List,
  MessageCircle,
  Phone,
  Search
} from "lucide-react";
import { useMemo, useState } from "react";

/**
 * §7: a small CRM, not a contact-form inbox. Property is enquiry-driven and
 * request-to-book is the recovery path for thin inventory — together a
 * meaningful share of revenue.
 *
 * §15 lists "no SLA or escalation on enquiries — leads simply go cold" as a
 * thing to avoid, so the overdue state is the loudest thing on the screen.
 */

type Pages = InfiniteData<EnquiryPage>;
/** The board scrolls through pages; the list holds one at a time. */
type Cached = Pages | EnquiryPage;

/** The same change to one enquiry, whichever of the two is in the cache. */
const patchEnquiry = (
  previous: Cached | undefined,
  change: (e: Enquiry) => Enquiry
): Cached | undefined => {
  if (!previous) return previous;
  const within = (p: EnquiryPage) => ({ ...p, items: p.items.map(change) });
  // `pageParams` is what marks the scrolling shape: both carry a `pages`.
  return "pageParams" in previous
    ? { ...previous, pages: previous.pages.map(within) }
    : within(previous);
};

const TIME_TONE = {
  overdue: "font-medium text-red-700 dark:text-red-400",
  soon: "font-medium text-amber-700 dark:text-amber-400",
  ok: "text-muted-foreground"
};

export default function EnquiriesPage() {
  const queryClient = useQueryClient();
  const { can } = useCan();
  const { t, locale } = useT();
  const words = useEnquiryWords();
  // Moving a stage needs enquiries:write; without it the board is read-only.
  const canWrite = can("enquiries:write");
  const isMobile = useIsMobile();

  const [search, setSearch] = useState("");
  const q = useDebounce(search.trim(), 300);
  const [kind, setKind] = useState("ALL");
  const [overdue, setOverdue] = useState(false);
  // Received between these two days, both counted whole. Blank is no limit.
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  // The list first (the client, 2026-12-15); the board is one click away.
  const [view, setView] = useState<"board" | "list">("list");
  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [openLost, setOpenLost] = useState(false);
  const listView = isMobile || view === "list";

  const params: Record<string, string> = {};
  if (q) params.q = q;
  if (kind !== "ALL") params.kind = kind;
  if (overdue) params.overdue = "1";
  if (from) params.from = from;
  if (to) params.to = to;
  const narrowed = Object.keys(params).length > 0;
  // The list's order: newest first until a column heading is pressed. Kept
  // out of `params`, which the board shares — it orders each stage by urgency.
  const [sort, setSort] = useState<Sort>("");
  const head = { sort, onSort: setSort };
  const [page, setPage] = usePage(`${JSON.stringify(params)}|${sort}`);

  // Two shapes of the same data. The board shows the pipeline at a glance, so
  // it takes a long page and scrolls on; the list is cut into numbered pages.
  const boardKey = ["enquiries", "board", params];
  const listKey = ["enquiries", "list", params, sort, page];
  const queryKey = listView ? listKey : boardKey;
  const board = useInfiniteQuery({
    queryKey: boardKey,
    queryFn: ({ pageParam }) =>
      listEnquiries({
        ...params,
        limit: "100",
        ...(pageParam ? { cursor: pageParam } : {})
      }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !listView,
    refetchOnMount: "always"
  });
  const list = useQuery({
    queryKey: listKey,
    queryFn: () =>
      listEnquiries({
        ...params,
        ...(sort ? { sort } : {}),
        limit: String(PAGE_SIZE),
        page: String(page)
      }),
    enabled: listView,
    refetchOnMount: "always",
    placeholderData: keepPreviousData
  });
  const { isLoading, isError, refetch } = listView ? list : board;
  const { hasNextPage, fetchNextPage, isFetchingNextPage } = board;
  const { data: summary } = useQuery({
    // Under "enquiries" so that a stage move re-reads it with the lists.
    queryKey: ["enquiries", "summary"],
    queryFn: getEnquirySummary,
    refetchOnMount: "always"
  });

  const items = useMemo(
    () =>
      listView
        ? (list.data?.items ?? [])
        : (board.data?.pages ?? []).flatMap((p) => p.items),
    [listView, list.data, board.data]
  );
  const slaHours =
    list.data?.slaHours ?? board.data?.pages[0]?.slaHours ?? summary?.slaHours ?? 4;

  /**
   * Moving a stage is a pipeline drag: the operator does several in a row while
   * working a list, so waiting for a round trip on each one is the difference
   * between working the queue and watching it. The new stage is exactly what
   * was clicked, so it can be shown at once and rolled back if refused.
   */
  const { mutate: move } = useOptimisticMutation<unknown, StageMove, Cached>({
    mutationFn: ({ id, ...body }) => setEnquiryStage(id, body),
    queryKey,
    // The other view, the other pages and the totals above all count it too.
    invalidates: ["enquiries"],
    apply: (previous, { id, stage, lossReason }) =>
      patchEnquiry(previous, (e) =>
        e.id === id
          ? {
              ...e,
              stage,
              // Only a lost lead has a reason, as on the server.
              lossReason: stage === "LOST" ? lossReason : undefined,
              // Moving off NEW is first contact; the clock stops.
              firstContactAt:
                stage === "NEW"
                  ? e.firstContactAt
                  : (e.firstContactAt ?? new Date().toISOString()),
              slaBreached: stage === "NEW" ? e.slaBreached : false
            }
          : e
      ),
    successMessage: t("ops.enquiry.updated"),
    errorMessage: t("ops.enquiry.moveFailed")
  });

  const open = (e: Enquiry, lost = false) => {
    setOpenLost(lost);
    setSelected(e);
  };

  const byStage = (stage: string) =>
    items.filter((e) => e.stage === stage).sort(byUrgency);

  const loadMore = !listView && hasNextPage ? (
    <div className="flex justify-center">
      <Button
        variant="outline"
        size="sm"
        disabled={isFetchingNextPage}
        onClick={() => fetchNextPage()}
      >
        {isFetchingNextPage ? t("common.loading") : t("ops.enquiry.loadMore")}
      </Button>
    </div>
  ) : null;

  return (
    <AdminLayout
      title={t("enq.title")}
      description={t("ops.enquiry.description", { hours: slaHours })}
    >
      <div className="flex flex-col gap-4">
        {/* Header strip: the pipeline at a glance. */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {STAGES.map((s) => (
            <span
              key={s}
              className={cn(
                "rounded-full px-2.5 py-1 tabular-nums",
                STAGE_STYLES[s]
              )}
            >
              {words.stage(s)} {summary?.byStage[s] ?? "–"}
            </span>
          ))}
          <span
            className={cn(
              "rounded-full px-2.5 py-1 font-medium tabular-nums",
              summary?.overdue
                ? "bg-red-600 text-white dark:bg-red-700"
                : "bg-muted text-muted-foreground"
            )}
          >
            {t("ops.enquiry.overdueCount", { n: summary?.overdue ?? "–" })}
          </span>
          <span className="ms-auto text-muted-foreground">
            {t("ops.enquiry.wonLast30")}{" "}
            <span className="font-medium text-foreground tabular-nums">
              {summary?.wonLast30d.count ?? "–"}
            </span>
            {summary?.wonLast30d.value ? (
              <span className="tabular-nums">
                {" "}
                · {formatMoney(summary.wonLast30d.value, "CDF", locale)}
              </span>
            ) : null}
          </span>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:max-w-xs">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("ops.enquiry.searchPlaceholder")}
              className="ps-9"
            />
          </div>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger className="w-[160px]" aria-label={t("ops.enquiry.kind")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">{t("ops.enquiry.allKinds")}</SelectItem>
              <SelectItem value="PROPERTY">{words.kind("PROPERTY")}</SelectItem>
              <SelectItem value="REQUEST_TO_BOOK">{words.kind("REQUEST_TO_BOOK")}</SelectItem>
              <SelectItem value="CONTACT">{words.kind("CONTACT")}</SelectItem>
            </SelectContent>
          </Select>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={overdue} onCheckedChange={setOverdue} />
            {t("ops.enquiry.overdueOnly")}
          </label>
          <DateRangeFilter
            label={t("ops.enquiry.received")}
            from={from}
            to={to}
            onChange={(nextFrom, nextTo) => {
              setFrom(nextFrom);
              setTo(nextTo);
            }}
          />
          {!isMobile ? (
            <div className="ms-auto flex rounded-md border p-0.5">
              {(
                [
                  ["board", LayoutGrid, t("ops.enquiry.board")],
                  ["list", List, t("ops.enquiry.list")]
                ] as const
              ).map(([key, Icon, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setView(key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded px-2.5 py-1 text-xs",
                    view === key
                      ? "bg-foreground text-background font-medium"
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        ) : isError ? (
          <QueryError onRetry={() => refetch()} />
        ) : listView ? (
          <div
            // The rows of the page before, kept up while the next one loads:
            // a stage moved on one of them had nothing to change on screen and
            // held the new page back until the server had answered.
            aria-busy={list.isPlaceholderData || undefined}
            className={cn(
              "overflow-x-auto rounded-lg border bg-background",
              list.isPlaceholderData && "opacity-60"
            )}
          >
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <SortHead column="reference" {...head}>
                    {t("book.reference")}
                  </SortHead>
                  <SortHead column="customer" {...head}>
                    {t("book.customer")}
                  </SortHead>
                  <SortHead column="about" {...head}>
                    {t("ops.enquiry.about")}
                  </SortHead>
                  <SortHead column="kind" {...head}>
                    {t("ops.enquiry.kind")}
                  </SortHead>
                  <SortHead column="stage" {...head}>
                    {t("ops.enquiry.stage")}
                  </SortHead>
                  <SortHead column="waiting" {...head}>
                    {t("ops.enquiry.waiting")}
                  </SortHead>
                  <SortHead
                    column="quoted"
                    align="right"
                    className="text-end"
                    {...head}
                  >
                    {t("ops.enquiry.log.QUOTE")}
                  </SortHead>
                  <SortHead column="created" {...head}>
                    {t("common.created")}
                  </SortHead>
                  <TableHead>{t("common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody
                // `inert` takes those rows out of reach of the mouse AND the
                // keyboard. Only the rows: a heading that went inert as it was
                // pressed would lose the keyboard's place while its order loads.
                inert={list.isPlaceholderData || undefined}
              >
                {!items.length ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      {narrowed ? t("ops.enquiry.noMatch") : t("ops.enquiry.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  items.map((e) => {
                    const time = words.time(e);
                    return (
                      <TableRow
                        key={e.id}
                        className="cursor-pointer"
                        onClick={() => open(e)}
                      >
                        <TableCell className="font-mono text-xs">
                          {e.reference}
                        </TableCell>
                        <TableCell>
                          <div className="font-medium">{e.customerName}</div>
                          <div className="text-xs text-muted-foreground" dir="ltr">
                            {e.phone}
                          </div>
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate">
                          {words.about(e)}
                          {e.trip ? (
                            <div className="truncate text-xs text-muted-foreground">
                              {words.trip(e)}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-xs">
                          {words.kind(e.kind)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="secondary"
                            className={STAGE_STYLES[e.stage]}
                          >
                            {words.stage(e.stage)}
                          </Badge>
                          {e.lossReason ? (
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {words.loss(e.lossReason)}
                            </div>
                          ) : null}
                        </TableCell>
                        <TableCell
                          className={cn("text-xs", TIME_TONE[time.tone])}
                        >
                          {time.text}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {e.quotedAmount ? quoteText(e, locale) : "—"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {formatDate(e.createdAt)}
                        </TableCell>
                        <TableCell onClick={(ev) => ev.stopPropagation()}>
                          <div className="flex gap-1">
                            <a href={telHref(e.phone)} aria-label={t("ops.order.call")}>
                              <Button
                                variant="outline"
                                size="icon"
                                className="size-7"
                              >
                                <Phone className="size-3.5" />
                              </Button>
                            </a>
                            <a
                              href={waHref(e.phone)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label="WhatsApp"
                            >
                              <Button
                                variant="outline"
                                size="icon"
                                className="size-7"
                              >
                                <MessageCircle className="size-3.5" />
                              </Button>
                            </a>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              onClick={() => open(e)}
                            >
                              {t("ops.enquiry.open")}
                            </Button>
                            <DeleteButton
                              permission="enquiries:delete"
                              what={t("ops.enquiry.deleteWhat", { reference: e.reference })}
                              consequence={t("ops.enquiry.deleteConsequence")}
                              onDelete={() => deleteEnquiry(e.id)}
                              onDeleted={() =>
                                queryClient.invalidateQueries({
                                  queryKey: ["enquiries"]
                                })
                              }
                              className="size-7"
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        ) : (
          /* Pipeline board — NEW → CONTACTED → WON | LOST */
          <div className="overflow-x-auto">
            <div className="flex min-w-max gap-3">
              {STAGES.map((stage) => {
                const column = byStage(stage);
                return (
                  <div key={stage} className="w-[272px] shrink-0">
                    <div className="mb-2 flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs font-medium",
                          STAGE_STYLES[stage]
                        )}
                      >
                        {words.stage(stage)}
                      </span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {column.length}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2">
                      {!column.length ? (
                        <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                          {t("ops.enquiry.columnEmpty")}
                        </div>
                      ) : (
                        column.map((e) => {
                          const time = words.time(e);
                          return (
                            <Card
                              key={e.id}
                              role="button"
                              tabIndex={0}
                              onClick={() => open(e)}
                              onKeyDown={(ev) => ev.key === "Enter" && open(e)}
                              className={cn(
                                "cursor-pointer gap-0 p-3 transition-colors hover:border-foreground/30",
                                // §13: never colour alone — the time line says it too.
                                e.slaBreached &&
                                  "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
                              )}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="truncate text-sm font-medium">
                                  {e.customerName}
                                </p>
                                <Badge
                                  variant="outline"
                                  className="shrink-0 text-[10px]"
                                >
                                  {words.kind(e.kind)}
                                </Badge>
                              </div>
                              <p className="mt-0.5 truncate text-xs">
                                {words.about(e)}
                              </p>
                              {e.trip ? (
                                <p className="truncate text-xs text-muted-foreground">
                                  {words.trip(e)}
                                </p>
                              ) : null}
                              {e.message ? (
                                <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                  {e.message}
                                </p>
                              ) : null}
                              {e.quotedAmount ? (
                                <p className="mt-1 text-xs font-medium tabular-nums">
                                  {t("ops.enquiry.quotedAmount", { amount: quoteText(e, locale) })}
                                </p>
                              ) : null}
                              {e.lossReason ? (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {words.loss(e.lossReason)}
                                </p>
                              ) : null}
                              <p
                                className={cn(
                                  "mt-2 text-[11px]",
                                  TIME_TONE[time.tone]
                                )}
                              >
                                {time.text}
                              </p>

                              <div
                                className="mt-2 flex flex-wrap gap-1"
                                onClick={(ev) => ev.stopPropagation()}
                              >
                                <a href={telHref(e.phone)}>
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 gap-1 px-2 text-[11px]"
                                  >
                                    <Phone className="size-3" />
                                    {t("ops.order.call")}
                                  </Button>
                                </a>
                                <a
                                  href={waHref(e.phone)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 gap-1 px-2 text-[11px]"
                                  >
                                    <MessageCircle className="size-3" />
                                    WhatsApp
                                  </Button>
                                </a>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-[11px]"
                                  onClick={() => open(e)}
                                >
                                  {t("ops.enquiry.open")}
                                </Button>
                              </div>

                              {canWrite && NEXT_STAGE[stage] ? (
                                <div
                                  className="mt-2 flex gap-1"
                                  onClick={(ev) => ev.stopPropagation()}
                                >
                                  <Button
                                    size="sm"
                                    className="h-7 flex-1 gap-1 text-[11px]"
                                    onClick={() =>
                                      move({
                                        id: e.id,
                                        stage: NEXT_STAGE[stage]
                                      })
                                    }
                                  >
                                    {words.stage(NEXT_STAGE[stage])}
                                    <ArrowRight className="size-3 rtl:-scale-x-100" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 text-[11px]"
                                    onClick={() => open(e, true)}
                                  >
                                    {t("ops.enquiry.stage.LOST")}
                                  </Button>
                                </div>
                              ) : null}
                            </Card>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {loadMore}
        {listView ? (
          <Pager
            page={page}
            total={list.data?.total ?? 0}
            onPage={setPage}
            noun={t("ops.noun.enquiry")}
            plural={t("ops.noun.enquiries")}
          />
        ) : null}

        <p className="text-xs text-muted-foreground">
          {t("ops.enquiry.footnote")}
        </p>
      </div>

      <EnquiryDialog
        enquiry={selected}
        canWrite={canWrite}
        openLost={openLost}
        onClose={() => setSelected(null)}
        onMove={move}
        onUpdated={setSelected}
      />
    </AdminLayout>
  );
}
