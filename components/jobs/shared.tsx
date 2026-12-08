import {
  listJobConfig,
  type CandidateSearch,
  type CommissionSchedule,
  type ContractType,
  type CandidateDocumentKind,
  type EducationLevel,
  type PayPeriod,
  type PostingStatus,
  type Ref,
  type Stage
} from "@/api/functions/jobs.api";
import { listJobCompanies } from "@/api/functions/jobs.api";
import { OptionSelect } from "@/components/Form/OptionSelect";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useDebounce } from "@/hooks/utils/useDebounce";
import { formatDateTime } from "@/lib/functions/format.lib";
import { lz } from "@/lib/functions/localized.lib";
import type { TranslationKey } from "@/lib/i18n/messages";
import { useT } from "@/lib/i18n/useT";
import { useCan } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import type { AxiosError } from "axios";
import { Search } from "lucide-react";
import { useRouter } from "next/router";
import { useEffect, useRef, useState } from "react";

/** The words, chips, lists and small helpers the recruitment screens share. */

export const POSTING_QUEUES: { key: string; label: TranslationKey }[] = [
  { key: "to-approve", label: "jobs.queue.toApprove" },
  { key: "open", label: "jobs.queue.open" },
  { key: "closed", label: "jobs.queue.closed" },
  { key: "filled", label: "jobs.queue.filled" },
  { key: "rejected", label: "jobs.queue.rejected" },
  { key: "cancelled", label: "jobs.queue.cancelled" },
  { key: "all", label: "jobs.queue.all" }
];

/** The pipeline in its order, then the ways out of it. */
export const STAGES: Stage[] = [
  "APPLIED",
  "SHORTLISTED",
  "INVITED",
  "INTERVIEWED",
  "SELECTED",
  "OFFER_SENT",
  "OFFER_ACCEPTED",
  "HIRED",
  "NOT_RETAINED",
  "OFFER_DECLINED",
  "WITHDRAWN"
];
export const EDUCATION: EducationLevel[] = ["PRIMARY", "SECONDARY", "VOCATIONAL", "BAC3", "BAC5", "DOCTORATE"];
export const CONTRACTS: ContractType[] = ["PERMANENT", "TEMPORARY"];
export const PERIODS: PayPeriod[] = ["MONTH", "YEAR", "DAY", "HOUR", "PROJECT"];
export const SCHEDULES: CommissionSchedule[] = [
  "MONTHLY",
  "QUARTERLY",
  "ANNUAL",
  "PERFORMANCE",
  "PROJECT_DELIVERY",
  "ONE_TIME_BEFORE_SIGNING"
];
export const DOC_KINDS: CandidateDocumentKind[] = [
  "CV",
  "DIPLOMA",
  "ACADEMIC_CERTIFICATE",
  "SERVICE_CERTIFICATE",
  "ID",
  "OTHER"
];

type Translate = ReturnType<typeof useT>["t"];
/** `jobs.<group>.<CODE>` in the panel's language, or "—". */
export const word = (t: Translate, group: string, code?: string | null) =>
  code ? t(`jobs.${group}.${code}` as TranslationKey) : "—";

/** Waiting on the office: amber. Live: green. Over: grey. Refused: red. */
const STATUS_STYLES: Record<PostingStatus, string> = {
  PENDING_APPROVAL: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  OPEN: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  CLOSED: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  FILLED: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  CANCELLED: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
};

export function PostingStatusBadge({ status }: { status: PostingStatus }) {
  const { t } = useT();
  return (
    <Badge variant="secondary" className={cn("whitespace-normal", STATUS_STYLES[status])}>
      {word(t, "status", status)}
    </Badge>
  );
}

const STAGE_STYLES: Partial<Record<Stage, string>> = {
  APPLIED: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  SHORTLISTED: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  INVITED: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  INTERVIEWED: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  SELECTED: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  OFFER_SENT: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  OFFER_ACCEPTED: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  HIRED: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  NOT_RETAINED: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  OFFER_DECLINED: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  WITHDRAWN: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
};

export function StageBadge({ stage }: { stage: Stage }) {
  const { t } = useT();
  return (
    <Badge variant="secondary" className={cn("whitespace-normal", STAGE_STYLES[stage])}>
      {word(t, "stage", stage)}
    </Badge>
  );
}

export const refId = (r?: Ref | null) => (typeof r === "string" ? r : (r?.id ?? r?._id ?? ""));
/** A reference's name (plain or in languages), or a bare localized name. */
export const refName = (r?: unknown) => {
  if (!r) return "";
  if (typeof r === "string") return r;
  const o = r as { name?: unknown };
  return "name" in o ? lz(o.name) : lz(o);
};
export const personName = (c?: { name?: string; firstName?: string; lastName?: string }) =>
  c?.name || [c?.firstName, c?.lastName].filter(Boolean).join(" ") || "—";

