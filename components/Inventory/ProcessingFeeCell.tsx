import type { Money } from "@/api/functions/admin.api";
import { TableCell } from "@/components/ui/table";
import { formatMoney } from "@/lib/functions/format.lib";
import { useT } from "@/lib/i18n/useT";

/**
 * The processing fee recorded on an item, as a list column. 0 is not a charge
 * of nothing: it means the fee is already in the price, so it says "Included".
 */
export default function ProcessingFeeCell({ fee }: { fee?: Money }) {
  const { t, locale } = useT();
  const francs = fee?.CDF ?? 0;
  return (
    <TableCell className="text-end tabular-nums">
      {francs > 0 ? (
        formatMoney(francs, "CDF", locale)
      ) : (
        <span className="text-muted-foreground">{t("inv.processingFee.included")}</span>
      )}
    </TableCell>
  );
}
