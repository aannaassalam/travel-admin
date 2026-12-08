import {
  availableOf,
  listEquipmentCategories,
  type ContractStatus,
  type Equipment,
  type IssueStatus,
  type RateUnit,
  type Ref
} from "@/api/functions/equipment.api";
import { Badge } from "@/components/ui/badge";
import { formatFC, formatMoney } from "@/lib/functions/format.lib";
import { lz } from "@/lib/functions/localized.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useQuery } from "@tanstack/react-query";

/** The words and small parts the Equipment screens share. */

/** A ref's id, populated or not. */
export const idOf = (r?: Ref | null) => (typeof r === "string" ? r : (r?.id ?? ""));
/** A populated ref's name, in the panel's language. */
export const nameOf = (r?: Ref | null) => (r && typeof r === "object" ? lz(r.name) : "");

/** The categories, for filters, the form and the report (inventory:read). */
export function useEquipmentCategories(enabled = true) {
  return useQuery({
    queryKey: ["equipment-categories"],
    queryFn: listEquipmentCategories,
    staleTime: 60 * 1000,
    enabled
  });
}

const STOCK: { key: keyof Equipment | "available"; label: TranslationKey; style: string }[] = [
  {
    key: "available",
    label: "eq.stock.available",
    style: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
  },
  { key: "bookedUnits", label: "eq.stock.booked", style: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  { key: "rentedUnits", label: "eq.stock.rented", style: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  {
    key: "maintenanceUnits",
    label: "eq.stock.maintenance",
    style: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300"
  },
  { key: "soldUnits", label: "eq.stock.sold", style: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300" }
];

/** "12 dispo · 3 réservés · …": a badge per counter above 0 (available always). */
export function StockBadges({ item }: { item: Equipment }) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap gap-1">
      {STOCK.map(({ key, label, style }) => {
        const n = key === "available" ? availableOf(item) : Number(item[key] ?? 0);
        if (key !== "available" && !n) return null;
        return (
          <Badge key={key} variant="secondary" className={`tabular-nums ${style}`}>
            {t(label, { n })}
          </Badge>
        );
      })}
    </div>
  );
}

export const RATE_LABEL: Record<RateUnit, TranslationKey> = {
  hour: "eq.rate.hour",
  day: "eq.rate.day",
  week: "eq.rate.week",
  month: "eq.rate.month"
};

export const MODE_LABEL: Record<string, TranslationKey> = {
  RENTAL: "eq.mode.RENTAL",
  SALE: "eq.mode.SALE"
};

const CONTRACT_STYLES: Record<ContractStatus, string> = {
  AWAITING_SIGNATURES: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  CLIENT_SIGNED: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  AGENCY_SIGNED: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  SIGNED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  VOID: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
};

export function ContractStatusBadge({ status }: { status: ContractStatus }) {
  const { t } = useT();
  return (
    <Badge variant="secondary" className={CONTRACT_STYLES[status]}>
      {t(`eq.contract.status.${status}` as TranslationKey)}
    </Badge>
  );
}

const ISSUE_STYLES: Record<IssueStatus, string> = {
  OPEN: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  IN_PROGRESS: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  RESOLVED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  REJECTED: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
};

export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  const { t } = useT();
  return (
    <Badge variant="secondary" className={ISSUE_STYLES[status]}>
      {t(`eq.issue.status.${status}` as TranslationKey)}
    </Badge>
  );
}

/** An amount in its own currency, as printed on paper: francs stay francs, whatever the display currency. */
export const paperMoney = (n: number | undefined, currency: string, locale: string) =>
  !currency || currency === "CDF" ? formatFC(n ?? 0, locale) : formatMoney(n, currency, locale);
