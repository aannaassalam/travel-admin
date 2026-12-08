import {
  availableOf,
  equipmentStock,
  listStockMoves,
  type Equipment,
  type StockAction,
  type StockMove
} from "@/api/functions/equipment.api";
import { message } from "@/components/Transfers/transfers.lib";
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
import { formatDateTime } from "@/lib/functions/format.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

/**
 * The counters of a piece of equipment, the office's four stock actions (a
 * count and a note each, all audited) and the latest moves. Bookings move the
 * counters by themselves; nothing here is typed into them.
 */

const ACTIONS: { action: StockAction; label: TranslationKey; body: TranslationKey }[] = [
  { action: "TO_MAINTENANCE", label: "eq.stock.toMaintenance", body: "eq.stock.toMaintenanceBody" },
  { action: "FROM_MAINTENANCE", label: "eq.stock.fromMaintenance", body: "eq.stock.fromMaintenanceBody" },
  { action: "ADD_UNITS", label: "eq.stock.add", body: "eq.stock.addBody" },
  { action: "REMOVE_UNITS", label: "eq.stock.remove", body: "eq.stock.removeBody" }
];

// Moves that take units out of "available" read as a minus.
const OUT = new Set(["BOOKED", "RENTED", "TO_MAINTENANCE", "SOLD", "REMOVED", "REPLACED"]);

export default function StockCard({ item, canWrite }: { item: Equipment; canWrite: boolean }) {
  const { t } = useT();
  const available = availableOf(item);
  const [acting, setActing] = useState<StockAction | null>(null);
  const { data: moves, isError } = useQuery({
    queryKey: ["equipment-moves", item.id],
    queryFn: () => listStockMoves(item.id)
  });
  // At most this many for each action; none: the button is off.
  const max: Record<StockAction, number | undefined> = {
    TO_MAINTENANCE: available,
    FROM_MAINTENANCE: item.maintenanceUnits ?? 0,
    ADD_UNITS: undefined,
    REMOVE_UNITS: available
  };
  const counters: [TranslationKey, number][] = [
    ["eq.stock.total", item.totalUnits ?? 0],
    ["eq.stock.availableCol", available],
    ["eq.stock.bookedCol", item.bookedUnits ?? 0],
    ["eq.stock.rentedCol", item.rentedUnits ?? 0],
    ["eq.stock.maintenanceCol", item.maintenanceUnits ?? 0],
    ["eq.stock.soldCol", item.soldUnits ?? 0]
  ];

  return (
    <Card className="space-y-4 p-5">
      <div>
        <h2 className="font-semibold">{t("eq.stock.title")}</h2>
        <p className="text-xs text-muted-foreground">{t("eq.stock.hint")}</p>
      </div>
      <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {counters.map(([label, n]) => (
          <div key={label} className="rounded-md border p-2 text-center">
            <dt className="text-[11px] text-muted-foreground">{t(label)}</dt>
            <dd className="text-lg font-semibold tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>
      {canWrite ? (
        <div className="flex flex-wrap gap-2">
          {ACTIONS.map(({ action, label }) => (
            <Button
              key={action}
              variant="outline"
              size="sm"
              disabled={max[action] === 0}
              onClick={() => setActing(action)}
            >
              {t(label)}
            </Button>
          ))}
        </div>
      ) : null}

      <div>
        <h3 className="mb-2 text-sm font-medium">{t("eq.moves.title")}</h3>
        {isError ? (
          <p className="text-xs text-muted-foreground">{t("eq.moves.loadFailed")}</p>
        ) : !moves?.length ? (
          <p className="text-xs text-muted-foreground">{t("eq.moves.empty")}</p>
        ) : (
          <ul className="flex flex-col divide-y text-sm">
            {moves.slice(0, 10).map((m, i) => (
              <MoveRow key={m.id ?? i} move={m} />
            ))}
          </ul>
        )}
      </div>

      {acting ? (
        <StockDialog
          item={item}
          action={acting}
          max={max[acting]}
          onClose={() => setActing(null)}
        />
      ) : null}
    </Card>
  );
}

function MoveRow({ move: m }: { move: StockMove }) {
  const { t } = useT();
  const order = m.order && typeof m.order === "object" ? m.order : m.order ? { id: m.order } : null;
  const actor = typeof m.actor === "string" ? m.actor : m.actor?.name || m.actor?.email;
  return (
    <li className="flex items-start justify-between gap-3 py-1.5">
      <div className="min-w-0">
        <p>
          <span className="font-medium">{t(`eq.move.${m.kind}` as TranslationKey)}</span>
          {order ? (
            <>
              {" · "}
              <Link href={`/bookings/${order.id}`} className="underline underline-offset-2">
                {order.reference ?? t("eq.moves.booking")}
              </Link>
            </>
          ) : null}
        </p>
        <p className="text-xs text-muted-foreground">
          {[formatDateTime(m.at), actor, m.note].filter(Boolean).join(" · ")}
        </p>
      </div>
      <span className="shrink-0 tabular-nums">
        {OUT.has(m.kind) ? "−" : "+"}
        {m.count}
      </span>
    </li>
  );
}

function StockDialog({
  item,
  action,
  max,
  onClose
}: {
  item: Equipment;
  action: StockAction;
  max?: number;
  onClose: () => void;
}) {
  const { t } = useT();
  const spec = ACTIONS.find((a) => a.action === action)!;
  const [count, setCount] = useState("1");
  const [note, setNote] = useState("");
  const n = Math.floor(Number(count));
  const valid = n >= 1 && (max === undefined || n <= max) && note.trim().length > 0;
  // The page and the moves reload by themselves (MutationCache).
  const { mutate, isPending } = useMutation({
    mutationFn: () => equipmentStock(item.id, { action, count: n, note: note.trim() }),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("eq.stock.done"));
      onClose();
    },
    onError: (e) => toast.error(message(e, t("ops.order.actionFailed")))
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(spec.label)}</DialogTitle>
          <DialogDescription>{t(spec.body)}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div>
            <Label htmlFor="stock-count" className="text-xs">
              {t("eq.stock.count")}
            </Label>
            <Input
              id="stock-count"
              type="number"
              min={1}
              max={max}
              step={1}
              className="max-w-32"
              value={count}
              onChange={(e) => setCount(e.target.value)}
            />
            {max !== undefined ? (
              <p className="mt-1 text-[11px] text-muted-foreground">{t("eq.stock.max", { n: max })}</p>
            ) : null}
          </div>
          <div>
            <Label htmlFor="stock-note" className="text-xs">
              {t("eq.note")} *
            </Label>
            <Textarea id="stock-note" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" disabled={isPending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={!valid || isPending} onClick={() => mutate()}>
            {t(spec.label)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
