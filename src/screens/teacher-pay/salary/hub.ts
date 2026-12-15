/**
 * Types and pure logic of the Salary Processing hub, ported from src/app/(dashboard)/salary/page.tsx
 * (KNOWN_PROVIDERS, calculateWindowStatus, selectEmployee, handleProviderChange, handleSavePaymentInfo,
 * filteredSalaries) and shaped after GET /api/admin/salary (src/app/api/admin/salary/route.js).
 */
import { academyDateKey, academyInstant, shiftMonthKey } from "@/lib/format";
import type { PaymentInfo } from "@/screens/teacher-pay/lib/types";

/** A teacher or staff member as GET /api/admin/salary lists them */
export interface HubEmployee {
  _id: string;
  fullName: string;
  /** Teacher or staff code ("T-ID" / "S-ID" when missing) */
  employeeId: string;
  email?: string;
  phone?: string;
  type: "teacher" | "staff";
  department: string;
  designation?: string;
  salary: number;
  status?: string;
  avatar?: string | null;
  paymentInfo: PaymentInfo | null;
}

/** One line of the month's salary sheet (a TeacherSalary or StaffPayroll, unified by the server) */
export interface HubSalary {
  _id: string;
  employeeId?: string;
  type: "teacher" | "staff";
  employee: { _id?: string; fullName: string; code: string; department: string; designation?: string; avatar?: string | null };
  month: string;
  baseValue: number;
  bonus: number;
  deduction: number;
  calculatedAmount: number;
  netAmount: number;
  status: string;
  paidAt?: string | null;
  paymentInfo: PaymentInfo | null;
  notes?: string;
}

/** One past month of the chosen employee */
export interface HistoryItem {
  _id: string;
  month: string;
  baseValue: number;
  bonus: number;
  deduction: number;
  calculatedAmount: number;
  netAmount: number;
  status: string;
  paidAt?: string | null;
}

export interface HubSummary {
  totalRecords: number;
  totalGross: number;
  totalBonus: number;
  totalDeductions: number;
  totalNet: number;
  paidCount: number;
  pendingCount: number;
  employeesCount: number;
  teachersCount: number;
  staffCount: number;
}

export interface HubReply {
  success?: boolean;
  /** False for a teacher / staff member: the page then shows only their own records */
  isAdmin?: boolean;
  currentUser?: { _id: string; fullName?: string; [key: string]: unknown } | null;
  employees?: HubEmployee[];
  salaries?: HubSalary[];
  teacherHistory?: HistoryItem[];
  summary?: HubSummary | null;
  message?: string;
}

export interface MutationReply {
  success?: boolean;
  message?: string;
}

export const KNOWN_PROVIDERS = [
  "Islami Bank Bangladesh PLC.",
  "bKash",
  "Nagad",
  "Rocket (DBBL)",
  "Dutch-Bangla Bank PLC.",
  "BRAC Bank PLC.",
  "The City Bank PLC.",
  "Sonali Bank PLC.",
  "Pubali Bank PLC.",
  "Eastern Bank PLC.",
  "United Commercial Bank (UCB)",
  "Al-Arafah Islami Bank PLC.",
  "First Security Islami Bank PLC.",
  "Shahjalal Islami Bank PLC.",
  "Social Islami Bank PLC.",
  "CellFin (IBBL)",
  "Upay",
  "Other",
];

export const ACCOUNT_TYPE_OPTIONS = [
  { value: "Savings", label: "Savings" },
  { value: "Current", label: "Current" },
  { value: "Personal", label: "Personal (Mobile Money)" },
  { value: "Agent", label: "Agent" },
  { value: "Salary", label: "Salary" },
];

export const DEPT_FILTER_OPTIONS = [
  { value: "all", label: "All Departments" },
  { value: "teacher", label: "Teachers Only" },
  { value: "after_sales", label: "After Sales" },
  { value: "staff", label: "Staff Only" },
];

export const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All Status" },
  { value: "paid", label: "Paid Only" },
  { value: "pending", label: "Pending Only" },
];

export interface PaymentForm {
  method: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
  branchName: string;
  routingNumber: string;
  accountType: string;
  customBankName: string;
}

export const EMPTY_PAYMENT_FORM: PaymentForm = {
  method: "Bank_Transfer",
  accountName: "",
  accountNumber: "",
  bankName: "Islami Bank Bangladesh PLC.",
  branchName: "",
  routingNumber: "",
  accountType: "Savings",
  customBankName: "",
};

