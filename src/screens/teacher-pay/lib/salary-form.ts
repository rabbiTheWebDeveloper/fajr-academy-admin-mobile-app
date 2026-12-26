/**
 * The "Generate / Edit Salary Record" form, shared by the Teacher Salaries and Salary Reports screens.
 * Mirrors the form logic of the website pages
 *   src/app/(dashboard)/teachers/salary/page.tsx
 *   src/app/(dashboard)/teachers/salary/reports/page.tsx
 * and of src/components/teachers/salary-prefill.ts (manualBasePay, payableOf and changedSalaryForm).
 */
import { academyMonthKey, formatMoney, formatMonthKey, shiftMonthKey } from "@/lib/format";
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
  /** Salary before bonus / deduction. Not saved: the record keeps only the final amount */
  basePay: string;
  bonus: string;
  deduction: string;
  calculatedAmount: string;
  status: string;
  notes: string;
}

export const SALARY_TYPE_OPTIONS = [
  { value: "monthly", label: "Fixed Monthly" },
  { value: "per-student-percentage", label: "Student Percentage" },
  { value: "per-student-amount", label: "Per Student Amount" },
];

export const salaryTypeLabel = (type: string): string => SALARY_TYPE_OPTIONS.find((o) => o.value === type)?.label ?? "Fixed Monthly";

/** One line on how a salary record's base was set, e.g. "60% of ৳12,000" */
export function salaryBaseLine(salary: TeacherSalaryRecord): string {
  if (salary.salaryType === "monthly") return `Basic: ${formatMoney(salary.baseValue)}`;
  if (salary.salaryType === "per-student-amount") return `${formatMoney(salary.baseValue)} × ${salary.totalStudents || 0} students`;
  return `${salary.baseValue ?? 0}% of ${formatMoney(salary.totalStudentFees)}`;
}

/** The month before the current one in the academy, "YYYY-MM": salaries are paid for the month just ended */
export function previousMonthKey(): string {
  return shiftMonthKey(academyMonthKey(), -1);
}

/** "2026-10" -> "October 2026"; "all" -> "All Months" */
export function monthLabel(month: string): string {
  if (!month || month === "all") return "All Months";
  return formatMonthKey(month);
}

/** Typing one of these works the base salary out by hand, from the rule alone */
export const RULE_FIELDS: readonly (keyof SalaryForm)[] = ["salaryType", "baseValue", "totalStudents", "totalStudentFees"];
const AMOUNT_FIELDS: readonly (keyof SalaryForm)[] = [...RULE_FIELDS, "basePay", "bonus", "deduction"];

/** A form field's text as a number; 0 when it is empty or not a number */
export const amountOf = (value: string) => Number(value) || 0;

/** The salary before bonus / deduction when the office types the rule in by hand (classes are not counted) */
export function manualBasePay(salaryType: string, rate: number, students: number, monthlyFee: number): number {
  if (salaryType === "per-student-percentage") return Math.round(monthlyFee * (rate / 100));
  if (salaryType === "per-student-amount") return Math.round(rate * students);
  return Math.round(rate);
}

/** Final amount the record stores: base salary + bonus − deduction, never below zero */
export const payableOf = (basePay: number, bonus: number, deduction: number) => Math.max(0, Math.round(basePay + bonus - deduction));

/** One field edit: a rule field works the base salary out again, and the final amount follows. Typing in the final amount itself overrides it. */
export function applyFormChange(prev: SalaryForm, key: keyof SalaryForm, value: string): SalaryForm {
  const updated: SalaryForm = { ...prev, [key]: value };
  if (RULE_FIELDS.includes(key)) {
    updated.basePay = String(manualBasePay(updated.salaryType, amountOf(updated.baseValue), amountOf(updated.totalStudents), amountOf(updated.totalStudentFees)));
  }
  if (AMOUNT_FIELDS.includes(key)) {
    updated.calculatedAmount = String(payableOf(amountOf(updated.basePay), amountOf(updated.bonus), amountOf(updated.deduction)));
  }
  return updated;
}

/** What is posted: `basePay` only helps work the amount out, the record stores the final amount */
export function salaryPayload(form: SalaryForm): Omit<SalaryForm, "basePay"> {
  const { basePay: _basePay, ...fields } = form;
  return fields;
}

/** A blank "Generate Salary Record" form; the Salary Calculator fills the figures in (see salary-prefill.ts) */
export function newSalaryForm(teacherId: string, month: string): SalaryForm {
  return {
    teacherId,
    month,
    salaryType: "monthly",
    baseValue: "0",
    totalStudents: "0",
    totalStudentFees: "0",
    basePay: "0",
    bonus: "0",
    deduction: "0",
    calculatedAmount: "0",
    status: "pending",
    notes: "",
  };
}

/** The form filled from an existing record, for editing */
export function formFromSalary(salary: TeacherSalaryRecord): SalaryForm {
  const amount = Number(salary.calculatedAmount) || 0;
  return {
    teacherId: salary.teacher?._id || "",
    month: salary.month,
    salaryType: salary.salaryType,
    baseValue: salary.baseValue?.toString() || "0",
    totalStudents: salary.totalStudents?.toString() || "0",
    totalStudentFees: salary.totalStudentFees?.toString() || "0",
    basePay: String(Math.max(0, amount - (Number(salary.bonus) || 0) + (Number(salary.deduction) || 0))),
    bonus: salary.bonus?.toString() || "0",
    deduction: salary.deduction?.toString() || "0",
    calculatedAmount: salary.calculatedAmount?.toString() || "0",
    status: salary.status,
    notes: salary.notes || "",
  };
}

/** The form filled from a report line: the teacher's own rate and the month's figures, until the Salary Calculator's figures replace them */
export function formFromReportRow(row: SalaryReportRow, month: string): SalaryForm {
  return {
    teacherId: row._id || "",
    month,
    salaryType: row.salaryType || "monthly",
    baseValue: (row.baseSalary || 0).toString(),
    totalStudents: row.totalStudents.toString(),
    totalStudentFees: row.studentPaymentCompleted.toString(),
    basePay: (row.calculatedTotalSalary || 0).toString(),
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
  if (!isAmount(form.baseValue)) errors.baseValue = form.salaryType === "monthly" ? "Enter the monthly basic." : form.salaryType === "per-student-amount" ? "Enter the amount per student." : "Enter the percentage rate.";
  if (!isAmount(form.calculatedAmount)) errors.calculatedAmount = "Enter the payout amount.";
  for (const key of ["totalStudents", "totalStudentFees", "basePay", "bonus", "deduction"] as const) {
    if (form[key].trim() !== "" && !isAmount(form[key])) errors[key] = "Enter a number, 0 or more.";
  }
  return errors;
}
