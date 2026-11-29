import { assetUrl } from "@/api/endpoints";
import {
  blacklistCandidate,
  CANDIDATE_MAX_FILE_BYTES,
  CANDIDATE_MAX_FILES,
  deleteCandidate,
  getCandidate,
  getCandidateDocumentLink,
  removeBlacklistEntry,
  removeCandidateDocument,
  saveCandidate,
  uploadCandidateDocuments,
  type CandidateDocument,
  type CandidateDocumentKind,
  type CandidateInput,
  type CandidateProfile,
  type EducationLevel,
  type EmploymentStatus
} from "@/api/functions/jobs.api";
import DateField from "@/components/DateField";
import DeleteButton from "@/components/DeleteButton";
import { OptionSelect } from "@/components/Form/OptionSelect";
import {
  DOC_KINDS,
  EDUCATION,
  jobError,
  refId,
  refName,
  StageBadge,
  useJobLists,
  word
} from "@/components/jobs/shared";
import AdminLayout from "@/components/Layout/AdminLayout";
import QueryError from "@/components/QueryError";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import MultiSelect from "@/components/ui/multi-select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useLeaveGuard, useUnsaved } from "@/hooks/useUnsaved";
import { formatBytes, formatDate } from "@/lib/functions/format.lib";
import { lz } from "@/lib/functions/localized.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Plus, Trash2, Upload, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

// --- The form: what the office types, numbers as text while typed ---------------

interface Form {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  title: string;
  categories: string[];
  educationLevel: string;
  qualifications: string;
  education: { degree: string; field: string; institution: string; year: string }[];
  experience: { jobTitle: string; employer: string; from: string; to: string; current: boolean; description: string }[];
  yearsOfExperience: string;
  references: { name: string; relationship: string; phone: string; email: string }[];
  languages: { language: string; speaking: string; writing: string }[];
  country: string;
  city: string;
  availability: { permanent: boolean; temporary: boolean; from: string; notes: string };
  employmentStatus: EmploymentStatus;
  isActive: boolean;
  internalNotes: string;
}

const BLANK: Form = {
  firstName: "",
  lastName: "",
  phone: "",
  email: "",
  title: "",
  categories: [],
  educationLevel: "",
  qualifications: "",
  education: [],
  experience: [],
  yearsOfExperience: "",
  references: [],
  languages: [{ language: "Français", speaking: "", writing: "" }],
  country: "CD",
  city: "",
  availability: { permanent: true, temporary: false, from: "", notes: "" },
  employmentStatus: "UNEMPLOYED",
  isActive: true,
  internalNotes: ""
};

const ROW = {
  education: { degree: "", field: "", institution: "", year: "" },
  experience: { jobTitle: "", employer: "", from: "", to: "", current: false, description: "" },
  references: { name: "", relationship: "", phone: "", email: "" },
  languages: { language: "", speaking: "", writing: "" }
};
type Rows = keyof typeof ROW;
const MAX: Record<Rows, number> = { education: 10, experience: 20, references: 5, languages: 10 };

const str = (v: unknown) => (v === undefined || v === null ? "" : String(v));
const num = (v: string) => (v.trim() === "" ? 0 : Math.round(Number(v)) || 0);

const toForm = (p: CandidateProfile): Form => ({
  firstName: p.firstName ?? "",
  lastName: p.lastName ?? "",
  phone: p.phone ?? "",
  email: p.email ?? "",
  title: p.title ?? "",
  categories: (p.categories ?? []).map(refId).filter(Boolean),
  educationLevel: p.educationLevel ?? "",
  qualifications: p.qualifications ?? "",
  education: (p.education ?? []).map((e) => ({ ...e, year: str(e.year) })),
  experience: (p.experience ?? []).map((e) => ({ ...e, to: e.to ?? "", description: e.description ?? "" })),
  yearsOfExperience: str(p.yearsOfExperience),
  references: (p.references ?? []).map((r) => ({ ...r, email: r.email ?? "" })),
  languages: (p.languages ?? []).map((l) => ({ ...l, speaking: str(l.speaking), writing: str(l.writing) })),
  country: p.country ?? "CD",
  city: p.city ?? "",
  availability: {
    permanent: Boolean(p.availability?.permanent),
    temporary: Boolean(p.availability?.temporary),
    from: p.availability?.from ? p.availability.from.slice(0, 10) : "",
    notes: p.availability?.notes ?? ""
  },
  employmentStatus: p.employmentStatus ?? "UNEMPLOYED",
  isActive: p.isActive !== false,
  internalNotes: p.internalNotes ?? ""
});

