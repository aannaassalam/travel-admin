import type { OrderDetail } from "@/api/functions/admin.api";
import {
  confirmEquipmentInstalled,
  confirmEquipmentReturn,
  createInvoice,
  generateContract,
  getContract,
  listIssues,
  listOrderInvoices,
  signContract,
  voidInvoice,
  type Contract,
  type EquipmentIssue,
  type EquipmentOrder,
  type Invoice,
  type Signature
} from "@/api/functions/equipment.api";
import { DateTimeField } from "@/components/DateField";
import SignaturePad, { SignatureView } from "@/components/Form/SignaturePad";
import { message } from "@/components/Transfers/transfers.lib";
import IssueDialog, { orderOf } from "@/components/equipment/IssueDialog";
import { ContractStatusBadge, IssueStatusBadge, paperMoney } from "@/components/equipment/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { formatDate, formatDateTime } from "@/lib/functions/format.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FileSignature, MapPin, Printer, Receipt, TriangleAlert, Wrench } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

/**
 * The booking page's equipment and car parts (EQUIPMENT.md, Admin UI): the
 * contract signed on screen by both sides, the invoices, the customer's
 * reports, the collection or installation place — and the last step of an
 * equipment booking: its return, or its installation.
 */

const lineOf = (o?: OrderDetail) => o?.items?.find((i) => i.vertical === "EQUIPMENT");
/** The order says its mode; else a sale is the line with no rental period. */
const isSale = (o?: OrderDetail) => {
  const mode = (o as EquipmentOrder | undefined)?.equipment?.mode;
  const l = lineOf(o);
  return mode ? mode === "SALE" : Boolean(l && !l.startDate && !l.rentalHours);
};
/** Equipment and car rentals have a contract. */
export const hasContract = (o?: OrderDetail) =>
  Boolean(o?.items?.some((i) => i.vertical === "EQUIPMENT" || i.vertical === "CAR"));
export const isEquipmentOrder = (o?: OrderDetail) => Boolean(lineOf(o));

const useContract = (o?: OrderDetail) =>
  useQuery({
    queryKey: ["order-contract", o?.id],
    queryFn: () => getContract(o!.id),
    // Generated once paid: nothing to ask for before.
    enabled: hasContract(o) && o?.paymentStatus === "PAID"
  });

const onError = (fallback: string) => (e: unknown) => toast.error(message(e, fallback));

/**
 * For the booking page's next-step panel: a warning while the contract lacks
 * a signature (shown at the documents step), and an equipment booking's last
 * step in place of "Confirm completed" — with its dialog.
 */
export function useEquipmentStep(order?: OrderDetail) {
  const { t } = useT();
  const { data: contract } = useContract(order);
  const [open, setOpen] = useState(false);
  const line = lineOf(order);
  const sale = isSale(order);
  const contractWarning =
    hasContract(order) && order?.paymentStatus === "PAID" && contract?.status !== "SIGNED"
      ? contract
        ? t("eq.contract.warnUnsigned")
        : t("eq.contract.warnNone")
      : undefined;
  const complete = line
    ? {
        hint: sale ? t("eq.next.installed") : t("eq.next.return"),
        label: sale ? t("eq.installed") : t("eq.return"),
        busy: false,
        needsReference: false,
        run: () => setOpen(true)
      }
    : null;
  const dialog =
    open && order && line ? (
      sale ? (
        <InstalledDialog order={order} onClose={() => setOpen(false)} />
      ) : (
        <ReturnDialog order={order} quantity={line.quantity} onClose={() => setOpen(false)} />
      )
    ) : null;
  return { contractWarning, complete, dialog };
}

