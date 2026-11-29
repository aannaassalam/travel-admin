import { getPostingReport } from "@/api/functions/jobs.api";
import { postingSections, PrintPage } from "@/components/jobs/reports";
import QueryError from "@/components/QueryError";
import { useT } from "@/lib/i18n/useT";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/router";

/** One posting's report, ready to print or save as PDF from the browser. */
export default function PostingReportPrint() {
  const id = useRouter().query.id as string | undefined;
  const { t } = useT();
  const { data, isError, error, refetch } = useQuery({
    queryKey: ["job-posting-report", id],
    queryFn: () => getPostingReport(id as string),
    enabled: Boolean(id)
  });
  return (
    <PrintPage
      title={data ? t("jobs.report.postingTitle", { reference: data.posting.reference }) : t("jobs.report.title")}
      subtitle={data?.posting.title}
      sections={data ? postingSections(data, t) : undefined}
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