/** The payment form filled from an employee's saved details (the website's selectEmployee) */
export function paymentFormFor(emp: HubEmployee): PaymentForm {
  const pInfo: PaymentInfo = emp.paymentInfo || {};
  const isMobile = ["bKash", "Nagad", "Rocket", "Upay", "CellFin"].some((m) => pInfo.bankName?.toLowerCase().includes(m.toLowerCase()) || pInfo.method?.toLowerCase().includes(m.toLowerCase()));

  let defaultBank = pInfo.bankName || "Islami Bank Bangladesh PLC.";
  let custom = "";
  if (!KNOWN_PROVIDERS.includes(defaultBank) && defaultBank !== "") {
    custom = defaultBank;
    defaultBank = "Other";
  }

  return {
    method: pInfo.method || (isMobile ? "bKash" : "Bank_Transfer"),
    accountName: pInfo.accountName || emp.fullName || "",
    accountNumber: pInfo.accountNumber || "",
    bankName: defaultBank,
    branchName: pInfo.branchName || "",
    routingNumber: pInfo.routingNumber || "",
    accountType: pInfo.accountType || (isMobile ? "Personal" : "Savings"),
    customBankName: custom,
  };
}

/** Choosing a provider also sets the method and account type (the website's handleProviderChange) */
export function withProvider(prev: PaymentForm, newProvider: string): PaymentForm {
  let newMethod = prev.method;
  let newAccountType = prev.accountType;

  if (newProvider === "bKash" || newProvider === "Nagad" || newProvider === "Rocket (DBBL)" || newProvider === "Upay") {
    newMethod = newProvider.split(" ")[0];
    newAccountType = "Personal";
  } else if (newProvider !== "Other") {
    newMethod = "Bank_Transfer";
    newAccountType = "Savings";
  }
  return { ...prev, bankName: newProvider, method: newMethod, accountType: newAccountType };
}

/** The body of POST /api/admin/salary { action: "save_payment" } */
export function savePaymentPayload(form: PaymentForm, employeeId: string | undefined) {
  const finalBankName = form.bankName === "Other" ? form.customBankName.trim() || "Other Bank" : form.bankName || "Islami Bank Bangladesh PLC.";
  return {
    action: "save_payment",
    employeeId,
    method: form.method,
    accountName: form.accountName,
    accountNumber: form.accountNumber,
    bankName: finalBankName,
    branchName: form.branchName,
    routingNumber: form.routingNumber,
    accountType: form.accountType || "Savings",
  };
}

/** Search (name, code, department), status and department filters of the salary sheet */
export function filterSalaries(salaries: HubSalary[], searchQuery: string, statusFilter: string, deptFilter: string): HubSalary[] {
  return salaries.filter((s) => {
    const name = s.employee?.fullName?.toLowerCase() || "";
    const code = s.employee?.code?.toLowerCase() || "";
    const dept = s.employee?.department?.toLowerCase() || "";
    const matchSearch = !searchQuery || name.includes(searchQuery.toLowerCase()) || code.includes(searchQuery.toLowerCase()) || dept.includes(searchQuery.toLowerCase());

    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    const matchDept =
      deptFilter === "all" || (deptFilter === "teacher" && s.type === "teacher") || (deptFilter === "after_sales" && dept.includes("after sales")) || (deptFilter === "staff" && s.type === "staff");

    return matchSearch && matchStatus && matchDept;
  });
}

export interface WindowInfo {
  isOpen: boolean;
  targetDate: Date;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * The monthly payment-details window: open from the 15th 00:00 to the 28th 23:59:59, counted down to its close
 * (or to the next opening). The website uses the browser's clock; the app uses the academy's (Bangladesh) clock,
 * which is the same for staff in the office and stays right on a phone set to another time zone.
 */
export function paymentWindowStatus(now: Date = new Date()): WindowInfo {
  const monthKey = academyDateKey(now).slice(0, 7);
  const openDate = academyInstant(`${monthKey}-15`, "00:00");
  const closeDate = new Date(academyInstant(`${monthKey}-28`, "23:59").getTime() + 59_999);

  let isOpen = false;
  let targetDate: Date;

  if (now >= openDate && now <= closeDate) {
    isOpen = true;
    targetDate = closeDate;
  } else if (now < openDate) {
    targetDate = openDate;
  } else {
    targetDate = academyInstant(`${shiftMonthKey(monthKey, 1)}-15`, "00:00");
  }

  const diffMs = Math.max(0, targetDate.getTime() - now.getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  return {
    isOpen,
    targetDate,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}
