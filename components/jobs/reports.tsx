import type { Money } from "@/api/functions/admin.api";
import type { CompanyReport, PostingReport, Stage } from "@/api/functions/jobs.api";
import { personName, refName, STAGES, word } from "@/components/jobs/shared";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { formatDate, formatDateTime } from "@/lib/functions/format.lib";
import { numberLocale } from "@/lib/i18n/dictionaries";
import { useT } from "@/lib/i18n/useT";
import { wallClock } from "@/components/visa/shared";
import { Printer } from "lucide-react";
import Head from "next/head";

/**
 * The two reports as sections (a title, its columns, its rows), drawn the same
 * way on screen, on the print page and as the sheets of the Excel file. Money
 * is whole francs, as a number, with the currency in the column title.
 */

type Translate = ReturnType<typeof useT>["t"];
type Cell = string | number | null | undefined;
export interface Section {
  title: string;
  columns: string[];
  rows: Cell[][];
}

const francs = (m?: Money | number | null) =>
  m === undefined || m === null ? null : typeof m === "number" ? m : (m.CDF ?? null);
const avg = (n?: number | null) => (n === undefined || n === null ? null : Math.round(n));

export function postingSections(r: PostingReport, t: Translate): Section[] {
  const p = r.posting;
  const fc = (label: string) => `${label} (CDF)`;
  return [
    {
      title: t("jobs.report.posting"),
      columns: [t("jobs.report.field"), t("jobs.report.value")],
      rows: [
        [t("jobs.reference"), p.reference],
        [t("jobs.f.title"), p.title],
        [t("jobs.f.company"), p.companyName || refName(p.company)],
        [t("jobs.f.category"), refName(p.category)],
        [t("common.status"), word(t, "status", p.status)],
        [t("jobs.f.positions"), p.positions],
        [t("jobs.f.city"), [p.city, p.country].filter(Boolean).join(", ")],
        [t("jobs.publishedAt"), formatDate(p.publishedAt)],
        [t("jobs.f.closesAt"), formatDate(p.closesAt)]
      ]
    },
    {
      title: t("jobs.report.stages"),
      columns: [t("jobs.stageCol"), t("jobs.report.count")],
      rows: STAGES.map((s) => [word(t, "stage", s), r.counts?.[s] ?? 0])
    },
    {
      title: t("jobs.report.candidates"),
      columns: [
        t("jobs.candidate"),
        t("jobs.stageCol"),
        t("jobs.source"),
        t("jobs.averageScore"),
        t("jobs.evaluations"),
        t("jobs.interviewAt"),
        fc(t("jobs.offer.compensation")),
        t("jobs.offer.period"),
        t("jobs.offer.answer"),
        fc(t("jobs.placement.compensation")),
        t("jobs.offer.period"),
        t("jobs.placement.commissionPercent"),
        fc(t("jobs.placement.commissionAmount")),
        t("jobs.placement.schedule"),
        t("jobs.placement.signedAt")
      ],
      rows: r.applications.map((a) => [
        a.candidateName,
        word(t, "stage", a.stage),
        a.source ? word(t, "sourceName", a.source) : "",
        avg(a.averageScore),
        a.evaluations?.length ?? 0,
        a.interviewAt ? wallClock(a.interviewAt) : "",
        francs(a.offer?.compensation),
        a.offer ? word(t, "period", a.offer.period) : "",
        a.offerAnswer ? (a.offerAnswer.accepted ? t("jobs.offer.accepted") : t("jobs.offer.declined")) : "",
        francs(a.placement?.compensation),
        a.placement ? word(t, "period", a.placement.period) : "",
        a.placement?.commission?.mode === "PERCENT" ? (a.placement.commission.percent ?? null) : null,
        a.placement ? (a.placement.commissionFrancs ?? francs(a.placement.commission?.amount)) : null,
        a.placement ? word(t, "schedule", a.placement.commissionSchedule) : "",
        a.placement ? formatDate(a.placement.contractSignedAt) : ""
      ])
    },
    {
      title: t("jobs.evaluations"),
      columns: [
        t("jobs.candidate"),
        t("jobs.eval.by"),
        t("jobs.eval.score"),
        t("jobs.eval.comment"),
        t("jobs.eval.at")
      ],
      rows: r.applications.flatMap((a) =>
        (a.evaluations ?? []).map((e) => [
          a.candidateName,
          (typeof e.by === "string" ? e.by : e.by?.name || e.by?.adminEmail) ||
            e.name ||
            word(t, "evalBy", e.kind ?? (typeof e.by === "object" ? e.by?.kind : undefined)),
          e.score,
          e.comment,
          formatDate(e.at)
        ])
      )
    }
  ];
}

