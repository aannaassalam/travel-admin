import { getInvoice } from "@/api/functions/equipment.api";
import QueryError from "@/components/QueryError";
import { paperMoney } from "@/components/equipment/shared";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { formatDate, formatDateTime } from "@/lib/functions/format.lib";
import { numberLocale } from "@/lib/i18n/dictionaries";
import { useT } from "@/lib/i18n/useT";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import Head from "next/head";
import { useRouter } from "next/router";

/** An invoice on a clean A4 page, ready to print or save as PDF. Amounts in the booking's currency. */
export default function InvoicePrintPage() {
  const { query } = useRouter();
  const id = query.id as string | undefined;
  const { t, locale } = useT();
  const { data: inv, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["invoice", id],
    queryFn: () => getInvoice(id as string),
    enabled: Boolean(id)
  });
  const money = (n?: number) => paperMoney(n, inv?.currency ?? "CDF", locale);
  const title = inv ? `${t("eq.invoice.title")} ${inv.number}` : t("eq.invoice.title");

  return (
    <div className="min-h-screen bg-white text-black">
      <Head>
        <title>{`${title} · ${BRAND}`}</title>
      </Head>
      <style>{"@page { size: A4; margin: 14mm; } @media print { body { background: white; } }"}</style>
      <div className="mx-auto max-w-[210mm] p-8 print:max-w-none print:p-0">
        <div className="mb-6 flex items-start justify-between gap-4 border-b pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
              {inv?.agency?.name || BRAND.replace(/\s*Admin$/, "")}
            </p>
            {inv?.agency?.address ? <p className="text-xs text-zinc-500">{inv.agency.address}</p> : null}
            <h1 className="mt-1 text-xl font-semibold" dir="auto">
              {title}
            </h1>
            {inv ? (
              <p className="text-sm text-zinc-600">{t("eq.invoice.issuedOn", { date: formatDate(inv.issuedAt) })}</p>
            ) : null}
            {inv?.status === "VOID" ? (
              <p className="mt-1 text-sm font-semibold uppercase text-red-700">
                {t("eq.invoices.void")}
                {inv.voidReason ? ` — ${inv.voidReason}` : ""}
              </p>
            ) : null}
          </div>
          <Button className="gap-2 print:hidden" onClick={() => window.print()} disabled={!inv}>
            <Printer className="size-4" />
            {t("jobs.report.print")}
          </Button>
        </div>

        {isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : isLoading || !inv ? (
          <p className="text-sm text-zinc-500">{t("common.loading")}</p>
        ) : (
          <>
            <div className="mb-6 grid grid-cols-2 gap-6 text-sm">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{t("book.customer")}</p>
                <p className="font-medium">{inv.client?.name || "—"}</p>
                {inv.client?.phone ? <p dir="ltr">{inv.client.phone}</p> : null}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{t("eq.invoice.booking")}</p>
                <p className="font-mono" dir="ltr">
                  {inv.orderReference || (typeof inv.order === "object" ? inv.order.reference : "") || "—"}
                </p>
                {inv.period ? (
                  <p>
                    {t("eq.invoice.period", {
                      from: formatDateTime(inv.period.from),
                      to: formatDateTime(inv.period.to)
                    })}
                  </p>
                ) : null}
              </div>
            </div>

            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-400 text-xs uppercase tracking-wide text-zinc-500">
                  <th className="py-1.5 text-start font-semibold">{t("eq.invoice.line")}</th>
                  <th className="py-1.5 text-end font-semibold">{t("eq.invoice.qty")}</th>
                  <th className="py-1.5 text-end font-semibold">{t("eq.invoice.unitPrice")}</th>
                  <th className="py-1.5 text-end font-semibold">{t("eq.invoice.amount")}</th>
                </tr>
              </thead>
              <tbody>
                {inv.lines.map((l, i) => (
                  <tr key={i} className="border-b border-zinc-200 align-top">
                    <td className="py-1.5">{l.label}</td>
                    <td className="py-1.5 text-end tabular-nums">
                      {l.quantity.toLocaleString(numberLocale(locale))}
                    </td>
                    <td className="py-1.5 text-end tabular-nums">{money(l.unitPrice)}</td>
                    <td className="py-1.5 text-end tabular-nums">{money(l.amount)}</td>
                  </tr>
                ))}
                {inv.processingFee ? (
                  <tr className="border-b border-zinc-200">
                    <td className="py-1.5" colSpan={3}>
                      {t("ops.order.processingFees")}
                    </td>
                    <td className="py-1.5 text-end tabular-nums">{money(inv.processingFee)}</td>
                  </tr>
                ) : null}
              </tbody>
              <tfoot>
                <tr>
                  <td className="pt-3 text-base font-semibold" colSpan={3}>
                    {t("common.total")}
                  </td>
                  <td className="pt-3 text-end text-base font-semibold tabular-nums">{money(inv.total)}</td>
                </tr>
              </tfoot>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