/** The refusals the office may meet, in its own words; anything else in the server's. */
const KNOWN_ERRORS = [
  "TRANSITION_NOT_ALLOWED",
  "REASON_REQUIRED",
  "PLACEMENT_REQUIRED",
  "AMOUNT_REQUIRED",
  "POSTING_LOCKED",
  "POSTING_NOT_ACTIVE",
  "CANDIDATE_EXISTS",
  "ALREADY_BLACKLISTED",
  "TOO_MANY_DOCUMENTS",
  "INVALID_SCORE",
  "COMMENT_REQUIRED",
  "IN_USE",
  "CLOSES_AT_IN_PAST",
  "NOT_PENDING",
  "NOT_APPROVED",
  "BLACKLISTED_BY_COMPANY",
  "ALREADY_LINKED",
  "FILE_TYPE_NOT_ALLOWED",
  "FILE_TOO_LARGE"
];
type ApiError = AxiosError<{ message?: string; code?: string }>;
export const errorCode = (err: unknown) => (err as ApiError)?.response?.data?.code;
export const jobError = (err: unknown, t: Translate, fallback?: string) => {
  const code = errorCode(err);
  return code && KNOWN_ERRORS.includes(code)
    ? t(`jobs.error.${code}` as TranslationKey)
    : ((err as ApiError)?.response?.data?.message ?? fallback ?? t("ops.order.actionFailed"));
};

/**
 * The lists the forms pick from: job categories, company types, and the
 * partners (the posting forms offer only those that recruit), read through
 * the recruitment API so jobs:read is enough.
 */
export function useJobLists() {
  const { can } = useCan();
  const opts = { staleTime: 60_000 };
  const { data: categories = [] } = useQuery({
    queryKey: ["jobs-config", "categories"],
    queryFn: () => listJobConfig("categories"),
    enabled: can("jobs:read"),
    ...opts
  });
  const { data: companyTypes = [] } = useQuery({
    queryKey: ["jobs-config", "company-types"],
    queryFn: () => listJobConfig("company-types"),
    enabled: can("jobs:read"),
    ...opts
  });
  const { data: partners } = useQuery({
    queryKey: ["jobs-config", "companies"],
    queryFn: listJobCompanies,
    enabled: can("jobs:read"),
    ...opts
  });
  const allPartners = partners?.items ?? [];
  return {
    categories,
    companyTypes,
    partners: allPartners,
    recruiting: allPartners.filter((p) => p.recruits)
  };
}

