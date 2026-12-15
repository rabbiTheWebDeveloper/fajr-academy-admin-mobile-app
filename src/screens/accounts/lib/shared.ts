// Mirrors the website's src/lib/accounts/shared.ts: constants, API shapes and pure helpers for the Accounts
// cash book. Kept in step with that file by hand.
//
// The one difference: the website formats dates and money with Intl (en-GB / en-IN). On a phone the result of
// Intl depends on the device's own language data (compact "1.2L" is missing on older Android), so the same
// strings are built by hand here.
import { hasModuleAction, type CrudAction } from "@/lib/permissions";

export type Direction = "in" | "out";
/** manual = entered in the cash book; sale / refund = read live from Finance payments. */
export type EntryKind = "manual" | "sale" | "refund";

export const PAYMENT_METHODS = [
  { id: "cash", label: "Cash" },
  { id: "bkash", label: "bKash" },
  { id: "nagad", label: "Nagad" },
  { id: "rocket", label: "Rocket" },
  { id: "bank-transfer", label: "Bank transfer" },
  { id: "card", label: "Card" },
  { id: "cheque", label: "Cheque" },
  { id: "other", label: "Other" },
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]["id"];

/** Labels for cash book methods and for the Finance module's Payment.paymentMethod values. */
export const METHOD_LABELS: Record<string, string> = {
  ...Object.fromEntries(PAYMENT_METHODS.map((m) => [m.id, m.label])),
  "credit-card": "Card",
  "mobile-banking": "Mobile banking",
  paypal: "PayPal",
};

/** Categories that Finance payments are filed under. They can be renamed but not deleted. */
export const SYSTEM_CATEGORY_KEYS = {
  tuition: "sales-tuition",
  admission: "sales-admission",
  refunds: "sales-refunds",
} as const;

export const PAYMENT_TYPE_LABELS: Record<string, string> = {
  "admission-fee": "Admission fee",
  "monthly-fee": "Monthly fee",
  installment: "Installment",
  refund: "Refund",
};

// ── API shapes ──

export interface CategoryView {
  _id: string;
  name: string;
  direction: Direction;
  description: string;
  linkedToSales: boolean;
  entryCount: number;
}

export interface LedgerRow {
  id: string; // unique per row: a refunded payment appears twice (sale and refund)
  entryId: string;
  kind: EntryKind;
  direction: Direction;
  date: string; // "YYYY-MM-DD"
  amount: number;
  balance: number; // cash book balance right after this row
  categoryId: string | null;
  categoryName: string;
  description: string;
  party: string; // received from / paid to, or the student for Finance payments
  partyCode: string; // student ID
  soldBy: string; // sales person who admitted the student
  reference: string;
  method: string;
  methodLabel: string;
  notes: string;
  createdBy: string;
}

export interface LedgerData {
  rows: LedgerRow[];
  totals: { cashIn: number; cashOut: number; count: number };
  period: Period;
  startDay: string;
}

export interface CategoryTotal {
  categoryId: string | null;
  name: string;
  amount: number;
  count: number;
}

export interface SummaryData {
  period: Period;
  cashIn: { amount: number; count: number };
  cashOut: { amount: number; count: number };
  /** The balance at the end of the period: everything the books recorded up to its last day */
  balance: number;
  byCategory: { in: CategoryTotal[]; out: CategoryTotal[] };
  settings: SettingsView;
}

export interface SettingsView {
  startDay: string;
  confirmed: boolean;
}

/** One calendar month of the cash book, as stored in the monthly table */
export interface MonthlyRow {
  month: string; // "YYYY-MM"
  cashIn: number;
  cashOut: number;
  balance: number; // at the end of the month
  entries: number;
}

export interface MonthlyData {
  startDay: string;
  rows: MonthlyRow[]; // newest month first
}

export type Granularity = "day" | "week" | "month";

/** From the website's components/dashboard/accounts/Filters.tsx */
export const GROUP_LABELS: Record<Granularity, string> = { day: "Day", week: "Week", month: "Month" };

export interface FlowTotals {
  cashIn: number;
  cashOut: number;
  net: number;
  inCount: number;
  outCount: number;
}

