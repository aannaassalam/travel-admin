import type { EquipmentReport, ReportRow } from "@/api/functions/equipment.api";
import type { Section } from "@/components/jobs/reports";
import { MODE_LABEL } from "@/components/equipment/shared";
import { lz } from "@/lib/functions/localized.lib";
import type { useT } from "@/lib/i18n/useT";

type Translate = ReturnType<typeof useT>["t"];

/** A share 0..1 as a percentage with one decimal, as a number for the spreadsheet. */
const percent = (n?: number) => (typeof n === "number" ? Math.round(n * 1000) / 10 : null);

/**
 * The usage report as one section — drawn the same on screen, on the print
 * page and as the Excel sheet (components/jobs/reports.tsx). Money is whole
 * francs, with the currency in the column title. The totals close the table.
 */
export function usageSections(r: EquipmentReport, t: Translate): Section[] {
  const row = (x: Partial<ReportRow>, first: string, category = "", mode = "") => [
    first,
    category,
    mode,
    x.totalUnits ?? null,
    x.available ?? null,
    x.rentals ?? null,
    x.unitHoursRented ?? null,
    percent(x.utilization),
    x.revenue ?? null,
    x.maintenanceUnits ?? null,
    x.issues ?? null,
    x.soldUnits ?? null
  ];
  return [
    {
      title: t("eq.report.table"),
      columns: [
        t("nav.equipment.items"),
        t("eq.f.category"),
        t("eq.f.mode"),
        t("eq.stock.total"),
        t("eq.stock.availableCol"),
        t("eq.report.rentals"),
        t("eq.report.unitHours"),
        t("eq.report.utilization"),
        `${t("eq.report.revenue")} (CDF)`,
        t("eq.stock.maintenanceCol"),
        t("eq.report.issues"),
        t("eq.stock.soldCol")
      ],
      rows: [
        ...r.rows.map((x) =>
          row(x, lz(x.name), lz(x.category?.name), MODE_LABEL[x.mode] ? t(MODE_LABEL[x.mode]) : x.mode)
        ),
        ...(r.totals && r.rows.length ? [row(r.totals, t("common.total"))] : [])
      ]
    }
  ];
}
