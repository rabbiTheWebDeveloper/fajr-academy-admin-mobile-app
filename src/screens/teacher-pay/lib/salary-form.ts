/**
 * The "Generate / Edit Salary Record" form, shared by the Teacher Salaries and Salary Reports screens.
 * Mirrors the form logic of the website pages
 *   src/app/(dashboard)/teachers/salary/page.tsx
 *   src/app/(dashboard)/teachers/salary/reports/page.tsx
 * (recalculateAmount and handleFormChange are copied from there unchanged).
 */
import { academyMonthKey, formatMonthKey, shiftMonthKey } from "@/lib/format";
import type { SalaryReportRow, TeacherSalaryRecord } from "@/screens/teacher-pay/lib/types";

/** Every field is text, exactly as the website keeps (and posts) them */
export interface SalaryForm {
  teacherId: string;
  /** "YYYY-MM" */
  month: string;
  salaryType: string;
  baseValue: string;
  totalStudents: string;
  totalStudentFees: string;
  bonus: string;
  deduction: string;
  calculatedAmount: string;
  status: string;
  notes: string;
}

export const SALARY_TYPE_OPTIONS = [
  { value: "monthly", label: "Fixed Monthly" },
  { value: "per-student-percentage", label: "Student Percentage" },
];

/** The month before the current one in the academy, "YYYY-MM": salaries are paid for the month just ended */
export function previousMonthKey(): string {
  return shiftMonthKey(academyMonthKey(), -1);
}

/** "2026-10" -> "October 2026"; "all" -> "All Months" */
export function monthLabel(month: string): string {
  if (!month || month === "all") return "All Months";
  return formatMonthKey(month);
}

// Helper to sync calculated amount when baseValue / type changes
export const recalculateAmount = (type: string, base: string, students: string, fees: string, bonus: string, deduction: string) => {
  const baseNum = Number(base) || 0;
  const feesNum = Number(fees) || 0;
  const bonusNum = Number(bonus) || 0;
  const deductionNum = Number(deduction) || 0;

  let baseSalary = 0;
  if (type === "monthly") {
    baseSalary = baseNum;
  } else {
    baseSalary = Math.round(feesNum * (baseNum / 100));
  }

  return Math.max(0, baseSalary + bonusNum - deductionNum).toString();
};

/** One field edit. The payout is recalculated when a field it depends on changes; typing in the payout itself overrides it. */
export function applyFormChange(prev: SalaryForm, key: keyof SalaryForm, value: string): SalaryForm {
  const updated: SalaryForm = { ...prev, [key]: value };

  // Auto-recalculate calculations if type/base/fees/bonus/deduction change
  if (["salaryType", "baseValue", "totalStudentFees", "bonus", "deduction"].includes(key)) {
    updated.calculatedAmount = recalculateAmount(updated.salaryType, updated.baseValue, updated.totalStudents, updated.totalStudentFees, updated.bonus, updated.deduction);
  }
  return updated;
}

/** A blank "Generate Salary Record" form (the website's defaults: fixed monthly, 30,000, pending) */
export function newSalaryForm(teacherId: string, month: string): SalaryForm {
  return {
    teacherId,
    month,
    salaryType: "monthly",
    baseValue: "30000",
    totalStudents: "0",
    totalStudentFees: "0",
    bonus: "0",
    deduction: "0",
    calculatedAmount: "30000",
    status: "pending",
    notes: "",
  };
}

/** The form filled from an existing record, for editing */
export function formFromSalary(salary: TeacherSalaryRecord): SalaryForm {
  return {
    teacherId: salary.teacher?._id || "",
    month: salary.month,
    salaryType: salary.salaryType,
    baseValue: salary.baseValue?.toString() || "0",
    totalStudents: salary.totalStudents?.toString() || "0",
    totalStudentFees: salary.totalStudentFees?.toString() || "0",
    bonus: salary.bonus?.toString() || "0",
    deduction: salary.deduction?.toString() || "0",
    calculatedAmount: salary.calculatedAmount?.toString() || "0",
    status: salary.status,
    notes: salary.notes || "",
  };
}

/** The form filled from a report line: the teacher's own rate and the month's figures */
export function formFromReportRow(row: SalaryReportRow, month: string): SalaryForm {
  return {
    teacherId: row._id || "",
    month,
    salaryType: row.salaryType || "monthly",
    baseValue: (row.baseSalary || 0).toString(),
    totalStudents: row.totalStudents.toString(),
    totalStudentFees: row.studentPaymentCompleted.toString(),
    bonus: "0",
    deduction: "0",
    calculatedAmount: (row.calculatedTotalSalary || 0).toString(),
    status: "pending",
    notes: "",
  };
}

/** Keeps a number field to digits and one decimal point (the website's inputs are type="number" with min 0) */
export function cleanAmount(text: string): string {
  const cleaned = text.replace(/[^0-9.]/g, "");
  const firstDot = cleaned.indexOf(".");
  if (firstDot === -1) return cleaned;
  return cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, "");
}

const isAmount = (text: string) => text.trim() !== "" && Number.isFinite(Number(text)) && Number(text) >= 0;

export type SalaryFormErrors = Partial<Record<keyof SalaryForm, string>>;

/**
 * The website's required fields (teacher, month, rate, payout) and "not below zero" rules.
 * The teacher is only chosen (and so only required) when creating: the website's edit form has no teacher
 * field, so a record whose teacher was deleted can still be edited and saved there.
 */
export function validateSalaryForm(form: SalaryForm, mode: "create" | "edit"): SalaryFormErrors {
  const errors: SalaryFormErrors = {};
  if (mode === "create" && !form.teacherId) errors.teacherId = "Choose a teacher.";
  if (!/^\d{4}-\d{2}$/.test(form.month)) errors.month = "Choose the salary month.";
  if (!isAmount(form.baseValue)) errors.baseValue = form.salaryType === "monthly" ? "Enter the monthly basic." : "Enter the percentage rate.";
  if (!isAmount(form.calculatedAmount)) errors.calculatedAmount = "Enter the payout amount.";
  for (const key of ["totalStudents", "totalStudentFees", "bonus", "deduction"] as const) {
    if (form[key].trim() !== "" && !isAmount(form[key])) errors[key] = "Enter a number, 0 or more.";
  }
  return errors;
}
