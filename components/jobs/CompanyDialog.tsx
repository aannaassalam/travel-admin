import { saveJobCompany, uploadJobCompanyLogo, type JobCompany } from "@/api/functions/jobs.api";
import ImageUploader from "@/components/Form/ImageUploader";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { jobError, refId, useJobLists } from "@/components/jobs/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { lz } from "@/lib/functions/localized.lib";
import { useT } from "@/lib/i18n/useT";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

/**
 * A company (a Partner) added or edited from Recruitment, under jobs:write
 * (round 12): the Companies page and the posting form's "+ New company".
 * Recruits through Flexi by default, off the homepage; the logo is needed
 * only to show it there.
 */
export default function CompanyDialog({
  company,
  onClose,
  onSaved
}: {
  company?: JobCompany;
  onClose: () => void;
  onSaved?: (saved: JobCompany) => void;
}) {
  const { t } = useT();
  const { companyTypes } = useJobLists();
  const [draft, setDraft] = useState({
    name: company?.name ?? "",
    companyType: refId(company?.companyType),
    logo: company?.logo ?? "",
    phone: company?.phone ?? "",
    email: company?.email ?? "",
    address: company?.address ?? "",
    recruits: company?.recruits ?? true,
    showOnHomepage: company?.showOnHomepage ?? false,
    isActive: company?.isActive ?? true
  });
  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) =>
    setDraft((d) => ({ ...d, [k]: v }));

  const { mutate: save, isPending } = useMutation({
    mutationFn: () =>
      saveJobCompany(company?.id, {
        ...draft,
        name: draft.name.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        address: draft.address.trim(),
        companyType: draft.companyType || null
      }),
    meta: { showToast: false },
    onSuccess: (saved) => {
      toast.success(t("jobs.saved"));
      onSaved?.(saved);
      onClose();
    },
    onError: (e) => toast.error(jobError(e, t, t("inv.restaurant.saveFailed")))
  });

  const logoMissing = draft.showOnHomepage && !draft.logo;
  const text = (k: "name" | "phone" | "email" | "address", label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div>
      <Label htmlFor={`company-${k}`} className="text-xs">
        {label}
      </Label>
      <Input id={`company-${k}`} value={draft[k]} onChange={(e) => set(k, e.target.value)} {...props} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && !isPending && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {company ? t("vs.cat.editTitle", { name: company.name }) : t("jobs.co.new")}
          </DialogTitle>
          <DialogDescription>{t("jobs.co.dialogBody")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {text("name", `${t("tr.partners.name")} *`, { maxLength: 120 })}
          <div>
            <Label className="text-xs">{t("jobs.partner.companyType")}</Label>
            <OptionSelect
              aria-label={t("jobs.partner.companyType")}
              value={draft.companyType}
              onChange={(v) => set("companyType", v)}
              options={[
                { value: "", label: "—" },
                ...companyTypes
                  .filter((c) => c.isActive || c.id === draft.companyType)
                  .map((c) => ({ value: c.id, label: lz(c.name) }))
              ]}
            />
          </div>
          {text("phone", t("common.phone"), { type: "tel", dir: "ltr", maxLength: 40 })}
          {text("email", t("common.email"), { type: "email", dir: "ltr", maxLength: 200 })}
          <div className="sm:col-span-2">
            {text("address", t("jobs.partner.address"), { maxLength: 300 })}
            <p className="mt-1 text-[11px] text-muted-foreground">{t("jobs.partner.officeOnly")}</p>
          </div>
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={draft.recruits} onCheckedChange={(v) => set("recruits", v)} />
            {t("jobs.partner.recruits")}
          </label>
          <label className="flex items-center gap-3 text-sm">
            <Switch checked={draft.showOnHomepage} onCheckedChange={(v) => set("showOnHomepage", v)} />
            {t("jobs.partner.showOnHomepage")}
          </label>
          <label className="flex items-center gap-3 text-sm sm:col-span-2">
            <Switch checked={draft.isActive} onCheckedChange={(v) => set("isActive", v)} />
            {t("jobs.co.activeSwitch")}
          </label>
          <div className="sm:col-span-2">
            <ImageUploader
              label={t("tr.partners.logo")}
              folder="partners"
              single
              upload={uploadJobCompanyLogo}
              permission="jobs:write"
              value={draft.logo ? [draft.logo] : []}
              onChange={(next) => set("logo", next[0] ?? "")}
            />
            <p
              className={
                logoMissing
                  ? "mt-1 text-[11px] text-amber-700 dark:text-amber-400"
                  : "mt-1 text-[11px] text-muted-foreground"
              }
            >
              {logoMissing ? t("jobs.co.logoNeeded") : t("jobs.co.logoHint")}
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" disabled={isPending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={isPending || !draft.name.trim() || logoMissing} onClick={() => save()}>
            {isPending ? t("inv.restaurant.saving") : t("common.save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