export function companySections(r: CompanyReport, t: Translate): Section[] {
  const fc = (label: string) => `${label} (CDF)`;
  const amounts = Object.entries(r.totals.commissionAmounts ?? {});
  return [
    {
      title: t("jobs.report.summary"),
      columns: [t("jobs.report.field"), t("jobs.report.value")],
      rows: [
        [t("jobs.f.company"), personName(r.company)],
        [t("jobs.report.period"), `${formatDate(r.period?.from)} – ${formatDate(r.period?.to)}`],
        [t("jobs.report.postings"), r.totals.postings],
        [t("jobs.report.applications"), r.totals.applications],
        [t("jobs.report.hires"), r.totals.hires],
        [t("jobs.report.commissionPercentAverage"), r.totals.commissionPercentAverage ?? null],
        ...amounts.map(([schedule, m]): Cell[] => [
          fc(`${t("jobs.placement.commissionAmount")} · ${word(t, "schedule", schedule)}`),
          francs(m)
        ])
      ]
    },
    {
      title: t("jobs.report.postings"),
      columns: [
        t("jobs.reference"),
        t("jobs.f.title"),
        t("jobs.f.category"),
        t("common.status"),
        t("jobs.f.positions"),
        t("jobs.publishedAt"),
        t("jobs.report.applications"),
        t("jobs.report.hires")
      ],
      rows: r.postings.map((p) => [
        p.reference,
        p.title,
        refName(p.category),
        word(t, "status", p.status),
        p.positions,
        formatDate(p.publishedAt),
        Object.values(p.counts ?? {}).reduce((n, c) => n + (c ?? 0), 0),
        p.hires?.length ?? 0
      ])
    },
    {
      title: t("jobs.report.stagesByPosting"),
      columns: [t("jobs.reference"), t("jobs.stageCol"), t("jobs.report.count")],
      rows: r.postings.flatMap((p) =>
        STAGES.filter((s: Stage) => (p.counts?.[s] ?? 0) > 0).map((s) => [
          p.reference,
          word(t, "stage", s),
          p.counts?.[s] ?? 0
        ])
      )
    },
    {
      title: t("jobs.report.hires"),
      columns: [
        t("jobs.reference"),
        t("jobs.candidate"),
        fc(t("jobs.placement.compensation")),
        t("jobs.offer.period"),
        t("jobs.placement.commissionPercent"),
        fc(t("jobs.placement.commissionAmount")),
        t("jobs.placement.schedule"),
        t("jobs.placement.signedAt")
      ],
      rows: r.postings.flatMap((p) =>
        (p.hires ?? []).map((h) => [
          p.reference,
          h.candidateName,
          francs(h.compensation),
          word(t, "period", h.period),
          h.commission?.mode === "PERCENT" ? (h.commission.percent ?? null) : null,
          h.commissionFrancs ?? francs(h.commission?.amount),
          word(t, "schedule", h.commissionSchedule),
          formatDate(h.contractSignedAt)
        ])
      )
    }
  ];
}

/** One sheet per section, header row bold; the .xlsx is built here, in the browser. */
export async function downloadXlsx(fileName: string, sections: Section[]) {
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  const used = new Set<string>();
  for (const s of sections) {
    // Sheet names: 31 characters, none of []:*?/\ , and unique.
    const base = s.title.replace(/[[\]:*?/\\]/g, " ").slice(0, 31);
    let name = base;
    for (let n = 2; used.has(name); n++) name = `${base.slice(0, 28)} ${n}`;
    used.add(name);
    const sheet = book.addWorksheet(name);
    sheet.addRow(s.columns).font = { bold: true };
    s.rows.forEach((row) => sheet.addRow(row.map((c) => (c === undefined ? null : c))));
    sheet.columns.forEach((col, i) => {
      const longest = Math.max(
        s.columns[i]?.length ?? 0,
        ...s.rows.map((r) => String(r[i] ?? "").length)
      );
      col.width = Math.min(60, Math.max(10, longest + 2));
    });
  }
  const buffer = await book.xlsx.writeBuffer();
  const url = URL.createObjectURL(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

/** The sections as tables, on screen and on paper. */
export function ReportTables({ sections }: { sections: Section[] }) {
  const { t, locale } = useT();
  const cell = (c: Cell) =>
    typeof c === "number" ? c.toLocaleString(numberLocale(locale)) : c || "—";
  return (
    <div className="flex flex-col gap-6">
      {sections.map((s) => (
        <section key={s.title} className="break-inside-avoid-page">
          <h2 className="mb-2 text-sm font-semibold">{s.title}</h2>
          {s.rows.length ? (
            <div className="overflow-x-auto rounded-md border print:overflow-visible">
              <table className="w-full text-xs">
                <thead className="bg-muted/60 print:bg-transparent">
                  <tr>
                    {s.columns.map((c, i) => (
                      <th key={i} className="border-b px-2 py-1.5 text-start font-semibold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((r, i) => (
                    <tr key={i} className="border-b last:border-0">
                      {r.map((c, j) => (
                        <td
                          key={j}
                          className={`px-2 py-1 align-top ${typeof c === "number" ? "text-end tabular-nums" : ""}`}
                        >
                          {cell(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{t("jobs.report.none")}</p>
          )}
        </section>
      ))}
    </div>
  );
}

/** A clean A4 page: the agency, the report's name, when it was made, the tables. */
export function PrintPage({
  title,
  subtitle,
  sections,
  state
}: {
  title: string;
  subtitle?: string;
  sections?: Section[];
  /** Shown instead of the tables while loading or on an error. */
  state?: React.ReactNode;
}) {
  const { t } = useT();
  return (
    <div className="min-h-screen bg-white text-black">
      <Head>
        <title>{`${title} · ${BRAND}`}</title>
      </Head>
      <style>{"@page { size: A4; margin: 12mm; } @media print { body { background: white; } }"}</style>
      <div className="mx-auto max-w-[210mm] p-8 print:max-w-none print:p-0">
        <div className="mb-6 flex items-start justify-between gap-4 border-b pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {BRAND.replace(/\s*Admin$/, "")}
            </p>
            <h1 className="mt-1 text-xl font-semibold">{title}</h1>
            {subtitle ? <p className="text-sm text-zinc-600">{subtitle}</p> : null}
            <p className="mt-1 text-xs text-zinc-500">
              {t("jobs.report.generatedAt", { date: formatDateTime(new Date()) })}
            </p>
          </div>
          <Button className="gap-2 print:hidden" onClick={() => window.print()} disabled={!sections}>
            <Printer className="size-4" />
            {t("jobs.report.print")}
          </Button>
        </div>
        {sections ? <ReportTables sections={sections} /> : state}
      </div>
    </div>
  );
}