/**
 * Filters kept in the address (round 12): read from it on arrival (a
 * statistics link, back and forward) and written back as they change, so a
 * filtered list can be reopened or shared. Blank filters stay out of it.
 *
 * Typing stays in local state and reaches the address 300 ms after the last
 * key, as it reaches the server: a box bound to the address itself would lose
 * keys while the router catches up. `key` is the settled filters (for the
 * query key); `ready` is false until the address has been read and typing has
 * settled, so nothing is fetched unfiltered first.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  type Filters = Partial<Record<K, string>>;
  const router = useRouter();
  const pick = (o: Record<string, unknown>) =>
    Object.fromEntries(
      keys.flatMap((k) => (typeof o[k] === "string" && o[k] ? [[k, o[k] as string]] : []))
    ) as Filters;
  const [value, setValue] = useState<Filters>({});
  const [loaded, setLoaded] = useState(false);
  // The address as this page last wrote or read it: a change from elsewhere differs.
  const seen = useRef<string | null>(null);
  const inUrl = JSON.stringify(pick(router.query));
  useEffect(() => {
    if (!router.isReady || inUrl === seen.current) return;
    seen.current = inUrl;
    setValue(JSON.parse(inUrl));
    setLoaded(true);
  }, [router.isReady, inUrl]);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const set = (next: Filters) => {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const query = pick(next);
      seen.current = JSON.stringify(query);
      router.replace({ pathname: router.pathname, query }, undefined, { shallow: true, scroll: false });
    }, 300);
  };

  const now = JSON.stringify(pick(value));
  const key = useDebounce(now, 300);
  return { value, set, key, ready: loaded && key === now };
}

/** The candidate search's filters, every one the API takes. */
export function CandidateFilters({
  value,
  onChange,
  categories
}: {
  value: CandidateSearch;
  onChange: (next: CandidateSearch) => void;
  categories: { id: string; name: unknown }[];
}) {
  const { t } = useT();
  const set = (k: keyof CandidateSearch, v: string) => onChange({ ...value, [k]: v });
  const any = { value: "", label: t("jobs.filter.any") };
  return (
    <div className="flex flex-col gap-2">
      <div className="relative max-w-md">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={value.q ?? ""}
          onChange={(e) => set("q", e.target.value)}
          placeholder={t("jobs.filter.q")}
          className="ps-9"
        />
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <OptionSelect
          size="sm"
          aria-label={t("jobs.f.category")}
          value={value.category ?? ""}
          onChange={(v) => set("category", v)}
          options={[
            { value: "", label: t("jobs.filter.allCategories") },
            ...categories.map((c) => ({ value: c.id, label: lz(c.name) }))
          ]}
        />
        <OptionSelect
          size="sm"
          aria-label={t("jobs.f.education")}
          value={value.education ?? ""}
          onChange={(v) => set("education", v)}
          options={[
            { value: "", label: t("jobs.filter.anyEducation") },
            ...EDUCATION.map((e) => ({ value: e, label: word(t, "education", e) }))
          ]}
        />
        <Input
          type="number"
          min={0}
          max={60}
          className="h-8"
          aria-label={t("jobs.filter.minYears")}
          placeholder={t("jobs.filter.minYears")}
          value={value.minYears ?? ""}
          onChange={(e) => set("minYears", e.target.value)}
        />
        <Input
          className="h-8"
          aria-label={t("jobs.f.language")}
          placeholder={t("jobs.f.language")}
          value={value.language ?? ""}
          onChange={(e) => set("language", e.target.value)}
        />
        <Input
          type="number"
          min={0}
          max={100}
          className="h-8"
          aria-label={t("jobs.filter.minSpeaking")}
          placeholder={t("jobs.filter.minSpeaking")}
          value={value.minSpeaking ?? ""}
          onChange={(e) => set("minSpeaking", e.target.value)}
        />
        <Input
          className="h-8"
          aria-label={t("common.city")}
          placeholder={t("common.city")}
          value={value.city ?? ""}
          onChange={(e) => set("city", e.target.value)}
        />
        <Input
          className="h-8 uppercase"
          dir="ltr"
          maxLength={2}
          aria-label={t("jobs.f.countryCode")}
          placeholder={t("jobs.f.countryCode")}
          value={value.country ?? ""}
          onChange={(e) => set("country", e.target.value.toUpperCase())}
        />
        <OptionSelect
          size="sm"
          aria-label={t("jobs.f.availability")}
          value={value.availability ?? ""}
          onChange={(v) => set("availability", v)}
          options={[any, ...CONTRACTS.map((c) => ({ value: c, label: word(t, "contract", c) }))]}
        />
        <OptionSelect
          size="sm"
          aria-label={t("jobs.f.employment")}
          value={value.employment ?? ""}
          onChange={(v) => set("employment", v)}
          options={[
            any,
            { value: "UNEMPLOYED", label: word(t, "employment", "UNEMPLOYED") },
            { value: "EMPLOYED", label: word(t, "employment", "EMPLOYED") }
          ]}
        />
        <OptionSelect
          size="sm"
          aria-label={t("jobs.f.openToOffers")}
          value={value.active ?? ""}
          onChange={(v) => set("active", v)}
          // The server lists only profiles open to offers unless asked otherwise.
          options={[
            { value: "", label: t("jobs.filter.activeYes") },
            { value: "false", label: t("jobs.filter.activeNo") },
            { value: "all", label: t("jobs.filter.activeAll") }
          ]}
        />
        {/* Round 12: what the statistics count, so their links land on a visible filter. */}
        <OptionSelect
          size="sm"
          aria-label={t("jobs.filter.stage")}
          value={value.stage ?? ""}
          onChange={(v) => set("stage", v)}
          options={[
            { value: "", label: t("jobs.filter.anyStage") },
            { value: "evaluation", label: t("jobs.stats.inEvaluation") },
            { value: "negotiation", label: t("jobs.stats.inNegotiation") },
            { value: "hired", label: word(t, "stage", "HIRED") }
          ]}
        />
        <OptionSelect
          size="sm"
          aria-label={t("jobs.blacklisted")}
          value={value.blacklisted ?? ""}
          onChange={(v) => set("blacklisted", v)}
          options={[
            { value: "", label: t("jobs.filter.blacklistAny") },
            { value: "true", label: t("jobs.filter.blacklistOnly") }
          ]}
        />
      </div>
    </div>
  );
}

/** One fact of a card: its name above, its value below. */
export function Fact({
  label,
  children,
  className
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

/** A history line: a stage or status by its name, else the event as sent. */
export const eventWord = (t: Translate, event: string) => {
  for (const group of ["stage", "status", "event"]) {
    const key = `jobs.${group}.${event}` as TranslationKey;
    const text = t(key);
    if (text !== key) return text;
  }
  return event.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
};

export function Timeline({ events }: { events?: { at: string; event: string; detail?: string; actor?: string }[] }) {
  const { t } = useT();
  if (!events?.length) return <p className="text-sm text-muted-foreground">—</p>;
  return (
    <ol className="flex flex-col gap-2">
      {events.map((ev, i) => (
        <li key={i} className="flex gap-3 text-sm">
          <span className="w-36 shrink-0 text-xs text-muted-foreground">
            {formatDateTime(ev.at)}
          </span>
          <span>
            <span className="font-medium">{eventWord(t, ev.event)}</span>
            {ev.detail ? <span className="text-muted-foreground"> · {ev.detail}</span> : null}
            {ev.actor ? <span className="text-xs text-muted-foreground"> ({ev.actor})</span> : null}
          </span>
        </li>
      ))}
    </ol>
  );
}