export interface SeriesPoint {
  key: string; // first day of the bucket, "YYYY-MM-DD"
  cashIn: number;
  cashOut: number;
  net: number;
  balance: number | null; // null for buckets that end before the books start
}

export interface AnalyticsData {
  period: Period;
  group: Granularity;
  groups: Granularity[]; // groupings allowed for this period
  totals: FlowTotals;
  previous: (FlowTotals & { period: Period }) | null; // same length, just before; null if before the books start
  balance: number; // at the end of the period
  startDay: string;
  series: SeriesPoint[];
  byCategory: { in: CategoryTotal[]; out: CategoryTotal[] };
  sellers: SellerTotal[];
}

export interface SellerTotal {
  name: string;
  amount: number;
  count: number; // payments
  students: number;
}

// ── Permissions (module ids from src/lib/permissions.ts) ──

export const ACCOUNTS_AREAS = {
  dashboard: "accounts-dashboard",
  cashbook: "accounts-cashbook",
  reports: "accounts-reports",
  categories: "accounts-categories",
  settings: "accounts-settings",
} as const;

export type AccountsArea = keyof typeof ACCOUNTS_AREAS;

/** True if the permissions allow `action` in any of the areas ("any" = any Accounts area). */
export function canAccounts(permissions: string[] | null | undefined, areas: AccountsArea[] | "any", action: CrudAction = "read"): boolean {
  const list = areas === "any" ? (Object.keys(ACCOUNTS_AREAS) as AccountsArea[]) : areas;
  return list.some((area) => hasModuleAction(permissions, ACCOUNTS_AREAS[area], action));
}

// ── PIN lock ──

/** Request header that carries the unlock token issued after the PIN is entered. */
export const UNLOCK_HEADER = "x-accounts-unlock";

/** How long an unlock lasts. 0 = only for the Accounts page it was entered on. */
export const RELOCK_OPTIONS = [
  { minutes: 0, label: "Every time an Accounts page is opened" },
  { minutes: 5, label: "After 5 minutes" },
  { minutes: 15, label: "After 15 minutes" },
  { minutes: 30, label: "After 30 minutes" },
  { minutes: 60, label: "After 1 hour" },
] as const;

export const PIN_PATTERN = /^\d{4,8}$/;

/** Why a PIN is not acceptable, or null if it is fine. */
export function pinProblem(pin: string): string | null {
  if (!PIN_PATTERN.test(pin)) return "Use 4 to 8 digits.";
  if (/^(\d)\1+$/.test(pin)) return "Don't repeat the same digit.";
  if ("01234567890123456789".includes(pin) || "98765432109876543210".includes(pin)) return "Don't use a run like 1234.";
  return null;
}

export interface LockStatus {
  enabled: boolean;
  relockMinutes: number;
  unlocked: boolean;
  canManage: boolean; // super admins can set, change and turn off the PIN
  lockedUntil: string | null; // after too many wrong tries
}

export interface UnlockResult {
  token: string | null;
  expiresAt: string | null;
  relockMinutes: number;
  enabled: boolean;
}

// ── Reports ──

export type ReportType = "statement" | "cashflow" | "sales";

interface ReportBase {
  generatedAt: string; // ISO time the server built the report
}

export interface StatementLine extends CategoryTotal {
  previous: number | null; // same category in the previous period; null when there is no comparison
}

export interface StatementReport extends ReportBase {
  type: "statement";
  period: Period;
  previous: Period | null;
  startDay: string;
  balance: number; // at the end of the period
  income: StatementLine[];
  expense: StatementLine[];
  totals: { cashIn: number; cashOut: number; net: number; prevCashIn: number | null; prevCashOut: number | null; prevNet: number | null };
}

export interface CashflowRow {
  key: string;
  cashIn: number;
  cashOut: number;
  net: number;
  balance: number; // at the end of the row's period
  count: number;
}

export interface CashflowReport extends ReportBase {
  type: "cashflow";
  period: Period;
  group: Granularity;
  groups: Granularity[];
  startDay: string;
  rows: CashflowRow[];
  totals: Omit<CashflowRow, "key">;
}

export interface NamedTotal {
  label: string;
  amount: number;
  count: number;
}

