import { listEquipment, type Equipment } from "@/api/functions/equipment.api";
import AssetImage from "@/components/Form/AssetImage";
import { OptionSelect } from "@/components/Form/OptionSelect";
import ProcessingFeeCell from "@/components/Inventory/ProcessingFeeCell";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { PAGE_SIZE, usePage } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import { CitySelect } from "@/components/Transfers/transfers.lib";
import { StatusBadge, StatusFilter } from "@/components/VehicleSales/shared";
import {
  idOf,
  MODE_LABEL,
  nameOf,
  StockBadges,
  useEquipmentCategories
} from "@/components/equipment/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { useDebounce } from "@/hooks/utils/useDebounce";
import { lz } from "@/lib/functions/localized.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";

/** Every piece of equipment, rented or sold, with its stock at a glance. */
export default function EquipmentListPage() {
  const router = useRouter();
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("inventory:write");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [mode, setMode] = useState("");
  const [city, setCity] = useState("");
  const [status, setStatus] = useState("");
  // A category's "n equipment" link lands here filtered.
  useEffect(() => {
    if (typeof router.query.category === "string") setCategory(router.query.category);
  }, [router.query.category]);

  const term = useDebounce(q.trim(), 300);
  const filters = { q: term, category, mode, city, status };
  const [page, setPage] = usePage(JSON.stringify(filters));
  const params = { ...filters, page, limit: PAGE_SIZE };
  const { data, isLoading, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: ["equipment", params],
    queryFn: () => listEquipment(params),
    refetchOnMount: "always",
    placeholderData: keepPreviousData
  });
  const { data: categories } = useEquipmentCategories();
  const categoryOf = (e: Equipment) =>
    nameOf(e.category) || lz(categories?.find((c) => c.id === idOf(e.category))?.name);
  const filtered = Object.values(filters).some(Boolean);
  const columns = 6;

  return (
    <AdminLayout title={t("nav.equipment")} description={t("eq.list.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-48 max-w-sm flex-1">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={t("eq.list.search")}
              aria-label={t("eq.list.search")}
              className="ps-9"
            />
          </div>
          <OptionSelect
            aria-label={t("eq.f.category")}
            className="w-auto min-w-40"
            value={category}
            onChange={setCategory}
            options={[
              { value: "", label: t("eq.list.allCategories") },
              ...(categories ?? []).map((c) => ({ value: c.id, label: lz(c.name) }))
            ]}
          />
          <OptionSelect
            aria-label={t("eq.f.mode")}
            className="w-auto min-w-36"
            value={mode}
            onChange={setMode}
            options={[
              { value: "", label: t("eq.list.allModes") },
              { value: "RENTAL", label: t("eq.mode.RENTAL") },
              { value: "SALE", label: t("eq.mode.SALE") }
            ]}
          />
          <CitySelect any value={city} onChange={setCity} />
          <StatusFilter value={status} onChange={setStatus} />
          {canWrite ? (
            <Link href="/equipment/new" className="ms-auto">
              <Button className="gap-2">
                <Plus className="size-4" />
                {t("eq.new")}
              </Button>
            </Link>
          ) : null}
        </div>

        {isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : (
          <div
            aria-busy={isPlaceholderData || undefined}
            className={cn("overflow-x-auto rounded-lg border bg-background", isPlaceholderData && "opacity-60")}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("eq.f.mode")}</TableHead>
                  <TableHead>{t("common.city")}</TableHead>
                  <TableHead>{t("eq.stock.title")}</TableHead>
                  <TableHead className="text-end">{t("inv.processingFee")}</TableHead>
                  <TableHead>{t("common.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody inert={isPlaceholderData || undefined}>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-muted-foreground">
                      {t("common.loading")}
                    </TableCell>
                  </TableRow>
                ) : !data?.items.length ? (
                  <TableRow>
                    <TableCell colSpan={columns} className="py-10 text-center text-sm text-muted-foreground">
                      {filtered ? t("common.noResults") : t("eq.list.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  data.items.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <AssetImage
                            src={e.images?.[0]}
                            className="h-9 w-14 shrink-0 object-cover"
                            title={e.images?.length ? undefined : t("inv.list.noImage")}
                          />
                          <div className="min-w-0">
                            <Link href={`/equipment/${e.id}`} className="font-medium hover:underline">
                              {lz(e.name) || "—"}
                            </Link>
                            <p className="text-xs text-muted-foreground">{categoryOf(e) || "—"}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline">{MODE_LABEL[e.mode] ? t(MODE_LABEL[e.mode]) : e.mode}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{e.city || "—"}</TableCell>
                      <TableCell>
                        <StockBadges item={e} />
                      </TableCell>
                      <ProcessingFeeCell fee={e.processingFee} />
                      <TableCell>
                        <StatusBadge value={e.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager
          page={page}
          total={data?.total ?? 0}
          onPage={setPage}
          noun={t("eq.one")}
          plural={t("eq.other")}
        />
      </div>
    </AdminLayout>
  );
}
