import { getCompanyReport } from "@/api/functions/jobs.api";
import { companySections, PrintPage } from "@/components/jobs/reports";
import QueryError from "@/components/QueryError";
import { formatDate } from "@/lib/functions/format.lib";
import { useT } from "@/lib/i18n/useT";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";

/** A partner company's report over a period (?from=&to=), ready to print or save as PDF. */
export default function CompanyReportPrint() {
  const { query } = useRouter();
  const id = query.id as string | undefined;
  const from = query.from as string | undefined;
  const to = query.to as string | undefined;
  const { t } = useT();
  const { data, isError, error, refetch } = useQuery({
    queryKey: ["job-company-report", id, from, to],
    queryFn: () => getCompanyReport(id as string, from, to),
    enabled: Boolean(id)
  });
  return (
    <PrintPage
      title={data?.company?.name ? t("jobs.report.companyTitle", { name: data.company.name }) : t("jobs.report.title")}
      subtitle={data ? `${formatDate(data.period?.from ?? from)} – ${formatDate(data.period?.to ?? to)}` : undefined}
      sections={data ? companySections(data, t) : undefined}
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
