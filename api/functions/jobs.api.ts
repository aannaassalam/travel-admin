import axiosInstance from "@/api/axiosInstance";
import type { Localized, Money, PageParams, Paged, StoredFile } from "@/api/functions/admin.api";

/**
 * Recruitment ("Job Posting"): job categories, company types, recruiters,
 * postings and their candidates, statistics and reports. Mirrors round 11's
 * JOBS.md "Admin API" (routes/admin/v1/jobRoutes.ts), permissions jobs:*.
 * Every call and type of the module lives here, so a rename is a one-file fix.
 */

// --- Shapes --------------------------------------------------------------------

/** A referenced record as the server fills it in, or its bare id. */
export type Ref = string | { id?: string; _id?: string; name?: Localized | string };

export type PostingStatus =
  | "PENDING_APPROVAL"
  | "REJECTED"
  | "OPEN"
  | "CLOSED"
  | "FILLED"
  | "CANCELLED";

export type Stage =
  | "APPLIED"
  | "SHORTLISTED"
  | "INVITED"
  | "INTERVIEWED"
  | "SELECTED"
  | "OFFER_SENT"
  | "OFFER_ACCEPTED"
  | "HIRED"
  | "NOT_RETAINED"
  | "OFFER_DECLINED"
  | "WITHDRAWN";

export type EducationLevel = "PRIMARY" | "SECONDARY" | "VOCATIONAL" | "BAC3" | "BAC5" | "DOCTORATE";
export type ContractType = "PERMANENT" | "TEMPORARY";
export type PayPeriod = "MONTH" | "YEAR" | "DAY" | "HOUR" | "PROJECT";
export type CommissionSchedule =
  | "MONTHLY"
  | "QUARTERLY"
  | "ANNUAL"
  | "PERFORMANCE"
  | "PROJECT_DELIVERY"
  | "ONE_TIME_BEFORE_SIGNING";
export type CandidateDocumentKind =
  | "DIPLOMA"
  | "ACADEMIC_CERTIFICATE"
  | "SERVICE_CERTIFICATE"
  | "CV"
  | "ID"
  | "OTHER";
export type RecruiterStatus = "PENDING" | "APPROVED" | "REJECTED" | "REVOKED";
export type EmploymentStatus = "UNEMPLOYED" | "EMPLOYED";

export interface JobCategory {
  id: string;
  name: Localized;
  description?: Localized;
  sortOrder: number;
  isActive: boolean;
  /** Postings and profiles using it: deleting is refused (409 IN_USE) while > 0. */
  usage?: number;
}

export interface CompanyType {
  id: string;
  name: Localized;
  sortOrder: number;
  isActive: boolean;
}

export interface TimelineEvent {
  at: string;
  event: string;
  detail?: string;
  actor?: string;
}

export interface Counts {
  applications?: number;
  inEvaluation?: number;
  selected?: number;
  hired?: number;
}

export interface Evaluation {
  _id?: string;
  id?: string;
  by: { kind: "RECRUITER" | "OFFICE"; recruiter?: string; adminEmail?: string; name?: string };
  score: number;
  comment: string;
  at: string;
}

export interface Offer {
  compensation: Money;
  period: PayPeriod;
  sentAt?: string;
  note?: string;
}

export interface OfferAnswer {
  accepted: boolean;
  at?: string;
  note?: string;
}

export interface Commission {
  mode: "PERCENT" | "AMOUNT";
  percent?: number;
  amount?: Money;
}

export interface Placement {
  compensation: Money;
  period: PayPeriod;
  commission: Commission;
  commissionSchedule: CommissionSchedule;
  /** ISO date. */
  contractSignedAt: string;
  startDate?: string;
  notes?: string;
}

/** One candidate on one posting, as the posting's admin detail lists it. */
export interface JobApplication {
  id: string;
  stage: Stage;
  source: "APPLIED" | "OFFICE";
  /** Kept for the reports when the profile is gone. */
  candidateName?: string;
  /** Null once the candidate deleted their profile. */
  candidate: {
    id: string;
    name: string;
    phone?: string;
    title?: string;
    educationLevel?: EducationLevel;
    city?: string;
    yearsOfExperience?: number;
    blacklistedByThisCompany?: boolean;
  } | null;
  coverNote?: string;
  evaluations: Evaluation[];
  averageScore?: number | null;
  offer?: Offer;
  offerAnswer?: OfferAnswer;
  placement?: Placement;
  interviewAt?: string;
  closedReason?: string;
  timeline?: TimelineEvent[];
  /** Where the office may move it now (the server checks again). */
  nextStages?: Stage[];
  createdAt: string;
}

