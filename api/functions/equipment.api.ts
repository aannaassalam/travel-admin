import axiosInstance from "@/api/axiosInstance";
import type { Localized, Money, OrderDetail, Paged, StatusAction } from "@/api/functions/admin.api";
import { AxiosError } from "axios";

/**
 * Equipment (round 13): categories, the equipment with its stock counters,
 * and on a booking the contract, the invoices and the customers' reports.
 * Mirrors the "Admin API" of ~/.claude/plans/round13/EQUIPMENT.md.
 * Categories and equipment are inventory:*; the rest is orders:*, the
 * contract templates settings:*.
 */

export type EquipmentMode = "RENTAL" | "SALE";
export const EQUIPMENT_MODES: EquipmentMode[] = ["RENTAL", "SALE"];

/** The rental blocks, shortest first: 1 h, 24 h, 168 h, 720 h. Field prefix of each rate. */
export const RATE_UNITS = ["hour", "day", "week", "month"] as const;
export type RateUnit = (typeof RATE_UNITS)[number];

export interface EquipmentCategory {
  id: string;
  name: Localized;
  slug?: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
  /** Equipment filed under it, any status. */
  equipmentCount?: number;
}

export interface EquipmentSpec {
  label: string;
  value: string;
}

/** Owner = a supplier (agency = supplier): office only. */
export type Ref = string | { id: string; name?: Localized | string; phone?: string };

export interface Equipment {
  id: string;
  name: Localized;
  description?: Localized;
  slug?: string;
  category: Ref;
  mode: EquipmentMode;
  images: string[];
  videoUrl?: string;
  specs?: EquipmentSpec[];
  hourSellPrice?: Money;
  hourCostPrice?: Money;
  hourPromoCompareAtPrice?: Money;
  daySellPrice?: Money;
  dayCostPrice?: Money;
  dayPromoCompareAtPrice?: Money;
  weekSellPrice?: Money;
  weekCostPrice?: Money;
  weekPromoCompareAtPrice?: Money;
  monthSellPrice?: Money;
  monthCostPrice?: Money;
  monthPromoCompareAtPrice?: Money;
  promoEndsAt?: string | null;
  deposit?: Money;
  salePrice?: Money;
  saleCostPrice?: Money;
  salePromoCompareAtPrice?: Money;
  installationFee?: Money;
  installationNotes?: Localized;
  processingFee?: Money;
  totalUnits: number;
  bookedUnits: number;
  rentedUnits: number;
  maintenanceUnits: number;
  soldUnits: number;
  /** Computed by the server; worked out here when absent. */
  available?: number;
  /** The counters as the server nests them; flattened onto the record by the calls below. */
  stock?: Partial<Pick<Equipment, "totalUnits" | "bookedUnits" | "rentedUnits" | "maintenanceUnits" | "soldUnits" | "available">>;
  owner?: Ref | null;
  city: string;
  pickupAddress?: string;
  geo?: { lat: number; lng: number } | null;
  status: string;
  publishBlockers?: string[];
  version?: number;
  updatedAt?: string;
}

/** total − booked − rented − maintenance − sold, never below 0. */
export const availableOf = (e: Partial<Equipment>) =>
  e.available ??
  Math.max(
    0,
    (e.totalUnits ?? 0) -
      (e.bookedUnits ?? 0) -
      (e.rentedUnits ?? 0) -
      (e.maintenanceUnits ?? 0) -
      (e.soldUnits ?? 0)
  );

export const STOCK_ACTIONS = ["TO_MAINTENANCE", "FROM_MAINTENANCE", "ADD_UNITS", "REMOVE_UNITS"] as const;
export type StockAction = (typeof STOCK_ACTIONS)[number];

export interface StockMove {
  id?: string;
  at: string;
  kind: string;
  count: number;
  order?: string | { id: string; reference?: string } | null;
  note?: string;
  actor?: string | { name?: string; email?: string };
}

/** The server nests the counters under `stock`: read them at the top, as the screens do. */
const flat = (e: Equipment): Equipment => (e?.stock ? { ...e, ...e.stock } : e);

