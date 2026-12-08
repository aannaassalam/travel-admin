import { getCompanyReport, getJobStats, type Ref } from "@/api/functions/jobs.api";
import DateField from "@/components/DateField";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { companySections, downloadXlsx, ReportTables } from "@/components/jobs/reports";
import { jobError, refId, refName, useJobLists } from "@/components/jobs/shared";
import AdminLayout from "@/components/Layout/AdminLayout";
import QueryError from "@/components/QueryError";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useQuery } from "@tanstack/react-query";
import { FileSpreadsheet, Printer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

/**
 * Each tile opens the candidates it counts (round 12). The counts take every
 * profile, open to offers or not, so each link asks for `active=all` too.
 */
const CANDIDATES = "/recruitment/candidates?active=all";
const TILES: { key: "registered" | "unemployed" | "inEvaluation" | "inNegotiation" | "employed" | "blacklisted"; label: TranslationKey; hint: TranslationKey; href: string }[] = [
  { key: "registered", label: "jobs.stats.registered", hint: "jobs.stats.registeredHint", href: CANDIDATES },
  { key: "unemployed", label: "jobs.stats.unemployed", hint: "jobs.stats.unemployedHint", href: `${CANDIDATES}&employment=UNEMPLOYED` },
  { key: "inEvaluation", label: "jobs.stats.inEvaluation", hint: "jobs.stats.inEvaluationHint", href: `${CANDIDATES}&stage=evaluation` },
  { key: "inNegotiation", label: "jobs.stats.inNegotiation", hint: "jobs.stats.inNegotiationHint", href: `${CANDIDATES}&stage=negotiation` },
  { key: "employed", label: "jobs.stats.employed", hint: "jobs.stats.employedHint", href: `${CANDIDATES}&employment=EMPLOYED` },
  { key: "blacklisted", label: "jobs.stats.blacklisted", hint: "jobs.stats.blacklistedHint", href: `${CANDIDATES}&blacklisted=true` }
];

const yearStart = () => `${new Date().getFullYear()}-01-01`;
const today = () => new Date().toISOString().slice(0, 10);

/** The six candidate counters, the categories, the postings, and the company report. */
export default function JobStatsPage() {
  const { t } = useT();
  const { partners } = useJobLists();
  const { data: s, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["job-stats"],
    queryFn: getJobStats,
    refetchOnMount: "always"
  });

  const [company, setCompany] = useState("");
  const [from, setFrom] = useState(yearStart());
  const [to, setTo] = useState(today());
  const [exporting, setExporting] = useState(false);
  const report = useQuery({
    queryKey: ["job-company-report", company, from, to],
    queryFn: () => getCompanyReport(company, from, to),
    enabled: Boolean(company)
  });
  const sections = report.data ? companySections(report.data, t) : undefined;
  const companyName = partners.find((p) => p.id === company)?.name ?? "";
  const exportExcel = async () => {
    if (!sections) return;
    setExporting(true);
    try {
      const slug = companyName.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").toLowerCase();
      await downloadXlsx(`rapport-${slug || company}-${from}-${to}.xlsx`, sections);
    } catch (e) {
      toast.error(jobError(e, t));
    } finally {
      setExporting(false);
    }
  };

  return (
    <AdminLayout title={t("nav.jobs.stats")} description={t("jobs.stats.description")}>
      <div className="flex flex-col gap-8">
        {isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : (
          <>
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
              {TILES.map((tile) => (
                <Link key={tile.key} href={tile.href} className="rounded-xl">
                  <Card className="h-full gap-0 p-4 transition-colors hover:bg-muted/50">
                    <p className="text-sm font-medium leading-tight">{t(tile.label)}</p>
                    <p className="mt-2 text-2xl font-semibold tabular-nums">{isLoading ? "…" : (s?.[tile.key] ?? 0)}</p>
                    <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{t(tile.hint)}</p>
                  </Card>
                </Link>
              ))}
            </section>

            <section className="grid gap-4 lg:grid-cols-3">
              <Card className="gap-0 p-4">
                <h2 className="mb-3 text-sm font-medium">{t("jobs.stats.postings")}</h2>
                <dl className="grid grid-cols-2 gap-3">
                  {(
                    [
                      ["toApprove", "to-approve", "jobs.queue.toApprove"],
                      ["open", "open", "jobs.queue.open"],
                      ["closed", "closed", "jobs.queue.closed"],
                      ["filled", "filled", "jobs.queue.filled"]
                    ] as const
                  ).map(([k, queue, label]) => (
                    <Link
                      key={k}
                      href={`/recruitment/postings?queue=${queue}`}
                      className="rounded-md border p-3 hover:bg-muted/50"
                    >
                      <dt className="text-xs text-muted-foreground">{t(label)}</dt>
                      <dd className="text-xl font-semibold tabular-nums">{s?.postings?.[k] ?? 0}</dd>
                    </Link>
                  ))}
                  <Link
                    href="/recruitment/recruiters?status=PENDING"
                    className="col-span-2 rounded-md border p-3 hover:bg-muted/50"
                  >
                    <dt className="text-xs text-muted-foreground">{t("jobs.dash.recruiters")}</dt>
                    <dd className="text-xl font-semibold tabular-nums">{s?.recruitersToApprove ?? 0}</dd>
                  </Link>
                </dl>
              </Card>

              <Card className="gap-0 p-4 lg:col-span-2">
                <h2 className="mb-3 text-sm font-medium">{t("jobs.stats.byCategory")}</h2>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("jobs.f.category")}</TableHead>
                        <TableHead className="text-end">{t("jobs.stats.profiles")}</TableHead>
                        <TableHead className="text-end">{t("jobs.queue.open")}</TableHead>
                        <TableHead className="text-end">{t("jobs.report.hires")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {!s?.byCategory?.length ? (
                        <TableRow>
                          <TableCell colSpan={4} className="py-6 text-center text-sm text-muted-foreground">
                            {isLoading ? t("common.loading") : t("jobs.report.none")}
                          </TableCell>
                        </TableRow>
                      ) : (
                        s.byCategory.map((c, i) => (
                          <TableRow key={i}>
                            <TableCell className="font-medium">{refName(c.category) || "—"}</TableCell>
                            <TableCell className="text-end tabular-nums">
                              <Link
                                href={`${CANDIDATES}&category=${refId(c.category as Ref)}`}
                                className="underline-offset-2 hover:underline"
                              >
                                {c.profiles}
                              </Link>
                            </TableCell>
                            <TableCell className="text-end tabular-nums">
                              <Link
                                href={`/recruitment/postings?queue=open&category=${refId(c.category as Ref)}`}
                                className="underline-offset-2 hover:underline"
                              >
                                {c.openPostings}
                              </Link>
                            </TableCell>
                            <TableCell className="text-end tabular-nums">{c.hires}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </Card>
            </section>
          </>
        )}

        <section>
          <Card className="gap-0 p-4">
            <h2 className="mb-1 text-sm font-medium">{t("jobs.stats.companyReport")}</h2>
            <p className="mb-4 text-xs text-muted-foreground">{t("jobs.stats.companyReportHint")}</p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-64">
                <Label className="text-xs">{t("jobs.f.company")}</Label>
                <OptionSelect
                  aria-label={t("jobs.f.company")}
                  placeholder={t("jobs.form.pickCompany")}
                  value={company}
                  onChange={setCompany}
                  options={[...partners]
                    .sort((a, b) => Number(Boolean(b.recruits)) - Number(Boolean(a.recruits)))
                    .map((p) => ({ value: p.id, label: p.name }))}
                />
              </div>
              <div className="w-40">
                <Label className="text-xs">{t("ops.dash.from")}</Label>
                <DateField aria-label={t("ops.dash.from")} clearable={false} max={to} value={from} onChange={setFrom} />
              </div>
              <div className="w-40">
                <Label className="text-xs">{t("ops.dash.to")}</Label>
                <DateField aria-label={t("ops.dash.to")} clearable={false} min={from} value={to} onChange={setTo} />
              </div>
              <div className="ms-auto flex gap-2">
                <Button variant="outline" size="sm" className="gap-2" disabled={!sections || exporting} onClick={exportExcel}>
                  <FileSpreadsheet className="size-4" />
                  {exporting ? t("jobs.report.exporting") : t("jobs.report.excel")}
                </Button>
                {company ? (
                  <a
                    href={`/recruitment/reports/company/${company}?from=${from}&to=${to}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Button variant="outline" size="sm" className="gap-2">
                      <Printer className="size-4" />
                      {t("jobs.report.pdf")}
                    </Button>
                  </a>
                ) : (
                  <Button variant="outline" size="sm" className="gap-2" disabled>
                    <Printer className="size-4" />
                    {t("jobs.report.pdf")}
                  </Button>
                )}
              </div>
            </div>
            <div className="mt-5">
              {!company ? (
                <p className="text-sm text-muted-foreground">{t("jobs.stats.pickCompany")}</p>
              ) : report.isError ? (
                <QueryError error={report.error} onRetry={() => report.refetch()} />
              ) : !sections ? (
                <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
              ) : (
                <ReportTables sections={sections} />
              )}
            </div>
          </Card>
        </section>
      </div>
    </AdminLayout>
  );
}
