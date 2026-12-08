import { listLocations, type StatusAction } from "@/api/functions/admin.api";
import {
  deleteEquipment,
  getEquipment,
  RATE_UNITS,
  saveEquipment,
  setEquipmentStatus,
  type EquipmentMode,
  type EquipmentSpec,
  type RateUnit
} from "@/api/functions/equipment.api";
import DeleteButton from "@/components/DeleteButton";
import ImageUploader from "@/components/Form/ImageUploader";
import LocalizedInput, { type Localized } from "@/components/Form/LocalizedInput";
import LocationPicker, { type Geo } from "@/components/Form/LocationPicker";
import MoneyInput, { formToMoney, moneyToForm } from "@/components/Form/MoneyInput";
import { OptionSelect } from "@/components/Form/OptionSelect";
import PromotionFields, { promotionBody, type PromotionDraft } from "@/components/Form/PromotionFields";
import SupplierSelect from "@/components/Form/SupplierSelect";
import VideoField from "@/components/Form/VideoField";
import AdminLayout from "@/components/Layout/AdminLayout";
import QueryError from "@/components/QueryError";
import { message } from "@/components/Transfers/transfers.lib";
import { STATUS_DONE, StatusActions, StatusBadge } from "@/components/VehicleSales/shared";
import StockCard from "@/components/equipment/StockCard";
import { idOf, MODE_LABEL, RATE_LABEL, useEquipmentCategories } from "@/components/equipment/shared";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLeaveGuard, useUnsaved } from "@/hooks/useUnsaved";
import { lz, toLocalized } from "@/lib/functions/localized.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

/**
 * A piece of equipment: what it is, how it is rented or sold, who owns it,
 * where it is collected — and, once saved, its stock. The counters move with
 * the bookings and the stock actions only, never by typing.
 */

const MAX_SPECS = 20;
type Rates = Record<`${RateUnit}${"Sell" | "Cost"}Price`, Record<string, string>>;
const blankRates = () =>
  Object.fromEntries(
    RATE_UNITS.flatMap((u) => [
      [`${u}SellPrice`, moneyToForm()],
      [`${u}CostPrice`, moneyToForm()]
    ])
  ) as Rates;

export default function EquipmentFormPage() {
  const { query } = useRouter();
  // A fresh form for each record, as the restaurant form.
  return <EquipmentForm key={String(query.id ?? "")} />;
}