export interface JobPosting {
  id: string;
  reference: string;
  company?: Ref;
  companyName?: string;
  companyType?: Localized;
  showCompanyName: boolean;
  category?: Ref;
  title: string;
  description?: string;
  requirements?: string;
  city?: string;
  country?: string;
  contractType: ContractType;
  positions: number;
  minEducation?: EducationLevel | null;
  minExperienceYears?: number | null;
  languages?: string[];
  closesAt?: string | null;
  salaryText?: string;
  status: PostingStatus;
  createdBy?: { kind: "OFFICE" | "RECRUITER"; recruiter?: string; customer?: string; adminEmail?: string; name?: string };
  rejection?: { reason: string; at?: string; by?: string };
  cancellation?: { reason: string; at?: string; by?: string };
  publishedAt?: string;
  closedAt?: string;
  filledAt?: string;
  timeline?: TimelineEvent[];
  internalNotes?: string;
  counts?: Counts;
  createdAt: string;
  updatedAt?: string;
  /** Detail only. */
  applications?: JobApplication[];
  /** Detail only: as many HIRED as positions. The office closes it by hand. */
  suggestFilled?: boolean;
  /** Where the office may move it now (the server checks again). */
  nextStatuses?: PostingStatus[];
}

export interface PostingInput {
  company: string;
  category: string;
  title: string;
  description: string;
  requirements: string;
  city: string;
  country: string;
  contractType: ContractType;
  positions: number;
  minEducation: EducationLevel | null;
  minExperienceYears: number | null;
  languages: string[];
  closesAt: string | null;
  salaryText: string;
  showCompanyName: boolean;
  /** Create only: "save as draft for review" (PENDING_APPROVAL); without it, published (OPEN). */
  draft?: boolean;
}

export interface CandidateDocument {
  _id?: string;
  id?: string;
  kind: CandidateDocumentKind;
  title: string;
  fileName: string;
  mimeType?: string;
  size?: number;
  uploadedAt: string;
  uploadedBy?: string;
}

export interface CandidateProfile {
  id: string;
  customer?: Ref;
  customerId?: string;
  hasAccount?: boolean;
  createdBy?: "CUSTOMER" | "OFFICE";
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  title?: string;
  categories: Ref[];
  educationLevel?: EducationLevel;
  qualifications?: string;
  education: { _id?: string; degree: string; field: string; institution: string; year?: number | string }[];
  experience: {
    _id?: string;
    jobTitle: string;
    employer: string;
    /** YYYY-MM */
    from: string;
    to?: string;
    current: boolean;
    description?: string;
  }[];
  yearsOfExperience?: number;
  references: { _id?: string; name: string; relationship: string; phone: string; email?: string }[];
  languages: { language: string; speaking: number; writing: number }[];
  country?: string;
  city?: string;
  availability: { permanent: boolean; temporary: boolean; from?: string | null; notes?: string };
  employmentStatus: EmploymentStatus;
  isActive: boolean;
  documents?: CandidateDocument[];
  blacklist?: { _id?: string; id?: string; company: Ref; reason: string; at?: string; by?: string }[];
  internalNotes?: string;
  /** Detail only: this candidate's applications, newest first. */
  applications?: {
    id: string;
    stage: Stage;
    createdAt: string;
    posting: { id: string; reference: string; title: string; company?: Ref; companyName?: string } | null;
  }[];
  /** What is still needed before they can apply. */
  missing?: string[];
  createdAt?: string;
  updatedAt?: string;
}

/** A row of the candidate search. */
export interface CandidateRow
  extends Pick<
    CandidateProfile,
    | "id"
    | "firstName"
    | "lastName"
    | "phone"
    | "title"
    | "categories"
    | "educationLevel"
    | "yearsOfExperience"
    | "city"
    | "country"
    | "availability"
    | "employmentStatus"
    | "isActive"
    | "blacklist"
  > {
  name?: string;
  blacklisted?: boolean;
  /** With `forPosting`: blacklisted by that posting's company / already on it. */
  blacklistedByThisCompany?: boolean;
  blacklistReason?: string;
  alreadyLinked?: boolean;
}