/** `{ item }`, `{ <key> }` or the record itself: the record. */
const one = <T>(data: unknown, key: string): T => {
  const d = data as Record<string, unknown>;
  return (d?.[key] ?? d?.item ?? d) as T;
};

/** `{ items }` or a bare array: the array. */
const many = <T>(data: unknown, key: string): T[] => {
  const d = data as Record<string, unknown> | T[];
  if (Array.isArray(d)) return d;
  return ((d?.[key] ?? d?.items ?? []) as T[]) || [];
};

/** Blank filters left out, so the URL says only what was chosen. */
const query = (params: object) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== ""));

/** A 404 read as "there is none yet". */
const orNull = async <T>(fn: () => Promise<T>): Promise<T | null> => {
  try {
    return await fn();
  } catch (e) {
    if ((e as AxiosError).response?.status === 404) return null;
    throw e;
  }
};

// --- Categories ---------------------------------------------------------------

// ponytail: one call of the server's largest page (100) holds the whole list; page it past that.
export const listEquipmentCategories = async () =>
  many<EquipmentCategory>(
    (await axiosInstance.get("/equipment/categories", { params: { limit: 100 } })).data,
    "categories"
  );

export const saveEquipmentCategory = async (id: string | undefined, body: Record<string, unknown>) =>
  (id
    ? await axiosInstance.patch(`/equipment/categories/${id}`, body)
    : await axiosInstance.post("/equipment/categories", body)
  ).data;

/** Refused (409) while equipment uses it; the server's message says so. Step-up: DeleteButton. */
export const deleteEquipmentCategory = async (id: string) => {
  await axiosInstance.delete(`/equipment/categories/${id}`, { timeout: 30_000 });
};

// --- Equipment ------------------------------------------------------------------

export interface EquipmentListParams {
  q?: string;
  category?: string;
  mode?: string;
  city?: string;
  status?: string;
  page?: number;
  limit?: number;
}

export const listEquipment = async (params: EquipmentListParams = {}) => {
  const d = (await axiosInstance.get<Paged<Equipment>>("/equipment", { params: query(params) })).data;
  return { ...d, items: (d.items ?? []).map(flat) };
};

export const getEquipment = async (id: string) =>
  flat(one<Equipment>((await axiosInstance.get(`/equipment/${id}`)).data, "equipment"));

export const saveEquipment = async (id: string | undefined, body: Record<string, unknown>) =>
  one<Equipment>(
    (id
      ? await axiosInstance.patch(`/equipment/${id}`, body)
      : await axiosInstance.post("/equipment", body)
    ).data,
    "equipment"
  );

/** For good, with its stock moves; the server refuses it while a booking holds units. Step-up: DeleteButton. */
export const deleteEquipment = async (id: string) => {
  await axiosInstance.delete(`/equipment/${id}`, { timeout: 30_000 });
};

export const setEquipmentStatus = async (id: string, action: StatusAction) =>
  (await axiosInstance.post(`/equipment/${id}/${action}`, {})).data;

export const equipmentStock = async (
  id: string,
  body: { action: StockAction; count: number; note: string }
) => (await axiosInstance.post(`/equipment/${id}/stock`, body)).data;

export const listStockMoves = async (id: string) =>
  many<StockMove>((await axiosInstance.get(`/equipment/${id}/moves`)).data, "moves");

// --- On a booking -----------------------------------------------------------------

/** What an equipment order carries besides any order's: the SALE's installation. */
export interface Installation {
  address: string;
  city?: string;
  /** YYYY-MM-DD */
  preferredDate?: string;
  notes?: string;
}
export type EquipmentOrder = Omit<OrderDetail, "items"> & {
  installation?: Installation;
  /** RENTAL or SALE, and where its units stand (BOOKED, RENTED, RETURNED, SOLD, RELEASED). */
  equipment?: { mode: EquipmentMode; stock?: string };
  items: (OrderDetail["items"][number] & { listingId?: string })[];
};

/** RENTAL, after payment: back in stock (some to maintenance); the order completes. */
export const confirmEquipmentReturn = async (
  orderId: string,
  body: { returned: number; toMaintenance: number; note: string }
) => (await axiosInstance.post(`/orders/${orderId}/equipment/return`, body)).data;

