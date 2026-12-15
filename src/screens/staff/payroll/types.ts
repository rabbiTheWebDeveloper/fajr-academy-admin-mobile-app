import { academyMonthKey, formatMonthKey, shiftMonthKey } from "@/lib/format";
import type { IconName } from "@/ui";

import type { PagedReply, StaffRef } from "@/screens/staff/shared";

export interface Payroll {
  _id: string;
  staff?: StaffRef | null;
  month: string;
  basicSalary: number;
  houseRentAllowance?: number;
  medicalAllowance?: number;
  transportAllowance?: number;
  performanceBonus?: number;
  absentDeduction?: number;
  taxDeduction?: number;
  totalDeductions?: number;
  grossSalary?: number;
  netSalary: number;
  status: string;
}

export interface PayrollReply extends PagedReply {
  payrolls: Payroll[];
  totals?: { totalGross?: number; totalNet?: number; totalBonus?: number; totalDeductions?: number };
}

export const STATUS_STYLE: Record<string, { tone: "success" | "warning" | "info" | "danger"; icon: IconName }> = {
  paid: { tone: "success", icon: "check-circle" },
  pending: { tone: "warning", icon: "clock" },
  processing: { tone: "info", icon: "clock" },
  "on-hold": { tone: "danger", icon: "clock" },
};

export const STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "processing", label: "Processing" },
  { value: "paid", label: "Paid" },
  { value: "on-hold", label: "On Hold" },
];

/** The website's getMonthOptions(): this month and the eleven before it */
export function monthOptions(): { value: string; label: string }[] {
  const now = academyMonthKey();
  return Array.from({ length: 12 }, (_, i) => {
    const key = shiftMonthKey(now, -i);
    return { value: key, label: formatMonthKey(key) };
  });
}

/** The website's formatMonthLabel(): "all" or empty reads "All Months" */
export function monthLabel(month?: string): string {
  if (!month || month === "all") return "All Months";
  return formatMonthKey(month);
}

/**
 * The website's formatCurrency: Intl.NumberFormat("en-US", { style: "currency", currency: "BDT" }),
 * written out so it reads the same on every phone: "BDT 12,500.00".
 */
export function bdt(amount: number | null | undefined): string {
  const n = typeof amount === "number" && Number.isFinite(amount) ? amount : 0;
  const [whole, fraction] = Math.abs(n).toFixed(2).split(".");
  return `${n < 0 ? "-" : ""}BDT ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction}`;
}