export interface SalesReport extends ReportBase {
  type: "sales";
  period: Period;
  totals: { sales: number; payments: number; students: number; refunds: number; refundCount: number; net: number };
  bySeller: SellerTotal[];
  byType: NamedTotal[];
  byMethod: NamedTotal[];
}

export type ReportData = StatementReport | CashflowReport | SalesReport;

// ── Bangladesh calendar days ("YYYY-MM-DD"). Bangladesh is UTC+6 all year. ──

export const BD_OFFSET_MS = 6 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const pad = (n: number) => String(n).padStart(2, "0");

/** The Bangladesh calendar day an instant falls on. */
export function dayOfInstant(instant: Date | string | number = new Date()): string {
  return new Date(new Date(instant).getTime() + BD_OFFSET_MS).toISOString().slice(0, 10);
}

export const todayBD = () => dayOfInstant(new Date());

/** The instant a Bangladesh calendar day starts, or null if the string is not a real date. */
export function bdDayStart(day: string): Date | null {
  const m = DAY_RE.exec(day);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const utc = new Date(Date.UTC(y, mo, d));
  if (utc.getUTCFullYear() !== y || utc.getUTCMonth() !== mo || utc.getUTCDate() !== d) return null;
  return new Date(utc.getTime() - BD_OFFSET_MS);
}

export function isDay(value: unknown): value is string {
  return typeof value === "string" && bdDayStart(value) !== null;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function startOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

export function endOfMonth(day: string): string {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

// ── Periods ──

/** Inclusive range of Bangladesh calendar days. */
export interface Period {
  from: string;
  to: string;
}

export const PERIOD_PRESETS: { id: string; label: string; range: (today: string) => Period }[] = [
  { id: "this-month", label: "This month", range: (t) => ({ from: startOfMonth(t), to: endOfMonth(t) }) },
  {
    id: "last-month",
    label: "Last month",
    range: (t) => {
      const lastDay = addDays(startOfMonth(t), -1);
      return { from: startOfMonth(lastDay), to: lastDay };
    },
  },
  { id: "last-7", label: "Last 7 days", range: (t) => ({ from: addDays(t, -6), to: t }) },
  { id: "last-30", label: "Last 30 days", range: (t) => ({ from: addDays(t, -29), to: t }) },
  { id: "this-year", label: "This year", range: (t) => ({ from: `${t.slice(0, 4)}-01-01`, to: `${t.slice(0, 4)}-12-31` }) },
  {
    id: "last-year",
    label: "Last year",
    range: (t) => {
      const y = Number(t.slice(0, 4)) - 1;
      return { from: `${y}-01-01`, to: `${y}-12-31` };
    },
  },
];

export const currentMonth = (): Period => PERIOD_PRESETS[0].range(todayBD());

export function periodDays({ from, to }: Period): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
}

/**
 * What a period is compared with: the same number of whole months before it when it is whole
 * months (October → September, this year → last year), otherwise the same number of days before.
 */
export function previousPeriod(p: Period): Period {
  if (p.from === startOfMonth(p.from) && p.to === endOfMonth(p.to)) {
    const [fy, fm] = p.from.split("-").map(Number);
    const [ty, tm] = p.to.split("-").map(Number);
    const months = (ty - fy) * 12 + (tm - fm) + 1;
    return { from: new Date(Date.UTC(fy, fm - 1 - months, 1)).toISOString().slice(0, 10), to: addDays(p.from, -1) };
  }
  const days = periodDays(p);
  return { from: addDays(p.from, -days), to: addDays(p.from, -1) };
}

// ── Chart buckets. Weeks start on Saturday, the first day of the Bangladeshi work week. ──

/** Groupings that keep a chart readable for this period (at most ~92 days or ~104 weeks of bars). */
export function allowedGroups(period: Period): Granularity[] {
  const days = periodDays(period);
  return days <= 92 ? ["day", "week", "month"] : days <= 730 ? ["week", "month"] : ["month"];
}

export function autoGroup(period: Period): Granularity {
  const days = periodDays(period);
  return days <= 45 ? "day" : days <= 200 ? "week" : "month";
}

export function bucketStart(day: string, group: Granularity): string {
  if (group === "day") return day;
  if (group === "month") return startOfMonth(day);
  const dow = new Date(`${day}T00:00:00Z`).getUTCDay(); // 0 Sunday … 6 Saturday
  return addDays(day, -((dow + 1) % 7));
}

export function nextBucket(key: string, group: Granularity): string {
  if (group === "day") return addDays(key, 1);
  if (group === "week") return addDays(key, 7);
  return addDays(endOfMonth(key), 1);
}

/** Every bucket start that overlaps the period, in order. */
export function bucketKeys(period: Period, group: Granularity): string[] {
  const keys: string[] = [];
  for (let key = bucketStart(period.from, group); key <= period.to; key = nextBucket(key, group)) keys.push(key);
  return keys;
}

/** Axis label ("1 Oct", "Oct 26") or, with long, a tooltip label ("Week of 4 Oct 2026"). */
export function bucketLabel(key: string, group: Granularity, long = false): string {
  if (group === "month") return long ? formatMonthLong(key) : formatMonthShort(key);
  if (!long) return formatDayShort(key).replace(/^0/, "");
  return group === "week" ? `Week of ${formatDay(key)}` : formatDay(key);
}

// ── Formatting ──

/** 245000 -> "2,45,000" (lakh grouping, as used in Bangladesh) */
function groupIndian(whole: string): string {
  if (whole.length <= 3) return whole;
  return `${whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${whole.slice(-3)}`;
}

/** The number without its sign, lakh-grouped, with a fixed number of decimals: 245000 -> "2,45,000.00" */
export function formatIndian(value: number, decimals = 2): string {
  const [whole, fraction] = Math.abs(value).toFixed(decimals).split(".");
  return `${groupIndian(whole)}${fraction ? `.${fraction}` : ""}`;
}

/** ৳2,45,000.00 (lakh grouping, as used in Bangladesh). */
export function formatBDT(amount: number): string {
  return `${amount < 0 ? "−" : ""}৳${formatIndian(amount)}`;
}

const COMPACT_UNITS: [number, string][] = [
  [1e7, "Cr"],
  [1e5, "L"],
  [1e3, "K"],
];

/** ৳1.2L, ৳45K, ৳3Cr — for axis ticks and bar labels. */
export function formatBDTCompact(amount: number): string {
  const abs = Math.abs(amount);
  const unit = COMPACT_UNITS.find(([size]) => abs >= size);
  const scaled = Math.round((unit ? abs / unit[0] : abs) * 10) / 10;
  return `${amount < 0 ? "−" : ""}৳${scaled}${unit ? unit[1] : ""}`;
}

export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const partsOf = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return { y, m, d };
};