export type CandidateInput = Omit<
  CandidateProfile,
  | "id"
  | "customer"
  | "customerId"
  | "hasAccount"
  | "createdBy"
  | "documents"
  | "blacklist"
  | "applications"
  | "missing"
  | "categories"
> & { categories: string[] };

export interface Recruiter {
  id: string;
  status: RecruiterStatus;
  customer?: { id?: string; name?: string; phone?: string; email?: string };
  company?: { id?: string; name?: string };
  position?: string;
  note?: string;
  createdAt: string;
  decision?: { at?: string; by?: string; reason?: string };
}

export interface JobStats {
  registered: number;
  unemployed: number;
  inEvaluation: number;
  inNegotiation: number;
  employed: number;
  blacklisted: number;
  byCategory: { category: Ref | Localized; profiles: number; openPostings: number; hires: number }[];
  postings: { toApprove: number; open: number; closed: number; filled: number };
  recruitersToApprove: number;
}

export interface ReportEvaluation {
  name?: string;
  /** The evaluator's name in the reports; the whole evaluator elsewhere. */
  by?: string | Evaluation["by"];
  kind?: "RECRUITER" | "OFFICE";
  score: number;
  comment?: string;
  at?: string;
}

export interface PostingReport {
  posting: JobPosting;
  applications: {
    candidateName: string;
    stage: Stage;
    source?: "APPLIED" | "OFFICE";
    averageScore?: number | null;
    evaluations?: ReportEvaluation[];
    interviewAt?: string;
    offer?: Offer;
    offerAnswer?: OfferAnswer;
    placement?: (Placement & { commissionFrancs?: number }) | null;
  }[];
  counts: Partial<Record<Stage, number>>;
}

export interface CompanyReport {
  company: { id?: string; name?: string };
  period: { from?: string; to?: string };
  postings: {
    reference: string;
    title: string;
    category?: Ref | Localized;
    status: PostingStatus;
    positions: number;
    publishedAt?: string;
    counts?: Partial<Record<Stage, number>>;
    hires?: {
      candidateName: string;
      compensation: Money;
      period: PayPeriod;
      commission?: Commission;
      commissionSchedule?: CommissionSchedule;
      contractSignedAt?: string;
      /** The commission in francs, whatever its mode. */
      commissionFrancs?: number;
    }[];
  }[];
  totals: {
    postings: number;
    applications: number;
    hires: number;
    commissionPercentAverage?: number | null;
    commissionAmounts?: Partial<Record<CommissionSchedule, Money | number>>;
  };
}

// --- Helpers -------------------------------------------------------------------

/** `{ posting }`, `{ item }` or the record itself: the record. */
const one = <T>(data: unknown, key: string): T => {
  const d = data as Record<string, unknown>;
  return (d?.[key] ?? d?.item ?? d) as T;
};
/** A bare list or `{ items }`. */
const list = <T>(data: unknown): T[] =>
  Array.isArray(data) ? (data as T[]) : ((data as { items?: T[] })?.items ?? []);

const multipart = { headers: { "Content-Type": undefined } };

// --- Categories and company types ---------------------------------------------

export type JobListKind = "categories" | "company-types";
type ListEntry = { categories: JobCategory; "company-types": CompanyType };

// ponytail: one call of the server's largest page (100) holds each list; page it past that.
export const listJobConfig = async <K extends JobListKind>(kind: K) =>
  list<ListEntry[K]>((await axiosInstance.get(`/jobs/${kind}`, { params: { limit: 100 } })).data);

export const saveJobConfig = async (kind: JobListKind, id: string | undefined, body: Record<string, unknown>) =>
  (id
    ? await axiosInstance.patch(`/jobs/${kind}/${id}`, body)
    : await axiosInstance.post(`/jobs/${kind}`, body)
  ).data;

/**
 * Every partner company, for the pickers and the Companies page; jobs:read is
 * enough (the Partners page needs content:read). Round 12: full rows.
 */
export type JobCompany = {
  id: string;
  name: string;
  recruits: boolean;
  isActive: boolean;
  /** Optional unless it is shown on the homepage. */
  logo?: string;
  companyType?: Ref | null;
  showOnHomepage?: boolean;
  phone?: string;
  email?: string;
  address?: string;
  /** How many postings name it. */
  postings?: number;
};
export const listJobCompanies = async () =>
  (await axiosInstance.get<{ items: JobCompany[] }>("/jobs/companies")).data;