function ReturnDialog({ order, quantity, onClose }: { order: OrderDetail; quantity: number; onClose: () => void }) {
  const { t } = useT();
  const [returned, setReturned] = useState(String(quantity));
  const [toMaintenance, setToMaintenance] = useState("0");
  const [note, setNote] = useState("");
  const r = Math.floor(Number(returned));
  const m = Math.floor(Number(toMaintenance));
  const valid = r >= 1 && r <= quantity && m >= 0 && m <= r;
  // The page reloads by itself (MutationCache).
  const { mutate, isPending } = useMutation({
    mutationFn: () => confirmEquipmentReturn(order.id, { returned: r, toMaintenance: m, note: note.trim() }),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("eq.returned"));
      onClose();
    },
    onError: onError(t("ops.order.actionFailed"))
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("eq.return")}</DialogTitle>
          <DialogDescription>{t("eq.returnBody")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="eq-returned" className="text-xs">
              {t("eq.returnedUnits")}
            </Label>
            <Input
              id="eq-returned"
              type="number"
              min={1}
              max={quantity}
              step={1}
              value={returned}
              onChange={(e) => setReturned(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">{t("eq.returnedOf", { n: quantity })}</p>
          </div>
          <div>
            <Label htmlFor="eq-maintenance" className="text-xs">
              {t("eq.toMaintenance")}
            </Label>
            <Input
              id="eq-maintenance"
              type="number"
              min={0}
              max={r || undefined}
              step={1}
              value={toMaintenance}
              onChange={(e) => setToMaintenance(e.target.value)}
            />
            <p className="mt-1 text-[11px] text-muted-foreground">{t("eq.toMaintenanceHint")}</p>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="eq-return-note" className="text-xs">
              {t("eq.note")}
            </Label>
            <Textarea
              id="eq-return-note"
              rows={3}
              maxLength={1000}
              placeholder={t("eq.returnNotePlaceholder")}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {t("ops.order.keepIt")}
          </Button>
          <Button disabled={!valid || isPending} onClick={() => mutate()}>
            {t("eq.return")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InstalledDialog({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const { t } = useT();
  const [note, setNote] = useState("");
  const { mutate, isPending } = useMutation({
    mutationFn: () => confirmEquipmentInstalled(order.id, note.trim()),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("eq.installedDone"));
      onClose();
    },
    onError: onError(t("ops.order.actionFailed"))
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("eq.installed")}</DialogTitle>
          <DialogDescription>{t("eq.installedBody")}</DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor="eq-installed-note" className="text-xs">
            {t("eq.note")}
          </Label>
          <Textarea id="eq-installed-note" rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {t("ops.order.keepIt")}
          </Button>
          <Button disabled={isPending} onClick={() => mutate()}>
            {t("eq.installed")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Every card of an equipment or car booking, in the booking page's main column. */
export default function EquipmentBookingCards({ order }: { order: OrderDetail }) {
  if (!hasContract(order)) return null;
  const equipment = isEquipmentOrder(order);
  return (
    <>
      {equipment ? <PlaceCard order={order as EquipmentOrder} /> : null}
      <ContractCard order={order} />
      <InvoicesCard order={order} />
      {equipment ? <IssuesCard order={order} /> : null}
    </>
  );
}

/** Where a rental is collected (once paid, the customer sees it too), or where a sale is installed. */
function PlaceCard({ order }: { order: EquipmentOrder }) {
  const { t } = useT();
  const line = order.items?.find((i) => i.vertical === "EQUIPMENT");
  const installation = order.installation;
  const pickup = order.pickup;
  if (!installation && !pickup) return null;
  return (
    <Card className="gap-0 border-sky-200 p-4 dark:border-sky-900">
      <h2 className="mb-2 flex items-center gap-2 text-sm font-medium">
        {installation ? <Wrench className="size-4 text-sky-600" /> : <MapPin className="size-4 text-sky-600" />}
        {installation ? t("eq.installation") : t("eq.collection")}
      </h2>
      {installation ? (
        <>
          <p className="text-sm font-medium">{[installation.address, installation.city].filter(Boolean).join(", ")}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("eq.preferredDate", { date: formatDate(installation.preferredDate) })}
          </p>
          {installation.notes ? <p className="mt-1 text-sm text-muted-foreground">{installation.notes}</p> : null}
        </>
      ) : pickup ? (
        <p className="text-sm">
          {[pickup.address, pickup.city].filter(Boolean).join(", ")}
          {pickup.geo ? (
            <>
              {" · "}
              <a
                href={`https://maps.google.com/?q=${pickup.geo.lat},${pickup.geo.lng}`}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-2"
              >
                {t("vs.order.map")}
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      {line?.listingId ? (
        <p className="mt-2 text-xs">
          <Link href={`/equipment/${line.listingId}`} className="underline underline-offset-2">
            {t("eq.openEquipment")}
          </Link>
        </p>
      ) : null}
    </Card>
  );
}

function ContractCard({ order }: { order: OrderDetail }) {
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("orders:write");
  const paid = order.paymentStatus === "PAID";
  const cancelled = order.status === "CANCELLED";
  const { data: contract, isLoading, isError, refetch } = useContract(order);
  const [reading, setReading] = useState(false);
  const [signing, setSigning] = useState<"AGENCY" | "CLIENT" | null>(null);
  const { mutate: generate, isPending } = useMutation({
    mutationFn: () => generateContract(order.id),
    meta: { showToast: false },
    onSuccess: () => toast.success(t("eq.contract.generated")),
    onError: onError(t("ops.order.actionFailed"))
  });
  const open = contract && contract.status !== "SIGNED" && contract.status !== "VOID" && !cancelled;
  // Regenerating voids this one: only while nobody has signed.
  const canRegenerate = canWrite && open && !contract.client && !contract.agency;

  return (
    <Card className="gap-0 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <FileSignature className="size-4 text-muted-foreground" />
          {t("eq.contract.title")}
        </h2>
        {contract ? (
          <>
            <span className="font-mono text-xs text-muted-foreground" dir="ltr">
              {contract.number}
            </span>
            <ContractStatusBadge status={contract.status} />
          </>
        ) : null}
      </div>

      {!paid ? (
        <p className="text-sm text-muted-foreground">{t("eq.contract.afterPayment")}</p>
      ) : isLoading ? (
        <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
      ) : isError ? (
        <p className="text-sm text-muted-foreground">
          {t("eq.contract.loadFailed")}{" "}
          <button type="button" className="underline underline-offset-2" onClick={() => refetch()}>
            {t("eq.retry")}
          </button>
        </p>
      ) : !contract ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">{t("eq.contract.none")}</p>
          {canWrite && !cancelled ? (
            <Button size="sm" disabled={isPending} onClick={() => generate()}>
              {t("eq.contract.generate")}
            </Button>
          ) : null}
        </div>
      ) : (
        <>
          {contract.orderCancelledAt ? (
            <p className="mb-3 text-sm text-amber-700 dark:text-amber-400">
              {t("eq.contract.orderCancelled", { date: formatDateTime(contract.orderCancelledAt) })}
            </p>
          ) : null}
          {contract.status === "VOID" && contract.voidReason ? (
            <p className="mb-3 text-sm text-muted-foreground">{t("eq.contract.voided", { reason: contract.voidReason })}</p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <SignatureBlock title={t("eq.contract.client")} sig={contract.client} />
            <SignatureBlock title={t("eq.contract.agency")} sig={contract.agency} />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setReading(true)}>
              {t("eq.contract.read")}
            </Button>
            <a href={`/bookings/${order.id}/contract`} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" className="gap-2">
                <Printer className="size-3.5" />
                {t("eq.print")}
              </Button>
            </a>
            {canWrite && open && !contract.agency ? (
              <Button size="sm" onClick={() => setSigning("AGENCY")}>
                {t("eq.contract.signAgency")}
              </Button>
            ) : null}
            {canWrite && open && !contract.client ? (
              <Button size="sm" variant="secondary" onClick={() => setSigning("CLIENT")}>
                {t("eq.contract.signClient")}
              </Button>
            ) : null}
            {canRegenerate ? (
              <Button
                size="sm"
                variant="ghost"
                className="ms-auto text-muted-foreground"
                disabled={isPending}
                onClick={() => window.confirm(t("eq.contract.regenerateConfirm")) && generate()}
              >
                {t("eq.contract.regenerate")}
              </Button>
            ) : null}
          </div>
        </>
      )}

      {reading && contract ? (
        <Dialog open onOpenChange={(o) => !o && setReading(false)}>
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
            <DialogHeader>
              <DialogTitle>
                {t("eq.contract.title")} {contract.number}
              </DialogTitle>
              <DialogDescription>{t("eq.contract.frozen")}</DialogDescription>
            </DialogHeader>
            <ContractText contract={contract} />
          </DialogContent>
        </Dialog>
      ) : null}
      {signing && contract ? (
        <SignDialog order={order} contract={contract} as={signing} onClose={() => setSigning(null)} />
      ) : null}
    </Card>
  );
}

/** The frozen text, in the contract's own language and direction. */
export function ContractText({ contract, className }: { contract: Contract; className?: string }) {
  return (
    <div
      lang={contract.language}
      dir="ltr"
      className={className ?? "whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm leading-relaxed"}
    >
      {contract.body}
    </div>
  );
}

function SignatureBlock({ title, sig }: { title: string; sig?: Signature }) {
  const { t } = useT();
  return (
    <div className="rounded-md border p-3">
      <p className="mb-2 text-xs font-medium text-muted-foreground">{title}</p>
      {sig ? (
        <>
          <SignatureView d={sig.signature} label={t("eq.contract.signatureOf", { name: sig.name })} />
          <p className="mt-2 text-sm font-medium">{sig.name}</p>
          <p className="text-xs text-muted-foreground">
            {formatDateTime(sig.signedAt)}
            {sig.via === "OFFICE" ? ` · ${t("eq.contract.viaOffice")}` : ""}
            {sig.adminEmail ? ` · ${sig.adminEmail}` : ""}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">{t("eq.contract.notYet")}</p>
      )}
    </div>
  );
}

function SignDialog({
  order,
  contract,
  as,
  onClose
}: {
  order: OrderDetail;
  contract: Contract;
  as: "AGENCY" | "CLIENT";
  onClose: () => void;
}) {
  const { t } = useT();
  const { admin } = useCan();
  const agency = as === "AGENCY";
  const [name, setName] = useState((agency ? admin?.name : order.customer?.fullName) ?? "");
  const [signature, setSignature] = useState("");
  const { mutate, isPending } = useMutation({
    mutationFn: () => signContract(order.id, { as, name: name.trim(), signature }),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("eq.contract.signed"));
      onClose();
    },
    onError: onError(t("ops.order.actionFailed"))
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent className="max-h-[95vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{agency ? t("eq.contract.signAgency") : t("eq.contract.signClient")}</DialogTitle>
          <DialogDescription>{agency ? t("eq.contract.signAgencyBody") : t("eq.contract.signClientBody")}</DialogDescription>
        </DialogHeader>
        <ContractText
          contract={contract}
          className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-xs leading-relaxed"
        />
        <div>
          <Label htmlFor="sign-name" className="text-xs">
            {agency ? t("eq.contract.agencySigner") : t("eq.contract.clientName")} *
          </Label>
          <Input id="sign-name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <SignaturePad
          label={agency ? t("eq.contract.agencySignature") : t("eq.contract.clientSignature")}
          onChange={setSignature}
          disabled={isPending}
        />
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={!name.trim() || !signature || isPending} onClick={() => mutate()}>
            {t("eq.contract.sign")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function InvoicesCard({ order }: { order: OrderDetail }) {
  const { t, locale } = useT();
  const { can } = useCan();
  const canWrite = can("orders:write");
  const paid = order.paymentStatus === "PAID";
  const { data: invoices, isError, refetch } = useQuery({
    queryKey: ["order-invoices", order.id],
    queryFn: () => listOrderInvoices(order.id),
    enabled: paid
  });
  const [creating, setCreating] = useState(false);
  const [voiding, setVoiding] = useState<Invoice | null>(null);
  // A sale is invoiced once, whole; a rental by periods.
  const line = order.items?.find((i) => i.vertical === "EQUIPMENT" || i.vertical === "CAR");
  const rental = Boolean(line?.startDate);
  const saleDone = !rental && invoices?.some((i) => i.status === "ISSUED");

  return (
    <Card className="gap-0 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-medium">
          <Receipt className="size-4 text-muted-foreground" />
          {t("eq.invoices.title")}
        </h2>
        {canWrite && paid && !saleDone ? (
          <Button size="sm" variant="outline" onClick={() => setCreating(true)}>
            {t("eq.invoices.create")}
          </Button>
        ) : null}
      </div>
      {!paid ? (
        <p className="text-sm text-muted-foreground">{t("eq.invoices.afterPayment")}</p>
      ) : isError ? (
        <p className="text-sm text-muted-foreground">
          {t("eq.invoices.loadFailed")}{" "}
          <button type="button" className="underline underline-offset-2" onClick={() => refetch()}>
            {t("eq.retry")}
          </button>
        </p>
      ) : !invoices?.length ? (
        <p className="text-sm text-muted-foreground">{t("eq.invoices.empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {invoices.map((inv) => {
            const isVoid = inv.status === "VOID";
            return (
              <li key={inv.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <span className={`font-mono text-xs ${isVoid ? "line-through text-muted-foreground" : ""}`} dir="ltr">
                  {inv.number}
                </span>
                {isVoid ? <Badge variant="outline">{t("eq.invoices.void")}</Badge> : null}
                <span className="text-xs text-muted-foreground">
                  {inv.period
                    ? `${formatDateTime(inv.period.from)} → ${formatDateTime(inv.period.to)}`
                    : formatDate(inv.issuedAt)}
                </span>
                <span className="ms-auto tabular-nums">{paperMoney(inv.total, inv.currency, locale)}</span>
                <a href={`/invoices/${inv.id}`} target="_blank" rel="noreferrer">
                  <Button size="sm" variant="ghost" className="h-7 gap-1.5 text-xs">
                    <Printer className="size-3.5" />
                    {t("eq.print")}
                  </Button>
                </a>
                {canWrite && !isVoid ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-muted-foreground hover:text-red-700"
                    onClick={() => setVoiding(inv)}
                  >
                    {t("eq.invoices.voidAction")}
                  </Button>
                ) : null}
                {isVoid && inv.voidReason ? (
                  <p className="w-full text-xs text-muted-foreground">{inv.voidReason}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      {creating ? (
        <CreateInvoiceDialog
          order={order}
          rental={rental}
          start={line?.startDate}
          end={line?.endDate}
          onClose={() => setCreating(false)}
        />
      ) : null}
      {voiding ? <VoidInvoiceDialog invoice={voiding} onClose={() => setVoiding(null)} /> : null}
    </Card>
  );
}

/** The rental's own dates as the picker shows them: wall-clock, stored without a zone (read as UTC). */
const wall = (iso?: string) => (iso ? iso.slice(0, 16) : "");

export function CreateInvoiceDialog({
  order,
  rental,
  start,
  end,
  onClose
}: {
  order: OrderDetail;
  rental: boolean;
  start?: string;
  end?: string;
  onClose: () => void;
}) {
  const { t } = useT();
  const [from, setFrom] = useState(wall(start));
  const [to, setTo] = useState(wall(end));
  // Inside the rental, and forwards. Compared as text: both are YYYY-MM-DDTHH:mm.
  const inside = (v: string) => (!start || v >= wall(start)) && (!end || v <= wall(end));
  const valid = !rental || (from && to && from < to && inside(from) && inside(to));
  const { mutate, isPending } = useMutation({
    mutationFn: () => createInvoice(order.id, rental ? { from, to } : undefined),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("eq.invoices.created"));
      onClose();
    },
    onError: onError(t("ops.order.actionFailed"))
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("eq.invoices.create")}</DialogTitle>
          <DialogDescription>{rental ? t("eq.invoices.periodBody") : t("eq.invoices.saleBody")}</DialogDescription>
        </DialogHeader>
        {rental ? (
          <div className="flex flex-col gap-3">
            <div>
              <Label className="text-xs">{t("eq.invoices.from")}</Label>
              <DateTimeField aria-label={t("eq.invoices.from")} value={from} onChange={setFrom} />
            </div>
            <div>
              <Label className="text-xs">{t("eq.invoices.to")}</Label>
              <DateTimeField aria-label={t("eq.invoices.to")} value={to} onChange={setTo} />
            </div>
            {from && to && !valid ? (
              <p className="flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
                <TriangleAlert className="size-3.5" />
                {t("eq.invoices.outside", { from: formatDateTime(start), to: formatDateTime(end) })}
              </p>
            ) : null}
          </div>
        ) : null}
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={!valid || isPending} onClick={() => mutate()}>
            {t("eq.invoices.issue")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function VoidInvoiceDialog({ invoice, onClose }: { invoice: Invoice; onClose: () => void }) {
  const { t } = useT();
  const [reason, setReason] = useState("");
  const { mutate, isPending } = useMutation({
    mutationFn: () => voidInvoice(invoice.id, reason.trim()),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("eq.invoices.voided"));
      onClose();
    },
    onError: onError(t("ops.order.actionFailed"))
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("eq.invoices.voidTitle", { number: invoice.number })}</DialogTitle>
          <DialogDescription>{t("eq.invoices.voidBody")}</DialogDescription>
        </DialogHeader>
        <div>
          <Label htmlFor="void-reason" className="text-xs">
            {t("common.reasonRequired")}
          </Label>
          <Input id="void-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {t("ops.order.keepIt")}
          </Button>
          <Button variant="destructive" disabled={!reason.trim() || isPending} onClick={() => mutate()}>
            {t("eq.invoices.voidAction")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function IssuesCard({ order }: { order: OrderDetail }) {
  const { t } = useT();
  const { data, isError } = useQuery({
    queryKey: ["equipment-issues", { order: order.id }],
    queryFn: () => listIssues({ order: order.id, limit: 50 })
  });
  const issues = (data?.items ?? []).filter((i: EquipmentIssue) => {
    const o = orderOf(i);
    return o.id === order.id || o.reference === order.reference;
  });
  const [opened, setOpened] = useState<EquipmentIssue | null>(null);
  return (
    <Card className="gap-0 p-4">
      <h2 className="mb-3 flex items-center gap-2 text-sm font-medium">
        <TriangleAlert className="size-4 text-muted-foreground" />
        {t("nav.equipment.issues")}
      </h2>
      {isError ? (
        <p className="text-sm text-muted-foreground">{t("eq.issues.loadFailed")}</p>
      ) : !issues.length ? (
        <p className="text-sm text-muted-foreground">{t("eq.issues.none")}</p>
      ) : (
        <ul className="flex flex-col divide-y">
          {issues.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => setOpened(i)}
                className="flex w-full items-start gap-3 py-2 text-start hover:bg-muted/50"
              >
                <span className="w-36 shrink-0 text-xs text-muted-foreground">{formatDateTime(i.createdAt)}</span>
                <span className="line-clamp-2 min-w-0 flex-1 text-sm">{i.description}</span>
                <IssueStatusBadge status={i.status} />
              </button>
            </li>
          ))}
        </ul>
      )}
      {opened ? <IssueDialog issue={opened} onClose={() => setOpened(null)} /> : null}
    </Card>
  );
}
