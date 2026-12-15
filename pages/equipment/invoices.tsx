import { getOrder, listOrders } from "@/api/functions/admin.api";
import { listInvoices } from "@/api/functions/equipment.api";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { PAGE_SIZE, usePage } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import { CreateInvoiceDialog } from "@/components/equipment/BookingCards";
import { paperMoney } from "@/components/equipment/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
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
import { formatDate, formatDateTime, formatOrderTotal } from "@/lib/functions/format.lib";
import { BOOKING_TYPE, label, PAYMENT_STATUS } from "@/lib/functions/labels.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ExternalLink, Plus, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

type Status = "" | "ISSUED" | "VOID";

/** Every invoice of equipment and car-rental bookings, and a new one for a booking found here. */
export default function EquipmentInvoicesPage() {
  const { t, locale } = useT();
  const { can } = useCan();
  const [status, setStatus] = useState<Status>("");
  const [q, setQ] = useState("");
  const term = useDebounce(q.trim(), 300);
  const [page, setPage] = usePage(`${status}|${term}`);
  const params = { q: term, status, page, limit: PAGE_SIZE };
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["invoices", params],
    queryFn: () => listInvoices(params),
    refetchOnMount: "always",
    placeholderData: keepPreviousData
  });
  const [creating, setCreating] = useState(false);
  const columns = 8;

  return (
    <AdminLayout title={t("nav.equipment.invoices")} description={t("eq.invoices.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Tabs value={status} onValueChange={(next) => setStatus(next as Status)}>
            <TabsList>
              <TabsTrigger value="">{t("eq.invoices.all")}</TabsTrigger>
              <TabsTrigger value="ISSUED">{t("eq.invoices.issued")}</TabsTrigger>
              <TabsTrigger value="VOID">{t("eq.invoices.void")}</TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative min-w-48 max-w-sm flex-1">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("eq.invoices.search")}
              aria-label={t("eq.invoices.search")}
              className="ps-9"
            />
          </div>
          {can("orders:write") ? (
            <Button size="sm" className="ms-auto gap-2" onClick={() => setCreating(true)}>
              <Plus className="size-4" />
              {t("eq.invoices.new")}
            </Button>
          ) : null}
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">{t("eq.invoices.fromBooking")}</p>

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
                  <TableHead>{t("eq.invoices.number")}</TableHead>
                  <TableHead>{t("eq.invoices.issuedAt")}</TableHead>
                  <TableHead>{t("eq.invoice.booking")}</TableHead>
                  <TableHead>{t("book.customer")}</TableHead>
                  <TableHead>{t("eq.invoices.period")}</TableHead>
                  <TableHead className="text-end">{t("common.total")}</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody inert={isPlaceholderData || undefined}>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-muted-foreground">
                      {t("common.loading")}
                    </TableCell>
                  </TableRow>
                ) : !data?.items?.length ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-sm text-muted-foreground">
                      {term || status ? t("common.noResults") : t("eq.invoices.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  data.items.map((inv) => {
                    const isVoid = inv.status === "VOID";
                    const orderId = typeof inv.order === "object" ? inv.order.id : inv.order;
                    const reference =
                      inv.orderReference || (typeof inv.order === "object" ? inv.order.reference : "") || "—";
                    return (
                      <TableRow key={inv.id}>
                        <TableCell
                          className={cn("font-mono text-xs", isVoid && "text-muted-foreground line-through")}
                          dir="ltr"
                        >
                          {inv.number}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-sm">{formatDate(inv.issuedAt)}</TableCell>
                        <TableCell className="font-mono text-xs" dir="ltr">
                          <Link href={`/bookings/${orderId}`} className="hover:underline">
                            {reference}
                          </Link>
                        </TableCell>
                        <TableCell className="text-sm">{inv.client?.name || "—"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {inv.period
                            ? `${formatDateTime(inv.period.from)} → ${formatDateTime(inv.period.to)}`
                            : "—"}
                        </TableCell>
                        <TableCell className="text-end tabular-nums">
                          {paperMoney(inv.total, inv.currency, locale)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={isVoid ? "outline" : "secondary"}>
                            {isVoid ? t("eq.invoices.void") : t("eq.invoices.issued")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-end">
                          {/* The print page has no panel around it: a tab of its own. */}
                          <a
                            href={`/invoices/${inv.id}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sm underline-offset-2 hover:underline"
                          >
                            {t("eq.invoices.open")}
                            <ExternalLink className="size-3.5" />
                          </a>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager
          page={page}
          total={data?.total ?? 0}
          onPage={setPage}
          noun={t("eq.invoices.one")}
          plural={t("eq.invoices.other")}
        />
      </div>
      {creating ? <NewInvoice onClose={() => setCreating(false)} /> : null}
    </AdminLayout>
  );
}

/**
 * "New invoice": find the booking by its reference (or the client's name or
 * phone) with the bookings search, equipment and car rentals only; then the
 * booking page's own dialog. Unpaid ones are listed but cannot be picked.
 */
function NewInvoice({ onClose }: { onClose: () => void }) {
  const { t, locale } = useT();
  const [q, setQ] = useState("");
  const term = useDebounce(q.trim(), 300);
  const [picked, setPicked] = useState<string | null>(null);
  const found = useQuery({
    queryKey: ["invoice-bookings", term],
    // ponytail: the bookings search has no type filter, so the first 50 matches are filtered here.
    queryFn: () => listOrders("all", term, { limit: 50 }),
    enabled: term.length >= 2
  });
  const rows = (found.data?.items ?? []).filter((o) =>
    o.verticals?.some((v) => v === "EQUIPMENT" || v === "CAR")
  );
  const order = useQuery({
    queryKey: ["order", picked],
    queryFn: () => getOrder(picked as string),
    enabled: Boolean(picked)
  });

  if (order.data) {
    const line = order.data.items?.find((i) => i.vertical === "EQUIPMENT" || i.vertical === "CAR");
    return (
      <CreateInvoiceDialog
        order={order.data}
        rental={Boolean(line?.startDate)}
        start={line?.startDate}
        end={line?.endDate}
        onClose={onClose}
      />
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("eq.invoices.new")}</DialogTitle>
          <DialogDescription>{t("eq.invoices.findBody")}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("eq.invoices.findPlaceholder")}
            aria-label={t("eq.invoices.findPlaceholder")}
            className="ps-9"
          />
        </div>
        {order.isError ? (
          <QueryError error={order.error} onRetry={() => order.refetch()} />
        ) : found.isError ? (
          <QueryError error={found.error} onRetry={() => found.refetch()} />
        ) : picked || found.isFetching ? (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        ) : term.length >= 2 && !rows.length ? (
          <p className="text-sm text-muted-foreground">{t("eq.invoices.findNone")}</p>
        ) : rows.length ? (
          <ul className="-mx-2 flex max-h-72 flex-col overflow-y-auto">
            {rows.map((o) => {
              const paid = o.paymentStatus === "PAID" && o.status !== "CANCELLED";
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    disabled={!paid}
                    onClick={() => setPicked(o.id)}
                    className="flex w-full flex-wrap items-center gap-x-3 gap-y-0.5 rounded-md px-2 py-2 text-start text-sm hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-transparent"
                  >
                    <span className="font-mono text-xs font-medium" dir="ltr">
                      {o.reference}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{o.customer?.fullName ?? "—"}</span>
                    <span className="tabular-nums">{formatOrderTotal(o, locale)}</span>
                    <span className="w-full text-xs text-muted-foreground">
                      {[o.verticals?.map((v) => label(BOOKING_TYPE, v)).join(", "), label(PAYMENT_STATUS, o.paymentStatus)]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