export type JobCompanyInput = Omit<JobCompany, "id" | "companyType" | "postings"> & {
  companyType: string | null;
};

/** A Partner, created or edited under jobs:write (server defaults: recruits on, homepage off). */
export const saveJobCompany = async (id: string | undefined, body: JobCompanyInput) => {
  const d = (
    id
      ? await axiosInstance.put(`/jobs/companies/${id}`, body)
      : await axiosInstance.post("/jobs/companies", body)
  ).data as Record<string, unknown>;
  return (d?.company ?? d?.partner ?? d?.item ?? d) as JobCompany;
};

/** The logo upload under jobs:write, filed by the server in the partners' public folder. */
export const uploadJobCompanyLogo = async (files: File[]) => {
  const fd = new FormData();
  files.forEach((f) => fd.append("files", f));
  return (
    await axiosInstance.post<{ files: StoredFile[] }>("/jobs/companies/logo", fd, multipart)
  ).data;
};

/** Step-up gated; 409 while a posting or profile uses it (deactivate it instead). */
export const deleteJobConfig = async (kind: JobListKind, id: string) => {
  await axiosInstance.delete(`/jobs/${kind}/${id}`);
};

// --- Recruiters ----------------------------------------------------------------

export const listRecruiters = async (status: RecruiterStatus, q?: string) =>
  list<Recruiter>(
    (await axiosInstance.get("/jobs/recruiters", { params: { status, q: q || undefined } })).data
  );

/**
 * The office adds a recruiter itself, approved at once: the customer with this
 * phone, or a new contact without an account.
 */
export const addRecruiter = async (body: {
  phone: string;
  firstName: string;
  lastName?: string;
  email?: string;
  companyId: string;
  position: string;
}) => (await axiosInstance.post("/jobs/recruiters", body)).data;

/** A reason is required to refuse. */
export const decideRecruiter = async (id: string, approve: boolean, reason?: string) =>
  (await axiosInstance.post(`/jobs/recruiters/${id}/decision`, { approve, reason })).data;

export const revokeRecruiter = async (id: string, reason: string) =>
  (await axiosInstance.post(`/jobs/recruiters/${id}/revoke`, { reason })).data;

// --- Postings ------------------------------------------------------------------

export const listPostings = async (
  params: { queue: string; q?: string; company?: string; category?: string },
  paging: PageParams = {}
) =>
  (
    await axiosInstance.get<Paged<JobPosting>>("/jobs/postings", {
      params: {
        queue: params.queue,
        q: params.q || undefined,
        company: params.company || undefined,
        category: params.category || undefined,
        ...paging
      }
    })
  ).data;

export const getPostingQueueCounts = async () =>
  (await axiosInstance.get<Record<string, number>>("/jobs/postings/queue-counts")).data;

export const getPosting = async (id: string) =>
  one<JobPosting>((await axiosInstance.get(`/jobs/postings/${id}`)).data, "posting");

export const savePosting = async (id: string | undefined, body: PostingInput) =>
  one<JobPosting>(
    (id
      ? await axiosInstance.put(`/jobs/postings/${id}`, body)
      : await axiosInstance.post("/jobs/postings", body)
    ).data,
    "posting"
  );

/** Approve (OPEN), reject (REJECTED, reason), close, reopen, fill, cancel (reason). */
export const movePosting = async (id: string, to: PostingStatus, reason?: string) =>
  (await axiosInstance.post(`/jobs/postings/${id}/status`, { to, reason })).data;

export type AddResult = "added" | "ALREADY_LINKED" | "BLACKLISTED_BY_COMPANY" | string;

/** Each joins at SHORTLISTED; the answer says, per id, whether it did. */
export const addCandidatesToPosting = async (id: string, candidateIds: string[]) =>
  (
    await axiosInstance.post<{
      results?: { candidateId?: string; id?: string; result?: AddResult; status?: AddResult }[];
    }>(`/jobs/postings/${id}/applications`, { candidateIds })
  ).data;

export interface StageMove {
  to: Stage;
  /** ISO date-time. */
  interviewAt?: string;
  offer?: { compensation: Money; period: PayPeriod; note?: string };
  offerAnswer?: { accepted: boolean; note?: string };
  placement?: Placement;
  reason?: string;
}