/** SALE, after payment: installed and sold; the order completes. */
export const confirmEquipmentInstalled = async (orderId: string, note: string) =>
  (await axiosInstance.post(`/orders/${orderId}/equipment/installed`, { note })).data;

// --- Contracts ----------------------------------------------------------------------

export const CONTRACT_KINDS = ["EQUIPMENT_RENTAL", "EQUIPMENT_SALE", "CAR_RENTAL"] as const;
export type ContractKind = (typeof CONTRACT_KINDS)[number];
export type ContractStatus = "AWAITING_SIGNATURES" | "CLIENT_SIGNED" | "AGENCY_SIGNED" | "SIGNED" | "VOID";

export interface Signature {
  name: string;
  /** SVG path `d` in a 600×200 box. */
  signature: string;
  signedAt: string;
  via?: "CUSTOMER" | "OFFICE";
  adminEmail?: string;
}

/** Who issues a contract or an invoice: the company, its primary office, and Settings' legal lines (blank when not set). */
export interface Issuer {
  name: string;
  address: string;
  phone: string;
  email: string;
  legal: string[];
}

export interface Contract {
  id: string;
  kind: ContractKind;
  number: string;
  language: string;
  /** The rendered text, frozen when generated. */
  body: string;
  templateVersion?: number;
  status: ContractStatus;
  client?: Signature;
  agency?: Signature;
  voidReason?: string;
  /** A signed contract whose booking was cancelled afterwards keeps this mark. */
  orderCancelledAt?: string;
  createdAt?: string;
  issuer?: Issuer;
}

/** null until one is generated (automatic once the booking is paid). */
export const getContract = (orderId: string) =>
  orNull(async () => {
    const d = (await axiosInstance.get(`/orders/${orderId}/contract`)).data;
    return (d?.contract ?? null) as Contract | null;
  });

/** Also regenerates (voiding the previous one) while nobody has signed. */
export const generateContract = async (orderId: string) =>
  (await axiosInstance.post(`/orders/${orderId}/contract/generate`, {})).data;

/** CLIENT = the client signing on the office's screen (recorded `via: OFFICE`). */
export const signContract = async (
  orderId: string,
  body: { as: "AGENCY" | "CLIENT"; name: string; signature: string }
) => (await axiosInstance.post(`/orders/${orderId}/contract/sign`, body)).data;

export interface ContractTemplate {
  kind: ContractKind;
  body: { fr?: string; en?: string };
  /** The text in code, never saved here yet (version 0). */
  isDefault?: boolean;
  version: number;
  updatedAt?: string;
}

/** Fallback when the server does not send its list. */
export const CONTRACT_PLACEHOLDERS = [
  "agency_name",
  "agency_address",
  "contract_number",
  "date",
  "client_name",
  "client_phone",
  "item",
  "quantity",
  "start",
  "end",
  "duration",
  "total",
  "deposit",
  "collection_address",
  "installation_address",
  "order_reference",
  "vehicle"
];

export const listContractTemplates = async () => {
  const d = (await axiosInstance.get("/contract-templates")).data;
  return {
    templates: many<ContractTemplate>(d, "templates"),
    placeholders: (Array.isArray(d?.placeholders) ? d.placeholders : CONTRACT_PLACEHOLDERS) as string[]
  };
};

/** Saves both languages; the server raises the version by 1. */
export const saveContractTemplate = async (kind: ContractKind, body: { fr: string; en: string }) =>
  (await axiosInstance.put(`/contract-templates/${kind}`, { body })).data;

// --- Invoices ------------------------------------------------------------------------