/** "01 Oct" */
export const formatDayShort = (day: string) => {
  const { m, d } = partsOf(day);
  return `${pad(d)} ${MONTHS_SHORT[m - 1]}`;
};

/** "1 Oct 2026" */
export const formatDay = (day: string) => {
  const { y, m, d } = partsOf(day);
  return `${d} ${MONTHS_SHORT[m - 1]} ${y}`;
};

/** "October 2026" */
const formatMonthLong = (day: string) => {
  const { y, m } = partsOf(day);
  return `${MONTHS_LONG[m - 1]} ${y}`;
};

/** "Oct 26" */
const formatMonthShort = (day: string) => {
  const { y, m } = partsOf(day);
  return `${MONTHS_SHORT[m - 1]} ${pad(y % 100)}`;
};

/** "13 Nov 2026, 14:35": an instant on the Bangladesh clock */
export function formatInstantBD(instant: Date | string | number): string {
  const clock = new Date(new Date(instant).getTime() + BD_OFFSET_MS);
  if (Number.isNaN(clock.getTime())) return "";
  return `${formatDay(clock.toISOString().slice(0, 10))}, ${pad(clock.getUTCHours())}:${pad(clock.getUTCMinutes())}`;
}

/** "October 2026" for a whole month, otherwise "1 Oct – 19 Oct 2026". */
export function formatPeriod({ from, to }: Period): string {
  if (from === startOfMonth(from) && to === endOfMonth(from)) return formatMonthLong(from);
  if (from === to) return formatDay(from);
  if (from.slice(0, 4) === to.slice(0, 4)) return `${formatDayShort(from).replace(/^0/, "")} – ${formatDay(to)}`;
  return `${formatDay(from)} – ${formatDay(to)}`;
}