const toInput = (f: Form): CandidateInput => ({
  firstName: f.firstName.trim(),
  lastName: f.lastName.trim(),
  phone: f.phone.trim(),
  // "" clears it.
  email: f.email.trim(),
  title: f.title.trim(),
  categories: f.categories,
  educationLevel: (f.educationLevel || undefined) as EducationLevel | undefined,
  qualifications: f.qualifications.trim(),
  education: f.education.map((e) => ({ ...e, year: e.year ? num(e.year) : undefined })),
  experience: f.experience.map((e) => ({ ...e, to: e.current ? undefined : e.to || undefined })),
  yearsOfExperience: num(f.yearsOfExperience),
  references: f.references.map((r) => ({ ...r, email: r.email.trim() || undefined })),
  languages: f.languages
    .filter((l) => l.language.trim())
    .map((l) => ({ language: l.language.trim(), speaking: num(l.speaking), writing: num(l.writing) })),
  country: f.country.trim().toUpperCase() || "CD",
  city: f.city.trim(),
  availability: {
    permanent: f.availability.permanent,
    temporary: f.availability.temporary,
    from: f.availability.from || null,
    notes: f.availability.notes.trim()
  },
  employmentStatus: f.employmentStatus,
  isActive: f.isActive,
  internalNotes: f.internalNotes
});

