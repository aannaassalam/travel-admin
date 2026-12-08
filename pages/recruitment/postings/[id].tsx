import {
  addApplicationNote,
  addCandidatesToPosting,
  getPosting,
  getPostingReport,
  movePosting,
  moveApplication,
  saveOfficeEvaluation,
  savePosting,
  searchCandidates,
  type CandidateSearch,
  type CommissionSchedule,
  type ContractType,
  type EducationLevel,
  type JobApplication,
  type JobPosting,
  type PayPeriod,
  type PostingInput,
  type PostingStatus,
  type Stage,
  type StageMove
} from "@/api/functions/jobs.api";
import DateField, { DateTimeField } from "@/components/DateField";
import MoneyInput, { formToMoney, moneyToForm } from "@/components/Form/MoneyInput";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { downloadXlsx, postingSections } from "@/components/jobs/reports";
import {
  CandidateFilters,
  CONTRACTS,
  EDUCATION,
  errorCode,
  Fact,
  jobError,
  PERIODS,
  personName,
  PostingStatusBadge,
  refId,
  refName,
  SCHEDULES,
  StageBadge,
  STAGES,
  Timeline,
  useJobLists,
  word
} from "@/components/jobs/shared";
import CompanyDialog from "@/components/jobs/CompanyDialog";
import AdminLayout from "@/components/Layout/AdminLayout";
import { wallClock } from "@/components/visa/shared";
import Pager, { PAGE_SIZE, usePage } from "@/components/Pager";
import QueryError from "@/components/QueryError";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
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
import { useLeaveGuard, useUnsaved } from "@/hooks/useUnsaved";
import { formatDate, formatDateTime, formatMoney } from "@/lib/functions/format.lib";
import { lz } from "@/lib/functions/localized.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Circle,
  CircleDot,
  FileSpreadsheet,
  Printer,
  UserPlus,
  XCircle
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { Fragment, useEffect, useState } from "react";
import { formatPhoneNumberIntl } from "react-phone-number-input";
import { toast } from "sonner";

// --- The posting form ---------------------------------------------------------

interface Form {
  company: string;
  category: string;
  title: string;
  description: string;
  requirements: string;
  city: string;
  country: string;
  contractType: ContractType;
  positions: string;
  minEducation: string;
  minExperienceYears: string;
  /** Comma-separated while typed. */
  languages: string;
  closesAt: string;
  salaryText: string;
  showCompanyName: boolean;
  /** New only: "save as draft for review" (PENDING_APPROVAL) instead of publishing. */
  draft: boolean;
}

const BLANK: Form = {
  company: "",
  category: "",
  title: "",
  description: "",
  requirements: "",
  city: "",
  country: "CD",
  contractType: "PERMANENT",
  positions: "1",
  minEducation: "",
  minExperienceYears: "",
  languages: "",
  closesAt: "",
  salaryText: "",
  showCompanyName: false,
  draft: false
};

const toForm = (p: JobPosting): Form => ({
  company: refId(p.company),
  category: refId(p.category),
  title: p.title ?? "",
  description: p.description ?? "",
  requirements: p.requirements ?? "",
  city: p.city ?? "",
  country: p.country ?? "CD",
  contractType: p.contractType ?? "PERMANENT",
  positions: String(p.positions ?? 1),
  minEducation: p.minEducation ?? "",
  minExperienceYears: p.minExperienceYears == null ? "" : String(p.minExperienceYears),
  languages: (p.languages ?? []).join(", "),
  closesAt: p.closesAt ? p.closesAt.slice(0, 10) : "",
  salaryText: p.salaryText ?? "",
  showCompanyName: Boolean(p.showCompanyName),
  draft: false
});

const toInput = (f: Form, isNew: boolean): PostingInput => ({
  company: f.company,
  category: f.category,
  title: f.title.trim(),
  description: f.description.trim(),
  requirements: f.requirements.trim(),
  city: f.city.trim(),
  country: f.country.trim().toUpperCase() || "CD",
  contractType: f.contractType,
  positions: Math.round(Number(f.positions)) || 1,
  minEducation: (f.minEducation || null) as EducationLevel | null,
  minExperienceYears: f.minExperienceYears === "" ? null : Math.round(Number(f.minExperienceYears)),
  languages: f.languages
    .split(",")
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 10),
  closesAt: f.closesAt || null,
  salaryText: f.salaryText.trim(),
  showCompanyName: f.showCompanyName,
  ...(isNew && f.draft ? { draft: true } : {})
});

// --- The tracker: created → published → closed → filled -----------------------

type StepState = "done" | "current" | "todo" | "bad";

function PostingTracker({ p }: { p: JobPosting }) {
  const { t } = useT();
  const rank: Record<PostingStatus, number> = {
    PENDING_APPROVAL: 0,
    REJECTED: 0,
    OPEN: 1,
    CLOSED: 2,
    FILLED: 3,
    CANCELLED: p.closedAt ? 2 : p.publishedAt ? 1 : 0
  };
  const r = rank[p.status];
  const planned = [
    { label: t("jobs.step.created"), at: p.createdAt },
    { label: t("jobs.step.published"), at: p.publishedAt },
    { label: t("jobs.step.closed"), at: p.closedAt },
    { label: t("jobs.step.filled"), at: p.filledAt }
  ];
  const steps: { label: string; at?: string; state: StepState }[] = [];
  for (const [i, s] of planned.entries()) {
    if (i <= r) {
      steps.push({ ...s, state: "done" });
      continue;
    }
    if (p.status === "REJECTED" || p.status === "CANCELLED") {
      const why = p.status === "REJECTED" ? p.rejection : p.cancellation;
      steps.push({ label: word(t, "status", p.status), at: why?.at, state: "bad" });
      break;
    }
    steps.push({ ...s, state: steps.some((x) => x.state === "current") ? "todo" : "current" });
  }
  const icon = (s: StepState) =>
    s === "bad" ? (
      <XCircle className="size-5 text-red-600" />
    ) : s === "done" ? (
      <CheckCircle2 className="size-5 text-emerald-600" />
    ) : s === "current" ? (
      <CircleDot className="size-5 text-sky-600" />
    ) : (
      <Circle className="size-5 text-muted-foreground/40" />
    );
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-3">
      {steps.map((s, i) => (
        <li key={i} className="flex items-center gap-2">
          {icon(s.state)}
          <span>
            <span
              className={cn(
                "block text-sm leading-tight",
                s.state === "todo" ? "text-muted-foreground" : "font-medium",
                s.state === "bad" && "text-red-700 dark:text-red-400"
              )}
            >
              {s.label}
            </span>
            {s.at ? <span className="block text-[11px] text-muted-foreground">{formatDate(s.at)}</span> : null}
          </span>
          {i < steps.length - 1 ? (
            <span
              className={cn("mx-1 h-0.5 w-8 rounded-full", s.state === "done" ? "bg-emerald-500" : "bg-border")}
            />
          ) : null}
        </li>
      ))}
    </ol>
  );
}