/** The server allow-lists every move (JOBS.md "Application pipeline"). */
export const moveApplication = async (id: string, body: StageMove) =>
  (await axiosInstance.post(`/jobs/applications/${id}/stage`, body)).data;

/** The office's own score, beside the recruiters'. */
export const saveOfficeEvaluation = async (id: string, score: number, comment: string) =>
  (await axiosInstance.put(`/jobs/applications/${id}/evaluation`, { score, comment })).data;

export const addApplicationNote = async (id: string, note: string) =>
  (await axiosInstance.post(`/jobs/applications/${id}/notes`, { note })).data;

// --- Candidates ----------------------------------------------------------------

export interface CandidateSearch {
  q?: string;
  category?: string;
  education?: string;
  minYears?: string;
  language?: string;
  minSpeaking?: string;
  city?: string;
  country?: string;
  availability?: "" | "PERMANENT" | "TEMPORARY";
  employment?: "" | EmploymentStatus;
  /** "" (default): open to offers only; "false": the others; "all": both. */
  active?: "" | "false" | "all";
  /** Round 12, the statistics' links: an application in that stage group. */
  stage?: "" | "evaluation" | "negotiation" | "hired";
  blacklisted?: "" | "true";
  forPosting?: string;
}

export const searchCandidates = async (search: CandidateSearch, paging: PageParams = {}) => {
  const params: Record<string, string | number> = { ...paging } as Record<string, number>;
  for (const [k, v] of Object.entries(search)) if (v !== undefined && v !== "") params[k] = v;
  return (await axiosInstance.get<Paged<CandidateRow>>("/jobs/candidates", { params })).data;
};

export const getCandidate = async (id: string) =>
  one<CandidateProfile>((await axiosInstance.get(`/jobs/candidates/${id}`)).data, "candidate");

export const saveCandidate = async (id: string | undefined, body: CandidateInput) =>
  one<CandidateProfile>(
    (id
      ? await axiosInstance.put(`/jobs/candidates/${id}`, body)
      : await axiosInstance.post("/jobs/candidates", body)
    ).data,
    "candidate"
  );

/** Step-up gated: files removed, open applications withdrawn. */
export const deleteCandidate = async (id: string) => {
  await axiosInstance.delete(`/jobs/candidates/${id}`);
};

export const CANDIDATE_MAX_FILES = 5;
export const CANDIDATE_MAX_FILE_BYTES = 10 * 1024 * 1024;

export const uploadCandidateDocuments = async (
  id: string,
  items: { file: File; kind: CandidateDocumentKind; title: string }[]
) => {
  const fd = new FormData();
  // Aligned by position with the files.
  fd.append("kinds", JSON.stringify(items.map((i) => i.kind)));
  fd.append("titles", JSON.stringify(items.map((i) => i.title)));
  items.forEach((i) => fd.append("files", i.file));
  return (await axiosInstance.post(`/jobs/candidates/${id}/documents`, fd, multipart)).data;
};

export const removeCandidateDocument = async (id: string, docId: string) =>
  (await axiosInstance.delete(`/jobs/candidates/${id}/documents/${docId}`)).data;

/** A private file's link, for 15 minutes; the server records who opened it. */
export const getCandidateDocumentLink = async (id: string, docId: string) =>
  (await axiosInstance.post<{ url: string }>(`/jobs/candidates/${id}/documents/${docId}/link`, {})).data;

export const blacklistCandidate = async (id: string, companyId: string, reason: string) =>
  (await axiosInstance.post(`/jobs/candidates/${id}/blacklist`, { companyId, reason })).data;

export const removeBlacklistEntry = async (id: string, entryId: string) =>
  (await axiosInstance.delete(`/jobs/candidates/${id}/blacklist/${entryId}`)).data;

// --- Statistics and reports ----------------------------------------------------

export const getJobStats = async () => (await axiosInstance.get<JobStats>("/jobs/stats")).data;

export const getCompanyReport = async (partnerId: string, from?: string, to?: string) =>
  (
    await axiosInstance.get<CompanyReport>(`/jobs/reports/company/${partnerId}`, {
      params: { from: from || undefined, to: to || undefined }
    })
  ).data;

export const getPostingReport = async (id: string) =>
  (await axiosInstance.get<PostingReport>(`/jobs/reports/posting/${id}`)).data;