export interface InvoiceLine {
  label: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface Invoice {
  id: string;
  number: string;
  order: string | { id: string; reference?: string };
  orderReference?: string;
  /** As printed: who issues it and who it is for, kept with the invoice. */
  agency?: { name?: string; address?: string };
  client?: { name?: string; phone?: string };
  period?: { from: string; to: string };
  lines: InvoiceLine[];
  processingFee?: number;
  total: number;
  currency: string;
  issuedAt: string;
  issuedBy?: string | { name?: string; email?: string };
  status: "ISSUED" | "VOID";
  voidReason?: string;
  issuer?: Issuer;
  /** In the list of all invoices: what the booking rents. */
  vertical?: "EQUIPMENT" | "CAR";
}

/** A RENTAL: the period, inside the rental. A SALE: no period (the order's lines). */
export const createInvoice = async (orderId: string, period?: { from: string; to: string }) =>
  (await axiosInstance.post(`/orders/${orderId}/invoices`, period ?? {})).data;

export const listOrderInvoices = async (orderId: string) =>
  many<Invoice>((await axiosInstance.get(`/orders/${orderId}/invoices`)).data, "invoices");

/** Every invoice, newest first; `q`: its number, the booking reference or the client's name. */
export const listInvoices = async (
  params: { q?: string; status?: string; page?: number; limit?: number } = {}
) =>
  (
    await axiosInstance.get<Pick<Paged<Invoice>, "items" | "total" | "page" | "pages">>("/invoices", {
      params: query(params)
    })
  ).data;

export const getInvoice = async (id: string) =>
  one<Invoice>((await axiosInstance.get(`/invoices/${id}`)).data, "invoice");

export const voidInvoice = async (id: string, reason: string) =>
  (await axiosInstance.post(`/invoices/${id}/void`, { reason })).data;

// --- Issues (anomalies reported by customers) ---------------------------------------

export const ISSUE_STATUSES = ["OPEN", "IN_PROGRESS", "RESOLVED", "REJECTED"] as const;
export type IssueStatus = (typeof ISSUE_STATUSES)[number];
export const RESOLUTION_KINDS = ["REPLACED", "REPAIRED", "NO_ACTION"] as const;
export type ResolutionKind = (typeof RESOLUTION_KINDS)[number];

export interface IssuePhoto {
  fileName: string;
  mimeType?: string;
  size?: number;
  /** A short-lived link, signed by the server with the list (never a storage key). */
  url?: string;
}

export interface EquipmentIssue {
  id: string;
  order: string | { id: string; reference?: string };
  equipment: Ref;
  customer?: string | { id: string; name?: string; phone?: string };
  description: string;
  photos: IssuePhoto[];
  replacementRequested: boolean;
  status: IssueStatus;
  resolution?: { kind: ResolutionKind; note?: string; at?: string; by?: string };
  timeline?: { at: string; event?: string; note?: string; actor?: string | { name?: string; email?: string } }[];
  createdAt: string;
}

/** `order` narrows the queue to one booking's. */
export const listIssues = async (
  params: { status?: string; q?: string; order?: string; page?: number; limit?: number } = {}
) => {
  const d = (await axiosInstance.get("/equipment/issues", { params: query(params) })).data;
  const items = many<EquipmentIssue>(d, "issues");
  return { items, total: typeof d?.total === "number" ? (d.total as number) : items.length };
};

export type IssueAction =
  | { action: "start" }
  | { action: "replace"; count: number; note: string }
  | { action: "resolve"; kind: ResolutionKind; note: string }
  | { action: "reject"; note: string };

export const issueAction = async (id: string, { action, ...body }: IssueAction) =>
  (await axiosInstance.post(`/equipment/issues/${id}/${action}`, body)).data;

// --- Usage report --------------------------------------------------------------------

export interface ReportRow {
  id?: string;
  name: Localized | string;
  category?: { id: string; name: Localized | string } | null;
  mode: EquipmentMode;
  totalUnits: number;
  available: number;
  rentals: number;
  unitHoursRented: number;
  /** unitHoursRented ÷ (totalUnits × hours of the period): 0..1. */
  utilization: number;
  /** Whole francs. */
  revenue: number;
  maintenanceUnits: number;
  issues: number;
  soldUnits: number;
}

export interface EquipmentReport {
  period?: { from: string; to: string; hours?: number };
  rows: ReportRow[];
  totals?: Partial<ReportRow>;
}

export const getEquipmentReport = async (params: {
  from: string;
  to: string;
  category?: string;
  equipment?: string;
}) => {
  const d = (await axiosInstance.get("/equipment/report", { params: query(params) })).data;
  return { ...d, rows: many<ReportRow>(d, "rows") } as EquipmentReport;
};