// --- The page -----------------------------------------------------------------

type Confirm = { title: string; body: string; action: string; run: () => void };
type AppDialog = { app: JobApplication; kind: "interviewed" | "offer" | "answer" | "placement" | "out" };

/**
 * A row's one next-step button, by the stage it moves to. Which of them is
 * offered comes from the server's `nextStages`; the ways out (not retained,
 * withdrew, offer declined) are the quiet link and the answer dialog.
 */
const FORWARD: Partial<Record<Stage, { label: TranslationKey; dialog?: AppDialog["kind"] }>> = {
  SHORTLISTED: { label: "jobs.app.shortlist" },
  INVITED: { label: "jobs.app.invite" },
  INTERVIEWED: { label: "jobs.app.interviewed", dialog: "interviewed" },
  SELECTED: { label: "jobs.app.select" },
  OFFER_SENT: { label: "jobs.app.sendOffer", dialog: "offer" },
  OFFER_ACCEPTED: { label: "jobs.app.answer", dialog: "answer" },
  HIRED: { label: "jobs.app.hire", dialog: "placement" }
};
/** The quiet way out of a row: "not retained" while allowed, else "withdrew". */
const wayOut = (a: JobApplication): Stage | null =>
  a.nextStages?.includes("NOT_RETAINED") ? "NOT_RETAINED" : a.nextStages?.includes("WITHDRAWN") ? "WITHDRAWN" : null;