function Section({
  title,
  onAdd,
  addLabel,
  children
}: {
  title: string;
  onAdd?: () => void;
  addLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="gap-0 p-4">
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-sm font-medium">{title}</h2>
        {onAdd ? (
          <Button size="sm" variant="secondary" className="ms-auto gap-1.5" onClick={onAdd}>
            <Plus className="size-3.5" />
            {addLabel}
          </Button>
        ) : null}
      </div>
      {children}
    </Card>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
}

interface Staged {
  id: string;
  file: File;
  kind: CandidateDocumentKind;
  title: string;
}

export default function CandidatePage() {
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const isNew = id === "new";
  const { t } = useT();
  const { can } = useCan();
  const canWrite = can("jobs:write");
  const { categories, partners } = useJobLists();
  const { dirty, setDirty, isDirty, mark } = useUnsaved();
  const letGo = useLeaveGuard({ dirty });
  const [form, setForm] = useState<Form>(BLANK);

  const { data: p, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["job-candidate", id],
    queryFn: () => getCandidate(id as string),
    enabled: Boolean(id) && !isNew,
    refetchOnMount: "always"
  });
  useEffect(() => {
    if (!p || isDirty()) return;
    setForm(toForm(p));
  }, [p, isDirty]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
  };
  const setRow = <K extends Rows>(k: K, i: number, patch: Partial<Form[K][number]>) => {
    setForm((f) => ({ ...f, [k]: (f[k] as object[]).map((r, n) => (n === i ? { ...r, ...patch } : r)) }));
    setDirty(true);
  };
  const addRow = (k: Rows) => set(k, [...form[k], { ...ROW[k] }] as never);
  const removeRow = (k: Rows, i: number) => set(k, (form[k] as object[]).filter((_, n) => n !== i) as never);

  const onError = (e: unknown) => toast.error(jobError(e, t, t("inv.restaurant.saveFailed")));

  const { mutate: save, isPending: saving } = useMutation({
    mutationFn: async () => {
      const unchanged = mark();
      const saved = await saveCandidate(isNew ? undefined : id, toInput(form));
      return { saved, clean: unchanged() };
    },
    meta: { showToast: false },
    onSuccess: ({ saved, clean }) => {
      if (clean) setDirty(false);
      toast.success(t("jobs.saved"));
      if (isNew && saved?.id) {
        letGo();
        router.replace(`/recruitment/candidates/${saved.id}`);
      }
    },
    onError
  });

  // --- Documents: pick, name, then upload.
  const [staged, setStaged] = useState<Staged[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const docCount = p?.documents?.length ?? 0;
  const pick = (list: FileList | null) => {
    if (!list?.length) return;
    const room = Math.min(CANDIDATE_MAX_FILES - staged.length, 20 - docCount - staged.length);
    const files = Array.from(list);
    if (files.length > room) toast.error(t("jobs.docs.tooMany", { room: Math.max(room, 0) }));
    const next: Staged[] = [];
    for (const file of files.slice(0, Math.max(room, 0))) {
      if (file.size > CANDIDATE_MAX_FILE_BYTES) {
        toast.error(t("visa.docs.tooBig", { name: file.name }));
        continue;
      }
      next.push({
        id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
        file,
        kind: "DIPLOMA",
        title: file.name.replace(/\.[^.]+$/, "").slice(0, 120)
      });
    }
    setStaged((s) => [...s, ...next]);
    if (fileInput.current) fileInput.current.value = "";
  };
  const { mutate: upload, isPending: uploading } = useMutation({
    mutationFn: () => uploadCandidateDocuments(id as string, staged),
    meta: { showToast: false },
    onSuccess: () => {
      setStaged([]);
      toast.success(t("jobs.docs.uploaded"));
    },
    onError
  });
  const { mutate: removeDoc } = useMutation({
    mutationFn: (docId: string) => removeCandidateDocument(id as string, docId),
    meta: { showToast: false },
    onSuccess: () => toast.success(t("ops.order.documentRemoved")),
    onError
  });
  const openDoc = async (d: CandidateDocument) => {
    try {
      const { url } = await getCandidateDocumentLink(id as string, d._id ?? d.id ?? "");
      window.open(assetUrl(url), "_blank", "noopener");
    } catch (err) {
      onError(err);
    }
  };

  // --- Blacklist.
  const [blCompany, setBlCompany] = useState("");
  const [blReason, setBlReason] = useState("");
  const { mutate: blacklist, isPending: blacklisting } = useMutation({
    mutationFn: () => blacklistCandidate(id as string, blCompany, blReason.trim()),
    meta: { showToast: false },
    onSuccess: () => {
      setBlCompany("");
      setBlReason("");
      toast.success(t("jobs.saved"));
    },
    onError
  });
  const { mutate: unblacklist } = useMutation({
    mutationFn: (entryId: string) => removeBlacklistEntry(id as string, entryId),
    meta: { showToast: false },
    onSuccess: () => toast.success(t("jobs.saved")),
    onError
  });

  const title = isNew ? t("jobs.cand.new") : p ? `${p.firstName} ${p.lastName}` : t("nav.jobs.candidates");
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

  const ro = !canWrite;
  const valid =
    form.firstName.trim() &&
    form.lastName.trim() &&
    form.phone.trim() &&
    (form.availability.permanent || form.availability.temporary);
  // What applying still needs (JOBS.md "Complete"): the server's list when it sends one.
  const missing =
    p?.missing ??
    (p
      ? [
          !p.firstName && "firstName",
          !p.lastName && "lastName",
          !p.categories?.length && "categories",
          !p.educationLevel && "educationLevel",
          !p.country && "country",
          !p.city && "city",
          !p.languages?.length && "languages",
          !(p.availability?.permanent || p.availability?.temporary) && "availability"
        ].filter((x): x is string => Boolean(x))
      : []);
  const missingWord = (f: string) => {
    const key = `jobs.missing.${f}` as TranslationKey;
    const text = t(key);
    return text === key ? f : text;
  };
  return (
    <AdminLayout title={title} description={p?.title || t("jobs.cand.description")}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/recruitment/candidates">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="size-4 rtl:-scale-x-100" />
            {t("nav.jobs.candidates")}
          </Button>
        </Link>
        {p ? (
          <span className="text-xs text-muted-foreground">
            {word(t, "createdByProfile", p.createdBy)}
            {p.hasAccount || p.customerId || p.customer ? ` · ${t("jobs.cand.hasAccount")}` : ""}
          </span>
        ) : null}
        <div className="ms-auto flex flex-wrap items-center gap-2">
          {canWrite && dirty && !isNew ? (
            <span className="text-xs text-amber-600 dark:text-amber-400">{t("inv.restaurant.unsaved")}</span>
          ) : null}
          {canWrite ? (
            <Button disabled={saving || !valid || (!isNew && !dirty)} onClick={() => save()}>
              {saving ? t("inv.restaurant.saving") : t("common.save")}
            </Button>
          ) : null}
          {p ? (
            <DeleteButton
              permission="jobs:delete"
              label={t("jobs.cand.delete")}
              what={t("jobs.cand.deleteWhat", { name: title })}
              consequence={t("jobs.cand.deleteConsequence")}
              onDelete={() => deleteCandidate(p.id)}
              onDeleted={() => {
                letGo();
                router.replace("/recruitment/candidates");
              }}
            />
          ) : null}
        </div>
      </div>

      {missing.length ? (
        <Card className="mb-4 gap-0 border-amber-300 bg-amber-50 p-4 text-sm dark:bg-amber-950/30">
          <p className="font-medium">{t("jobs.cand.incomplete")}</p>
          <p className="mt-1 text-muted-foreground">{missing.map(missingWord).join(", ")}</p>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Section title={t("jobs.cand.identity")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={`${t("jobs.cand.firstName")} *`}>
                <Input disabled={ro} maxLength={80} value={form.firstName} onChange={(e) => set("firstName", e.target.value)} />
              </Field>
              <Field label={`${t("jobs.cand.lastName")} *`}>
                <Input disabled={ro} maxLength={80} value={form.lastName} onChange={(e) => set("lastName", e.target.value)} />
              </Field>
              <Field label={`${t("common.phone")} *`}>
                <Input
                  disabled={ro}
                  type="tel"
                  dir="ltr"
                  placeholder="+243…"
                  value={form.phone}
                  onChange={(e) => set("phone", e.target.value)}
                />
              </Field>
              <Field label={t("common.email")}>
                <Input disabled={ro} type="email" dir="ltr" value={form.email} onChange={(e) => set("email", e.target.value)} />
              </Field>
              <Field label={t("jobs.cand.title")} className="sm:col-span-2">
                <Input
                  disabled={ro}
                  maxLength={120}
                  placeholder={t("jobs.cand.titlePlaceholder")}
                  value={form.title}
                  onChange={(e) => set("title", e.target.value)}
                />
              </Field>
              <Field label={t("jobs.f.categories")} className="sm:col-span-2">
                <MultiSelect
                  disabled={ro}
                  options={categories
                    .filter((c) => c.isActive || form.categories.includes(c.id))
                    .map((c) => ({ value: c.id, label: lz(c.name) }))}
                  value={form.categories}
                  onChange={(v) => set("categories", v.slice(0, 5))}
                />
                <p className="mt-1 text-[11px] text-muted-foreground">{t("jobs.cand.categoriesHint")}</p>
              </Field>
            </div>
          </Section>

          <Section title={t("jobs.cand.qualifications")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("jobs.f.education")}>
                <OptionSelect
                  aria-label={t("jobs.f.education")}
                  disabled={ro}
                  value={form.educationLevel}
                  onChange={(v) => set("educationLevel", v)}
                  options={[{ value: "", label: "—" }, ...EDUCATION.map((e) => ({ value: e, label: word(t, "education", e) }))]}
                />
              </Field>
              <Field label={t("jobs.years")}>
                <Input
                  type="number"
                  min={0}
                  max={60}
                  disabled={ro}
                  value={form.yearsOfExperience}
                  onChange={(e) => set("yearsOfExperience", e.target.value)}
                />
              </Field>
              <Field label={t("jobs.cand.currentQualifications")} className="sm:col-span-2">
                <Textarea
                  rows={4}
                  maxLength={2000}
                  disabled={ro}
                  value={form.qualifications}
                  onChange={(e) => set("qualifications", e.target.value)}
                />
              </Field>
            </div>
          </Section>

          <Section
            title={t("jobs.cand.education")}
            onAdd={!ro && form.education.length < MAX.education ? () => addRow("education") : undefined}
            addLabel={t("jobs.cand.add")}
          >
            {form.education.length ? (
              <div className="flex flex-col gap-3">
                {form.education.map((e, i) => (
                  <div key={i} className="grid items-end gap-2 rounded-md border p-3 sm:grid-cols-[1fr_1fr_1fr_6rem_auto]">
                    <Field label={t("jobs.cand.degree")}>
                      <Input disabled={ro} value={e.degree} onChange={(v) => setRow("education", i, { degree: v.target.value })} />
                    </Field>
                    <Field label={t("jobs.cand.field")}>
                      <Input disabled={ro} value={e.field} onChange={(v) => setRow("education", i, { field: v.target.value })} />
                    </Field>
                    <Field label={t("jobs.cand.institution")}>
                      <Input
                        disabled={ro}
                        value={e.institution}
                        onChange={(v) => setRow("education", i, { institution: v.target.value })}
                      />
                    </Field>
                    <Field label={t("jobs.cand.year")}>
                      <Input
                        type="number"
                        disabled={ro}
                        value={e.year}
                        onChange={(v) => setRow("education", i, { year: v.target.value })}
                      />
                    </Field>
                    {!ro ? (
                      <Button variant="ghost" size="icon" aria-label={t("jobs.cand.remove")} onClick={() => removeRow("education", i)}>
                        <Trash2 className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </Section>

          <Section
            title={t("jobs.cand.experience")}
            onAdd={!ro && form.experience.length < MAX.experience ? () => addRow("experience") : undefined}
            addLabel={t("jobs.cand.add")}
          >
            {form.experience.length ? (
              <div className="flex flex-col gap-3">
                {form.experience.map((e, i) => (
                  <div key={i} className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                    <Field label={t("jobs.cand.jobTitle")}>
                      <Input disabled={ro} value={e.jobTitle} onChange={(v) => setRow("experience", i, { jobTitle: v.target.value })} />
                    </Field>
                    <Field label={t("jobs.cand.employer")}>
                      <Input disabled={ro} value={e.employer} onChange={(v) => setRow("experience", i, { employer: v.target.value })} />
                    </Field>
                    <Field label={t("jobs.cand.from")}>
                      <Input
                        type="month"
                        disabled={ro}
                        value={e.from}
                        onChange={(v) => setRow("experience", i, { from: v.target.value })}
                      />
                    </Field>
                    <Field label={t("jobs.cand.to")}>
                      <div className="flex items-center gap-3">
                        <Input
                          type="month"
                          disabled={ro || e.current}
                          value={e.current ? "" : e.to}
                          onChange={(v) => setRow("experience", i, { to: v.target.value })}
                        />
                        <label className="flex shrink-0 items-center gap-2 text-xs">
                          <Switch
                            disabled={ro}
                            checked={e.current}
                            onCheckedChange={(v) => setRow("experience", i, { current: v })}
                          />
                          {t("jobs.cand.current")}
                        </label>
                      </div>
                    </Field>
                    <Field label={t("jobs.f.description")} className="sm:col-span-2">
                      <Textarea
                        rows={2}
                        maxLength={1000}
                        disabled={ro}
                        value={e.description}
                        onChange={(v) => setRow("experience", i, { description: v.target.value })}
                      />
                    </Field>
                    {!ro ? (
                      <div className="flex justify-end sm:col-span-2">
                        <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => removeRow("experience", i)}>
                          <Trash2 className="size-3.5" />
                          {t("jobs.cand.remove")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </Section>

          <Section
            title={t("jobs.cand.references")}
            onAdd={!ro && form.references.length < MAX.references ? () => addRow("references") : undefined}
            addLabel={t("jobs.cand.add")}
          >
            <p className="mb-3 text-[11px] text-muted-foreground">{t("jobs.cand.referencesHint")}</p>
            {form.references.length ? (
              <div className="flex flex-col gap-3">
                {form.references.map((r, i) => (
                  <div key={i} className="grid items-end gap-2 rounded-md border p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                    <Field label={t("common.name")}>
                      <Input disabled={ro} value={r.name} onChange={(v) => setRow("references", i, { name: v.target.value })} />
                    </Field>
                    <Field label={t("jobs.cand.relationship")}>
                      <Input
                        disabled={ro}
                        maxLength={120}
                        value={r.relationship}
                        onChange={(v) => setRow("references", i, { relationship: v.target.value })}
                      />
                    </Field>
                    <Field label={t("common.phone")}>
                      <Input
                        disabled={ro}
                        type="tel"
                        dir="ltr"
                        value={r.phone}
                        onChange={(v) => setRow("references", i, { phone: v.target.value })}
                      />
                    </Field>
                    <Field label={t("common.email")}>
                      <Input
                        disabled={ro}
                        type="email"
                        dir="ltr"
                        value={r.email}
                        onChange={(v) => setRow("references", i, { email: v.target.value })}
                      />
                    </Field>
                    {!ro ? (
                      <Button variant="ghost" size="icon" aria-label={t("jobs.cand.remove")} onClick={() => removeRow("references", i)}>
                        <Trash2 className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">—</p>
            )}
          </Section>

          <Section
            title={t("jobs.cand.languages")}
            onAdd={!ro && form.languages.length < MAX.languages ? () => addRow("languages") : undefined}
            addLabel={t("jobs.cand.add")}
          >
            <div className="flex flex-col gap-2">
              {form.languages.map((l, i) => (
                <div key={i} className="grid items-end gap-2 sm:grid-cols-[1fr_7rem_7rem_auto]">
                  <Field label={t("jobs.f.language")}>
                    <Input
                      disabled={ro}
                      maxLength={40}
                      placeholder="Lingala"
                      value={l.language}
                      onChange={(v) => setRow("languages", i, { language: v.target.value })}
                    />
                  </Field>
                  <Field label={t("jobs.cand.speaking")}>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      disabled={ro}
                      value={l.speaking}
                      onChange={(v) => setRow("languages", i, { speaking: v.target.value })}
                    />
                  </Field>
                  <Field label={t("jobs.cand.writing")}>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      disabled={ro}
                      value={l.writing}
                      onChange={(v) => setRow("languages", i, { writing: v.target.value })}
                    />
                  </Field>
                  {!ro ? (
                    <Button variant="ghost" size="icon" aria-label={t("jobs.cand.remove")} onClick={() => removeRow("languages", i)}>
                      <Trash2 className="size-4" />
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </Section>

          <Section title={t("jobs.cand.whereWhen")}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={t("jobs.f.countryCode")}>
                <Input
                  disabled={ro}
                  dir="ltr"
                  maxLength={2}
                  className="uppercase"
                  value={form.country}
                  onChange={(e) => set("country", e.target.value.toUpperCase())}
                />
              </Field>
              <Field label={t("common.city")}>
                <Input disabled={ro} maxLength={80} value={form.city} onChange={(e) => set("city", e.target.value)} />
              </Field>
              <label className="flex items-center gap-3 text-sm">
                <Switch
                  disabled={ro}
                  checked={form.availability.permanent}
                  onCheckedChange={(v) => set("availability", { ...form.availability, permanent: v })}
                />
                {word(t, "contract", "PERMANENT")}
              </label>
              <label className="flex items-center gap-3 text-sm">
                <Switch
                  disabled={ro}
                  checked={form.availability.temporary}
                  onCheckedChange={(v) => set("availability", { ...form.availability, temporary: v })}
                />
                {word(t, "contract", "TEMPORARY")}
              </label>
              {!form.availability.permanent && !form.availability.temporary ? (
                <p className="text-xs text-amber-700 dark:text-amber-400 sm:col-span-2">{t("jobs.cand.availabilityNeeded")}</p>
              ) : null}
              <Field label={t("jobs.cand.availableFrom")}>
                <DateField
                  aria-label={t("jobs.cand.availableFrom")}
                  disabled={ro}
                  value={form.availability.from}
                  onChange={(v) => set("availability", { ...form.availability, from: v })}
                />
              </Field>
              <Field label={t("common.notes")}>
                <Input
                  disabled={ro}
                  maxLength={300}
                  value={form.availability.notes}
                  onChange={(e) => set("availability", { ...form.availability, notes: e.target.value })}
                />
              </Field>
              <Field label={t("jobs.f.employment")}>
                <OptionSelect
                  aria-label={t("jobs.f.employment")}
                  disabled={ro}
                  value={form.employmentStatus}
                  onChange={(v) => set("employmentStatus", v as EmploymentStatus)}
                  options={(["UNEMPLOYED", "EMPLOYED"] as const).map((s) => ({ value: s, label: word(t, "employment", s) }))}
                />
              </Field>
              <label className="flex items-center gap-3 self-end text-sm">
                <Switch disabled={ro} checked={form.isActive} onCheckedChange={(v) => set("isActive", v)} />
                {t("jobs.f.openToOffers")}
              </label>
            </div>
          </Section>

          <Section title={t("visa.notes.title")}>
            <p className="mb-2 text-xs text-muted-foreground">{t("jobs.cand.notesHint")}</p>
            <Textarea
              rows={4}
              disabled={ro}
              value={form.internalNotes}
              onChange={(e) => set("internalNotes", e.target.value)}
            />
          </Section>
        </div>

        <div className="flex flex-col gap-4">
          {p ? (
            <>
              <Section title={t("book.documents")}>
                {p.documents?.length ? (
                  <ul className="flex flex-col">
                    {p.documents.map((d) => {
                      const docId = d._id ?? d.id ?? "";
                      return (
                        <li key={docId} className="flex items-center gap-1 rounded px-1 py-1 hover:bg-muted">
                          <button
                            type="button"
                            onClick={() => openDoc(d)}
                            className="flex min-w-0 flex-1 items-center gap-2 text-start text-sm"
                          >
                            <Download className="size-3.5 shrink-0 text-muted-foreground" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate">{d.title || d.fileName}</span>
                              <span className="block text-xs text-muted-foreground">
                                {word(t, "docKind", d.kind)} · {formatDate(d.uploadedAt)}
                              </span>
                            </span>
                          </button>
                          {canWrite ? (
                            <button
                              type="button"
                              onClick={() => window.confirm(t("jobs.docs.removeConfirm", { name: d.title || d.fileName })) && removeDoc(docId)}
                              aria-label={t("ops.order.removeFile", { name: d.fileName })}
                              className="shrink-0 rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("ops.order.noDocuments")}</p>
                )}
                {canWrite ? (
                  <div className="mt-3 flex flex-col gap-2 border-t pt-3">
                    <input
                      ref={fileInput}
                      type="file"
                      multiple
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => pick(e.target.files)}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-2"
                      disabled={uploading || staged.length >= CANDIDATE_MAX_FILES || docCount >= 20}
                      onClick={() => fileInput.current?.click()}
                    >
                      <Upload className="size-3.5" />
                      {t("ops.order.chooseFiles")}
                    </Button>
                    {staged.length ? (
                      <ul className="flex flex-col gap-2 rounded-md border p-2">
                        {staged.map((s) => (
                          <li key={s.id} className="flex flex-col gap-1.5 border-b pb-2 last:border-0">
                            <div className="flex items-center gap-2">
                              <p className="min-w-0 flex-1 truncate text-xs font-medium">{s.file.name}</p>
                              <span className="text-[11px] text-muted-foreground">{formatBytes(s.file.size)}</span>
                              <button
                                type="button"
                                aria-label={t("ops.order.unstage", { name: s.file.name })}
                                className="rounded p-1 text-muted-foreground hover:bg-muted"
                                onClick={() => setStaged((all) => all.filter((x) => x.id !== s.id))}
                              >
                                <X className="size-3.5" />
                              </button>
                            </div>
                            <div className="flex gap-2">
                              <OptionSelect
                                size="sm"
                                className="w-40 text-xs"
                                aria-label={t("visa.docs.kind")}
                                value={s.kind}
                                onChange={(v) =>
                                  setStaged((all) =>
                                    all.map((x) => (x.id === s.id ? { ...x, kind: v as CandidateDocumentKind } : x))
                                  )
                                }
                                options={DOC_KINDS.map((k) => ({ value: k, label: word(t, "docKind", k) }))}
                              />
                              <Input
                                className="h-8 text-xs"
                                maxLength={120}
                                aria-label={t("jobs.docs.title")}
                                placeholder={t("jobs.docs.title")}
                                value={s.title}
                                onChange={(e) =>
                                  setStaged((all) => all.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))
                                }
                              />
                            </div>
                          </li>
                        ))}
                        <li>
                          <Button
                            size="sm"
                            className="w-full"
                            disabled={uploading || staged.some((s) => !s.title.trim())}
                            onClick={() => upload()}
                          >
                            {uploading ? t("ops.order.uploading") : t("jobs.docs.upload", { n: staged.length })}
                          </Button>
                        </li>
                      </ul>
                    ) : null}
                    <p className="text-[11px] text-muted-foreground">{t("jobs.docs.hint")}</p>
                  </div>
                ) : null}
              </Section>

              <Section title={t("jobs.cand.applications")}>
                {p.applications?.length ? (
                  <ul className="flex flex-col gap-2">
                    {p.applications.map((a) => (
                      <li key={a.id} className="flex items-start justify-between gap-2 text-sm">
                        <span className="min-w-0">
                          {a.posting ? (
                            <Link href={`/recruitment/postings/${a.posting.id}`} className="font-medium hover:underline">
                              {a.posting.title}
                            </Link>
                          ) : (
                            <span className="font-medium">—</span>
                          )}
                          <span className="block text-xs text-muted-foreground">
                            <span className="font-mono">{a.posting?.reference}</span>
                            {a.posting?.companyName || refName(a.posting?.company)
                              ? ` · ${a.posting?.companyName || refName(a.posting?.company)}`
                              : ""}{" "}
                            · {formatDate(a.createdAt)}
                          </span>
                        </span>
                        <StageBadge stage={a.stage} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("jobs.cand.noApplications")}</p>
                )}
              </Section>

              <Section title={t("jobs.cand.blacklist")}>
                {p.blacklist?.length ? (
                  <ul className="mb-3 flex flex-col gap-2">
                    {p.blacklist.map((b) => {
                      const entryId = b._id ?? b.id ?? "";
                      const company =
                        refName(b.company) || partners.find((x) => x.id === refId(b.company))?.name || "—";
                      return (
                        <li key={entryId} className="flex items-start gap-2 rounded-md border border-red-200 p-2 text-sm dark:border-red-900">
                          <span className="min-w-0 flex-1">
                            <span className="font-medium">{company}</span>
                            <span className="block text-xs text-muted-foreground">{b.reason}</span>
                            <span className="block text-[11px] text-muted-foreground">
                              {formatDate(b.at)}
                              {b.by ? ` · ${b.by}` : ""}
                            </span>
                          </span>
                          {canWrite ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-7"
                              aria-label={t("jobs.cand.remove")}
                              onClick={() => window.confirm(t("jobs.bl.removeConfirm", { company })) && unblacklist(entryId)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mb-3 text-sm text-muted-foreground">{t("jobs.bl.none")}</p>
                )}
                {canWrite ? (
                  <div className="flex flex-col gap-2 border-t pt-3">
                    <OptionSelect
                      aria-label={t("jobs.f.company")}
                      placeholder={t("jobs.form.pickCompany")}
                      value={blCompany}
                      onChange={setBlCompany}
                      options={partners
                        .filter((x) => !p.blacklist?.some((b) => refId(b.company) === x.id))
                        .map((x) => ({ value: x.id, label: x.name }))}
                    />
                    <Textarea
                      rows={2}
                      maxLength={500}
                      placeholder={t("common.reasonRequired")}
                      value={blReason}
                      onChange={(e) => setBlReason(e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={blacklisting || !blCompany || !blReason.trim()}
                      onClick={() => blacklist()}
                    >
                      {t("jobs.bl.add")}
                    </Button>
                  </div>
                ) : null}
              </Section>
            </>
          ) : (
            <Card className="gap-0 p-4 text-sm text-muted-foreground">{t("jobs.cand.saveFirst")}</Card>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
