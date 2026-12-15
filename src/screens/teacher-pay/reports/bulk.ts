import { api } from "@/api/client";
import { pickSpreadsheet, shareXlsx } from "@/lib/export";
import type { SalaryReportRow } from "@/screens/teacher-pay/lib/types";

/** The website's bulk salary upload (/teachers/salary/reports → Upload Excel): template, reading and sending */

export interface BulkUploadResult {
  row: number;
  teacherId: string;
  month: string;
  success: boolean;
  message: string;
}

const TEMPLATE_HEADERS = ["Teacher ID", "Teacher Name", "Month", "Salary Amount", "Bonus", "Deduction", "Status", "Notes"];

/** "Teacher ID", "teacher_id" and "TeacherId" all become "teacherid" */
const normalizeHeader = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, "");

/** "2026-11", "2026-1", "11/2026", a date cell or a date string → "YYYY-MM" */
function normalizeMonth(value: unknown): string {
  if (value instanceof Date && !isNaN(value.getTime())) return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}`;
  const text = String(value ?? "").trim();
  if (!text) return "";
  let m = text.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, "0")}`;
  m = text.match(/^(\d{1,2})[-/.](\d{4})$/);
  if (m) return `${m[2]}-${m[1].padStart(2, "0")}`;
  const parsed = new Date(text);
  if (!isNaN(parsed.getTime())) return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}`;
  return text;
}

const toNumberCell = (value: unknown): string => (typeof value === "number" ? String(value) : String(value ?? "").replace(/,/g, "").trim());

/** A template pre-filled with the month's teachers that have no salary record yet */
export function shareUploadTemplate(report: SalaryReportRow[], month: string): Promise<void> {
  const pending = report.filter((row) => !row.isGenerated);
  const rows = pending.length
    ? pending.map((row) => [row.teacherId, row.teacherName, month, row.calculatedTotalSalary || 0, 0, 0, "pending", ""])
    : [["FJRT0000000000", "Example Teacher", month, 16000, 0, 0, "pending", ""]];
  return shareXlsx([{ name: "Salary Upload", rows: [TEMPLATE_HEADERS, ...rows], widths: [18, 26, 10, 14, 10, 10, 10, 30] }], `Teacher_Salary_Upload_${month}`);
}

/** Picks an Excel file, reads it and creates the salary records. Null when the person backs out. */
export async function pickAndUploadSalaries(month: string): Promise<{ message: string; created: number; results: BulkUploadResult[] } | null> {
  const picked = await pickSpreadsheet();
  if (!picked) return null;
  const first = picked.sheets[0];
  if (!first) throw new Error("The file has no sheet.");
  const rows = first.records
    .map((raw, idx) => {
      const cells: Record<string, unknown> = {};
      Object.entries(raw).forEach(([key, value]) => {
        cells[normalizeHeader(key)] = value;
      });
      return {
        rowNumber: idx + 2,
        teacherId: String(cells.teacherid ?? "").trim(),
        month: normalizeMonth(cells.month) || month,
        salaryAmount: toNumberCell(cells.salaryamount ?? cells.salary ?? cells.amount),
        bonus: toNumberCell(cells.bonus) || "0",
        deduction: toNumberCell(cells.deduction) || "0",
        status: String(cells.status ?? "pending").trim(),
        notes: String(cells.notes ?? "").trim(),
      };
    })
    .filter((row) => row.teacherId || row.salaryAmount);
  if (!rows.length) throw new Error("No rows found. Use the template: a 'Teacher ID' and 'Salary Amount' column are required.");

  const reply = await api.post<{ success: boolean; message?: string; data?: { created: number; results: BulkUploadResult[] } }>("/api/admin/teacher-salary/bulk", { rows }, { timeoutMs: 120_000 });
  if (!reply.success) throw new Error(reply.message || "Bulk upload failed");
  return { message: reply.message || "Upload finished.", created: reply.data?.created ?? 0, results: reply.data?.results ?? [] };
}