function EquipmentForm() {
  const router = useRouter();
  const id = router.query.id as string;
  const isNew = !id || id === "new";
  const queryClient = useQueryClient();
  const { t } = useT();
  const { dirty, setDirty, isDirty, mark } = useUnsaved();
  const { can } = useCan();
  const canWrite = can("inventory:write");

  const [name, setName] = useState<Localized>({});
  const [description, setDescription] = useState<Localized>({});
  const [installationNotes, setInstallationNotes] = useState<Localized>({});
  const [form, setForm] = useState({
    category: "",
    mode: "RENTAL" as EquipmentMode,
    owner: "",
    city: "",
    pickupAddress: "",
    totalUnits: "1"
  });
  const [rates, setRates] = useState<Rates>(blankRates);
  const [deposit, setDeposit] = useState(moneyToForm());
  const [salePrice, setSalePrice] = useState(moneyToForm());
  const [saleCostPrice, setSaleCostPrice] = useState(moneyToForm());
  const [installationFee, setInstallationFee] = useState(moneyToForm());
  const [processingFee, setProcessingFee] = useState(moneyToForm());
  // Sent only once changed here, as on listings: an ended promotion must not block saving.
  const [promo, setPromo] = useState<PromotionDraft & { touched?: boolean }>({ old: {}, ends: "" });
  const [specs, setSpecs] = useState<EquipmentSpec[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoBusy, setVideoBusy] = useState(false);
  const [geo, setGeo] = useState<Geo>(null);

  const { data: item, isError, error, isFetching, isFetchedAfterMount, refetch } = useQuery({
    queryKey: ["equipment-item", id],
    queryFn: () => getEquipment(id),
    enabled: !isNew,
    refetchOnMount: "always"
  });
  const { data: categories } = useEquipmentCategories();
  const { data: locations } = useQuery({
    queryKey: ["locations"],
    queryFn: listLocations,
    staleTime: 5 * 60 * 1000
  });

  // Opened once THIS visit has read the record (see the restaurant form).
  const [opened, setOpened] = useState(false);
  if (!opened && item && isFetchedAfterMount && !isError) setOpened(true);

  useEffect(() => {
    const e = item;
    if (!e || isDirty()) return;
    setName(toLocalized(e.name));
    setDescription(toLocalized(e.description));
    setInstallationNotes(toLocalized(e.installationNotes));
    setForm({
      category: idOf(e.category),
      mode: e.mode ?? "RENTAL",
      owner: idOf(e.owner),
      city: e.city ?? "",
      pickupAddress: e.pickupAddress ?? "",
      totalUnits: String(e.totalUnits ?? 0)
    });
    setRates(
      Object.fromEntries(
        RATE_UNITS.flatMap((u) => [
          [`${u}SellPrice`, moneyToForm(e[`${u}SellPrice`])],
          [`${u}CostPrice`, moneyToForm(e[`${u}CostPrice`])]
        ])
      ) as Rates
    );
    setDeposit(moneyToForm(e.deposit));
    setSalePrice(moneyToForm(e.salePrice));
    setSaleCostPrice(moneyToForm(e.saleCostPrice));
    setInstallationFee(moneyToForm(e.installationFee));
    setProcessingFee(moneyToForm(e.processingFee));
    const old = (m?: { CDF?: number }) => moneyToForm(m?.CDF ? m : undefined);
    setPromo({
      old: {
        ...Object.fromEntries(RATE_UNITS.map((u) => [`${u}PromoCompareAtPrice`, old(e[`${u}PromoCompareAtPrice`])])),
        salePromoCompareAtPrice: old(e.salePromoCompareAtPrice)
      },
      ends: e.promoEndsAt?.slice(0, 10) ?? ""
    });
    setSpecs(e.specs ?? []);
    setImages(e.images ?? []);
    setVideoUrl(e.videoUrl ?? "");
    setGeo(e.geo ?? null);
  }, [item, isDirty]);

  const letGo = useLeaveGuard({ dirty, uploading: videoBusy });
  const touch = () => setDirty(true);
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    touch();
  };
  const setSpec = (i: number, patch: Partial<EquipmentSpec>) => {
    setSpecs((s) => s.map((x, n) => (n === i ? { ...x, ...patch } : x)));
    touch();
  };

  const rental = form.mode === "RENTAL";
  const sell = (u: RateUnit) => Number(rates[`${u}SellPrice`].CDF) || 0;
  // §4: an old price for each price on sale — a rate is on sale only above 0.
  const promoRows = rental
    ? RATE_UNITS.filter((u) => sell(u) > 0).map((u) => ({
        key: `${u}PromoCompareAtPrice`,
        label: t("inv.listing.promo.oldPrice", { name: t(RATE_LABEL[u]) }),
        sell: sell(u)
      }))
    : [{ key: "salePromoCompareAtPrice", label: t("inv.promo.oldPrice"), sell: Number(salePrice.CDF) || 0 }];

  const body = () => ({
    name,
    description,
    category: form.category,
    mode: form.mode,
    // Only this mode's prices: the other mode's stay as they were.
    ...(rental
      ? {
          ...Object.fromEntries(Object.entries(rates).map(([k, v]) => [k, formToMoney(v)])),
          deposit: formToMoney(deposit)
        }
      : {
          salePrice: formToMoney(salePrice),
          saleCostPrice: formToMoney(saleCostPrice),
          installationFee: formToMoney(installationFee),
          installationNotes
        }),
    processingFee: formToMoney(processingFee),
    ...(promo.touched ? promotionBody(promo, promoRows.map((r) => r.key)) : {}),
    // Blank rows are left out; each is "Puissance — 20 kVA".
    specs: specs
      .map((s) => ({ label: s.label.trim(), value: s.value.trim() }))
      .filter((s) => s.label && s.value),
    images,
    // Sent even when blank: "" is what removes a video on the server.
    videoUrl,
    // "" takes the owner away.
    owner: form.owner,
    city: form.city,
    pickupAddress: form.pickupAddress.trim(),
    geo,
    // The starting stock; afterwards only the stock actions move it.
    ...(isNew ? { totalUnits: Math.max(0, Math.floor(Number(form.totalUnits) || 0)) } : {})
  });

  const onError = (e: unknown) => toast.error(message(e, t("inv.restaurant.saveFailed")));
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["equipment-item", id] });
    queryClient.invalidateQueries({ queryKey: ["equipment"] });
  };

  const { mutate: save, isPending } = useMutation({
    mutationFn: async () => {
      const unchanged = mark();
      const saved = await saveEquipment(isNew ? undefined : id, body());
      return { saved, clean: unchanged() };
    },
    meta: { showToast: false },
    onSuccess: ({ saved, clean }) => {
      if (clean) {
        setDirty(false);
        setPromo((p) => ({ ...p, touched: false }));
      }
      refresh();
      toast.success(t("vs.saved"));
      if (isNew && saved?.id) {
        letGo();
        router.replace(`/equipment/${saved.id}`);
      }
    },
    onError
  });

  const { mutate: act, isPending: acting } = useMutation({
    mutationFn: (action: StatusAction) => setEquipmentStatus(id, action),
    meta: { showToast: false },
    onSuccess: (_r, action) => {
      refresh();
      toast.success(t(STATUS_DONE[action], { name: lz(name) }));
    },
    onError
  });

  if (isNew && !canWrite) {
    return (
      <AdminLayout title={t("eq.new")}>
        <p className="text-sm text-muted-foreground">{t("inv.restaurant.noWrite")}</p>
      </AdminLayout>
    );
  }
  if (!isNew && !opened) {
    return (
      <AdminLayout title={t("nav.equipment")}>
        {isError && !isFetching ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        )}
      </AdminLayout>
    );
  }

  const places = (locations?.items ?? []).filter((l) => l.isActive);
  const categoryOptions = (categories ?? []).filter((c) => c.isActive || c.id === form.category);
  const blockers = item?.publishBlockers ?? [];
  const canSave = Boolean(name.fr?.trim() && form.category);
  const money = (label: string, value: Record<string, string>, onChange: (v: Record<string, string>) => void, hint?: string) => (
    <MoneyInput
      disabled={!canWrite}
      label={label}
      hint={hint}
      value={value}
      onChange={(v) => {
        onChange(v);
        touch();
      }}
    />
  );

  return (
    <AdminLayout
      title={isNew ? t("eq.new") : lz(name) || t("nav.equipment")}
      description={t("eq.form.description")}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link href="/equipment">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="size-4 rtl:-scale-x-100" />
            {t("nav.equipment")}
          </Button>
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {canWrite && dirty && !isNew ? (
            <span className="text-xs text-amber-600 dark:text-amber-400">{t("inv.restaurant.unsaved")}</span>
          ) : null}
          {item ? <StatusBadge value={item.status} /> : null}
          {canWrite ? (
            <Button disabled={!canSave || isPending || videoBusy} onClick={() => save()}>
              {isPending ? t("inv.restaurant.saving") : t("common.save")}
            </Button>
          ) : null}
          {canWrite && item ? (
            <StatusActions
              status={item.status}
              name={lz(name)}
              dirty={dirty}
              blockers={blockers}
              busy={acting}
              onAction={act}
            />
          ) : null}
          {item ? (
            <DeleteButton
              permission="inventory:delete"
              what={t("eq.deleteWhat", { name: lz(name) })}
              consequence={t("eq.deleteConsequence")}
              onDelete={() => deleteEquipment(id)}
              onDeleted={() => {
                letGo();
                router.replace("/equipment");
              }}
            />
          ) : null}
        </div>
      </div>

      {!isNew && blockers.length > 0 ? (
        <Card className="mb-4 border-amber-300 bg-amber-50 p-4 dark:bg-amber-950/30">
          <p className="text-sm font-medium">{t("inv.restaurant.blockers")}</p>
          <ul className="mt-1 list-inside list-disc text-sm text-muted-foreground">
            {blockers.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <Card className="space-y-4 p-5">
            <h2 className="font-semibold">{t("inv.restaurant.details")}</h2>
            <LocalizedInput
              disabled={!canWrite}
              label={t("common.name")}
              required
              value={name}
              placeholder="Groupe électrogène 20 kVA"
              onChange={(v) => {
                setName(v);
                touch();
              }}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label className="text-xs">{t("eq.f.category")} *</Label>
                <OptionSelect
                  disabled={!canWrite}
                  aria-label={t("eq.f.category")}
                  value={form.category}
                  onChange={(v) => set("category", v)}
                  options={[
                    { value: "", label: t("eq.f.chooseCategory") },
                    ...categoryOptions.map((c) => ({ value: c.id, label: lz(c.name) }))
                  ]}
                />
                <p className="mt-1 text-[11px] text-muted-foreground">
                  <Link href="/equipment/categories" className="underline underline-offset-2">
                    {t("vs.editList")}
                  </Link>
                </p>
              </div>
              <div>
                <Label className="text-xs" id="eq-mode">
                  {t("eq.f.mode")} *
                </Label>
                <div className="flex gap-1 rounded-lg border bg-background p-1" role="group" aria-labelledby="eq-mode">
                  {(["RENTAL", "SALE"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={!canWrite}
                      aria-pressed={form.mode === m}
                      onClick={() => set("mode", m)}
                      className={cn(
                        "flex-1 rounded-md px-3 py-1 text-sm transition-colors disabled:opacity-60",
                        form.mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      {t(MODE_LABEL[m])}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {rental ? t("eq.f.modeRentalHint") : t("eq.f.modeSaleHint")}
                </p>
              </div>
            </div>
            <LocalizedInput
              disabled={!canWrite}
              label={t("inv.restaurant.descriptionLabel")}
              multiline
              rows={4}
              value={description}
              onChange={(v) => {
                setDescription(v);
                touch();
              }}
            />
          </Card>

          <Card className="space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">{t("eq.specs.title")}</h2>
              {canWrite ? (
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  disabled={specs.length >= MAX_SPECS}
                  onClick={() => {
                    setSpecs((s) => [...s, { label: "", value: "" }]);
                    touch();
                  }}
                >
                  <Plus className="size-3.5" />
                  {t("eq.specs.add")}
                </Button>
              ) : null}
            </div>
            {!specs.length ? (
              <p className="text-sm text-muted-foreground">{t("eq.specs.empty")}</p>
            ) : (
              specs.map((s, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="flex-1">
                    {i === 0 ? <Label className="text-xs">{t("eq.specs.label")}</Label> : null}
                    <Input
                      disabled={!canWrite}
                      aria-label={t("eq.specs.label")}
                      maxLength={60}
                      placeholder="Puissance"
                      value={s.label}
                      onChange={(e) => setSpec(i, { label: e.target.value })}
                    />
                  </div>
                  <div className="flex-1">
                    {i === 0 ? <Label className="text-xs">{t("eq.specs.value")}</Label> : null}
                    <Input
                      disabled={!canWrite}
                      aria-label={t("eq.specs.value")}
                      maxLength={120}
                      placeholder="20 kVA"
                      value={s.value}
                      onChange={(e) => setSpec(i, { value: e.target.value })}
                    />
                  </div>
                  {canWrite ? (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={t("eq.specs.remove", { name: s.label || String(i + 1) })}
                      onClick={() => {
                        setSpecs((all) => all.filter((_, n) => n !== i));
                        touch();
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  ) : null}
                </div>
              ))
            )}
            <p className="text-[11px] text-muted-foreground">{t("eq.specs.hint", { max: MAX_SPECS })}</p>
          </Card>

          <Card className="space-y-4 p-5">
            <h2 className="font-semibold">{t("eq.place.title")}</h2>
            <SupplierSelect
              disabled={!canWrite}
              label={t("eq.f.owner")}
              value={form.owner}
              onChange={(v) => set("owner", v)}
            />
            <p className="-mt-2 text-[11px] text-muted-foreground">{t("eq.f.ownerHint")}</p>
            <div>
              <Label className="text-xs">{t("common.city")} *</Label>
              {/* From the serviced locations, never typed: the website's town filter reads it. */}
              <OptionSelect
                disabled={!canWrite}
                aria-label={t("common.city")}
                value={form.city}
                onChange={(v) => set("city", v)}
                options={[
                  { value: "", label: t("inv.listing.selectLocation") },
                  ...places.map((l) => ({ value: l.name, label: l.name })),
                  // One saved before its location was switched off stays chosen.
                  ...(form.city && !places.some((l) => l.name === form.city)
                    ? [{ value: form.city, label: form.city }]
                    : [])
                ]}
              />
              {form.city && locations && !places.some((l) => l.name === form.city) ? (
                <p className="mt-1 text-xs text-amber-600">{t("inv.listing.notLive", { city: form.city })}</p>
              ) : null}
            </div>
            <div>
              <Label className="text-xs">{t("eq.f.pickupAddress")}</Label>
              <Input
                disabled={!canWrite}
                maxLength={300}
                value={form.pickupAddress}
                onChange={(e) => set("pickupAddress", e.target.value)}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">{t("eq.f.pickupHint")}</p>
            </div>
            <LocationPicker
              disabled={!canWrite}
              city={form.city}
              value={geo}
              onChange={(g) => {
                setGeo(g);
                touch();
              }}
            />
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card className="space-y-4 p-5">
            <h2 className="font-semibold">{rental ? t("eq.rates.title") : t("eq.sale.title")}</h2>
            {rental ? (
              <>
                <p className="-mt-2 text-xs text-muted-foreground">{t("eq.rates.hint")}</p>
                {RATE_UNITS.map((u) => (
                  <div key={u} className="grid gap-3 sm:grid-cols-2">
                    {money(
                      t("eq.rates.sell", { unit: t(RATE_LABEL[u]) }),
                      rates[`${u}SellPrice`],
                      (v) => setRates((r) => ({ ...r, [`${u}SellPrice`]: v }))
                    )}
                    {money(
                      t("eq.rates.cost", { unit: t(RATE_LABEL[u]) }),
                      rates[`${u}CostPrice`],
                      (v) => setRates((r) => ({ ...r, [`${u}CostPrice`]: v }))
                    )}
                  </div>
                ))}
                {money(t("eq.f.deposit"), deposit, setDeposit, t("eq.f.depositHint"))}
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {money(t("inv.restaurant.sellPrice"), salePrice, setSalePrice)}
                  {money(t("inv.restaurant.costPrice"), saleCostPrice, setSaleCostPrice, t("inv.restaurant.costHint"))}
                </div>
                {money(t("eq.f.installationFee"), installationFee, setInstallationFee, t("eq.f.installationFeeHint"))}
                <LocalizedInput
                  disabled={!canWrite}
                  label={t("eq.f.installationNotes")}
                  placeholder={t("eq.f.installationNotesPlaceholder")}
                  value={installationNotes}
                  onChange={(v) => {
                    setInstallationNotes(v);
                    touch();
                  }}
                />
              </>
            )}
            {money(t("inv.processingFee"), processingFee, setProcessingFee, t("inv.processingFeeHint"))}
            {promoRows.length ? (
              <PromotionFields
                disabled={!canWrite}
                value={promo}
                rows={promoRows}
                onChange={(patch) => {
                  setPromo((p) => ({ ...p, ...patch, touched: true }));
                  touch();
                }}
              />
            ) : null}
          </Card>

          {isNew ? (
            <Card className="space-y-2 p-5">
              <h2 className="font-semibold">{t("eq.stock.title")}</h2>
              <Label className="text-xs" htmlFor="eq-units">
                {t("eq.stock.startUnits")}
              </Label>
              <Input
                id="eq-units"
                type="number"
                min={0}
                step={1}
                className="max-w-32"
                value={form.totalUnits}
                onChange={(e) => set("totalUnits", e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">{t("eq.stock.startHint")}</p>
            </Card>
          ) : item ? (
            <StockCard item={item} canWrite={canWrite} />
          ) : null}

          <Card className="space-y-4 p-5">
            <ImageUploader
              label={t("inv.restaurant.images")}
              folder="equipment"
              value={images}
              onChange={(v) => {
                setImages(v);
                touch();
              }}
              minimum={1}
            />
            <VideoField
              onBusy={setVideoBusy}
              saving={isPending}
              disabled={!canWrite}
              value={videoUrl}
              onChange={(v) => {
                setVideoUrl(v);
                touch();
              }}
            />
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}
