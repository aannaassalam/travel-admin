import { getEquipmentReport, listEquipment } from "@/api/functions/equipment.api";
import DateField from "@/components/DateField";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { downloadXlsx, ReportTables } from "@/components/jobs/reports";
import AdminLayout from "@/components/Layout/AdminLayout";
import QueryError from "@/components/QueryError";
import { message } from "@/components/Transfers/transfers.lib";
import { usageSections } from "@/components/equipment/report";
import { useEquipmentCategories } from "@/components/equipment/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { lz } from "@/lib/functions/localized.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Printer } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const monthStart = () => `${new Date().toISOString().slice(0, 7)}-01`;
const today = () => new Date().toISOString().slice(0, 10);

/** How much each piece of equipment worked over a period: rentals, unit-hours, utilisation, revenue, issues. */
export default function EquipmentReportPage() {
  const { t } = useT();
  const { can } = useCan();
  // The filters' lists are inventory; the report itself is orders:read.
  const lists = can("inventory:read");
  const [from, setFrom] = useState(monthStart());
  const [to, setTo] = useState(today());
  const [category, setCategory] = useState("");
  const [equipment, setEquipment] = useState("");
  const [exporting, setExporting] = useState(false);
  const params = { from, to, category, equipment };

  const { data: categories } = useEquipmentCategories(lists);
  const { data: items } = useQuery({
    queryKey: ["equipment", { category, limit: 100 }],
    queryFn: () => listEquipment({ category, limit: 100 }),
    staleTime: 60 * 1000,
    enabled: lists
  });
  const report = useQuery({
    queryKey: ["equipment-report", params],
    queryFn: () => getEquipmentReport(params),
    enabled: Boolean(from && to),
    placeholderData: keepPreviousData
  });
  const sections = report.data ? usageSections(report.data, t) : undefined;
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();

  const exportExcel = async () => {
    if (!sections) return;
    setExporting(true);
    try {
      await downloadXlsx(`equipements-${from}-${to}.xlsx`, sections);
    } catch (e) {
      toast.error(message(e, t("ops.order.actionFailed")));
    } finally {
      setExporting(false);
    }
  };

  return (
    <AdminLayout title={t("nav.equipment.report")} description={t("eq.report.description")}>
      <Card className="gap-0 p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Label className="text-xs">{t("ops.dash.from")}</Label>
            <DateField aria-label={t("ops.dash.from")} clearable={false} max={to} value={from} onChange={setFrom} />
          </div>
          <div className="w-40">
            <Label className="text-xs">{t("ops.dash.to")}</Label>
            <DateField aria-label={t("ops.dash.to")} clearable={false} min={from} value={to} onChange={setTo} />
          </div>
          {lists ? (
            <>
              <div className="w-52">
                <Label className="text-xs">{t("eq.f.category")}</Label>
                <OptionSelect
                  aria-label={t("eq.f.category")}
                  value={category}
                  onChange={(v) => {
                    setCategory(v);
                    setEquipment("");
                  }}
                  options={[
                    { value: "", label: t("eq.list.allCategories") },
                    ...(categories ?? []).map((c) => ({ value: c.id, label: lz(c.name) }))
                  ]}
                />
              </div>
              <div className="w-60">
                <Label className="text-xs">{t("nav.equipment.items")}</Label>
                <OptionSelect
                  aria-label={t("nav.equipment.items")}
                  value={equipment}
                  onChange={setEquipment}
                  options={[
                    { value: "", label: t("eq.report.allEquipment") },
                    ...(items?.items ?? []).map((e) => ({ value: e.id, label: lz(e.name) }))
                  ]}
                />
              </div>
            </>
          ) : null}
          <div className="ms-auto flex gap-2">
            <Button variant="outline" size="sm" className="gap-2" disabled={!sections || exporting} onClick={exportExcel}>
              <FileSpreadsheet className="size-4" />
              {exporting ? t("jobs.report.exporting") : t("jobs.report.excel")}
            </Button>
            <a href={`/equipment/report/print?${qs}`} target="_blank" rel="noreferrer">
              <Button variant="outline" size="sm" className="gap-2">
                <Printer className="size-4" />
                {t("jobs.report.pdf")}
              </Button>
            </a>
          </div>
        </div>
        <div className="mt-5">
          {report.isError ? (
            <QueryError error={report.error} onRetry={() => report.refetch()} />
          ) : !sections ? (
            <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
          ) : (
            <>
              <ReportTables sections={sections} />
              <p className="mt-3 text-[11px] text-muted-foreground">{t("eq.report.hint")}</p>
            </>
          )}
        </div>
      </Card>
    </AdminLayout>
  );
}
