import {
  addRecruiter,
  decideRecruiter,
  listRecruiters,
  revokeRecruiter,
  type Recruiter,
  type RecruiterStatus
} from "@/api/functions/jobs.api";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { jobError, useJobLists, word } from "@/components/jobs/shared";
import AdminLayout from "@/components/Layout/AdminLayout";
import Pager, { usePaged } from "@/components/Pager";
import QueryError from "@/components/QueryError";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useDebounce } from "@/hooks/utils/useDebounce";
import { formatDate } from "@/lib/functions/format.lib";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { formatPhoneNumberIntl } from "react-phone-number-input";
import { toast } from "sonner";

const TABS: RecruiterStatus[] = ["PENDING", "APPROVED", "REJECTED", "REVOKED"];

/** Customers asking to recruit for a partner company: approve, refuse, revoke. */
export default function RecruitersPage() {
  const router = useRouter();
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("jobs:write");
  const asked = router.query.status as RecruiterStatus;
  const status = TABS.includes(asked) ? asked : "PENDING";
  const [q, setQ] = useState("");
  const term = useDebounce(q.trim(), 300);
  // Refuse or revoke: both want a reason.
  const [asking, setAsking] = useState<{ r: Recruiter; kind: "refuse" | "revoke" } | null>(null);
  const [reason, setReason] = useState("");
  const [adding, setAdding] = useState(false);

  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["job-recruiters", status, term],
    queryFn: () => listRecruiters(status, term),
    refetchOnMount: "always"
  });
  const { rows, pager } = usePaged(data, `${status}|${term}`);

  const { mutate: act, isPending } = useMutation({
    mutationFn: (v: { r: Recruiter; kind: "approve" | "refuse" | "revoke"; reason?: string }) =>
      v.kind === "revoke"
        ? revokeRecruiter(v.r.id, v.reason ?? "")
        : decideRecruiter(v.r.id, v.kind === "approve", v.reason),
    meta: { showToast: false },
    onSuccess: () => {
      setAsking(null);
      setReason("");
      toast.success(t("jobs.updated"));
    },
    onError: (e) => toast.error(jobError(e, t))
  });

  const columns = canWrite ? 6 : 5;
  return (
    <AdminLayout title={t("nav.jobs.recruiters")} description={t("jobs.rec.description")}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-1 border-b pb-2">
          {TABS.map((s) => (
            <Link
              key={s}
              href={`/recruitment/recruiters?status=${s}`}
              className={cn(
                "rounded-md px-3 py-1.5 text-sm transition-colors",
                status === s ? "bg-foreground font-medium text-background" : "text-muted-foreground hover:bg-muted"
              )}
            >
              {word(t, "recruiterStatus", s)}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("jobs.rec.search")} className="ps-9" />
          </div>
          {canWrite ? (
            <Button size="sm" className="ms-auto gap-2" onClick={() => setAdding(true)}>
              <Plus className="size-4" />
              {t("jobs.rec.add")}
            </Button>
          ) : null}
        </div>

        <div className="overflow-x-auto rounded-lg border bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("jobs.rec.customer")}</TableHead>
                <TableHead>{t("jobs.f.company")}</TableHead>
                <TableHead>{t("jobs.rec.position")}</TableHead>
                <TableHead>{t("common.notes")}</TableHead>
                <TableHead>{t("common.created")}</TableHead>
                {canWrite ? <TableHead className="text-end">{t("common.actions")}</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={columns} className="py-10 text-center text-muted-foreground">
                    {t("common.loading")}
                  </TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={columns} className="p-0">
                    <QueryError onRetry={() => refetch()} />
                  </TableCell>
                </TableRow>
              ) : !rows.length ? (
                <TableRow>
                  <TableCell colSpan={columns} className="py-10 text-center text-sm text-muted-foreground">
                    {t("jobs.rec.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      {r.customer?.id ? (
                        <Link href={`/customers/${r.customer.id}`} className="font-medium hover:underline">
                          {r.customer?.name || "—"}
                        </Link>
                      ) : (
                        <span className="font-medium">{r.customer?.name || "—"}</span>
                      )}
                      {r.customer?.phone ? (
                        <div className="text-xs text-muted-foreground tabular-nums" dir="ltr">
                          {formatPhoneNumberIntl(r.customer.phone) || r.customer.phone}
                        </div>
                      ) : null}
                      {r.customer?.email ? <div className="text-xs text-muted-foreground">{r.customer.email}</div> : null}
                    </TableCell>
                    <TableCell className="text-sm">{r.company?.name || "—"}</TableCell>
                    <TableCell className="text-sm">{r.position || "—"}</TableCell>
                    <TableCell className="max-w-64 whitespace-normal text-sm text-muted-foreground">
                      {r.note || "—"}
                      {r.decision?.reason ? (
                        <span className="mt-1 block text-xs text-red-700 dark:text-red-400">{r.decision.reason}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(r.createdAt)}
                      {r.decision?.at ? (
                        <div className="text-xs">
                          {t("jobs.rec.decided", { date: formatDate(r.decision.at) })}
                          {r.decision.by ? ` · ${r.decision.by}` : ""}
                        </div>
                      ) : null}
                    </TableCell>
                    {canWrite ? (
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          {r.status === "PENDING" ? (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={isPending}
                                onClick={() => setAsking({ r, kind: "refuse" })}
                              >
                                {t("jobs.rec.refuse")}
                              </Button>
                              <Button size="sm" disabled={isPending} onClick={() => act({ r, kind: "approve" })}>
                                {t("jobs.rec.approve")}
                              </Button>
                            </>
                          ) : r.status === "APPROVED" ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => setAsking({ r, kind: "revoke" })}
                            >
                              {t("jobs.rec.revoke")}
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
        <Pager {...pager} />
      </div>

      <Dialog open={Boolean(asking)} onOpenChange={(o) => !o && !isPending && setAsking(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{asking?.kind === "revoke" ? t("jobs.rec.revokeTitle") : t("jobs.rec.refuseTitle")}</DialogTitle>
            <DialogDescription>
              {t(asking?.kind === "revoke" ? "jobs.rec.revokeBody" : "jobs.rec.refuseBody", {
                name: asking?.r.customer?.name ?? "—",
                company: asking?.r.company?.name ?? "—"
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="recruiter-reason" className="text-xs">
              {t("common.reasonRequired")}
            </Label>
            <Textarea id="recruiter-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={isPending} onClick={() => setAsking(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={isPending || !reason.trim()}
              onClick={() => asking && act({ r: asking.r, kind: asking.kind, reason: reason.trim() })}
            >
              {asking?.kind === "revoke" ? t("jobs.rec.revoke") : t("jobs.rec.refuse")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {adding ? (
        <AddRecruiterDialog
          onClose={() => setAdding(false)}
          // Approved at once: show it where it now is.
          onAdded={() => router.replace("/recruitment/recruiters?status=APPROVED")}
        />
      ) : null}
    </AdminLayout>
  );
}

/**
 * The office adds a recruiter itself (round 12): the customer with this phone,
 * or a new contact without an account, recruiting for the company chosen.
 * The office's decision, so approved at once.
 */
function AddRecruiterDialog({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const { t } = useT();
  const { recruiting } = useJobLists();
  const [form, setForm] = useState({ phone: "", firstName: "", lastName: "", email: "", companyId: "", position: "" });
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const { mutate: save, isPending } = useMutation({
    mutationFn: () =>
      addRecruiter({
        phone: form.phone.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim() || undefined,
        email: form.email.trim() || undefined,
        companyId: form.companyId,
        position: form.position.trim()
      }),
    meta: { showToast: false },
    onSuccess: () => {
      toast.success(t("jobs.rec.added"));
      onClose();
      onAdded();
    },
    onError: (e) => toast.error(jobError(e, t, t("inv.restaurant.saveFailed")))
  });
  const valid = form.phone.trim() && form.firstName.trim() && form.companyId && form.position.trim();
  const box = (k: keyof typeof form, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`recruiter-${k}`} className="text-xs">
        {label}
      </Label>
      <Input id={`recruiter-${k}`} value={form[k]} onChange={(e) => set(k, e.target.value)} {...props} />
    </div>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("jobs.rec.add")}</DialogTitle>
          <DialogDescription>{t("jobs.rec.addBody")}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          {box("phone", `${t("common.phone")} *`, { type: "tel", dir: "ltr", placeholder: "+243…", maxLength: 40 })}
          {box("email", t("common.email"), { type: "email", dir: "ltr", maxLength: 200 })}
          {box("firstName", `${t("jobs.cand.firstName")} *`, { maxLength: 80 })}
          {box("lastName", t("jobs.cand.lastName"), { maxLength: 80 })}
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">{t("jobs.f.company")} *</Label>
            <OptionSelect
              aria-label={t("jobs.f.company")}
              placeholder={t("jobs.form.pickCompany")}
              value={form.companyId}
              onChange={(v) => set("companyId", v)}
              options={recruiting.map((c) => ({ value: c.id, label: c.name }))}
            />
          </div>
          {box("position", `${t("jobs.rec.position")} *`, { maxLength: 120 })}
        </div>
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={isPending || !valid} onClick={() => save()}>
            {isPending ? t("inv.restaurant.saving") : t("jobs.rec.addSubmit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