export default function PostingPage() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const isNew = id === "new";
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("jobs:write");
  const { categories, recruiting } = useJobLists();
  const { dirty, setDirty, isDirty, mark } = useUnsaved();
  const letGo = useLeaveGuard({ dirty });

  const [form, setForm] = useState<Form>(BLANK);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };

  const { data: p, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["job-posting", id],
    queryFn: () => getPosting(id as string),
    enabled: Boolean(id) && !isNew,
    refetchOnMount: "always"
  });
  useEffect(() => {
    if (!p || isDirty()) return;
    setForm(toForm(p));
  }, [p, isDirty]);

  const [confirming, setConfirming] = useState<Confirm | null>(null);
  const [open, setOpen] = useState<"reject" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [adding, setAdding] = useState(false);
  const [newCompany, setNewCompany] = useState(false);
  const [appDialog, setAppDialog] = useState<AppDialog | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const onError = (err: unknown) => {
    toast.error(jobError(err, t));
    if (errorCode(err) === "TRANSITION_NOT_ALLOWED") refetch();
  };

  const { mutate: save, isPending: saving } = useMutation({
    mutationFn: async () => {
      const unchanged = mark();
      const saved = await savePosting(isNew ? undefined : id, toInput(form, isNew));
      return { saved, clean: unchanged() };
    },
    meta: { showToast: false },
    onSuccess: ({ saved, clean }) => {
      if (clean) setDirty(false);
      toast.success(t("jobs.saved"));
      if (isNew && saved?.id) {
        letGo();
        router.replace(`/recruitment/postings/${saved.id}`);
      }
    },
    onError
  });

  const { mutate: move, isPending: moving } = useMutation({
    mutationFn: (body: { to: PostingStatus; reason?: string }) => movePosting(id as string, body.to, body.reason),
    meta: { showToast: false },
    onSuccess: () => {
      setConfirming(null);
      setOpen(null);
      setReason("");
      toast.success(t("jobs.updated"));
    },
    onError
  });

  const { mutate: moveApp, isPending: movingApp } = useMutation({
    mutationFn: (v: { app: JobApplication; body: StageMove }) => moveApplication(v.app.id, v.body),
    meta: { showToast: false },
    onSuccess: () => {
      setAppDialog(null);
      toast.success(t("jobs.updated"));
    },
    onError
  });

  const exportExcel = async () => {
    if (!p) return;
    setExporting(true);
    try {
      const report = await getPostingReport(p.id);
      await downloadXlsx(`rapport-${p.reference}.xlsx`, postingSections(report, t));
    } catch (err) {
      onError(err);
    } finally {
      setExporting(false);
    }
  };

  const title = isNew ? t("jobs.new") : (p?.reference ?? t("nav.jobs.postings"));
  if (!id || (!isNew && (isLoading || isError || !p))) {
    return (
      <AdminLayout title={title}>
        {isError ? (
          <QueryError error={error} onRetry={() => refetch()} />
        ) : (
          <p className="text-sm text-muted-foreground">{t("common.loading")}</p>
        )}
      </AdminLayout>
    );
  }
  if (isNew && !canWrite) {
    return (
      <AdminLayout title={title}>
        <p className="text-sm text-muted-foreground">{t("inv.restaurant.noWrite")}</p>
      </AdminLayout>
    );
  }

  const status = p?.status;
  const editable = canWrite && (isNew || (status !== "FILLED" && status !== "CANCELLED"));
  const valid =
    form.company && form.category && form.title.trim() && form.city.trim() && Number(form.positions) >= 1;
  const busy = moving || saving;

  const formCard = (
    <Card className="gap-0 p-4">
      <h2 className="mb-4 text-sm font-medium">{t("jobs.form.title")}</h2>
      <PostingFields
        form={form}
        set={set}
        disabled={!editable}
        companies={recruiting.map((c) => ({ value: c.id, label: c.name }))}
        onNewCompany={editable ? () => setNewCompany(true) : undefined}
        categories={categories
          .filter((c) => c.isActive || c.id === form.category)
          .map((c) => ({ value: c.id, label: lz(c.name) }))}
        isNew={isNew}
      />
      {editable ? (
        <div className="mt-4 flex flex-wrap items-center justify-end gap-3 border-t pt-4">
          {dirty && !isNew ? (
            <span className="text-xs text-amber-600 dark:text-amber-400">{t("inv.restaurant.unsaved")}</span>
          ) : null}
          <Button disabled={busy || !valid || (!isNew && !dirty)} onClick={() => save()}>
            {saving
              ? t("inv.restaurant.saving")
              : isNew
                ? form.draft
                  ? t("jobs.form.saveDraft")
                  : t("jobs.form.publish")
                : t("common.save")}
          </Button>
        </div>
      ) : null}
      {newCompany ? (
        <CompanyDialog
          onClose={() => setNewCompany(false)}
          // Chosen at once when it recruits (only those are offered here).
          onSaved={(c) => c.recruits !== false && c.id && set("company", c.id)}
        />
      ) : null}
    </Card>
  );

  if (isNew || !p) {
    return (
      <AdminLayout title={title} description={t("jobs.form.newDescription")}>
        <div className="mb-4">
          <Link href="/recruitment/postings">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="size-4 rtl:-scale-x-100" />
              {t("nav.jobs.postings")}
            </Button>
          </Link>
        </div>
        <div className="max-w-4xl">{formCard}</div>
      </AdminLayout>
    );
  }

  // The one thing to do now, per the posting's status (JOBS.md "Next step").
  // `to`: offered only while the server's nextStatuses has it.
  type Action = { label: string; run: () => void; to?: PostingStatus };
  const offered = (x: Action) => !x.to || (p.nextStatuses?.includes(x.to) ?? true);
  const fill: Action = {
    label: t("jobs.next.fill"),
    to: "FILLED",
    run: () =>
      setConfirming({
        title: t("jobs.confirm.fillTitle"),
        body: t("jobs.confirm.fillBody"),
        action: t("jobs.next.fill"),
        run: () => move({ to: "FILLED" })
      })
  };
  const next: { hint: React.ReactNode; primary?: Action; secondary: Action[] } | null =
    p.status === "PENDING_APPROVAL"
      ? {
          hint: t("jobs.next.pending"),
          primary: { label: t("jobs.next.approve"), run: () => move({ to: "OPEN" }), to: "OPEN" },
          secondary: [{ label: t("jobs.next.reject"), run: () => setOpen("reject"), to: "REJECTED" }]
        }
      : p.status === "OPEN"
        ? {
            hint: p.suggestFilled ? t("jobs.next.openFull") : t("jobs.next.open"),
            primary: { label: t("jobs.next.close"), run: () => move({ to: "CLOSED" }), to: "CLOSED" },
            secondary: []
          }
        : p.status === "CLOSED"
          ? {
              hint: p.suggestFilled ? t("jobs.next.closedFull") : t("jobs.next.closed"),
              primary: fill,
              secondary: [{ label: t("jobs.next.reopen"), run: () => move({ to: "OPEN" }), to: "OPEN" }]
            }
          : null;
  const closedText =
    p.status === "REJECTED"
      ? t("jobs.closed.rejected", { reason: p.rejection?.reason ?? "—" })
      : p.status === "FILLED"
        ? t("jobs.closed.filled")
        : p.status === "CANCELLED"
          ? t("jobs.closed.cancelled", { reason: p.cancellation?.reason ?? "—" })
          : null;

  const apps = [...(p.applications ?? [])].sort(
    (a, b) => STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage) || a.createdAt.localeCompare(b.createdAt)
  );
  const hired = apps.filter((a) => a.stage === "HIRED").length;

  const rowNext = (a: JobApplication): Action | null => {
    const to = (a.nextStages ?? []).find((x) => FORWARD[x]);
    const step = to ? FORWARD[to] : undefined;
    if (!to || !step) return null;
    return {
      label: t(step.label),
      run: step.dialog
        ? () => setAppDialog({ app: a, kind: step.dialog! })
        : () => moveApp({ app: a, body: { to } })
    };
  };

  return (
    <AdminLayout title={p.reference} description={p.title}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/recruitment/postings">
            <Button variant="ghost" size="sm" className="gap-2">
              <ArrowLeft className="size-4 rtl:-scale-x-100" />
              {t("nav.jobs.postings")}
            </Button>
          </Link>
          <PostingStatusBadge status={p.status} />
          <span className="text-sm">
            <span className="font-medium">{p.title}</span>
            <span className="text-muted-foreground">
              {" · "}
              {p.companyName || refName(p.company) || "—"} · {refName(p.category) || "—"}
            </span>
          </span>
          <span className="ms-auto text-end text-sm tabular-nums">
            <span className="block font-semibold">{t("jobs.hiredOf", { n: hired, total: p.positions })}</span>
            <span className="block text-xs text-muted-foreground">{t("jobs.f.positions")}</span>
          </span>
        </div>

        <Card className="gap-0 p-4">
          <h2 className="mb-4 text-sm font-medium">{t("ops.order.progress")}</h2>
          <PostingTracker p={p} />
          {canWrite && next ? (
            <div className="mt-5 flex flex-col gap-3 rounded-lg bg-muted/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
              <div className="min-w-0 max-w-prose">
                <h3 className="text-sm font-medium">{t("ops.order.nextStep")}</h3>
                <div className="mt-1 text-sm text-muted-foreground">
                  {next.hint}
                  {dirty ? (
                    <span className="mt-1 block text-amber-700 dark:text-amber-400">{t("jobs.next.saveFirst")}</span>
                  ) : null}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                {next.secondary.filter(offered).map((s) => (
                  <Button key={s.label} variant="outline" disabled={busy || dirty} onClick={s.run}>
                    {s.label}
                  </Button>
                ))}
                {next.primary && offered(next.primary) ? (
                  <Button
                    disabled={busy || dirty}
                    onClick={next.primary.run}
                    className={cn(
                      next.primary === fill &&
                        p.suggestFilled &&
                        "bg-emerald-600 text-white ring-2 ring-emerald-300 hover:bg-emerald-700"
                    )}
                  >
                    {next.primary.label}
                  </Button>
                ) : null}
              </div>
            </div>
          ) : null}
          {closedText ? (
            <p className="mt-5 rounded-lg bg-muted/60 px-4 py-3 text-sm text-muted-foreground">{closedText}</p>
          ) : null}
          {canWrite && p.nextStatuses?.includes("CANCELLED") ? (
            <div className="mt-2 flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950/40 dark:hover:text-red-300"
                onClick={() => setOpen("cancel")}
              >
                <XCircle className="size-3.5" />
                {t("jobs.cancelPosting")}
              </Button>
            </div>
          ) : null}
        </Card>

        {/* Candidates: the pipeline, one next step per row. */}
        <Card className="gap-0 p-4">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-medium">{t("jobs.candidates.title", { n: apps.length })}</h2>
            {canWrite && (p.status === "OPEN" || p.status === "CLOSED") ? (
              <Button size="sm" variant="outline" className="ms-auto gap-2" onClick={() => setAdding(true)}>
                <UserPlus className="size-4" />
                {t("jobs.add.button")}
              </Button>
            ) : null}
          </div>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>{t("common.name")}</TableHead>
                  <TableHead>{t("jobs.f.title")}</TableHead>
                  <TableHead>{t("common.city")}</TableHead>
                  <TableHead>{t("jobs.stageCol")}</TableHead>
                  <TableHead className="text-end">{t("jobs.averageScore")}</TableHead>
                  <TableHead>{t("jobs.source")}</TableHead>
                  {canWrite ? <TableHead className="text-end">{t("ops.order.nextStep")}</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {!apps.length ? (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                      {t("jobs.candidates.empty")}
                    </TableCell>
                  </TableRow>
                ) : (
                  apps.map((a) => {
                    const nextStep = rowNext(a);
                    const isOpen = expanded === a.id;
                    return (
                      <Fragment key={a.id}>
                        <TableRow className={cn(isOpen && "border-b-0 bg-muted/30")}>
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7"
                              aria-expanded={isOpen}
                              aria-label={t("jobs.app.details")}
                              onClick={() => setExpanded(isOpen ? null : a.id)}
                            >
                              <ChevronDown className={cn("size-4 transition-transform", isOpen && "rotate-180")} />
                            </Button>
                          </TableCell>
                          <TableCell>
                            {a.candidate ? (
                              <Link
                                href={`/recruitment/candidates/${a.candidate.id}`}
                                className="font-medium hover:underline"
                              >
                                {personName(a.candidate)}
                              </Link>
                            ) : (
                              <span className="font-medium">{a.candidateName || "—"}</span>
                            )}
                            {a.candidate?.phone ? (
                              <div className="text-xs text-muted-foreground tabular-nums" dir="ltr">
                                {formatPhoneNumberIntl(a.candidate.phone) || a.candidate.phone}
                              </div>
                            ) : null}
                          </TableCell>
                          <TableCell className="max-w-48 whitespace-normal text-sm">{a.candidate?.title || "—"}</TableCell>
                          <TableCell className="text-sm">{a.candidate?.city || "—"}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              <StageBadge stage={a.stage} />
                              {a.candidate?.blacklistedByThisCompany ? (
                                <Badge variant="destructive">{t("jobs.blacklisted")}</Badge>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="text-end text-sm tabular-nums">
                            {a.averageScore == null ? "—" : Math.round(a.averageScore)}{" "}
                            <span className="text-xs text-muted-foreground">({a.evaluations?.length ?? 0})</span>
                          </TableCell>
                          <TableCell className="text-sm">{word(t, "sourceName", a.source)}</TableCell>
                          {canWrite ? (
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                {wayOut(a) ? (
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-xs text-muted-foreground hover:text-red-700"
                                    disabled={movingApp}
                                    onClick={() => setAppDialog({ app: a, kind: "out" })}
                                  >
                                    {wayOut(a) === "NOT_RETAINED" ? t("jobs.app.notRetained") : t("jobs.app.withdrawn")}
                                  </Button>
                                ) : null}
                                {nextStep ? (
                                  <Button size="sm" disabled={movingApp} onClick={nextStep.run}>
                                    {nextStep.label}
                                  </Button>
                                ) : null}
                              </div>
                            </TableCell>
                          ) : null}
                        </TableRow>
                        {isOpen ? (
                          <TableRow className="bg-muted/30 hover:bg-muted/30">
                            <TableCell colSpan={8} className="whitespace-normal p-4">
                              <ApplicationDetail app={a} canWrite={canWrite} />
                            </TableCell>
                          </TableRow>
                        ) : null}
                      </Fragment>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">{formCard}</div>
          <div className="flex flex-col gap-4">
            <Card className="gap-0 p-4">
              <h2 className="mb-3 text-sm font-medium">{t("jobs.facts")}</h2>
              <dl className="grid gap-3">
                <Fact label={t("jobs.createdBy")}>
                  {word(t, "createdByKind", p.createdBy?.kind)}
                  {p.createdBy?.name || p.createdBy?.adminEmail
                    ? ` · ${p.createdBy?.name || p.createdBy?.adminEmail}`
                    : ""}
                  <span className="block text-xs text-muted-foreground">{formatDateTime(p.createdAt)}</span>
                </Fact>
                {p.companyType ? <Fact label={t("jobs.partner.companyType")}>{lz(p.companyType)}</Fact> : null}
                <Fact label={t("jobs.publishedAt")}>{formatDate(p.publishedAt)}</Fact>
                <Fact label={t("jobs.f.closesAt")}>{formatDate(p.closesAt)}</Fact>
              </dl>
            </Card>
            <Card className="gap-0 p-4">
              <h2 className="mb-3 text-sm font-medium">{t("jobs.report.title")}</h2>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" className="gap-2" disabled={exporting} onClick={exportExcel}>
                  <FileSpreadsheet className="size-4" />
                  {exporting ? t("jobs.report.exporting") : t("jobs.report.excel")}
                </Button>
                <a href={`/recruitment/reports/posting/${p.id}`} target="_blank" rel="noreferrer">
                  <Button variant="outline" size="sm" className="gap-2">
                    <Printer className="size-4" />
                    {t("jobs.report.pdf")}
                  </Button>
                </a>
              </div>
            </Card>
            <Card className="gap-0 p-4">
              <h2 className="mb-3 text-sm font-medium">{t("ops.order.history")}</h2>
              <Timeline events={p.timeline} />
            </Card>
          </div>
        </div>
      </div>

      {/* Irreversible steps ask first. */}
      <AlertDialog open={Boolean(confirming)} onOpenChange={(o) => !o && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirming?.title}</AlertDialogTitle>
            <AlertDialogDescription>{confirming?.body}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={moving}>{t("ops.order.keepIt")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={moving}
              onClick={(e) => {
                e.preventDefault();
                confirming?.run();
              }}
            >
              {confirming?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Refuse a posting, or cancel one: a reason either way. */}
      <Dialog open={open !== null} onOpenChange={(o) => !moving && !o && setOpen(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{open === "reject" ? t("jobs.reject.title") : t("jobs.cancel.title")}</DialogTitle>
            <DialogDescription>{open === "reject" ? t("jobs.reject.body") : t("jobs.cancel.body")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="posting-reason" className="text-xs">
              {t("common.reasonRequired")}
            </Label>
            <Textarea
              id="posting-reason"
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={moving} onClick={() => setOpen(null)}>
              {t("ops.order.keepIt")}
            </Button>
            <Button
              variant="destructive"
              disabled={moving || !reason.trim()}
              onClick={() => move({ to: open === "reject" ? "REJECTED" : "CANCELLED", reason: reason.trim() })}
            >
              {open === "reject" ? t("jobs.next.reject") : t("jobs.cancelPosting")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {appDialog ? (
        <StageDialog
          dialog={appDialog}
          busy={movingApp}
          onClose={() => setAppDialog(null)}
          onMove={(body) => moveApp({ app: appDialog.app, body })}
        />
      ) : null}

      {adding ? <AddCandidatesDialog posting={p} onClose={() => setAdding(false)} /> : null}
    </AdminLayout>
  );
}

// --- Posting fields -----------------------------------------------------------

function PostingFields({
  form,
  set,
  disabled,
  companies,
  categories,
  isNew,
  onNewCompany
}: {
  form: Form;
  set: <K extends keyof Form>(k: K, v: Form[K]) => void;
  disabled: boolean;
  companies: { value: string; label: string }[];
  categories: { value: string; label: string }[];
  isNew: boolean;
  /** Opens the new-company dialog (round 12). */
  onNewCompany?: () => void;
}) {
  const { t } = useT();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs">{t("jobs.f.company")} *</Label>
          {onNewCompany ? (
            <button
              type="button"
              className="text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
              onClick={onNewCompany}
            >
              {t("jobs.co.newLink")}
            </button>
          ) : null}
        </div>
        <OptionSelect
          aria-label={t("jobs.f.company")}
          disabled={disabled}
          placeholder={t("jobs.form.pickCompany")}
          value={form.company}
          onChange={(v) => set("company", v)}
          options={companies}
        />
        {!companies.length ? <p className="mt-1 text-[11px] text-muted-foreground">{t("jobs.form.noCompanies")}</p> : null}
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.category")} *</Label>
        <OptionSelect
          aria-label={t("jobs.f.category")}
          disabled={disabled}
          placeholder={t("jobs.form.pickCategory")}
          value={form.category}
          onChange={(v) => set("category", v)}
          options={categories}
        />
      </div>
      <div className="sm:col-span-2">
        <Label className="text-xs">{t("jobs.f.title")} *</Label>
        <Input disabled={disabled} maxLength={120} value={form.title} onChange={(e) => set("title", e.target.value)} />
      </div>
      <div className="sm:col-span-2">
        <Label className="text-xs">{t("jobs.f.description")}</Label>
        <Textarea
          rows={6}
          disabled={disabled}
          maxLength={5000}
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
        />
      </div>
      <div className="sm:col-span-2">
        <Label className="text-xs">{t("jobs.f.requirements")}</Label>
        <Textarea
          rows={4}
          disabled={disabled}
          maxLength={3000}
          value={form.requirements}
          onChange={(e) => set("requirements", e.target.value)}
        />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.city")} *</Label>
        <Input disabled={disabled} maxLength={80} value={form.city} onChange={(e) => set("city", e.target.value)} />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.countryCode")}</Label>
        <Input
          disabled={disabled}
          dir="ltr"
          maxLength={2}
          className="uppercase"
          value={form.country}
          onChange={(e) => set("country", e.target.value.toUpperCase())}
        />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.contractType")}</Label>
        <OptionSelect
          aria-label={t("jobs.f.contractType")}
          disabled={disabled}
          value={form.contractType}
          onChange={(v) => set("contractType", v as ContractType)}
          options={CONTRACTS.map((c) => ({ value: c, label: word(t, "contract", c) }))}
        />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.positions")} *</Label>
        <Input
          type="number"
          min={1}
          max={500}
          disabled={disabled}
          value={form.positions}
          onChange={(e) => set("positions", e.target.value)}
        />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.minEducation")}</Label>
        <OptionSelect
          aria-label={t("jobs.f.minEducation")}
          disabled={disabled}
          value={form.minEducation}
          onChange={(v) => set("minEducation", v)}
          options={[{ value: "", label: "—" }, ...EDUCATION.map((e) => ({ value: e, label: word(t, "education", e) }))]}
        />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.minYears")}</Label>
        <Input
          type="number"
          min={0}
          max={60}
          disabled={disabled}
          value={form.minExperienceYears}
          onChange={(e) => set("minExperienceYears", e.target.value)}
        />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.languages")}</Label>
        <Input
          disabled={disabled}
          placeholder="Français, English, Lingala"
          value={form.languages}
          onChange={(e) => set("languages", e.target.value)}
        />
        <p className="mt-1 text-[11px] text-muted-foreground">{t("jobs.f.languagesHint")}</p>
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.closesAt")}</Label>
        <DateField
          aria-label={t("jobs.f.closesAt")}
          disabled={disabled}
          value={form.closesAt}
          onChange={(v) => set("closesAt", v)}
        />
      </div>
      <div>
        <Label className="text-xs">{t("jobs.f.salaryText")}</Label>
        <Input
          disabled={disabled}
          maxLength={120}
          placeholder={t("jobs.f.salaryPlaceholder")}
          value={form.salaryText}
          onChange={(e) => set("salaryText", e.target.value)}
        />
      </div>
      <label className="flex items-center gap-3 self-end text-sm">
        <Switch disabled={disabled} checked={form.showCompanyName} onCheckedChange={(v) => set("showCompanyName", v)} />
        <span>
          {t("jobs.f.showCompanyName")}
          <span className="block text-[11px] text-muted-foreground">{t("jobs.f.showCompanyNameHint")}</span>
        </span>
      </label>
      {isNew ? (
        <label className="flex items-center gap-3 text-sm sm:col-span-2">
          <Checkbox checked={form.draft} onCheckedChange={(v) => set("draft", v === true)} />
          {t("jobs.form.draft")}
        </label>
      ) : null}
    </div>
  );
}

// --- One application, expanded ------------------------------------------------

function ApplicationDetail({ app, canWrite }: { app: JobApplication; canWrite: boolean }) {
  const { t } = useT();
  const { admin } = useCan();
  const mine = app.evaluations?.find((e) => e.by?.kind === "OFFICE" && e.by.adminEmail === admin?.email);
  const [score, setScore] = useState(mine ? String(mine.score) : "");
  const [comment, setComment] = useState(mine?.comment ?? "");
  const [note, setNote] = useState("");
  const scoreNumber = Number(score);
  const scoreOk = score !== "" && Number.isInteger(scoreNumber) && scoreNumber >= 0 && scoreNumber <= 100;

  const { mutate: evaluate, isPending: evaluating } = useMutation({
    mutationFn: () => saveOfficeEvaluation(app.id, scoreNumber, comment.trim()),
    meta: { showToast: false },
    onSuccess: () => toast.success(t("jobs.eval.saved")),
    onError: (e) => toast.error(jobError(e, t))
  });
  const { mutate: addNote, isPending: noting } = useMutation({
    mutationFn: () => addApplicationNote(app.id, note.trim()),
    meta: { showToast: false },
    onSuccess: () => {
      setNote("");
      toast.success(t("visa.noteSaved"));
    },
    onError: (e) => toast.error(jobError(e, t))
  });

  const money = (m?: { CDF?: number }) => formatMoney(m?.CDF);
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="flex flex-col gap-4">
        {app.coverNote ? (
          <div>
            <h4 className="mb-1 text-xs font-medium text-muted-foreground">{t("jobs.app.coverNote")}</h4>
            <p className="whitespace-pre-line text-sm">{app.coverNote}</p>
          </div>
        ) : null}
        {app.offer || app.placement || app.interviewAt || app.closedReason ? (
          <dl className="grid gap-3 sm:grid-cols-2">
            {app.interviewAt ? <Fact label={t("jobs.interviewAt")}>{wallClock(app.interviewAt)}</Fact> : null}
            {app.offer ? (
              <Fact label={t("jobs.offer.title")}>
                {money(app.offer.compensation)} / {word(t, "period", app.offer.period)}
                {app.offerAnswer ? (
                  <span className="block text-xs text-muted-foreground">
                    {app.offerAnswer.accepted ? t("jobs.offer.accepted") : t("jobs.offer.declined")}
                    {app.offerAnswer.note ? ` · ${app.offerAnswer.note}` : ""}
                  </span>
                ) : null}
              </Fact>
            ) : null}
            {app.placement ? (
              <Fact label={t("jobs.placement.title")} className="sm:col-span-2">
                {money(app.placement.compensation)} / {word(t, "period", app.placement.period)} ·{" "}
                {t("jobs.placement.commission")}:{" "}
                {app.placement.commission.mode === "PERCENT"
                  ? `${app.placement.commission.percent ?? 0} %`
                  : money(app.placement.commission.amount)}{" "}
                ({word(t, "schedule", app.placement.commissionSchedule)})
                <span className="block text-xs text-muted-foreground">
                  {t("jobs.placement.signedAt")}: {formatDate(app.placement.contractSignedAt)}
                  {app.placement.startDate ? ` · ${t("jobs.placement.startDate")}: ${formatDate(app.placement.startDate)}` : ""}
                </span>
              </Fact>
            ) : null}
            {app.closedReason ? (
              <Fact label={t("common.reason")} className="sm:col-span-2">
                {app.closedReason}
              </Fact>
            ) : null}
          </dl>
        ) : null}

        <div>
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">{t("jobs.evaluations")}</h4>
          {app.evaluations?.length ? (
            <ul className="flex flex-col gap-2">
              {app.evaluations.map((e, i) => (
                <li key={e._id ?? e.id ?? i} className="rounded-md border bg-background p-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{e.by?.name || e.by?.adminEmail || "—"}</span>
                    <Badge variant="outline">{word(t, "evalBy", e.by?.kind)}</Badge>
                    <span className="ms-auto font-semibold tabular-nums">{e.score}/100</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-muted-foreground">{e.comment}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">{formatDateTime(e.at)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t("jobs.eval.none")}</p>
          )}
        </div>

        {canWrite ? (
          <div className="rounded-md border bg-background p-3">
            <h4 className="mb-2 text-xs font-medium">{t("jobs.eval.office")}</h4>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Label className="text-xs">{t("jobs.eval.score")}</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  className="h-8 w-24"
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                />
                <span className="text-xs text-muted-foreground">/ 100</span>
              </div>
              <Textarea
                rows={2}
                maxLength={2000}
                placeholder={t("jobs.eval.comment")}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  disabled={evaluating || !scoreOk || comment.trim().length < 3}
                  onClick={() => evaluate()}
                >
                  {t("jobs.eval.save")}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-4">
        <div>
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">{t("ops.order.history")}</h4>
          <Timeline events={app.timeline} />
        </div>
        {canWrite ? (
          <div className="flex flex-col gap-2">
            <Label className="text-xs">{t("jobs.app.note")}</Label>
            <Textarea rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="flex justify-end">
              <Button size="sm" variant="outline" disabled={noting || !note.trim()} onClick={() => addNote()}>
                {t("jobs.app.addNote")}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// --- The stage dialogs --------------------------------------------------------

function StageDialog({
  dialog,
  busy,
  onClose,
  onMove
}: {
  dialog: AppDialog;
  busy: boolean;
  onClose: () => void;
  onMove: (body: StageMove) => void;
}) {
  const { t } = useT();
  const { app, kind } = dialog;
  const [interviewAt, setInterviewAt] = useState(app.interviewAt?.slice(0, 16) ?? "");
  const [comp, setComp] = useState(moneyToForm(app.offer?.compensation));
  const [period, setPeriod] = useState<PayPeriod>(app.offer?.period ?? "MONTH");
  const [note, setNote] = useState("");
  const [accepted, setAccepted] = useState<"yes" | "no">("yes");
  const [mode, setMode] = useState<"PERCENT" | "AMOUNT">("PERCENT");
  const [percent, setPercent] = useState("");
  const [amount, setAmount] = useState<Record<string, string>>({ CDF: "" });
  const [schedule, setSchedule] = useState<CommissionSchedule>("ONE_TIME_BEFORE_SIGNING");
  const [signedAt, setSignedAt] = useState(new Date().toISOString().slice(0, 10));
  const [startDate, setStartDate] = useState("");
  const [reason, setReason] = useState("");
  const [withdrew, setWithdrew] = useState(wayOut(app) === "WITHDRAWN");

  const compensation = formToMoney(comp) ?? {};
  const compOk = (compensation.CDF ?? 0) > 0;
  const percentNumber = Number(percent);
  const commissionOk =
    mode === "PERCENT"
      ? percent !== "" && percentNumber > 0 && percentNumber <= 100
      : ((formToMoney(amount) ?? {}).CDF ?? 0) > 0;

  const name = app.candidate ? personName(app.candidate) : app.candidateName || "—";
  const view =
    kind === "interviewed"
      ? {
          title: t("jobs.app.interviewed"),
          body: t("jobs.dlg.interviewedBody", { name }),
          ok: true,
          action: t("jobs.app.interviewed"),
          run: () =>
            onMove({
              to: "INTERVIEWED",
              // The wall clock as typed: the server keeps it so (parseWallClock).
              interviewAt: interviewAt || undefined
            })
        }
      : kind === "offer"
        ? {
            title: t("jobs.app.sendOffer"),
            body: t("jobs.dlg.offerBody", { name }),
            ok: compOk,
            action: t("jobs.app.sendOffer"),
            run: () => onMove({ to: "OFFER_SENT", offer: { compensation, period, note: note.trim() || undefined } })
          }
        : kind === "answer"
          ? {
              title: t("jobs.app.answer"),
              body: t("jobs.dlg.answerBody", { name }),
              ok: true,
              action: t("common.save"),
              run: () =>
                onMove({
                  to: accepted === "yes" ? "OFFER_ACCEPTED" : "OFFER_DECLINED",
                  offerAnswer: { accepted: accepted === "yes", note: note.trim() || undefined }
                })
            }
          : kind === "placement"
            ? {
                title: t("jobs.app.hire"),
                body: t("jobs.dlg.placementBody", { name }),
                ok: compOk && commissionOk && Boolean(signedAt),
                action: t("jobs.app.hire"),
                run: () =>
                  onMove({
                    to: "HIRED",
                    placement: {
                      compensation,
                      period,
                      commission:
                        mode === "PERCENT"
                          ? { mode, percent: percentNumber }
                          : { mode, amount: formToMoney(amount) ?? {} },
                      commissionSchedule: schedule,
                      contractSignedAt: signedAt,
                      startDate: startDate || undefined,
                      notes: note.trim() || undefined
                    }
                  })
              }
            : {
                title: withdrew ? t("jobs.app.withdrawn") : t("jobs.app.notRetained"),
                body: withdrew ? t("jobs.dlg.withdrawBody", { name }) : t("jobs.dlg.notRetainedBody", { name }),
                ok: Boolean(reason.trim()),
                action: withdrew ? t("jobs.app.withdrawn") : t("jobs.app.notRetained"),
                run: () => onMove({ to: withdrew ? "WITHDRAWN" : "NOT_RETAINED", reason: reason.trim() })
              };

  const periodSelect = (
    <div>
      <Label className="text-xs">{t("jobs.offer.period")}</Label>
      <OptionSelect
        aria-label={t("jobs.offer.period")}
        value={period}
        onChange={(v) => setPeriod(v as PayPeriod)}
        options={PERIODS.map((x) => ({ value: x, label: word(t, "period", x) }))}
      />
    </div>
  );
  const noteBox = (label: string) => (
    <div className="sm:col-span-2">
      <Label className="text-xs">{label}</Label>
      <Textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{view.title}</DialogTitle>
          <DialogDescription>{view.body}</DialogDescription>
        </DialogHeader>

        {kind === "interviewed" ? (
          <div className="flex flex-col gap-1.5">
            <Label className="text-xs">{t("jobs.interviewAt")}</Label>
            <DateTimeField aria-label={t("jobs.interviewAt")} value={interviewAt} onChange={setInterviewAt} />
            <p className="text-[11px] text-muted-foreground">{t("jobs.dlg.optional")}</p>
          </div>
        ) : null}

        {kind === "offer" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <MoneyInput label={`${t("jobs.offer.compensation")} *`} value={comp} onChange={setComp} requireBase />
            {periodSelect}
            {noteBox(t("common.notes"))}
          </div>
        ) : null}

        {kind === "answer" ? (
          <div className="flex flex-col gap-3">
            {app.offer ? (
              <p className="rounded-md bg-muted px-3 py-2 text-sm">
                {formatMoney(app.offer.compensation?.CDF)} / {word(t, "period", app.offer.period)}
              </p>
            ) : null}
            <RadioGroup
              value={accepted}
              onValueChange={(v) => setAccepted(v as "yes" | "no")}
              className="grid grid-cols-2 gap-2"
            >
              {(["yes", "no"] as const).map((v) => (
                <Label
                  key={v}
                  htmlFor={`answer-${v}`}
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm",
                    accepted === v &&
                      (v === "yes"
                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
                        : "border-red-500 bg-red-50 dark:bg-red-950/40")
                  )}
                >
                  <RadioGroupItem id={`answer-${v}`} value={v} />
                  {v === "yes" ? t("jobs.offer.accepted") : t("jobs.offer.declined")}
                </Label>
              ))}
            </RadioGroup>
            {noteBox(t("common.notes"))}
          </div>
        ) : null}

        {kind === "placement" ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <MoneyInput label={`${t("jobs.placement.compensation")} *`} value={comp} onChange={setComp} requireBase />
            {periodSelect}
            <div className="sm:col-span-2">
              <Label className="text-xs">{t("jobs.placement.commission")} *</Label>
              <RadioGroup
                value={mode}
                onValueChange={(v) => setMode(v as "PERCENT" | "AMOUNT")}
                className="mt-1 flex gap-4"
              >
                {(["PERCENT", "AMOUNT"] as const).map((m) => (
                  <label key={m} className="flex items-center gap-2 text-sm">
                    <RadioGroupItem value={m} />
                    {word(t, "commissionMode", m)}
                  </label>
                ))}
              </RadioGroup>
            </div>
            {mode === "PERCENT" ? (
              <div>
                <Label className="text-xs">{t("jobs.placement.commissionPercent")}</Label>
                <Input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                />
              </div>
            ) : (
              <MoneyInput label={t("jobs.placement.commissionAmount")} value={amount} onChange={setAmount} requireBase />
            )}
            <div>
              <Label className="text-xs">{t("jobs.placement.schedule")} *</Label>
              <OptionSelect
                aria-label={t("jobs.placement.schedule")}
                value={schedule}
                onChange={(v) => setSchedule(v as CommissionSchedule)}
                options={SCHEDULES.map((s) => ({ value: s, label: word(t, "schedule", s) }))}
              />
            </div>
            <div>
              <Label className="text-xs">{t("jobs.placement.signedAt")} *</Label>
              <DateField
                aria-label={t("jobs.placement.signedAt")}
                clearable={false}
                value={signedAt}
                onChange={setSignedAt}
              />
            </div>
            <div>
              <Label className="text-xs">{t("jobs.placement.startDate")}</Label>
              <DateField aria-label={t("jobs.placement.startDate")} value={startDate} onChange={setStartDate} />
            </div>
            {noteBox(t("common.notes"))}
          </div>
        ) : null}

        {kind === "out" ? (
          <div className="flex flex-col gap-3">
            {wayOut(app) === "NOT_RETAINED" && app.nextStages?.includes("WITHDRAWN") ? (
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={withdrew} onCheckedChange={(v) => setWithdrew(v === true)} />
                {t("jobs.dlg.withdrewInstead")}
              </label>
            ) : null}
            <div className="flex flex-col gap-1.5">
              <Label className="text-xs">{t("common.reasonRequired")}</Label>
              <Textarea rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            variant={kind === "out" ? "destructive" : "default"}
            disabled={busy || !view.ok}
            onClick={view.run}
          >
            {view.action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// --- Add candidates -----------------------------------------------------------

function AddCandidatesDialog({ posting, onClose }: { posting: JobPosting; onClose: () => void }) {
  const { t } = useT();
  const { categories } = useJobLists();
  const [search, setSearch] = useState<CandidateSearch>({ category: refId(posting.category) });
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const key = useDebounce(JSON.stringify(search), 300);
  const [page, setPage] = usePage(key);

  const { data, isLoading, isError, refetch, isPlaceholderData } = useQuery({
    queryKey: ["job-candidates", "for-posting", posting.id, key, page],
    queryFn: () =>
      searchCandidates({ ...(JSON.parse(key) as CandidateSearch), forPosting: posting.id }, { page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData
  });

  const { mutate: add, isPending } = useMutation({
    mutationFn: () => addCandidatesToPosting(posting.id, [...picked]),
    meta: { showToast: false },
    onSuccess: (r) => {
      const results = r?.results;
      const added = results
        ? results.filter((x) => String(x.result ?? x.status ?? "").toLowerCase() === "added").length
        : picked.size;
      const skipped = picked.size - added;
      toast.success(
        skipped ? t("jobs.add.doneSkipped", { n: added, skipped }) : t("jobs.add.done", { n: added })
      );
      onClose();
    },
    onError: (e) => toast.error(jobError(e, t))
  });

  const toggle = (cid: string, on: boolean) =>
    setPicked((s) => {
      const next = new Set(s);
      if (on) next.add(cid);
      else next.delete(cid);
      return next;
    });

  return (
    <Dialog open onOpenChange={(o) => !o && !isPending && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>{t("jobs.add.title", { reference: posting.reference })}</DialogTitle>
          <DialogDescription>{t("jobs.add.body")}</DialogDescription>
        </DialogHeader>
        <CandidateFilters value={search} onChange={setSearch} categories={categories} />
        <div className={cn("overflow-x-auto rounded-md border", isPlaceholderData && "opacity-60")}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>{t("common.name")}</TableHead>
                <TableHead>{t("jobs.f.title")}</TableHead>
                <TableHead>{t("jobs.f.education")}</TableHead>
                <TableHead className="text-end">{t("jobs.years")}</TableHead>
                <TableHead>{t("common.city")}</TableHead>
                <TableHead>{t("jobs.f.employment")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    {t("common.loading")}
                  </TableCell>
                </TableRow>
              ) : isError ? (
                <TableRow>
                  <TableCell colSpan={7} className="p-0">
                    <QueryError onRetry={() => refetch()} />
                  </TableCell>
                </TableRow>
              ) : !data?.items.length ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                    {t("jobs.cand.empty")}
                  </TableCell>
                </TableRow>
              ) : (
                data.items.map((c) => {
                  const blocked = c.blacklistedByThisCompany;
                  const disabled = blocked || c.alreadyLinked;
                  const why = blocked
                    ? t("jobs.add.blacklisted", {
                        reason:
                          c.blacklistReason ||
                          c.blacklist?.find((b) => refId(b.company) === refId(posting.company))?.reason ||
                          "—"
                      })
                    : c.alreadyLinked
                      ? t("jobs.add.linked")
                      : null;
                  return (
                    <TableRow key={c.id} className={cn(disabled && "opacity-60")}>
                      <TableCell>
                        <Checkbox
                          aria-label={personName(c)}
                          disabled={disabled}
                          checked={picked.has(c.id)}
                          onCheckedChange={(v) => toggle(c.id, v === true)}
                        />
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{personName(c)}</span>
                        {why ? (
                          <span className={cn("block text-xs", blocked ? "text-red-700 dark:text-red-400" : "text-muted-foreground")}>
                            {why}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="max-w-48 whitespace-normal text-sm">{c.title || "—"}</TableCell>
                      <TableCell className="text-sm">{word(t, "education", c.educationLevel)}</TableCell>
                      <TableCell className="text-end tabular-nums">{c.yearsOfExperience ?? "—"}</TableCell>
                      <TableCell className="text-sm">{c.city || "—"}</TableCell>
                      <TableCell className="text-sm">{word(t, "employment", c.employmentStatus)}</TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
        <Pager page={page} total={data?.total ?? 0} onPage={setPage} />
        <DialogFooter>
          <Button variant="outline" disabled={isPending} onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button disabled={isPending || !picked.size} onClick={() => add()}>
            {t("jobs.add.confirm", { n: picked.size })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
