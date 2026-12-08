import { getEquipmentReport } from "@/api/functions/equipment.api";
import { PrintPage } from "@/components/jobs/reports";
import QueryError from "@/components/QueryError";
import { usageSections } from "@/components/equipment/report";
import { formatDate } from "@/lib/functions/format.lib";
import { useT } from "@/lib/i18n/useT";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";

/** The usage report over a period (?from=&to=&category=&equipment=), ready to print or save as PDF. */
export default function EquipmentReportPrint() {
  const { query, isReady } = useRouter();
  const { t } = useT();
  const str = (k: string) => (typeof query[k] === "string" ? (query[k] as string) : "");
  const params = { from: str("from"), to: str("to"), category: str("category"), equipment: str("equipment") };
  const { data, isError, error, refetch } = useQuery({
    queryKey: ["equipment-report", params],
    queryFn: () => getEquipmentReport(params),
    enabled: isReady && Boolean(params.from && params.to)
  });
  return (
    <PrintPage
      title={t("nav.equipment.report")}
      subtitle={`${formatDate(data?.period?.from ?? params.from)} – ${formatDate(data?.period?.to ?? params.to)}`}
      sections={data ? usageSections(data, t) : undefined}
      state={
        isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : (
          <p className="text-sm text-zinc-500">{t("common.loading")}</p>
        )
      }
    />
  );
}
