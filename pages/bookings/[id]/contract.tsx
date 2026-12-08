import { getOrder } from "@/api/functions/admin.api";
import { getContract, type Signature } from "@/api/functions/equipment.api";
import { SignatureView } from "@/components/Form/SignaturePad";
import QueryError from "@/components/QueryError";
import { ContractText } from "@/components/equipment/BookingCards";
import { Button } from "@/components/ui/button";
import { BRAND } from "@/lib/brand";
import { formatDateTime } from "@/lib/functions/format.lib";
import { useT } from "@/lib/i18n/useT";
import { useQuery } from "@tanstack/react-query";
import { Printer } from "lucide-react";
import Head from "next/head";
import { useRouter } from "next/router";

/** A booking's contract on a clean A4 page: its frozen text and both signatures. */
export default function ContractPrintPage() {
  const { query } = useRouter();
  const id = query.id as string | undefined;
  const { t } = useT();
  const { data: contract, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["order-contract", id],
    queryFn: () => getContract(id as string),
    enabled: Boolean(id)
  });
  const { data: order } = useQuery({
    queryKey: ["order", id],
    queryFn: () => getOrder(id as string),
    enabled: Boolean(id)
  });
  const title = contract ? `${t("eq.contract.title")} ${contract.number}` : t("eq.contract.title");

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
              {BRAND.replace(/\s*Admin$/, "")}
            </p>
            <h1 className="mt-1 text-xl font-semibold">{title}</h1>
            {order ? <p className="text-sm text-zinc-600">{order.reference}</p> : null}
            {contract?.status === "VOID" ? (
              <p className="mt-1 text-sm font-semibold uppercase text-red-700">{t("eq.contract.status.VOID")}</p>
            ) : null}
          </div>
          <Button className="gap-2 print:hidden" onClick={() => window.print()} disabled={!contract}>
            <Printer className="size-4" />
            {t("jobs.report.print")}
          </Button>
        </div>
        {isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : isLoading ? (
          <p className="text-sm text-zinc-500">{t("common.loading")}</p>
        ) : !contract ? (
          <p className="text-sm text-zinc-500">{t("eq.contract.none")}</p>
        ) : (
          <>
            <ContractText contract={contract} className="whitespace-pre-wrap text-sm leading-relaxed" />
            <div className="mt-10 grid grid-cols-2 gap-8 break-inside-avoid">
              <Signed title={t("eq.contract.client")} sig={contract.client} />
              <Signed title={t("eq.contract.agency")} sig={contract.agency} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Signed({ title, sig }: { title: string; sig?: Signature }) {
  const { t } = useT();
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{title}</p>
      {sig ? (
        <>
          <SignatureView d={sig.signature} label={t("eq.contract.signatureOf", { name: sig.name })} className="border-zinc-300" />
          <p className="mt-2 text-sm font-medium">{sig.name}</p>
          <p className="text-xs text-zinc-500">{formatDateTime(sig.signedAt)}</p>
        </>
      ) : (
        <div className="flex aspect-[3/1] items-end border-b border-zinc-400 pb-1 text-xs text-zinc-400">
          {t("eq.contract.notYet")}
        </div>
      )}
    </div>
  );
}
